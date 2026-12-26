"""WARLORD P2P. The interface listens exclusively on a random loopback port."""
import argparse
import profile_store
import asyncio
import contextlib
import ipaddress
import json
from pathlib import Path
import secrets
import socket
import time
import webbrowser

from fleet import Fleet
from instruments import Instruments, LANGUAGE
from network import Problem, ensure, packed, PORT

ROOT=Path(__file__).resolve().parent
VERSION='0.26.3'
FILES={'':('index.html','text/html'),'ui.js':('ui.js','text/javascript'),'style.css':('style.css','text/css')}

for name in ['fleet.html','planner.js','bridge.js','boards.js','hud.js','bridge.css','boards.css','hud.css','labels14.json','game.js','game.css','languages.js','languages.css','public_schematics.css']:
    FILES[name]=(name,{'html':'text/html','js':'text/javascript','css':'text/css','json':'application/json'}[name.split('.')[-1]])

def suggestions():
    found=set()
    with contextlib.suppress(OSError):
        for result in socket.getaddrinfo(socket.gethostname(),None,type=socket.SOCK_STREAM):
            ip=ipaddress.ip_address(result[4][0])
            if not (ip.is_link_local or ip.is_loopback or ip.is_multicast or ip.is_unspecified):
                found.add(ip)
    def fmt(a):
        return (f'[{a}]' if a.version==6 else str(a))+':'+str(PORT)
    return [fmt(x) for x in sorted(found,key=lambda i:(i.is_private,i.version,str(i)))]

def matches(name,snap):
    reported=snap['name']
    return snap['live'] and (not reported or
           (name.lower()==reported.lower() if name.isascii() and reported.isascii() else name==reported))

class App:
    def __init__(self):
        self.ins=Instruments()
        self.f=None
        self.settings=profile_store.read()
        self.lang=self.settings.get('lang','en')
        self.ips=suggestions()
        self.lock=asyncio.Lock()
        self.prefix='/'+secrets.token_urlsafe(27)+'/'
        self.origin=''
        self.addr=''
        self.task=None
        self.http=None
        self.serving=0

    def snapshot(self):
        f=self.f
        room=f.view() if f else None
        return dict(version=VERSION,local=self.ins.snapshot(),ips=self.ips,lang=self.lang,
                    panorama=self.ins.view(self.lang,f.me if f else '',room or {}),
                    me=f.me if f else '',room=room,status=f.status if f else '')

    def update_permission(self):
        f=self.f
        if f:
            s=f.state or f.join_info
            f.permitted=bool(s.get('training') or matches(f.name,self.ins.snapshot()))

    async def command(self,d):
        async with self.lock:
            ensure(type(d) is dict)
            op=d.get('op')
            if op in ('connect','resumeGame','forgetGame','disconnect','hud'):
                try:
                    self.ins.action(op,d)
                except (ValueError,OSError) as exc:
                    if op in ('connect','resumeGame','forgetGame'):
                        raise Problem('format' if op=='connect' else 'vault') from None
                    raise
                self.update_permission()
            elif op=='workspace':
                pass
            elif op=='saveSetting':
                self.settings=profile_store.write(self.settings,d['key'],d['value'])
            elif op=='update':
                ensure(isinstance(d.get('lang'),str) and d['lang'] in LANGUAGE)
                self.lang=d['lang']
            elif op in ('create','join'):
                ensure(not self.f,'busy')
                name=Fleet.valid_name(d.get('name'))
                if d.get('training') is not True:
                    local=self.ins.snapshot()
                    ensure(local['live'],'telemetry')
                    ensure(matches(name,local),'handle')
                trial=Fleet()
                try:
                    if op=='create':
                        await trial.create(d)
                    else:
                        trial.join(d)
                except BaseException:
                    trial.mesh.stop()
                    raise
                self.f=trial
                if isinstance(d.get('lang'),str) and d['lang'] in LANGUAGE:
                    self.lang=d['lang']
            elif op=='leave':
                if self.f:
                    self.f.mesh.stop()
                    self.f=None
                self.ins.action('hud',{'on':False,'preview':False})
            elif op!='state':
                ensure(self.f,'offline')
                self.update_permission()
                ensure(self.f.permitted,'handle' if self.ins.snapshot()['live'] else 'telemetry')
                await self.f.action(d)
            elif self.f and self.f.err:
                err=self.f.err
                self.f.err=''
                raise Problem(err)

    async def runner(self):
        next_display=0
        while True:
            if self.f:
                self.update_permission()
                self.f.tick()
            if time.monotonic()>=next_display and self.ins.snapshot()['hud']:
                f=self.f
                self.ins.action('update',dict(lang=self.lang,me=f.me if f else '',
                                                room=(f.view() if f else {}) or {}))
                next_display=time.monotonic()+.5
            await asyncio.sleep(.1)

    async def start(self):
        self.http=await asyncio.start_server(self.handle,'127.0.0.1',0,limit=16384)
        self.addr='127.0.0.1:'+str(self.http.sockets[0].getsockname()[1])
        self.origin='http://'+self.addr
        self.task=asyncio.create_task(self.runner())
        return self.origin+self.prefix

    async def handle(self,reader,writer):
        self.serving+=1
        try:
            if self.serving>18:
                return
            request=await asyncio.wait_for(reader.readuntil(b'\r\n\r\n'),5)
            first,*lines=request.decode('latin1').split('\r\n')
            method,path,version=first.split()
            headers={}
            for line in lines:
                if not line:
                    continue
                key,sep,val=line.partition(':')
                key=key.lower()
                ensure(sep and key not in headers)
                headers[key]=val.strip()
            ensure(headers.get('host')==self.addr and path.startswith(self.prefix))
            ensure('transfer-encoding' not in headers)
            file=path[len(self.prefix):]
            if method=='GET' and file in FILES:
                name,mime=FILES[file]
                body=(ROOT/name).read_bytes()
            elif method=='POST' and file=='api':
                ensure(headers.get('origin')==self.origin)
                ensure(headers.get('content-type','').split(';')[0].strip()=='application/json')
                length=int(headers['content-length'])
                ensure(0<length<2000000)
                raw=await asyncio.wait_for(reader.readexactly(length),4)
                mime='application/json'
                error=''
                data=None
                try:
                    data=json.loads(raw)
                    await self.command(data)
                except Problem as ex:
                    error=str(ex)
                except (KeyError,TypeError,ValueError,AttributeError,RecursionError):
                    error='invalid'
                except (OSError,RuntimeError):
                    error='error'
                result=dict(ok=not error,error=error,state=self.snapshot())
                if not error and data.get('op')=='workspace':
                    result['settings']=self.settings
                body=packed(result)
            else:
                raise Problem('invalid')
            policy="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
            if file=='fleet.html':
                policy=policy.replace("style-src 'self'", "style-src 'self' 'unsafe-inline'; font-src data:")
            writer.write(('HTTP/1.1 200 OK\r\nConnection: close\r\nCache-Control: no-store\r\n'
                          'X-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\n'
                          f'Content-Security-Policy: {policy}\r\nContent-Type: {mime}; charset=utf-8\r\n'
                          f'Content-Length: {len(body)}\r\n\r\n').encode()+body)
            await asyncio.wait_for(writer.drain(),4)
        except (ValueError,TypeError,OSError,KeyError,asyncio.TimeoutError,
                asyncio.IncompleteReadError,asyncio.LimitOverrunError):
            if not writer.is_closing():
                writer.write(b'HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')
        finally:
            self.serving-=1
            writer.close()

    def close(self):
        if self.http:
            self.http.close()
        if self.task:
            self.task.cancel()
        if self.f:
            self.f.mesh.stop()
        self.ins.close()

async def run(browser):
    app=App()
    try:
        url=await app.start()
        app.ins.autoconnect()
        print('WARLORD', VERSION, '| P2P | Keep this window open. Ctrl+C = stop.')
        print('Private local UI (do not share):',url,flush=True)
        if browser:
            asyncio.get_running_loop().run_in_executor(None,webbrowser.open,url)
        await app.task
    finally:
        app.close()

if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--no-browser',action='store_true')
    try:
        asyncio.run(run(not args.parse_args().no_browser))
    except KeyboardInterrupt:
        pass

"""Private, invitation-only TLS connections between WARLORD participants.

Each volunteer is also a member. A contact forwards signed fleet messages, never
arbitrary TCP traffic. All admitted members are in the same confidentiality domain.
"""
import asyncio
import base64
import hashlib
import hmac
import ipaddress
import json
import re
import secrets
import ssl
import time
from collections import OrderedDict

from peer_identity import verify

LIMIT = 393216
PORT = 47839
PROTO = 'WL26'
HEX = re.compile('[0-9a-f]{64}')

class Problem(ValueError):
    pass

def ensure(test, why='invalid'):
    if not test:
        raise Problem(why)

def packed(obj):
    return json.dumps(obj, sort_keys=True, ensure_ascii=False, allow_nan=False,
                      separators=(',', ':')).encode('utf-8')

def digest(obj):
    return hashlib.sha256(packed(obj)).hexdigest()

def seal(identity, data):
    return {'src':identity.id, 'data':data, 'sig':identity.sign(b'WARLORD26\0'+packed(data))}

def verified(packet, kind, rid=None):
    ensure(type(packet) is dict and set(packet)=={'src','data','sig'})
    d = packet['data']
    ensure(type(d) is dict and d.get('kind')==kind and (rid is None or d['room']==rid))
    ensure(verify(packet['src'], b'WARLORD26\0'+packed(d), packet['sig']), 'denied')
    return d

def endpoint(address):
    ensure(isinstance(address,str) and len(address)<90,'address')
    address=address.strip()
    if address.startswith('['):
        ip,sep,port=address[1:].partition(']')
        ensure(sep and (not port or port.startswith(':')), 'address')
        port=port[1:]
    elif address.count(':')==1:
        ip,port=address.split(':')
    else:
        ip,port=address,''
    try:
        ip=ipaddress.ip_address(ip)
        ensure(not (ip.is_multicast or ip.is_unspecified or ip.is_link_local
                    or '%' in str(ip) or getattr(ip,'ipv4_mapped',None)), 'address')
        port=int(port or PORT)
        ensure(1024<=port<=65535 and port not in (47831,47832,47833), 'address')
    except (ValueError,TypeError):
        raise Problem('address') from None
    return str(ip), port

def contact_ok(val):
    ensure(isinstance(val,dict) and set(val)=={'address','pin'} and HEX.fullmatch(val['pin']))
    endpoint(val['address'])

def encode_ticket(ticket):
    return PROTO+'-'+base64.urlsafe_b64encode(packed(ticket)).decode().rstrip('=')

def decode_ticket(raw):
    try:
        ensure(type(raw) is str and len(raw)<4096)
        raw=''.join(raw.split())
        ensure(raw.startswith(PROTO+'-'))
        token=raw[len(PROTO)+1:]
        data=json.loads(base64.b64decode(token+'='*(-len(token)%4),altchars=b'-_',validate=True))
        d=verified(data,'ticket')
        ensure(HEX.fullmatch(d['room']) and HEX.fullmatch(d['nonce']))
        ensure(type(d['training']) is bool and type(d['exp']) is int)
        ensure(1<=len(d['relays'])<=3)
        for key,c in d['relays'].items():
            ensure(HEX.fullmatch(key))
            contact_ok(c)
        ensure(time.time()+905>=d['exp'])
    except Exception:
        raise Problem('invite') from None
    ensure(d['exp']>time.time(),'expired')
    return data

async def read(reader,seconds=12):
    b=await asyncio.wait_for(reader.readline(),seconds)
    if not b or len(b)>LIMIT or not b.endswith(b'\n'):
        raise ConnectionError
    return json.loads(b)

def send(w, data):
    if w.is_closing():
        return
    if w.transport.get_write_buffer_size()>LIMIT*4:
        w.close()
        return
    msg=packed(data) if type(data) is not bytes else data
    if len(msg)>=LIMIT:
        raise Problem('full')
    w.write(msg+b'\n')

def client_tls():
    # The SHA-256 DER pin in the signed invitation replaces the public CA store.
    ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    ctx.minimum_version=ssl.TLSVersion.TLSv1_3
    ctx.check_hostname=False
    ctx.verify_mode=ssl.CERT_NONE
    return ctx

class Mesh:
    def __init__(self,owner):
        self.owner=owner
        self.service=None
        self.active=True
        self.waiting=set()
        self.incoming={}
        self.outgoing={}
        self.dialing=set()
        self.tasks=set()
        self.seen=OrderedDict()
        self.failure={}
        self.client=client_tls()
        self.bound=None
        self.since=time.monotonic()

    def schedule(self,task):
        t=asyncio.create_task(task)
        self.tasks.add(t)
        t.add_done_callback(self.tasks.discard)

    async def listen(self,addr):
        host,port=endpoint(addr)
        if self.service:
            ensure(self.bound==addr,'busy')
        else:
            ip=ipaddress.ip_address(host)
            bind=host if ip.is_loopback else ('::' if ip.version==6 else '0.0.0.0')
            try:
                self.service=await asyncio.start_server(
                    self.accept,bind,port,limit=LIMIT,ssl=self.owner.key.context,
                    ssl_handshake_timeout=5,backlog=64)
                self.bound=addr
            except OSError:
                raise Problem('port') from None
        return {'address':addr,'pin':self.owner.key.pin}

    def stop(self):
        self.active=False
        if self.service:
            self.service.close()
        for w in [*self.incoming.values(),*self.outgoing.values(),*self.waiting]:
            w.close()
        for t in list(self.tasks):
            t.cancel()

    def links(self):
        keys=set(self.outgoing)|set(self.incoming)
        return len((keys|({self.owner.me} if self.service else set()))&set(self.owner.contacts()))

    def maintain(self):
        f=self.owner
        contacts=f.contacts()
        for peer,ep in contacts.items():
            if peer!=f.me and peer not in self.outgoing and peer not in self.incoming and peer not in self.dialing:
                if time.monotonic()>=self.failure.get(peer,0):
                    self.dialing.add(peer)
                    self.schedule(self.dial(peer,ep))
        for peer,w in list(self.incoming.items()):
            if peer not in f.members() or f.me not in contacts:
                w.close()
        for peer,w in list(self.outgoing.items()):
            if peer not in contacts:
                w.close()

    def emit(self,msg,exclude=None):
        data=packed(msg)
        key=hashlib.sha256(data).digest()
        if key in self.seen:
            return False
        self.seen[key]=1
        if len(self.seen)>2048:
            self.seen.popitem(last=False)
        # One socket per destination. A relay may receive copies over other paths.
        recipients={**self.outgoing,**self.incoming}
        for peer,w in list(recipients.items()):
            if peer!=exclude and peer in self.owner.members():
                send(w,data)
        return True

    async def loop(self,reader,writer,peer):
        start=time.monotonic()
        count=total=0
        while self.active and not writer.is_closing():
            msg=await read(reader,16)
            now=time.monotonic()
            if now-start>1:
                count=total=0
                start=now
            size=len(packed(msg))
            count+=1
            total+=size
            relay=peer in self.owner.contacts()
            ensure(count<=(250 if relay else 32) and total<=(2700000 if relay else 450000))
            ensure(peer in self.owner.members())
            if not relay:
                ensure(msg['src']==peer)
            if hashlib.sha256(packed(msg)).digest() in self.seen:
                continue
            if msg.get('src') not in self.owner.members():
                # Membership may arrive slightly later via a second connection.
                continue
            d=verified(msg,msg['data']['kind'],self.owner.rid)
            if abs(time.time()-d['ts'])>60:
                continue
            if self.service and self.owner.me in self.owner.contacts():
                self.emit(msg,peer)
            else:
                self.seen[hashlib.sha256(packed(msg)).digest()]=1
                if len(self.seen)>2048:
                    self.seen.popitem(last=False)
            self.owner.receive(msg)

    async def accept(self,reader,writer):
        f=self.owner
        peer=None
        try:
            if not self.active or len(self.waiting)>=24 or len(self.incoming)>=52:
                return
            self.waiting.add(writer)
            nonce=secrets.token_hex(32)
            send(writer,{'nonce':nonce,'room':f.rid})
            proof=await read(reader,6)
            d=verified(proof,'auth',f.rid)
            peer=proof['src']
            ensure(d['nonce']==nonce and d['pin']==f.key.pin and peer!=f.me)
            ensure(self.active and f.me in f.contacts())
            if peer not in f.members():
                ticket=decode_ticket(d['invite'])
                ensure(ticket['data']['room']==f.rid and ticket['src']==f.state['host'])
                name=f.valid_name(d['name'])
                expiry=ticket['data']['exp']
                # Forward proof to FleetCom only after client possession was checked.
                for i in range(360):
                    if not self.active or writer.is_closing() or reader.at_eof():
                        return
                    if peer in f.members():
                        break
                    if peer in f.refused or time.time()>expiry:
                        send(writer,{'status':'rejected'})
                        await writer.drain()
                        return
                    if i%10==0:
                        f.application(peer,name,ticket)
                        send(writer,{'status':'pending'})
                        await writer.drain()
                    await asyncio.sleep(.35)
                ensure(peer in f.members())
            self.waiting.discard(writer)
            # A contact already connected to another contact needs one bidirectional
            # TLS session. Settle simultaneous dials by comparing public IDs.
            if peer in self.outgoing:
                if f.me < peer:
                    return
                self.outgoing[peer].close()
            old=self.incoming.get(peer)
            if old:
                old.close()
            self.incoming[peer]=writer
            send(writer,{'status':'ok','bundle':f.bundle})
            await writer.drain()
            f.pulse()
            await self.loop(reader,writer,peer)
        except (OSError,ValueError,TypeError,KeyError,AttributeError,RuntimeError,asyncio.TimeoutError,OverflowError):
            pass
        finally:
            self.waiting.discard(writer)
            if peer and self.incoming.get(peer) is writer:
                del self.incoming[peer]
            writer.close()

    async def dial(self,peer,ep):
        f=self.owner
        writer=None
        try:
            ip,port=endpoint(ep['address'])
            reader,writer=await asyncio.wait_for(asyncio.open_connection(
                ip,port,ssl=self.client,server_hostname='',limit=LIMIT,ssl_handshake_timeout=5),7)
            der=writer.get_extra_info('ssl_object').getpeercert(binary_form=True)
            ensure(hmac.compare_digest(hashlib.sha256(der).hexdigest(),ep['pin']),'denied')
            challenge=await read(reader,5)
            ensure(challenge['room']==f.rid and HEX.fullmatch(challenge['nonce']))
            send(writer,seal(f.key,dict(kind='auth',room=f.rid,nonce=challenge['nonce'],
                                     pin=ep['pin'],invite=f.ticket if not f.state else '',name=f.name)))
            while self.active:
                reply=await read(reader,10)
                if reply.get('status')=='pending':
                    if not f.state:
                        f.status='pending'
                    continue
                if reply.get('status')=='rejected':
                    if not f.state:
                        f.status='rejected'
                    return
                ensure(reply['status']=='ok')
                f.adopt(reply['bundle'],initial=not f.state)
                ensure(f.me in f.members() and peer in f.contacts())
                break
            if self.active:
                if peer in self.incoming:
                    if f.me > peer:
                        return
                    self.incoming[peer].close()
                self.outgoing[peer]=writer
                f.pulse()
                await self.loop(reader,writer,peer)
        except (OSError,ValueError,TypeError,KeyError,AttributeError,RuntimeError,asyncio.TimeoutError,OverflowError):
            if not f.state and f.status not in ('pending','rejected'):
                f.status='unreachable'
        finally:
            if writer:
                writer.close()
            if self.outgoing.get(peer) is writer:
                self.outgoing.pop(peer,None)
            self.dialing.discard(peer)
            self.failure[peer]=time.monotonic()+2+secrets.randbelow(10)/10

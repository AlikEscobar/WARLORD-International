"""Loopback integration exercise. No game, accounts, browser or internet needed."""
import argparse
import asyncio
import socket
import time

from fleet import Fleet
from network import Problem, Mesh, endpoint

def local_endpoint():
    for _ in range(10):
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0))
            value='127.0.0.1:%s'%sock.getsockname()[1]
            try:
                endpoint(value)
                return value
            except Problem:
                continue
    raise RuntimeError('No local port available')

def require(value):
    if not value:
        raise RuntimeError('Unexpected test result')

async def exercise(size=5,failover=False):
    peers=[]
    async def until(test,timeout=18):
        end=time.monotonic()+timeout
        while not test():
            if time.monotonic()>end:
                raise TimeoutError('No convergence, check local networking and clock')
            for p in peers:
                p.tick()
            await asyncio.sleep(.035)

    async def confirmed(origin,d,fn):
        await origin.action(d)
        await until(lambda:all(fn(p.state) for p in peers))
    print('WARLORD | 127.0.0.1 | TLS 1.3 |',size,'players',flush=True)
    a=Fleet()
    addr=local_endpoint()
    peers.append(a)
    try:
        await a.create(dict(name='FC',title='Offline exercise',training=True,address=addr))
        for index in range(1,size):
            f=Fleet()
            peers.append(f)
            a.invite()
            f.join(dict(name='Tester'+str(index),invite=a.shown,training=True))
            await until(lambda:f.me in a.pending)
            require(not f.view())
            await a.action(dict(op='accept',target=f.me))
            await until(lambda:f.state and all(f.me in p.members() for p in peers))
            if index in (1,2):
                await f.action(dict(op='contact',address=local_endpoint()))
                await until(lambda:all(p.mesh.links()==index+1 for p in peers))
            if index==4 or (index+1)%10==0:
                print(index+1,'members approved',flush=True)
        await until(lambda:all(p.quorum()==(5,5) and p.mesh.links()==3 for p in peers))
        links=sum(len(p.mesh.outgoing) for p in peers)
        print(links,'TLS connections, 3 contacts, 5 voters',flush=True)
        b,c=peers[1:3]
        await confirmed(a,dict(op='deputy',target=b.me),lambda s:s['deputy']==b.me)
        # Exercise the same signed plan used by the drag-and-drop editor.
        groups=[dict(id='g0',name='Idris-M',type=0,lead='p0')]
        ships=[dict(id='s0',name='Idris-M',g='g0')]
        people=[dict(id='p0',peer=a.me,g='g0',s='s0',job=11)]
        for i,p in enumerate(peers[1:],1):
            unit=(i-1)//5+1
            g='g'+str(unit)
            leader=(i-1)%5==0
            sid='s'+str(unit)
            if leader:
                groups.append(dict(id=g,name='Med' if unit==1 else 'Wing '+str(unit),
                                   type=2 if unit==1 else 4,lead='p'+str(i),parent191='g0'))
                ships.append(dict(id=sid,name='C8R Pisces' if unit==1 else 'Gladius',g=g))
            people.append(dict(id='p'+str(i),peer=p.me,g=g,s=sid if i==2 or (unit>1 and leader) else '',
                               job=7 if i==2 else 8 if unit>1 and leader else 4))
        plan=dict(id=500,groups=groups,ships=ships,people=people)
        await confirmed(a,dict(op='plan',base=0,plan=plan),
                        lambda s:s['planRev']==1 and s['members'][c.me]['boss']==b.me)
        print('OK | fleet plan,',len(groups),'groups,',len(people),'crew assignments',flush=True)
        await confirmed(a,dict(op='order',scope='global',text='Exercise',seconds=600),
                        lambda s:s['global'] and s['global']['text']=='Exercise')
        await confirmed(b,dict(op='order',scope='team',target='g1',text='Stand by',seconds=60),
                        lambda s:s['teams'].get('g1',{}).get('text')=='Stand by')
        await confirmed(b,dict(op='order',scope='player',target=c.me,text='Pickup',seconds=30),
                        lambda s:s['members'][c.me]['order'])
        await confirmed(c,dict(op='ack',target=c.members()[c.me]['order']['id'],ack='yes'),
                        lambda s:s['members'][c.me]['order']['ack']=='yes')
        await confirmed(c,dict(op='report',code=13,text='AFK',seconds=600),
                        lambda s:s['members'][c.me]['report'])
        try:
            await c.action(dict(op='order',scope='global',text='Invalid',seconds=0))
        except Problem as ex:
            require(str(ex)=='permission')
        else:
            raise RuntimeError('Role check failed')
        print('OK | objectives, individual orders, countdown, reply, AFK and permission check',flush=True)
        if failover:
            print('Disconnecting founder. Waiting for the 30 second rule...',flush=True)
            a.mesh.stop()
            peers.remove(a)
            require(not b.may_take(b.me))
            await until(lambda:b.may_take(b.me),45)
            require(not c.may_take(c.me))
            await confirmed(b,dict(op='take'),lambda s:s['host']==b.me)
            await confirmed(b,dict(op='order',scope='global',text='Resume',seconds=0),
                            lambda s:s['global']['text']=='Resume')
            print('OK | majority confirmed deputy. Reconnecting original process...',flush=True)
            a.mesh=Mesh(a)
            await a.mesh.listen(addr)
            peers.append(a)
            await until(lambda:a.state['host']==b.me and a.may_take(a.me))
            await confirmed(a,dict(op='take'),lambda s:s['host']==a.me)
            require(all(p.state['global']['text']=='Resume' for p in peers))
            require(all(p.state['plan']['ships']==ships and p.state['teams']['g1']['text']=='Stand by'
                        and p.state['members'][c.me]['away']['code']==13 for p in peers))
            print('OK | original leader requested command back',flush=True)
        print('PASS | Local test only. Internet reachability and Star Citizen not tested.',flush=True)
    finally:
        for p in peers+[a]:
            p.mesh.stop()
        await asyncio.sleep(.12)

if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--players',type=int,default=5,choices=range(5,51),metavar='5..50')
    args.add_argument('--failover',action='store_true')
    opt=args.parse_args()
    asyncio.run(exercise(opt.players,opt.failover))

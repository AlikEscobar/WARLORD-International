"""Role, invitation, local isolation and majority regression tests."""
import asyncio
from copy import deepcopy
import json
import time
import unittest

from fleet import Fleet, member, next_chief
from main import App, matches
from network import Problem, decode_ticket, encode_ticket, endpoint, digest
from selftest import local_endpoint, exercise


class FieldChecks(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.f=Fleet()
        await self.f.create(dict(training=True,title='Test',name='Pilot',address=local_endpoint()))
        self.addCleanup(self.f.mesh.stop)

    def test_endpoints(self):
        self.assertEqual(endpoint('[::1]:47839'),('::1',47839))
        for bad in ['localhost','127.0.0.1:47833','0.0.0.0:1234','::','127.0.0.1:444',
                    '127.0.0.1:99999','127.0.0.1:47831']:
            with self.assertRaises(Problem):
                endpoint(bad)

    def test_local_readiness(self):
        self.assertFalse(matches('Pilot',dict(live=False,name='Pilot')))
        self.assertTrue(matches('Pilot',dict(live=True,name='pilot')))
        self.assertFalse(matches('Pilot',dict(live=True,name='Someone')))

    def test_invite_binding(self):
        raw=self.f.shown
        valid=decode_ticket(raw)
        altered=deepcopy(valid)
        altered['data']['training']=False
        with self.assertRaises(Problem):
            decode_ticket(encode_ticket(altered))
        self.f.register('a'*64,'First',valid)
        self.f.register('b'*64,'Second',valid)
        self.assertEqual(set(self.f.pending),{'a'*64})
        self.assertIn('b'*64,self.f.refused)
        self.assertFalse(self.f.shown)
        self.f.deny('a'*64)
        self.assertFalse(self.f.pending)

    def test_chain_of_command(self):
        f=self.f
        people=f.state['members']
        a,b,c=['1'*64,'2'*64,'3'*64]
        people[a]=dict(member('One'),group='Red',leader=True)
        people[b]=dict(member('Two'),group='Red')
        people[c]=dict(member('Three'),group='Blue')
        for src,target in [(a,c),(b,a),(f.me,b)]:
            with self.assertRaises(Problem):
                f.change(src,dict(op='order',target=target,scope='player',seconds=30,text='No'))
        with self.assertRaises(Problem):
            f.change(b,dict(op='deputy',target=b))
        with self.assertRaises(Problem):
            f.change(b,dict(op='ack',target='stale',ack='yes'))
        s=f.change(a,dict(op='order',target=b,scope='player',seconds=30,text='Yes'))
        self.assertEqual(s['members'][b]['order']['text'],'Yes')
        self.assertLessEqual(abs(s['members'][b]['order']['due']-time.time()-30),1.2)
        self.assertIsNone(f.members()[b]['order'])

    def test_freeze_and_ballots(self):
        f=self.f
        keys=[str(i)*64 for i in range(1,5)]
        for k in keys:
            f.members()[k]=member(k[:2])
        f.state['voters']=[f.me]+keys
        self.assertTrue(f.frozen())
        with self.assertRaises(Problem):
            f.submit(f.me,dict(op='report',text='No quorum'))
        f.leader_id=digest(f.state)
        f.last={k:time.monotonic() for k in keys[:2]}
        self.assertFalse(f.frozen())
        f.submit(f.me,dict(op='report',text='First'))
        alt=f.change(f.me,dict(op='report',text='Other'))
        f.approve(f.packet('proposal',state=alt))
        self.assertNotEqual(f.ballot['data']['head'],digest(alt))
        self.assertEqual(f.current(),1)
        with self.assertRaises(Problem):
            f.adopt(dict(proposal=f.candidate,votes=[f.ballot]*3))
        self.assertEqual(f.current(),1)

    async def test_real_network(self):
        await exercise(5)

    async def test_local_ui(self):
        app=App()
        await app.start()
        self.addCleanup(app.close)
        async def post(origin):
            reader,w=await asyncio.open_connection('127.0.0.1',int(app.addr.split(':')[-1]))
            data=b'{"op":"state"}'
            w.write((f'POST {app.prefix}api HTTP/1.1\r\nHost: {app.addr}\r\nOrigin: {origin}\r\n'
                     f'Content-Type: application/json\r\nContent-Length: {len(data)}\r\n\r\n').encode()+data)
            await w.drain()
            out=await asyncio.wait_for(reader.read(),3)
            w.close()
            return out
        self.assertIn(b'403 Forbidden',await post('http://other.invalid'))
        response=await post(app.origin)
        self.assertIn(b'200 OK',response)
        body=json.loads(response.split(b'\r\n\r\n')[1])
        self.assertTrue(body['ok'])
        self.assertIsNone(body['state']['room'])
        self.assertNotIn(b'passphrase',response.lower())
        with self.assertRaises(Problem):
            await app.command(dict(op='create',title='Live',training=False,name='P',address=local_endpoint()))


if __name__=='__main__':
    unittest.main()

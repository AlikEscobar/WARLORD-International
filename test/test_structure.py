"""Public peer identities, plan validation and the shared operation / HUD model."""
import asyncio
from copy import deepcopy
import time
import unittest

from fleet import Fleet, member, next_chief, validate
from network import Problem, packed
from selftest import local_endpoint


def sample(ids):
    # Duplicate team display names are intentional. The hierarchy uses stable IDs.
    return dict(id=100, groups=[
        dict(id='g0',type=0,name='Idris-M',lead='p0',sup='p4',fold=False),
        dict(id='g1',type=3,name='Atlas',lead='p1',icon=3,parent191='g0'),
        dict(id='g2',type=1,name='Delta',lead='p2',parent191='g1',
             slots=[dict(job=14,s='v6',lead=False)]),
        dict(id='g3',type=4,name='Delta',lead='p9',host='s1',parent191='g1')],
        ships=[dict(id='s0',name='Idris-M',g='g0'),
               dict(id='s1',name='Idris-M',g='g1',
                    cfg=dict(m=6,r=4,h=1,cap=3,ref='Test',skip='private')),
               dict(id='s4',name='C8 Pisces',g='g3',base='s1'),
               dict(id='v6',name='Nova',g='g2',ground=True,haul='s1',phase=1)],
        people=[
            dict(id='p0',peer=ids[0],name='Fake',g='g0',s='s0',job=11),
            dict(id='p1',peer=ids[1],g='g1',s='s1',job=9),
            dict(id='p2',peer=ids[2],g='g2',job=4),
            dict(id='p3',peer=ids[3],g='g2',s='v6',job=14),
            dict(id='p4',peer=ids[4],g='g0',s='s0',job=10,bay='T1'),
            dict(id='p9',name='Identical',g='g3',s='s4',job=8,token='private')])


class StructureChecks(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.f=Fleet()
        await self.f.create(dict(training=True,title='Operation',name='One',address=local_endpoint()))
        self.addCleanup(self.f.mesh.stop)
        self.ids=[self.f.me]+[str(i)*64 for i in range(1,6)]
        for idx,key in enumerate(self.ids[1:]):
            self.f.members()[key]=member('Pilot'+str(idx) if idx<4 else 'Identical')
        self.plan=sample(self.ids)

    def commit(self,index=0,**data):
        state=self.f.change(self.ids[index],data)
        validate(state)
        self.f.state=state
        return state

    def test_layout(self):
        self.assertEqual(self.f.view()['planRev'],0)
        s=self.commit(op='plan',base=0,plan=self.plan)
        self.assertNotIn(b'private',packed(s))
        self.assertNotIn(b'Fake',packed(s))
        p=s['plan']
        self.assertEqual(p['ships'][1]['cfg']['m'],6)
        self.assertEqual(p['groups'][2]['slots'][0]['s'],'v6')
        self.assertEqual(p['ships'][3]['haul'],'s1')
        crew=[s['members'][k] for k in self.ids]
        self.assertEqual([x['boss'] for x in crew],['',self.ids[0],self.ids[1],self.ids[2],self.ids[0],''])
        self.assertEqual(crew[3]['vessel'],'Nova')
        self.assertEqual(crew[4]['bay'],'T1')
        self.assertTrue(crew[4]['support'])
        self.assertEqual(crew[5]['teamId'],'')
        with self.assertRaisesRegex(Problem,'stale'):
            self.commit(op='plan',base=0,plan=self.plan)
        with self.assertRaisesRegex(Problem,'permission'):
            self.commit(1,op='plan',base=1,plan=self.plan)
        with self.assertRaisesRegex(Problem,'permission'):
            self.commit(op='assign',target=self.ids[1],group='Red',leader=True)

    def test_empty_editor_and_manual_alias(self):
        plan=dict(id=0,groups=[],ships=[dict(id='s1',name='Gladius',g='')],
                  people=[dict(id='p0',name='One',g='')])
        self.commit(op='plan',base=0,plan=plan)
        self.assertEqual(self.f.members()[self.ids[0]]['teamId'],'')
        plan['groups'].append(dict(id='g0',name='',type=0))
        plan['ships'][0]['g']='g0'
        s=self.commit(op='plan',base=1,plan=plan)
        self.assertEqual(s['plan']['groups'][0]['lead'],'p1')
        self.assertNotIn('peer',s['plan']['people'][0])
        self.assertEqual(s['members'][self.ids[0]]['vessel'],'Gladius')
        self.assertEqual(s['members'][self.ids[0]]['job'],11)
        self.assertIsNone(self.f.members()[self.ids[1]]['order'])

    def test_reject_bad_structures(self):
        for key,index,data in [
            ('people',0,{'id':'p0" onclick="x'}),
            ('people',2,{'peer':self.ids[3]}),('people',2,{'peer':'a'*64}),
            ('people',3,{'s':'s0'}),('people',3,{'job':True}),
            ('people',4,{'bay':'<svg/>'}),('groups',0,{'parent191':'g1'}),
            ('groups',1,{'parent191':'g1'}),('groups',2,{'parent191':'g3'}),
            ('groups',2,{'lead':'p4'}),('groups',2,{'slots':[dict(s='v6', job=99)]}),
            ('groups',2,{'name':'<svg/>'}),('ships',3,{'haul':'v6'}),
            ('ships',3,{'name':'constructor'}),('ships',1,{'cfg':{'h':9}})]:
            plan=deepcopy(self.plan)
            plan[key][index].update(data)
            with self.subTest(data=data), self.assertRaises(Problem):
                self.commit(op='plan',base=0,plan=plan)

    def test_command_boundaries_health_and_approval(self):
        self.commit(op='plan',base=0,plan=self.plan)
        for actor,scope,target in [(0,'team','g2'), (0,'player',self.ids[3]),
                                   (2,'player',self.ids[4]), (3,'global','')]:
            with self.assertRaisesRegex(Problem,'permission'):
                self.commit(actor,op='order',scope=scope,target=target,text='No')
        self.commit(1,op='order',scope='team',target='g2',text='Secure',code=4,seconds=120)
        self.commit(2,op='stance',target='all',code=2)
        s=self.commit(2,op='order',scope='all',target='g2',text='Hold',code=2,seconds=30)
        self.assertEqual(list(s['teams']),['g2'])
        self.assertIsNone(s['members'][self.ids[4]]['order'])
        person=s['members'][self.ids[3]]
        prev=person['order']
        self.assertEqual(person['stance'],2)
        self.assertEqual(prev['due']-prev['at'],30)
        self.commit(3,op='ack',target=prev['id'],ack='yes')
        self.commit(3,op='report',text='AFK',code=13,seconds=600)
        self.commit(3,op='report',text='Low ammo',code=5)
        self.commit(3,op='report',text='Wounded',code=3)
        self.plan['groups'][0]['fold']=True
        s=self.commit(op='plan',base=1,plan=self.plan)
        p=s['members'][self.ids[3]]
        self.assertEqual((p['away']['code'],p['health'],p['needs']),(13,1,[5]))
        self.assertEqual(p['order']['ack'],'yes')
        self.assertEqual(p['since'],person['since'])
        self.commit(3,op='report',text='Ready',code=8)
        s=self.commit(3,op='report',text='Back',code=14)
        p=s['members'][self.ids[3]]
        self.assertEqual((p['away'],p['health'],p['needs']),(None,0,[]))
        self.plan['people'][3].update(g='g0',s='',job=5)
        s=self.commit(op='plan',base=2,plan=self.plan)
        p=s['members'][self.ids[3]]
        self.assertEqual((p['order'],p['report'],p['stance']),(None,None,0))
        with self.assertRaises(Problem):
            self.commit(3,op='ack',target=prev['id'],ack='done')
        self.commit(1,op='order',scope='team',target='g2',cancel=True)
        self.assertEqual(self.f.view()['teams'],{})

    def test_vacancy_and_failover(self):
        self.commit(op='plan',base=0,plan=self.plan)
        s=self.commit(op='order',scope='global',text='Hold')
        chief=next_chief(s,self.ids[2])
        validate(chief)
        self.assertEqual(chief['planRev'],2)
        self.assertEqual(chief['plan']['groups'][0]['lead'],'p2')
        self.assertEqual(chief['members'][self.ids[2]]['teamId'],'g0')
        self.assertEqual(chief['members'][self.ids[0]]['teamId'],'')
        self.assertEqual(chief['members'][self.ids[1]]['boss'],self.ids[2])
        self.assertEqual(chief['global'],s['global'])
        self.assertEqual(chief['plan']['ships'],s['plan']['ships'])
        s=self.commit(op='kick',target=self.ids[2])
        self.assertNotIn(self.ids[2].encode(),packed(s))
        self.assertEqual(s['members'][self.ids[3]]['boss'],'')


class RealPlanSync(unittest.IsolatedAsyncioTestCase):
    async def test_real_plan_sync(self):
        peers=[Fleet() for _ in range(5)]
        async def until(check):
            end=time.monotonic()+15
            while not check():
                self.assertLess(time.monotonic(),end)
                for p in peers:
                    p.tick()
                await asyncio.sleep(.035)
        a,b,c,d,e=peers
        try:
            await a.create(dict(training=True,title='Loop',name='FC',address=local_endpoint()))
            self.assertTrue(a.shown.startswith('WL26-'))
            for i,f in enumerate(peers[1:]):
                a.invite()
                f.join(dict(name='P'+str(i),training=True,invite=a.shown))
                await until(lambda:f.me in a.pending)
                self.assertIsNone(f.view())
                await a.action(dict(op='accept',target=f.me))
                await until(lambda:f.state)
            await until(lambda:all(p.quorum()==(5,5) for p in peers))
            await a.action(dict(op='plan',base=0,plan=sample([p.me for p in peers])))
            await until(lambda:all(p.state['planRev']==1 for p in peers))
            await b.action(dict(op='order',scope='team',target='g2',text='Hold',seconds=120))
            await until(lambda:all('g2' in p.state['teams'] for p in peers))
            await c.action(dict(op='order',scope='player',target=d.me,text='Move',seconds=60))
            await until(lambda:d.members()[d.me]['order'])
            await d.action(dict(op='ack',target=d.members()[d.me]['order']['id'],ack='yes'))
            await until(lambda:all(p.members()[d.me]['order'] and
                                   p.members()[d.me]['order']['ack']=='yes' for p in peers))
            await d.action(dict(op='report',text='AFK',code=13,seconds=600))
            await until(lambda:all(p.members()[d.me]['away'] for p in peers))
            self.assertTrue(all(p.state==a.state for p in peers))
        finally:
            for p in peers:
                p.mesh.stop()
            await asyncio.sleep(.12)

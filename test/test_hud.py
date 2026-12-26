"""Parity checks against the 0.19.3 team Panorama on the 0.26 P2P state."""
import json
from pathlib import Path
import queue
import tempfile
import unittest
from unittest.mock import patch

import instruments
import panorama


def order(code=-1, text='Hold', due=0, ack='', detail=''):
    return dict(code=code, text=text, detail=detail, due=due, ack=ack)


class Hud(unittest.TestCase):
    def setUp(self):
        members = [
            dict(id='bridge', name='Alex', online=True, leader=True, group='Idris', teamId='ship'),
            dict(id='pilot', name='Pat', online=True, group='Blue', teamId='red', vessel='Pisces',
                 job=8, stance=3, order=order(2, due=613, ack='yes', detail='A'),
                 report=dict(code=5, detail='Deck'), away=dict(code=13, due=1180)),
            dict(id='ivan', name='Ivan', online=True, group='Blue', teamId='red',
                 support=True, order=order(2, due=1801, ack='yes'),
                 report=dict(code=5, detail='C'), away=dict(code=13, due=1203)),
            dict(id='dima', name='Dmitri', online=True, leader=True, group='Blue', teamId='red'),
            dict(id='other', name='Eva', online=True, group='Blue', teamId='blue',
                 report=dict(code=5, detail='Private'))
        ]
        self.room = dict(now=610, host='bridge', connected=True, frozen=False, members=members,
                         teams={'red': order(due=908, text='Hangar'), 'blue': order(text='Other')})
        self.room['global'] = order(due=1207, text='Cover')
        self.pilot, self.ivan = members[1:3]

    def render(self, lang='de'):
        return instruments.hud_frame(dict(lang=lang, room=self.room, me='pilot'))

    def test_group_scope_and_three_command_levels(self):
        data = self.render()
        ctx = data['panorama']
        self.assertEqual((ctx['leader'],ctx['label'],ctx['ship']), ('Dmitri','Blue','Pisces'))
        self.assertEqual([x['name'] for x in ctx['people']], ['Dmitri','Ivan'])
        self.assertEqual([x['rank'] for x in ctx['people']], [1,2])
        self.assertNotIn('Private', repr(data))
        self.assertNotIn('Other', repr(data))
        self.assertIn('Pilot', ctx['role'])
        self.assertIn('AFK', ctx['me']['report'])
        self.assertIn('Munition', ctx['me']['report'])
        self.assertEqual((ctx['me']['away'],ctx['me']['due']), (570,3))
        lines = [op[4] for op in panorama.compose(data, 1)[0]['ops'] if op[0] == 't']
        for val in ['09:57','04:58','00:03','09:30','Cover','Hangar']:
            self.assertIn(val, lines)
        self.assertEqual(ctx['me']['cmd'], 'Position halten · A')
        self.ivan.update(teamId='blue')
        self.assertNotIn('Ivan', repr(self.render()))
        self.pilot.update(teamId='')
        self.assertFalse(self.render()['panorama']['people'])

    def test_independent_timers_no_implicit_return(self):
        def peer():
            return self.render()['panorama']['people'][1]
        p = peer()
        self.assertEqual((p['state'],p['away'],p['due'],p['answer']), (4,593,1191,1))
        self.assertIn('AFK', p['report'])
        self.assertIn('Munition', p['report'])
        self.room['now'] = 1203
        self.assertEqual((peer()['state'],peer()['away'],peer()['due']), (3,0,598))
        self.assertIn('Rückkehr offen', peer()['report'])
        self.ivan.update(away=None, report=dict(code=14), needs=[5])
        self.assertIn('Munition', peer()['report'])
        self.assertIsNone(peer()['away'])
        self.ivan['order']['ack'] = 'done'
        self.assertIsNone(peer()['due'])
        self.assertEqual(peer()['answer'],3)

    def test_manual_health_and_localization(self):
        for state, expected in [(1,'300'),(2,'200')]:
            self.ivan['health'] = state
            p = self.render('ru')['panorama']['people'][1]
            self.assertEqual(p['state'],state)
            self.assertIn(expected, p['report'])
            self.assertNotIn('id',p)
        self.ivan.update(health=0, away=None, report=dict(code=-1,text='Wounded'))
        self.assertEqual(self.render('en')['panorama']['people'][1]['state'],0)
        for language, index in instruments.LANGUAGE.items():
            data = self.render(language)
            self.assertEqual(data['panorama']['lang'], index)
            self.assertIn(instruments._WORDS['commands'][2][index], data['panorama']['me']['cmd'])

    def test_native_data_without_telemetry_and_demo_isolation(self):
        ins = instruments.Instruments()
        self.addCleanup(ins.close)
        self.assertIsNone(ins.view('en','pilot',self.room))
        self.assertFalse(ins.snapshot()['hud'])
        ins.action('hud', {'preview':True,'demo':True,'width':1920,'height':1080})
        demo = ins.view('en','pilot',self.room)
        self.assertTrue(demo['demo'])
        self.assertIn('DEMO', repr(demo['ops']))
        self.assertNotIn('Hangar', repr(demo['ops']))
        ins.action('hud', {'preview':True,'demo':False})
        live = ins.view('en','pilot',self.room)
        self.assertFalse(live['demo'])
        self.assertIn('Hangar', repr(live['ops']))
        self.assertNotIn('Private', repr(live['ops']))
        ins._outbox = queue.Queue(maxsize=1)
        ins._publish(self.render('en'))
        raw = json.loads(ins._outbox.get_nowait())
        cols = panorama.layout(ins._settings,(0,0,1920,1080),len(raw['panorama']['people']))[0]
        self.assertEqual(live['ops'],panorama.compose(raw,cols)[0]['ops'])
        ins.action('hud', {'preview':False})
        self.assertIsNone(ins.view('en','pilot',self.room))

    def test_preferences_do_not_persist_demo_or_session_data(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'hud.json'
            with patch.object(instruments, '_settings_path', return_value=path):
                ins = instruments.Instruments()
                self.addCleanup(ins.close)
                details = dict(preview=True,demo=True,scale=170,alpha=35,monitor=2,x=145,y=57,top=False)
                snap = ins.action('hud', details)
                self.assertTrue(snap['settingsSaved'])
                self.assertEqual(set(json.loads(path.read_text())), set(instruments.DEFAULTS))
                reopened = instruments.Instruments()
                self.addCleanup(reopened.close)
                self.assertEqual(reopened.snapshot()['settings'],snap['settings'])
                self.assertIsNone(reopened.view('en','pilot',self.room))
                with patch.object(instruments, '_save_settings', return_value=False):
                    self.assertFalse(ins.action('hud', dict(details, x=20))['settingsSaved'])

    def test_original_dashboard_extent_and_paging(self):
        for lang in instruments.LANGUAGE.values():
            frame = panorama.demo(0,lang)
            for cols in (1,2):
                art,w,h = panorama.compose(frame,cols)
                self.assertEqual((w,h),(385+400*cols,202))
                for op in art['ops']:
                    self.assertLessEqual(op[1]+op[3],w)
                    self.assertLess(op[2],h)
                    if op[0]=='r':
                        self.assertLessEqual(op[2]+op[4],h)
            self.assertIn('Olga',repr(panorama.compose(frame,1)))
            frame['elapsed'] = 8
            self.assertIn('Nina',repr(panorama.compose(frame,1)))
            self.assertIn('Atlas',repr(panorama.compose(frame,1)))
        for n in range(1,13):
            self.assertEqual(panorama.layout({},(0,0,3840,2160),n)[0],(n+2)//3)
        for rect in [(-2560,-130,2560,1440),(0,0,1920,1080),(1920,0,1280,720),(0,0,640,480)]:
            for scale in [40,89,100,170]:
                for n in [0,1,6,9,21,49]:
                    for top in [True,False]:
                        for d in [0,67,65535]:
                            cols,s,(x,y,w,h) = panorama.layout(dict(x=d,y=d,top=top,scale=scale),rect,n)
                            a,b,W,H = rect
                            self.assertTrue(a<=x<x+w<=a+W and b<=y<y+h<=b+H)
                            self.assertGreaterEqual(cols,1)


if __name__ == '__main__':
    unittest.main()

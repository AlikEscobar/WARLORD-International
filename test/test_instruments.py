"""Offline local telemetry and HUD tests. No game, credentials or sockets."""
from types import SimpleNamespace
import secrets
import threading
import time
import tempfile
from pathlib import Path
import unittest
from unittest.mock import patch

import instruments
import panorama


class InstrumentsTest(unittest.TestCase):
    def setUp(self):
        self.ins = instruments.Instruments()
        self.addCleanup(self.ins.close)

    def test_disconnect_ignores_earlier_receiver_and_stale_values(self):
        stop = self.ins._stop
        self.ins._result(stop, 'live', (time.monotonic(), 'Pilot', {'hp': 56}))
        self.assertTrue(self.ins.snapshot()['live'])
        self.ins._result(stop, 'live', (time.monotonic() - 7, 'Pilot', {'hp': 56}))
        state = self.ins.snapshot()
        self.assertEqual((state['live'], state['name'], state['values'], state['status']),
                         (False, '', {}, 'stale'))
        self.ins.action('disconnect', {})
        self.ins._result(stop, 'live', (time.monotonic(), 'Old', {'hp': 100}))
        self.assertFalse(self.ins.snapshot()['live'])

    def test_training_without_dependencies(self):
        with patch.object(instruments, '_reader', return_value=None):
            ins = instruments.Instruments()
        key = secrets.token_hex()
        state = ins.action('connect', {'phrase': key})
        self.assertEqual(state['status'], 'missing')
        self.assertNotIn(key, repr(state))
        for value in [None, '', '  ', 'a\nb', 'a' * 513, '❌']:
            with self.assertRaises(ValueError):
                ins.action('connect', {'phrase': value})

    def test_only_local_stream_and_selected_values(self):
        stop = self.ins._stop
        done = threading.Event()
        data = SimpleNamespace(health=SimpleNamespace(current=4, max=8),
                               oxygen=SimpleNamespace(current=8, max=10),
                               hunger=SimpleNamespace(current=0, max=0),
                               thirst=SimpleNamespace(current=90, max=100),
                               heart_rate=72, HasField=lambda _: False)
        actor = SimpleNamespace(HasField=lambda _: True, vitals=data,
                                state=SimpleNamespace(seat_name='Cockpit', player_name='Pilot'))
        frame = SimpleNamespace(actor=actor, vehicle=SimpleNamespace(state=SimpleNamespace(name='C8R')))
        key = secrets.token_hex()
        stream = SimpleNamespace(FromString=None)
        test = self

        class FakeChannel:
            def __enter__(self):
                return self

            def __exit__(self, *args):
                self.close()

            def unary_stream(self, path, **kwargs):
                test.assertEqual(path, '/sc.game.telemetry.v1.GameTelemetryService/TelemetryStream')

                def events(request, metadata):
                    test.assertEqual(metadata, (('authorization', 'Bearer ' + key),))
                    yield frame
                    done.set()
                    self.cancel.wait(2)

                return events

            def close(self):
                self.cancel.set()

        class Local:
            @staticmethod
            def insecure_channel(address, options):
                test.assertEqual(address, '127.0.0.1:2942')
                test.assertIn(('grpc.enable_http_proxy', 0), options)
                channel = FakeChannel()
                channel.cancel = threading.Event()
                return channel

        self.ins._reader = (Local, stream)
        self.ins.action('connect', {'phrase': key})
        self.assertTrue(stop.is_set())
        self.assertTrue(done.wait(1))
        state = self.ins.snapshot()
        self.assertEqual(state['name'], 'Pilot')
        self.assertNotIn(key, repr(state))
        self.assertEqual(state['values'], {'hp': 50, 'o2': 80, 'thirst': 90,
                                           'pulse': 72, 'ship': 'C8R', 'seat': 'Cockpit'})
        self.assertEqual(self.ins.action('disconnect', {})['status'], 'off')

    def test_commands_and_reports_are_local_to_group(self):
        crew = [
            dict(id='a', name='Pilot', online=True, group='Deck', leader=True,
                 order={'text': 'Depart', 'due': 121, 'ack': 'yes'}),
            dict(id='b', name='Crew', online=True, group='Deck',
                 report={'text': 'AFK', 'due': 180}),
            dict(id='c', name='Medic', online=True, group='Rescue'),
        ]
        room = dict(now=120, host='a', title='Exercise', connected=True, frozen=False,
                    members=crew, teams={'Deck': {'text': 'Take off', 'due': 150}})
        room['global'] = {'text': 'Escort', 'due': 0}
        payload = dict(lang='ru', room=room, me='a')
        frame = instruments.hud_frame(payload)
        self.assertEqual(frame['deadlines17'], [None, 30])
        ctx = frame['panorama']
        self.assertEqual(ctx['me']['due'], 1)
        self.assertEqual(ctx['me']['answer'], 1)
        self.assertEqual([p['name'] for p in ctx['people']], ['Crew'])
        self.assertEqual(ctx['people'][0]['away'], 60)
        art, width, height = panorama.compose(frame, 1)
        self.assertEqual((width, height), (785, 202))
        for text in ('Depart', 'Take off', 'Escort', 'AFK'):
            self.assertIn(text, repr(art))
        crew[1]['report'] = {'text': 'Wounded · Assist'}
        hurt = instruments.hud_frame(payload)['panorama']['people'][0]
        self.assertEqual((hurt['state'], hurt['report']), (1, '300 · Assist'))
        for changed in [{'frozen': True}, {'connected': False}, {'members': []}]:
            empty = instruments.hud_frame(dict(payload, room=dict(room, **changed)))
            self.assertNotIn('Depart', repr(panorama.compose(empty, 1)))

    def test_only_hud_placement_persists(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'prefs.json'
            with patch.object(instruments, '_settings_path', return_value=path):
                secret = secrets.token_hex()
                instruments._save_settings(dict(x=204, scale=88, top=False, phrase=secret))
                self.assertNotIn(secret, path.read_text())
                expected = dict(instruments.DEFAULTS, x=204, scale=88, top=False)
                self.assertEqual(instruments._load_settings(), expected)
                path.write_bytes(b'broken')
                self.assertEqual(instruments._load_settings(), instruments.DEFAULTS)

    def test_hud_fits_multiple_displays(self):
        for monitor in [(-1920, 0, 1920, 1080), (0, 0, 640, 480), (0, 0, 3840, 2160)]:
            for n in (0, 1, 4, 49):
                for scale in [50, 100, 150]:
                    pref = dict(scale=scale, x=83, y=18)
                    _, _, (x, y, w, h) = panorama.layout(pref, monitor, n)
                    left, top, width, height = monitor
                    self.assertLessEqual(w + x, left + width)
                    self.assertLessEqual(h + y, top + height)


if __name__ == '__main__':
    unittest.main()

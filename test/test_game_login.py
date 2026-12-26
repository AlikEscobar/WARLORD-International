"""Regression checks for the local live-mode sign-in path."""
import time
import unittest
from unittest.mock import patch
import instruments
from main import App
from network import Problem
from selftest import local_endpoint


class LoginTest(unittest.IsolatedAsyncioTestCase):
    async def test_unavailable_and_wrong_handle_are_distinct(self):
        app=App()
        self.addCleanup(app.close)
        request=dict(op='create',title='Flight',name='Example Pilot',
                     training=False,address=local_endpoint())
        with self.assertRaisesRegex(Problem,'^telemetry$'):
            await app.command(request)
        s=app.ins
        s._sample=(time.monotonic(),'Example_Pilot',{'hp':83})
        s._status='live'
        with self.assertRaisesRegex(Problem,'^handle$'):
            await app.command(request)
        self.assertIsNone(app.f)
        await app.command(dict(request,name='Example_Pilot'))
        self.assertTrue(app.f)
        app.update_permission()
        self.assertTrue(app.f.permitted)
        await app.command(dict(op='disconnect'))
        self.assertFalse(app.f.permitted)

    def test_paste_validation(self):
        self.assertEqual(instruments.normalize_phrase('\u200b  test-phrase\r\n'), 'test-phrase')
        self.assertEqual(instruments.normalize_phrase('x'*128),'x'*128)
        for bad in (None, '', '\u200b', 'x'*129,'ab\ncd','✖'):
            with self.assertRaises(ValueError):
                instruments.normalize_phrase(bad)

    def test_safe_error_reason(self):
        class Err:
            def code(self):
                return type('Status',(),dict(name='UNAVAILABLE'))
            def details(self):
                return 'WinError 10061 + opaque details'
        self.assertEqual(instruments.rpc_reason(Err()),'NO_SERVICE')
        with patch.object(Err,'details',return_value=None):
            self.assertEqual(instruments.rpc_reason(Err()),'UNAVAILABLE')

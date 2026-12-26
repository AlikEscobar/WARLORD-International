"""Loopback regressions for the game reader. Never access a real credential or game."""
from concurrent.futures import ThreadPoolExecutor
import secrets
import threading
import time
import unittest
from unittest.mock import Mock, patch

import instruments


class ReconnectTests(unittest.TestCase):
    def setUp(self):
        reader = instruments._reader()
        if reader is None:
            self.skipTest("Optional game telemetry libraries are missing")
        self.grpc, self.response = reader
        self.secret = secrets.token_hex(18)
        self.calls = []
        self.release = threading.Event()
        self.behaviors = []
        pool = ThreadPoolExecutor(max_workers=4)
        self.addCleanup(pool.shutdown)
        server = self.grpc.server(pool)
        handler = self.grpc.unary_stream_rpc_method_handler(self.stream)
        server.add_generic_rpc_handlers((self.grpc.method_handlers_generic_handler(
            'sc.game.telemetry.v1.GameTelemetryService', {'TelemetryStream': handler}),))
        port = server.add_insecure_port('127.0.0.1:0')
        server.start()
        self.addCleanup(lambda: server.stop(0).wait(4))
        for key, value in [('TARGET', '127.0.0.1:%d' % port),
                           ('RETRY_DELAY', .16), ('IDLE_TIMEOUT', .38)]:
            config = patch.object(instruments, key, value)
            config.start()
            self.addCleanup(config.stop)
        self.ins = instruments.Instruments()
        self.addCleanup(self.ins.close)
        self.vault = Mock()
        self.ins._cache = self.vault

    def stream(self, request, context):
        index = len(self.calls)
        self.calls.append(time.monotonic())
        mode = self.behaviors[index] if index < len(self.behaviors) else 'ok'
        metadata = dict(context.invocation_metadata())
        if metadata.get('authorization') != 'Bearer ' + self.secret or mode == 'deny':
            # Exercise the case where a service echoes sensitive input in error text.
            context.abort(self.grpc.StatusCode.UNAUTHENTICATED, 'private ' + self.secret)
        if mode == 'busy':
            context.abort(self.grpc.StatusCode.RESOURCE_EXHAUSTED, 'private ' + self.secret)
        if mode == 'gate':
            while context.is_active() and not self.release.wait(.01):
                pass
        if mode == 'empty':
            return
        frame = self.response()
        frame.actor.state.player_name = 'Pilot%d' % (index + 1)
        while context.is_active():
            if mode != 'silent':
                yield frame.SerializeToString()
                if mode == 'eof':
                    return
                if mode == 'stall':
                    mode = 'silent'
            time.sleep(.025)

    def private(self, snap):
        self.assertNotIn(self.secret, repr(snap))
        self.assertNotIn('Bearer ', repr(snap))
        return snap

    def wait(self, **expected):
        deadline = time.monotonic() + 5
        while time.monotonic() < deadline:
            snap = self.private(self.ins.snapshot())
            if all(snap[k] == v for k, v in expected.items()):
                return snap
            time.sleep(.01)
        self.fail('Expected %r, last sanitized snapshot %r' % (expected, snap))

    def connect(self, *modes, remember=False):
        self.behaviors = list(modes)
        self.private(self.ins.action('connect', {'phrase': self.secret, 'remember': remember}))

    def test_short_stream_preserves_fresh_frame_and_resubscribes(self):
        self.connect('eof', remember=True)
        self.wait(reason='STREAM_ENDED', live=True, name='Pilot1')
        self.wait(live=True, name='Pilot2', reason='', attempts=2)
        self.vault.write.assert_called_once_with(self.secret)

    def test_silent_initial_stream_is_cancelled(self):
        self.connect('silent')
        self.wait(reason='NO_FRAMES', live=False, samples=0)
        self.wait(live=True, name='Pilot2', attempts=2)
        self.vault.write.assert_not_called()

    def test_silent_after_one_frame_expires_and_recovers(self):
        with patch.object(instruments, 'MAX_AGE', .15):
            self.connect('stall')
            self.wait(live=True, name='Pilot1')
            self.wait(live=False, status='stale', name='', values={})
            self.wait(live=True, name='Pilot2', attempts=2)

    def test_denial_neither_retries_nor_saves(self):
        self.connect('deny', remember=True)
        self.wait(status='denied', reason='UNAUTHENTICATED', receiving=False,
                  live=False, savedGame=False, samples=0)
        time.sleep(2 * instruments.RETRY_DELAY)
        self.assertEqual(len(self.calls), 1)
        self.vault.write.assert_not_called()
        self.private(self.ins.snapshot())

    def test_retries_are_rate_limited_and_stop_on_disconnect(self):
        self.connect('busy', 'empty', 'busy')
        self.wait(reason='RESOURCE_EXHAUSTED', attempts=1)
        self.wait(reason='STREAM_ENDED', attempts=2)
        self.wait(reason='RESOURCE_EXHAUSTED', attempts=3)
        self.private(self.ins.action('disconnect', {}))
        time.sleep(2 * instruments.RETRY_DELAY)
        self.assertEqual(len(self.calls), 3)
        for previous, current in zip(self.calls, self.calls[1:]):
            self.assertGreaterEqual(current - previous, instruments.RETRY_DELAY * .85)

    def test_remember_only_after_valid_frame_then_forget(self):
        self.connect('empty', 'gate', remember=True)
        self.wait(reason='STREAM_ENDED', live=False, samples=0, savedGame=False)
        self.wait(attempts=2)
        self.vault.write.assert_not_called()
        self.release.set()
        self.wait(live=True, savedGame=True, name='Pilot2')
        self.vault.write.assert_called_once_with(self.secret)
        state = self.private(self.ins.action('forgetGame', {}))
        self.assertFalse(state['savedGame'])
        self.vault.remove.assert_called_once_with()

    def test_windows_autoconnect_uses_mocked_vault(self):
        self.vault.read.return_value = self.secret
        with patch.object(instruments, 'WINDOWS', True), \
                patch('game_vault.GameSecret', return_value=self.vault):
            self.ins.autoconnect()
        self.wait(live=True, name='Pilot1', savedGame=True)
        self.vault.read.assert_called_once_with()
        self.vault.write.assert_not_called()


if __name__ == '__main__':
    unittest.main()

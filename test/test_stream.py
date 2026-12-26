"""Optional synthetic game stream on a random loopback port, no real game needed."""
from concurrent.futures import ThreadPoolExecutor
import secrets
import time
import unittest
from unittest.mock import patch
import instruments


class StreamTest(unittest.TestCase):
    def test_synthetic_stream(self):
        reader=instruments._reader()
        if reader is None:
            self.skipTest("Optional gRPC game dependencies are absent")
        grpc,response=reader
        signal=secrets.token_hex(16)
        def synthetic(request,context):
            if dict(context.invocation_metadata()).get('authorization')!='Bearer '+signal:
                context.abort(grpc.StatusCode.UNAUTHENTICATED,'test')
            v=response()
            v.actor.state.player_name='ExamplePilot'
            v.actor.vitals.health.current=70
            v.actor.vitals.health.max=100
            while context.is_active():
                yield v.SerializeToString()
                time.sleep(.06)
        def wait(ins,status):
            deadline=time.monotonic()+5
            while time.monotonic()<deadline and ins.snapshot()['status']!=status:
                time.sleep(.04)
            self.assertEqual(ins.snapshot()['status'],status)
        service='sc.game.telemetry.v1.GameTelemetryService'
        with ThreadPoolExecutor(max_workers=2) as pool:
            server=grpc.server(pool)
            server.add_generic_rpc_handlers((grpc.method_handlers_generic_handler(
                service,{'TelemetryStream':grpc.unary_stream_rpc_method_handler(synthetic)}),))
            port=server.add_insecure_port('127.0.0.1:0')
            server.start()
            ins=instruments.Instruments()
            original=grpc.insecure_channel
            def channel(target,**options):
                self.assertEqual(target,'127.0.0.1:2942')
                return original('127.0.0.1:'+str(port),**options)
            try:
                with patch.object(grpc,'insecure_channel',channel):
                    ins.action('connect',{'phrase':'invalid-test'})
                    wait(ins,'denied')
                    ins.action('connect',{'phrase':signal})
                    wait(ins,'live')
                    self.assertEqual(ins.snapshot()['name'],'ExamplePilot')
                    self.assertEqual(ins.snapshot()['values']['hp'],70)
                    self.assertNotIn(signal,repr(ins.snapshot()))
                    ins.action('disconnect',{})
                    self.assertFalse(ins.snapshot()['live'])
            finally:
                ins.close()
                server.stop(0).wait(5)

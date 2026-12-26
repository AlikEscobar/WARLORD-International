"""Standard-library integration checks for ephemeral WARLORD identities."""

from concurrent.futures import ThreadPoolExecutor
import hashlib
from pathlib import Path
import socket
import ssl
import tempfile
import unittest
from unittest.mock import patch

from peer_identity import Identity, verify


class IdentityTests(unittest.TestCase):
    def test_signing(self):
        alice, bob = Identity(), Identity()
        self.assertRegex(alice.id, '^[a-f0-9]{64}$')
        self.assertRegex(alice.pin, '^[a-f0-9]{64}$')
        self.assertNotEqual(alice.id, bob.id)
        self.assertNotEqual(alice.pin, bob.pin)
        self.assertNotEqual(alice.id, alice.pin)
        for msg in (b'', b'Alpha\x00Beta', bytes(range(256)) * 256):
            sig = alice.sign(msg)
            self.assertRegex(sig, '^[a-f0-9]{128}$')
            self.assertTrue(verify(alice.id, msg, sig))
            self.assertFalse(verify(bob.id, msg, sig))
            self.assertFalse(verify(alice.id, msg + b'!', sig))
            for bad in (None, '', [0], 'G' * 128, ' ' + sig, sig[:-1]):
                self.assertFalse(verify(alice.id, msg, bad))
                self.assertFalse(verify(bad, msg, sig))
        self.assertFalse(verify(alice.id, None, sig))
        with self.assertRaises(TypeError):
            alice.sign('not a byte string')

    def test_threads(self):
        alice = Identity()

        def dispatch(i):
            data = str(i).encode('ascii')
            return verify(alice.id, data, alice.sign(data))

        with ThreadPoolExecutor(8) as pool:
            self.assertTrue(all(pool.map(dispatch, range(256))))

    def test_tls_and_cleanup(self):
        with tempfile.TemporaryDirectory() as directory:
            with patch.object(tempfile, 'tempdir', directory):
                server = Identity()
                self.assertEqual(list(Path(directory).iterdir()), [])
        self.assertEqual(server.context.minimum_version, ssl.TLSVersion.TLSv1_3)
        client = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
        client.minimum_version = ssl.TLSVersion.TLSv1_3
        # The certificate fingerprint is the trust anchor for this socket.
        client.check_hostname = False
        client.verify_mode = ssl.CERT_NONE
        a, b = socket.socketpair()
        a.settimeout(5)
        b.settimeout(5)

        def reply():
            with server.context.wrap_socket(a, server_side=True) as conn:
                self.assertEqual(conn.recv(1), b'?')
                conn.sendall(b'!')

        with a, b, ThreadPoolExecutor(1) as pool:
            future = pool.submit(reply)
            with client.wrap_socket(b) as conn:
                self.assertEqual(hashlib.sha256(conn.getpeercert(binary_form=True)).hexdigest(),
                                 server.pin)
                self.assertEqual(conn.version(), 'TLSv1.3')
                conn.sendall(b'?')
                self.assertEqual(conn.recv(1), b'!')
            future.result()


if __name__ == '__main__':
    unittest.main()

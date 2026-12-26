"""One process, one ephemeral signing identity and a separate pinned TLS endpoint.

Use the OpenSSL EVP and X.509 APIs shipped with the runtime (1.1.1 or 3.x).
Only the TLS key crosses the ssl.load_cert_chain file interface, encrypted with
a fresh in-memory password. Do not copy the temporary PEM into any profile.
"""

import ctypes as ct
import ctypes.util
from contextlib import ExitStack
import hashlib
import os
from pathlib import Path
import re
import secrets
import ssl
import sys
import tempfile
import weakref


def _load():
    if os.name == 'nt':
        root = Path(sys.executable).resolve().parent
        # Load from the runtime, never the working directory or search PATH.
        candidates = [folder / lib for folder in (root, root / 'DLLs')
                      for lib in ('libcrypto-3.dll', 'libcrypto-1_1.dll')]
    else:
        candidates = ('libcrypto.so.3', 'libcrypto.so.1.1', ct.util.find_library('crypto'))
    for name in candidates:
        if name:
            try:
                return ct.CDLL(str(name))
            except OSError:
                continue
    raise RuntimeError('OpenSSL libcrypto 1.1.1 or 3.x required')


_lib = _load()
P, I, L, N, B = ct.c_void_p, ct.c_int, ct.c_long, ct.c_size_t, ct.c_char_p
# Explicit prototypes matter on 64-bit Windows where sizeof(long) is four.
_ABI = {
    'ERR_clear_error': (None,),
    'OBJ_txt2nid': (I, B),
    'EVP_PKEY_CTX_new_id': (P, I, P),
    'EVP_PKEY_CTX_free': (None, P),
    'EVP_PKEY_keygen_init': (I, P),
    'EVP_PKEY_keygen': (I, P, ct.POINTER(P)),
    'EVP_PKEY_free': (None, P),
    'EVP_PKEY_get_raw_public_key': (I, P, P, ct.POINTER(N)),
    'EVP_PKEY_new_raw_public_key': (P, I, P, B, N),
    'EVP_MD_CTX_new': (P,),
    'EVP_MD_CTX_free': (None, P),
    'EVP_DigestSignInit': (I, P, P, P, P, P),
    'EVP_DigestSign': (I, P, P, ct.POINTER(N), B, N),
    'EVP_DigestVerifyInit': (I, P, P, P, P, P),
    'EVP_DigestVerify': (I, P, B, N, B, N),
    'X509_new': (P,),
    'X509_free': (None, P),
    'X509_set_version': (I, P, L),
    'X509_get_serialNumber': (P, P),
    'ASN1_INTEGER_set': (I, P, L),
    'X509_getm_notBefore': (P, P),
    'X509_getm_notAfter': (P, P),
    'X509_gmtime_adj': (P, P, L),
    'X509_set_pubkey': (I, P, P),
    'X509_get_subject_name': (P, P),
    'X509_NAME_add_entry_by_txt': (I, P, B, I, B, I, I, I),
    'X509_set_issuer_name': (I, P, P),
    'X509_sign': (I, P, P, P),
    'EVP_aes_256_cbc': (P,),
    'BIO_s_mem': (P,),
    'BIO_new': (P, P),
    'BIO_free': (I, P),
    'BIO_ctrl_pending': (N, P),
    'BIO_read': (I, P, P, I),
    'PEM_write_bio_X509': (I, P, P),
    'PEM_write_bio_PrivateKey': (I, P, P, P, B, I, P, P),
}
for _name, (_result, *_args) in _ABI.items():
    _fn = getattr(_lib, _name)
    _fn.argtypes, _fn.restype = _args, _result


def _ok(value):
    if not value or value < 0:
        _lib.ERR_clear_error()
        raise RuntimeError('OpenSSL operation failed. Check Ed25519 availability.')
    return value


_ED25519 = _ok(_lib.OBJ_txt2nid(b'ED25519'))


def _own(stack, value, free):
    stack.callback(free, _ok(value))
    return value


def _key():
    with ExitStack() as stack:
        ctx = _own(stack, _lib.EVP_PKEY_CTX_new_id(_ED25519, None), _lib.EVP_PKEY_CTX_free)
        _ok(_lib.EVP_PKEY_keygen_init(ctx))
        result = P()
        _ok(_lib.EVP_PKEY_keygen(ctx, ct.byref(result)))
        return _ok(result.value)


def _pem(stack, write, *args):
    bio = _own(stack, _lib.BIO_new(_ok(_lib.BIO_s_mem())), _lib.BIO_free)
    _ok(write(bio, *args))
    length = _ok(_lib.BIO_ctrl_pending(bio))
    output = ct.create_string_buffer(length)
    if _lib.BIO_read(bio, output, length) != length:
        raise RuntimeError('Could not export PEM')
    return output.raw


def _tls():
    password = secrets.token_hex(32).encode('ascii')
    with ExitStack() as stack:
        key = _own(stack, _key(), _lib.EVP_PKEY_free)
        cert = _own(stack, _lib.X509_new(), _lib.X509_free)
        _ok(_lib.X509_set_version(cert, 2))
        serial = _ok(_lib.X509_get_serialNumber(cert))
        _ok(_lib.ASN1_INTEGER_set(serial, 1 + secrets.randbelow(2**30)))
        _ok(_lib.X509_gmtime_adj(_ok(_lib.X509_getm_notBefore(cert)), -300))
        _ok(_lib.X509_gmtime_adj(_ok(_lib.X509_getm_notAfter(cert)), 7 * 86400))
        _ok(_lib.X509_set_pubkey(cert, key))
        name = _ok(_lib.X509_get_subject_name(cert))
        _ok(_lib.X509_NAME_add_entry_by_txt(name, b'CN', 0x1001, b'WARLORD', -1, -1, 0))
        _ok(_lib.X509_set_issuer_name(cert, name))
        _ok(_lib.X509_sign(cert, key, None))
        pem = _pem(stack, _lib.PEM_write_bio_X509, cert)
        encrypted = _pem(stack, _lib.PEM_write_bio_PrivateKey, key,
                         _ok(_lib.EVP_aes_256_cbc()), password, len(password), None, None)
    der = ssl.PEM_cert_to_DER_cert(pem.decode('ascii'))
    server = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    server.minimum_version = ssl.TLSVersion.TLSv1_3
    server.num_tickets = 0
    with tempfile.TemporaryDirectory(prefix='warlord-tls-') as folder:
        path = Path(folder) / 'endpoint.pem'
        with os.fdopen(os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), 'wb') as bundle:
            bundle.write(encrypted + pem)
        server.load_cert_chain(path, password=password)
    return server, hashlib.sha256(der).hexdigest()


class Identity:
    """The owner keeps a strong reference for the lifetime of the operation."""

    def __init__(self):
        self._key = _key()
        weakref.finalize(self, _lib.EVP_PKEY_free, self._key)
        out, n = ct.create_string_buffer(32), N(32)
        _ok(_lib.EVP_PKEY_get_raw_public_key(self._key, out, ct.byref(n)))
        if n.value != 32:
            raise RuntimeError('Unexpected public key length')
        self.id = out.raw.hex()
        self.context, self.pin = _tls()

    def sign(self, message: bytes) -> str:
        if type(message) is not bytes:
            raise TypeError('Expected bytes')
        with ExitStack() as stack:
            ctx = _own(stack, _lib.EVP_MD_CTX_new(), _lib.EVP_MD_CTX_free)
            _ok(_lib.EVP_DigestSignInit(ctx, None, None, None, self._key))
            out, n = ct.create_string_buffer(64), N(64)
            _ok(_lib.EVP_DigestSign(ctx, out, ct.byref(n), message, len(message)))
            if n.value != 64:
                raise RuntimeError('Unexpected signature length')
            return out.raw.hex()


def verify(public_hex: str, message: bytes, signature_hex: str) -> bool:
    """Verify exact bytes against a separately authenticated public key."""
    if (type(message) is not bytes or type(public_hex) is not str
            or type(signature_hex) is not str
            or not re.fullmatch('[a-f0-9]{64}', public_hex)
            or not re.fullmatch('[a-f0-9]{128}', signature_hex)):
        return False
    public, signature = bytes.fromhex(public_hex), bytes.fromhex(signature_hex)
    try:
        with ExitStack() as stack:
            key = _own(stack, _lib.EVP_PKEY_new_raw_public_key(_ED25519, None, public, len(public)),
                       _lib.EVP_PKEY_free)
            ctx = _own(stack, _lib.EVP_MD_CTX_new(), _lib.EVP_MD_CTX_free)
            _ok(_lib.EVP_DigestVerifyInit(ctx, None, None, None, key))
            return _lib.EVP_DigestVerify(ctx, signature, len(signature), message, len(message)) == 1
    except RuntimeError:
        return False
    finally:
        _lib.ERR_clear_error()

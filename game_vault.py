"""One fixed generic credential for Warlord on the current Windows account."""
import os
import ctypes as C
from ctypes import wintypes as W

GENERIC = 1
LOCAL_MACHINE = 2
NOT_FOUND = 1168

class Credential(C.Structure):
    _fields_ = [
        ('Flags', W.DWORD), ('Type', W.DWORD), ('TargetName', W.LPWSTR),
        ('Comment', W.LPWSTR), ('LastWritten', W.FILETIME),
        ('CredentialBlobSize', W.DWORD), ('CredentialBlob', C.c_void_p),
        ('Persist', W.DWORD), ('AttributeCount', W.DWORD),
        ('Attributes', C.c_void_p), ('TargetAlias', W.LPWSTR), ('UserName', W.LPWSTR),
    ]

class GameSecret:
    def __init__(self):
        self.target='Warlord/P2P/StarCitizen/LocalTelemetry'
        self.api=None
        if os.name!='nt':return
        lib=C.WinDLL('advapi32',use_last_error=True)
        ptr=C.POINTER(Credential)
        for k,r,args in (
            ('CredReadW',W.BOOL,[W.LPCWSTR,W.DWORD,W.DWORD,C.POINTER(ptr)]),
            ('CredWriteW',W.BOOL,[ptr,W.DWORD]),
            ('CredDeleteW',W.BOOL,[W.LPCWSTR,W.DWORD,W.DWORD]),
            ('CredFree',None,[C.c_void_p])):
            f=getattr(lib,k)
            f.argtypes=args
            f.restype=r
        self.api=lib

    def read(self):
        if self.api is None:return None
        entry=C.POINTER(Credential)()
        if not self.api.CredReadW(self.target,GENERIC,0,C.byref(entry)):
            code=C.get_last_error()
            if code==NOT_FOUND:return None
            raise C.WinError(code)
        try:
            item=entry.contents
            if not (item.CredentialBlob and 0<item.CredentialBlobSize<=512):
                raise OSError('Invalid credential')
            return C.string_at(item.CredentialBlob,item.CredentialBlobSize).decode('ascii')
        finally:
            self.api.CredFree(entry)

    def write(self,phrase):
        if self.api is None:raise OSError('Windows required')
        b=phrase.encode('ascii')
        if not 0<len(b)<=512:raise ValueError('Length')
        buf=C.create_string_buffer(b)
        item=Credential(Type=GENERIC,TargetName=self.target,UserName='Warlord',
                        CredentialBlob=C.addressof(buf),CredentialBlobSize=len(b),
                        Persist=LOCAL_MACHINE)
        try:
            if not self.api.CredWriteW(C.byref(item),0):raise C.WinError(C.get_last_error())
        finally:
            C.memset(C.addressof(buf),0,len(buf))

    def remove(self):
        if self.api is None:raise OSError('Windows required')
        if not self.api.CredDeleteW(self.target,GENERIC,0):
            code=C.get_last_error()
            if code!=NOT_FOUND:raise C.WinError(code)

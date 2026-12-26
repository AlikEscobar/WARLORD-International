"""Windows HUD using only our own transparent, click-through windows.

Input comes from the launcher's anonymous pipe. No network or game memory access.
"""
import ctypes as C
from ctypes import wintypes as W
import json
import os
import sys
import threading
import time

import windoworder
import panorama

def win(read):

    u=C.WinDLL('user32',use_last_error=True);g=C.WinDLL('gdi32',use_last_error=True)
    P=C.c_void_p;I=C.c_int;S=C.c_wchar_p;R=W.RECT
    def fn(d,n,r,*a):
        f=getattr(d,n);f.argtypes=a;f.restype=r;return f
    def check(v):
        if not v:raise C.WinError(C.get_last_error())
        return v
    if hasattr(u,'SetThreadDpiAwarenessContext'):fn(u,'SetThreadDpiAwarenessContext',P,P)(-4)
    monitors=[]
    cb=C.WINFUNCTYPE(I,P,P,C.POINTER(R),W.LPARAM)
    @cb
    def add(m,dc,r,l):
        a=r.contents;monitors.append((a.left,a.top,a.right-a.left,a.bottom-a.top));return 1
    check(fn(u,'EnumDisplayMonitors',I,P,P,cb,W.LPARAM)(None,None,add,0))
    monitors.sort(key=lambda a:a[:2]!=(0,0))
    if not monitors:raise RuntimeError('No monitor')
    create=fn(u,'CreateWindowExW',P,W.DWORD,S,S,W.DWORD,I,I,I,I,P,P,P,P)
    # Each monitor has its own click-through surface. Never mix
    # SetLayeredWindowAttributes with UpdateLayeredWindow on the same window.
    windows=[check(create(0x080800A8,'STATIC','Warlord HUD',0x80000000,
                     0,0,1,1,None,None,None,None)) for _ in monitors]
    class Size(C.Structure):
        _fields_=[('cx',W.LONG),('cy',W.LONG)]
    present=fn(u,'UpdateLayeredWindow',I,P,P,C.POINTER(W.POINT),
               C.POINTER(Size),P,C.POINTER(W.POINT),W.DWORD,P,W.DWORD)
    visible=fn(u,'IsWindowVisible',I,P)
    flush=fn(g,'GdiFlush',I)
    pos=fn(u,'SetWindowPos',I,P,P,I,I,I,I,I)
    show=fn(u,'ShowWindow',I,P,I)
    get=fn(u,'GetDC',P,P);release=fn(u,'ReleaseDC',I,P,P)
    screen=check(get(None));dc=check(fn(g,'CreateCompatibleDC',P,P)(screen))
    bitmap=check(fn(g,'CreateCompatibleBitmap',P,P,I,I)(screen,max(1100,max(m[2] for m in monitors)),960));release(None,screen)
    select=fn(g,'SelectObject',P,P,P);select(dc,bitmap)
    fn(g,'SetBkMode',I,P,I)(dc,1)
    color=fn(g,'SetTextColor',W.DWORD,P,W.DWORD)
    fill=fn(u,'FillRect',I,P,C.POINTER(R),P)
    draw=fn(u,'DrawTextW',I,P,S,I,C.POINTER(R),I)

    makefont=fn(g,'CreateFontW',P,*([I]*13+[S]))
    brush=fn(g,'CreateSolidBrush',P,W.DWORD)
    peek=fn(u,'PeekMessageW',I,C.POINTER(W.MSG),P,I,I,I)
    dispatch=fn(u,'DispatchMessageW',C.c_ssize_t,C.POINTER(W.MSG))
    msg=W.MSG()
    brushes={};fonts={}
    def px(x):return round(x*s)
    def rgb(hexcolor):
        return int.from_bytes(bytes.fromhex(hexcolor[1:]),'little')
    def paint(display,lang):
        for op in display['ops']:
            if op[0]=='r':
                _,x,y,w,height,c=op
                if c not in brushes:brushes[c]=check(brush(rgb(c)))
                fill(dc,C.byref(R(px(x),px(y),px(x)+max(1,px(w)),px(y)+max(1,px(height)))),brushes[c])
            else:
                _,x,y,w,v,n,c,align=op
                face='Segoe UI Symbol' if v and v[0] in '●☆☠✚◷◈⚑◎✓⌃↳○★' and len(v)<=3 else 'Segoe UI'
                if lang in (5,6) and any('\u3000'<=c<='\u9fff' or '\uff00'<=c<='\uffef' for c in v):
                    face='Microsoft YaHei UI' if lang==5 else 'Yu Gothic UI'
                k=(px(n),face)
                if k not in fonts:fonts[k]=check(makefont(-k[0],0,0,0,600,0,0,0,1,0,0,4,0,face))
                select(dc,fonts[k]);color(dc,rgb(c))
                draw(dc,v,-1,C.byref(R(px(x),px(y-n),px(x+w),px(y+n))),0x8824 | 0x800 | 0x8000|{'c':1,'l':0,'r':2}[align])
    watch=windoworder.Watch(windoworder.Desktop(u,fn,pos),windows)
    def present_window(wnd,where,shown,index):
        flush()
        check(present(wnd,None,C.byref(W.POINT(*where[:2])),C.byref(Size(*where[2:])),
                      dc,C.byref(W.POINT(0,0)),0,C.byref(blend),2))
        if shown.get(index)!=where or not visible(wnd) or (refresh_now and not (watch.api.style(wnd,-20)&8)):
            check(pos(wnd,-1,*where,0x50))
            shown[index]=where
        if not visible(wnd):raise RuntimeError('Monitor %d: Windows visibility check failed'%(index+1))
    old={};refresh=0
    pref={}
    previous=None
    targets=[]
    blend=(C.c_ubyte*4)(0,0,224,0)
    while True:
        while peek(C.byref(msg),None,0,0,1):dispatch(C.byref(msg))
        data=read()
        if data is None:break
        now=time.monotonic()
        settings=data['settings']
        if settings!=pref:
            pref=settings
            previous=None
        refresh_now=now>=refresh
        if data!=previous or refresh_now:
            monitor=pref['monitor']
            if monitor>len(monitors):monitor=1
            targets=([monitor-1] if 1<=monitor<=len(monitors) else list(range(len(monitors))))
            for k,window in enumerate(windows):
                if k not in targets and visible(window):
                    show(window,0)
                    old.pop(k,None)
            blend[2]=round(255*pref['alpha']/100)
            for i in targets:
                x,y,w,h=monitors[i]
                cols,s,where=panorama.layout(pref,monitors[i],len(data['panorama']['people']))
                art,width,height=panorama.compose(data,cols)
                paint(art,data['panorama']['lang'])
                present_window(windows[i],where,old,i)
            previous=data
            if refresh_now:refresh=now+1
        watch.sample(targets)
        time.sleep(.095)

def run():
    # Keep at most one frame. A closed pipe also closes the native display.
    state = [None]
    done = threading.Event()

    def frames():
        try:
            while True:
                data = sys.stdin.buffer.readline(512 * 1024)
                if not data or not data.endswith(b'\n'):
                    return
                state[0] = time.monotonic(), json.loads(data)
        finally:
            done.set()

    threading.Thread(target=frames, daemon=True).start()

    def read():
        while not state[0]:
            if done.wait(.05):
                return None
        if done.is_set():
            return None
        stamp, data = state[0]
        if time.monotonic() - stamp > 7:
            # Browser closed, suspended, or disconnected. Never freeze active orders.
            lang = data['panorama']['lang']
            lost = ['HUD pausiert', 'HUD приостановлен', 'HUD paused',
                    'HUD en pause', 'HUD en pausa','HUD 已暂停','HUD 一時停止中','HUD in pausa','HUD pausado','HUD gepauzeerd'][lang]
            return placeholder(data['settings'], lost, lang)
        return data

    win(read)


def placeholder(settings, text='WARLORD', lang=2):
    mine = dict(name='WARLORD', cmd='—', report='—', due=None, answer=None,
                away=None, warn=False, state=3)
    return dict(panorama=dict(people=[], me=mine, lang=lang, leader='—',
                              role='—', label='—', ship=''),
                notice=text, elapsed=0, settings=settings)


if __name__ == '__main__' and os.name == 'nt':
    run()

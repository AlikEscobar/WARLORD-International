"""Per-user UI preferences, independent of the random localhost origin."""
import json
import os
import re
import tempfile
from instruments import _settings_path, LANGUAGE
from network import ensure

def path():
    config=_settings_path()
    return config.with_name('p2p-workspace.json') if config else None

def read():
    target=path()
    try:
        if target and target.stat().st_size < 2000000:
            with target.open(encoding='utf8') as f:
                obj=json.load(f)
                if type(obj) is dict:
                    if not isinstance(obj.get('lang'),str) or obj.get('lang') not in LANGUAGE:
                        obj.pop('lang',None)
                    return {k:v for k,v in obj.items() if k in ('templates','photo','symbols','lang')}
    except (OSError,ValueError,RecursionError):
        pass
    return {}

def write(current, key, value):
    if key=='templates':
        ensure(isinstance(value,list) and len(value)<=100)
        for t in value:
            ensure(type(t) is dict and set(t)<=set(('example','example11','demo11','name','groups','ships')))
            ensure(isinstance(t['groups'],list) and isinstance(t['ships'],list) and len(t['groups'])>0)
            for x in t['ships']+t['groups']:
                ensure(type(x) is dict and not {'people','peer','app13','order','lead','o'}.intersection(x))
    elif key=='photo':
        ensure(type(value) is str and len(value)<190000 and
               (not value or re.fullmatch(r'data:image/(?:jpeg|png);base64,[A-Za-z0-9+/=]+',value)))
    elif key=='symbols':
        ensure(type(value) is int and value in (0,1,2))
    elif key=='lang':
        ensure(isinstance(value,str) and value in LANGUAGE)
    else:
        raise ValueError('setting')
    output={**current,key:value}
    data=json.dumps(output,ensure_ascii=False,separators=(',',':')).encode('utf-8')
    ensure(len(data)<1900000)
    target=path()
    ensure(target is not None,'storage')
    target.parent.mkdir(parents=True,exist_ok=True)
    temp=None
    try:
        with tempfile.NamedTemporaryFile(dir=target.parent,delete=False) as f:
            temp=f.name
            f.write(data)
        os.replace(temp,target)
        temp=None
    finally:
        if temp:
            os.unlink(temp)
    return output

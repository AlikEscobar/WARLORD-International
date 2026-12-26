"""Private Game Telemetry reader and Windows HUD for WARLORD.

These snapshots are for the authenticated loopback UI only. Never include a
snapshot, character name read from the game, or passphrase in network data.
"""
import json
import math
import os
from pathlib import Path
import queue
import re
import subprocess
import sys
import tempfile
import threading
import time

from overlay import placeholder
import panorama

MAX_AGE = 6.0
IDLE_TIMEOUT = 9.0
RETRY_DELAY = 2.0
TARGET = '127.0.0.1:2942'
METHOD = '/sc.game.telemetry.v1.GameTelemetryService/TelemetryStream'
_IMPORT_FAULT = '' 
WINDOWS = os.name == 'nt'
DEFAULTS = dict(monitor=1, scale=100, alpha=88, x=0, y=0, top=True)
LANGUAGE = {'de': 0, 'ru': 1, 'en': 2, 'fr': 3, 'es': 4, 'zh': 5, 'ja': 6, 'it': 7, 'pt': 8, 'nl': 9}


def _reader():
    global _IMPORT_FAULT
    try:
        _IMPORT_FAULT = 'GRPC_IMPORT'
        import grpc
        _IMPORT_FAULT = 'PROTOBUF_IMPORT'
        from sc.game.telemetry.v1.api_pb2 import TelemetryStreamResponse
        _IMPORT_FAULT = ''
        return grpc, TelemetryStreamResponse
    except Exception:
        # Training can run with only the Python standard library, including
        # on machines missing the native gRPC extension or the matching ABI.
        return None


def select_values(frame):
    actor = frame.actor
    ship = frame.vehicle.state
    out = {}

    def add(key, value):
        if isinstance(value, str):
            if value.strip() and value.isprintable():
                out[key] = value.strip()[:90]
        elif math.isfinite(value) and abs(value) < 1e9:
            out[key] = round(value, 2)

    if actor.HasField('vitals'):
        vitals = actor.vitals
        for key, reading in [('hp', vitals.health), ('o2', vitals.oxygen),
                             ('hunger', vitals.hunger), ('thirst', vitals.thirst)]:
            if reading.max > 0:
                add(key, 100 * reading.current / reading.max)
        if vitals.HasField('body_temperature'):
            add('temp', vitals.body_temperature.current)
        if vitals.heart_rate > 0:
            add('pulse', vitals.heart_rate)
    add('ship', ship.name or ship.class_name)
    add('seat', actor.state.seat_name)
    return out


def _integer(value, low, high, default):
    return min(high, max(low, value)) if type(value) is int else default


def _preferences(old, payload):
    pref = old.copy()
    for field, lo, hi in [('x', 0, 65535), ('y', 0, 65535), ('monitor', 0, 32),
                          ('scale', 40, 170), ('alpha', 35, 100)]:
        pref[field] = _integer(payload.get(field), lo, hi, old[field])
    if type(payload.get('top')) is bool:
        pref['top'] = payload['top']
    return pref


def _settings_path():
    root = os.environ.get('LOCALAPPDATA')
    if WINDOWS and root and Path(root).is_absolute():
        return Path(root) / 'WARLORD' / 'p2p-hud.json'
    try:
        root = os.environ.get('XDG_CONFIG_HOME')
        config = Path(root) if root and Path(root).is_absolute() else Path.home() / '.config'
        return config / 'WARLORD' / 'p2p-hud.json'
    except (RuntimeError, OSError):
        return None


def _load_settings():
    path = _settings_path()
    if path:
        try:
            with path.open('rb') as f:
                saved = json.loads(f.read(2048))
            if isinstance(saved, dict):
                return _preferences(DEFAULTS, saved)
        except (OSError, ValueError, RecursionError):
            pass
    return DEFAULTS.copy()


def _save_settings(settings):
    # Only persist the six display preferences, never credentials or room data.
    path = _settings_path()
    if not path:
        return False
    temp = None
    try:
        path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
            temp = Path(f.name)
            f.write(json.dumps(_preferences(DEFAULTS, settings)).encode('ascii'))
        temp.replace(path)
        return True
    except OSError:
        if temp:
            try:
                temp.unlink(missing_ok=True)
            except OSError:
                pass
        return False


def normalize_phrase(value):
    """Paste is allowed from a text field or the game's clipboard button."""
    if not isinstance(value, str):
        raise ValueError('phrase')
    value = value.strip().strip('\ufeff\u200b').strip()
    if not (0 < len(value) <= 128 and value.isascii() and value.isprintable()):
        raise ValueError('phrase')
    return value


def rpc_reason(exc):
    # Never show raw RPC details or metadata. Only these stable codes may reach the UI.
    code = exc.code().name
    if code == 'UNAVAILABLE':
        details = (exc.details() or '').lower()
        if any(s in details for s in ('10061', 'connection refused', 'actively refused',
                                       'connect: refused', 'connectex: no connection')):
            return 'NO_SERVICE'
    return code


class Instruments:
    def __init__(self):
        self._lock = threading.RLock()
        self._reader = _reader()
        self._fault = '' if self._reader else (_IMPORT_FAULT or 'READER_MISSING')
        self._attempts = 0
        self._received = 0
        self._actor = False
        self._cache = None
        self._cached = False
        self._cache_error = False
        self._save_on_success = False
        self._stop = threading.Event()
        self._channel = None
        self._sample = None
        self._status = 'off' if self._reader else 'missing'
        self._proc = None
        self._outbox = None
        self._settings = _load_settings()
        self._hud_error = ''
        self._settings_saved = True
        self._native_demo = False
        self._preview = False
        self._preview_demo = False
        self._preview_size = (1920, 1080)
        self._demo_since = time.monotonic()
        self._monitors = []

    def snapshot(self):
        with self._lock:
            sample = self._sample
            live = sample is not None and 0 <= time.monotonic() - sample[0] < MAX_AGE
            status = ('live' if live else 'stale' if sample and self._status=='live'
                      else self._status)
            age = round(max(0,time.monotonic()-sample[0]),1) if sample else None
            if self._proc and self._proc.poll() is not None:
                self._stop_hud()
                self._hud_error = 'error'
            return dict(live=live, status=status, available=bool(self._reader),
                        actor=bool(live and self._actor), age=age, reason=self._fault,
                        attempts=self._attempts, samples=self._received,
                        receiving=self._status in ('waiting','live','retry'),
                        vault=bool(self._cache), savedGame=self._cached, saveError=self._cache_error,
                        name=sample[1] if live else '',
                        values=dict(sample[2]) if live else {},
                        windows=WINDOWS, hud=self._proc is not None,
                        hudError=self._hud_error, settings=self._settings.copy(),
                        settingsSaved=self._settings_saved, hudDemo=self._native_demo)

    def _demo(self, lang):
        elapsed = int(time.monotonic() - self._demo_since) % 660
        return panorama.demo(elapsed, LANGUAGE.get(lang, 2))

    def view(self, lang, me, room):
        """Local preview, drawn from the same 0.19.3 display list as the native HUD."""
        with self._lock:
            if not self._preview:
                return None
            frame = self._demo(lang) if self._preview_demo else hud_frame(
                dict(lang=lang, me=me, room=room))
            count = len(frame['panorama']['people'])
            cols = panorama.layout(self._settings, (0, 0, *self._preview_size), count)[0]
            art, width, height = panorama.compose(frame, cols)
            return dict(ops=art['ops'], width=width, height=height, count=count,
                        demo=self._preview_demo, monitors=self._monitors)

    def autoconnect(self):
        # Only the Windows user's opt-in P2P credential. No legacy secrets are imported.
        if WINDOWS and self._reader:
            try:
                from game_vault import GameSecret
                self._cache = GameSecret()
                saved = self._cache.read()
                if saved:
                    self._cached = True
                    self.action('connect',{'phrase':saved})
            except (OSError,ValueError,AttributeError,ImportError):
                self._cache_error = True

    def _result(self, stop, status, sample=None, reason='', actor=True):
        with self._lock:
            if stop is not self._stop or stop.is_set():
                return
            self._status,self._fault=status,reason
            if status!='retry':
                self._sample=sample
                self._actor=bool(sample and actor)
            if sample:
                self._received+=1

    def _verify_saved(self, stop, phrase):
        with self._lock:
            if stop is not self._stop or stop.is_set() or not self._save_on_success:
                return
            self._save_on_success=False
            try:
                self._cache.write(phrase)
                self._cached=True
                self._cache_error=False
            except (OSError,ValueError,AttributeError):
                self._cache_error=True

    def _listen(self, stop, phrase, channel, response):
        stream = channel.unary_stream(METHOD, response_deserializer=response.FromString)
        call = stream(b'', metadata=(('authorization', 'Bearer ' + phrase),))
        finished, expired = threading.Event(),threading.Event()
        last = time.monotonic()
        def watch():
            while not finished.is_set() and not stop.is_set():
                left = IDLE_TIMEOUT-(time.monotonic()-last)
                if left<=0:
                    expired.set()
                    call.cancel()
                    return
                finished.wait(left)
        if callable(getattr(call,'cancel',None)):
            threading.Thread(target=watch,daemon=True).start()
        prev_seq=None
        next_sample=0
        try:
            for frame in call:
                if stop.is_set():
                    break
                seq=getattr(getattr(frame,'header',None),'sequence',0)
                if seq and seq==prev_seq:
                    continue
                prev_seq=seq
                last=time.monotonic()
                if last<next_sample:
                    continue
                next_sample=last+.25
                actor=not hasattr(frame,'HasField') or frame.HasField('actor')
                name=getattr(frame.actor.state,'player_name','').strip()
                if not name.isprintable() or len(name)>64:
                    name=''
                sample=(last,name,select_values(frame))
                self._result(stop,'live',sample,actor=actor)
                self._verify_saved(stop,phrase)
        except Exception:
            if not expired.is_set():
                raise
        finally:
            finished.set()
        return 'NO_FRAMES' if expired.is_set() else 'STREAM_ENDED'

    def _receive(self, stop, phrase):
        grpc, response = self._reader
        options = [('grpc.enable_http_proxy', 0), ('grpc.use_local_subchannel_pool', 1)]
        try:
            while not stop.is_set():
                with grpc.insecure_channel(TARGET, options=options) as channel:
                    with self._lock:
                        if stop.is_set() or self._stop is not stop:
                            return
                        self._attempts+=1
                        self._channel=channel
                    try:
                        reason=self._listen(stop,phrase,channel,response)
                    except grpc.RpcError as exc:
                        reason=rpc_reason(exc)
                        if reason in ('UNAUTHENTICATED','PERMISSION_DENIED'):
                            self._result(stop,'denied',reason=reason)
                            return
                        if reason not in ('NO_SERVICE','UNAVAILABLE','CANCELLED','DEADLINE_EXCEEDED',
                                           'UNKNOWN','RESOURCE_EXHAUSTED','ABORTED'):
                            self._result(stop,'error',reason=reason)
                            return
                    finally:
                        with self._lock:
                            if self._channel is channel:
                                self._channel=None
                # A clean EOF or transport interruption does not invalidate a recent frame.
                # MAX_AGE still limits permission to act in a live operation.
                self._result(stop,'retry',reason=reason)
                stop.wait(RETRY_DELAY)
        except Exception:
            self._result(stop,'error',reason='RECEIVER_ERROR')

    def _disconnect(self):
        self._stop.set()
        self._save_on_success=False
        if self._channel:
            self._channel.close()
            self._channel=None
        self._sample=None
        self._actor=False
        self._attempts=self._received=0
        self._status='off' if self._reader else 'missing'
        if self._reader:
            self._fault=''

    @staticmethod
    def _pump(proc, outbox):
        try:
            with proc.stdin:
                while proc.poll() is None:
                    try:
                        data = outbox.get(timeout=.5)
                    except queue.Empty:
                        continue
                    if data is None:
                        return
                    proc.stdin.write(data)
                    proc.stdin.flush()
        except (OSError, ValueError):
            pass

    def _stop_hud(self):
        proc = self._proc
        self._proc = self._outbox = None
        self._native_demo = False
        if proc and proc.poll() is None:
            try:
                proc.terminate()
                proc.wait(timeout=1)
            except (OSError, subprocess.TimeoutExpired):
                try:
                    proc.kill()
                except OSError:
                    pass

    def _publish(self, frame):
        if self._outbox is None:
            return
        frame['settings'] = self._settings
        data = (json.dumps(frame, ensure_ascii=True, allow_nan=False) + '\n').encode('ascii')
        if len(data) >= 512 * 1024:
            raise ValueError('frame')
        # Never let a stalled game monitor block the UI or network thread.
        try:
            self._outbox.get_nowait()
        except queue.Empty:
            pass
        self._outbox.put_nowait(data)

    def _hud(self, payload):
        if type(payload.get('on')) is not bool and type(payload.get('preview')) is not bool:
            raise ValueError('hud')
        if 'preview' in payload:
            if not self._preview and payload['preview'] is True:
                try:
                    self._monitors = [r[2:] for r in panorama.screens()][:32]
                except (OSError, AttributeError):
                    self._monitors = []
            self._preview = payload['preview'] is True
            demo = payload.get('demo') is True
            if demo and not self._preview_demo and not self._native_demo:
                self._demo_since = time.monotonic()
            self._preview_demo = demo
            self._preview_size = (
                _integer(payload.get('width'), 1, 65535, self._preview_size[0]),
                _integer(payload.get('height'), 1, 65535, self._preview_size[1]))
        new = _preferences(self._settings, payload)
        if new != self._settings or not self._settings_saved:
            self._settings = new
            self._settings_saved = _save_settings(new)
        if 'on' not in payload:
            return
        self._hud_error = ''
        if not payload['on']:
            self._stop_hud()
        elif not WINDOWS:
            self._hud_error = 'windows'
        elif not self._proc or self._proc.poll() is not None:
            try:
                path = Path(__file__).resolve().with_name('overlay.py')
                self._proc = subprocess.Popen(
                    [sys.executable, str(path)], cwd=str(path.parent),
                    stdin=subprocess.PIPE, stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL, creationflags=subprocess.CREATE_NO_WINDOW)
                self._outbox = queue.Queue(maxsize=1)
                threading.Thread(target=self._pump, args=(self._proc, self._outbox),
                                 daemon=True).start()
                self._publish(placeholder(self._settings))
            except OSError:
                self._stop_hud()
                self._hud_error = 'error'
        if self._proc:
            self._native_demo = payload.get('nativeDemo') is True

    def action(self, op, payload):
        if not isinstance(payload, dict):
            raise ValueError('payload')
        with self._lock:
            if op in ('connect','resumeGame'):
                if op=='resumeGame':
                    if not self._cache or not self._cached:
                        raise ValueError('vault')
                    value=self._cache.read()
                else:
                    value=payload.get('phrase')
                phrase=normalize_phrase(value)
                self._disconnect()
                if self._reader:
                    self._status='waiting'
                    self._save_on_success=bool(self._cache and payload.get('remember') is True)
                    self._stop=threading.Event()
                    threading.Thread(target=self._receive, args=(self._stop, phrase),
                                     daemon=True).start()
            elif op=='forgetGame':
                if self._cache:
                    self._save_on_success=False
                    self._cache.remove()
                    self._cached=False
                    self._cache_error=False
            elif op == 'disconnect':
                self._disconnect()
            elif op == 'hud':
                self._hud(payload)
            elif op == 'update':
                if self._proc:
                    self._publish(self._demo(payload.get('lang')) if self._native_demo
                                  else hud_frame(payload))
            else:
                raise ValueError('op')
            return self.snapshot()

    def close(self):
        with self._lock:
            self._disconnect()
            self._stop_hud()


def _text(value, default='—', limit=160):
    if not isinstance(value, str):
        return default
    return ''.join(ch for ch in value[:limit] if ch.isprintable()).strip() or default


def _seconds(value):
    return value if type(value) in (float, int) and 0 < value < 10**11 else 0


# The same command, report, and job numbers as the 0.19.3 team boards.
# Load a local, packaged dictionary once. No translated strings go over P2P.
with Path(__file__).with_name('labels14.json').open(encoding='utf-8-sig') as file:
    _WORDS = json.load(file)


def hud_frame(payload):
    """Project just the local group. Lost links must never show live orders."""
    lang = LANGUAGE.get(payload.get('lang', 'en'), 2)
    labels = panorama.WORDS[lang]
    room = payload.get('room') or {}
    members = room.get('members') or []
    my_id = payload.get('me')
    me = next((p for p in members if p.get('id') == my_id), None)
    if not me or not room.get('connected') or room.get('frozen'):
        note = ('Keine Verbindung', 'Нет связи', 'Disconnected', 'Déconnecté', 'Sin conexión','连接已断开','切断しました','Disconnesso','Desconectado','Verbinding verbroken')[lang]
        if room.get('frozen'):
            note = ('Befehle pausiert', 'Приказы приостановлены', 'Orders paused',
                    'Ordres suspendus', 'Órdenes en pausa','命令已暂停','命令を一時停止中','Ordini sospesi','Ordens suspensas','Bevelen gepauzeerd')[lang]
        return placeholder({}, note, lang)

    now = _seconds(room.get('now'))
    host = room.get('host')
    # A translated label isn't a reliable group ID. Multiple escorts can have
    # their own "Deck" unit and a reserve player doesn't belong to any unit.
    def team(p):
        return p.get('teamId', p.get('group')) or ''

    team_id = team(me)
    crew = [p for p in members if team_id and team(p) == team_id]
    chief = next((p for p in crew if p.get('leader')),
                 next((p for p in crew if p.get('id') == host), {}))

    def phrase(category, code, default=''):
        options = _WORDS[category]
        if type(code) is int and 0 <= code < len(options):
            return options[code][lang]
        return default

    def message(entry, category='commands'):
        text = _text(entry.get('text'), '')
        detail = _text(entry.get('detail'), '')
        name = phrase(category, entry.get('code'))
        if name:
            return ' · '.join(filter(None, (name, detail)))
        if detail and detail not in text:
            return ' · '.join(filter(None, (text, detail)))
        return text or '—'

    def remaining(entry):
        due = _seconds(entry.get('due'))
        if not due:
            return None
        return _integer(math.ceil(due - now), 0, 359999, 0) if now else 0

    def person(member):
        order = member.get('order') or {}
        report = member.get('report') or {}
        absent = member.get('away') or {}
        answer = order.get('ack')
        ack = None
        if order:
            ack = answer if type(answer) is int and 0 <= answer <= 3 else (
                {'yes': 1, 'no': 2, 'done': 3}.get(answer, 0))
        state = _integer(member.get('health'), 0, 3, 0)
        code = report.get('code')
        text = message(report, 'reports') if report and code not in (12, 13) else ''
        # Old 0.25 snapshots only had free text and a shared report/away clock.
        # Keep that fallback isolated from 0.26 custom messages (code == -1).
        if code is None and report:
            match = re.fullmatch(r'(200|300|Tot|Dead|Verwundet|Wounded)(\s*[·:–—-]\s*.*)?',
                                 text, re.IGNORECASE)
            if match:
                state = 2 if match[1].casefold() in ('200', 'tot', 'dead') else 1
                text = phrase('health', state) + (match[2] or '')
            elif not absent and (remaining(report) is not None or text.casefold() == 'afk'):
                absent, text = report, ''
        elif not absent and code in (12, 13):
            absent = report
        needs = [phrase('reports', c) for c in member.get('needs', []) if c != code]
        if needs:
            text = ' · '.join(filter(None, (text, *needs)))
        if state in (1, 2):
            vital = phrase('health', state)
            if not text.startswith(vital):
                text = ' · '.join(filter(None, (vital, text)))
        away = remaining(absent)
        if absent:
            if away == 0:
                flag = 'hud18noOff' if absent.get('code') == 12 else 'hud18noReturn'
                status = _WORDS[flag][lang]
            else:
                status = message(absent, 'reports')
            text = ' · '.join(filter(None, (text, status)))
            if state not in (1, 2):
                state = 3 if away == 0 else 4
        if not member.get('online'):
            state, text, away = 3, ('Offline', 'Не в сети', 'Offline', 'Hors ligne', 'Sin conexión','连接已断开','切断しました','Disconnesso','Desconectado','Verbinding verbroken')[lang], None
        lead = member.get('leader') or member.get('id') == host
        deputy = member.get('support') or member.get('deputy')
        return dict(name=_text(member.get('name'), limit=64),
                    rank=1 if lead else 2 if deputy else 0, state=state,
                    cmd=message(order), answer=ack, due=None if ack == 3 else remaining(order),
                    report=text or phrase('health', state, '—'), away=away,
                    warn=bool(state != 3 and (needs or state in (1, 2)
                              or (report and code not in (7, 8, 12, 13, 14)))))

    job = me.get('job')
    where = _text(me.get('bay'), '', limit=48)
    role = phrase('jobs193', job) if job else _text(me.get('role'), '', limit=60)
    if not role or (job == 0 and role == 'Member'):
        role = phrase('jobs193', 17 if my_id == host else 18 if me.get('leader') else 0)
    if not team_id and my_id != host:
        role = ('Warte auf Zuweisung', 'Ожидание назначения', 'Waiting for assignment',
                'En attente d’affectation', 'Esperando asignación','等待分配','配属待ち','In attesa di incarico','Aguardando função','Wacht op indeling')[lang]
    if where and where not in role:
        role += ' · ' + where
    if me.get('stance'):
        stance = phrase('stances', me.get('stance'))
        if stance:
            role += ' · ' + stance
    if room.get('training'):
        role += ' · ' + ('Übung', 'Учения', 'Drill', 'Exercice', 'Ejercicio','训练','訓練','Esercitazione','Treino','Oefening')[lang]

    people = [person(p) for p in crew if p.get('id') != my_id][:49]
    people.sort(key=lambda p: {1: 0, 2: 1, 0: 2}[p['rank']])
    label = _text(me.get('group'))
    ship = _text(me.get('vessel'), '')
    if ship and label == ship:
        label = ''
    elif ship and label.startswith(ship + ' · '):
        label = label[len(ship) + 3:]
    panel = dict(people=people, me=person(me), lang=lang, role=role,
                 leader=_text(chief.get('name'), limit=64), label=label, ship=ship)
    fleet = room.get('global') or {}
    group = ((room.get('teams') or {}).get(team_id) or {}) if team_id else {}
    return dict(panorama=panel, elapsed=int(now or time.monotonic()), notice='',
                brief16=[[labels[0], message(fleet)], [labels[1], message(group)]],
                deadlines17=[remaining(fleet), remaining(group)])

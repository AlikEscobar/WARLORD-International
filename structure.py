"""Fleet planner wire model and command hierarchy. All handles are opaque.

A plan is a projection of the editor. It never contains contacts, invitations,
photos, biographies, telemetry, browser state, historical orders or source HTML.
The roster in the signed snapshot remains authoritative for connected players.
"""
import re
import time

from network import HEX, ensure, packed

# Stable indices in the 0.19.3 planner and labels14.json.
JOBS = ('Member', 'Scout', 'Close combat', 'Heavy gunner', 'Medic', 'Engineer',
        'Sniper', 'Evacuation pilot', 'Pilot', 'Captain', 'Turret gunner',
        'Bridge', 'Supplies', 'Radar', 'Driver', 'Vehicle gunner',
        'Vehicle commander', 'FleetCom', 'Team leader')
GROUPS = ('Flagship', 'Ground team', 'Medical team', 'Escort', 'Air wing', 'Support')
# The planner indexes the embedded vehicle catalogue by the exact model name.
VEHICLES = frozenset((
    'Nova', 'Storm', 'Ursa', 'Ursa Fortuna', 'Lynx', 'MTC', 'Cyclone', 'Cyclone TR',
    'Cyclone RN', 'Cyclone RC', 'G12', 'G12a', 'G12r', 'STV', 'UTV', 'PTV',
    'HM6 Spartan', 'HM6 Auxilia', 'Storm AA', 'HM6 Ballista', 'HM6 Centurion',
    'Cyclone AA', 'Cyclone MT', 'MDC', 'Ursa Medivac', 'ROC', 'ROC-DS', 'CSV-SM',
    'Mule', 'MFC', 'RAPTOR', 'Dragonfly Yellowjacket', 'Dragonfly Black', 'Nox',
    'Nox Kue', 'HoverQuad', 'X1', 'X1 Velocity', 'X1 Force', 'Pulse', 'Pulse LX',
    'Ranger RC', 'Ranger TR', 'Ranger CV', 'ATLS', 'ATLS GEO', 'ATLS IKTI Akuma'))
MAX_ID = 9999999999
MAX_PLAN = 96 * 1024


def number(value, high, low=0):
    ensure(type(value) is int and low <= value <= high)
    return value


def flag(value):
    ensure(type(value) is bool)
    return value


def label(value, n, optional=False):
    ensure(type(value) is str and len(value) <= n)
    value = value.strip()
    ensure((optional or value) and value.isprintable() and '<' not in value and '>' not in value)
    return value


def entries(raw, key, limit):
    rows = raw.get(key, [])
    ensure(type(rows) is list and len(rows) <= limit and all(type(r) is dict for r in rows))
    return rows


def indexed(rows, prefix):
    idx = {}
    for r in rows:
        key = r.get('id')
        ensure(type(key) is str and re.fullmatch(prefix + '[0-9]{1,10}', key) and key not in idx)
        idx[key] = r
    return idx


def link(row, key, idx):
    val = row.get(key, '')
    ensure(type(val) is str and (not val or val in idx))
    return val


def ship_config(c):
    ensure(type(c) is dict)
    def optional(k, maximum):
        if c.get(k) is not None:
            return number(c[k], maximum)
    return dict(m=optional('m', 60), r=optional('r', 60), h=number(c.get('h'), 4),
                cap=optional('cap', 99), ref=label(c.get('ref', ''), 200, True))


def ensure_bridge(plan, members, host):
    """Make bridge command follow the elected identity even across failover."""
    if not plan['groups']:
        return
    root = plan['groups'][0]
    captain = next((p for p in plan['people'] if p.get('peer') == host), None)
    if captain is None:
        ensure(len(plan['people']) < 150, 'full')
        used = {p['id'] for p in plan['people']}
        while 'p' + str(plan['id']) in used:
            plan['id'] += 1
        ensure(plan['id'] < MAX_ID, 'full')
        key = 'p' + str(plan['id'])
        plan['id'] += 1
        captain = dict(id=key, peer=host, name=members[host]['name'], g='', s='', job=0, h=0)
        plan['people'].append(captain)
    for g in plan['groups']:
        if g is not root and g['lead'] == captain['id']:
            g['lead'], g['sup'] = g['sup'], ''
        if g['sup'] == captain['id']:
            g['sup'] = ''
    vessel = next(v for v in plan['ships'] if v['g'] == root['id'])
    if captain['g'] != root['id']:
        captain.update(g=root['id'], s=vessel['id'], job=11)
        captain.pop('bay', None)
    elif not captain['s']:
        captain['s'] = vessel['id']
    root['lead'] = captain['id']


def clean_plan(raw, members, host):
    """Check all relationships before deriving roles. Only return known fields."""
    ensure(type(raw) is dict and all(k in raw for k in ('people', 'groups', 'ships')))
    crews = indexed(entries(raw, 'people', 150), 'p')
    teams = indexed(entries(raw, 'groups', 64), 'g')
    vessels = indexed(entries(raw, 'ships', 256), '[vs]')
    plan = dict(id=number(raw.get('id'), MAX_ID), groups=[], people=[], ships=[])
    if raw.get('plan9'):
        plan['plan9'] = label(raw['plan9'], 55)
    root = next(iter(teams), '')
    berths = {}
    for key, raw_ship in vessels.items():
        ground = flag(raw_ship.get('ground', False))
        gid = link(raw_ship, 'g', teams)
        name = label(raw_ship.get('name'), 65)
        ensure(name not in ('__proto__', 'constructor', 'prototype'))
        ship = dict(id=key, name=name, g=gid)
        if 'ground' in raw_ship:
            ship['ground'] = ground
        if ground:
            ensure(name in VEHICLES and (not gid or teams[gid].get('type') in (1, 2, 5)))
        elif gid:
            berths[gid] = berths.get(gid, 0) + 1
        if 'fold' in raw_ship:
            ship['fold'] = flag(raw_ship['fold'])
        for field in ('base', 'haul'):
            if field not in raw_ship:
                continue
            carrier = ship[field] = link(raw_ship, field, vessels)
            if carrier:
                ensure(gid and carrier != key and not vessels[carrier].get('ground'))
                ensure((field == 'haul') == ground)
                if field == 'base':
                    ensure(teams[gid].get('type') == 4)
                    parent = link(vessels[carrier], 'g', teams)
                    ensure(parent and teams[parent].get('type') != 4)
        if 'phase' in raw_ship:
            ship['phase'] = number(raw_ship['phase'], 2)
        if raw_ship.get('cfg') is not None:
            ensure(not ground)
            ship['cfg'] = ship_config(raw_ship['cfg'])
        plan['ships'].append(ship)

    peers = set()
    seats = set()
    for key, p in crews.items():
        gid = link(p, 'g', teams)
        sid = link(p, 's', vessels)
        ensure(not sid or (gid and vessels[sid].get('g') == gid))
        job = number(p.get('job', 0), len(JOBS)-1)
        person = dict(id=key, g=gid, s=sid, job=job, h=number(p.get('h', 0), 3))
        if p.get('peer', '') != '':
            peer = p['peer']
            ensure(type(peer) is str and HEX.fullmatch(peer) and peer in members and peer not in peers)
            person.update(peer=peer, name=members[peer]['name'])
            peers.add(peer)
        else:
            person['name'] = label(p.get('name'), 32)
        if p.get('bay'):
            bay = p['bay']
            ensure(type(bay) is str and re.fullmatch('[TR][1-9][0-9]?', bay))
            if job == 10 and sid:
                ensure((sid, bay) not in seats)
                seats.add((sid, bay))
                person['bay'] = bay
        plan['people'].append(person)

    remaining = 400
    escorts = 0
    for key, g in teams.items():
        kind = number(g.get('type'), 5)
        ensure((kind == 0) == (key == root))
        if kind in (0, 3):
            ensure(berths.get(key) == 1)
        if kind == 3:
            escorts += 1
            ensure(escorts <= 6)
        parent = link(g, 'parent191', teams) or (root if kind else '')
        ensure(not parent if not kind else
               parent == root or (kind != 3 and teams[parent].get('type') == 3))
        group = dict(id=key, type=kind, name=label(g.get('name', ''), 65, True),
                     parent191=parent, fold=flag(g.get('fold', False)),
                     lead=link(g, 'lead', crews), sup=link(g, 'sup', crews))
        for seat in (group['lead'], group['sup']):
            ensure(not seat or crews[seat].get('g') == key)
        ensure(not group['sup'] or group['lead'] != group['sup'])
        if g.get('icon') is not None:
            group['icon'] = number(g['icon'], 9)
        if 'host' in g:
            base = group['host'] = link(g, 'host', vessels)
            ensure(not base or not vessels[base].get('ground'))
        if 'slots' in g:
            group['slots'] = []
            for slot in entries(g, 'slots', remaining):
                sid = link(slot, 's', vessels)
                ensure(not sid or vessels[sid].get('g') == key)
                job = number(slot.get('job'), 16)
                ensure(job < 14 or (sid and vessels[sid].get('ground')))
                group['slots'].append(dict(s=sid, job=job, lead=flag(slot.get('lead', False))))
                remaining -= 1
        plan['groups'].append(group)
    ensure_bridge(plan, members, host)
    ensure(len(packed(plan)) <= MAX_PLAN, 'full')
    return plan


def command_tree(s):
    """Return each team's local and superior commander, by connected peer ID."""
    groups = s['plan']['groups']
    ids = {p['id']: p.get('peer', '') for p in s['plan']['people']}
    leads = {g['id']: ids.get(g['lead'], '') if g['type'] else s['host'] for g in groups}
    superiors = {g['id']: leads.get(g['parent191']) or s['host'] for g in groups}
    return leads, superiors


def assignment():
    return dict(group='Reserve', teamId='', leader=False, support=False, boss='',
                role='', job=0, vessel='', shipId='', bay='')


def assignments(s):
    groups = {g['id']: g for g in s['plan']['groups']}
    ships = {v['id']: v for v in s['plan']['ships']}
    hulls = {v['g']: v for v in ships.values()
             if v['g'] and groups[v['g']]['type'] in (0, 3) and not v.get('ground')}
    leads, bosses = command_tree(s)
    out = {k: assignment() for k in s['members']}
    for p in s['plan']['people']:
        k = p.get('peer')
        if not k or not p['g']:
            continue
        key = p['g']
        g = groups[key]
        leader = leads[key] == k
        boss = bosses[key] if leader else leads[key]
        vessel = ships.get(p['s']) or hulls.get(key) or {}
        title = g['name'] or GROUPS[g['type']]
        if g['type'] in (0, 3):
            hull = hulls[key]['name']
            title = hull + (' · ' + g['name'] if g['name'] and g['name'] != hull else '')
        bay = p.get('bay', '')
        role = JOBS[p['job']] + (' ' + bay if bay else '')
        out[k] = dict(group=title, teamId=key, leader=leader, support=g['sup'] == p['id'],
                      boss='' if k == s['host'] else boss, role=role, job=p['job'],
                      vessel=vessel.get('name', ''), shipId=vessel.get('id', ''), bay=bay)
    return out


def set_plan(s, raw, now=None):
    """Keep live command data separate. Layout changes never restore stale orders."""
    previous = s.get('plan')
    s['plan'] = clean_plan(raw, s['members'], s['host'])
    s['planRev'] += 1
    old_teams = {g['id']: g for g in (previous or {}).get('groups', [])}
    same = {g['id'] for g in s['plan']['groups'] if g['id'] in old_teams and
            all(g[field] == old_teams[g['id']][field] for field in ('type', 'parent191'))}
    s['teams'] = {k: v for k, v in s['teams'].items() if k in same}
    clock = int(time.time()) if now is None else now
    for key, new in assignments(s).items():
        old = s['members'][key]
        moved = old['teamId'] != new['teamId'] or new['teamId'] not in same
        if moved or any(old[k] != new[k] for k in ('job', 'shipId', 'bay', 'leader', 'support')):
            old.update(order=None, stance=0, since=clock if new['teamId'] else 0)
        elif old['boss'] != new['boss']:
            old.update(order=None, stance=0)
        if moved and old['teamId']:
            old['report'] = None
        old.update(new)


def release(plan, key, remove=False):
    """A dropped identity cannot retain a seat or become a reusable alias."""
    for p in plan['people']:
        if p.get('peer') != key:
            continue
        for g in plan['groups']:
            if g['lead'] == p['id']:
                g['lead'], g['sup'] = g['sup'], ''
            if g['sup'] == p['id']:
                g['sup'] = ''
        if remove:
            plan['people'].remove(p)
        else:
            p.update(g='', s='', job=0, bay='')
        break

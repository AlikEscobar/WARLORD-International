"""One private operation. Volatile signed snapshots, fixed witnesses after seat 5.

This is a deliberately conservative field-test protocol, not Raft. One change at
a time. A witness signs at most one digest per revision, never persists its key,
and cannot rejoin a restarted process as the same witness. In a split vote or
permanent loss of a majority a fresh operation may be necessary.
"""
from collections import deque
from copy import deepcopy
import re
import secrets
import time
from network import (Mesh, Problem, ensure, seal, verified, digest, decode_ticket,
                     encode_ticket, packed, HEX, contact_ok)
from peer_identity import Identity
from structure import (assignment, assignments, clean_plan, command_tree, flag, label,
                       number, release, set_plan)

HEART = 2.5
LOST = 10
TAKE = 30
MAX_USERS = 50
DURATIONS = (0,30,60,120,300,600,1200,1800,3600)

NEEDS = (4,5,6,9,11,15,16,17)

def text(value,n):
    return label(value,n)

def member(name):
    return dict(name=name,report=None,away=None,needs=[],order=None,since=0,stance=0,
                health=0,**assignment())

def timers(d,report=False):
    t=d.get('seconds',0)
    ensure(type(t) is int and t in DURATIONS)
    code=number(d.get('code',-1),17 if report else 33,-1)
    stamp=int(time.time())
    return dict(text=text(d.get('text'),140),due=stamp+t if t else 0,
                code=code,detail=label(d.get('detail',''),90,True),at=stamp)

def check_message(obj,report=False):
    if obj is None:
        return
    ensure(type(obj) is dict)
    text(obj['text'],140)
    label(obj['detail'],90,True)
    number(obj['code'],17 if report else 33,-1)
    number(obj['at'],2**40)
    number(obj['due'],2**40)
    ensure(not obj['due'] or obj['due']-obj['at'] in DURATIONS)
    expected={'text','detail','code','at','due'}
    if not report:
        expected.update(('id','ack'))
        ensure(re.fullmatch('[a-f0-9]{24}',obj['id']))
        ensure(obj['ack'] in ('','yes','no','done'))
    ensure(set(obj)==expected)

def validate(s):
    ensure(type(s) is dict and type(s['rev']) is int and s['rev']>0)
    ensure(type(s['training']) is bool and type(s['members']) is dict)
    ensure(1<=len(s['members'])<=MAX_USERS and s['host'] in s['members'])
    ensure(s['deputy']=='' or s['deputy'] in s['members'])
    text(s['title'],60)
    number(s['started'],2**40)
    number(s['planRev'],s['rev'])
    ensure(len(s['voters']) in (0,5) and len(set(s['voters']))==len(s['voters']))
    ensure(set(s['voters'])<=s['members'].keys())
    ensure(type(s['contacts']) is dict and 1<=len(s['contacts'])<=3)
    for k,c in s['contacts'].items():
        ensure(k in s['members'])
        contact_ok(c)
    ensure(type(s['teams']) is dict and len(s['teams'])<=64)
    check_message(s['global'])
    for obj in s['teams'].values():
        ensure(obj is not None)
        check_message(obj)
    expected=None
    if s['plan'] is not None:
        ensure(s['planRev']>0)
        clean=clean_plan(s['plan'],s['members'],s['host'])
        ensure(packed(clean)==packed(s['plan']))
        ensure(set(s['teams'])<={g['id'] for g in clean['groups']})
        expected=assignments(s)
    else:
        ensure(s['planRev']==0)
        ensure(set(s['teams'])<={p['group'] for p in s['members'].values()})
    for k,p in s['members'].items():
        ensure(HEX.fullmatch(k) and type(p) is dict and set(p)==set(member('')))
        flag(p['leader'])
        flag(p['support'])
        text(p['name'],32)
        number(p['health'],3)
        number(p['stance'],5)
        number(p['since'],2**40)
        number(p['job'],18)
        ensure(type(p['needs']) is list and len(p['needs'])<=len(NEEDS) and
               all(type(c) is int and c in NEEDS for c in p['needs']))
        if expected is not None:
            ensure(all(p[field]==val for field,val in expected[k].items()))
        else:
            text(p['group'],32)
            label(p['role'],32,True)
            ensure(p['teamId'] in ('',p['group']) and not p['shipId'] and not p['bay'])
            ensure(p['boss']=='' or p['boss'] in s['members'])
        check_message(p['order'])
        check_message(p['report'],True)
        check_message(p['away'],True)
        ensure(not p['away'] or p['away']['code'] in (12,13))
    ensure(len(packed(s))<370000,'full')

def next_chief(s,candidate,at=None):
    out=deepcopy(s)
    out.update(host=candidate,deputy='',rev=s['rev']+1,prev=digest(s))
    out['restore']='' if s.get('restore')==candidate else (s.get('restore') or s['host'])
    if out.get('plan'):
        release(out['plan'],s['host'])
        # Voters recompute the transition with the same signed timestamp.
        out['handover']=int(time.time()) if at is None else number(at,2**40)
        set_plan(out,out['plan'],now=out['handover'])
    else:
        for p in out['members'].values():
            if p['group']==out['members'][candidate]['group']:
                p['leader']=False
    return out

def recipients(s,actor,target,all_members=False):
    """Only direct subordinates. A broadcast can be scoped to one team."""
    members=s['members']
    if s['plan'] is not None:
        direct=[k for k,m in members.items() if m['boss']==actor]
    else:
        current=members[actor]
        direct=[k for k,m in members.items() if k not in (actor,s['host']) and
                ((actor==s['host'] and (current['group']==m['group'] or m['leader'])) or
                 (current['leader'] and current['group']==m['group']))]
    if all_members:
        ensure(type(target) is str)
        selection=[k for k in direct if not target or members[k]['teamId']==target]
        ensure(selection,'permission')
        return selection
    ensure(target in direct,'permission')
    return [target]

class Fleet:
    def __init__(self):
        self.key=Identity()
        self.me=self.key.id
        self.mesh=Mesh(self)
        self.rid=secrets.token_hex(32)
        self.state={}
        self.bundle=None
        self.anchor=''
        self.name=''
        self.ticket=''
        self.join_info={}
        self.issued={}
        self.shown=''
        self.status=''
        self.pending={}
        self.refused=set()
        self.last={}
        self.heart_count={}
        self.received={}
        self.sent=0
        self.leader_id=''
        self.nextbeat=0
        self.ballot=None
        self.candidate=None
        self.support={}
        self.resend=0
        self.queue=deque()
        self.permitted=True
        self.err=''
        self.boot=time.monotonic()
        self.tag=''

    @staticmethod
    def valid_name(name):
        return text(name,32)

    def members(self):
        return self.state.get('members',{})

    def contacts(self):
        return self.state.get('contacts',self.join_info.get('relays',{}))

    def host(self):
        return self.state.get('host')==self.me

    def packet(self,kind,**props):
        self.sent+=1
        return seal(self.key,dict(kind=kind,room=self.rid,ts=time.time(),serial=self.sent,**props))

    async def create(self,d):
        self.name=self.valid_name(d.get('name'))
        self.anchor=self.me
        training=d.get('training')
        ensure(type(training) is bool)
        title=text(d.get('title'),60)
        info=await self.mesh.listen(d['address'])
        s=dict(training=training,title=title,host=self.me,deputy='',voters=[],contacts={self.me:info},
               members={self.me:member(self.name)},teams={},rev=1,prev='',
               plan=None,planRev=0,started=int(time.time()))
        s['global']=None
        msg=self.packet('proposal',state=s)
        self.adopt(dict(proposal=msg,votes=[]),initial=True)
        self.pulse()
        self.invite()

    def join(self,d):
        self.name=self.valid_name(d.get('name'))
        token=decode_ticket(d.get('invite'))
        ensure(d.get('training') is token['data']['training'],'mode')
        self.join_info=token['data']
        self.rid=self.join_info['room']
        self.anchor=token['src']
        self.ticket=d['invite']
        self.status='connecting'
        self.mesh.maintain()

    def current(self):
        return self.state.get('rev',0)

    def online(self,key,age=LOST):
        if key==self.me:
            return self.permitted
        return time.monotonic()-self.last.get(key,self.boot-1000)<age

    def quorum(self):
        b=self.state.get('voters') or [self.state['host']]
        return sum(self.online(k) for k in b),len(b)

    def frozen(self):
        n,total=self.quorum()
        return not self.permitted or n<=total//2 or not self.online(self.state['host'])

    def may_take(self,k):
        s=self.state
        if not s.get('voters') or k not in self.members() or k==s['host']:
            return False
        if k==s.get('restore') and self.online(k) and self.quorum()[0]>=3:
            return True
        if (time.monotonic()-self.boot<TAKE or self.online(s['host'],TAKE)
                or not self.online(k) or self.quorum()[0]<3):
            return False
        deputy=s['deputy']
        return not deputy or deputy==k or not self.online(deputy,TAKE)

    def invite(self):
        ensure(self.host(),'permission')
        ensure(not self.frozen(),'frozen')
        ensure(len(self.members())<MAX_USERS,'full')
        ensure(len(self.issued)<100,'busy')
        nonce=secrets.token_hex(32)
        expire=int(time.time())+900
        self.issued[nonce]=[expire,'']
        self.shown=encode_ticket(self.packet('ticket',training=self.state['training'],exp=expire,
                                             nonce=nonce,relays=self.contacts()))
        self.tag=nonce

    def application(self,peer,name,ticket):
        if self.host():
            self.register(peer,name,ticket)
        else:
            self.mesh.emit(self.packet('apply',peer=peer,name=name,ticket=ticket))

    def register(self,peer,name,ticket):
        ensure(self.host() and HEX.fullmatch(peer))
        d=verified(ticket,'ticket',self.rid)
        entry=self.issued.get(d['nonce'])
        if (ticket['src']!=self.me or not entry or entry[0]<time.time()
                or entry[1] not in ('',peer) or peer in self.refused or peer in self.members()):
            self.deny(peer)
            return
        if peer not in self.pending:
            entry[1]=peer
            self.pending[peer]=dict(id=peer,name=self.valid_name(name),nonce=d['nonce'])
            if self.tag==d['nonce']:
                self.shown=''

    def deny(self,k):
        ensure(self.host() and k not in self.members(),'permission')
        self.refused.add(k)
        p=self.pending.pop(k,None)
        if p:
            self.issued.pop(p['nonce'],None)
        self.mesh.emit(self.packet('deny',peer=k))

    def pulse(self):
        if self.state and self.permitted:
            self.mesh.emit(self.packet('beat',rev=self.current(),head=self.leader_id))
        self.nextbeat=time.monotonic()+HEART

    def adopt(self,bundle,initial=False):
        proposal=bundle['proposal']
        p=verified(proposal,'proposal',self.rid)
        s=p['state']
        if not initial and s['rev']<=self.current():
            return
        validate(s)
        ensure(proposal['src']==s['host'])
        old=self.state
        if old:
            ensure(0<=s['planRev']-old['planRev']<=s['rev']-old['rev'])
            ensure(s['planRev']!=old['planRev'] or s['plan']==old['plan'])
        if initial:
            ensure(self.me in s['members'] and s['host']==self.anchor)
            if self.join_info:
                ensure(s['training']==self.join_info['training'])
        elif old['voters']:
            ensure(s['voters']==old['voters'])
        else:
            ensure(s['host']==old['host'])
        head=digest(s)
        if s['voters']:
            # At the fifth admission the trusted founder seals a fixed board.
            founding=not bundle['votes'] and s.get('sealed')==s['rev']
            if founding:
                ensure(not old.get('voters') and self.anchor==s['host'])
            else:
                got=set()
                for vote in bundle['votes']:
                    v=verified(vote,'vote',self.rid)
                    ensure(v['head']==head and v['rev']==s['rev'])
                    got.add(vote['src'])
                ensure(len(got.intersection(s['voters']))>=3)
        else:
            ensure(s['host']==self.anchor and len(s['members'])<5)
        if self.me not in s['members']:
            self.status='rejected'
            self.mesh.stop()
            self.state={}
            self.bundle=None
            self.join_info={}
            return
        if old.get('host')!=s['host']:
            self.issued.clear()
            self.pending.clear()
            self.shown=''
            self.queue.clear()
        if initial:
            self.last[s['host']]=time.monotonic()
        self.state=s
        self.leader_id=head
        self.bundle=bundle
        self.status=''
        self.ballot=self.candidate=None
        self.support={}
        self.ticket=''
        self.join_info={}
        for k in list(self.pending):
            if k in s['members']:
                self.issued.pop(self.pending.pop(k)['nonce'],None)
        self.mesh.maintain()
        self.nextbeat=0

    def approve(self,msg):
        if self.me not in self.state['voters'] or not self.permitted:
            return
        s=msg['data']['state']
        if s['rev']!=self.current()+1 or s['prev']!=self.leader_id:
            return
        validate(s)
        ensure(s['voters']==self.state['voters'] and msg['src']==s['host'])
        ensure(s['planRev']==self.state['planRev']+1 or
               (s['planRev']==self.state['planRev'] and s['plan']==self.state['plan']))
        if s['host']!=self.state['host']:
            at=s.get('handover')
            if self.state.get('plan') and (type(at) is not int or abs(at-time.time())>60):
                return
            if not self.may_take(s['host']) or s!=next_chief(self.state,s['host'],at):
                return
        head=digest(s)
        if self.ballot and self.ballot['data']['head']!=head:
            return
        self.ballot=self.packet('vote',head=head,rev=s['rev'])
        self.mesh.emit(self.ballot)
        self.collect(self.ballot)

    def collect(self,msg):
        if not self.candidate or msg['src'] not in self.state['voters']:
            return
        s=self.candidate['data']['state']
        if msg['data']['head']==digest(s) and msg['data']['rev']==s['rev']:
            self.support[msg['src']]=msg
            if len(self.support)>=3:
                self.commit()

    def commit(self):
        pack=dict(proposal=self.candidate,votes=list(self.support.values()))
        # Deliver the revocation to the outgoing peer as well, before closing it.
        self.mesh.emit(self.packet('commit',bundle=pack))
        self.adopt(pack)

    def propose(self,s):
        ensure(not self.candidate,'busy')
        validate(s)
        self.candidate=self.packet('proposal',state=s)
        self.support={}
        if not self.state['voters']:
            self.commit()
        else:
            self.mesh.emit(self.candidate)
            self.resend=time.monotonic()+1
            self.approve(self.candidate)

    def receive(self,msg):
        k=msg['src']
        d=msg['data']
        kind=d['kind']
        if not self.state or k==self.me or k not in self.members():
            return
        if kind=='beat':
            if d['serial']<=self.heart_count.get(k,0) or abs(d['ts']-time.time())>12:
                return
            self.heart_count[k]=d['serial']
            self.last[k]=time.monotonic()
            if d['rev']<self.current() and self.host():
                self.mesh.emit(self.packet('commit',bundle=self.bundle))
        elif kind=='commit':
            self.adopt(d['bundle'])
        elif kind=='proposal':
            self.approve(msg)
        elif kind=='vote':
            self.collect(msg)
        elif kind=='apply' and self.host() and k in self.contacts():
            if d['peer'] not in self.members():
                self.register(d['peer'],d['name'],d['ticket'])
        elif kind=='deny' and k==self.state['host']:
            self.refused.add(d['peer'])
        elif kind=='request' and self.host() and d['host']==self.me:
            if d['serial']<=self.received.get(k,0) or abs(d['ts']-time.time())>12:
                return
            self.received[k]=d['serial']
            try:
                self.submit(k,d['body'])
            except (Problem,KeyError,TypeError):
                self.mesh.emit(self.packet('failed',peer=k))
        elif kind=='failed' and k==self.state['host'] and d['peer']==self.me:
            self.err='permission'

    def tick(self):
        if not self.mesh.active:
            return
        if not self.state and self.join_info and self.join_info['exp']<time.time():
            self.status='expired'
            self.mesh.stop()
            return
        if self.status=='rejected':
            self.mesh.stop()
            return
        self.mesh.maintain()
        if not self.state:
            return
        t=time.monotonic()
        if t>=self.nextbeat:
            self.pulse()
            for key,entry in list(self.issued.items()):
                if entry[0]<=time.time():
                    self.issued.pop(key)
                    self.pending.pop(entry[1],None)
                    if key==self.tag:
                        self.shown=''
        if self.candidate and t>=self.resend and self.permitted:
            # Retry a pending vote, without producing competing state.
            self.candidate=self.packet('proposal',state=self.candidate['data']['state'])
            self.mesh.emit(self.candidate)
            self.resend=t+1.5
            self.approve(self.candidate)
        if self.host() and not self.candidate and self.queue:
            k,d,ts=self.queue.popleft()
            if time.monotonic()-ts<=7:
                try:
                    self.submit(k,d)
                except (Problem,KeyError,TypeError) as err:
                    if k==self.me:
                        self.err=str(err) if isinstance(err,Problem) else 'invalid'
                    else:
                        self.mesh.emit(self.packet('failed',peer=k))
            elif k==self.me:
                self.err='busy'

    def change(self,actor,d):
        """Apply one authenticated intent to a *copy* of committed state."""
        s=deepcopy(self.state)
        people=s['members']
        fc=actor==s['host']
        person=people[actor]
        op=d['op']
        target=d.get('target','')
        ensure(type(target) is str and len(target)<=64)
        if op=='plan':
            ensure(fc,'permission')
            ensure(type(d.get('base')) is int and d['base']==s['planRev'],'stale')
            set_plan(s,d.get('plan'))
        elif op=='accept':
            ensure(fc and target in self.pending and target not in self.refused,'permission')
            ensure(len(people)<MAX_USERS,'full')
            pending=self.pending[target]
            ensure(self.issued.get(pending['nonce'],[0])[0]>time.time(),'expired')
            ensure(not any(m['name'].casefold()==pending['name'].casefold()
                           for m in people.values()),'busy')
            people[target]=member(pending['name'])
            if len(people)==5 and not s['voters']:
                s['voters']=[s['host']]+sorted(k for k in people if k!=s['host'])
                s['sealed']=s['rev']+1
        elif op=='kick':
            ensure(fc and target!=actor and target in people and target not in s['voters'],'permission')
            ensure(target not in s['contacts'] or len(s['contacts'])>1,'permission')
            people.pop(target)
            if s['plan'] is not None:
                release(s['plan'],target,remove=True)
                set_plan(s,s['plan'])
            else:
                for m in people.values():
                    if m['boss']==target:
                        m['boss']=''
            s['contacts'].pop(target,None)
            if s['deputy']==target:
                s['deputy']=''
        elif op=='assign':
            ensure(fc and s['plan'] is None and target in people and type(d['leader']) is bool,'permission')
            group=text(d['group'],32)
            make_leader=d['leader']
            ensure(not make_leader or (target!=actor and group!=person['group']),'permission')
            if make_leader or target==s['host']:
                for p in people.values():
                    if p['group']==group:
                        p['leader']=False
            if people[target]['group']!=group:
                people[target]['order']=None
            people[target].update(group=group,teamId=group,leader=make_leader,
                                  role=text(d['role'],32) if d.get('role') else '')
        elif op=='deputy':
            ensure(fc and target in people and target!=actor,'permission')
            s['deputy']='' if target==s['deputy'] else target
        elif op=='contact':
            ensure(len(s['contacts'])<3 and actor not in s['contacts'],'full')
            ensure(not s['voters'] or actor in s['voters'],'permission')
            info=d['endpoint']
            contact_ok(info)
            ensure(all(i['address']!=info['address'] for i in s['contacts'].values()),'busy')
            s['contacts'][actor]=info
        elif op=='report':
            report=person['report']=timers(d,True)
            code=report['code']
            if code in (12,13):
                person['away']=dict(report)
            elif code==14:
                person['away']=None
            elif code in (3,8,10):
                person['health']={3:1,8:0,10:2}[code]
                if code==8:
                    person['needs']=[]
            elif code in NEEDS and code not in person['needs']:
                person['needs'].append(code)
        elif op=='stance':
            selected=recipients(s,actor,d.get('team','') if target=='all' else target,target=='all')
            for k in selected:
                people[k]['stance']=number(d.get('code'),5)
        elif op=='ack':
            order=person.get('order')
            ensure(order and order['id']==target and d['ack'] in ('yes','no','done'),'permission')
            order['ack']=d['ack']
        elif op=='order':
            scope=d['scope']
            cancel=flag(d.get('cancel',False))
            order=None if cancel else dict(id=secrets.token_hex(12),ack='',**timers(d))
            if scope=='global':
                ensure(fc,'permission')
                s['global']=order
            elif scope=='team':
                if s['plan'] is not None:
                    leads,bosses=command_tree(s)
                    ensure(target in leads and actor in (leads[target],bosses[target]),'permission')
                else:
                    ensure(any(p['group']==target for p in people.values()))
                    ensure(fc or (person['leader'] and target==person['group']),'permission')
                if cancel:
                    s['teams'].pop(target,None)
                else:
                    s['teams'][target]=order
            else:
                ensure(scope in ('player','all'),'permission')
                for k in recipients(s,actor,target,scope=='all'):
                    people[k]['order']=dict(order,id=secrets.token_hex(12)) if order else None
        else:
            raise Problem('permission')
        if s['plan'] is None:
            s['teams']={g:v for g,v in s['teams'].items() if any(p['group']==g for p in people.values())}
        s['prev']=self.leader_id
        s['rev']+=1
        return s

    def submit(self,k,d):
        ensure(not self.frozen(),'frozen')
        ensure(k in self.members() and type(d) is dict)
        s=self.change(k,d)
        if not self.host():
            ensure(k==self.me)
            self.mesh.emit(self.packet('request',host=self.state['host'],body=d))
        elif self.candidate:
            ensure(len(self.queue)<64,'busy')
            self.queue.append((k,d,time.monotonic()))
        else:
            self.propose(s)

    async def action(self,d):
        op=d.get('op')
        ensure(self.state,'offline')
        if op=='take':
            ensure(self.permitted and self.may_take(self.me),'permission')
            self.propose(next_chief(self.state,self.me))
        elif op=='invite':
            self.invite()
        elif op=='reject':
            ensure(self.host() and d['target'] in self.pending,'permission')
            self.deny(d['target'])
        elif op=='plan':
            # Local editor state is never sent as a request to a remote host.
            ensure(self.host(),'permission')
            self.submit(self.me,dict(op='plan',base=d.get('base'),plan=d.get('plan')))
        elif op=='contact':
            ensure(not self.frozen(),'frozen')
            ensure(len(self.contacts())<3,'full')
            ensure(not self.state['voters'] or self.me in self.state['voters'],'permission')
            info=await self.mesh.listen(d['address'])
            self.submit(self.me,dict(op=op,endpoint=info))
        else:
            ensure(op in ('report','order','ack','assign','deputy','kick','accept','stance'))
            # Never forward an arbitrary browser message, especially telemetry fields.
            body={k:v for k,v in d.items() if k in
                  ('op','text','scope','target','ack','seconds','group','leader','role',
                   'code','detail','team','cancel')}
            self.submit(self.me,body)

    def view(self):
        if not self.state:
            return None
        s=self.state
        n,total=self.quorum()
        people=[dict(**v,id=k,online=self.online(k),voter=k in s['voters'],
                     contact=k in s['contacts'],deputy=k==s['deputy']) for k,v in self.members().items()]
        return dict(id=self.rid,title=s['title'],host=s['host'],training=s['training'],
                    now=int(time.time()),links=self.mesh.links(),contacts=len(self.contacts()),
                    connected=self.online(s['host']) and self.permitted,
                    members=people,pending=[{'id':k,'name':v['name']} for k,v in self.pending.items()],
                    plan=s['plan'],planRev=s['planRev'],started=s['started'],
                    teams=s['teams'],invite=self.shown,deputy=s['deputy'],canTake=self.may_take(self.me),
                    voters=total,votes=n,frozen=self.frozen(),localContact=self.me in s['contacts'],
                    waiting=bool(self.candidate),restore=s.get('restore')==self.me,**{'global':s['global']})

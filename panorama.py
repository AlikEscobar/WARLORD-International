"""Fixed-height team HUD. Pixel offsets are local to the selected display."""

import os
import ctypes as C
from ctypes import wintypes as W

SKY='#6bdeff'; WHITE='#f5fbff'; GOLD='#ffda80'; MINT='#91f2ac'
LIME='#bdf676'; RED='#ff817c'; DIM='#a2b9cb'; BLUE='#90c1ff'
WORDS=[
 ('FLOTTE','GRUPPE','ICH','MEINE GRUPPE','ONLINE','Meine Meldung','Zurück?'),
 ('ФЛОТ','ГРУППА','Я','МОЯ ГРУППА','В СЕТИ','Мой доклад','Вернулся?'),
 ('FLEET','TEAM','ME','MY TEAM','ONLINE','My report','Back?'),
 ('FLOTTE','GROUPE','MOI','MON GROUPE','EN LIGNE','Mon rapport','Retour ?'),
 ('FLOTA','GRUPO','YO','MI GRUPO','EN LÍNEA','Mi informe','¿De vuelta?'),
 ('舰队','小队','我','我的小队','在线','我的报告','回来了吗？'),
 ('艦隊','班','自分','所属班','オンライン','自分の報告','復帰？'),
 ('FLOTTA','SQUADRA','IO','LA MIA SQUADRA','ONLINE','Rapporto','Di ritorno?'),
 ('FROTA','EQUIPE','EU','MINHA EQUIPE','ONLINE','Meu informe','Voltou?'),
 ('VLOOT','TEAM','IK','MIJN TEAM','ONLINE','Mijn melding','Terug?')]

def screens():
    if os.name!='nt':return []
    u=C.WinDLL('user32',use_last_error=True)
    cb=C.WINFUNCTYPE(C.c_int,C.c_void_p,C.c_void_p,C.POINTER(W.RECT),W.LPARAM)
    rows=[]
    @cb
    def add(m,dc,r,l):
        a=r.contents
        rows.append((a.left,a.top,a.right-a.left,a.bottom-a.top))
        return 1
    aware=getattr(u,'SetThreadDpiAwarenessContext',None)
    if aware:
        aware.argtypes=[C.c_void_p];aware.restype=C.c_void_p
        prev=aware(-4)
    try:
        u.EnumDisplayMonitors.argtypes=[C.c_void_p,C.c_void_p,cb,W.LPARAM]
        u.EnumDisplayMonitors(None,None,add,0)
    finally:
        if aware and prev:aware(prev)
    return sorted(rows,key=lambda a:a[:2]!=(0,0))

def clock(t):
    if t is None:return '—'
    t=max(0,t)
    return ('%d:'%(t//3600) if t>=3600 else '')+'%02d:%02d'%((t//60)%60,t%60)

def layout(p,screen,count):
    _,_,w,h=screen
    # Preserve the left anchor as columns grow. Page very large groups.
    pref=p.get('scale',100)/100
    floor=min(pref,.70,w/785,h/202)
    x=min(max(0,p.get('x',0)),max(0,w-round(785*min(pref,w/785,h/202))))
    cols=max(1,min(max(1,(count+2)//3),int(((w-x)/floor-385+1e-6)//400)))
    width=385+400*cols
    s=min(pref,(w-x)/width,h/202)
    H=round(202*s)
    dy=min(max(0,p.get('y',0)),h-H)
    y=dy if p.get('top',True) else h-H-dy
    return cols,s,(screen[0]+x,screen[1]+y,round(width*s),H)

def demo(elapsed,lang=2):
    def person(name,cmd,report,due=None,state=0,rank=0,answer=1,away=None,warn=False):
        return dict(name=name,rank=rank,state=state,cmd=cmd,answer=answer,
           due=None if due is None else max(0,due-elapsed),report=report,away=away,warn=warn)
    samples=[
      ['Geschützgruppe','Schütze 2','Turm 2 besetzen','Auf Position','Konvoi eskortieren','Heck der Idris sichern','Türme koordinieren','Alle Geschütze bereit','Backbord sichern','Feindkontakt · 2 Jäger','Turm 3 halten','Munition knapp','Schilde überwachen','Hangar sichern','Verwundet · Sanitäter benötigt','Reparatur Deck 2','Reparatur läuft'],
      ['Группа турелей','Стрелок 2','Занять турель 2','На позиции','Сопровождать конвой','Прикрыть корму Idris','Управлять турелями','Все орудия готовы','Прикрыть левый борт','Контакт · 2 истребителя','Удерживать турель 3','Мало боеприпасов','Следить за щитами','Охранять ангар','300 · Нужен медик','Ремонт палубы 2','Идёт ремонт'],
      ['Turret team','Gunner 2','Man turret 2','In position','Escort convoy','Cover Idris stern','Coordinate turrets','All guns ready','Cover port side','Contact · 2 fighters','Hold turret 3','Low ammo','Watch shields','Guard hangar','Wounded · Need medic','Repair deck 2','Repairs underway'],
      ['Tourelles','Tireur 2','Occuper la tourelle 2','En position','Escorter le convoi','Couvrir la poupe','Gérer les tourelles','Armes prêtes','Couvrir bâbord','Contact · 2 chasseurs','Tenir tourelle 3','Peu de munitions','Surveiller les boucliers','Garder le hangar','Blessé · Médecin requis','Réparer le pont 2','Réparation en cours'],
      ['Torretas','Artillero 2','Ocupar torreta 2','En posición','Escoltar el convoy','Cubrir la popa','Dirigir torretas','Armas listas','Cubrir babor','Contacto · 2 cazas','Mantener torreta 3','Poca munición','Vigilar escudos','Proteger hangar','Herido · Médico urgente','Reparar cubierta 2','En reparación'],
      ['炮塔小队','炮手 2','就位 2 号炮塔','已就位','护送船队','掩护 Idris 舰尾','协调炮塔','武器就绪','掩护左舷','发现敌机 · 2 架','守住 3 号炮塔','弹药不足','监视护盾','守卫机库','受伤 · 需要医疗支援','修复 2 层甲板','正在维修'],
      ['砲塔班','砲手 2','第2砲塔に付け','配置完了','船団を護衛','Idris の艦尾を援護','砲塔を指揮','全砲準備完了','左舷を援護','敵戦闘機2機を確認','第3砲塔を守れ','弾薬不足','シールドを監視','格納庫を守れ','負傷 · 衛生兵を要請','第2甲板を修理','修理中'],
      ['Squadra torrette','Artigliere 2','Alla torretta 2','In posizione','Scortare il convoglio','Coprire la poppa della Idris','Coordinare torrette','Armi pronte','Coprire a sinistra','Contatto · 2 caccia','Tenere la torretta 3','Munizioni scarse','Sorvegliare gli scudi','Presidiare hangar','Ferito · Serve un medico','Riparare il ponte 2','Riparazioni in corso'],
      ['Equipe de torres','Artilheiro 2','Assumir a torre 2','Em posição','Escoltar o comboio','Cobrir a popa da Idris','Coordenar torres','Armas prontas','Cobrir bombordo','Contato · 2 caças','Manter torre 3','Pouca munição','Monitorar escudos','Proteger o hangar','Ferido · Preciso de médico','Reparar o deque 2','Reparos em curso'],
      ['Koepelteam','Schutter 2','Beman koepel 2','Op positie','Begeleid het konvooi','Dek de achtersteven van de Idris','Coördineer de koepels','Geschut gereed','Dek bakboord','Contact · 2 jagers','Behoud koepel 3','Weinig munitie','Bewaak de schilden','Bewaak de hangar','Gewond · Hospik nodig','Repareer dek 2','Reparatie bezig']][lang]
    q=samples
    people=[person('Dmitri',q[6],q[7],rank=1),person('Viktor',q[8],q[9],274,rank=2,warn=True),
        person('Olga',q[10],q[11],148,answer=2,warn=True),
        person('Nina',q[12],'AFK' if elapsed<600 else WORDS[lang][6],780,4 if elapsed<600 else 3,away=max(0,600-elapsed)),
        person('Max',q[13],q[14],54,1,answer=2,warn=True),person('Sergej',q[15],q[16],345)]
    m=person('Atlas',q[2],q[3],102)
    return dict(demo=True,panorama=dict(people=people,me=m,lang=lang,leader='Dmitri',role=q[1],label=q[0],ship='Idris-M'),
            brief16=[[WORDS[lang][0],q[4]],[WORDS[lang][1],q[5]]],deadlines17=[None,None],elapsed=elapsed,notice='')

def compose(data,cols):
    ctx=data['panorama'];members=ctx['people'];me=ctx['me']
    lang=ctx['lang'];labels=WORDS[lang];elapsed=data['elapsed']
    pages=max(1,(len(members)+3*cols-1)//(3*cols));page=elapsed//8%pages
    w=385+400*cols
    ops=[]
    def rect(x,y,width,height,color):ops.append(('r',x,y,width,height,color))
    def text(x,y,width,val,size=14,color=WHITE,align='l'):
        # Cycle long content within its fixed slot, never enlarge the HUD.
        val=str(val)
        wide=any('\u3000'<=c<='\u9fff' or '\uff00'<=c<='\uffef' for c in val)
        cap=max(4,int(width/(size*(1.02 if wide else .56))))
        if len(val)>cap:
            step=max(1,cap-4)
            count=1+(len(val)-cap+step-1)//step
            first=(elapsed//4%count)*step
            val=('…' if first else '')+val[first:first+cap-2]+'…' if first+cap<len(val) else '…'+val[first:]
        ops.append(('t',x,y,width,val,size,color,align))
    def timer(x,y,v,width=55):
        if v is not None and v <= 0:
            text(x,y,width,['Abgel.','Истекло','Expired','Expiré','Venció','超时','期限切れ','Scaduto','Expirou','Verlopen'][lang],12,RED,'r')
        else:
            text(x,y,width,clock(v),13 if v is not None and v>=3600 else 15,DIM if v is None else RED if v<=10 else GOLD,'r')
    def ack(a):
        return {None:('',DIM),0:('○',DIM),1:('✓',LIME),2:('!',RED),3:('✓✓',MINT)}[a]
    rect(0,0,w,202,'#040c14')
    rect(0,0,374,56,'#0e2939');rect(0,0,3,202,SKY)
    text(13,16,203,me['name'],18)
    text(218,16,144,ctx['ship'] or ctx['label'],15,SKY,'r')
    subtitle=' · '.join(v for v in (ctx['label'] if ctx['ship'] else '',ctx['role']) if v)
    text(13,40,232,subtitle,14,'#daebf9')
    text(246,40,116,'☆ '+ctx['leader'],14,GOLD,'r')
    rows=[('—',None),('—',None),(me['cmd'],me['due'])]
    for i,(tag,msg) in enumerate(data.get('brief16',[])):
        rows[0 if tag.upper()==labels[0] else 1]=(msg,data['deadlines17'][i])
    for i,(msg,due) in enumerate(rows):
        y=56+38*i
        if i==2:rect(3,y,371,38,'#142737')
        rect(3,y,371,1,'#213948')
        tint=[LIME,SKY,WHITE][i]
        text(10,y+19,22,['⚑','◈','◎'][i],19,tint,'c')
        text(37,y+19,67,labels[i],12,tint)
        end=363
        if due is not None:
            timer(303,y+19,due,60);end=301
        if i==2:
            symbol,c=ack(me['answer']);text(end-24,y+19,24,symbol,14,c,'c');end-=24
        text(107,y+19,end-107,msg,16 if i==2 else 15)
    note=data.get('notice')
    rect(3,170,371,32,'#102b30' if not note else '#352a1a')
    text(13,186,346,('! '+note) if note else labels[5]+' · '+me['report'],14,GOLD if note or me['warn'] else '#8befda')
    if not note and me['away'] is not None:
        ops.pop();text(13,186,284,me['report'],14,BLUE);timer(302,186,me['away'],57)
    rect(374,0,7,202,'#010509')
    rect(381,0,w-381,30,'#0d2635')
    rect(w-3,0,3,202,SKY)
    title=(['DEMO · ','ДЕМО · ','DEMO · ','DÉMO · ','DEMO · ','演示 · ','デモ · ','DEMO · ','DEMO · ','DEMO · '][lang] if data.get('demo') else '')+labels[3]
    text(393,15,175,title+('  %s/%s'%(page+1,pages) if pages>1 else ''),12,GOLD if data.get('demo') else SKY)
    allpeople=[me]+members
    good=sum(p['state']!=3 for p in allpeople)
    text(w-212,15,126,'%d/%d %s'%(good,len(allpeople),labels[4]),12,MINT,'r')
    text(w-82,15,36,'✚ '+str(sum(p['state']==1 for p in allpeople)),13,GOLD,'r')
    text(w-45,15,36,'◷ '+str(sum(p['state']==4 for p in allpeople)),13,BLUE,'r')
    for j,p in enumerate(members[page*3*cols:(page+1)*3*cols]):
        x=381+j//3*400;y=30+j%3*57
        status=p['state']
        if j%3==0:rect(x,30,1,172,'#284251')
        rect(x+1,y,399,56,['#06121c','#251f17','#27181e','#101a23','#102239'][status])
        rect(x+6,y,389,1,'#233745')
        sym,c=[('●',MINT),('✚',GOLD),('☠',RED),('?',DIM),('◷',BLUE)][status]
        text(x+9,y+15,21,sym,17,c,'c')
        prefix=['','☆ ','⌃ '][p['rank']]
        text(x+34,y+15,95,prefix+p['name'],15,GOLD if p['rank']==1 else SKY if p['rank']==2 else WHITE)
        text(x+134,y+15,167,p['cmd'],14,WHITE if status!=2 else DIM)
        a,ac=ack(p['answer']);text(x+302,y+15,24,a,14,ac,'c')
        timer(x+328,y+15,p['due'],60)
        tint=GOLD if p['warn'] else DIM
        if status in (1,2,4):tint=c
        text(x+34,y+40,282 if p['away'] is not None else 353,('!  ' if p['warn'] else '↳  ')+p['report'],14,tint)
        if p['away'] is not None:text(x+319,y+40,69,clock(p['away']),14,BLUE,'r')
    return {'ops':ops},w,202

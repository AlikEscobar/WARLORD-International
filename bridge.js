// Support the older Chromium engine used in the offline display check.
if (typeof Element!=='undefined' && !Element.prototype.replaceChildren) {
  Element.prototype.replaceChildren=function(...children) {this.textContent='';this.append(...children)}
}
// The local console owns the UI. Only explicit, validated plan edits enter the signed session.
(() => {
'use strict'
const api=window.WL={state:{},settings:{},lang:'en',labels:{},send,saveSetting,page,header,intercept,recruit,teamName:()=>words.team()}
const r=()=>api.state.room, self=()=>api.state.me, host=()=>r()?.host===self()
const peer=id=>r()?.members.find(m=>m.id===id), me=()=>peer(self())
const t=(...items)=>items[locale9]??items[2]
const words={
 fleet:()=>t("Flottenleitung", "Командование флотом", "Fleet command", "Flotte", "Mando de flota", "舰队指挥", "艦隊指揮", "Comando flotta", "Comando da frota", "Vlootleiding"),
 team:()=>t("Gruppenleitung", "Командование группой", "Team command", "Groupe", "Mando de grupo", "小队指挥", "班指揮", "Comando squadra", "Comando da equipe", "Teamleiding"),
 member:()=>t("Mitglied", "Участник", "Member", "Membre", "Miembro", "成员", "メンバー", "Membro", "Membro", "Lid"),
 home:()=>t("Mein Bereich", "Личный кабинет", "My space", "Mon espace", "Mi espacio", "个人中心", "マイページ", "Area personale", "Meu espaço", "Mijn ruimte"),
 objective:()=>t("Flottenziel", "Цель флота", "Fleet objective", "Objectif de flotte", "Objetivo de flota", "舰队目标", "艦隊目標", "Obiettivo flotta", "Objetivo da frota", "Vlootdoel"),
 assign:()=>t("Befehl geben", "Отдать приказ", "Issue order", "Donner un ordre", "Dar orden", "下达命令", "命令を出す", "Dai ordine", "Dar ordem", "Bevel geven"),
 invite:()=>t("Einladen", "Пригласить", "Invite", "Inviter", "Invitar", "邀请", "招待", "Invita", "Convidar", "Uitnodigen"),
 leave:()=>t("Flotte verlassen", "Покинуть флот", "Leave fleet", "Quitter la flotte", "Salir de la flota", "离开舰队", "艦隊を離脱", "Lascia flotta", "Sair da frota", "Vloot verlaten"),
 report:()=>t("Meldung", "Доклад", "Report", "Signaler", "Informe", "报告", "報告", "Rapporto", "Informe", "Melding"),
 network:()=>t("Verbindung", "Соединение", "Connection", "Connexion", "Conexión", "连接", "接続", "Connessione", "Conexão", "Verbinding"),
 offline:()=>t("Nicht verbunden", "Нет связи", "Disconnected", "Déconnecté", "Sin conexión", "已断开", "切断中", "Disconnesso", "Desconectado", "Verbinding verbroken"),
 practice:()=>t("Übung", "Тренировка", "Training", "Exercice", "Práctica", "训练", "訓練", "Esercitazione", "Treino", "Oefening"),
 deputy:()=>t("Stellvertretung", "Заместитель", "Deputy", "Adjoint", "Suplente", "副指挥", "副指揮官", "Vice", "Subcomandante", "Plaatsvervanger"),
 contact:()=>t("Kontakt-PC werden", "Стать узлом связи", "Volunteer contact", "Devenir relais", "Ser contacto", "成为联络节点", "接続拠点になる", "Fai da nodo", "Ser nó de acesso", "Contact-pc worden"),
 take:()=>r().restore?t("Kommando zurückfordern", "Вернуть командование", "Reclaim command", "Reprendre le commandement", "Recuperar mando", "收回指挥权", "指揮権を取り戻す", "Riprendi il comando", "Retomar comando", "Bevel terugnemen"):t("Kommando übernehmen", "Принять командование", "Take command", "Prendre le commandement", "Asumir el mando", "接管指挥", "指揮を引き継ぐ", "Assumi il comando", "Assumir comando", "Bevel overnemen"),
 wait:()=>t("Synchronisiere …", "Синхронизация …", "Synchronizing …", "Synchronisation …", "Sincronizando …", "同步中…", "同期中…", "Sincronizzazione…", "Sincronizando…", "Synchroniseren…"),
 more:()=>t("Ändern", "Изменить", "Edit", "Modifier", "Editar", "修改", "変更", "Modifica", "Editar", "Wijzigen"),
 reserve:()=>t("Wartet auf Zuweisung", "Ждёт назначения", "Awaiting assignment", "En attente", "En espera", "等待分配", "配属待ち", "In attesa di incarico", "Aguardando função", "Wacht op indeling"),
 draft:()=>t("Nur geplant", "Только в плане", "Planned only", "Prévu", "Previsto", "仅用于规划", "計画のみ", "Solo pianificazione", "Só planejamento", "Alleen gepland"),
}
let currentPage='',serial=Promise.resolve(),polling=false,booting=true,lost=false,leaving=false
let revision=-1,editorOwner='',dirty=false,flight=null,debounce=0,lastPlan='',mark='',lastNav='',retry=0,baseTime=0
let changedAt=0,lastRole=''
const fmt=id=>(id||'').slice(0,12).toUpperCase().match(/.{1,4}/g)?.join(' ')||'—'
Object.assign(api,{idTag:fmt,planned:words.draft,mode:words.practice,inviteText:words.invite,
 hint:()=>t("Einladen, Bewerbung prüfen und Spieler zuweisen. Gruppen erhalten Aufträge direkt in der Struktur.", "Пригласи игрока, проверь заявку и назначь роль. Приказ группе можно отдать в структуре.", "Invite a player, review their application and assign them. Send team orders in the tree.", "Invitez un joueur et affectez-le. Donnez des ordres dans la structure.", "Invita a un jugador, acepta su solicitud y asígnalo. Envía órdenes desde la estructura.", "邀请玩家，审核申请并分配岗位。在编制树中向小队下达命令。", "プレイヤーを招待し、申請を確認して配置します。班への命令は編成図から出せます。", "Invita un giocatore, verifica la richiesta e assegna un ruolo. Dai gli ordini alle squadre dalla struttura.", "Convide, analise a solicitação e atribua uma função. Dê ordens às equipes na estrutura.", "Nodig een speler uit, controleer de aanvraag en wijs een rol toe. Geef teambevelen in de vlootstructuur.")})
function explain(code){
 const messages={
  handle:t("Telemetrie verbunden. Der Spielname weicht ab.", "Телеметрия подключена, но имя отличается.", "Connected, but game handle differs.", "Connecté, mais le nom en jeu diffère.", "Conectado, pero el nombre del juego es distinto.", "已连接，但游戏名不同。", "接続中ですが、ゲーム内の名前が異なります。", "Connesso, ma il nome in gioco è diverso.", "Conectado, mas o nome no jogo é diferente.", "Verbonden, maar de spelnaam wijkt af."),
  vault:t("Windows-Speicher nicht erreichbar.", "Хранилище Windows недоступно.", "Windows credential store unavailable.", "Accès impossible aux identifiants Windows.", "No se puede acceder a las credenciales de Windows.", "无法访问 Windows 凭据。", "Windows 資格情報にアクセスできません。", "Credenziali di Windows non disponibili.", "Credenciais do Windows indisponíveis.", "Windows-referentiebeheer niet beschikbaar."),
  format:t("Passphrase prüfen.", "Проверь пароль.", "Check the game passphrase.", "Vérifie la phrase secrète du jeu.", "Revisa la frase de acceso del juego.", "请检查游戏连接口令。", "ゲームのパスフレーズを確認してください。", "Controlla la passphrase di gioco.", "Verifique a frase secreta do jogo.", "Controleer de wachtzin van het spel."),
  telemetry:t("Telemetrie und Spielnamen prüfen.", "Проверь телеметрию и имя.", "Check game telemetry and handle.", "Vérifie la télémétrie et le nom en jeu.", "Revisa la telemetría y tu nombre en el juego.", "请检查遥测和游戏名。", "テレメトリーとゲーム内の名前を確認してください。", "Controlla telemetria e nome in gioco.", "Verifique a telemetria e o nome no jogo.", "Controleer de telemetrie en spelnaam."),
  invalid:t("Eingaben und Zuordnung prüfen.", "Проверь данные и назначение.", "Check input and assignment.", "Vérifie les champs et l’affectation.", "Revisa los datos y la asignación.", "请检查输入和分配。", "入力内容と配属を確認してください。", "Controlla dati e assegnazione.", "Verifique os dados e a atribuição.", "Controleer invoer en indeling."),
  stale:t("Die Flotte wurde geändert. Der aktuelle Stand wird geladen.", "План изменён. Загружаем новую версию.", "Fleet changed. Reloading current plan.", "La flotte a changé. Actualisation du plan.", "La flota cambió. Actualizando el plan.", "舰队已更改，正在重新加载。", "艦隊に変更があります。編成を再読み込み中です。", "Flotta cambiata. Aggiornamento del piano.", "A frota mudou. Atualizando o plano.", "Vloot gewijzigd. Plan wordt vernieuwd."),
  full:t("Kapazität erreicht.", "Достигнут лимит.", "Capacity reached.", "Capacité atteinte.", "Se alcanzó el límite.", "已满员。", "上限に達しました。", "Limite raggiunto.", "Limite atingido.", "Limiet bereikt."),
  permission:t("Nur die zuständige Leitung kann diese Anweisung geben.", "Недостаточно полномочий.", "Insufficient permissions.", "Droits insuffisants.", "Permisos insuficientes.", "权限不足。", "権限がありません。", "Permessi insufficienti.", "Permissões insuficientes.", "Onvoldoende rechten."),
  busy:t("Vorgang läuft. Bitte erneut versuchen.", "Повтори немного позже.", "Busy, please try again.", "Réessaie dans un instant.", "Vuelve a intentarlo en un momento.", "系统繁忙，请重试。", "処理中です。再試行してください。", "Riprova tra poco.", "Aguarde e tente novamente.", "Probeer het zo opnieuw."),
  address:t("IP-Adresse und TCP-Port prüfen.", "Проверь IP и порт TCP.", "Check IP address and TCP port.", "Vérifie l’adresse IP et le port TCP.", "Revisa la IP y el puerto TCP.", "请检查 IP 地址和 TCP 端口。", "IP アドレスと TCP ポートを確認してください。", "Verifica IP e porta TCP.", "Verifique o IP e a porta TCP.", "Controleer IP-adres en TCP-poort."),
  port:t("TCP-Port belegt.", "Порт TCP занят.", "Port in use.", "Port déjà utilisé.", "Puerto en uso.", "端口已被占用。", "ポートは使用中です。", "Porta occupata.", "Porta em uso.", "Poort is bezet."),
  frozen:t("Keine Mehrheit erreichbar. Änderungen pausieren.", "Нет кворума. Изменения приостановлены.", "Cannot reach a majority. Changes paused.", "Majorité inaccessible. Modifications suspendues.", "Sin mayoría. Cambios en pausa.", "未达多数，已暂停更改。", "過半数に接続できません。変更を一時停止しました。", "Maggioranza non raggiunta. Modifiche sospese.", "Sem maioria. Alterações suspensas.", "Geen meerderheid. Wijzigingen gepauzeerd."),
  expired:t("Einladung abgelaufen.", "Приглашение истекло.", "Invitation expired.", "Invitation expirée.", "Invitación caducada.", "邀请已过期。", "招待の期限が切れました。", "Invito scaduto.", "Convite expirado.", "Uitnodiging verlopen."),
  local:t("Lokale Verbindung unterbrochen. Startfenster prüfen.", "Нет связи с приложением. Проверь терминал.", "Local app unavailable. Check the launcher.", "Application locale indisponible. Vérifie le lanceur.", "Aplicación local no disponible. Revisa el iniciador.", "无法连接本地程序，请检查启动窗口。", "ローカルアプリに接続できません。起動ウィンドウを確認してください。", "App locale non disponibile. Controlla la finestra di avvio.", "Aplicativo local indisponível. Confira a janela de inicialização.", "Lokale app niet bereikbaar. Controleer het startvenster."),
  storage:t("Speichern auf diesem PC nicht möglich.", "Не удалось сохранить на этом ПК.", "Could not save on this computer.", "Enregistrement impossible sur ce PC.", "No se pudo guardar en este equipo.", "无法在本机保存。", "この PC に保存できません。", "Impossibile salvare su questo PC.", "Não foi possível salvar neste PC.", "Opslaan op deze pc is mislukt.")
 }
 return Object.prototype.hasOwnProperty.call(messages,code)?messages[code]:t("Aktion fehlgeschlagen", "Не удалось выполнить действие", "Action failed", "Échec de l’action", "Error en la acción", "操作失败", "操作に失敗しました", "Operazione non riuscita", "Falha na ação", "Actie mislukt")+' · '+code
}
function notice(s){
 if($('pop').open&&$('err'))$('err').textContent=s
 else toast(s)
}
function send(op,data={}){
 const run=async()=>{
  let reply
  try{
   const res=await fetch('api',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',
       body:JSON.stringify({op,...data}),signal:AbortSignal.timeout?.(10000)})
   reply=await res.json()
  }catch{
   if(!lost)notice(explain('local'))
   lost=true
   if($('wlLink'))$('wlLink').textContent=words.offline()
   throw Error(explain('local'))
  }
  lost=false
  if(reply.settings)api.settings=reply.settings
  if(reply.state){
   api.state=reply.state;baseTime=performance.now()
   if(!r()||!me()){
    leaving=true;location.replace('./')
    return api.state
   }
   if(!booting)refresh()
  }
  if(!reply.ok){
   const ex=Error(explain(reply.error));ex.code=reply.error
   if(op!=='plan')notice(ex.message)
   throw ex
  }
  return api.state
 }
 const next=serial.then(run)
 serial=next.catch(()=>{})
 return next
}
function saveSetting(key,value){
 api.settings[key]=value
 return send('saveSetting',{key,value})
}
function fire(op,d,then){
 send(op,d).then(()=>then?.()).catch(e=>notice(e.message))
}
const clone=obj=>JSON.parse(JSON.stringify(obj))
function addPeer(m){
 let p=st.people.find(x=>x.peer===m.id)
 if(!p){
  for(const x of st.people)if(!x.peer&&key13(x.name)===key13(m.name))x.name=x.name.slice(0,24)+' · Plan'
  if(!p){p={id:'p'+st.id++,g:'',s:'',job:0,h:0};st.people.unshift(p)}
  p.peer=m.id
 }
 p.app13=m.id;p.name=m.name;p.h=m.online?(m.health??0):3
 return p
}
function roster(){
 const rr=r()
 inbox13=[...rr.pending.map(a=>({...a,language:api.lang,roles:[],online:true,status:'pending',note:'ID · '+fmt(a.id)})),
    ...rr.members.map(m=>({name:m.name,id:m.id,language:api.lang,roles:m.job?[m.job]:[],online:m.online,status:'admitted',note:'ID · '+fmt(m.id)}))]
 network13=true
 st.people=st.people.filter(p=>!p.peer||peer(p.peer))
 const owner=addPeer(me())
 for(const m of rr.members)if(m.id!==self())addPeer(m)
 for(const g of st.groups)sync(g)
 const flag=st.groups[0]
 if(flag){
  const ship=ships(flag.id)[0]
  if(owner.g!==flag.id||flag.lead!==owner.id)move(owner,flag,11,ship.id,1)
  if(!owner.s||S(owner.s)?.g!==flag.id)owner.s=ship.id
 }
 for(const g of st.groups){
  g.o=order(rr.teams[g.id])
  if(!g.type&&!g.o)g.o=order(rr.global)
 }
 for(const p of st.people){
  if(p.peer)p.o=order(peer(p.peer)?.order)
 }
}
// Send only public structure. The local profile, pending users, photos, history,
// telemetry and credentials do not belong in the plan.
function snapshot(){
 const people=st.people.map(({id,name,g,s,job,h,peer,bay})=>({id,name,g,s,job,h:peer?0:h,peer,bay}))
 const groups=st.groups.map(({id,type,name,lead,sup,parent191,slots,icon,host,fold})=>
   ({id,type,name,lead:lead||'',sup:sup||'',parent191,slots,icon,host,fold}))
 const ships=st.ships.map(({id,name,g,ground,base,haul,phase,cfg,fold})=>
   ({id,name,g,ground,base,haul,phase,cfg,fold}))
 return JSON.stringify({id:st.id,plan9:st.plan9,people,groups,ships})
}
function restorePlan(keepLog=false){
 const rr=r(),history=keepLog&&st?.log||[]
 st=rr.plan?{...clone(rr.plan),log:history}:empty()
 revision=rr.planRev;editorOwner=rr.host;flight=null;dirty=false
 past=[];pick=view=target=sel=query='';tab='p'
 normalize191();roster();lastPlan=snapshot()
 if(!rr.plan)changed(true)
}
function changed(force=false){
 if(!host()||!st)return
 normalize191();roster()
 if(!force&&snapshot()===lastPlan&&!flight&&!dirty)return
 dirty=true;changedAt=Date.now();mark=''
 clearTimeout(debounce)
 debounce=setTimeout(flush,95)
}
function flush(){
 if(!dirty||flight||!host()||leaving||lost||r().frozen||r().waiting||Date.now()<retry)return
 const plan=snapshot()
 dirty=false
 if(plan===lastPlan&&r().plan){strip();return}
 flight={plan,base:revision,time:Date.now()}
 strip()
 send('plan',{base:revision,plan:JSON.parse(plan)}).catch(e=>{
  flight=null
  if(['frozen','telemetry','handle','busy'].includes(e.code)||!e.code){
   retry=Date.now()+2200;dirty=true
  }else{
   restorePlan(true);mark=''
   if(currentPage==='fleet')render()
  }
  notice(e.message)
 })
}
window.changed12=()=>changed()
function message(o,kind='commands'){
 const text=api.labels[kind]?.[o?.code]?.[locale9]
 return text?text+(o.detail?' · '+o.detail:''):o?.text||''
}
function order(o){return o?{...o,text:message(o),a:({yes:1,no:2,done:3})[o.ack]||0}:null}
window.running14=true
window.personal16=p=>p.o||(p.id===G(p.g)?.lead?G(p.g)?.o:null)
const now=()=>r().now+(performance.now()-baseTime)/1000
function clock(s){
 const n=Math.max(0,Math.ceil(s))
 return (n>=3600?Math.floor(n/3600)+':':'')+String(Math.floor(n/60)%60).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
}
window.previewTimer17=o=>o?.due?'<small class="wlDue" data-wldue="'+Number(o.due)+'">'+clock(o.due-now())+'</small>':''
function timers(){
 for(const n of document.querySelectorAll('[data-wldue]')){
  const left=Number(n.dataset.wldue)-now()
  n.textContent=left<=0?t("Abgelaufen", "Истекло", "Expired", "Expiré", "Vencido", "已超时", "期限切れ", "Scaduto", "Expirou", "Verlopen"):clock(left)
  n.classList.toggle('late',left<=0)
 }
 if($('wlTimer'))$('wlTimer').textContent=clock(now()-r().started)
}
function header(){
 const button=(key,v)=>B('wl:'+key,v,currentPage===key?'chosen15':'')
 return '<nav><div class="brand"><svg viewBox="0 0 42 38" width="32" height="32"><path fill="#66f3d9" d="M0 5 8 8 16 24 21 11 26 24 34 8 42 5 26 36 21 25 16 36Z"/><path fill="#f3fbff" d="m11 1 10 5 10-5-5 12-5-5-5 5Z"/></svg><b>WARLORD</b></div>'+
  '<div class="tabs15">'+(host()?button('fleet',words.fleet()):'')+
  (host()||me().leader?button('team',words.team()):'')+button('member',words.member())+button('home',words.home())+'</div>'+
  '<span class="grow"></span>'+B('wl:link','<i class="wlLight"></i><span id="wlLink">P2P</span>','plain',words.network())+
  (r().canTake?txt('wl:take',words.take(),'primary'):'')+B('wl:hud','HUD'+(api.state.local.hud?' ●':''),'wlHud')+
  (currentPage==='fleet'?menus9().replace(/^<button[^>]*>[^<]*<\/button>/,''):window.WLLanguages.button(api.lang))+
  (host()?B('link13',ic('tag',15)+words.invite()+(r().pending.length?' · '+r().pending.length:''),'wlInvite'):'')+
  B('wl:leave',ic('back',17),'plain',words.leave())+'</nav>'
}
function linkStatus(){
 const rr=r(),node=$('wlLink')
 if(!node)return
 node.textContent=lost?words.offline():rr.frozen?explain('frozen'):!rr.connected?words.offline():'P2P · '+rr.members.filter(m=>m.online).length+'/'+rr.members.length
 node.parentElement.classList.toggle('wlBad',lost||!rr.connected||rr.frozen)
}
function strip(){
 if(!$('strip16')||!r())return
 const rr=r(),o=rr.global
 const key=JSON.stringify([locale9,rr.title,rr.training,o,Boolean(dirty||flight)])
 if($('strip16').dataset.signature===key){timers();linkStatus();return}
 $('strip16').dataset.signature=key
 $('strip16').innerHTML='<div class="objective16">'+ic('send',15)+
   '<strong>'+words.objective()+'</strong><span>'+window.previewTimer17(o)+E(o?message(o):display(null))+'</span><div class="wlControls">'+
   (dirty||flight?'<small>'+words.wait()+'</small>':'')+'<small>'+E(rr.training?words.practice():rr.title)+'</small><b id="wlTimer"></b>'+
   B('wl:global',ic('tune',15)+words.more(),'plain')+B('wl:report',ic('send',14)+words.report(),'plain')+B('log',ic('log',15),'plain',L('Protokoll','Журнал'))+B('help',ic('info',16),'plain','WARLORD')+'</div></div>'
 timers();linkStatus()
}
window.plan16=strip
window.liveDetail16=(p,g,o)=>{
 const m=peer(p.peer)
 let v=m?'<p>'+E(m.online?'● Online':'○ Offline')+(m.report?' · '+E(message(m.report,'reports')):'')+'</p>':'<p>'+words.draft()+'</p>'
 if(o)v+='<div class="wlOrder">'+window.previewTimer17(o)+E(o.text)+'</div>'
 if(m)v+=B('wl:member:'+m.id,ic('roster',17)+words.member(),'widebtn')
 if(g.lead===p.id)v+=B('order:'+g.id,ic('send',17)+L('Gruppenauftrag','Приказ группе'),'primary widebtn')
 if(m?.boss===self())v+=B('direct:'+p.id,ic('send',17)+words.assign(),'widebtn')
 if(m?.id===self())v+=B('wl:report',ic('send',17)+words.report(),'widebtn')
 return v
}
function page(key,id){
 if(key==='fleet'&&!host())key='member'
 if(key==='team'&&!host()&&!me().leader)key='member'
 if($('pop').open)$('pop').close()
 currentPage=key;mark='';lastNav=''
 const desk=$('wlDesk')
 desk.hidden=key==='fleet';desk.replaceChildren()
 document.body.classList.toggle('deskopen15',key!=='fleet')
 if(key!=='fleet')$('root').innerHTML=header()
 if(key==='member'||key==='team')window.selectBoard?.(key,id||'')
 refresh(true)
 window.scrollTo(0,0)
}
function refresh(force=false){
 const rr=r()
 if(!rr||!me()||leaving)return
 const role=[me().teamId,me().job,me().vessel,me().boss,me().leader].join('|')
 if(lastRole&&lastRole!==role&&!host()){
  const m=me()
  toast([m.teamId?m.group:words.reserve(),m.teamId?jobs()[m.job]:'',peer(m.boss)?.name].filter(Boolean).join(' · '))
 }
 lastRole=role
 if(host()){
  if(editorOwner!==rr.host||!st){
   restorePlan();force=true
  }else if(rr.planRev!==revision){
   if(flight&&rr.planRev===flight.base+1){
    revision=rr.planRev;lastPlan=flight.plan;flight=null
   }else{restorePlan(true);force=true}
  }else if(flight&&!rr.waiting&&Date.now()-flight.time>4000){
   flight=null;dirty=true
  }
  const old=st.people.length
  roster()
  if(st.people.length!==old||rr.members.some(m=>!rr.plan?.people.some(p=>p.peer===m.id))&&!flight&&!dirty)changed(true)
 }else if(editorOwner){
  editorOwner='';st=empty();past=[];dirty=false;flight=null
  if($('pop').open)$('pop').close()
 }
 if(!currentPage)return page(host()?'fleet':me().leader?'team':'member',me().leader?me().teamId:self())
 if((currentPage==='fleet'&&!host())||(currentPage==='team'&&!host()&&!me().leader))return page('member',self())
 if(currentPage==='fleet'){
  const signature=JSON.stringify([rr.host,rr.planRev,rr.members,rr.global,rr.teams,rr.pending,rr.canTake,api.state.local.hud,locale9])
  if(!dragId&&!drag191&&(force||mark!==signature)){
   const active=document.activeElement?.id==='find',pos=$('find')?.selectionStart
   mark=signature;render()
   if(active&&$('find')){$('find').focus();$('find').setSelectionRange(pos,pos)}
  }
  strip()
 }else{
  const nav=header()
  if(force||lastNav!==nav){$('root').innerHTML=nav;lastNav=nav}
  if(currentPage==='home')home(force)
  else window.drawBoards($('wlDesk'),currentPage)
 }
 linkStatus();timers()
}
function invite(){
 const rr=r()
 dialog(words.invite(),'<p>'+t("Nur privat an eine Person senden. Die Einladung enthält Kontaktadressen. Für jeden weiteren Spieler eine neue erstellen.", "Отправь приглашение в личку одному игроку. В нём есть IP узлов. Для следующего игрока создай новое.", "Send privately to one player. This contains contact IPs. Create a fresh invitation for each player.", "Envoie cette invitation en privé à une seule personne. Elle contient les IP des relais. Crée une invitation par joueur.", "Envíala en privado a una sola persona. Incluye las IP de contacto. Genera una por jugador.", "邀请含有联络节点的 IP 地址。请单独私发，每位玩家使用新邀请。", "招待には接続先の IP アドレスが含まれます。各プレイヤーに新しい招待を個別に送ってください。", "Invia in privato a un solo giocatore. Contiene gli IP dei nodi. Crea un invito per ciascuno.", "Envie em particular a uma pessoa. O convite contém os IPs de contato. Gere um para cada jogador.", "Stuur privé naar één speler. De uitnodiging bevat IP-adressen. Maak er voor elke speler een aan.")+'</p>'+
 (rr.invite?'<textarea class="wlCode" rows="4" id="url13" readonly>'+E(rr.invite)+'</textarea>':'')+
 '<footer>'+txt('wl:fresh',t("Neue Einladung", "Новое приглашение", "New invitation", "Nouvelle invitation", "Nueva invitación", "新邀请", "新しい招待", "Nuovo invito", "Novo convite", "Nieuwe uitnodiging"))+
 (rr.invite?txt('copy13',R('copy'),'primary'):'')+'</footer>')
 $('url13')?.select()
}
function recruit(act,id){
 if(act==='invite13')return invite()
 const op=({accept13:'accept',reject13:'reject',retire13:'kick'})[act]
 if(op)fire(op,{target:id},()=>{$('pop').close();mark='';query='';tab='p';refresh(true)})
}
function network(){
 const rr=r(),options=rr.members.filter(m=>m.id!==self())
 dialog(words.network()+' · '+rr.title,
  '<div class="facts"><div>FleetCom<b>'+E(peer(rr.host)?.name)+'</b></div><div>'+words.deputy()+'<b>'+E(peer(rr.deputy)?.name||'—')+'</b></div><div>TCP · P2P<b>'+rr.links+' / '+rr.contacts+'</b></div><div>'+t("Stimmen online", "Голоса в сети", "Votes online", "Votes en ligne", "Votos en línea", "在线投票节点", "投票端末数", "Votanti online", "Votantes online", "Stemmen online")+'<b>'+rr.votes+' / '+rr.voters+'</b></div></div>'+
  (rr.voters<5||rr.contacts<2?'<p>'+t("Für eine Übergabe bei Ausfall braucht ihr fünf stimmberechtigte Spieler und einen zweiten erreichbaren Kontakt-PC.", "Для смены командующего при сбое нужны пять голосующих и второй доступный узел.", "For failover, set up five voters and a second reachable contact PC.", "Pour assurer la relève, prévois cinq votants et un deuxième PC relais accessible.", "Para el relevo, configura cinco votantes y un segundo equipo de contacto accesible.", "故障接管需要五个投票节点和第二台可访问的联络电脑。", "引き継ぎには投票端末5台と接続できる予備の中継 PC が必要です。", "Per il subentro servono cinque votanti e un secondo nodo raggiungibile.", "Para a troca de comando, configure cinco votantes e um segundo nó acessível.", "Voor overname zijn vijf stemmers en een tweede bereikbare contact-pc nodig.")+'</p>':'')+
  (rr.canTake?txt('wl:take',words.take(),'primary widebtn'):'')+
  (host()&&options.length?select('wlDeputy',words.deputy(),opt([['','—'],...options.map(m=>[m.id,m.name])],rr.deputy))+txt('wl:setDep',words.more(),'widebtn'):'')+
  (!rr.localContact&&rr.contacts<3&&(rr.voters<5||me().voter)?input('wlAddr','IP · TCP',api.state.ips[0]||'',96)+'<p>'+t("Nur bei erreichbar weitergeleitetem Port. Damit wird deine IP im Verband geteilt.", "IP будет доступен флоту. Нужен входящий порт TCP.", "Requires a reachable TCP port. Shares your IP with the fleet.", "Nécessite un port TCP accessible. Ton IP sera visible par la flotte.", "Requiere un puerto TCP accesible. La flota verá tu IP.", "需要可访问的 TCP 端口，舰队将看到你的 IP 地址。", "接続可能な TCP ポートが必要です。IP アドレスを艦隊と共有します。", "Serve una porta TCP raggiungibile. La flotta vedrà il tuo IP.", "Exige uma porta TCP acessível. Seu IP ficará visível para a frota.", "Vereist een bereikbare TCP-poort. De vloot ziet je IP-adres.")+'</p>'+txt('wl:contact',words.contact(),'widebtn'):'')+
  '<p>'+t("Die Mitglieder können die Einsatzdaten lesen. Keine vertraulichen Angaben senden.", "Все участники могут читать данные операции. Не отправляй личные данные.", "All members can read operation data. Keep sensitive information out of messages.", "Tous les membres peuvent lire les données de l’opération. N’envoie pas d’informations sensibles.", "Todos los miembros pueden leer los datos de la operación. Evita enviar información confidencial.", "所有成员均可查看作战数据。请勿发送敏感信息。", "作戦データは全員に公開されます。機密情報は送らないでください。", "Tutti possono leggere i dati dell’operazione. Non inviare informazioni sensibili.", "Todos podem ler os dados da operação. Não envie informações confidenciais.", "Alle leden zien de operatiegegevens. Deel geen gevoelige informatie.")+'</p>'+
  '<footer>'+txt('wl:leave',words.leave(),'danger')+txt('close','OK')+'</footer>')
}
let gamePanel
function home(force){
 const mine=me(),local=api.state.local,rr=r()
 const sig=JSON.stringify([mine.name,mine.teamId,mine.role,mine.vessel,mine.group,rr.host,rr.deputy,rr.contacts,rr.title,locale9])
 if(force||mark!==sig){
  mark=sig
  const previous=$('wlGame')
  const badge=mine.teamId?[mine.group,jobs()[mine.job],mine.vessel].filter(Boolean).join(' · '):words.reserve()
  $('wlDesk').innerHTML='<div class="wlHome"><div class="wlWelcome"><div><small>WARLORD　/　'+E(rr.title)+'</small><h1>'+E(mine.name)+'</h1><p>'+E(badge)+'</p></div>'+
    B('wl:member:'+self(),ic('roster',17)+words.member())+B('wl:report',ic('send',17)+words.report(),'primary')+'</div>'+
    '<div class="wlCols"><section><small>01　/　STAR CITIZEN</small><div id="wlGame"></div></section>'+
    '<section><small>02　/　HUD</small><h2>Panorama</h2><p>'+t("Deine Zuteilung, Ziele, Befehle, Antworten und Gruppenmeldungen.", "Твоя роль, цели, приказы, ответы и доклады группы.", "Your station, orders, responses and group reports.", "Ton poste, tes ordres, tes réponses et les rapports du groupe.", "Tu puesto, órdenes, respuestas e informes del grupo.", "你的岗位、命令、回复和小队报告。", "配置、命令、応答、班の報告を表示します。", "Postazione, ordini, risposte e rapporti di squadra.", "Seu posto, ordens, respostas e informes da equipe.", "Je post, bevelen, reacties en teammeldingen.")+'</p><div class="wlSample"><div>FLEETCOM<br><b>'+E(peer(rr.host)?.name)+'</b></div><div>'+E(mine.group||'—')+'<br><b>'+E(mine.name)+'</b></div></div>'+
    txt('wl:hud','HUD · '+(local.windows?'Windows + Browser':'Browser'),'widebtn')+'</section>'+
    '<section><small>03　/　P2P</small><h2>'+E(rr.title)+'</h2><p>FleetCom · '+E(peer(rr.host)?.name)+'</p><p>'+words.deputy()+' · '+E(peer(rr.deputy)?.name||'—')+'</p>'+
    (host()?txt('link13',words.invite(),'widebtn'):'')+txt('wl:link',words.network(),'widebtn')+txt('wl:leave',words.leave(),'widebtn danger')+'</section></div></div>'
  if(previous&&!force&&gamePanel)$('wlGame').replaceWith(previous)
  else gamePanel=window.WarlordGame.mount($('wlGame'),api.lang,send)
 }
 gamePanel.draw({local,version:api.state.version,mine:mine.name,training:rr.training})
}
function command(key,id){
 if(dirty||flight){
  flush()
  const deadline=Date.now()+3500
  const ready=setInterval(()=>{
   if(!dirty&&!flight||Date.now()>deadline){
    clearInterval(ready)
    if(dirty||flight)return notice(words.wait())
    if(host())command(key,id)
   }
  },150)
  return
 }
 const p=P(id)
 if(key==='direct'&&!peer(p?.peer))return notice(words.draft()+' · '+t("Zuerst Spieler einladen und zuweisen.", "Сначала пригласи и назначь игрока.", "Invite and assign a player first.", "Invite et affecte d’abord un joueur.", "Primero invita y asigna a un jugador.", "请先邀请并分配玩家。", "先にプレイヤーを招待して配置してください。", "Prima invita e assegna un giocatore.", "Primeiro convide e atribua uma função ao jogador.", "Nodig eerst een speler uit en wijs een rol toe."))
 if($('pop').open)$('pop').close()
 window.openCommand(key==='order'?'team':'player',key==='order'?id:p.peer)
}
function intercept(key){
 const [k,id,x]=key.split(':')
 if(k==='locale'){
  if(!codes9[+id])return true
  locale9=+id;ru=locale9===1;api.lang=codes9[locale9];document.documentElement.lang=api.lang
  try{localStorage.setItem('wl.lang',api.lang)}catch{}
  fire('update',{lang:api.lang});saveSetting('lang',api.lang).catch(()=>notice(explain('storage')))
  refresh(true);return true
 }
 if(k==='link13'&&host()){if(!r().invite)fire('invite',{},invite);else invite();return true}
 if(k==='close')return false
 if(k==='wl'){
  switch(id){
   case 'fleet':case 'team':case 'member':case 'home':page(id,x);break
   case 'link':network();break
   case 'take':fire('take',{},()=>$('pop').close());break
   case 'contact':fire('contact',{address:val('wlAddr').trim()},()=>$('pop').close());break
   case 'setDep':{
    const dep=val('wlDeputy')
    if(dep===r().deputy)$('pop').close()
    else fire('deputy',{target:dep||r().deputy},()=>$('pop').close())
    break
   }
   case 'global':window.openCommand('global','');break
   case 'report':window.openReport();break
   case 'fresh':fire('invite',{},invite);break
   case 'hud':window.hudPanel();break
   case 'leave':dialog(words.leave()+'?', '<p>'+E(r().title)+'</p><p>'+t("Die aktuelle Sitzung endet auf diesem PC. Gespeicherte Vorlagen bleiben erhalten.", "Сеанс на этом ПК завершится. Шаблоны сохранятся.", "Ends this session on your PC. Saved templates are retained.", "La session se termine sur ce PC. Les modèles enregistrés restent disponibles.", "Finaliza la sesión en este equipo. Se conservan las plantillas guardadas.", "结束本机上的会话。已保存的模板将保留。", "この PC のセッションを終了します。保存したテンプレートは残ります。", "Termina la sessione su questo PC. I modelli salvati rimangono disponibili.", "Encerra a sessão neste PC. Os modelos salvos serão mantidos.", "Beëindigt de sessie op deze pc. Opgeslagen sjablonen blijven behouden.")+'</p>', 'wl:exit',words.leave());break
   case 'exit':fire('leave');break
  }
  return true
 }
 if(!host())return true
 if(k==='help'){
  dialog('WARLORD · 0.26.3','<p>'+t("Ziehe ein Flaggschiff aus dem Pool in die Mitte. Erstelle Gruppen und Begleitschiffe. Über den Griff links sortierst du die Struktur.", "Перетащи флагман из резерва в центр. Создай группы и эскорт. Потяни за значок слева для сортировки.", "Drag a flagship to the center. Add groups and escorts. Drag a grip to reorder.", "Fais glisser un vaisseau amiral au centre. Ajoute des groupes et des escortes. Déplace les poignées pour réorganiser la flotte.", "Arrastra la nave insignia al centro. Añade grupos y escoltas. Arrastra los controles para reordenar.", "将旗舰拖至中央，添加小队和护航舰。拖动手柄调整顺序。", "中央に旗艦をドラッグし、班や護衛艦を追加します。ハンドルをドラッグすると順序を変えられます。", "Trascina l’ammiraglia al centro. Aggiungi squadre e scorte. Usa le maniglie per riordinare.", "Arraste a capitânia para o centro. Adicione equipes e escoltas. Arraste as alças para reordenar.", "Sleep een vlaggenschip naar het midden. Voeg teams en escortes toe. Sleep de grepen voor een andere volgorde.")+'</p><p>'+t("Echte Spieler kommen über Einladen → Bewerbungen. Vergleiche die Geräte-ID. Manuell angelegte Namen sind Platzhalter und erhalten keine Nachrichten.", "Для связи пригласи игроков и прими заявки. Сверь ID. Созданные вручную имена не получают сообщения.", "Invite players and verify the device ID before approving applications. Manually entered names are placeholders and receive no messages.", "Invite des joueurs et vérifie leur identifiant avant de les admettre. Les noms saisis à la main ne reçoivent aucun ordre.", "Invita a jugadores y comprueba el identificador antes de admitirlos. Los nombres manuales no reciben órdenes.", "邀请玩家并在批准前核对设备 ID。手动添加的名字只是占位符，不会收到命令。", "招待後、承認前に端末 ID を確認してください。手入力の名前には命令が届きません。", "Invita i giocatori e controlla l’ID dispositivo prima di accettarli. I nomi manuali non ricevono ordini.", "Convide os jogadores e verifique o ID do dispositivo antes de aceitar. Nomes manuais não recebem ordens.", "Controleer de apparaat-ID voordat je iemand toelaat. Handmatig ingevulde namen krijgen geen bevelen.")+'</p><p>'+t("Flottenziel oben. Gruppenauftrag in der Struktur. Direkte Befehle in der Gruppenleitung. Meldungen und Antworten unter Mitglied.", "Цель флота вверху. Приказы группам в структуре, личные приказы в командовании группой. Доклады и ответы во вкладке участника.", "Set the fleet objective at the top. Issue team orders in the tree and direct orders in Team command. Send reports and replies from Member.", "Définis l’objectif de flotte en haut, les ordres de groupe dans la structure et les ordres directs dans le commandement du groupe. Les réponses et rapports sont sous Membre.", "Fija el objetivo arriba. Da órdenes de grupo en la estructura e individuales en Mando de grupo. Consulta informes y respuestas en Miembro.", "在顶部设定舰队目标，在编制中下达小队命令，在小队指挥中下达个人命令。成员页显示回复和报告。", "上部で艦隊目標を設定します。編成図で班に、班指揮で個人に命令を出します。報告と応答はメンバー画面で確認できます。", "Imposta l’obiettivo in alto. Dai ordini alle squadre dalla struttura e ai singoli da Comando squadra. Risposte e rapporti sono in Membro.", "Defina o objetivo no topo. Dê ordens à equipe na estrutura e individuais em Comando da equipe. Veja informes e respostas em Membro.", "Stel bovenaan het vlootdoel in. Geef teambevelen in de structuur en persoonlijke bevelen in Teamleiding. Kijk bij Lid voor meldingen en reacties.")+'</p>')
  return true
 }
 if(k==='copy13'){
  const field=$('url13')
  if(!field)return true
  field.select()
  const copied=()=>{if($('url13')===field)$('err').textContent=R('copied')}
  const fallback=()=>{if(document.execCommand('copy'))copied();else if($('url13')===field)$('err').textContent='Ctrl+C'}
  if(navigator.clipboard)navigator.clipboard.writeText(field.value).then(copied,fallback)
  else fallback()
  return true
 }
 if(k==='style')saveSetting('symbols',+id).catch(()=>{})
 if(k==='order'||k==='direct'){command(k,id);return true}
 if(k==='role'){page('team',id);return true}
 if(k==='release'&&P(id)?.peer===self()||k==='savep'&&P(draft.p)?.peer===self()&&val('unit')!==st.groups[0]?.id){
  notice(t("FleetCom bleibt am Flaggschiff.", "FleetCom остаётся на флагмане.", "FleetCom stays on the flagship.", "FleetCom reste sur le vaisseau amiral.", "FleetCom permanece en la nave insignia.", "舰队指挥官留在旗舰上。", "FleetCom は旗艦に留まります。", "FleetCom rimane sull’ammiraglia.", "FleetCom permanece na capitânia.", "FleetCom blijft op het vlaggenschip."));return true
 }
 if(k==='example'||key==='do:example'){
  if(k==='example'){
   dialog(t("Beispiel laden?", "Загрузить пример?", "Load example?", "Charger l’exemple ?", "¿Cargar el ejemplo?", "载入示例？", "サンプルを読み込みますか？", "Caricare l’esempio?", "Carregar exemplo?", "Voorbeeld laden?"),'<p>'+t("Der Beispielplan ersetzt die Struktur. Die echten Spieler bleiben im Pool.", "Пример заменит план. Игроки останутся в резерве.", "Replaces the current structure. Real players stay in the pool.", "La structure sera remplacée. Les joueurs restent disponibles dans la réserve.", "Se reemplaza la estructura. Los jugadores reales siguen en la reserva.", "将替换当前编制，真实玩家仍保留在人员池中。", "現在の編成を置き換えます。実際のプレイヤーは待機リストに残ります。", "Sostituisce la struttura. I giocatori restano nella riserva.", "Substitui a estrutura. Os jogadores permanecem na reserva.", "De huidige indeling wordt vervangen. Spelers blijven in de pool.")+'</p>','do:example','OK')
  }else{
   step();example();delete st.demo13
   const c=st.people[0];c.peer=self();c.name=me().name
   for(const p of st.people){
    if(!p.peer&&r().members.some(m=>key13(m.name)===key13(p.name)))p.name+=' · Plan'
    p.o=null
   }
   for(const g of st.groups)g.o=null
   done('Idris-M')
  }
  return true
 }
 if(k==='remove13'&&id===self())return true
 if(k==='inspect13'){
  const a=findApp13(id)
  if(!a)return true
  const dup=st.people.find(p=>!p.peer&&key13(p.name)===key13(a.name))
  dialog(R('review'),'<h2>'+E(a.name)+'</h2><p>'+t("Geräte-ID vor der Freigabe mit dem Spieler abgleichen.", "Сверь ID устройства с игроком перед приёмом.", "Compare this ID with the player before admission.", "Vérifie cet identifiant avec le joueur avant de l’admettre.", "Comprueba el ID con el jugador antes de admitirlo.", "批准前请与玩家核对设备 ID。", "承認前に本人とこの端末 ID を照合してください。", "Verifica l’ID con il giocatore prima dell’ammissione.", "Confirme o ID com o jogador antes de aceitar.", "Controleer deze ID met de speler vóór toelating.")+'</p><div class="wlFingerprint">'+fmt(id)+'</div><p>'+words.reserve()+'</p>'+
    (dup?'<p>'+t("Gleichnamiger Platzhalter bleibt separat.", "Одноимённый слот в плане останется отдельным.", "A matching placeholder remains separate.", "Le nom provisoire identique reste distinct.", "El marcador con el mismo nombre sigue separado.", "同名占位符将保持独立。", "同名の仮登録は別のままです。", "Il segnaposto omonimo rimane separato.", "O espaço reservado com o mesmo nome fica separado.", "De tijdelijke speler met dezelfde naam blijft apart.")+'</p>':'')+
    '<footer>'+txt('reject13:'+id,R('reject'),'danger')+txt('accept13:'+id,R('accept'),'primary')+'</footer>')
  return true
 }
 return false
}
async function start(){
 try{
  const result=await Promise.all([fetch('labels14.json').then(res=>res.json()),send('workspace')])
  if(leaving)return
  api.labels=result[0]
  api.lang=api.state.lang||'en'
  locale9=codes9.includes(api.lang)?codes9.indexOf(api.lang):2;ru=locale9===1
  kind6=api.settings.symbols||0
  document.documentElement.lang=api.lang
  restore9()
  st=empty();booting=false;refresh(true)
  setInterval(async()=>{
   if(polling||leaving)return
   polling=true
   try{await send('state');if(host()&&dirty&&Date.now()-changedAt>=95)flush()}catch(e){if(!lost)notice(e.message)}
   finally{polling=false}
  },640)
  setInterval(()=>{if(!leaving)timers()},300)
 }catch(e){
  console.error(e)
  $('root').innerHTML='<div class="wlStart"><b>WARLORD · 0.26.3</b><p>'+E(e.message)+'</p><button id="wlReload">'+t("Erneut versuchen", "Обновить", "Retry", "Réessayer", "Reintentar", "重试", "再試行", "Riprova", "Tentar novamente", "Opnieuw proberen")+'</button></div>'
  $('wlReload').onclick=()=>location.reload()
 }
}
start()
})()

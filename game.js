// The local game connection is independent of the fleet connection.
// Both pages use the same persistent input and only update its status nodes.
(() => {
'use strict'
const languages=['en','de','ru','fr','es','zh','ja','it','pt','nl']
const texts={
 heading:['Game telemetry','Spieltelemetrie','Телеметрия игры','Télémétrie du jeu','Telemetría del juego','游戏遥测','ゲームテレメトリ','Telemetria di gioco','Telemetria do jogo','Speltelemetrie'],
 phrase:['Game Telemetry Passphrase','Passphrase aus dem Spiel','Пароль телеметрии игры','Phrase secrète du jeu','Clave de telemetría','游戏遥测口令','ゲームのパスフレーズ','Passphrase del gioco','Senha de telemetria','Toegangscode uit het spel'],
 connect:["Connect","Verbinden","Подключить","Connecter","Conectar","连接","接続","Connetti","Conectar","Verbinden"],
 disconnect:["Disconnect game","Spiel trennen","Отключить игру","Déconnecter","Desconectar","断开游戏连接","ゲームを切断","Disconnetti gioco","Desconectar jogo","Spel loskoppelen"],
 off:["Off","Aus","Выкл.","Inactif","Apagado","关闭","オフ","Disattivata","Desativada","Uit"],
 waiting:["Connecting…","Verbinde …","Подключение…","Connexion…","Conectando…","正在连接…","接続中…","Connessione…","Conectando…","Verbinden…"],
 live:["Live","Live","В игре","En direct","En vivo","实时","接続済み","In diretta","Ao vivo","Live"],
 retry:["Reconnecting","Neuer Versuch","Повторное подключение","Reconnexion","Reconectando","重新连接中","再接続中","Riconnessione","Reconectando","Opnieuw verbinden"],
 denied:["Rejected","Abgelehnt","Отказ","Refusé","Rechazado","已拒绝","拒否","Rifiutata","Recusada","Geweigerd"],
 error:["Error","Fehler","Ошибка","Erreur","Error","错误","エラー","Errore","Erro","Fout"],
 missing:["Module missing","Modul fehlt","Нет модуля","Module absent","Falta un módulo","缺少模块","モジュールなし","Modulo mancante","Falta um módulo","Module ontbreekt"],
 menu:["Connected. Waiting for your character.","Verbunden. Warte auf deinen Charakter.","Подключено. Ожидание персонажа.","Connecté. En attente du personnage.","Conectado. Esperando al personaje.","已连接。正在等待角色进入游戏。","接続しました。キャラクターの読み込みを待っています。","Connessione riuscita. In attesa del personaggio.","Conectado. Aguardando seu personagem.","Verbonden. Wachten op je personage."],
 remember:["Remember in Windows and reconnect on startup","In Windows speichern und beim Start verbinden","Сохранить в Windows и подключаться при запуске","Enregistrer sous Windows et reconnecter au démarrage","Guardar en Windows y reconectar al iniciar","保存到 Windows 并在启动时自动连接","Windows に保存して起動時に自動接続","Salva in Windows e riconnetti all’avvio","Salvar no Windows e reconectar ao iniciar","Opslaan in Windows en bij het starten weer verbinden"],
 replace:["Update the saved code in Windows after connecting","Gespeicherten Code nach erfolgreicher Verbindung ersetzen","Обновить пароль в Windows после подключения","Remplacer le code Windows après connexion","Actualizar el código guardado en Windows al conectar","连接成功后更新 Windows 中保存的口令","接続後に Windows の保存済みコードを更新","Aggiorna il codice salvato in Windows dopo la connessione","Atualizar o código salvo no Windows após conectar","Opgeslagen Windows-code bijwerken na het verbinden"],
 saved:["Saved in Windows","In Windows gespeichert","Сохранено в Windows","Enregistré sous Windows","Guardado en Windows","已保存到 Windows","Windows に保存済み","Salvato in Windows","Salvo no Windows","Opgeslagen in Windows"],
 forget:["Forget","Löschen","Удалить","Oublier","Olvidar","删除","削除","Elimina","Excluir","Verwijderen"],
 resume:["Use saved code","Gespeicherten Code nutzen","Использовать сохранённый код","Utiliser le code sauvegardé","Usar código guardado","使用已保存的口令","保存済みコードを使用","Usa il codice salvato","Usar código salvo","Opgeslagen code gebruiken"],
 vault:["Windows could not access the saved code.","Zugriff auf den Windows-Speicher fehlgeschlagen.","Нет доступа к хранилищу Windows.","Stockage Windows inaccessible.","No se puede acceder a la credencial de Windows.","无法访问 Windows 中保存的口令。","Windows の保存済みコードにアクセスできません。","Impossibile accedere al codice salvato in Windows.","Não foi possível acessar o código salvo no Windows.","Geen toegang tot de opgeslagen Windows-code."],
 private:["Local to this PC.","Bleibt auf diesem PC.","Только на этом ПК.","Uniquement sur ce PC.","Solo en este equipo.","仅保存在本机。","この PC のみ。","Solo su questo PC.","Somente neste PC.","Alleen op deze pc."],
 diag:["Diagnostics","Diagnose","Диагностика","Diagnostic","Diagnóstico","诊断","診断","Diagnostica","Diagnóstico","Diagnose"],
 copy:["Copy status","Status kopieren","Копировать статус","Copier le statut","Copiar estado","复制状态","状態をコピー","Copia stato","Copiar status","Status kopiëren"],
 copied:["Copied","Kopiert","Скопировано","Copié","Copiado","已复制","コピー済み","Copiato","Copiado","Gekopieerd"],
 hp:["Health","Gesundheit","Здоровье","Santé","Salud","生命值","体力","Salute","Saúde","Gezondheid"],
 hunger:["Food","Nahrung","Еда","Faim","Comida","食物","食料","Cibo","Comida","Voeding"],
 thirst:["Water","Wasser","Вода","Soif","Agua","水分","水分","Acqua","Água","Water"],
 ingameMismatch:["Connected. This live operation uses a different handle. Rejoin using the game handle.","Telemetrie verbunden. Der Einsatz läuft unter einem anderen Namen. Mit dem Spielnamen neu beitreten.","Связь есть, но имя в операции другое. Войди с игровым именем.","Connecté. Rejoignez avec le nom du jeu.","Conectado. Vuelve a unirte con el nombre del juego.","已连接。行动中的昵称与游戏不一致。请使用游戏昵称重新加入。","接続しました。作戦での名前が異なります。ゲーム内の名前で参加し直してください。","Connessione riuscita. Il nome dell’operatore è diverso. Rientra con il tuo nome di gioco.","Conectado. Você entrou na operação com outro nome. Volte a entrar com seu nome do jogo.","Verbonden. Je naam in deze operatie wijkt af. Meld je opnieuw aan met je naam uit het spel."],
 format:["Paste the game passphrase only, up to 128 printable ASCII characters.","Nur die Passphrase aus dem Spiel einfügen. Maximal 128 druckbare ASCII-Zeichen.","Вставь только пароль телеметрии. До 128 печатных символов ASCII.","Collez uniquement la phrase du jeu (128 caractères ASCII imprimables maximum).","Pega solo la clave del juego (hasta 128 caracteres ASCII imprimibles).","仅粘贴游戏遥测口令，最多 128 个可打印的 ASCII 字符。","ゲームのパスフレーズのみを貼り付けてください。印字可能な ASCII 文字で最大 128 文字です。","Incolla solo la passphrase del gioco, fino a 128 caratteri ASCII stampabili.","Cole apenas a senha do jogo, com até 128 caracteres ASCII imprimíveis.","Plak alleen de toegangscode uit het spel. Maximaal 128 afdrukbare ASCII-tekens."],
 auth:["The game rejected the code. Copy the current Game Telemetry Passphrase again.","Das Spiel hat den Code abgelehnt. Aktuelle Game Telemetry Passphrase erneut aus dem Spiel kopieren.","Игра отклонила код. Ещё раз скопируй текущий Game Telemetry Passphrase из игры.","Code refusé. Recopiez la phrase actuelle depuis le jeu.","El juego rechazó el código. Copia la clave actual.","游戏拒绝了口令。请重新复制当前的 Game Telemetry Passphrase。","コードが拒否されました。現在の Game Telemetry Passphrase をもう一度コピーしてください。","Il gioco ha rifiutato il codice. Copia di nuovo la Game Telemetry Passphrase attuale.","O jogo recusou o código. Copie a Game Telemetry Passphrase atual de novo.","Het spel heeft de code geweigerd. Kopieer de huidige Game Telemetry Passphrase opnieuw."],
 absent:["The local game service is not accepting connections. Check Game Telemetry → Yes. Retrying automatically.","Der lokale Spieldienst nimmt keine Verbindung an. Game Telemetry → Yes prüfen. Neuer Versuch automatisch.","Служба игры не отвечает. Проверь Game Telemetry → Yes. Повторяем автоматически.","Service du jeu indisponible. Vérifiez Game Telemetry → Yes. Nouvel essai automatique.","El servicio no responde. Comprueba Game Telemetry → Yes. Reintento automático.","本地游戏服务不接受连接。请检查 Game Telemetry → Yes。正在自动重试。","ローカルゲームサービスに接続できません。Game Telemetry → Yes を確認してください。自動的に再試行します。","Il servizio di gioco locale non accetta connessioni. Verifica Game Telemetry → Yes. Nuovo tentativo automatico.","O serviço local do jogo não aceita conexões. Confira Game Telemetry → Yes. Tentando novamente.","De lokale spelservice accepteert geen verbinding. Controleer Game Telemetry → Yes. Er volgt automatisch een nieuwe poging."],
 unavailable:["Game service unavailable. Retrying automatically.","Spieldienst noch nicht verfügbar. Neuer Versuch automatisch.","Служба игры недоступна. Повторяем автоматически.","Service indisponible. Nouvel essai automatique.","Servicio no disponible. Reintento automático.","游戏服务不可用。正在自动重试。","ゲームサービスを利用できません。自動的に再試行します。","Servizio di gioco non disponibile. Nuovo tentativo automatico.","Serviço do jogo indisponível. Tentando novamente.","Spelservice niet beschikbaar. Er volgt automatisch een nieuwe poging."],
 limited:["Game is limiting requests. Retrying shortly.","Das Spiel begrenzt Anfragen. Neuer Versuch nach kurzer Pause.","Игра ограничила запросы. Повторим через пару секунд.","Limite atteinte. Nouvel essai automatique.","Límite de solicitudes. Reintento automático.","游戏限制了请求频率。即将重试。","ゲームがリクエスト数を制限しています。まもなく再試行します。","Il gioco limita le richieste. Nuovo tentativo a breve.","O jogo está limitando as solicitações. Nova tentativa em breve.","Het spel beperkt het aantal aanvragen. We proberen het zo opnieuw."],
 silent:["No new game frames. Reconnecting automatically.","Keine neuen Spieldaten. Verbindung wird automatisch neu aufgebaut.","Нет новых данных игры. Переподключаемся.","Données interrompues. Reconnexion automatique.","Sin datos nuevos. Reconectando.","暂无新的游戏数据。正在自动重连。","新しいゲームデータがありません。自動的に再接続します。","Nessun nuovo dato di gioco. Riconnessione automatica.","Sem dados novos do jogo. Reconexão automática.","Geen nieuwe spelgegevens. Opnieuw verbinden…"],
 terminal:["Telemetry failed. See the status code below.","Telemetriefehler. Fehlercode unter Diagnose.","Ошибка телеметрии. Код указан в диагностике.","Voir le code du diagnostic.","Consulta el código de diagnóstico.","遥测失败。请在下方诊断中查看错误代码。","テレメトリエラー。下の診断コードを確認してください。","Errore di telemetria. Verifica il codice nella diagnostica.","Falha na telemetria. Confira o código no diagnóstico abaixo.","Fout bij telemetrie. Bekijk de statuscode bij Diagnose."],
 install:["Telemetry module unavailable. Extract the full ZIP.","Telemetriemodul fehlt. ZIP vollständig entpacken.","Нет модуля телеметрии. Распакуй весь архив.","Module absent. Décompressez le ZIP entier.","Falta el módulo. Extrae todo el ZIP.","遥测模块不可用。请完整解压 ZIP 文件。","テレメトリモジュールがありません。ZIP をすべて展開してください。","Modulo di telemetria non disponibile. Estrai tutto lo ZIP.","Módulo de telemetria indisponível. Extraia o ZIP completo.","Telemetriemodule niet beschikbaar. Pak het volledige ZIP-bestand uit."],
 lag:["The data stream stopped. Latest reading is still fresh. Reconnecting…","Datenstrom unterbrochen. Letzter Messwert noch gültig. Verbinde erneut …","Поток прерван. Последние данные пока актуальны. Переподключение…","Flux coupé. Dernière mesure encore valide. Reconnexion…","Flujo interrumpido. Última lectura válida. Reconectando…","数据流中断。上次读数仍有效。正在重新连接…","データ受信が途切れました。直前のデータはまだ有効です。再接続中…","Flusso interrotto. L’ultima lettura è ancora valida. Riconnessione…","Fluxo interrompido. A última leitura ainda é válida. Reconectando…","Gegevensstroom onderbroken. De laatste meting is nog geldig. Opnieuw verbinden…"]
}
function node(tag,cls='',text=''){
 const e=document.createElement(tag);e.className=cls;e.textContent=text;return e
}
function button(label,fn,cls=''){
 const b=node('button',cls,label);b.type='button';b.addEventListener('click',fn);return b
}
function mount(root,lang,send,nameInput=null){
 const tr=key=>texts[key]?.[languages.indexOf(lang)]||texts[key]?.[0]||key
 const embedded=!nameInput
 const head=node('div','scTop'),badge=node('strong','scBadge')
 head.append(node('h3','',tr('heading')),badge)
 const guide=node('div','scGuide')
 guide.append(node('span','','Options → Comms, FOIP, VR & Head Tracking'),
              node('b','','Local Services Access → Local Only'),node('b','','Game Telemetry → Yes'),node('span','','Game Telemetry Passphrase ↓'))
 const connect=node('div','scInput'),field=node('input')
 field.type='password';field.autocomplete='new-password';field.spellcheck=false
 field.id=embedded?'wlSecret':'passphrase';field.placeholder=tr('phrase');field.title='Game Telemetry Passphrase'
 field.setAttribute('aria-label',field.placeholder)
 connect.id='connection'
 const status=node('div','scStatus')
 status.setAttribute('role','status')
 const error=node('div','scError');error.setAttribute('role','alert')
 const opt=node('label','scSave'),save=node('input')
 const saveLabel=node('span','',tr('remember'))
 save.type='checkbox';opt.append(save,saveLabel)
 const stored=node('div','scSaved'),vaultError=node('small','scError',tr('vault'))
 const actual=node('strong','wlLive scName'),stats=node('div','scStats')
 const mismatch=node('div','scMismatch'),msg=node('span')
 mismatch.append(msg)
 const submit=button(tr('connect'),()=>run('connect'),'scButton')
 const stop=button(tr('disconnect'),()=>run('disconnect'),'scTiny')
 stop.id='disconnect'
 const resume=button(tr('resume'),()=>run('resumeGame'),'scTiny')
 const forget=button(tr('forget'),()=>run('forgetGame'),'scTiny')
 const diag=node('details','scDiag'),sum=node('summary','',tr('diag')),code=node('code')
 let snapshot={},liveName='',busy=false,report='',invalid=false
 const copy=button(tr('copy'),async()=>{
  try{await navigator.clipboard.writeText(report);copy.textContent=tr('copied')}catch{
   const range=document.createRange();range.selectNodeContents(code)
   const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range)
   copy.textContent='Ctrl+C'
  }
 },'scTiny')
 diag.append(sum,code,copy)
 connect.append(field,submit)
 stored.append(node('small','',tr('saved')),resume,forget)
 const actions=node('div','scActions')
 actions.append(node('span','',tr('private')),stop)
 root.classList.add('scPanel')
 root.replaceChildren(head,guide,connect,opt,error,status,actual,stats,mismatch,stored,vaultError,actions,diag)
 function updateMismatch(){
  const given=(snapshot.mine||'').trim()
  mismatch.hidden=!(embedded&&!snapshot.training&&liveName&&given&&liveName.toLowerCase()!==given.toLowerCase())
  msg.textContent=tr('ingameMismatch')
 }
 field.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();run('connect')}})
 field.addEventListener('input',()=>{error.hidden=true;invalid=false})
 async function run(op){
  if(busy)return
  let payload={}
  if(op==='connect'){
   const phrase=field.value.trim().replace(/^[\u200B\uFEFF]+|[\u200B\uFEFF]+$/g,'').trim()
   if(!/^[\x20-\x7e]{1,128}$/.test(phrase)){
    invalid=true;error.textContent=tr('format');error.hidden=false;field.focus();return
   }
   payload={phrase,remember:save.checked}
   field.blur()
  }
  busy=true;invalid=false;error.hidden=true
  submit.disabled=stop.disabled=resume.disabled=forget.disabled=true
  field.readOnly=true
  try{
   await send(op,payload)
   if(op==='connect'||op==='disconnect'||op==='resumeGame')field.value=''
   if(op==='forgetGame')save.checked=false
  }catch(e){
   error.textContent=e.message||tr('terminal');error.hidden=false
  }finally{
   busy=false;submit.disabled=stop.disabled=resume.disabled=forget.disabled=false;field.readOnly=false
   if(snapshot.local)draw(snapshot)
  }
 }
 function draw(data){
  const previousSaved=!!snapshot.local?.savedGame
  snapshot=data
  const l=data.local||{},reason=l.reason||'',active=!!l.live
  if(!!l.savedGame!==previousSaved)save.checked=!!l.savedGame
  saveLabel.textContent=tr(l.savedGame?'replace':'remember')
  liveName=active?l.name||'':''
  const state=active?'live':l.status==='stale'?'retry':l.status||'off'
  badge.textContent=tr(state);badge.className='scBadge '+(active?'scGood':['denied','missing','error'].includes(state)?'scBad':'')
  guide.hidden=active;connect.hidden=active||!l.available;opt.hidden=connect.hidden||!l.vault
  stored.hidden=!l.savedGame;resume.hidden=active||l.receiving
  vaultError.hidden=!l.saveError;stop.hidden=!l.receiving
  actual.hidden=!liveName;actual.textContent=liveName?'● '+liveName:''
  if(active)field.value=''
  let why=''
  if(active)why=reason?'lag':l.actor===false?'menu':''
  else if(state==='denied')why='auth'
  else if(state==='error')why='terminal'
  else if(state==='missing')why='install'
  else if(state==='waiting')why='waiting'
  else if(state==='retry')why=reason==='NO_SERVICE'?'absent':reason==='RESOURCE_EXHAUSTED'?'limited':
    ['NO_FRAMES','STREAM_ENDED'].includes(reason)||l.status==='stale'?'silent':'unavailable'
  const detail=why?tr(why):''
  if(status.textContent!==detail)status.textContent=detail
  status.hidden=!why;status.className='scStatus '+(['auth','terminal','install'].includes(why)?'scError':'')
  if(!invalid&&!busy&&active)error.hidden=true
  if(!error.textContent)error.hidden=true
  stats.hidden=!active
  if(active){
   const parts=[['hp',tr('hp')],['o2','O₂'],['hunger',tr('hunger')],['thirst',tr('thirst')]]
   const vals=parts.map(([k,label])=>{
    const v=l.values?.[k],line=node('span');line.append(node('small','',label),node('b','',Number.isFinite(v)?Math.round(v)+'%':'—'));return line
   })
   stats.replaceChildren(...vals)
  }
  updateMismatch()
  // Fixed allowlist. No names, invitation URLs, command payloads, access tokens or raw RPC messages.
  report=['WARLORD '+data.version,l.windows?'Windows':'Linux','127.0.0.1:2942',
    'gRPC '+(l.available?'OK':'MISSING'),String(l.status||'off').toUpperCase(),reason||'—',
    'attempts='+Number(l.attempts||0),'samples='+Number(l.samples||0),
    'age='+(l.age==null?'—':l.age+'s'),'actor='+(l.actor?'yes':'no'),
    'handle='+(snapshot.training?'training':!liveName?'unknown':mismatch.hidden?'ok':'mismatch')].join(' · ')
  code.textContent=report
  sum.textContent=tr('diag')+(reason?' · '+reason:'')
 }
 return {draw,run}
}
window.WarlordGame={mount}
})()

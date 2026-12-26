// Support the older Chromium engine used in the offline display check.
if (typeof Element!=='undefined' && !Element.prototype.replaceChildren) {
  Element.prototype.replaceChildren=function(...children) {this.textContent='';this.append(...children)}
}
'use strict';
// WARLORD local control panel. Only the local Python bridge talks to the network.
const $ = id => document.getElementById(id);
const lang = $('lang'), deck = $('deck'), modal = $('modal');
const languages = ['en','de','ru','fr','es','zh','ja','it','pt','nl'];
let languageChosen=false;
function setLanguage(value){
  lang.value=languages.includes(value)?value:'en';
  window.WLLanguages?.refresh();
}
// A new user always starts in English. A saved profile is independent of
// the random local port, browser locale and per-tab storage.
setLanguage('en');
const t = (...xs) => xs[languages.indexOf(lang.value)] ?? xs[0];
function el(tag, attrs, ...items) {
  const node = document.createElement(tag);
  for (const [k,v] of Object.entries(attrs || {})) {
    if (k === 'class') node.className = v;
    else if (k === 'click') node.addEventListener('click', v);
    else if (k === 'list') node.setAttribute(k,v);
    else node[k] = v;
  }
  for (const item of items.flat()) {
    if (item != null && item !== false) node.append(item);
  }
  return node;
}
const box = (c,...xs) => el('div',{class:c},...xs);
const txt = (s,c='') => el('span',{class:c},s);
const p = (s,c='') => el('p',{class:c},s);
const heading = s => el('h2',{},s);
const btn = (label,click,c='',disabled=false) => el('button',{class:c,click,type:'button',disabled},label);
const input = (id,placeholder='',value='',maxLength=64) => el('input',{id,placeholder,value,autocomplete:'off',spellcheck:false,maxLength});
const field = (label,control,help) => el('label',{},label,control,help && el('small',{},help));
const val = id => $(id).value.trim();
const sel = (id,items) => el('select',{id}, items.map(([k,label])=>el('option',{value:k},label)));
const tag = (s,c='') => txt(s,'badge '+c);
const check = (id,s,checked=false) => el('label',{class:'check'},el('input',{type:'checkbox',id,checked}),s);
const sec = (n,title) => box('row',txt(n,'number'),heading(title));
const joinText = ()=> t("Join fleet","Flotte beitreten","Вступить во флот","Rejoindre la flotte","Unirse a la flota","加入舰队","艦隊に参加","Unisciti alla flotta","Entrar na frota","Aansluiten bij vloot");
const createText = ()=> t("Create fleet","Flotte gründen","Создать флот","Créer une flotte","Crear flota","创建舰队","艦隊を作成","Crea flotta","Criar frota","Vloot aanmaken");
const trainingText = ()=>t("Training","Übung","Тренировка","Entraînement","Entrenamiento","训练","訓練","Addestramento","Treinamento","Training");
const leaveText = ()=> t("Leave","Verlassen","Выйти","Quitter","Salir","离开","退出","Esci","Sair","Verlaten");
const cancel = ()=>t("Cancel","Abbrechen","Отмена","Annuler","Cancelar","取消","キャンセル","Annulla","Cancelar","Annuleren");
const applyText = ()=>t("Save","Speichern","Сохранить","Enregistrer","Guardar","保存","保存","Salva","Salvar","Opslaan");
const inviteText = ()=>t("Invite","Einladen","Пригласить","Inviter","Invitar","邀请","招待","Invita","Convidar","Uitnodigen");
const teamText = ()=>t("Group","Gruppe","Группа","Groupe","Grupo","小队","グループ","Gruppo","Grupo","Groep");
const ready = ()=>t("Live","Live","В игре","En direct","En vivo","实时","接続中","In diretta","Ao vivo","Live");
const reportText = ()=>t("Report","Meldung","Доклад","Rapport","Informe","报告","報告","Rapporto","Relatório","Melding");
const orderText = ()=>t("Order","Befehl","Приказ","Ordre","Orden","命令","命令","Ordine","Ordem","Bevel");
const addressText = ()=>t("Reachable IP and port","Erreichbare IP und Port","Доступный IP и порт","Adresse IP et port accessibles","IP y puerto accesibles","可访问的 IP 地址和端口","接続可能な IP アドレスとポート","IP e porta raggiungibili","IP e porta acessíveis","Bereikbaar IP-adres en poort");
const netHint = ()=>t("For internet play, enter your public IP and allow the selected TCP port to this PC. A private IP only works on the same network.","Fürs Internet öffentliche IP eintragen und den gewählten TCP-Port für diesen PC freigeben. Eine private IP reicht nur im selben Netz.","Для подключения через интернет укажи публичный IP и открой выбранный TCP-порт для этого ПК. Частный IP работает только в одной сети.","Pour jouer sur Internet, saisissez votre IP publique et autorisez le port TCP choisi vers ce PC. Une IP privée fonctionne uniquement sur le même réseau.","Para jugar por Internet, introduce tu IP pública y permite el acceso al puerto TCP elegido en este equipo. Una IP privada solo funciona en la misma red.","通过互联网连接时，请输入公网 IP，并允许通过所选 TCP 端口访问此电脑。私有 IP 仅适用于同一局域网。","インターネット経由で遊ぶには、公開 IP を入力し、指定した TCP ポートでこの PC への接続を許可してください。プライベート IP は同じネットワーク内でのみ使えます。","Per giocare su Internet, inserisci il tuo IP pubblico e consenti le connessioni a questo PC sulla porta TCP scelta. Un IP privato funziona solo sulla stessa rete.","Para jogar pela internet, informe seu IP público e permita o acesso a este PC pela porta TCP escolhida. Um IP privado só funciona na mesma rede.","Vul voor spelen via internet je openbare IP-adres in en sta verbindingen met deze pc via de gekozen TCP-poort toe. Een privé-IP-adres werkt alleen binnen hetzelfde netwerk.");
function description(code) {
  const words={
    mode:["Select the same training mode as your host.","Wähle denselben Übungsmodus wie der Host.","Выбери тот же режим тренировки, что и хост.","Choisissez le même mode d’entraînement que l’hôte.","Elige el mismo modo de entrenamiento que el anfitrión.","请选择与房主相同的训练模式。","ホストと同じ訓練設定にしてください。","Scegli la stessa modalità di addestramento dell’host.","Escolha o mesmo modo de treinamento do anfitrião.","Kies dezelfde trainingsmodus als de host."],
    invalid:["Check all fields.","Eingaben prüfen.","Проверь введённые данные.","Vérifiez tous les champs.","Revisa todos los campos.","请检查所有输入项。","すべての入力項目を確認してください。","Controlla tutti i campi.","Confira todos os campos.","Controleer alle velden."],
    busy:["Name or contact in use, or a request is still in progress.","Name oder Kontakt belegt oder Anfrage läuft noch.","Имя или адрес заняты, либо запрос ещё обрабатывается.","Nom ou adresse déjà utilisé, ou demande en cours.","El nombre o la dirección están en uso o hay una solicitud en curso.","名称或地址已被占用，或请求仍在处理中。","名前またはアドレスが使用中か、リクエストを処理中です。","Nome o indirizzo già in uso oppure richiesta in corso.","Nome ou endereço em uso ou solicitação em andamento.","Naam of adres in gebruik of aanvraag nog in behandeling."],
    offline:["Connection lost.","Verbindung unterbrochen.","Связь потеряна.","Connexion perdue.","Conexión perdida.","连接已断开。","接続が切れました。","Connessione interrotta.","Conexão perdida.","Verbinding verbroken."],
    handle:["Your game handle changed. Check the updated name and try again.","Dein Spielname hat sich geändert. Prüfe den neuen Namen und klicke erneut.","Имя в игре изменилось. Проверь новое имя и повтори попытку.","Votre pseudo a changé. Vérifiez le nouveau nom et réessayez.","Tu nombre de juego ha cambiado. Comprueba el nuevo nombre e inténtalo de nuevo.","游戏昵称已更改。请核对新昵称后重试。","ゲーム内の名前が変わりました。新しい名前を確認して再試行してください。","Il nome nel gioco è cambiato. Controlla il nuovo nome e riprova.","Seu nome no jogo mudou. Confira o novo nome e tente de novo.","Je naam in het spel is veranderd. Controleer de nieuwe naam en probeer het opnieuw."],
    format:["Use only the current Game Telemetry Passphrase.","Nur die aktuelle Game Telemetry Passphrase eingeben.","Вставь только текущий пароль телеметрии.","Utilisez uniquement la phrase secrète de télémétrie actuelle.","Usa solo la clave de telemetría actual.","请仅输入当前游戏遥测口令。","現在のゲームテレメトリのパスフレーズだけを入力してください。","Usa solo la passphrase attuale della telemetria.","Use apenas a senha atual da telemetria do jogo.","Vul alleen de huidige toegangscode voor speltelemetrie in."],
    vault:["Check Windows Credential Manager.","Windows-Anmeldeinformationsverwaltung prüfen.","Проверь диспетчер учётных данных Windows.","Vérifiez le Gestionnaire d’identification Windows.","Revisa el Administrador de credenciales de Windows.","请检查 Windows 凭据管理器。","Windows 資格情報マネージャーを確認してください。","Controlla Gestione credenziali di Windows.","Confira o Gerenciador de Credenciais do Windows.","Controleer Windows Referentiebeheer."],
    telemetry:["Connect telemetry and match your handle, or use training.","Telemetrie verbinden und Spielnamen prüfen oder Übung wählen.","Подключи телеметрию и проверь имя или выбери тренировку.","Connectez la télémétrie et vérifiez votre pseudo, ou choisissez l’entraînement.","Conecta la telemetría y revisa tu nombre o elige entrenamiento.","请连接遥测并核对昵称，或使用训练模式。","テレメトリに接続して名前を確認するか、訓練を選択してください。","Collega la telemetria e verifica il nome oppure scegli l’addestramento.","Conecte a telemetria e confira o nome ou escolha o treinamento.","Verbind de telemetrie en controleer je naam of kies training."],
    address:["Enter a valid IP and port.","Gültige IP mit Port eintragen.","Введи корректный IP и порт.","Saisissez une IP et un port valides.","Introduce una IP y un puerto válidos.","请输入有效的 IP 地址和端口。","有効な IP アドレスとポートを入力してください。","Inserisci IP e porta validi.","Insira um IP e uma porta válidos.","Vul een geldig IP-adres en poortnummer in."],
    port:["Port unavailable. Try a different one.","Port belegt. Anderen wählen.","Порт занят. Выбери другой.","Port indisponible. Essayez-en un autre.","Puerto no disponible. Elige otro.","端口不可用。请选择其他端口。","ポートを使用できません。別のポートを選んでください。","Porta non disponibile. Provane un’altra.","Porta indisponível. Tente outra.","Poort niet beschikbaar. Kies een andere."],
    invite:["Check the full invitation and training mode.","Vollständige Einladung und Übungsmodus prüfen.","Проверь приглашение и режим тренировки.","Vérifiez l’invitation complète et le mode d’entraînement.","Comprueba la invitación completa y el modo de entrenamiento.","请检查邀请是否完整，以及训练模式是否一致。","招待文の内容と訓練モードを確認してください。","Controlla l’invito completo e la modalità di addestramento.","Confira o convite completo e o modo de treinamento.","Controleer de volledige uitnodiging en de trainingsmodus."],
    permission:["You do not have permission.","Dir fehlen die Rechte.","Недостаточно прав.","Vous n’avez pas les droits requis.","No tienes permiso.","你没有权限。","権限がありません。","Non hai i permessi necessari.","Você não tem permissão.","Je hebt geen toestemming."],
    full:["No slots left.","Keine Plätze frei.","Мест нет.","Aucune place disponible.","No quedan plazas.","没有空位。","空きがありません。","Nessun posto disponibile.","Sem vagas.","Geen plaatsen vrij."],
    expired:["Request a fresh invitation.","Neue Einladung anfordern.","Запроси новое приглашение.","Demandez une nouvelle invitation.","Pide una invitación nueva.","请索取新邀请。","新しい招待を依頼してください。","Richiedi un nuovo invito.","Solicite outro convite.","Vraag om een nieuwe uitnodiging."],
    frozen:["Command approval suspended.","Befehlsfreigabe pausiert.","Выдача приказов приостановлена.","Validation des ordres en pause.","Aprobación de órdenes en pausa.","命令审批已暂停。","命令の承認は一時停止中です。","Approvazione degli ordini sospesa.","Aprovação de ordens suspensa.","Goedkeuring van bevelen gepauzeerd."],
    missing:["Telemetry components missing.","Telemetriemodule fehlen.","Модули телеметрии не установлены.","Modules de télémétrie manquants.","Faltan módulos de telemetría.","缺少遥测模块。","テレメトリモジュールがありません。","Moduli di telemetria mancanti.","Faltam módulos de telemetria.","Telemetriemodules ontbreken."],
    denied:["Access denied.","Zugang verweigert.","Доступ запрещён.","Accès refusé.","Acceso denegado.","访问被拒绝。","アクセスが拒否されました。","Accesso negato.","Acesso negado.","Toegang geweigerd."],
    waiting:["Waiting for game data…","Warte auf Spieldaten…","Ожидание данных…","En attente de données du jeu…","Esperando datos del juego…","正在等待游戏数据…","ゲームデータを待機中…","In attesa dei dati di gioco…","Aguardando dados do jogo…","Wachten op spelgegevens…"],
    stale:["No recent game data.","Keine aktuellen Spieldaten.","Нет свежих данных игры.","Pas de données récentes du jeu.","No hay datos recientes del juego.","没有最新的游戏数据。","最新のゲームデータがありません。","Nessun dato di gioco recente.","Sem dados recentes do jogo.","Geen recente spelgegevens."],
    error:["Action failed. Check your settings.","Fehler. Einstellungen prüfen.","Ошибка. Проверь настройки.","Échec de l’action. Vérifiez les paramètres.","La acción ha fallado. Revisa los ajustes.","操作失败。请检查设置。","操作に失敗しました。設定を確認してください。","Operazione non riuscita. Controlla le impostazioni.","Falha na ação. Confira as configurações.","Actie mislukt. Controleer je instellingen."],
    pending:["Waiting for FleetCom approval","Warte auf Freigabe durch FleetCom","Ожидание одобрения FleetCom","En attente de l’accord de FleetCom","Esperando la aprobación de FleetCom","等待 FleetCom 批准","FleetCom の承認待ち","In attesa dell’approvazione di FleetCom","Aguardando aprovação do FleetCom","Wachten op goedkeuring van FleetCom"],
    connecting:["Connecting to fleet…","Verbinde mit der Flotte…","Подключение к флоту…","Connexion à la flotte…","Conectando a la flota…","正在连接舰队…","艦隊に接続中…","Connessione alla flotta…","Conectando à frota…","Verbinding maken met de vloot…"],
    rejected:["Request declined.","Anfrage abgelehnt.","Заявка отклонена.","Demande refusée.","Solicitud rechazada.","申请已被拒绝。","申請が拒否されました。","Richiesta rifiutata.","Solicitação recusada.","Verzoek afgewezen."],
    lost:["Session ended.","Sitzung beendet.","Сеанс завершён.","Session terminée.","Sesión finalizada.","会话已结束。","セッションが終了しました。","Sessione terminata.","Sessão encerrada.","Sessie beëindigd."],
    unreachable:["Contact unreachable. Check IP, TCP port and firewall with the host.","Kontakt nicht erreichbar. IP, TCP-Port und Firewall mit dem Host prüfen.","Узел недоступен. Проверь с хостом IP, TCP-порт и брандмауэр.","Contact inaccessible. Vérifiez l’IP, le port TCP et le pare-feu avec l’hôte.","Contacto inaccesible. Revisa la IP, el puerto TCP y el cortafuegos con el anfitrión.","无法连接联系人。请与房主核对 IP、TCP 端口和防火墙设置。","接続先に到達できません。ホストと IP、TCP ポート、ファイアウォールを確認してください。","Contatto non raggiungibile. Verifica IP, porta TCP e firewall con l’host.","Contato inacessível. Confira o IP, a porta TCP e o firewall com o anfitrião.","Contact niet bereikbaar. Controleer samen met de host het IP-adres, de TCP-poort en de firewall."],
    local:["Local app disconnected. Check the launcher.","Lokale App getrennt. Startfenster prüfen.","Нет связи с приложением. Проверь окно запуска.","Application locale déconnectée. Vérifiez la fenêtre de lancement.","Aplicación local desconectada. Revisa la ventana de inicio.","本地应用已断开。请检查启动窗口。","ローカルアプリが切断されました。起動ウィンドウを確認してください。","App locale disconnessa. Controlla la finestra di avvio.","Aplicativo local desconectado. Confira a janela de inicialização.","Lokale app niet verbonden. Controleer het startvenster."]
  };
  return t(...(Object.prototype.hasOwnProperty.call(words,code)?words[code]:words.error));
}
let S={}, busy=false, frame='', stamp='', page='join', hud=false, lost=false, noticeTimer;
function notify(s,bad=false) {
  const n=$('notice');
  if (modal.open && bad) { $('problem').textContent=s; return }
  n.className=bad?'bad':'';
  n.textContent=s;
  n.hidden=false;
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>n.hidden=true,bad?7000:3200);
}
function close(){ modal.close(); modal.replaceChildren() }
function dialog(title,...nodes){
  close();
  const x = btn('×', close,'soft close');
  x.title=cancel();
  modal.append(box('stack',box('spread',heading(title),x),...nodes,el('div',{class:'bad',id:'problem',role:'alert'})));
  modal.showModal();
}
async function request(op,params={},done){
  if (busy) return;
  busy=true;
  const controller = new AbortController();
  const timeout=setTimeout(()=>controller.abort(),9000);
  try {
    const response=await fetch('api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,...params}),cache:'no-store',signal:controller.signal});
    const result=await response.json();
    lost=false;
    if(result.state)S=result.state;
    if(op==='workspace'&&!languageChosen){
      const saved=result.settings?.lang;
      setLanguage(languages.includes(saved)?saved:(S.room?S.lang:'en'));
    }
    if(!result.ok) notify(description(result.error),true);
    else if(done) done();
    return result;
  } catch(e) {
    lost=true;
    if(op!=='state')notify(description('local'),true);
  } finally {clearTimeout(timeout);busy=false;paint()}
}
let acting=false, waitingLang=true;
async function act(op,params={},done=close){
  if(acting)return;
  acting=true;
  document.body.classList.add('sending');
  try {
    while(busy) await new Promise(resolve=>setTimeout(resolve,35));
    return await request(op,params,done);
  } finally {acting=false;document.body.classList.remove('sending')}
}
function suggest() {
  return S.ips?.[0]||'';
}
function addressField(){
  const address=input('address','IP:47839',suggest(),90);
  address.setAttribute('list','ips');
  const ips=el('datalist',{id:'ips'},(S.ips||[]).map(ip=>el('option',{value:ip})));
  return box('',field(addressText(),address,netHint()),ips);
}
let gamePanel
function telemetry(handle){
  const host=el('div',{})
  gamePanel=window.WarlordGame.mount(host,lang.value,async(op,data)=>{
    if(acting)throw Error(description('busy'))
    const res=await act(op,data,()=>{})
    if(!res?.ok)throw Error(description(res?.error||'local'))
  },handle)
  return host
}
// A live fleet uses the exact Star Citizen handle. Keep the editable draft
// separate so switching modes or languages never loses a training alias.
let trainingDraft=''
function syncHandle(){
  const name=$('name'),training=$('training').checked
  const reported=S.local.live?(S.local.name||'').trim():''
  const fixed=!!reported&&!training
  if(fixed){
    if(!name.readOnly)trainingDraft=name.value
    if(name.value!==reported)name.value=reported
  }else if(name.readOnly){
    name.value=trainingDraft||name.value
  }
  name.readOnly=fixed
  $('handleSource').hidden=!fixed
  if($('operationHint'))$('operationHint').textContent=fixed?
    t("Your name in the fleet","Dein Name in der Flotte","Твоё имя во флоте","Votre nom dans la flotte","Tu nombre en la flota","你在舰队中的昵称","艦隊での表示名","Il tuo nome nella flotta","Seu nome na frota","Je naam in de vloot")+' · '+reported:''
  if($('operationHint'))$('operationHint').hidden=!fixed
}
function updateSensors(){
  if(S.local&&!S.room&&frame==='home'&&gamePanel){
    if(S.local.live&&$('operationIssue')?.textContent===description('telemetry'))clearIssue()
    syncHandle()
    gamePanel.draw({...S,training:$('training').checked})
  }
}
function clearIssue(){
  const a=$('operationIssue')
  if(a){a.hidden=true;a.textContent=''}
}
function operationIssue(message,control){
  const a=$('operationIssue')
  if(!a)return
  a.textContent=message;a.hidden=false
  if(control&&$(control)&&!$(control).readOnly)$(control).focus()
}
function setup(){
  deck.className='home';
  const hero=$('hero').content.cloneNode(true);
  hero.querySelector('.banner').append(txt('P2P   /   '+t("Field test","Praxistest","Полевой тест","Test sur le terrain","Prueba de campo","实战测试","実地テスト","Prova sul campo","Teste de campo","Praktijktest"),'eyebrow'),
    el('h1',{},t("Fleet operations","Flotteneinsatz","Управление флотом","Opérations de flotte","Operaciones de flota","舰队行动","艦隊作戦","Operazioni della flotta","Operações de frota","Vlootoperaties")),
    p(t("Private fleet · Up to 50 players · Windows & Linux","Private Flotte · Bis zu 50 Spieler · Windows & Linux","Закрытый флот · До 50 игроков · Windows и Linux","Flotte privée · 50 joueurs maximum · Windows et Linux","Flota privada · Hasta 50 jugadores · Windows y Linux","私人舰队 · 最多 50 名玩家 · Windows 和 Linux","プライベート艦隊 · 最大 50 人 · Windows・Linux","Flotta privata · Fino a 50 giocatori · Windows e Linux","Frota privada · Até 50 jogadores · Windows e Linux","Besloten vloot · Tot 50 spelers · Windows en Linux")));
  const name=input('name',t("In-game handle","Name im Spiel","Имя в игре","Pseudo en jeu","Nombre en el juego","游戏昵称","ゲーム内の名前","Nome nel gioco","Nome no jogo","Naam in het spel"),'',32);
  const source=el('span',{id:'handleSource',hidden:true},t("Filled in automatically from Star Citizen","Automatisch aus Star Citizen übernommen","Имя автоматически получено из Star Citizen","Importé automatiquement depuis Star Citizen","Obtenido automáticamente de Star Citizen","已自动从 Star Citizen 获取","Star Citizen から自動取得","Importato automaticamente da Star Citizen","Preenchido automaticamente pelo Star Citizen","Automatisch overgenomen uit Star Citizen"))
  name.setAttribute('aria-describedby','handleSource')
  deck.replaceChildren(hero,box('grid',
    box('stack panel',sec('01',t("Your profile","Dein Profil","Твой профиль","Votre profil","Tu perfil","你的个人资料","プロフィール","Il tuo profilo","Seu perfil","Je profiel")),field(t("Star Citizen handle","Name im Spiel","Имя в Star Citizen","Pseudo Star Citizen","Nombre en Star Citizen","Star Citizen 游戏昵称","Star Citizen のプレイヤー名","Nome in Star Citizen","Nome no Star Citizen","Naam in Star Citizen"),name,source),
      box('cut',telemetry(name)),check('training',t("Training without game telemetry","Übung ohne Spieltelemetrie","Тренировка без телеметрии игры","Entraînement sans télémétrie du jeu","Entrenamiento sin telemetría del juego","无游戏遥测的训练模式","ゲームのテレメトリなしで訓練","Addestramento senza telemetria di gioco","Treinamento sem telemetria do jogo","Trainen zonder speltelemetrie"))),
    el('div',{class:'stack panel',id:'start'})),
    p(t("Private invitations only. All members can read fleet messages. Unofficial Star Citizen companion.","Nur private Einladungen. Alle Mitglieder sehen Flottennachrichten. Inoffizielles Tool für Star Citizen.","Приглашения только лично. Все участники видят сообщения флота. Неофициальное приложение для Star Citizen.","Sur invitation privée uniquement. Tous les membres peuvent lire les messages de la flotte. Application non officielle pour Star Citizen.","Solo con invitación privada. Todos los miembros pueden leer los mensajes de la flota. Aplicación no oficial para Star Citizen.","仅接受私人邀请。所有成员都能阅读舰队消息。本工具为 Star Citizen 非官方辅助应用。","個別招待制。艦隊のメッセージはメンバー全員が読めます。Star Citizen の非公式アプリです。","Solo su invito privato. Tutti i membri possono leggere i messaggi della flotta. App non ufficiale per Star Citizen.","Somente por convite privado. Todos os membros podem ler as mensagens da frota. Aplicativo não oficial para Star Citizen.","Alleen op persoonlijke uitnodiging. Alle leden kunnen de vlootberichten lezen. Onofficiële app voor Star Citizen."),'footer'));
  $('training').addEventListener('change',()=>{clearIssue();updateSensors()})
  name.addEventListener('input',()=>{if(!name.readOnly)trainingDraft=name.value;clearIssue()})
  startPane();
}
function startPane(){
  const joining=page==='join';
  const switchTab=next=>{page=next;startPane()};
  const data=joining?el('textarea',{id:'invite',rows:4,placeholder:t("Paste the complete invitation here","Gesamte Einladung hier einfügen","Вставь сюда приглашение целиком","Collez ici l’invitation complète","Pega aquí la invitación completa","在此粘贴完整邀请","招待文をすべて貼り付け","Incolla qui l’invito completo","Cole o convite completo aqui","Plak hier de volledige uitnodiging"),spellcheck:false}):null;
  const submit=async()=>{
    if(acting)return
    clearIssue()
    syncHandle()
    const base={name:val('name'),training:$('training').checked,lang:lang.value};
    if(!base.training&&!S.local.live)return operationIssue(description('telemetry'),'passphrase')
    if(!base.name)return operationIssue(t("Enter your name.","Bitte deinen Namen eintragen.","Введи своё имя.","Saisissez votre nom.","Escribe tu nombre.","请输入昵称。","名前を入力してください。","Inserisci il tuo nome.","Digite seu nome.","Vul je naam in."),'name')
    if(base.name.length>32)return operationIssue(t("The handle exceeds 32 characters.","Der Spielname ist länger als 32 Zeichen.","Имя длиннее 32 символов.","Le pseudo dépasse 32 caractères.","El nombre supera los 32 caracteres.","昵称不能超过 32 个字符。","名前が 32 文字を超えています。","Il nome supera i 32 caratteri.","O nome excede 32 caracteres.","De naam is langer dan 32 tekens."))
    if(joining&&!val('invite'))return operationIssue(t("Paste your invitation.","Bitte deine Einladung einfügen.","Вставь приглашение.","Collez votre invitation.","Pega tu invitación.","请粘贴邀请。","招待文を貼り付けてください。","Incolla l’invito.","Cole seu convite.","Plak je uitnodiging."),'invite')
    if(!joining&&!val('title'))return operationIssue(t("Enter an operation name.","Bitte einen Einsatznamen eintragen.","Введи название операции.","Saisissez un nom d’opération.","Escribe un nombre para la operación.","请输入行动名称。","作戦名を入力してください。","Inserisci un nome per l’operazione.","Informe o nome da operação.","Vul een naam voor de operatie in."),'title')
    if(!joining&&!val('address'))return operationIssue(description('address'),'address')
    const result=joining?await act('join',{...base,invite:val('invite')}):
      await act('create',{...base,address:val('address'),title:val('title')})
    if(!result?.ok)operationIssue(description(result?.error||'local'),['address','port'].includes(result?.error)?'address':null)
  };
  $('start').replaceChildren(sec('02',t("Your operation","Dein Einsatz","Твоя операция","Votre opération","Tu operación","你的行动","作戦","La tua operazione","Sua operação","Je operatie")),
    box('tabs',btn(joinText(),()=>switchTab('join'),joining?'active':''),btn(createText(),()=>switchTab('create'),joining?'':'active')),
    ...(joining?[field(t("Invitation from FleetCom","Einladung von FleetCom","Приглашение от FleetCom","Invitation de FleetCom","Invitación de FleetCom","FleetCom 的邀请","FleetCom からの招待","Invito da FleetCom","Convite do FleetCom","Uitnodiging van FleetCom"),data),
      p(t("Use an invitation from someone you trust. Your contact sees your IP. Wait for FleetCom to approve you.","Nur vertrauenswürdige Einladungen nutzen. Der Kontakt sieht deine IP. Warte auf die Freigabe durch FleetCom.","Принимай приглашения только от знакомых. Узел увидит твой IP. Дождись одобрения FleetCom.","Acceptez uniquement une invitation de confiance. Votre contact voit votre IP. Attendez l’accord de FleetCom.","Usa solo invitaciones de confianza. Tu contacto verá tu IP. Espera la aprobación de FleetCom.","仅使用可信玩家发来的邀请。联系人可以看到你的 IP 地址。请等待 FleetCom 批准。","信頼できる人の招待だけを使ってください。接続先にはあなたの IP アドレスが表示されます。FleetCom の承認をお待ちください。","Usa solo inviti di persone fidate. Il tuo contatto vede il tuo IP. Attendi l’approvazione di FleetCom.","Use convites de pessoas de confiança. Seu contato verá seu IP. Aguarde a aprovação do FleetCom.","Gebruik alleen uitnodigingen van mensen die je vertrouwt. Je contactpersoon ziet je IP-adres. Wacht op goedkeuring van FleetCom."),'tip')]:
      [field(t("Operation name","Einsatzname","Название операции","Nom de l’opération","Nombre de la operación","行动名称","作戦名","Nome dell’operazione","Nome da operação","Naam van de operatie"),input('title',t("Operation Orion","Operation Orion","Операция «Орион»","Opération Orion","Operación Orión","猎户座行动","オリオン作戦","Operazione Orione","Operação Órion","Operatie Orion"),'',60)),addressField(),
        p(t("Invite trusted people first. The first five players, including you, secure the operation.","Lade zuerst vertrauenswürdige Personen ein. Die ersten fünf Spieler einschließlich dir sichern den Einsatz.","Сначала пригласи проверенных участников. Первые пять игроков, включая тебя, обеспечивают работу флота.","Invitez d’abord des personnes de confiance. Les cinq premiers joueurs, vous compris, assurent la sécurité de l’opération.","Invita primero a personas de confianza. Los cinco primeros jugadores, incluido tú, protegen la operación.","请先邀请信任的玩家。包括你在内的前五名玩家共同保障行动安全。","まず信頼できる人を招待しましょう。あなたを含む最初の 5 人で作戦の安全を確保します。","Invita prima persone fidate. I primi cinque giocatori, te compreso, proteggono l’operazione.","Convide pessoas de confiança primeiro. Os cinco primeiros jogadores, incluindo você, garantem a segurança da operação.","Nodig eerst mensen uit die je vertrouwt. De eerste vijf spelers, inclusief jijzelf, beveiligen de operatie."),'tip')]),
    el('small',{id:'operationHint',hidden:true}),
    el('div',{id:'operationIssue',class:'bad',role:'alert',hidden:true}),
    btn(joining?joinText()+'  →':createText()+'  →',submit,'accent'));
  $('start').oninput=clearIssue
  syncHandle()
}
const me=()=>S.room.members.find(m=>m.id===S.me);
const offText=()=>t("Offline","Offline","Не в сети","Hors ligne","Sin conexión","离线","オフライン","Offline","Offline","Offline");
function fingerprint(id){return (id||'').slice(0,12).toUpperCase().match(/.{1,4}/g)?.join(' ')||'—'}
function pending(){
  deck.className='home';
  deck.replaceChildren(box('panel stack',txt('WARLORD   /   P2P','eyebrow'),heading(description(S.status)),
    S.status==='pending'&&p(t("Read this device ID to FleetCom","Lies FleetCom diese Geräte-ID vor","Назови FleetCom код устройства","Communiquez cet identifiant d’appareil à FleetCom","Lee este identificador de dispositivo a FleetCom","请向 FleetCom 读出此设备 ID","この端末 ID を FleetCom に伝えてください","Leggi questo ID dispositivo a FleetCom","Leia este ID do dispositivo para o FleetCom","Lees deze apparaat-ID voor aan FleetCom")+' · '+fingerprint(S.me),'mono'),
    btn(['connecting','pending'].includes(S.status)?cancel():t("Back to start","Zurück zum Start","В начало","Retour à l’accueil","Volver al inicio","返回首页","スタート画面に戻る","Torna all’inizio","Voltar ao início","Terug naar start"),()=>act('leave'))));
}
function paint(){
  window.WLLanguages?.refresh();
  const r=S.room;
  if(r&&me()){location.replace('fleet.html');return}
  document.documentElement.lang=({pt:'pt-BR',zh:'zh-Hans'})[lang.value]||lang.value;
  $('network').replaceChildren(lost?txt(description('local'),'bad dot'):r?
    txt(r.connected?'P2P · '+r.links+' / '+r.contacts:offText(),r.connected?'dot ok':'dot warn'):
    txt(t("Local","Lokal","Локально","Local","Local","本地","ローカル","Locale","Local","Lokaal"),'dot ok'));
  if(!S.local)return;
  const mode=r&&me()?'r'+r.id:S.status?'status-'+S.status:'home';
  if(frame!==mode){
    frame=mode;stamp='';close();
    $('tools').replaceChildren();
    if(mode==='home'){hud=false;setup()}
    else if(mode.startsWith('status-'))pending();
  }
  updateSensors();
}
function updateLanguage(){
  if(acting||busy)return;
  waitingLang=false;
  request('update',{lang:lang.value});
}
// Do not lose a change when a periodic state request is in flight.
let nextLanguage='', savingLanguage=false;
async function saveLanguage(value){
  nextLanguage=value;
  if(savingLanguage)return;
  savingLanguage=true;
  try{
    while(nextLanguage){
      while(busy||acting)await new Promise(resolve=>setTimeout(resolve,35));
      const selected=nextLanguage;
      nextLanguage='';
      await request('saveSetting',{key:'lang',value:selected});
    }
  }finally{savingLanguage=false}
}
lang.onchange=()=>{
  languageChosen=true;
  window.WLLanguages?.refresh();
  const manual=$('name')?.readOnly?trainingDraft:$('name')?.value||'';
  const drafts=['training','address','title','invite'].filter(id=>$(id)).map(id=>[id,id==='training'?$(id).checked:$(id).value]);
  try{localStorage.setItem('wl.lang',lang.value)}catch{}
  $('notice').hidden=true;
  frame='';stamp='';paint();
  for(const [id,value] of drafts)if($(id))$(id)[id==='training'?'checked':'value']=value;
  if($('name')){
    trainingDraft=manual
    $('name').readOnly=false
    $('name').value=manual
    updateSensors()
  }
  waitingLang=true;
  saveLanguage(lang.value);
};
modal.addEventListener('cancel',e=>{ e.preventDefault();close() });

setInterval(()=>{if(!acting&&!busy){if(waitingLang)updateLanguage();else request('state')}},600);
request('workspace');

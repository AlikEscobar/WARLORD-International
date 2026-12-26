// WARLORD • The 0.19.3 team and member desks, wired to the current P2P operation.
(() => {
'use strict'
const api = () => window.WL
const state = () => api().state
const room = () => state().room
const me = () => state().me
const languages = window.WLLanguages.internal
const formats = languages.map(code => ({zh:'zh-CN', ja:'ja-JP', pt:'pt-BR', nl:'nl-NL', it:'it-IT', en:'en-US'})[code] || code)
let lang = 2
function language() {
  lang = languages.indexOf((api().lang || 'en').split('-')[0])
  if (lang < 0) lang = 2
}
const strings15 = {
  fleet: ["Flottenleitung","Командование флотом","Fleet command","Commandement de flotte","Mando de flota","舰队指挥","艦隊指揮","Comando flotta","Comando da frota","Vlootleiding"],
  team: ["Gruppenleitung","Командование группой","Team command","Commandement du groupe","Mando de grupo","小队指挥","班指揮","Comando squadra","Comando da equipe","Teamleiding"],
  member: ["Mitglied","Участник","Member","Membre","Miembro","成员","メンバー","Membro","Membro","Lid"],
  view: ["Nur Ansicht","Только просмотр","View only","Lecture seule","Solo lectura","仅查看","閲覧のみ","Sola lettura","Somente leitura","Alleen bekijken"],
  demo: ["Planvorschau","Предпросмотр","Plan preview","Aperçu","Vista previa","计划预览","計画プレビュー","Anteprima piano","Prévia do plano","Planvoorbeeld"],
  choose: ["Gruppe wählen","Выбор группы","Select team","Choisir le groupe","Elegir grupo","选择小队","班を選択","Scegli squadra","Escolher equipe","Team kiezen"],
  orders: ["Schnellbefehle","Быстрые приказы","Quick orders","Ordres rapides","Órdenes rápidas","快捷命令","クイック命令","Ordini rapidi","Ordens rápidas","Snelle bevelen"],
  broadcast: ["An alle Mitglieder","Всем участникам","All members","Tous les membres","Todos los miembros","全体成员","全員","Tutti i membri","Todos os membros","Alle leden"],
  stance: ["Verhalten","Тактика","Stance","Attitude","Conducta","战术","戦術","Tattica","Postura","Tactiek"],
  time: ["Zeit in der Rolle","Время в роли","Time in role","Temps dans le rôle","Tiempo en el rol","任职时长","役割の担当時間","Tempo nel ruolo","Tempo na função","Tijd in rol"],
  history: ["Einsatzchronik","История операций","Operation history","Historique","Historial","行动记录","作戦履歴","Cronologia operazioni","Histórico de operações","Operatiegeschiedenis"],
  roles: ["Dienstzeit nach Rolle","Время по ролям","Service by role","Durée par rôle","Tiempo por rol","各岗位时长","役割別の勤務時間","Servizio per ruolo","Tempo por função","Diensttijd per rol"],
  contacts: ["Meldungen","Донесения","Reports","Signalements","Avisos","报告","報告","Rapporti","Informes","Meldingen"],
  send: ["Meldung senden","Отправить донесение","Send report","Envoyer","Enviar aviso","发送报告","報告を送信","Invia rapporto","Enviar informe","Melding verzenden"],
  detail: ["Zusatz, z. B. Richtung","Детали, например направление","Details, e.g. direction","Détails, direction","Detalles, dirección","详情，例如方位","詳細（方角など）","Dettagli, ad es. direzione","Detalhes, como direção","Details, bijv. richting"],
  profile: ["Personalakte","Личное дело","Service record","Dossier","Expediente","服役档案","勤務記録","Stato di servizio","Ficha de serviço","Staat van dienst"],
  upload: ["Profilbild ändern","Изменить фото","Change portrait","Modifier la photo","Cambiar foto","更换头像","写真を変更","Cambia foto","Alterar foto","Profielfoto wijzigen"],
  photo: ["Bild auswählen","Выбрать фото","Select photo","Choisir une photo","Elegir foto","选择照片","写真を選択","Seleziona foto","Escolher foto","Foto kiezen"],
  man: ["Männlich","Мужской","Male","Homme","Hombre","男","男性","Uomo","Masculino","Man"],
  woman: ["Weiblich","Женский","Female","Femme","Mujer","女","女性","Donna","Feminino","Vrouw"],
  tele: ["Spieltelemetrie","Телеметрия игры","Game telemetry","Télémétrie du jeu","Telemetría","游戏遥测","ゲームテレメトリ","Telemetria di gioco","Telemetria do jogo","Speltelemetrie"],
  none: ["Keine aktuellen Messwerte","Нет свежих данных","No current readings","Aucune mesure récente","Sin datos recientes","暂无最新读数","最新の測定値なし","Nessun dato recente","Sem leituras recentes","Geen recente metingen"],
  empty: ["Noch keine Einträge","Нет записей","No entries yet","Aucune entrée","Sin entradas","暂无记录","記録なし","Nessuna voce","Nenhum registro","Nog geen vermeldingen"],
  intro: ["Im Reiter Flottenleitung Gruppen und Mitglieder zuweisen und den Einsatz starten.","Назначьте участников и начните операцию во вкладке флота.","Assign members and start an operation under Fleet command.","Affectez les membres et lancez une opération depuis la flotte.","Asigna miembros e inicia una operación desde la flota.","请在“舰队指挥”中分配成员并开始行动。","「艦隊指揮」でメンバーを配置し、作戦を開始してください。","Assegna i membri e avvia l’operazione da Comando flotta.","Distribua os membros e inicie a operação em Comando da frota.","Deel leden in en start de operatie onder Vlootleiding."],
  leader: ["Leitung","Командир","Leader","Responsable","Líder","指挥官","指揮官","Comandante","Líder","Leider"],
  active: ["Im Einsatz","В операции","Deployed","En mission","En misión","行动中","作戦中","In missione","Em operação","Ingezet"],
  duration: ["Gesamtdienstzeit","Общее время","Total service","Service total","Servicio total","总服役时长","総勤務時間","Servizio totale","Tempo total de serviço","Totale diensttijd"],
  operations: ["Einsätze","Операции","Operations","Opérations","Operaciones","行动","作戦","Operazioni","Operações","Operaties"],
  awards: ["Auszeichnungen","Награды","Medals","Décorations","Medallas","勋章","勲章","Medaglie","Medalhas","Medailles"],
  now: ["Aktuell","Сейчас","Current","Actuel","Actual","当前","現在","Attuale","Atual","Huidig"],
  before: ["Vor Einsatzbeginn","До начала операции","Before start","Avant le début","Antes del inicio","行动开始前","作戦開始前","Prima dell’inizio","Antes do início","Voor de start"],
  raw: ["Rohwerte laut Spiel","Исходные значения игры","Raw game values","Valeurs brutes","Valores del juego","游戏原始数据","ゲームの生データ","Dati grezzi di gioco","Dados brutos do jogo","Ruwe spelgegevens"],
  ask: ["Auswahl bestätigen","Подтвердить выбор","Confirm selection","Confirmer","Confirmar","确认选择","選択を確定","Conferma selezione","Confirmar seleção","Keuze bevestigen"],
  back: ["Zur Aufstellung","К составу","Back to roster","Retour à la flotte","Volver a la flota","返回编队","編成に戻る","Torna alla formazione","Voltar à formação","Terug naar indeling"],
  actions: ["Persönliche Meldung","Моё донесение","My report","Mon rapport","Mi informe","我的报告","自分の報告","Il mio rapporto","Meu informe","Mijn melding"],
  read: ["Als FleetCom siehst du die Gruppe. Befehle erteilt ihre Leitung.","FleetCom наблюдает. Приказы отдаёт командир группы.","FleetCom can inspect. Only the leader issues team orders.","Seul le chef de groupe donne les ordres.","Solo el jefe del grupo da órdenes.","舰队指挥官可以查看小队，只有小队长可以下达队内命令。","FleetCom は閲覧のみです。班への命令は班長が出します。","FleetCom può consultare la squadra. Solo il caposquadra dà ordini al gruppo.","FleetCom pode consultar a equipe. Só o líder da equipe pode dar ordens ao grupo.","FleetCom kan meekijken. Alleen de teamleider geeft teambevelen."],
  class: ["Auftrag","Приказ","Order","Ordre","Orden","命令","命令","Ordine","Ordem","Bevel"],
  hp: ["Gesundheit","Здоровье","Health","Santé","Salud","健康","体力","Salute","Saúde","Gezondheid"],
  hunger: ["Hunger","Голод","Hunger","Faim","Hambre","饥饿","空腹","Fame","Fome","Honger"],
  thirst: ["Durst","Жажда","Thirst","Soif","Sed","口渴","渇き","Sete","Sede","Dorst"],
  pulse: ["Puls","Пульс","Pulse","Pouls","Pulso","脉搏","脈拍","Battito","Pulso","Hartslag"],
  temp: ["Körpertemperatur","Температура тела","Body temperature","Température corporelle","Temperatura corporal","体温","体温","Temperatura corporea","Temperatura corporal","Lichaamstemperatuur"],
  ship: ["Schiff","Корабль","Ship","Vaisseau","Nave","舰船","艦船","Nave","Nave","Schip"],
  place: ["Standort","Локация","Location","Lieu","Ubicación","位置","現在地","Posizione","Localização","Locatie"],
  seat: ["Platz","Место","Seat","Poste","Puesto","座位","座席","Posto","Assento","Zitplaats"],
  speed: ["Tempo","Скорость","Speed","Vitesse","Velocidad","速度","速度","Velocità","Velocidade","Snelheid"],
  heading: ["Kurs","Курс","Heading","Cap","Rumbo","航向","進路","Rotta","Rumo","Koers"],
  alt: ["Höhe","Высота","Altitude","Altitude","Altitud","高度","高度","Altitudine","Altitude","Hoogte"],
  shield: ["Schilde","Щиты","Shields","Boucliers","Escudos","护盾","シールド","Scudi","Escudos","Schilden"],
  hull: ["Hülle","Корпус","Hull","Coque","Casco","船体","船体","Scafo","Casco","Romp"],
  pressure: ["Druck","Давление","Pressure","Pression","Presión","气压","気圧","Pressione","Pressão","Druk"],
  external: ["Außentemperatur","Температура среды","Ambient temperature","Température extérieure","Temperatura exterior","环境温度","外気温","Temperatura ambiente","Temperatura ambiente","Omgevingstemperatuur"],
  gravity: ["Gravitation","Гравитация","Gravity","Gravité","Gravedad","重力","重力","Gravità","Gravidade","Zwaartekracht"],
  rads: ["Strahlung","Радиация","Radiation","Radiation","Radiación","辐射","放射線","Radiazioni","Radiação","Straling"],
  area: ["Einsatzort (optional)","Район операции (необязательно)","Area (optional)","Lieu (facultatif)","Lugar (opcional)","行动区域（可选）","作戦区域（任意）","Zona (facoltativa)","Área (opcional)","Gebied (optioneel)"],
  latest: ["Letzte Meldung","Последнее донесение","Latest report","Dernier rapport","Último informe","最新报告","最新報告","Ultimo rapporto","Último informe","Laatste melding"],
  local: ["Messwerte bleiben auf diesem PC. Manuelle Meldungen gehen an alle Teilnehmer.","Показатели остаются на этом ПК. Ручные донесения получают все участники.","Readings stay on this PC. All participants receive manual reports.","Les mesures restent sur ce PC. Tous les participants reçoivent les rapports manuels.","Las medidas se quedan en este equipo. Todos los participantes reciben los informes manuales.","数据仅保留在本机。所有参与者都会收到手动报告。","測定値はこの PC のみに残ります。手動の報告は全参加者に届きます。","Le misurazioni restano su questo PC. I rapporti manuali vanno a tutti i partecipanti.","As leituras ficam neste PC. Todos os participantes recebem os informes manuais.","Metingen blijven op deze pc. Alle deelnemers ontvangen handmatige meldingen."],
  localonly: ["Nur auf diesem PC","Только на этом ПК","On this PC only","Sur ce PC uniquement","Solo en este equipo","仅限本机","この PC のみ","Solo su questo PC","Somente neste PC","Alleen op deze pc"],
  assigned: ["Zuweisung","Назначение","Assignment","Affectation","Asignación","分配","配置","Assegnazione","Designação","Toewijzing"],
  planning: ["Planstatus","Плановый статус","Plan status","Statut prévu","Estado previsto","计划状态","計画上の状態","Stato pianificato","Estado planejado","Planstatus"]
}
const esc=x=>String(x??'').replace(/[<>&"']/g,s=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[s]))
const text17={
 label:["Ausführungsfrist","Срок выполнения","Time to complete","Délai d’exécution","Plazo de ejecución","执行时限","実行期限","Tempo per completare","Prazo de execução","Uitvoeringstermijn"],
 none:["Keine Frist","Без срока","No deadline","Sans délai","Sin plazo","无时限","期限なし","Nessuna scadenza","Sem prazo","Geen deadline"],
 help:["Die Frist läuft ab dem Senden.","Отсчёт начинается при отправке.","The countdown starts when sent.","Le délai commence dès l’envoi.","La cuenta comienza al enviar.","发送后开始倒计时。","送信時にカウントダウンが始まります。","Il conto alla rovescia inizia all’invio.","A contagem começa no envio.","Het aftellen begint bij verzending."],
 keep:["Frist beibehalten","Сохранить срок","Keep deadline","Conserver le délai","Mantener el plazo","保持原时限","期限を維持","Mantieni scadenza","Manter prazo","Deadline behouden"],
 expired:["Abgelaufen","Истекло","Expired","Expiré","Vencido","已过期","期限切れ","Scaduto","Prazo esgotado","Verlopen"],
 sec:["30 Sek.","30 сек.","30 sec","30 s","30 s","30 秒","30秒","30 s","30 s","30 sec"],
 min:["Min.","мин.","min","min","min","分钟","分","min","min","min"],
 hour:["1 Stunde","1 час","1 hour","1 heure","1 hora","1 小时","1時間","1 ora","1 hora","1 uur"]
}
let quick17=0
const tx17=k=>tr(text17[k])
function selector17(id,selected=0,disabled=false){
 const options=[0,30,60,120,300,600,1200,1800,3600]
 const duration=n=>!n?'–':n===30?tx17('sec'):n===3600?tx17('hour'):n/60+(languages[lang]==='ja'?'':' ')+tx17('min')
 const keep=selected==='keep'?'<option value="keep" selected>'+tx17('keep')+'</option>':''
 return '<label class="picker17" for="'+id+'"><span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="14" r="8"/><path d="M12 14V9M9 2h6m-3 0v3m6 3 2-2"/></svg>'+tx17('label')+'</span><select id="'+id+'" '+(disabled?'disabled':'')+' title="'+tx17('none')+' · '+tx17('help')+'">'+keep+options.map(n=>'<option value="'+n+'" '+(selected===n?'selected':'')+'>'+duration(n)+'</option>').join('')+'</select></label>'
}
const labels16={
 fleet:["Flottenbefehl","Приказ флоту","Fleet order","Ordre de flotte","Orden de flota","舰队命令","艦隊命令","Ordine di flotta","Ordem da frota","Vlootbevel"],
 group:["Gruppenauftrag","Задача группы","Team objective","Mission du groupe","Misión del grupo","小队目标","班の目標","Obiettivo squadra","Objetivo da equipe","Teamdoel"],
 all:["Gesamte Flottille","Вся флотилия","Entire fleet","Toute la flotte","Toda la flota","整支舰队","艦隊全体","Intera flotta","Frota inteira","Hele vloot"],
 flag:["Flaggschiff","Флагман","Flagship","Vaisseau amiral","Nave insignia","旗舰","旗艦","Ammiraglia","Nau capitânia","Vlaggenschip"],
 onboard:["Gesamte Bordcrew","Весь экипаж","All ship crew","Tout l’équipage","Toda la tripulación","全体船员","全乗員","Tutto l’equipaggio","Toda a tripulação","Volledige bemanning"],
 change:["Ändern","Изменить","Edit","Modifier","Editar","编辑","編集","Modifica","Editar","Bewerken"],
 set:["Auftrag setzen","Назначить","Assign","Assigner","Asignar","分配","割り当て","Assegna","Atribuir","Toewijzen"],
 clear:["Auftrag aufheben","Снять задачу","Clear objective","Annuler la mission","Retirar misión","清除目标","目標を解除","Annulla obiettivo","Remover objetivo","Doel wissen"],
 empty:["Kein Auftrag","Нет задачи","No objective","Aucune mission","Sin misión","暂无目标","目標なし","Nessun obiettivo","Sem objetivo","Geen doel"],
 notice:["Bleibt im HUD sichtbar, bis du den Auftrag änderst oder aufhebst oder der Einsatz endet.","Приказ остаётся в HUD до изменения, отмены или конца операции.","Stays on the HUD until changed, cleared, or the operation ends.","Reste sur le HUD jusqu’à modification, annulation ou fin de l’opération.","Permanece en el HUD hasta cambiarlo, retirarlo o finalizar la operación.","目标将保留在 HUD 上，直至目标被更改、清除或行动结束。","変更、解除、または作戦終了まで HUD に表示されます。","Resta sull’HUD fino alla modifica, all’annullamento o alla fine dell’operazione.","Permanece no HUD até ser alterado ou removido, ou até a operação terminar.","Blijft op de HUD tot het doel wijzigt, wordt gewist of de operatie eindigt."],
 custom:["Eigener Text","Свой текст","Custom text","Texte libre","Texto libre","自定义文本","自由入力","Testo libero","Texto livre","Eigen tekst"],
 required:["Bitte einen Auftrag eingeben.","Введите задачу.","Enter an objective.","Indiquez une mission.","Escribe la misión.","请输入目标。","目標を入力してください。","Inserisci un obiettivo.","Informe um objetivo.","Voer een doel in."],
 clearQ:["Diesen Auftrag aufheben?","Снять эту задачу?","Clear this objective?","Annuler cette mission ?","¿Retirar esta misión?","清除此目标？","この目標を解除しますか？","Annullare questo obiettivo?","Remover este objetivo?","Dit doel wissen?"],
 posted:["Auftrag aktualisiert","Задача обновлена","Objective updated","Mission mise à jour","Misión actualizada","目标已更新","目標を更新しました","Obiettivo aggiornato","Objetivo atualizado","Doel bijgewerkt"],
 bridge:["Bordkommando","Командование кораблём","Ship command","Commandement à bord","Mando de la nave","舰船指挥","艦内指揮","Comando nave","Comando da nave","Scheepsleiding"],
 waiting:["Zuerst die Leitung besetzen.","Сначала назначьте командира.","Assign a leader first.","Désignez un chef.","Asigna un líder.","请先指定指挥官。","先に指揮官を任命してください。","Assegna prima un comandante.","Primeiro, escolha um líder.","Wijs eerst een leider aan."],
}
const t16=k=>tr(labels16[k])
const icon15=(i,w=19)=>'<svg width="'+w+'" height="'+w+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+[
'M3 13 12 9 21 13 18 20 12 22 6 20ZM12 10V22M6 11V6H18V11M10 6V2H14V6',
'M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M1 21v-2a7 6 0 0 1 14 0v2M15 4q6 3 0 7m2 3q6 1 6 7',
'M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10M3 22v-2a9 6 0 0 1 18 0v2Z',
'M2 12h5l3-9 4 18 3-9h5',
'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 1v6m0 10v6m5-11h6M1 12h6',
'M2 20h20M4 17L9 6l3 5 3-8 6 14Z','M12 2v20M2 12h20','M4 20 20 4M4 9V4h5M15 20h5v-5',
'M3 13h18l-3 5H6ZM6 13l3-5h6l2 5M14 9l8-5','M3 9 12 3 21 9M3 15l9-6 9 6M3 21l9-6 9 6',
'M3 12 9 18 21 5','M12 2 3 21l9-5 9 5Z','M5 18q-6-6 0-12m14 0q6 6 0 12M9 10a3 3 0 1 0 6 0 3 3 0 0 0-6 0M12 13v9'
][i]+'"/></svg>'
function portrait15(p,big=false){
 const f=p.id===me()?api().settings?.photo || 'm':p.face || 'm'
 return '<div class="face15 '+(big?'big15':'')+'">'+(validPhoto(f)?'<img alt="" src="'+esc(f)+'">':'<svg viewBox="0 0 100 100"><path fill="#8db3cb" d="'+(f==='f'?'M9 100Q10 87 36 79L40 72Q24 77 17 70Q26 62 25 39C22 0 79 0 76 41Q74 63 84 70Q68 77 60 72L64 79Q90 87 91 100Z':'M4 100L8 86Q12 82 35 74L38 64 31 52Q25 51 26 39L29 37Q22 12 47 11Q75 8 71 37L74 39Q75 51 69 52L62 64 65 74Q87 81 92 86L96 100Z')+'"/><path fill="#416687" d="M12 86L34 75L50 90L66 75L88 86L95 100H5Z"/></svg>')+'</div>'
}
// Display strings are resolved locally from numeric protocol codes for all ten languages.
const tr = a => a?.[lang] || a?.[2] || ''
const z = k => tr(strings15[k])
const l14 = k => tr(api().labels[k])
const x18 = k => l14('r18_'+k)
const word = (k,i) => Number.isInteger(i) && i>=0 ? tr(api().labels[k]?.[i]) : ''
const reserve = () => tr(["Reserve","Резерв","Reserve","Réserve","Reserva","预备队","予備隊","Riserva","Reserva","Reserve"])
const person = id => room()?.members.find(m => m.id === id)
const lead = team => team && room()?.members.find(m => m.teamId === team && (m.leader || m.id === room().host))
const meHere = () => person(me())
const blocked = () => !room()?.connected || room().frozen
const isOfficer = p => p && (p.id === room().host || p.leader)
function canTeam(id) {
  if(!id) return false
  const captain=lead(id)
  if(captain) return captain.id===me() || captain.boss===me()
  const g=room().plan?.groups.find(g=>g.id===id)
  return (!room().plan || !!g) && me()===(lead(g?.parent191)?.id || room().host)
}
const allowed = (scope, target) => {
  if (blocked()) return false
  if (scope === 'global') return room().host === me()
  if (scope === 'team') return canTeam(target)
  if (scope === 'player') return person(target)?.boss === me() && target !== me()
  return scope === 'all' && isOfficer(meHere()) &&
    room().members.some(m => m.boss === me() && (!target || target === m.teamId))
}
const groupLabels=[
  ["Flaggschiff","Флагман","Flagship","Vaisseau amiral","Nave insignia","旗舰","旗艦","Ammiraglia","Nau capitânia","Vlaggenschip"],
  ["Bodentruppe","Пехота","Ground team","Groupe au sol","Equipo de tierra","地面小队","地上班","Squadra di terra","Equipe terrestre","Grondteam"],
  ["Sanitätsgruppe","Медгруппа","Medical team","Équipe médicale","Equipo médico","医疗小队","医療班","Squadra medica","Equipe médica","Medisch team"],
  ["Eskorte","Эскорт","Escort","Escorte","Escolta","护航舰","護衛艦","Scorta","Escolta","Escorte"],
  ["Fliegergruppe","Авиагруппа","Air wing","Escadrille","Escuadrón aéreo","飞行中队","飛行隊","Squadriglia","Esquadrilha","Squadron"],
  ["Unterstützung","Поддержка","Support","Soutien","Apoyo","支援","支援","Supporto","Apoio","Ondersteuning"]
]
function teamName(p) {
  if(!p?.teamId) return reserve()
  const g=room().plan?.groups.find(g=>g.id===p.teamId)
  if(g && !g.name && groupLabels[g.type]?.[2]===p.group) return tr(groupLabels[g.type])
  return p.group || p.vessel || p.teamId
}
function teamPath(m) {
  const groups=room().plan?.groups||[]
  const parent=groups.find(g=>g.id===groups.find(x=>x.id===m.teamId)?.parent191)
  if(parent?.type!==3) return label(m)
  const name=parent.name || room().plan.ships?.find(v=>v.g===parent.id)?.name || tr(groupLabels[3])
  return name+' / '+label(m)
}
const role = p => [p.id===room().host?'FleetCom':p.leader?word('jobs193',18):'',
  p.job && p.job<17?word('jobs193',p.job):!isOfficer(p)?(p.role && p.role!=='Member'?p.role:z('member')):'',
  p.support?tr(["Stellvertretung","Заместитель","Deputy","Adjoint","Suplente","副手","副官","Vice","Substituto","Plaatsvervanger"]):''].filter(Boolean).join(' · ')
const label = m => [teamName(m),m.name].filter(Boolean).join(' · ')
const shortTime = at => at ? new Date(at*1000).toLocaleTimeString(formats[lang],{hour:'2-digit',minute:'2-digit'}) : '—'
const stamp = at => new Date(at*1000).toLocaleString(formats[lang],{dateStyle:'short',timeStyle:'short'})
const title = (i,s) => '<div class="title15">'+icon15(i)+'<b>'+esc(s)+'</b></div>'
const none = () => '<p>'+esc(z('empty'))+'</p>'
const emptyLabel = () => tr(["Noch niemand zugeteilt","Пока никто не назначен","No members assigned yet","Aucun membre affecté","Nadie asignado todavía","尚未分配成员","メンバー未配置","Nessun membro assegnato","Nenhum membro designado","Nog niemand ingedeeld"])
const ack = o => ({yes:1,no:2,done:3})[o?.ack] || 0
const button = (action,text,cls='',disabled=false,target='') =>
  '<button type="button" class="'+cls+'" data-board="'+action+'" data-val="'+esc(target)+'" '+(disabled?'disabled':'')+'>'+esc(text)+'</button>'
function selector(id,options,selected,label) {
  return '<select aria-label="'+esc(label)+'" id="'+id+'">'+options.map(([k,n]) =>
    '<option value="'+esc(k)+'" '+(k===selected?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select>'
}
const message = (r,kind='commands') => {
  if (!r) return t16('empty')
  const head = word(kind,r.code)
  return head ? [head,r.detail].filter(Boolean).join(' · ') : r.text || r.detail || '—'
}

// Keep counters independent of UI refresh. Polling must not close a selector or erase a draft.
let board, page, lastHTML='', operation='', group='', member='', recipient='all', dialog
let offset=0
const now = () => Math.floor(Date.now()/1000 + offset)
function fmt(d) {
  let n=Math.max(0, Math.floor(d))
  return (n>=3600?Math.floor(n/3600)+':':'')+[Math.floor(n/60)%60,n%60].map(k=>String(k).padStart(2,'0')).join(':')
}
const since = sec => sec ? '<b data-role-since="'+Number(sec)+'"></b>' : '—'
const timer = r => r?.due && ack(r)!==3 ? '<span class="time17" data-board-due="'+Number(r.due)+'"></span>' : ''
function tick() {
  if(!board?.isConnected || board.hidden) return
  const t=now()
  for (const n of board.querySelectorAll('[data-role-since]')) n.textContent=fmt(t-Number(n.dataset.roleSince))
  for (const n of board.querySelectorAll('[data-board-due]')) {
    const diff=Number(n.dataset.boardDue)-t
    n.textContent=diff>0?fmt(diff):tx17('expired')
    n.classList.toggle('urgent17',diff>0&&diff<=10)
    n.classList.toggle('expired17',diff<=0)
  }
  for(const n of board.querySelectorAll('[data-away-label]')) {
    const diff=Number(n.dataset.awayLabel)-t, code=Number(n.dataset.code)
    n.textContent=diff>0 ? word('reports',code)+' · '+fmt(diff) : x18(code===13?'noReturn':'noOff')
  }
}
setInterval(tick,1000)

function top(caption,select,live) {
  return '<div class="top15"><div><div class="eyebrow15">'+esc(caption)+'　/　'+
    z(live&&!blocked()?'active':'view')+'</div>'+select+'</div><div class="ops15"><b>'+
    esc(room().title)+'</b><strong>'+since(room().started)+'</strong></div></div>'
}
function objective(scope,id,name,current,mayEdit) {
  if(!current && !mayEdit) return ''
  return '<div class="objective16 '+(scope==='global'?'fleet16':'unit16')+'">'+
    icon15(scope==='global'?0:11,18)+'<span>'+esc(name)+'</span><b>'+timer(current)+esc(message(current))+
    '</b>'+(mayEdit?button(scope,current?t16('change'):t16('set'),'edit16',blocked(),id):'')+'</div>'
}
function banners(p) {
  const boss=person(p.boss), group=p.teamId
  const parent=boss && p.leader?'<div class="objective16">'+icon15(9,18)+'<span>'+
    tr(["Unterstellt","Подчинение","Reports to","Sous les ordres de","Al mando de","上级","直属の上官","Risponde a","Reporta-se a","Valt onder"])+
    '</span><b>'+esc(boss.name)+'</b></div>':''
  const rows=parent+objective('global','',t16('fleet'),room().global,me()===room().host)+
    (group?objective('team',group,t16('group')+' · '+teamName(p),room().teams?.[group],canTeam(group)):'')
  return rows ? '<div class="fixed16">'+rows+'</div>' : ''
}

function conditions(p) {
  const current=p.report
  const a=[p.away]
  if(current && ![12,13,14].includes(current.code)) a.push(current)
  for(const code of p.needs||[]) if(code!==current?.code) a.push({code})
  return a.filter(Boolean).map(r=>({...r,name:p.name,peer:p.id}))
}
function tags(rows,names=false) {
  if(!rows.length) return ''
  return '<div class="tags18">'+rows.map(r=>{
    const away=[12,13].includes(r.code)&&r.due
    const cls=away?'time18':[3,4,10,17].includes(r.code)?'hot18':r.code===8?'ok18':''
    const text=away?'<span data-code="'+Number(r.code)+'" data-away-label="'+Number(r.due)+'"></span>'+
       (r.detail?' · '+esc(r.detail):''):esc(message(r,'reports'))
    return '<span class="'+cls+'">'+(names?'<b>'+esc(r.name)+'</b> · ':'')+text+'</span>'
  }).join('')+'</div>'
}
function teamStatus(team) {
  const rows=team.flatMap(conditions)
  const count=(...codes)=>new Set(rows.filter(r=>codes.includes(r.code)).map(r=>r.peer)).size
  const data=[[x18('alert'),team.filter(p=>p.health===1).length],[word('reports',10),team.filter(p=>p.health===2).length],
    [x18('needs'),count(5,6,15,16,17)],[x18('issues'),count(4,11)],[x18('time'),count(12,13)]]
  return '<div class="status18"><small>'+x18('manual')+'</small><div>'+data.map(([label,n])=>
    '<span class="'+(n?'raised18':'')+'">'+esc(label)+' <b>'+n+'</b></span>').join('')+'</div>'+
    tags(rows.filter(r=>r.code!==8),true)+'</div>'
}
function feed(p) {
  const members=room().members.filter(m=>p.teamId && m.teamId===p.teamId)
  const reports=members.filter(m=>m.report).sort((a,b)=>b.report.at-a.report.at)
  const away=members.flatMap(m=>m.away?[{...m.away,name:m.name}]:[])
  return '<section>'+title(12,x18('log'))+tags(away,true)+'<div class="feed15">'+
    (reports.map(m=>'<div><time>'+esc(shortTime(m.report.at))+'</time><b>'+esc(m.name)+'</b><span>'+
      esc(message(m.report,'reports'))+(m.report.due?' · '+fmt(m.report.due-m.report.at):'')+'</span></div>').join('')||none())+
    '</div></section>'
}
function life(p) {
  const h=[0,1,2].includes(p.health)?p.health:3
  if(p.draft) return '<span class="h143"><small>'+planned()+'</small>'+esc(word('health',h))+'</span>'
  if(!p.online) return '<span class="h143"><small>'+x18('status')+'</small>'+tr(["Offline","Не в сети","Offline","Hors ligne","Sin conexión","离线","オフライン","Offline","Offline","Offline"])+'</span>'
  return '<span class="h14'+h+'"><small>'+x18('status')+'</small>'+
    esc(word('health',h))+(p.id===me() && state().local?.hud?' · HUD':'')+'</span>'
}
function assignment(p) {
  const o=p.order
  return '<div class="assignment15"><span>'+esc(word('stances',p.stance??0))+'</span>'+
    (o?'<b>'+esc(message(o))+'</b>'+timer(o)+'<em class="a14'+ack(o)+'">'+word('responses',ack(o))+'</em>':
     '<small>'+l14('await')+'</small>')+'</div>'
}
function ownOrder(p) {
  const o=p.order
  if (!o || me()!==p.id) return '<section>'+title(11,z('class'))+assignment(p)+'</section>'
  return '<div class="box12 active14"><div class="line12"><div class="tag12">'+
    esc(person(p.boss)?.name||z('leader'))+'　/　'+word('responses',ack(o))+'</div>'+timer(o)+'</div><h2>'+
    esc(message(o))+'</h2><p>'+esc(word('stances',p.stance??0))+'</p><div class="bar14">'+
    ['yes','no','done'].map((key,i)=>button('ack-'+key,word('responses',i+1),o.ack===key?'ok12':'',blocked(),o.id)).join('')+'</div></div>'
}

// A manually prepared planning row is never a network identity. Only the local
// FleetCom may preview those rows. They are excluded from all target pickers.
const planned=()=>tr(["Nur geplant","Только в плане","Planned only","Prévu","Previsto","仅计划","計画のみ","Solo nel piano","Só no plano","Alleen gepland"])
function plannedName(g) {
  const vessel=[0,3].includes(g.type)?room().plan.ships.find(s=>s.g===g.id)?.name:''
  return [vessel,g.name!==vessel?g.name:''].filter(Boolean).join(' · ') || tr(groupLabels[g.type])
}
function previews(){
  const plan=room().plan
  if(!plan || room().host!==me()) return []
  const groups=new Map(plan.groups.map(g=>[g.id,g]))
  const ids=new Map(plan.people.map(p=>[p.id,p.peer || 'draft:'+p.id]))
  const ships=new Map(plan.ships.map(s=>[s.id,s]))
  return plan.people.filter(p=>!p.peer && groups.has(p.g)).map(p=>{
    const g=groups.get(p.g), parent=groups.get(g.parent191)
    const officer=g.lead===p.id
    const vessel=ships.get(p.s)?.name || ''
    return {id:ids.get(p.id),draft:true,name:p.name,role:'',job:p.job,teamId:g.id,
      group:plannedName(g),vessel,bay:p.bay,health:p.h??3,
      leader:officer,support:g.sup===p.id,boss:ids.get(officer?parent?.lead:g.lead)}
  })
}
function crewCard(p) {
  const subtitle=[role(p),p.teamId!==group?teamName(p):p.vessel].filter(Boolean).join(' · ')
  const report=p.report?message(p.report,'reports')+' · '+shortTime(p.report.at):'—'
  return '<article class="'+(p.id===recipient?'focused15':'')+'"><div class="person15">'+
    '<button type="button" class="pick15" data-board="pick" data-val="'+esc(p.id)+'" '+(p.draft?'disabled':'')+'>'+portrait15(p)+
    '<span><b><i class="dot14 '+(p.online?'up14':'')+'"></i>'+esc(p.name)+'</b><small>'+esc(subtitle)+'</small></span></button>'+
    '<div class="timer15"><small>'+z('time')+'</small>'+since(p.since)+'</div>'+life(p)+'<div class="bar14">'+
    button('profile',z('profile'),'',false,p.id)+'</div></div>'+
    tags(conditions(p).filter(r=>r.code!==8))+
    '<div class="strip15"><div>'+icon15(12,15)+'<small>'+z('latest')+'</small><b>'+esc(report)+'</b></div>'+
    '<div>'+icon15(0,15)+esc(p.bay || p.vessel || teamName(p))+'</div></div>'+assignment(p)+'</article>'
}
function permittedTeams(rows) {
  const a=meHere()
  const groups=room().plan?.groups || []
  const all=rows.filter(m=>m.teamId && isOfficer(m) &&
    (me()===room().host || m.id===me() || m.teamId===a?.teamId))
  if(me()===room().host) for(const g of groups) {
    if(!all.some(m=>m.teamId===g.id)) all.push({
      id:'vacant:'+g.id,teamId:g.id,draft:true,vacant:true,group:plannedName(g),
      name:tr(["Unbesetzt","Вакантно","Unassigned","Vacant","Vacante","未分配","未配置","Non assegnato","Sem atribuição","Niet toegewezen"])
    })
  }
  return all.sort((a,b)=>groups.length ?
    groups.findIndex(g=>g.id===a.teamId)-groups.findIndex(g=>g.id===b.teamId):
    Number(b.id===room().host)-Number(a.id===room().host))
}
function attachedTeams(chief) {
  if(!chief || chief.id!==me() || me()===room().host)return ''
  return (room().plan?.groups||[]).filter(g=>g.parent191===chief.teamId).map(g=>{
    const lead=room().members.find(m=>m.teamId===g.id && m.leader)
    return objective('team',g.id,plannedName(g)+(lead?' · '+lead.name:''),room().teams?.[g.id],canTeam(g.id))
  }).join('')
}
function teamBoard() {
  const rows=room().members.concat(previews())
  const teams=permittedTeams(rows)
  const chief=teams.find(m=>m.teamId===group) || teams[0]
  if(!chief) return '<div class="blank15">'+icon15(1,56)+'<p>'+t16('waiting')+'</p>'+
    button('profile',z('member'),'',false,me())+'</div>'
  group=chief.teamId
  const flag=chief.id===room().host,can=me()===chief.id
  const crew=rows.filter(m=>m.id!==chief.id && (m.boss===chief.id ||
    (chief.draft && m.teamId===group)) && (!flag || m.teamId===group))
  const members=crew.filter(m=>!m.draft)
  if(!members.some(m=>m.id===recipient)) recipient='all'
  const disabled=!can || blocked() || !members.length
  const online=members.filter(m=>m.online).length
  const selectorTeam=selector('group15',teams.map(m=>[m.teamId,(m.id===room().host?t16('flag')+' / ':'')+teamPath(m)+(m.draft?' · '+planned():'')]),group,z('choose'))
  const recipients=[['all',flag?t16('onboard'):z('broadcast')],...members.map(m=>[m.id,m.name+(m.teamId===group?'':' · '+teamName(m))])]
  let html=top(flag?t16('bridge'):z('team'),selectorTeam,can)+banners(chief)
  html+='<div class="columns15"><div><div class="band15">'+portrait15(chief)+
    '<div><small>'+z('leader')+'</small><b><i class="dot14 '+(chief.online?'up14':'')+'"></i>'+esc(chief.name)+'</b></div>'+
    '<div><small>'+l14('service')+'</small>'+since(chief.since)+'</div><div><small>'+tr(["Online","В сети","Online","En ligne","En línea","在线","オンライン","Online","Online","Online"])+'</small><b>'+online+' / '+members.length+
    '</b></div><div><small>'+x18('status')+'</small><b>'+esc(chief.draft?planned():word('health',chief.health??3))+'</b></div></div>'+
    teamStatus([chief,...members])+attachedTeams(chief)+(chief.order?ownOrder(chief):'')+
    '<div class="roll15">'+(crew.map(crewCard).join('') || '<article>'+emptyLabel()+'</article>')+'</div></div>'+
    '<div class="side15"><section>'+title(11,z('orders'))+selector('recipient15',recipients,recipient,l14('target'))
  if(!can || (crew.length && !members.length)) html+='<p>'+esc(chief.vacant?t16('waiting'):chief.draft || !members.length?planned():me()===room().host?z('read'):l14('scope14'))+'</p>'
  const opts=flag?[25,28,26,27,32,15,29,30,31,33,16,5]:[1,2,3,5,10,23,11,14,16,24,17,0]
  html+=selector17('quick17',quick17,disabled)+'<div class="quick15">'+
     opts.map(k=>button('quick',word('commands',k),(flag?[32,5,33]:[5,10]).includes(k)?'hot15':'',disabled,k)).join('')+'</div>'+
     button('order',l14('order')+'　↗','more15',disabled)+'</section><section>'+title(9,z('stance'))+'<div class="quick15">'+
     api().labels.stances.map((s,i)=>button('stance',tr(s),members.length &&
       members.filter(m=>recipient==='all'||m.id===recipient).every(m=>(m.stance??0)===i)?'lit15':'',disabled,i)).join('')+
     '</div></section>'+feed(chief)+'</div></div>'
  return html
}
function vitals() {
  const local=state().local || {}
  let html='<section class="vital18">'+title(3,z('tele'))+'<div class="tools18"><small>'+x18('private')+'</small></div>'
  if (!local.live || !Object.keys(local.values || {}).length) return html+'<p>'+z('none')+'</p></section>'
  const keys=['hp','o2','hunger','thirst','pulse','temp','ship','seat']
  const values=local.values
  html+='<div class="stats15">'+keys.map((key,i)=>{
    const val=values[key]
    const display=typeof val==='number' ? val.toLocaleString(formats[lang],{maximumFractionDigits:1})+
      (i<4?' %':i===4?' bpm':i===5?' °C':'') : val || '—'
    return '<div class="'+(i>5?'wide15':'')+'"><small>'+(key==='o2'?'O₂':z(key))+'</small><b>'+esc(display)+'</b>'+
      (i<4 && Number.isFinite(val)?'<progress aria-label="'+esc(key==='o2'?'O₂':z(key))+'" max="100" value="'+Math.max(0,Math.min(100,val))+'"></progress>':'')+'</div>'
  }).join('')+'</div>'
  return html+'</section>'
}
function memberBoard() {
  const a=meHere()
  const all=room().members.concat(previews()).filter(m=>me()===room().host || m.id===me() ||
    a?.teamId && (m.teamId===a.teamId || m.boss===me()))
  const p=all.find(p=>p.id===member) || a || all[0]
  if(!p) return none()
  member=p.id
  const mine=p.id===me(), maySend=mine && !!p.teamId && !blocked()
  const captain=person(p.boss)||all.find(m=>m.id===p.boss)
  const controls=selector('member15',all.map(m=>[m.id,m.name+' · '+teamName(m)+(m.draft?' · '+planned():'')]),p.id,z('member'))
  let html=top(z('member'),controls,mine)+banners(p)
  html+='<div class="profile15"><div><section class="bio15"><div class="biohead15">'+portrait15(p,true)+
    '<div><small>'+esc(teamName(p))+'</small><h2><i class="dot14 '+(p.online?'up14':'')+'"></i>'+esc(p.name)+'</h2><b>'+
    esc(role(p))+'</b><small>'+esc([p.vessel,p.bay].filter(Boolean).join(' · '))+'</small></div></div>'+
    (mine && api().saveSetting?button('photo',z('upload')):'')+
    '<div class="summary15"><div><small>'+z('leader')+'</small><b>'+esc(captain?.name || (p.id===room().host?'FleetCom':'—'))+'</b></div>'+
    '<div><small>'+z('time')+'</small>'+since(p.since)+'</div></div>'+
    title(2,z('profile'))+'<small>'+l14('slot')+'</small><b>'+esc([role(p),p.vessel,p.bay].filter(Boolean).join(' · '))+'</b>'+
    '<small>'+z('stance')+'</small><b>'+esc(word('stances',p.stance??0))+'</b></section>'+
    '<section>'+title(9,z('roles'))+'<div class="job15">'+esc(role(p))+since(p.since)+'</div></section></div>'+
    '<div>'+ownOrder(p)+(mine?vitals():'')+
    '<section>'+title(3,z('assigned'))+'<div class="band15">'+life(p)+'<div><small>'+z('time')+'</small>'+since(p.since)+'</div></div>'+
    tags(conditions(p))+'</section>'+
    '<section>'+title(0,z('history'))+'<div class="event15"><div><small>'+esc(room().started?stamp(room().started):z('now'))+'</small><b>'+
    esc(room().title)+'</b><small>'+esc(teamName(p))+'</small></div>'+since(p.since)+'</div></section></div>'+
    '<div class="side15"><section>'+title(12,z('actions'))+'<p class="help18">'+
    (mine?(p.teamId?x18('hint'):emptyLabel()):z('view'))+'</p><div class="quick15 reports15">'+
    api().labels.reports.map((r,i)=>'<button type="button" data-board="report" data-board-report="'+i+'" data-val="'+i+'" '+
      (maySend?'':'disabled')+'>'+icon15([4,8,11,6,12,9,3,10,10,7,5,3,0,0,10,9,9,3][i])+esc(tr(r))+'</button>').join('')+
    '</div></section>'+feed(p)+'</div></div>'
  return html
}

// A modal is outside the polling container. Re-check the recipient and authority on submit.
const stale = () => tr(["Zuweisung geändert. Bitte neu auswählen.","Назначение изменилось. Выбери ещё раз.","Assignment changed. Select again.","Affectation modifiée. Sélectionnez à nouveau.","La asignación cambió. Vuelve a seleccionar.","分配已更改，请重新选择。","配置が変わりました。もう一度選択してください。","Assegnazione cambiata. Seleziona di nuovo.","A designação mudou. Selecione novamente.","De indeling is gewijzigd. Kies opnieuw."])
const badText = () => tr(["Die Zeichen < und > sind nicht zulässig.","Символы < и > недопустимы.","Do not use < or >.","Les signes < et > sont interdits.","No se permiten los signos < y >.","请勿使用 < 或 >。","< と > は使用できません。","Non utilizzare < o >.","Não use < nem >.","Gebruik geen < of >."])
let snack
function notice(msg,problem=false) {
  snack?.remove()
  const n=snack=document.createElement('div')
  n.className='wl-board-toast'+(problem?' warn-board':'')
  n.setAttribute('role',problem?'alert':'status')
  n.textContent=msg
  document.body.append(n)
  setTimeout(()=>n.remove(),problem?4500:1800)
}
function modal(caption,fields,submitText,submit) {
  dialog?.close()
  const d=dialog=document.createElement('dialog')
  d.id='dlg14'
  d.setAttribute('aria-labelledby','boardTitle')
  d.innerHTML='<form><header><b id="boardTitle">'+esc(caption)+'</b><button type="button" aria-label="'+
    esc(l14('hide'))+'" data-board-x>×</button></header>'+fields+
    '<div role="alert" id="err14"></div><footer><button type="submit" class="boardGo">'+esc(submitText)+'</button></footer></form>'
  const form=d.querySelector('form'),go=form.querySelector('button[type="submit"]'),err=form.querySelector('#err14')
  d.addEventListener('close',()=>{d.remove(); if(dialog===d)dialog=null})
  d.querySelector('[data-board-x]').addEventListener('click',()=>d.close())
  form.addEventListener('submit',async e=>{
    e.preventDefault()
    if(go.disabled) return
    go.disabled=true
    err.textContent=''
    try {
      await submit(d)
      d.close()
      notice(submitText===l14('save')?l14('save')+' ✓':l14('ok'))
      redraw()
    } catch (e) {
      err.textContent=e.message || l14('scope14')
    } finally { go.disabled=false }
  })
  document.body.append(d)
  d.showModal()
  return d
}
function current(scope,target) {
  if(scope==='team') return room().teams?.[target]
  if(scope==='global') return room().global
  return scope==='player'?person(target)?.order:null
}
function recipientsOf(scope,target) {
  if(scope==='team') return room().members.filter(m=>m.teamId===target).map(m=>m.id).sort()
  if(scope==='all') return room().members.filter(m=>m.boss===me() && (!target || target===m.teamId)).map(m=>m.id).sort()
  if(scope==='player') return [person(target)?.id,person(target)?.teamId]
  return []
}
function recipientName(scope,target) {
  if(scope==='global') return t16('fleet')+' · '+t16('all')
  if(scope==='team') {
    const group=room().members.find(m=>m.teamId===target)
    const g=room().plan?.groups?.find(g=>g.id===target)
    const name=group?teamName(group):g?plannedName(g):target
    return t16('group')+' · '+name
  }
  if(scope==='player') return l14('order')+' · '+person(target)?.name
  return l14('order')+' · '+(me()===room().host && target?t16('onboard'):z('broadcast'))
}
function dispatchMessage(op,kind,code,detail,seconds,extra={}) {
  if(/[<>]/.test(detail)) throw Error(badText())
  if(code===-1 && !detail) throw Error(t16('required'))
  const text=[word(kind,code),detail].filter(Boolean).join(' · ')
  if(!text) throw Error(t16('required'))
  return api().send(op,{...extra,code,detail,text,seconds})
}
window.openCommand=function(scope,target='',seconds=0) {
  language()
  if(!room() || !allowed(scope,target)) return notice(l14('scope14'),true)
  const rid=room().id, receivers=JSON.stringify(recipientsOf(scope,target))
  const old=current(scope,target),head=recipientName(scope,target)
  const options=[[-1,t16('custom')],...api().labels.commands.map((v,i)=>[i,tr(v)])]
  const code=old?.code??(scope==='global' || scope==='team'?-1:0)
  const fields=(scope==='team'||scope==='global'?'<p>'+t16('notice')+'</p>':'')+
    selector('boardPreset',options,code,z('class'))+
    '<label><span id="boardCaption"></span><input id="boardDetail" maxlength="90" autocomplete="off" value="'+
    esc(old?.detail || (code<0 && old?.text || ''))+'"></label>'+
    selector17('boardDeadline',seconds)+'<p class="note17">'+tx17('help')+'</p><div class="sample16"></div>'+
    (old || scope==='all'?'<button type="button" class="remove16">'+t16('clear')+'</button>':'')
  function verify() {
    if(room()?.id!==rid || !allowed(scope,target) || JSON.stringify(recipientsOf(scope,target))!==receivers ||
       old?.id!==current(scope,target)?.id) throw Error(stale())
  }
  const d=modal(head,fields,l14('send'),async dialog=>{
    verify()
    const code=Number(dialog.querySelector('#boardPreset').value)
    const detail=dialog.querySelector('#boardDetail').value.trim()
    const seconds=Number(dialog.querySelector('#boardDeadline').value)
    await dispatchMessage('order','commands',code,detail,seconds,{scope,target})
  })
  const preset=d.querySelector('#boardPreset'),input=d.querySelector('#boardDetail')
  const preview=()=>{
    input.required=Number(preset.value)<0
    d.querySelector('#boardCaption').textContent=input.required?t16('custom'):l14('extra')
    d.querySelector('.sample16').textContent=[word('commands',Number(preset.value)),input.value.trim()].filter(Boolean).join(' · ') || t16('empty')
  }
  preset.addEventListener('change',preview)
  input.addEventListener('input',preview)
  preview()
  if(input.required) input.focus()
  d.querySelector('.remove16')?.addEventListener('click',()=>{
    modal(head,'<p>'+esc(t16('clearQ'))+'</p>'+(old?'<b>'+esc(message(old))+'</b>':''),t16('clear'),async()=>{
      verify()
      await api().send('order',{scope,target,cancel:true})
    })
  })
}
window.openReport=function(initial=0) {
  language()
  if(!room() || blocked() || !meHere()?.teamId) return notice(l14('scope14'),true)
  const team=meHere().teamId, rid=room().id
  const options=[...api().labels.reports.map((v,i)=>[i,tr(v)]),[-1,t16('custom')]]
  const privacy=tr(["Gruppenfunk im HUD. Alle Einsatzteilnehmer erhalten die Meldung über P2P.","Доклад виден на HUD группы. Он передаётся по P2P всем участникам операции.","Displays on the group HUD. P2P shares the report with all operation participants.","Affiché sur le HUD du groupe. Le rapport est transmis à tous les participants via P2P.","Aparece en el HUD del grupo. Todos los participantes reciben el informe por P2P.","报告将在小队 HUD 上显示，并通过 P2P 发送给本次行动的所有参与者。","班の HUD に表示されます。報告は P2P で作戦の全参加者に共有されます。","Visibile sull’HUD della squadra. Il rapporto viene trasmesso via P2P a tutti i partecipanti all’operazione.","O informe aparece no HUD da equipe e é enviado via P2P a todos os participantes da operação.","Zichtbaar op de team-HUD. De melding gaat via P2P naar alle deelnemers aan de operatie."])
  const fields='<p>'+esc(privacy)+'</p>'+selector('boardReport',options,Number(initial),z('actions'))+
    '<label>'+z('detail')+'<input autocomplete="off" maxlength="90" id="boardDetail"></label><div id="boardDuration"></div>'
  const d=modal(z('actions')+' · '+teamName(meHere()),fields,z('send'),async dialog=>{
    if(room()?.id!==rid || meHere()?.teamId!==team || blocked()) throw Error(stale())
    const code=Number(dialog.querySelector('#boardReport').value),detail=dialog.querySelector('#boardDetail').value.trim()
    const seconds=Number(dialog.querySelector('#boardDeadline')?.value || 0)
    await dispatchMessage('report','reports',code,detail,seconds)
  })
  const select=d.querySelector('#boardReport')
  function duration(){
    const code=Number(select.value)
    d.querySelector('#boardDetail').required=code<0
    d.querySelector('#boardDuration').innerHTML=[12,13].includes(code)?
      selector17('boardDeadline',600).replace(tx17('label'),x18(code===13?'until':'untilOff'))
        .replace(/<option value="0"[^>]*>–<\/option>/,'').replace(/title="[^"]*"/,'')+
      '<p class="note17">'+x18('afkHelp')+'</p>':code===8?'<p>'+x18('reset')+'</p>':''
  }
  select.addEventListener('change',duration)
  duration()
}

function changePhoto() {
  const remove=tr(["Foto entfernen","Удалить фото","Remove photo","Supprimer la photo","Eliminar foto","移除照片","写真を削除","Rimuovi foto","Remover foto","Foto verwijderen"])
  const failed=tr(["Bild nicht lesbar oder zu groß.","Не удалось открыть файл или файл слишком большой.","Image cannot be read or is too large.","Image illisible ou trop volumineuse.","Imagen ilegible o demasiado grande.","无法读取图片或图片过大。","画像を読み込めないか、サイズが大きすぎます。","Immagine illeggibile o troppo grande.","Imagem ilegível ou grande demais.","Afbeelding onleesbaar of te groot."])
  const fields='<div id="portrait15">'+portrait15(meHere(),true)+'</div><label>'+z('photo')+
    '<input type="file" id="boardFile" accept="image/jpeg,image/png,image/webp"></label>'+
    '<p class="note17">'+z('localonly')+' · JPEG / PNG / WebP · 8 MiB</p><button class="remove16" type="button">'+remove+'</button>'
  let preview=api().settings?.photo||'', generation=0
  const d=modal(z('upload'),fields,l14('save'),async()=>api().saveSetting('photo',preview))
  const input=d.querySelector('#boardFile'), save=d.querySelector('button[type="submit"]')
  const show=()=>{d.querySelector('#portrait15').innerHTML=portrait15({face:preview},true)}
  d.querySelector('.remove16').addEventListener('click',()=>{
    generation++
    preview=''
    input.value=''
    save.disabled=false
    d.querySelector('#err14').textContent=''
    show()
  })
  input.addEventListener('change',async()=>{
    const file=input.files[0],ticket=++generation
    if(!file) return
    save.disabled=true
    const err=d.querySelector('#err14')
    err.textContent=''
    let img
    try {
      if(!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>8*1024*1024) throw Error()
      img=await createImageBitmap(file)
      if(!d.open || ticket!==generation) return
      const w=img.width,h=img.height,edge=Math.min(w,h)
      if(!edge || w*h>36000000) throw Error()
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=192
      const ctx=canvas.getContext('2d')
      ctx.fillStyle='#15354f'
      ctx.fillRect(0,0,192,192)
      ctx.drawImage(img,(w-edge)/2,(h-edge)/2,edge,edge,0,0,192,192)
      const url=canvas.toDataURL('image/jpeg',.88)
      if(!validPhoto(url)) throw Error()
      preview=url
      show()
      save.disabled=false
    } catch { if(ticket===generation) err.textContent=failed }
    finally { img?.close() }
  })
}
function validPhoto(v) {
  return typeof v==='string' && v.length<180000 && /^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(v)
}

let sending=false
async function click(e) {
  const btn=e.target.closest('button[data-board]')
  if (!btn || btn.disabled || !room() || !board?.contains(btn)) return
  const key=btn.dataset.board,val=btn.dataset.val
  const scope=recipient==='all'?'all':'player'
  const target=recipient==='all'?(me()===room().host?group:''):recipient
  if(key==='pick') {recipient=val;redraw();return}
  if(key==='profile') return api().page('member',val)
  if(key==='global'||key==='team') return window.openCommand(key,val)
  if(key==='order') return window.openCommand(scope,target,quick17)
  if(key==='report') return window.openReport(Number(val))
  if(key==='photo') return changePhoto()
  if(sending) return
  sending=true
  try {
    if(key.startsWith('ack-')) {
      if(blocked() || meHere()?.order?.id!==val) throw Error(stale())
      await api().send('ack',{ack:key.slice(4),target:val})
    } else {
      if(lead(group)?.id!==me() || !allowed(scope,target)) throw Error(stale())
      if(key==='quick') await dispatchMessage('order','commands',Number(val),'',quick17,{scope,target})
      else if(key==='stance') {
        const payload={target:recipient,code:Number(val)}
        if(scope==='all' && target) payload.team=target
        await api().send('stance',payload)
      } else return
    }
    notice(l14('ok'))
    redraw()
  } catch(e) {notice(e.message||l14('scope14'),true)}
  finally {sending=false}
}
function change(e) {
  if(!board?.contains(e.target)) return
  const {id,value}=e.target
  if(id==='group15') {group=value;recipient='all';quick17=0}
  else if(id==='member15') member=value
  else if(id==='recipient15') recipient=value
  else if(id==='quick17') quick17=Number(value)
  else return
  redraw(true)
}
const mounted=new WeakSet()
function reset() {
  const rid=room()?.id || ''
  if(operation===rid) return
  operation=rid
  lastHTML=member=group=''
  recipient='all'
  quick17=0
  dialog?.close()
}
window.selectBoard=function(which,id) {
  reset()
  if(which==='team') {group=id || '';recipient='all';quick17=0}
  if(which==='member') member=id || me()
}
function redraw(force=false) {
  if(!board?.isConnected || !room() || (!force && !board.querySelector('.desk15'))) return
  language()
  const html='<section id="mission12" class="active15"><div class="pad12"><div class="desk15">'+
    (page==='team'?teamBoard():memberBoard())+'</div></div></section>'
  if(html!==lastHTML || !board.querySelector('.desk15')) {
    if(!force && board.contains(document.activeElement) && document.activeElement?.tagName==='SELECT') return
    board.innerHTML=lastHTML=html
  }
  tick()
}
window.drawBoards=function(container,which) {
  reset()
  if(!room() || !container) return
  const force=page!==which || board!==container || !container.querySelector('.desk15')
  board=container
  page=which
  offset=(Number(room().now)||Date.now()/1000)-Math.floor(Date.now()/1000)
  if(!mounted.has(container)) {
    mounted.add(container)
    container.addEventListener('click',click)
    container.addEventListener('change',change)
  }
  redraw(force)
}
})()

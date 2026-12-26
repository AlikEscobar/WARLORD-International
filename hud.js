// WARLORD • Panorama. The browser and the native Windows overlay use the
// same draw list. Never send display preferences or the draw list to peers.
(() => {
  'use strict';
  const strings = {
    live: ["Einsatz", "Операция", "Operation", "Opération", "Operación", "作战", "作戦", "Operazione", "Operação", "Operatie"],
    demo: ["Demo", "Демо", "Demo", "Démo", "Demo", "演示", "デモ", "Demo", "Demo", "Demo"],
    browser: ["Browseransicht", "В браузере", "Browser view", "Vue navigateur", "Vista navegador", "浏览器视图", "ブラウザー表示", "Vista nel browser", "Exibir no navegador", "Browserweergave"],
    start: ["Windows-HUD starten", "Запустить HUD Windows", "Start Windows HUD", "Lancer le HUD Windows", "Iniciar HUD de Windows", "启动 Windows HUD", "Windows HUD を起動", "Avvia HUD Windows", "Iniciar HUD do Windows", "Windows-HUD starten"],
    stop: ["HUD ausschalten", "Выключить HUD", "Stop HUD", "Arrêter le HUD", "Apagar HUD", "关闭 HUD", "HUD を停止", "Disattiva HUD", "Desativar HUD", "HUD uitschakelen"],
    close: ["Schließen", "Закрыть", "Close", "Fermer", "Cerrar", "关闭", "閉じる", "Chiudi", "Fechar", "Sluiten"],
    back: ["Einstellungen", "Настройки", "Settings", "Réglages", "Ajustes", "设置", "設定", "Impostazioni", "Configurações", "Instellingen"],
    all: ["Alle", "Все", "All", "Tous", "Todos", "全部", "すべて", "Tutti", "Todas", "Alle"],
    position: ["Position", "Положение", "Position", "Position", "Posición", "位置", "位置", "Posizione", "Posição", "Positie"],
    screen: ["Bildschirm", "Экран", "Display", "Écran", "Pantalla", "显示器", "モニター", "Schermo", "Monitor", "Scherm"],
    top: ["Oben links", "Слева вверху", "Top left", "En haut à gauche", "Arriba a la izquierda", "左上", "左上", "In alto a sinistra", "Superior esquerdo", "Linksboven"],
    bottom: ["Unten links", "Слева внизу", "Bottom left", "En bas à gauche", "Abajo a la izquierda", "左下", "左下", "In basso a sinistra", "Inferior esquerdo", "Linksonder"],
    scale: ["Größe", "Масштаб", "Scale", "Échelle", "Escala", "缩放", "拡大率", "Scala", "Escala", "Schaal"],
    alpha: ["Deckkraft", "Непрозрачность", "Opacity", "Opacité", "Opacidad", "不透明度", "不透明度", "Opacità", "Opacidade", "Dekking"],
    reset: ["Zurücksetzen", "Сбросить", "Reset", "Réinitialiser", "Restablecer", "重置", "リセット", "Ripristina", "Redefinir", "Herstellen"],
    failed: ["HUD nicht erreichbar", "HUD недоступен", "HUD unavailable", "HUD indisponible", "HUD no disponible", "HUD 不可用", "HUD を利用できません", "HUD non disponibile", "HUD indisponível", "HUD niet beschikbaar"],
    saveFail: ["Speichern fehlgeschlagen", "Не удалось сохранить", "Could not save", "Échec de l’enregistrement", "Error al guardar", "无法保存设置", "保存できませんでした", "Salvataggio non riuscito", "Erro ao salvar", "Opslaan mislukt"],
    saved: ["Lokal gespeichert", "Сохранено на ПК", "Saved locally", "Enregistré localement", "Guardado en el equipo", "已保存在本机", "この PC に保存済み", "Salvato su questo PC", "Salvo neste PC", "Lokaal opgeslagen"],
    hint: ["HUD ziehen · Pfeiltasten für 1 px · Mausrad für Größe", "Перетащите HUD · Стрелки для шага 1 пиксель · Колесо для масштаба", "Drag to move · Arrow keys for 1 px · Scroll to resize", "Déplacer par glisser · Flèches pour 1 px · Molette pour la taille", "Arrastra para mover · Flechas para 1 px · Rueda para el tamaño", "拖动 HUD · 方向键微调 1 像素 · 滚轮缩放", "ドラッグで移動 · 矢印キーで 1 px ずつ移動 · ホイールで拡大縮小", "Trascina per spostare · Frecce per 1 px · Rotellina per ridimensionare", "Arraste para mover · Setas para ajustar 1 px · Role para redimensionar", "Sleep om te verplaatsen · Pijltjes voor 1 px · Scrol om te schalen"],
    linux: ["Unter Linux bleibt das HUD im Browser. Am besten auf dem zweiten Bildschirm öffnen.", "В Linux HUD работает в браузере. Лучше открыть на втором экране.", "On Linux the HUD stays in the browser. Move it to a second display if available.", "Sous Linux, le HUD reste dans le navigateur. Utilisez un second écran si possible.", "En Linux, el HUD se muestra en el navegador. Si puedes, usa una segunda pantalla.", "Linux 下 HUD 在浏览器中显示。建议移到第二台显示器。", "Linux では HUD はブラウザー内に表示されます。可能なら別のモニターに移動してください。", "Su Linux l’HUD resta nel browser. Se disponibile, spostalo sul secondo schermo.", "No Linux, o HUD fica no navegador. Se possível, use um segundo monitor.", "Op Linux blijft de HUD in de browser. Gebruik indien mogelijk een tweede scherm."],
    preview: ["Vorschau", "Предпросмотр", "Preview", "Aperçu", "Vista previa", "预览", "プレビュー", "Anteprima", "Prévia", "Voorbeeld"],
    paused: ["HUD pausiert", "HUD приостановлен", "HUD paused", "HUD en pause", "HUD en pausa", "HUD 已暂停", "HUD 一時停止中", "HUD in pausa", "HUD pausado", "HUD gepauzeerd"]
  };
  const make = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  };
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, Math.round(n)));
  const button = (label, action, cls='') => {
    const node = make('button', cls, label);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  };
  const choose = (title, items) => {
    const label = make('label', 'ph-select', title);
    const input = make('select');
    items.forEach((text, i) => input.add(new Option(text, String(i))));
    label.append(input);
    return {label, input};
  };

  function draw(canvas, frame) {
    // At 2x resolution thin strokes and small type stay clear at high zoom.
    canvas.width = frame.width * 2;
    canvas.height = frame.height * 2;
    const g = canvas.getContext('2d');
    g.scale(2, 2);
    g.textBaseline = 'middle';
    for (const [kind, x, y, w, value, size, color, align] of frame.ops) {
      if (kind === 'r') {
        g.fillStyle = size;
        g.fillRect(x, y, w, value);
      } else {
        const cjk = document.documentElement.lang.startsWith('ja') ? '"Yu Gothic UI", Meiryo, "Noto Sans CJK JP"' : '"Microsoft YaHei UI", "Noto Sans CJK SC"';
        g.font = '600 ' + size + 'px Inter, "Segoe UI", "Segoe UI Symbol", '+ cjk + ', sans-serif';
        g.fillStyle = color;
        g.textAlign = {l:'left', r:'right', c:'center'}[align];
        g.fillText(value, x + (align === 'c' ? w/2 : align === 'r' ? w : 0), y, w);
      }
    }
  }

  window.hudPanel = function () {
    if (document.getElementById('wlPanorama')) return;
    const api = window.WL;
    const lang = window.WLLanguages.internal.indexOf(api.lang);
    const t = key => strings[key][lang < 0 ? 2 : lang];
    const local = () => api.state.local;
    const settings = {...local().settings};
    let demo = !!local().hudDemo || !api.state.room;
    let monitors = [], frame = null, drag = null, full = false, first = true;
    let queue = Promise.resolve(), timer = null, update = null, seen = null;
    let fresh = 0, bounds, postedSize = '', busy = 0;
    const controls = {};
    const panel = make('dialog');
    panel.id = 'wlPanorama';
    panel.setAttribute('aria-label', 'WARLORD · Panorama HUD');
    const header = make('div','ph-head');
    const title = make('strong', '', 'Panorama HUD');
    const tabs = make('div','ph-tabs');
    const liveTab = button(t('live'), () => select(false));
    const demoTab = button(t('demo'), () => select(true));
    liveTab.disabled = !api.state.room;
    tabs.append(liveTab, demoTab);
    const close = button('×', () => panel.close(), 'ph-close');
    close.setAttribute('aria-label', t('close'));
    close.title = t('close');
    header.append(title, tabs, close);

    const main = make('div', 'ph-main');
    const left = make('div', 'ph-left');
    const zone = make('div','ph-zone');
    const canvas = make('canvas');
    const unavailable = make('span', 'ph-placeholder', '…');
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', t('hint'));
    zone.append(canvas, unavailable);
    const dimensions = make('div','ph-dim');
    left.append(zone, dimensions, make('div','ph-tip', t('hint')));
    const form = make('div','ph-form');
    const monitor = choose(t('screen'), [t('all')]);
    const anchor = choose(t('position'), [t('bottom'), t('top')]);
    monitor.label.hidden = !local().windows;
    anchor.input.value = String(+settings.top);
    form.append(monitor.label, anchor.label);
    for (const [name, lo, hi, label, unit] of [
      ['scale',40,170,t('scale'),'%'], ['alpha',35,100,t('alpha'),'%'],
      ['x',0,65535,'X','px'], ['y',0,65535,'Y','px']]) {
      const row = make('div','ph-adjust');
      const slide = make('input'), box = make('input');
      slide.type = 'range';
      box.type = 'number';
      for (const field of [slide,box]) {
        field.min = lo; field.max = hi; field.step = '1';
        field.setAttribute('aria-label',label + ' (' + unit + ')');
      }
      slide.addEventListener('input', () => {settings[name] = +slide.value; changed()});
      box.addEventListener('change', () => {
        if (box.value !== '') settings[name] = clamp(+box.value,lo,+box.max);
        box.value = settings[name];
        changed();
      });
      box.addEventListener('keydown', e => {if (e.key === 'Enter') box.blur()});
      row.append(make('span','',label),slide,box,make('span','',unit));
      form.append(row);
      controls[name] = {slide,box};
    }
    const saveStatus = make('span','ph-save');
    saveStatus.setAttribute('role','status');
    const reset = button(t('reset'), () => {
      Object.assign(settings,{top:true,x:0,y:0,alpha:88,scale:100});
      anchor.input.value = '1';
      changed();
    });
    const mini = make('div','ph-tools');
    mini.append(reset,saveStatus);
    form.append(mini);
    main.append(left,form);
    const bar = make('div','ph-bar');
    const info = make('span','ph-info',local().windows ? '' : t('linux'));
    const large = button(t('browser'), () => {
      full = !full;
      panel.classList.toggle('ph-focus',full);
      large.textContent = t(full ? 'back' : 'browser');
      place();
      if (full) canvas.focus();
    },local().windows ? '' : 'ph-main-btn');
    const native = button(t('start'), () => {
      const stop = local().hud && !!local().hudDemo === demo;
      submit({on:!stop,nativeDemo:!stop && demo});
    },'ph-main-btn');
    native.hidden = !local().windows;
    bar.append(info, large, native);
    panel.append(header, main, bar);
    document.body.append(panel);
    panel.showModal();

    function resolution() {
      if (full) return [Math.max(1,zone.clientWidth),Math.max(1,zone.clientHeight)];
      const list = settings.monitor ? monitors.slice(settings.monitor-1,settings.monitor) : monitors;
      if (!list.length) return [screen.width || 1920,screen.height || 1080];
      return [Math.min(...list.map(m=>m[0])),Math.min(...list.map(m=>m[1]))];
    }
    function place() {
      const [w,h] = resolution();
      if (!full) {
        zone.style.aspectRatio = w + '/' + h;
        zone.style.maxWidth=Math.max(150,Math.floor((window.innerHeight*.96-211)*w/h))+'px'
      } else zone.style.maxWidth='';
      if (full) zone.style.aspectRatio = 'auto';
      if (typeof CSS!=='undefined' && !CSS.supports('aspect-ratio','16 / 9'))
        zone.style.height=full?'100%':Math.round(zone.clientWidth*h/w)+'px';
      const pref = settings.scale/100;
      const maxX = Math.max(0, w - Math.round(785*Math.min(pref,w/785,h/202)));
      const x = clamp(settings.x,0,maxX);
      const width = frame?.width || 785;
      const scale = Math.min(pref,(w-x)/width,h/202);
      const height = Math.round(202*scale);
      const maxY = Math.max(0,h-height);
      const y = clamp(settings.y,0,maxY);
      bounds = {x,y,maxX,maxY};
      // Resizing the preview or opening a smaller browser does not modify
      // the saved placement for the game monitor.
      for (const [key,{slide,box}] of Object.entries(controls)) {
        if (key === 'x' || key === 'y') slide.max = box.max = key === 'x' ? maxX : maxY;
        slide.value = bounds[key] ?? settings[key];
        if (document.activeElement !== box) box.value = slide.value;
      }
      Object.assign(canvas.style, {
        left:100*x/w+'%',top:100*(settings.top?y:maxY-y)/h+'%',
        width:100*scale*width/w+'%',height:100*height/h+'%',opacity:settings.alpha/100
      });
      dimensions.textContent = t('preview')+' · '+w+' × '+h+' · '+Math.round(scale*100)+' %';
    }

    function sync() {
      if (!panel.open) return;
      const data = api.state.panorama;
      if (data && data !== seen && data.demo === demo) {
        seen = data;
        frame = data;
        fresh = performance.now();
        if (first) {
          first = false;
          monitors = data.monitors || [];
          monitors.forEach(([w,h],i) =>
            monitor.input.add(new Option((i+1)+' · '+w+' × '+h, String(i+1))));
          monitor.input.value = String(settings.monitor <= monitors.length ? settings.monitor : 1);
          if (!monitors.length) monitor.label.hidden = true;
        }
        draw(canvas,frame);
        place();
      }
      const paused = !frame || performance.now() - fresh > 7000;
      canvas.hidden = paused;
      unavailable.hidden = !paused;
      unavailable.textContent = fresh ? t('paused') : '…';
      if (local().windows) {
        const on = local().hud;
        native.textContent = (on && local().hudDemo === demo ? t('stop') : t('start')) +
          (demo ? ' · '+t('demo') : '');
        native.classList.toggle('ph-stop',on && local().hudDemo === demo);
        info.textContent = local().hudError ? t('failed') : on ?
          '● Windows · '+t(local().hudDemo ? 'demo' : 'live') : '';
      }
      if (!first && postedSize !== resolution().join('x') && !drag && !busy) changed();
    }

    function submit(extra = {}) {
      clearTimeout(timer);
      const [width,height] = resolution();
      const request = {...settings,preview:true,demo,width,height,...extra};
      postedSize = [width,height].join('x');
      busy++;
      if ('on' in extra) native.disabled = true;
      saveStatus.textContent = '…';
      queue = queue.then(async () => {
        try {
          await api.send('hud',request);
          saveStatus.textContent = local().settingsSaved === false ? t('saveFail') : '✓ '+t('saved');
        } catch {
          saveStatus.textContent = t('failed');
          unavailable.textContent = t('failed');
        } finally {
          busy--;
          if ('on' in extra) native.disabled = false;
          sync();
        }
      });
    }
    function changed() {
      place();
      clearTimeout(timer);
      timer = setTimeout(()=>submit(),120);
    }
    function select(isDemo) {
      demo = isDemo;
      frame = null;
      liveTab.setAttribute('aria-pressed',String(!demo));
      demoTab.setAttribute('aria-pressed',String(demo));
      canvas.hidden = true;
      unavailable.hidden = false;
      place();
      submit();
    }
    monitor.input.addEventListener('change', () => {settings.monitor=+monitor.input.value;changed()});
    anchor.input.addEventListener('change', () => {settings.top=!!+anchor.input.value;changed()});
    function move(x, y) {
      settings.x = clamp(x,0,bounds.maxX);
      settings.y = clamp(y,0,bounds.maxY);
      place();
    }
    canvas.addEventListener('pointerdown', e => {
      if (e.button || !frame) return;
      drag={x:bounds.x,y:bounds.y,a:e.clientX,b:e.clientY,id:e.pointerId};
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if (!drag || drag.id !== e.pointerId) return;
      const [w,h] = resolution();
      move(drag.x+(e.clientX-drag.a)*w/zone.clientWidth,
        drag.y+(e.clientY-drag.b)*h/zone.clientHeight*(settings.top?1:-1));
    });
    for (const event of ['pointerup','pointercancel','lostpointercapture']) {
      canvas.addEventListener(event,() => {if (drag) {drag=null; submit()}});
    }
    canvas.addEventListener('keydown', e => {
      const delta = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
      if (!delta) return;
      e.preventDefault();
      const n = e.shiftKey ? 10 : 1;
      move(bounds.x+n*delta[0],bounds.y+n*delta[1]*(settings.top?1:-1));
      changed();
    });
    canvas.addEventListener('wheel',e => {
      e.preventDefault();
      settings.scale = clamp(settings.scale+(e.deltaY<0?5:-5),40,170);
      changed();
    },{passive:false});
    panel.addEventListener('keydown',e=>e.stopPropagation());
    panel.addEventListener('close', () => {
      clearInterval(update);
      clearTimeout(timer);
      window.removeEventListener('resize',changed);
      panel.remove();
      queue.then(() => api.send('hud',{...settings,preview:false})).catch(()=>{});
    },{once:true});
    window.addEventListener('resize',changed);
    update = setInterval(sync,350);
    select(demo);
  };
})();

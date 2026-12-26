// Presentation order is independent from stored command and translation indices.
(() => {
 'use strict'
 const locales=[
  ['en','English','Language'],['de','Deutsch','Sprache'],['ru','Русский','Язык'],
  ['fr','Français','Langue'],['es','Español','Idioma'],['zh','简体中文','语言'],
  ['ja','日本語','言語'],['it','Italiano','Lingua'],['pt','Português (Brasil)','Idioma'],['nl','Nederlands','Taal']
 ]
 const internal=['de','ru','en','fr','es','zh','ja','it','pt','nl']
 const get=code=>locales.find(row=>row[0]===code)||locales[0]
 const rect=(color,x=0,y=0,w=36,h=24)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+color+'"/>'
 const horizontal=(a,b,c)=>rect(a)+rect(b,0,8,36,8)+rect(c,0,16,36,8)
 const vertical=(a,b,c)=>rect(a)+rect(b,12,0,12)+rect(c,24,0,12)
 const circle=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
 const star=(x,y,r)=>'<path fill="#ffe451" transform="translate('+x+' '+y+') scale('+r/10+')" d="M0-10 2.4-3 9.5-3 3.8 1.2 5.9 8.1 0 4 -5.9 8.1 -3.8 1.2 -9.5-3 -2.4-3Z"/>'
 const flagArt={
  en:rect('#b22234')+Array.from({length:6},(_,i)=>rect('#fff',0,(i*2+1)*24/13,36,24/13)).join('')+rect('#38417f',0,0,16,13)+Array.from({length:20},(_,i)=>circle(2+3*(i%5),2+3*Math.floor(i/5),.72,'white')).join(''),
  de:horizontal('#17191a','#e22328','#ffcf28'),ru:horizontal('white','#1349c3','#e13542'),
  fr:vertical('#133d98','white','#e63748'),es:rect('#c62038')+rect('#ffcc32',0,6,36,12)+rect('#ad3533',9,10,3.8,5),
  zh:rect('#e02b26')+star(6,6,4.2)+star(12.3,1.9,1.45)+star(15.1,4.8,1.45)+star(15.1,8.4,1.45)+star(12.3,11.4,1.45),
  ja:rect('white')+circle(18,12,7,'#c40037'),it:vertical('#00925d','white','#d63842'),
  pt:rect('#009b4c')+'<path fill="#ffdf00" d="M3 12 18 2 33 12 18 22Z"/>'+circle(18,12,6.1,'#24347f')+'<path stroke="white" fill="none" stroke-width="1.25" d="M12 10q8 0 11.6 5"/>',
  nl:horizontal('#bd2538','white','#21468b')
 }
 const flag=code=>'<svg width="24" height="16" class="flag9 wlFlag" viewBox="0 0 36 24" aria-hidden="true">'+flagArt[get(code)[0]]+'</svg>'
 const current=()=>document.getElementById('lang')?.value||window.WL?.lang||'en'
 const btn=()=>document.getElementById('lang9')
 let panel=null
 function button(code){
  const [id,name,title]=get(code)
  return '<button type="button" id="lang9" data-wl-language="'+id+'" aria-label="'+title+' · '+name+'" title="'+title+' · '+name+'" aria-haspopup="menu" aria-expanded="'+!!panel+'">'+flag(id)+'<span>'+id.toUpperCase()+'</span><svg width="10" height="6" viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" stroke="currentColor" fill="none" stroke-width="1.5"/></svg></button>'
 }
 function refresh(){
  const select=document.getElementById('lang')
  if(!select)return
  if(!btn())select.insertAdjacentHTML('afterend',button(select.value))
  else if(btn().dataset.wlLanguage!==select.value)btn().outerHTML=button(select.value)
  select.hidden=true
 }
 function close(restore=false){
  if(!panel)return
  panel.remove()
  panel=null
  btn()?.setAttribute('aria-expanded','false')
  if(restore)btn()?.focus({preventScroll:true})
 }
 function position(){
  if(!panel)return
  if(!btn())return close()
  const b=btn().getBoundingClientRect()
  const gap=8,edge=10
  const top=Math.max(edge,Math.min(innerHeight-96,b.bottom+gap))
  panel.style.maxHeight=Math.max(68,innerHeight-top-edge)+'px'
  panel.style.top=top+'px'
  panel.style.left=Math.max(edge,Math.min(b.right-panel.offsetWidth,innerWidth-panel.offsetWidth-edge))+'px'
 }
 function open(){
  const [selected,,title]=get(current())
  panel=document.createElement('div')
  panel.id='wlLocaleMenu'
  panel.setAttribute('role','menu')
  panel.setAttribute('aria-label',title)
  panel.innerHTML='<div class="wlLangTitle">'+title+'</div>'+locales.map(([code,label])=>
    '<button type="button" tabindex="-1" lang="'+(code==='pt'?'pt-BR':code==='zh'?'zh-Hans':code)+'" data-pick-lang="'+code+'" role="menuitemradio" aria-checked="'+(code===selected)+'">'+flag(code)+'<span>'+label+'</span>'+
    (code===selected?'<svg width="15" height="14" viewBox="0 0 16 14" aria-hidden="true"><path d="M2 7l4 4 8-8" fill="none" stroke="currentColor" stroke-width="2"/></svg>':'')+'</button>').join('')
  document.body.appendChild(panel)
  btn().setAttribute('aria-expanded','true')
  position()
  panel.querySelector('[aria-checked=true]').focus({preventScroll:true})
  const active=panel.querySelector('[aria-checked=true]')
  if(active.offsetTop+active.offsetHeight>panel.clientHeight)panel.scrollTop=active.offsetTop-panel.clientHeight+active.offsetHeight+6
 }
 function choose(code){
  close()
  const select=document.getElementById('lang')
  if(select){select.value=code;select.dispatchEvent(new Event('change',{bubbles:true}));refresh()}
  else window.WL?.intercept('locale:'+internal.indexOf(code))
  btn()?.focus({preventScroll:true})
 }
 document.addEventListener('click',e=>{
  if(e.target.closest('#lang9')){panel?close(true):open();return}
  if(!panel)return
  const option=e.target.closest('[data-pick-lang]')
  if(option&&panel.contains(option))choose(option.dataset.pickLang)
  else if(!panel.contains(e.target))close()
 })
 document.addEventListener('keydown',e=>{
  if(!panel){
   if(e.target===btn()&&['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();open()}
   return
  }
  if(e.key==='Escape'){e.preventDefault();close(true);return}
  if(e.key==='Tab'){close(true);return}
  const keys=['ArrowDown','ArrowUp','Home','End']
  if(!keys.includes(e.key))return
  e.preventDefault()
  const items=Array.from(panel.querySelectorAll('button')),i=items.indexOf(document.activeElement)
  items[([i+1,i+items.length-1,0,items.length-1][keys.indexOf(e.key)])%items.length].focus()
 })
 window.addEventListener('resize',position)
 document.addEventListener('scroll',e=>{if(panel&&e.target!==panel)position()},true)
 window.WLLanguages={refresh,button,internal,flag,locales}
 refresh()
})()

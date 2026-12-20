/* Local editorial dashboard: independent of the advanced mode and paid services. */
(function(root){
'use strict';
const TOPICS=['science','technology','economy','initiatives'];
const rank={critical:4,high:3,medium:2,low:1};
const order=(a,b)=>(rank[b.severity]||0)-(rank[a.severity]||0)||Date.parse(b.timestamp)-Date.parse(a.timestamp);
function diverseEvents(events,limit=3){
 const out=[],used=new Set(),ids=new Set();
 const sorted=[...events].sort(order);
 for(const e of sorted){
  if(ids.has(e.id)||used.has(e.category))continue;
  out.push(e);ids.add(e.id);used.add(e.category);if(out.length===limit)return out;
 }
 for(const e of sorted){if(out.length===limit)break;if(!ids.has(e.id)){out.push(e);ids.add(e.id)}}
 return out;
}
function favoriteEvents(events,preferences,distance){
 const {regions=[],categories=[]}=preferences||{};
 if(!regions.length&&!categories.length)return [];
 return events.filter(e=>(!categories.length||categories.includes(e.category))&&(!regions.length||regions.some(p=>distance(e,p)<=700)));
}
root.SmnmCitizen=Object.freeze({TOPICS,diverseEvents,favoriteEvents});
if(typeof document==='undefined')return;
const tr=(pt,en,es)=>i18n.language==='pt-BR'?pt:i18n.language==='es'?es:en;
const label=topic=>({all:tr('Todos','All','Todos'),science:tr('Ciência','Science','Ciencia'),technology:tr('Tecnologia','Technology','Tecnología'),economy:tr('Economia','Economy','Economía'),initiatives:tr('Boas iniciativas','Positive initiatives','Buenas iniciativas')})[topic];
const make=(tag,txt='',cls='')=>{const n=document.createElement(tag);if(txt)n.textContent=txt;if(cls)n.className=cls;return n};
const button=(txt,fn)=>{const b=make('button',txt);b.type='button';b.onclick=fn;return b};
const nav=make('div','','citizen-navigation'),experience=$('.experience-bar'),discover=$('.discovery-nav');
const filters=$('#map-filters'),left=$('.left-panel'),stageHead=$('.stage-head'),stageActions=$('.stage-actions');
const panel=make('section','','citizen-only citizen-brief');panel.id='citizen-brief';
const heading=make('h2'),intro=make('p','','brief-intro'),tabs=make('div','','brief-tabs'),topics=make('div','','brief-topics'),rows=make('div','','brief-rows'),actions=make('div','','brief-actions'),note=make('p','','brief-note');
panel.append(heading,intro,tabs,topics,rows,actions,note);
$('.right-panel').prepend(panel);
const mapTemperature=button('',()=>{const input=$('#temperature-toggle');input.checked=!input.checked;input.dispatchEvent(new Event('change',{bubbles:true}));syncTemperature()});
mapTemperature.id='citizen-temperature';mapTemperature.className='citizen-only';$('#map-tools').append(mapTemperature);
const mapPriority=button('',()=>{const input=$('#priority-toggle');input.checked=!input.checked;input.dispatchEvent(new Event('change',{bubbles:true}));syncTemperature()});
mapPriority.id='citizen-priority';mapPriority.className='citizen-only';$('#map-tools').append(mapPriority);
const about=button('',()=>$('#about-button').click());about.id='citizen-about';about.className='citizen-only';document.querySelector('footer').append(about);
let tab='brief',topic='all';
try{const saved=localStorage.getItem('smnm-citizen-topic');if(TOPICS.includes(saved))topic=saved;}catch{}
function syncTemperature(){
 mapTemperature.textContent=tr('Temperatura','Temperature','Temperatura');mapTemperature.setAttribute('aria-pressed',String(state.showTemperature));
 mapPriority.textContent=tr('Prioridade alta','High priority','Alta prioridad');mapPriority.setAttribute('aria-pressed',String(state.priority));
 about.textContent=tr('Sobre','About','Acerca de');
}
function reflow(){
 if(citizenMode()){
  if(!nav.isConnected)experience.before(nav);
  nav.append(discover,experience);
  if(filters.parentNode!==stageHead)stageActions.before(filters);
 }else{
  if(nav.isConnected){nav.before(experience,discover);nav.remove()}
  if(filters.parentNode!==left)left.querySelector('.manifesto').after(filters);
 }
 document.body.classList.add('citizen-ready');syncTemperature();
 requestAnimationFrame(()=>{if(map)map.invalidateSize();if(globe)resizeGlobe();});
}
function eventRow(e){
 const row=button('',()=>selectEvent(e.id));row.className='brief-row';
 const icon=make('span');icon.innerHTML=symbolMarkup(symbolKind(e),severityColors[e.severity]);
 const text=make('div');text.append(make('strong',displayEventTitle(e)),make('small',[e.location,e.source,fmtTime(e.timestamp)].filter(Boolean).join(' · ')));
 row.append(icon,text);return row;
}
function articleRow(a){
 const row=button('',()=>openNewsPreview(a));row.className='brief-row';
 const text=make('div');text.append(make('strong',a.title),make('small',[a.domain||a.source||t('news.source'),fmtTime(a.seendate||a.published),a.brState].filter(Boolean).join(' · ')));
 row.append(make('i','','brief-dot'),text);return row;
}
function btnChoice(text,active,fn){const b=button(text,fn);b.setAttribute('aria-pressed',String(active));return b;}
function readBrief(items){
 const utterance=items.map(x=>x.event?displayEventTitle(x.item)+'. '+x.item.location+'. '+x.item.source:x.item.title+'. '+(x.item.domain||t('news.source'))).join('. ');
 if(!utterance)return;
 const listen=actions.querySelector('#citizen-listen');
 readExperienceSpeech(listen,note,utterance,i18n.language,'mode.listen');
}
function render(){
 if(!citizenMode())return;
 if(experienceSpeech?.button?.id==='citizen-listen')stopExperienceSpeech();
 heading.textContent=tr('O mundo em foco','World in focus','El mundo en foco');
 intro.textContent=tr('Seleção das últimas 24 horas','Selected from the last 24 hours','Selección de las últimas 24 horas');
 tabs.replaceChildren(...[['brief',tr('Destaques','Highlights','Destacados')],['mine',tr('Meu mundo','My world','Mi mundo')],['topics',tr('Temas','Topics','Temas')]].map(([key,l])=>btnChoice(l,tab===key,()=>{tab=key;render();tabs.querySelector('[aria-pressed=true]')?.focus()})));
 topics.replaceChildren();rows.replaceChildren();actions.replaceChildren();note.textContent='';
 const events=SmnmDiscovery.recentEvents(state.events),articles=SmnmDiscovery.uniqueArticles([...(state.news||[]),...(state.conflictNews||[]),...(state.snapshot?.brazilNews||[])]).filter(a=>a.language===i18n.language||(i18n.language==='pt-BR'&&a.brState));
 const editorial=SmnmDiscovery.uniqueArticles(state.snapshot?.editorialNews||[]).filter(a=>a.language===i18n.language&&TOPICS.includes(a.editorialTopic));
 let cards=[];
 if(tab==='brief'){
  const selected=diverseEvents(events,3), headlines=SmnmDiscovery.uniqueArticles([...editorial,...articles]).slice(0,3);
  cards=[...selected.map(item=>({item,event:true})),...headlines.map(item=>({item,event:false}))];
  // Alternate one headline and one environmental occurrence where sources are available.
  cards=[];for(let i=0;i<Math.max(selected.length,headlines.length);i++){if(headlines[i])cards.push({item:headlines[i],event:false});if(selected[i])cards.push({item:selected[i],event:true});}
  actions.append(button(tr('Ver boletim','Full briefing','Ver boletín'),()=>openDiscovery('today')));
 }else if(tab==='mine'){
  cards=diverseEvents(favoriteEvents(events,state.myWorld,SmnmDiscovery.distance),5).map(item=>({item,event:true}));
  actions.append(button(tr('Escolher regiões e alertas','Choose regions and alerts','Elegir regiones y alertas'),()=>$('#my-world-button').click()));
  note.textContent=tr('Alertas do navegador exigem permissão e o site aberto. Preferências só neste dispositivo.','Browser alerts require permission and an open site. Preferences stay on this device.','Las alertas requieren permiso y el sitio abierto. Preferencias en este dispositivo.');
 }else{
  topics.replaceChildren(...['all',...TOPICS].map(k=>btnChoice(label(k),topic===k,()=>{topic=k;try{localStorage.setItem('smnm-citizen-topic',topic)}catch{}render();topics.querySelector('[aria-pressed=true]')?.focus()})));
  cards=editorial.filter(a=>topic==='all'||a.editorialTopic===topic).slice(0,6).map(item=>({item,event:false}));
  note.textContent=tr('Manchetes agrupadas pela consulta RSS, não verificadas independentemente.','Headlines grouped by RSS query, not independently verified.','Titulares agrupados por consulta RSS, no verificados independientemente.');
 }
 for(const c of cards)rows.append(c.event?eventRow(c.item):articleRow(c.item));
 if(!cards.length)rows.append(make('p',tab==='mine'&&!state.myWorld.regions.length&&!state.myWorld.categories.length?tr('Escolha o que deseja acompanhar.','Choose what you want to follow.','Elige lo que deseas seguir.'):tab==='topics'&&!state.snapshot?.editorialNewsSources?tr('Aguardando a primeira coleta de notícias temáticas.','Waiting for the first thematic news collection.','Esperando la primera colección de noticias temáticas.'):tr('Nenhum registro disponível nesta seleção.','No records available in this selection.','No registros disponibles en esta selección.'),'brief-empty'));
 if(cards.length&&tab!=='topics'){
  const b=button(tr('Ouvir','Listen','Escuchar'),()=>readBrief(cards));b.id='citizen-listen';actions.append(b);
 }
}
$('#temperature-toggle').addEventListener('change',syncTemperature);
$('#priority-toggle').addEventListener('change',syncTemperature);
for(const event of ['smnm-world','smnm-bulletin','languagechange'])window.addEventListener(event,()=>{syncTemperature();render()});
new MutationObserver(()=>{reflow();render()}).observe(document.body,{attributes:true,attributeFilter:['data-experience']});
$('#my-world-dialog').addEventListener('close',()=>render());
reflow();render();
})(globalThis);

/* SMNM — daily edition. Times in the edition follow the device clock. */
(()=>{
'use strict';
const el=discoveryText, d=discovery, lang=()=>window.i18n.language;
const tr=(pt,en,es)=>lang()==='pt-BR'?pt:lang()==='es'?es:en;
const ui=(tag,id,cls)=>{const n=el(tag,'',cls);if(id)n.id=id;return n};
const bar=()=>ui('div','','daily-tools');
function button(text,fn){const b=el('button',text);b.type='button';b.onclick=fn;return b}
const track=smnmTrack;
const features={'map-pan':'map_pan','map-expand':'map_expand','map-lite':'map_lite','world-lead':'headline','event-share-button':'share_event','news-preview-link':'news_source','event-detail-link':'event_source','spot-link':'event_source','shared-event-source':'event_source','discover-today':'today','discover-near':'nearby','discover-search':'search','discover-listen':'audio','citizen-mode':'citizen','advanced-mode':'advanced','camera-link':'cameras','iss-stage-button':'iss','regions-button':'regions','my-world-button':'favorites','view-button':'view_switch'};
document.addEventListener('click',e=>{
 const id=e.target.closest('button,a')?.id;
 if(Object.hasOwn(features,id))track(features[id]);
},true);
for(const type of ['event','news','conflict']){
 const dialog=$('#'+type+'-dialog');
 new MutationObserver(()=>{if(dialog.open)track(type+'_open')}).observe(dialog,{attributes:true,attributeFilter:['open']});
}
$('#map-filters')?.addEventListener('change',()=>track('map_filter'));
const local=$('#daily-local');
try{local.checked=localStorage.getItem('smnm-local')==='1'}catch{}
local.onchange=()=>{try{localStorage.setItem('smnm-local',local.checked?'1':'0')}catch{}};
const title=r=>r.event?displayEventTitle(r.item):r.item.title;
const meta=r=>[r.event?r.item.location:r.item.brState,r.item.domain||r.item.source].filter(Boolean).join(' · ');
const stamp=r=>Date.parse(r.timestamp||r.seendate||r.published);
const localTime=ms=>new Date(ms).toLocaleString(window.i18n.locale(),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:false,timeZoneName:'short'});
const fullTime=ms=>new Date(ms).toLocaleString(window.i18n.locale(),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:false,timeZoneName:'short'});
const rowsFor=mode=>SmnmDiscovery.edition(state,lang(),mode);
const panel=d('today-panel'),list=d('today-list'),intro=panel.querySelector('[data-i18n="discover.intro"]');
const tabs=bar(),summary=ui('div','daily-summary'),actions=bar(),count=ui('span','daily-count');
const audio=panel.querySelector('.reading-actions'),transcript=panel.querySelector('details');
intro.before(tabs,summary);intro.after(actions);
let mode='day',version=0;
const visitStart=Date.now();
let priorVisit=0;
try{
 priorVisit=Number(localStorage.getItem('smnm-last-visit'))||0;
 localStorage.setItem('smnm-last-visit',String(visitStart));
}catch{}
function topFive(edition){
 const pick=SmnmDiscovery.highlights(edition.input);
 const pool=[pick.events[0],pick.world[0],pick.brazil[0],pick.events[1],pick.world[1],...edition.rows.map(r=>r.item)];
 const byItem=new Map(edition.rows.map(r=>[r.item,r]));
 return [...new Set(pool)].filter(item=>byItem.has(item)).slice(0,5).map(item=>byItem.get(item));
}
function labels(){
 local.nextElementSibling.textContent=tr('Limitar alertas críticos às regiões favoritas (raio de 700 km) e categorias escolhidas. Sem região, nenhum alerta. Ative os alertas no navegador e mantenha o site aberto.','Limit critical alerts to favorite regions (700 km radius) and selected categories. No region means no alerts. Enable browser alerts and keep the site open.','Limitar alertas críticos a regiones favoritas (radio de 700 km) y categorías elegidas. Sin región no hay alertas. Activa las alertas y mantén el sitio abierto.');
 d('today').append(count);
 updateCount();
}
const lead=button('',()=>{
 const row=rowsFor('day').rows.find(r=>r.item===leadItem||(r.item.id&&r.item.id===leadItem?.id)||(r.item.url&&r.item.url===leadItem?.url));
 if(!row){updateCount();return}
 if(row.event)discoveryOpenEvent(row.item);
 else discoveryOpenArticle(row.item);
});
lead.id='world-lead';
const leadTitle=el('strong',''),leadMeta=el('small',''),leadAction=el('span','');
lead.append(leadTitle,leadMeta,leadAction);
const leadSection=ui('section','world-lead-section','feed-card'),leadPause=button('',()=>{leadPaused=!leadPaused;pauseLabel();if(!leadPaused)updateCount();});
leadPause.id='world-lead-pause';leadSection.append(lead,leadPause);$('#spotlight').before(leadSection);
let leadItem=null,leadPaused=false;
function pauseLabel(){leadPause.textContent=leadPaused?tr('Retomar destaque','Resume headline','Reanudar destacado'):tr('Pausar destaque','Pause headline','Pausar destacado');leadPause.setAttribute('aria-pressed',String(leadPaused));}
pauseLabel();window.addEventListener('languagechange',pauseLabel);
function showLead(row){
 leadItem=row?.item||null;
 lead.disabled=!row;
 if(!row){
  leadTitle.textContent=state.updatedAt?tr('Sem registros disponíveis nas últimas 24 h','No records available in the last 24h','Sin registros disponibles en las últimas 24 h'):t('sources.loading');
  leadMeta.textContent=tr('Explore o mapa ou busque um lugar.','Explore the map or search for a place.','Explora el mapa o busca un lugar.');
  leadAction.textContent='';
  return;
 }
 const item=row.item;
 leadTitle.textContent=title(row);
 leadMeta.textContent=[fullTime(Date.parse(row.event?item.timestamp:item.seendate||item.published)),item.domain||item.source,row.event?item.location:item.brState].filter(Boolean).join(' · ');
 leadAction.textContent=tr('Ver detalhes','View details','Ver detalles')+' →';
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateCount()});
setInterval(()=>{if(!document.hidden&&leadItem)updateCount()},60000);
function updateCount(){
 const {rows}=rowsFor('day'),n=rows.length;
 if(!leadPaused)showLead(rows[0]);
 count.textContent=state.worldPhase==='loading'||!state.updatedAt?'':n?'· '+n+(state.worldPhase==='partial'?'*':''):'';
 if(!state.updatedAt&&!n)return;
 if(d('dialog').open&&discoveryTab==='today'&&list.dataset.waiting==='yes'&&(n||state.updatedAt))render(mode);
}
labels();window.addEventListener('languagechange',labels);window.addEventListener('smnm-world',updateCount);window.addEventListener('smnm-bulletin',updateCount);
window.smnmDaily=()=>{const h=new Date().getHours();render(h>=5&&h<11&&rowsFor('night').rows.length?'night':'day')};
function render(key){
 stopExperienceSpeech();mode=key;version++;
 const edition=rowsFor(key);
 const {from,until,input}=edition;
 const rows=key==='five'?topFive(edition):key==='since'?edition.rows.filter(r=>stamp(r.item)>priorVisit):edition.rows;
 const night=key==='night',brief=night||key==='day';
 const opts=[['day',tr('Destaques','Highlights','Destacados')],['night',tr('Madrugada','Overnight','Madrugada')],['timeline',tr('Linha do tempo','Timeline','Cronología')],['weather',tr('Comparar clima','Compare weather','Comparar clima')],['sources',tr('Fontes','Sources','Fuentes')]];
 opts.splice(1,0,['five',tr('Top 5','Top 5','Top 5')]);
 if(priorVisit>0&&priorVisit<visitStart)opts.splice(2,0,['since',tr('Desde sua visita','Since your visit','Desde tu visita')]);
 tabs.replaceChildren(...opts.map(([k,name])=>{
 const b=button(name,()=>{render(k);tabs.querySelector('[aria-pressed=true]').focus();track(k)});
 b.dataset.edition=k;b.setAttribute('aria-pressed',k===key);return b;
 }));
 list.replaceChildren();list.dataset.waiting=(!state.updatedAt||!rows.length)&&!['weather','sources'].includes(key)?'yes':'no';
 summary.replaceChildren();actions.replaceChildren();transcript.open=false;
 for(const n of [audio,transcript,intro])n.style.display=brief?'':'none';
 if(key==='weather'){compare();return}
 if(key==='sources'){sources();return}
 const published=state.sources.get('snapshot');
 if(published&&(!published.ok||sourceFreshness(published).stale)){
  summary.append(el('small',tr('Coleta de notícias atrasada','News update delayed','Actualización de noticias demorada')+' · '+(published.publishedAt?fullTime(Date.parse(published.publishedAt)):t('discover.empty'))));
 }
 const headline=key==='since'?tr('Desde sua visita · até 24 h','Since your visit · up to 24h','Desde tu visita · hasta 24 h'):night?tr('O mundo enquanto você dormia','While you slept','El mundo mientras dormías'):tr('Últimas 24 horas','Last 24 hours','Últimas 24 horas');
 summary.append(el('strong',headline),el('span',fullTime(key==='since'?Math.max(priorVisit,from):from)+' — '+fullTime(until)+' · '+tr('hora local','local time','hora local')));
 if(rows.length){
  if(key!=='five'&&key!=='since'){
  const bins=Array(12).fill(0);
  for(const r of rows)bins[Math.min(11,Math.floor(12*(stamp(r.item)-from)/Math.max(1,until-from)))]++;
  const chart=ui('div','','daily-chart');chart.setAttribute('aria-hidden','true');
  for(const n of bins){const i=ui('i');i.style.height=100*n/Math.max(...bins)+'%';i.style.opacity=n?'1':'.18';chart.append(i)}
  summary.append(chart,el('small',input.events.length+' '+tr('ocorrências','events','eventos')+' · '+(rows.length-input.events.length)+' '+tr('manchetes','headlines','titulares')+' · '+tr('registros disponíveis por intervalo','available records per interval','registros disponibles por intervalo')));
  }
  if(key!=='five'&&key!=='since')actions.append(button(tr('Modo TV','TV mode','Modo TV'),()=>showTV(key)));
  actions.append(button(tr('Surpreenda-me','Surprise me','Sorpréndeme'),()=>{
    const live=new Set(rowsFor(key).rows.map(r=>r.item));
    const pool=rows.filter(r=>live.has(r.item));
    if(!pool.length)return render(key);
    const r=pool[Math.floor(Math.random()*pool.length)];
    if(r.event)discoveryOpenEvent(r.item);else discoveryOpenArticle(r.item);
  }));
 }
 actions.append(button(t('discover.near'),()=>openDiscovery('near')),button(tr('Atualizar lista','Refresh list','Actualizar lista'),()=>render(key)));
 if(!rows.length){for(const n of [audio,transcript,intro])n.style.display='none';list.append(el('p',state.updatedAt?t('discover.empty'):t('sources.loading')));return}
 if(brief){
  discoveryToday(input,night?headline+'. ':'');
  if(night)intro.style.display='none'
  return;
 }
 let shown=0;
 const more=button(tr('Mostrar mais','Show more','Mostrar más'),append);
 function append(){
  more.remove();
  for(const r of rows.slice(shown,shown+15)){
   const group=ui('div','','daily-time'),time=el('time',fullTime(stamp(r.item)));
   time.dateTime=new Date(stamp(r.item)).toISOString();
   group.append(time,r.event?discoveryEvent(r.item):discoveryArticle(r.item));list.append(group);shown++;
  }
  if(shown<rows.length)list.append(more);
 }
 append();
}
function sources(){
 summary.append(el('strong',tr('Estado das fontes','Source status','Estado de las fuentes')),tr('A disponibilidade indica resposta técnica, sem validar o conteúdo das notícias.','Availability indicates a technical response, not fact checking.','La disponibilidad indica una respuesta técnica, sin verificar las noticias.'));
 if(!state.sources.size)list.append(el('p',t('sources.loading')));
 for(const s of state.sources.values()){
  const fresh=sourceFreshness(s);
  const flag=!s.ok?tr('Indisponível','Unavailable','No disponible'):fresh.stale?tr('Desatualizada','Stale','Desactualizada'):tr('Disponível','Available','Disponible');
  const line=ui('div','','daily-time');line.append(el('strong',s.label+' · '+flag),el('p',fresh.text));list.append(line);
 }
}
function showTV(key){
 track('tv');
 const tv=ui('dialog','daily-tv'),head=el('p',''),story=el('h2',''),sub=el('p',''),controls=bar();
 let idx=0,paused=false;
 function draw(){
  const {rows}=rowsFor(key);
  if(!rows.length){tv.close();return}
  idx%=rows.length;const r=rows[idx];
  head.textContent='SMNM   /   '+localTime(Date.now())+'   ·   '+(idx+1)+' / '+rows.length;
  story.textContent=title(r);sub.textContent=meta(r)+'  ·  '+fullTime(stamp(r.item));
 }
 const pause=button('',()=>{paused=!paused;pause.textContent=paused?tr('Continuar','Resume','Continuar'):tr('Pausar','Pause','Pausar')});
 pause.textContent=tr('Pausar','Pause','Pausar');
 controls.append(pause,button(tr('Próximo','Next','Siguiente'),()=>{idx++;draw()}),button(t('mode.close'),()=>tv.close()));
 tv.append(head,story,sub,controls);document.body.append(tv);tv.showModal();
 const timer=setInterval(()=>{if(!paused&&!document.hidden){idx++;draw()}},12000);
 tv.onclose=()=>{clearInterval(timer);tv.remove()};draw();
}
async function compare(){
 const token=version;
 summary.append(el('strong',tr('Tempo agora','Current weather','Tiempo actual')),tr('Municípios brasileiros e centros regionais mundiais. Dados do Open-Meteo.','Brazilian cities and regional centers worldwide. Data from Open-Meteo.','Municipios de Brasil y centros regionales mundiales. Datos de Open-Meteo.'));
 const form=ui('form','','daily-tools'),out=ui('div','','daily-weather'),status=el('p',t('sources.loading'));status.role='status';
 list.append(form,status,out);
 const places=await discoveryPlaces();if(token!==version)return;
 if(!places.length){status.textContent=t('discover.dataLimited');return}
 status.textContent='';
 const inputs=[1,2].map(i=>{
  const label=el('label',tr('Local','Place','Lugar')+' '+i),field=ui('input'),options=ui('datalist','daily-options-'+i);
  field.type='search';field.required=true;field.maxLength=100;field.autocomplete='off';field.setAttribute('list',options.id);
  field.oninput=()=>{const hits=field.value.trim().length<2?[]:SmnmDiscovery.rankMatches(places,field.value,p=>[p.name,p.uf,p.country],12);options.replaceChildren(...hits.map(p=>new Option(discoveryPlaceName(p),discoveryPlaceName(p))))};
  label.append(field,options);form.append(label);return field;
 });
 const run=el('button',tr('Comparar','Compare','Comparar'));run.type='submit';form.append(run);
 form.onsubmit=async e=>{
  e.preventDefault();out.replaceChildren();
  const pair=inputs.map(f=>{const matches=places.filter(p=>SmnmDiscovery.norm(discoveryPlaceName(p))===SmnmDiscovery.norm(f.value));return matches.length===1?matches[0]:null});
  if(!pair.every(Boolean)||pair[0]===pair[1]){status.textContent=tr('Escolha dois locais diferentes nas sugestões.','Choose two different suggestions.','Elige dos lugares distintos de las sugerencias.');return}
  run.disabled=true;status.textContent=t('sources.loading');track('compare');
  const res=await Promise.allSettled(pair.map(async p=>{
   const u=new URL(API.weather);
   u.search=new URLSearchParams({latitude:p.lat,longitude:p.lon,current:'temperature_2m,relative_humidity_2m,wind_speed_10m',timeformat:'unixtime'});
   const c=(await json(u,10000)).current;
   if(!Number.isFinite(c?.temperature_2m)||!Number.isFinite(c.time)||Math.abs(Date.now()-c.time*1000)>7200000)throw Error();
   return c;
  }));
  if(token!==version)return;
  run.disabled=false;status.textContent='';
  res.forEach(({value:c},i)=>{
   const box=ui('section');box.append(el('h3',discoveryPlaceName(pair[i])));out.append(box);
   if(!c){box.append(el('p',tr('Dados indisponíveis','Data unavailable','Datos no disponibles')));return}
   box.append(el('strong',c.temperature_2m+' °C'),el('p',tr('Umidade','Humidity','Humedad')+' '+(c.relative_humidity_2m??'—')+'% · '+tr('Vento','Wind','Viento')+' '+(c.wind_speed_10m??'—')+' km/h'),el('small',fullTime(c.time*1000)));
  });
 };
}
function cardFile(r){
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1350;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#06141d';ctx.fillRect(0,0,1080,1350);
 ctx.strokeStyle='#10343d';ctx.lineWidth=2;
 for(let i=1;i<9;i++){ctx.beginPath();ctx.arc(948,95,i*57,0,Math.PI*2);ctx.stroke()}
 function line(text,y,size,color){ctx.fillStyle=color;ctx.font='bold '+size+'px system-ui';ctx.fillText(text,74,y,930)}
 line('SMNM    /    SEU MUNDO NESTE MOMENTO',112,33,'#65e6d9');
 line(fmtTime(stamp(r.item),true),284,40,'#c7ff4a');
 const words=title(r).split(/\s+/);let row='',y=440;
 ctx.font='bold 64px system-ui';
 for(const word of words){
  if(row&&ctx.measureText(row+' '+word).width>920){
   if(y>=920){row+='…';break}line(row,y,64,'#f3faf9');row='';y+=82;
  }
  row+=(row?' ':'')+word;
 }
 line(row,y,64,'#f3faf9');line(meta(r),1110,38,'#65e6d9');
 line('vdmtx.github.io/seu-mundo-neste-momento/',1250,32,'#e3eeed');
 return new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
}
window.smnmCard=(item,event)=>{
 const id=event?'event':'news',dialog=$('#'+id+'-dialog'),r={item,event};
 dialog.querySelector('.daily-tools')?.remove();
 const tools=bar(),feedback=el('span','');feedback.role='status';
 const share=button(tr('Compartilhar card','Share card','Compartir tarjeta'),async()=>{
  track('share_card');share.disabled=true;
  try{
   const blob=await cardFile(r);if(!blob)throw Error();
   const file=new File([blob],'SMNM.png',{type:'image/png'});
   if(navigator.canShare?.({files:[file]})&&navigator.share){
    try{await navigator.share({files:[file],text:title(r)+' '+safeUrl(item.url)+(event?' '+smnmShareURL(item.id):'')});return}catch(e){if(e.name==='AbortError')return}
   }
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }catch{feedback.textContent=tr('Não foi possível gerar o card.','Could not create card.','No se pudo crear la tarjeta.')}
  finally{share.disabled=false}
 });
 const link=event&&state.events.some(e=>e.id===item.id)?smnmShareURL(item.id):safeUrl(item.url);
 if(link!=='#')tools.append(button(tr('Compartilhar link','Share link','Compartir enlace'),async()=>{
  track(event?'share_event':'share_news');
  try{
   if(navigator.share)await navigator.share({title:title(r),text:title(r),url:link});
   else{await navigator.clipboard.writeText(link);track('share_copied');feedback.textContent=tr('Link copiado','Link copied','Enlace copiado')}
  }catch(e){if(e.name!=='AbortError')feedback.textContent=link}
 }));
 tools.append(share);
 if(event&&item.source!=='COBERTURA JORNALÍSTICA MULTIFONTE'&&SmnmDiscovery.coordinate(item))tools.append(button(tr('Ver no mapa','Show on map','Ver en mapa'),()=>{
  track('show_map');dialog.close();window.dispatchEvent(new Event('smnm-show-map'));if(d('dialog').open)closeDiscovery();
  focusCoordinate(item.lat,item.lon,1.6);$('.stage').scrollIntoView({block:'center'});
 }));
 tools.append(feedback);dialog.querySelector('.reading-actions').after(tools);
};
const install=button('',()=>document.getElementById('plan-open').click());
function installLabel(){install.textContent=tr('Aplicativo e versões','App and editions','Aplicación y versiones')}
installLabel();window.addEventListener('languagechange',installLabel);
install.id='daily-install';panel.append(install);
})();

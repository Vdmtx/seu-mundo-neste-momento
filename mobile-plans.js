/* One install, two local previews. This flag never grants paid access. */
(()=>{
 'use strict';
 const tr=(pt,en,es)=>i18n.language==='pt-BR'?pt:i18n.language==='es'?es:en;
 const node=(tag,text='',cls='')=>discoveryText(tag,text,cls);
 const id=(tag,key)=>{const n=node(tag);n.id=key;return n};
 const btn=(text,fn,key)=>{const b=node('button',text);b.type='button';b.onclick=fn;if(key)b.id=key;return b};
 const get=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('smnm41-'+key))??fallback}catch{return fallback}};
 let saved=true;
 function put(key,value){try{localStorage.setItem('smnm41-'+key,JSON.stringify(value))}catch{saved=false}}
 const requested=new URL(location.href).searchParams.get('versao');
 const direct=['gratis','pro'].includes(requested);
 let pro=direct?requested==='pro':get('edition','gratis')==='pro';
 if(direct)put('edition',requested);
 const list=k=>{const a=get(k,[]);return Array.isArray(a)?a:[]};
 let places=list('places').filter(p=>p&&typeof p.name==='string'&&SmnmDiscovery.coordinate(p)).slice(0,3);
 let radius=Number(get('radius',300));if(![100,300,700].includes(radius))radius=300;
 const day=86400000;
 let historyRows=list('history').filter(h=>Number.isFinite(h?.at)&&h.at<=Date.now()&&h.at>Date.now()-30*day&&Number.isInteger(h.total)&&Number.isInteger(h.high)).slice(0,30);
 const dayKey=at=>new Date(at).toDateString();
 const time=at=>new Date(at).toLocaleString(i18n.locale(),{dateStyle:'short',timeStyle:'short'});
 const free=()=>tr('Grátis','Free','Gratis');
 const demo=()=>tr('PRO · teste','PRO · demo','PRO · prueba');
 const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 const opener=$('#plan-open'),dialog=id('dialog','plan-dialog'),header=node('header'),body=id('div','plan-body');
 const heading=id('h2','plan-title'),close=btn('',()=>dialog.close(),'plan-close');
 dialog.setAttribute('aria-labelledby',heading.id);
 header.append(heading,close);dialog.append(header,body);document.body.append(dialog);
 function label(){
  opener.textContent=(pro?demo():free())+' ▾';
  opener.title=tr('Aplicativo e versões','App and editions','Aplicación y versiones');
  heading.textContent=tr('SMNM no celular','SMNM mobile','SMNM móvil');
  close.textContent=t('mode.close');
  document.body.dataset.edition=pro?'pro':'gratis';
 }
 function records(){
  return SmnmDiscovery.recentEvents(state.events).filter(e=>Date.parse(e.timestamp)<=Date.now());
 }
 function nearby(events,p){
  return events.map(e=>({e,km:SmnmDiscovery.distance(e,p)})).filter(r=>r.km<=radius).sort((a,b)=>a.km-b.km);
 }
 const priority=e=>['critical','high'].includes(e.severity);
 function remember(){
  if(!pro||!state.updatedAt)return;
  const events=records(),at=Date.now();
  if(!events.length)return;
  historyRows=[{at,total:events.length,high:events.filter(priority).length},...historyRows.filter(h=>h.at>at-30*day&&dayKey(h.at)!==dayKey(at))].slice(0,30);
  put('history',historyRows);
 }
 function select(value){
  pro=value;put('edition',pro?'pro':'gratis');
  // Reopening a shortcut must not undo a switch on refresh.
  const url=new URL(location.href);url.searchParams.delete('versao');
  history.replaceState(null,'',url);
  remember();label();render();body.scrollTop=0;
  $('#plan-'+(pro?'pro':'free')).focus();
 }
 function installation(){
  const box=id('div','plan-install-box');
  const refresh=()=>{
   box.replaceChildren();
   if(installed()){box.append(node('small',tr('Aplicativo em uso','Running as an app','Aplicación en uso')));return}
   if(window.smnmInstallPrompt){
    const install=btn(tr('Instalar SMNM','Install SMNM','Instalar SMNM'),async()=>{
     const prompt=window.smnmInstallPrompt;
     if(!prompt)return;
     window.smnmInstallPrompt=null;install.disabled=true;
     try{await prompt.prompt();await prompt.userChoice}catch{}finally{refresh()}
    },'plan-install');
    install.className='install';box.append(install);
   }else{
    const help=node('details');
    help.append(node('summary',tr('Como instalar no celular','How to install on mobile','Cómo instalar en el móvil')),
     node('p',tr('No navegador, abra o menu ou Compartilhar. Procure “Instalar aplicativo” ou “Adicionar à tela inicial”. Se a opção não aparecer, use o site diretamente.','Open the browser menu or Share. Look for Install app or Add to Home Screen. If unavailable, use the site directly.','Abre el menú del navegador o Compartir. Busca Instalar aplicación o Añadir a pantalla de inicio. Si no aparece, usa el sitio.')));
    box.append(help);
   }
  };
  refresh();return box;
 }
 function refreshInstall(){const box=$('#plan-install-box');if(box)box.replaceWith(installation())}
 window.addEventListener('smnm-install-ready',refreshInstall);
 window.addEventListener('appinstalled',()=>{window.smnmInstallPrompt=null;refreshInstall()});
 function render(){
  const tabs=node('div','','plan-tabs');
  const a=btn(free(),()=>select(false),'plan-free'),b=btn(demo(),()=>select(true),'plan-pro');
  a.setAttribute('aria-pressed',!pro);b.setAttribute('aria-pressed',pro);tabs.append(a,b);
  body.replaceChildren(tabs,node('p',tr('Uma instalação, duas versões. Teste sem cadastro ou cobrança.','One install, two editions. No sign-up or payment.','Una instalación, dos versiones. Prueba sin registro ni cobro.')),installation());
  if(!saved)body.append(node('p',tr('Armazenamento indisponível. As escolhas valem nesta sessão.','Storage unavailable. Session only.','Sin almacenamiento. Solo esta sesión.')));
  if(!pro){
   const box=node('div','','plan-box');
   box.append(node('strong',tr('Acesso gratuito','Free access','Acceso gratuito')),node('p',tr('Mapas 2D e 3D, manchetes, entorno, clima e boletim das últimas 24 horas.','2D and 3D maps, headlines, nearby events, weather and a 24-hour briefing.','Mapas 2D y 3D, titulares, entorno, clima y boletín de 24 horas.')));
   body.append(box,node('p',tr('Experimente PRO para acompanhar três locais, consultar seu histórico e imprimir um relatório.','Try PRO to monitor three places, review your history and print a report.','Prueba PRO para seguir tres lugares, consultar el historial e imprimir un informe.')));
  }else dashboard();
  const row=node('div','','plan-row');
  row.append(btn(tr('Abrir mapa','Open map','Abrir mapa'),()=>{dialog.close();if(discovery('dialog').open)closeDiscovery();$('.stage').scrollIntoView({block:'center'})},'plan-map'),
   btn(t('discover.today'),()=>{dialog.close();openDiscovery('today')},'plan-today'));
  body.append(row);
 }
 const regionLabel=()=>tr('Locais monitorados','Monitored places','Lugares monitoreados');
 const summaryText=(total,high)=>tr(total+' ocorrências · '+high+' de prioridade alta ou crítica',total+' events · '+high+' high or critical',total+' eventos · '+high+' de prioridad alta o crítica');
 const historyNote=()=>tr('Última leitura global de cada dia com dados, por até 30 dias neste navegador. O registro começa ao usar a PRO e só funciona com o site aberto.','Last global reading per active day, up to 30 days in this browser. Starts with PRO and runs only with the site open.','Última lectura global de cada día con datos, hasta 30 días en este navegador. Empieza al usar PRO y solo funciona con el sitio abierto.');
 function dashboard(){
  const info=id('div','plan-stats');info.className='plan-box';info.role='status';
  const controls=node('div','','plan-row'),range=id('select','plan-radius');
  range.setAttribute('aria-label',t('discover.radius'));
  for(const n of [100,300,700])range.append(new Option(n+' km',n,false,n===radius));
  range.onchange=()=>{radius=Number(range.value);put('radius',radius);update()};
  controls.append(node('h3',regionLabel()),range);
  const field=id('input','plan-query');field.type='search';field.autocomplete='off';field.maxLength=80;
  field.placeholder=tr('Cidade brasileira ou região','Brazilian city or region','Ciudad brasileña o región');field.setAttribute('aria-label',field.placeholder);
  const results=id('div','plan-results');results.className='plan-list';
  field.oninput=async()=>{
   const q=field.value.trim();results.replaceChildren();if(q.length<2)return;
   results.append(node('small',t('sources.loading')));
   const all=await discoveryPlaces();if(!field.isConnected||field.value.trim()!==q)return;
   const hits=SmnmDiscovery.rankMatches(all.filter(p=>!places.some(x=>x.id===p.id)),q,p=>[p.name,p.country,p.uf||''],6);
   results.replaceChildren();
   if(!hits.length)results.append(node('small',all.length?t('myWorld.noResults'):t('discover.dataLimited')));
   for(const p of hits)results.append(btn('+ '+discoveryPlaceName(p),()=>{
    if(places.length>=3||places.some(x=>x.id===p.id))return;
    const {id,name,lat,lon,uf,country}=p;places.push({id,name,lat,lon,uf,country});
    put('places',places);field.value='';results.replaceChildren();update();
   }));
  };
  const historyBox=node('details'),items=id('div','plan-history');
  historyBox.append(node('summary',tr('Histórico local · até 30 dias','Local history · up to 30 days','Historial local · hasta 30 días')),node('p',historyNote()),items,
   btn(tr('Limpar histórico','Clear history','Borrar historial'),()=>{
    if(confirm(tr('Apagar as leituras salvas neste navegador?','Delete readings saved in this browser?','¿Borrar lecturas guardadas en este navegador?'))){historyRows=[];put('history',[]);update()}
   }));
  body.append(info,controls,field,results,id('div','plan-places'),historyBox,
   btn(tr('Imprimir / Salvar PDF','Print / Save PDF','Imprimir / Guardar PDF'),report,'plan-report'));
  update();
 }
 function update(){
  const info=$('#plan-stats');if(!info||!pro)return;
  const events=records(),list=$('#plan-places'),field=$('#plan-query');
  info.replaceChildren(node('strong',tr('Mundo · 24 horas','World · 24 hours','Mundo · 24 horas')),node('small',!state.updatedAt?t('sources.loading'):events.length?summaryText(events.length,events.filter(priority).length):t('discover.empty')));
  field.hidden=places.length>=3;
  list.replaceChildren();
  if(!places.length)list.append(node('small',tr('Adicione até três locais. As distâncias usam centros aproximados.','Add up to three places. Distances use approximate centers.','Añade hasta tres lugares. Se usan centros aproximados.')));
  for(const p of places){
   const section=node('div','','plan-box'),row=node('div','','plan-row'),matches=nearby(events,p);
   row.append(node('strong',discoveryPlaceName(p)),btn(tr('Remover','Remove','Quitar'),()=>{places=places.filter(x=>x.id!==p.id);put('places',places);update()}));
   section.append(row,node('small',!state.updatedAt?t('sources.loading'):matches.length?summaryText(matches.length,matches.filter(x=>priority(x.e)).length):t('discover.nearNone')));
   for(const {e,km} of matches.slice(0,3))section.append(discoveryEvent(e,km));
   section.append(btn(tr('Localizar no mapa','Show on map','Ver en mapa'),()=>{dialog.close();if(discovery('dialog').open)closeDiscovery();focusCoordinate(p.lat,p.lon,1.5);$('.stage').scrollIntoView({block:'center'})}));
   list.append(section);
  }
  $('#plan-history').replaceChildren(...historyRows.map(h=>node('small',time(h.at)+' · '+summaryText(h.total,h.high))));
  $('#plan-report').disabled=!events.length&&!historyRows.length;
 }
 function report(){
  $('#plan-print')?.remove();
  const doc=id('article','plan-print'),events=records();
  doc.append(node('h1','SMNM PRO · '+time(Date.now())),node('h2',tr('Mundo · 24 horas','World · 24 hours','Mundo · 24 horas')),
   node('p',events.length?summaryText(events.length,events.filter(priority).length):t('discover.empty')));
  for(const p of places){
   const matches=nearby(events,p);
   doc.append(node('h2',discoveryPlaceName(p)+' · '+radius+' km'),node('p',summaryText(matches.length,matches.filter(x=>priority(x.e)).length)));
   for(const {e,km} of matches.slice(0,10))doc.append(node('p',[displayEventTitle(e),e.location,Math.round(km)+' km',e.source,time(e.timestamp)].join(' · ')));
  }
  doc.append(node('h2',tr('Histórico','History','Historial')),node('p',historyNote()));
  for(const h of historyRows)doc.append(node('p',time(h.at)+' · '+summaryText(h.total,h.high)));
  document.body.append(doc);document.body.classList.add('smnm-printing');
  const cleanup=()=>{doc.remove();document.body.classList.remove('smnm-printing')};
  window.addEventListener('afterprint',cleanup,{once:true});
  try{window.print()}catch{cleanup()}
 }
 function open(){if(discovery('dialog').open)closeDiscovery();render();dialog.showModal();body.scrollTop=0}
 window.addEventListener('smnm-show-map',()=>{if(dialog.open)dialog.close()});
 opener.onclick=open;label();remember();
 window.addEventListener('smnm-world',()=>{remember();if(dialog.open)update()});
 window.addEventListener('languagechange',()=>{label();if(dialog.open)render()});
 if(direct)open();
})();

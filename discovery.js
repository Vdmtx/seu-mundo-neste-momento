/* Discovery uses existing cached public data and local geographic references only. */
(function(root){
'use strict';
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const words=v=>norm(v).split(' ').filter(Boolean);
const stop=new Set('noticia noticias news sobre about de do da dos das em no na nos nas in of the a o as os el la los las en del por para hoje today hoy'.split(' '));
const synonyms={terremoto:'quake',terremotos:'quake',sismo:'quake',sismos:'quake',earthquake:'quake',earthquakes:'quake',enchente:'flood',enchentes:'flood',inundacao:'flood',inundacoes:'flood',inundacion:'flood',inundaciones:'flood',flooding:'flood',floods:'flood',incendio:'fire',incendios:'fire',wildfire:'fire',wildfires:'fire',fires:'fire',tempestade:'storm',tempestades:'storm',tormenta:'storm',tormentas:'storm',storms:'storm',vulcao:'volcano',volcanoes:'volcano',volcan:'volcano',volcanes:'volcano',japao:'japan',japon:'japan',brasil:'brazil',alemanha:'germany',alemania:'germany',franca:'france',francia:'france',russia:'russia',ucrania:'ukraine',espanha:'spain',espana:'spain',italia:'italy',china:'china'};
const tokens=v=>words(v).filter(w=>!stop.has(w)).map(w=>synonyms[w]||w);
const score=(query,values)=>{const q=tokens(query),raw=norm(query),fields=values.map(norm).filter(Boolean),all=new Set(fields.flatMap(tokens));if(!q.length)return 0;if(fields.includes(raw))return 100;if(q.every(w=>all.has(w)))return 65+q.length;if(q.every(w=>[...all].some(x=>x.startsWith(w)&&w.length>=3)))return 40+q.length;return 0;};
const coordinate=p=>Number.isFinite(p?.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p?.lon)&&Math.abs(p.lon)<=180;
const distance=(a,b)=>{if(!coordinate(a)||!coordinate(b))return Infinity;const r=Math.PI/180,x=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lon-a.lon)*r/2)**2;return 6371*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,x))));};
const fresh=(date,now=Date.now())=>{const t=Date.parse(date||'');return Number.isFinite(t)&&t<=now+900000&&t>=now-86400000;};
const url=v=>{try{return ['https:','http:'].includes(new URL(v).protocol);}catch{return false;}};
const uniqueArticles=(rows,now=Date.now())=>{const ids=new Set(),titles=new Set();return (rows||[]).filter(a=>a?.title&&url(a.url)&&fresh(a.seendate||a.published,now)).sort((a,b)=>Date.parse(b.seendate||b.published)-Date.parse(a.seendate||a.published)).filter(a=>{const k=norm(a.title);if(!k||ids.has(a.url)||titles.has(k))return false;ids.add(a.url);titles.add(k);return true;});};
const eventRank={critical:4,high:3,medium:2,low:1};
const validEvent=e=>coordinate(e)&&e?.id&&e?.location&&e?.title&&url(e.url)&&!!eventRank[e.severity];
const recentEvents=(rows,now=Date.now())=>(rows||[]).filter(e=>validEvent(e)&&fresh(e.timestamp,now)&&!e.cached);
const nearby=(rows,point,radius)=> (rows||[]).filter(validEvent).map(e=>({event:e,distance:distance(point,e)})).filter(x=>x.distance<=radius).sort((a,b)=>a.distance-b.distance||eventRank[b.event.severity]-eventRank[a.event.severity]).slice(0,15);
const rankMatches=(rows,query,fields,limit=10)=>rows.map(value=>({value,score:score(query,fields(value))})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,limit).map(x=>x.value);
const municipality=row=>Array.isArray(row)&&row.length>=5&&typeof row[1]==='string'&&typeof row[2]==='string'&&coordinate({lat:row[3],lon:row[4]})?{id:'municipality-'+row[0],name:row[1],uf:row[2],country:'Brazil',lat:row[3],lon:row[4],kind:'municipality'}:null;
const highlights=({events=[],news=[],brazil=[],language='pt-BR',now=Date.now()}={})=>{
 const used=new Set(),take=(rows,max,key)=>{const selected=[];for(const a of rows){const id=key(a);if(used.has(id))continue;used.add(id);selected.push(a);if(selected.length===max)break;}return selected;};
 const regional=uniqueArticles(brazil,now).sort((a,b)=>Number(!!b.brSignificant)-Number(!!a.brSignificant)||Date.parse(b.seendate)-Date.parse(a.seendate));
 const states=new Set();const br=take(regional.filter(a=>{if(!a.brState||states.has(a.brState))return false;states.add(a.brState);return true;}),3,a=>norm(a.title));
 const global=take(uniqueArticles(news,now).filter(a=>a.language===language),3,a=>norm(a.title));
 const sorted=recentEvents(events,now).sort((a,b)=>eventRank[b.severity]-eventRank[a.severity]||Date.parse(b.timestamp)-Date.parse(a.timestamp));
 const categories=new Set();const natural=sorted.filter(e=>{if(categories.has(e.category))return false;categories.add(e.category);return true;}).slice(0,3);
 return {events:natural,world:global,brazil:br};
};
const stamp=r=>Date.parse(r.timestamp||r.seendate||r.published);
function edition(state,language,mode,now=Date.now()){
 const start=new Date(now),end=new Date(now);
 start.setDate(start.getDate()-1);start.setHours(22,0,0,0);end.setHours(7,0,0,0);
 const from=mode==='night'?Math.max(+start,now-86400000):now-86400000,until=mode==='night'?Math.min(now,+end):now;
 const valid=r=>stamp(r)>=from&&stamp(r)<=until;
 const events=recentEvents(state.events,now).filter(valid);
 const news=uniqueArticles([...state.news,...state.conflictNews].filter(a=>a.language===language),now).filter(valid);
 const brazil=uniqueArticles(state.snapshot?.brazilNews||[],now).filter(valid);
 const articles=uniqueArticles([...news,...brazil],now);
 const rows=[...events.map(item=>({item,event:true})),...articles.map(item=>({item,event:false}))].sort((a,b)=>stamp(b.item)-stamp(a.item));
 return {rows,from,until,input:{events,news,brazil,language:language,now}};
}
root.SmnmDiscovery=Object.freeze({edition,recentEvents,norm,score,distance,nearby,fresh,uniqueArticles,municipality,highlights,rankMatches,coordinate});
})(globalThis);

let discoveryTab='today',discoveryMunicipalities=null,discoveryMunicipalTask=null,discoveryReference=null,discoverySearchSerial=0,discoveryLocationSerial=0,discoveryPlacePicker=false,discoveryAudio='';
const discovery=D=>document.getElementById('discover-'+D);
function discoveryText(tag,content,className){const el=document.createElement(tag);el.textContent=content;if(className)el.className=className;return el;}
function discoveryRows(){return SmnmDiscovery.uniqueArticles([...(state.news||[]),...(state.conflictNews||[]),...(state.snapshot?.brazilNews||[])]);}
function discoveryGroup(container,key,rows,render,empty='discover.empty'){
 const section=document.createElement('section');section.className='discovery-group';section.append(discoveryText('h3',t(key)));
 if(rows.length)for(const row of rows)section.append(render(row));else section.append(discoveryText('p',t(empty),'muted'));
 container.append(section);
}
function discoveryButton(title,meta,action){const b=document.createElement('button');b.type='button';b.className='event-related-item discovery-item';b.append(discoveryText('strong',title),discoveryText('small',meta));b.onclick=action;return b;}
function closeDiscovery(){stopExperienceSpeech();discovery('dialog').close();}
function discoveryOpenEvent(event){stopExperienceSpeech();selectEvent(event.id);}
function discoveryOpenArticle(article){stopExperienceSpeech();openNewsPreview(article);}
function discoveryArticle(article){return discoveryButton(article.title,[article.domain||article.source||t('news.source'),fmtTime(article.seendate||article.published,true),article.brState||'',article.language!==window.i18n.language?t('discover.newsOriginal'):''].filter(Boolean).join(' · '),()=>discoveryOpenArticle(article));}
function discoveryEvent(event,dist){return discoveryButton(displayEventTitle(event),[event.location,event.source,fmtTime(event.timestamp,true),Number.isFinite(dist)?t('discover.distance',{distance:Math.round(dist)}):'',event.cached?t('integrity.cached'):''].filter(Boolean).join(' · '),()=>discoveryOpenEvent(event));}
function discoveryToday(input,opening){
 const result=SmnmDiscovery.highlights(input||{events:state.events,news:[...(state.news||[]),...(state.conflictNews||[])],brazil:state.snapshot?.brazilNews||[],language:window.i18n.language});
 const list=discovery('today-list');list.replaceChildren();
 discoveryGroup(list,'discover.events',result.events,e=>discoveryEvent(e));discoveryGroup(list,'discover.world',result.world,discoveryArticle);discoveryGroup(list,'discover.brazil',result.brazil,discoveryArticle);
 const pieces=[...result.events.map(e=>t('discover.speechEvent',{title:displayEventTitle(e),place:e.location,source:e.source})),...[...result.world,...result.brazil].filter(a=>a.language===window.i18n.language).map(a=>t('discover.speechNews',{source:a.domain||a.source||t('news.source'),title:a.title}))];
 let text=opening||t('discover.speechIntro')+' ';
 for(const piece of pieces){if((text+piece+t('discover.speechEnd')).length>2250)break;text+=piece+' ';}
 discoveryAudio=pieces.length?text+t('discover.speechEnd'):'';
 discovery('audio-text').textContent=discoveryAudio||t('discover.noSpeech');discovery('audio-text').lang=window.i18n.language;
 discovery('audio-length').textContent=discoveryAudio?t('discover.audio',{seconds:SmnmExperience.estimatedSeconds(discoveryAudio)}):t('discover.noSpeech');
 discovery('listen').disabled=!discoveryAudio;
}
async function discoveryPlaces(){
 const tasks=[loadAdmin1({silent:true})];
 if(discoveryMunicipalities===null){
  if(!discoveryMunicipalTask)discoveryMunicipalTask=json('data/br-municipios.json',30000).then(rows=>{if(!Array.isArray(rows))throw Error('invalid municipal index');discoveryMunicipalities=rows.map(SmnmDiscovery.municipality).filter(Boolean);}).catch(()=>{}).finally(()=>{discoveryMunicipalTask=null;});
  tasks.push(discoveryMunicipalTask);
 }
 await Promise.allSettled(tasks);
 return [...(discoveryMunicipalities||[]),...state.admin1.filter(SmnmDiscovery.coordinate).map(p=>({...p,kind:'region'}))];
}
function discoveryPlaceName(p){return [p.name,p.uf||p.country].filter(Boolean).join(' · ');}
function discoveryPlaceAction(p){
 if(discoveryPlacePicker){discoveryReference={...p,manual:true};loadWeather(p.lat,p.lon,discoveryPlaceName(p));discoveryPlacePicker=false;openDiscovery('near');return;}
 closeDiscovery();
 if(p.kind==='country'){state.selectedRegion=null;$('#region-input').value=p.name;state.newsQuery={term:p.name,lat:null,lon:null,country:''};const matches=discoveryRows().filter(a=>(a.language===window.i18n.language||a.brState)&&SmnmDiscovery.score(p.name,[a.title,a.brState?'Brazil':''])>=60);renderNews(matches,p.name);$('#intel-form').scrollIntoView({block:'center'});return;}
 // A city/administrative centre is a reference, not a precise incident coordinate.
 focusCoordinate(p.lat,p.lon,1.5);
 if(p.kind==='municipality'){state.selectedRegion=null;$('#region-input').value=p.name+', '+p.uf;state.newsQuery={term:p.name,lat:p.lat,lon:p.lon,country:'Brazil'};const matches=discoveryRows().filter(a=>a.brState===p.uf&&SmnmDiscovery.score(p.name,[a.title])>=60);renderNews(matches,discoveryPlaceName(p));loadWeather(p.lat,p.lon,discoveryPlaceName(p));}
 else selectRegion(p);
 document.getElementById('weather-section').scrollIntoView({block:'start'});
}
async function discoverySearch(){
 const query=discovery('query').value.trim(),serial=++discoverySearchSerial;
 const list=discovery('search-list');list.replaceChildren();if(!query)return;
 discovery('search-status').textContent=t('discover.loading');
 const places=await discoveryPlaces();if(serial!==discoverySearchSerial||discoveryTab!=='search')return;
 const countries=[...new Set(state.admin1.map(p=>p.country).filter(Boolean))].map(name=>({name,kind:'country'}));
 const brName=p=>p.uf?Object.keys(brazilStateCodes).find(k=>brazilStateCodes[k]===p.uf)||p.uf:'';
 const placeRows=SmnmDiscovery.rankMatches(discoveryPlacePicker?places:[...countries,...places],query,p=>[p.name,p.uf,p.country,brName(p),p.kind==='country'?p.name:''],12);
 const eventRows=discoveryPlacePicker?[]:SmnmDiscovery.rankMatches(state.events.filter(e=>SmnmDiscovery.coordinate(e)),query,e=>[displayEventTitle(e),e.location,e.category,eventCategoryLabel(e)],8);
 const articleRows=discoveryPlacePicker?[]:SmnmDiscovery.rankMatches(discoveryRows(),query,a=>[a.title,a.brState,a.brState?Object.keys(brazilStateCodes).find(k=>brazilStateCodes[k]===a.brState):''],8);
 discoveryGroup(list,'discover.places',placeRows,p=>discoveryButton(p.kind==='country'?p.name:discoveryPlaceName(p),t(`discover.${p.kind}`),()=>discoveryPlaceAction(p)));
 if(!discoveryPlacePicker){discoveryGroup(list,'discover.events',eventRows,e=>discoveryEvent(e));discoveryGroup(list,'discover.articles',articleRows,discoveryArticle);}
 discovery('search-status').textContent=!state.admin1.length||discoveryMunicipalities===null?t('discover.dataLimited'):'';
}
function discoveryNearbyRender(){
 const list=discovery('near-list');list.replaceChildren();if(!discoveryReference)return;
 const p=discoveryReference,radius=Number(discovery('radius').value);
 const local=SmnmDiscovery.nearby(state.events,p,radius);
 discoveryGroup(list,'discover.local',local,r=>discoveryEvent(r.event,r.distance),'discover.nearNone');
 const places=discoveryMunicipalities||[];
 let region=p.kind==='municipality'||p.kind==='region'?p:null;
 if(!region){const near=places.map(x=>({x,d:SmnmDiscovery.distance(p,x)})).sort((a,b)=>a.d-b.d)[0];if(near&&near.d<=50)region=near.x;}
 if(region){discovery('near-status').textContent=t('discover.approx',{place:discoveryPlaceName(region)});let articles=[];if(region.uf)articles=recentBrazilNews(region.uf);else{const br=brazilRegionCode(region);articles=br?recentBrazilNews(br):recentNews().filter(a=>SmnmDiscovery.score(region.name,[a.title,region.country])>=60).slice(0,6);}
  list.append(discoveryText('p',t('discover.regionNote'),'muted'));discoveryGroup(list,'discover.regional',articles,discoveryArticle);
 }else discovery('near-status').textContent=t('discover.noRegion');
}
async function discoveryLocate(){
 const serial=++discoveryLocationSerial;
 discovery('near-status').textContent=t('discover.finding');
 if(!navigator.geolocation){discovery('near-status').textContent=t('discover.denied');return;}
 navigator.geolocation.getCurrentPosition(async position=>{
  if(serial!==discoveryLocationSerial||discoveryTab!=='near')return;
  const p={lat:position.coords.latitude,lon:position.coords.longitude};
  if(!SmnmDiscovery.coordinate(p)){discovery('near-status').textContent=t('discover.denied');return;}
  discoveryReference=p;loadWeather(p.lat,p.lon,t('discover.near'));await discoveryPlaces();if(serial===discoveryLocationSerial&&discoveryTab==='near')discoveryNearbyRender();
 },()=>{if(serial===discoveryLocationSerial)discovery('near-status').textContent=t('discover.denied');},{enableHighAccuracy:false,timeout:12000,maximumAge:60000});
}
function openDiscovery(tab,choose=false){
 stopExperienceSpeech();discoveryTab=tab;discoveryPlacePicker=choose;discoverySearchSerial++;discoveryLocationSerial++;
 for(const key of ['today','near','search'])discovery(key+'-panel').hidden=key!==tab;
 discovery('title').textContent=t(`discover.${tab}`);
 if(tab==='today')window.smnmDaily ? window.smnmDaily() : discoveryToday();
 if(tab==='near'){discovery('near-status').textContent='';discoveryNearbyRender();}
 if(tab==='search'){discovery('query').value='';discovery('search-list').replaceChildren();discovery('search-status').textContent='';}
 const d=discovery('dialog');if(!d.open)d.showModal();d.querySelector('.reading-body').scrollTop=0;
}
function initDiscovery(){
 for(const key of ['today','near','search'])discovery(key).onclick=()=>openDiscovery(key);
 discovery('close').onclick=closeDiscovery;
 discovery('dialog').addEventListener('close',()=>{discoverySearchSerial++;discoveryLocationSerial++;stopExperienceSpeech();});
 discovery('form').onsubmit=e=>{e.preventDefault();discoverySearch();};
 discovery('choose').onclick=()=>openDiscovery('search',true);
 discovery('location').onclick=discoveryLocate;
 discovery('radius').onchange=discoveryNearbyRender;
 discovery('clear').onclick=()=>{discoveryLocationSerial++;discoveryReference=null;discovery('near-status').textContent='';discoveryNearbyRender();};
 discovery('listen').onclick=()=>readExperienceSpeech(discovery('listen'),discovery('audio-status'),discoveryAudio,window.i18n.language,'discover.listen');
 window.addEventListener('languagechange',()=>{if(discovery('dialog').open)openDiscovery(discoveryTab,discoveryPlacePicker);});
}

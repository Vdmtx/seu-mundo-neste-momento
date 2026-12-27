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
// Geographic fields have different meaning: exact locality > qualified place > administrative match.
const capitals={palmas:'TO','sao paulo':'SP','rio de janeiro':'RJ','belo horizonte':'MG','porto alegre':'RS','curitiba':'PR','salvador':'BA','recife':'PE','fortaleza':'CE','belem':'PA','manaus':'AM','brasilia':'DF','goiania':'GO'};
const countryKey=p=>{const raw=norm(p.country||p.countryCode);return ({brasil:'brazil',br:'brazil','reino unido':'united kingdom',uk:'united kingdom',gb:'united kingdom','estados unidos':'united states',us:'united states',usa:'united states',canada:'canada',ca:'canada'})[raw]||raw;};
function placeRank(p,q,states={}){
 const raw=norm(q),name=norm(p.name),uf=norm(p.uf||p.admin1||''),state=norm(Object.keys(states).find(k=>states[k]===p.uf)||p.admin1||''),country=countryKey(p);
 if(!raw||!name)return 0;
 const isCity=['municipality','city'].includes(p.kind),base=isCity?100:0;
 const qualifiers=[uf,state,norm(p.admin2),country,norm(p.countryCode),country==='brazil'?'brasil':'',country==='united kingdom'?'uk':''].filter(Boolean);
 if(raw===name)return 1000+base+(p.uf&&capitals[name]===p.uf?10:0);
 if(isCity&&raw===uf&&p.uf&&capitals[name]===p.uf)return 900;
 if(qualifiers.some(x=>raw===name+' '+x||raw===x+' '+name))return 1500+base;
 const query=tokens(q),named=tokens(name),all=new Set([...named,...qualifiers.flatMap(tokens)]);
 if(query.length&&query.every(w=>all.has(w))&&query.some(w=>named.includes(w)))return 600+base;
 if(raw.length>=3&&name.startsWith(raw))return 400+base;
 if(query.length&&query.every(w=>all.has(w)))return 100;
 if(raw.length>=4&&name.includes(raw))return 200+base;
 // One simple typo, including transposition; no fuzzy matching across qualifiers.
 const near=(a,b)=>{if(Math.abs(a.length-b.length)>1)return false;if(a.length===b.length){const ix=[...a].map((v,i)=>v!==b[i]?i:-1).filter(i=>i>=0);return ix.length===1||ix.length===2&&ix[1]===ix[0]+1&&a[ix[0]]===b[ix[1]]&&a[ix[1]]===b[ix[0]]}const x=a.length>b.length?a:b,y=a.length>b.length?b:a;for(let i=0;i<x.length;i++)if(x.slice(0,i)+x.slice(i+1)===y)return true;return false;};
 if(raw.length>=5&&near(raw,name))return 150+base;
 return 0;
}
function rankPlaces(rows,query,states={},limit=12){
 const seen=[];
 let sorted=rows.map(value=>({value,score:placeRank(value,query,states)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||String(a.value.name).localeCompare(b.value.name,'pt-BR')||String(a.value.uf||a.value.admin1||a.value.country).localeCompare(String(b.value.uf||b.value.admin1||b.value.country),'pt-BR'));
 if(sorted.some(x=>x.score>=1500))sorted=sorted.filter(x=>x.score>=1500);
 return sorted.filter(({value:p})=>{
  const country=countryKey(p),name=norm(p.name),state=norm(p.uf||p.admin1||(country==='brazil'?states[name]:'')||''),district=norm(p.admin2);
  const key=[name,country,state,district].join('|');
  if(seen.some(r=>r.key===key||r.name===name&&r.country===country&&(!state||!r.state||state===r.state)&&(!district||!r.district||district===r.district)&&distance(p,r.p)<25))return false;
  seen.push({key,name,country,state,district,p});return true;
 }).slice(0,limit).map(x=>x.value);
}
function savedPlace(p){
 if(!p||!['municipality','city','region'].includes(p.kind)||!coordinate(p)||typeof p.name!=='string'||!p.name.trim()||typeof p.country!=='string'||!p.country.trim())return null;
 return {id:String(p.id||'').slice(0,100),name:p.name.slice(0,100),country:p.country.slice(0,100),countryCode:String(p.countryCode||'').slice(0,10),uf:String(p.uf||'').slice(0,2),admin1:String(p.admin1||'').slice(0,100),admin2:String(p.admin2||'').slice(0,100),kind:p.kind,lat:p.lat,lon:p.lon,manual:true};
}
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
root.SmnmDiscovery=Object.freeze({edition,recentEvents,norm,score,distance,nearby,fresh,uniqueArticles,municipality,highlights,rankMatches,rankPlaces,placeRank,savedPlace,coordinate});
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
const HOME_KEY='smnm-home-place-v1';
function savedHome(){try{return SmnmDiscovery.savedPlace(JSON.parse(localStorage.getItem(HOME_KEY)||'null'))}catch{return null}}
function discoveryPlaceName(p){return [...new Set([p.name,p.admin2,p.uf||p.admin1,/^(Brazil|Brasil)$/i.test(p.country||'')?window.i18n.language==='pt-BR'?'Brasil':'Brazil':p.country].filter(Boolean))].join(' · ');}
function renderHomeNews(p=discoveryReference){
 if(!p?.manual)return;
 state.selectedRegion=null;
 const label=discoveryPlaceName(p);
 $('#region-input').value=label;
 state.newsQuery={term:p.name,lat:p.lat,lon:p.lon,country:p.country,home:true};
 if(p.uf){const rows=recentBrazilNews(p.uf),specific=rows.filter(a=>SmnmDiscovery.score(p.name,[a.title])>=60);renderNews(specific.length?specific:rows,label);
 const context=discoveryText('p',specific.length?mapLabel('Manchetes que mencionam a cidade; consulte a fonte.','Headlines mentioning the city; check the source.','Titulares que mencionan la ciudad; consulte la fuente.'):mapLabel('Cobertura estadual '+p.uf+' · sem manchetes locais identificadas.','State coverage '+p.uf+' · no local headlines identified.','Cobertura estatal '+p.uf+' · sin titulares locales identificados.'),'muted');
 $('#news-list').prepend(context);}
 else loadNews(p.name,p.lat,p.lon,p.country);
}
function refreshHomeWeather(){
 if(!discoveryReference)return;
 const p=discoveryReference;loadWeather(p.lat,p.lon,p.manual?discoveryPlaceName(p):t('discover.near'),true);
}
function chooseHomePlace(p,{persist=true,focus=false}={}){
 const chosen=SmnmDiscovery.savedPlace(p);if(!chosen)return false;
 discoveryReference=chosen;discoveryLocationSerial++;
 if(persist){try{localStorage.setItem(HOME_KEY,JSON.stringify(chosen));}catch{}
  smnmTrack(chosen.kind==='region'?'place_selected':'city_selected');
 }
 $('#wx-query').value=discoveryPlaceName(chosen);
 renderHomeNews(chosen);refreshHomeWeather();
 if(focus)focusCoordinate(chosen.lat,chosen.lon,1.5);
 discoveryNearbyRender();
 window.dispatchEvent(new Event('smnm-home-change'));
 return true;
}
function clearHomePlace(){
 discoveryLocationSerial++;discoveryReference=null;
 try{localStorage.removeItem(HOME_KEY)}catch{}
 $('#wx-query').value='';$('#region-input').value='';state.newsQuery=null;state.selectedRegion=null;
 $('#news-list').innerHTML='<p class="muted">'+esc(t('intel.initial'))+'</p>';
 SmnmWeather.clear();window.dispatchEvent(new Event('smnm-home-change'));
 discovery('near-status').textContent='';discoveryNearbyRender();
}
function restoreHomePlace(){const p=savedHome();if(p)chooseHomePlace(p,{persist:false});}
function homeSelected(){return Boolean(discoveryReference);}
async function searchLocalPlaces(query,places,limit=12){
 // Municipal exact matches are authoritative; remote model provides other cities where available.
 const ranked=SmnmDiscovery.rankPlaces(places,query,brazilStateCodes,limit);
 if(ranked.some(p=>p.kind==='municipality'&&SmnmDiscovery.placeRank(p,query,brazilStateCodes)>=1000)&&!ranked.some(p=>p.kind==='region'&&!/^(Brazil|Brasil)$/i.test(p.country)&&SmnmDiscovery.placeRank(p,query,brazilStateCodes)>=1000))return ranked;
 const params=new URL('https://geocoding-api.open-meteo.com/v1/search');
 const raw=query.trim().slice(0,100),split=raw.split(/[,·]/).map(s=>s.trim()).filter(Boolean);
 for(const [key,value]of Object.entries({name:split[0]||raw,count:12,language:window.i18n.language==='pt-BR'?'pt':window.i18n.language,format:'json'}))params.searchParams.set(key,value);
 let remote=[],remoteUnavailable=false;
 try{
  let data=await json(params,5500);
  if(!data.results?.length&&split.length===1&&raw.includes(' ')){
   params.searchParams.set('name',raw.split(/\s+/).slice(0,-1).join(' '));data=await json(params,5500);
  }
  remote=(data.results||[]).filter(x=>SmnmDiscovery.coordinate({lat:x.latitude,lon:x.longitude})&&x.name&&x.country).map(x=>({id:'geocoding-'+x.id,name:x.name,country:x.country,countryCode:x.country_code,admin1:x.admin1,admin2:x.admin2,uf:/^(Brazil|Brasil|BR)$/i.test(x.country_code||x.country)?brazilStateCodes[SmnmDiscovery.norm(x.admin1)]:'',lat:x.latitude,lon:x.longitude,kind:'city'}));
 }catch{remoteUnavailable=true;}
 const result=SmnmDiscovery.rankPlaces([...places,...remote],query,brazilStateCodes,limit);result.remoteUnavailable=remoteUnavailable;return result;
}
function discoveryPlaceAction(p){
 if(discoveryPlacePicker){if(chooseHomePlace(p,{focus:true})){discoveryPlacePicker=false;openDiscovery('near');}return;}
 closeDiscovery();
 if(p.kind==='country'){state.selectedRegion=null;$('#region-input').value=p.name;state.newsQuery={term:p.name,lat:null,lon:null,country:''};const matches=discoveryRows().filter(a=>(a.language===window.i18n.language||a.brState)&&SmnmDiscovery.score(p.name,[a.title,a.brState?'Brazil':''])>=60);renderNews(matches,p.name);$('#intel-form').scrollIntoView({block:'center'});return;}
 // A city/administrative centre is a reference, not a precise incident coordinate.
 chooseHomePlace(p,{focus:true});
 document.getElementById('weather-section').scrollIntoView({block:'start'});
}
async function discoverySearch(){
 const query=discovery('query').value.trim(),serial=++discoverySearchSerial;
 const list=discovery('search-list');list.replaceChildren();if(!query)return;
 discovery('search-status').textContent=t('discover.loading');
 const places=await discoveryPlaces();if(serial!==discoverySearchSerial||discoveryTab!=='search')return;
 const countries=[...new Set(state.admin1.map(p=>p.country).filter(Boolean))].map(name=>({name,kind:'country'}));
 const placeRows=await searchLocalPlaces(query,discoveryPlacePicker?places:[...countries,...places],12);
 if(serial!==discoverySearchSerial||discoveryTab!=='search')return;
 const eventRows=discoveryPlacePicker?[]:SmnmDiscovery.rankMatches(state.events.filter(e=>SmnmDiscovery.coordinate(e)),query,e=>[displayEventTitle(e),e.location,e.category,eventCategoryLabel(e)],8);
 const articleRows=discoveryPlacePicker?[]:SmnmDiscovery.rankMatches(discoveryRows(),query,a=>[a.title,a.brState,a.brState?Object.keys(brazilStateCodes).find(k=>brazilStateCodes[k]===a.brState):''],8);
 discoveryGroup(list,'discover.places',placeRows,p=>discoveryButton(p.kind==='country'?p.name:discoveryPlaceName(p),t(`discover.${p.kind}`),()=>discoveryPlaceAction(p)));
 if(!discoveryPlacePicker){discoveryGroup(list,'discover.events',eventRows,e=>discoveryEvent(e));discoveryGroup(list,'discover.articles',articleRows,discoveryArticle);}
 discovery('search-status').textContent=placeRows.remoteUnavailable?t('gates.placeLimited'):!state.admin1.length||discoveryMunicipalities===null?t('discover.dataLimited'):'';
}
function discoveryNearbyRender(){
 const list=discovery('near-list');list.replaceChildren();if(!discoveryReference){discovery('near-status').textContent=t('discover.nearIntro');return;}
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
  discoveryReference=p;refreshHomeWeather();window.dispatchEvent(new Event('smnm-home-change'));await discoveryPlaces();if(serial===discoveryLocationSerial&&discoveryTab==='near')discoveryNearbyRender();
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
 discovery('clear').onclick=clearHomePlace;
 window.addEventListener('smnm-bulletin',()=>{if(discoveryReference?.manual)renderHomeNews();});
 discovery('listen').onclick=()=>readExperienceSpeech(discovery('listen'),discovery('audio-status'),discoveryAudio,window.i18n.language,'discover.listen');
 window.addEventListener('languagechange',()=>{if(discoveryReference?.manual){$('#wx-query').value=discoveryPlaceName(discoveryReference);renderHomeNews();}if(discovery('dialog').open)openDiscovery(discoveryTab,discoveryPlacePicker);});
}

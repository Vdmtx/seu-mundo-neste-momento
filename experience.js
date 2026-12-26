/* Accessible presentation only: no new data source, invented incident details or external AI calls. */
(function(root){
'use strict';
const supported=new Set(['earthquakes','wildfires','storms','volcanoes','floods','tsunamis','landslides','damFailures','hazmat','nuclear','other']);
const aqiKey=value=>{if(!Number.isFinite(value)||value<0)return null;return 'mode.'+(value<=50?'aqiGood':value<=100?'aqiModerate':value<=150?'aqiSensitive':value<=200?'aqiUnhealthy':value<=300?'aqiVery':'aqiHazard');};
const eventModel=event=>{
 const category=supported.has(event.category)?event.category:'other';
 const raw=String(event.metric||'').match(/^M\s+(\d+(?:[.,]\d+)?)$/i);
 const magnitude=category==='earthquakes'&&raw?Number(raw[1].replace(',','.')):null;
 const meaning=['mode.'+category];
 if(Number.isFinite(magnitude))meaning.push(magnitude<4.5?'mode.quakeSmall':magnitude<6?'mode.quakeModerate':'mode.quakeLarge');
 if(category==='tsunamis'){
  const code=String(event.metric||'').toLowerCase();
  if(['watch','warning','advisory','threat'].includes(code))meaning.push('mode.'+code);
 }
 return {category,magnitude,meaning};
};

// Attributed bulletin from existing sources, never invented context.
const cleanText=value=>typeof value==='string'?value.replace(/<[^>]*>/g,' ').replace(/https?:\/\/\S+/gi,' ').replace(/\s+/g,' ').trim():'';
const languageOf=lang=>/^pt(?:-|$)/i.test(lang||'')?'pt-BR':/^es(?:-|$)/i.test(lang||'')?'es':/^en(?:-|$)/i.test(lang||'')?'en':null;
const radio={
 'pt-BR':{intro:(source,title)=>'Segundo '+source+': '+title,unknownSource:'a fonte indicada',date:date=>'Publicação: '+date+' UTC.',region:place=>'A região mencionada na cobertura é '+place+'. Isso não indica o local exato do acontecimento.',related:(source,text)=>'Em cobertura relacionada, '+source+' informa: '+text,limited:'Por enquanto, temos apenas a manchete e os dados da fonte. Não há detalhes suficientes para confirmar consequências ou a evolução da situação.',context:'A associação foi feita por manchetes. Consulte as matérias para verificar os detalhes e a situação atual.',end:'A notícia completa está disponível no link da fonte.',conflict:'Trata-se de cobertura jornalística sobre conflitos, não de confirmação independente dos fatos.'},
 en:{intro:(source,title)=>'According to '+source+': '+title,unknownSource:'the listed source',date:date=>'Published: '+date+' UTC.',region:place=>'The region named in the coverage is '+place+'. This does not establish the exact incident location.',related:(source,text)=>'In related coverage, '+source+' reports: '+text,limited:'Only the headline and source metadata are available for now. There is insufficient detail to establish consequences or developments.',context:'This association is based on headlines. Read the original reports for details and current information.',end:'The complete report is available through its source link.',conflict:'This is news coverage of conflicts, not independent confirmation of events.'},
 es:{intro:(source,title)=>'Según '+source+': '+title,unknownSource:'la fuente indicada',date:date=>'Publicación: '+date+' UTC.',region:place=>'La región mencionada en la cobertura es '+place+'. Esto no indica el lugar exacto del acontecimiento.',related:(source,text)=>'En una cobertura relacionada, '+source+' informa: '+text,limited:'Por ahora solo están disponibles el titular y los datos de la fuente. No hay detalles suficientes para confirmar consecuencias ni la evolución de la situación.',context:'La asociación se basa en titulares. Consulte los reportajes originales para verificar los detalles y la situación actual.',end:'La noticia completa está disponible en el enlace de la fuente.',conflict:'Se trata de cobertura periodística de conflictos, no de una confirmación independiente de los hechos.'}
};
const sentence=value=>/[.!?…]$/.test(value)?value:value+'.';
const canonical=value=>cleanText(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const publishDate=(value,lang)=>{const n=Date.parse(value||'');return Number.isFinite(n)?new Intl.DateTimeFormat(lang,{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'}).format(n):null;};
const estimatedSeconds=text=>Math.max(5,Math.round(cleanText(text).split(/\s+/).filter(Boolean).length/2.2/5)*5);
const newsBulletin=(article,options={})=>{
 const lang=languageOf(article?.language)||languageOf(options.language)||'pt-BR',p=radio[lang],title=cleanText(article?.title);
 if(!title)return {text:'',lang,seconds:0,limited:true};
 const source=cleanText(article.domain||article.source)||p.unknownSource,when=publishDate(article.seendate||article.published,lang);
 const parts=[sentence(p.intro(source,title))];
 if(when)parts.push(p.date(when));
 if(options.region&&cleanText(options.region))parts.push(p.region(cleanText(options.region)));
 if(options.conflict)parts.push(p.conflict);
 const related=(Array.isArray(article.relatedReports)?article.relatedReports:[]).filter(r=>languageOf(r.language)===lang&&cleanText(r.source)&&cleanText(r.excerpt)&&typeof r.url==='string'&&/^https:\/\//i.test(r.url)&&canonical(r.excerpt)!==canonical(title)&&canonical(r.excerpt)!==canonical(r.title));
 const excerpt=related.find(r=>cleanText(r.excerpt).split(/\s+/).length<=20);
 if(excerpt){parts.push(sentence(p.related(cleanText(excerpt.source),cleanText(excerpt.excerpt))),p.context);}
 else parts.push(p.limited);
 parts.push(p.end);
 const text=parts.join(' ');
 return {text,lang,seconds:estimatedSeconds(text),limited:!excerpt};
};

root.SmnmExperience=Object.freeze({aqiKey,eventModel,newsBulletin,estimatedSeconds,languageOf});
})(globalThis);

let experienceMode='citizen',experienceEvent=null,experienceArticle=null,experienceConflict=null,experienceSpeech=null;
const experienceBulletins=new Map();
function citizenMode(){return experienceMode==='citizen';}
function eventPlainText(event){
 const model=SmnmExperience.eventModel(event);
 const values={source:event.source,category:eventCategoryLabel(event).toLocaleLowerCase(window.i18n.locale()),place:event.location,time:fmtTime(event.timestamp,true),magnitude:model.magnitude};
 return {what:t(model.magnitude===null?'mode.eventIntro':'mode.quakeIntro',values)+(event.cached?' '+t('mode.cached'):''),meaning:model.meaning.map(key=>t(key)).join(' ')};
}
function renderBulletin(id,bulletin){
 const transcript=$('#'+id+'-audio-text'),duration=$('#'+id+'-audio-length');
 experienceBulletins.set(id,bulletin);
 transcript.textContent=bulletin.text;transcript.lang=bulletin.lang;
 const languageNote=SmnmExperience.languageOf(window.i18n.language)!==bulletin.lang?' · '+t('mode.audioLang'):'';
 duration.textContent=(bulletin.limited?t('mode.audioShort'):t('mode.audioDuration',{seconds:bulletin.seconds}))+languageNote;
 $('#'+id+'-listen').disabled=!bulletin.text;
 $('#'+id+'-transcript').open=false;
}
function eventBulletin(event){
 const plain=eventPlainText(event),language=window.i18n.language;
 const text=[plain.what,plain.meaning,t('mode.impactUnknown'),t('mode.nextUnknown')].join(' ');
 return {text,lang:language,seconds:SmnmExperience.estimatedSeconds(text),limited:false};
}
function showPlainEvent(event){
 experienceEvent=event;
 const text=eventPlainText(event);
 $('#event-plain-what').textContent=text.what;$('#event-plain-meaning').textContent=text.meaning;
 $('#event-technical').open=!citizenMode();
 renderBulletin('event',eventBulletin(event));
}
function showPlainSpot(event){
 if(citizenMode()&&event)$('#spot-summary').textContent=eventPlainText(event).what;
}
function setExperienceMode(mode,persist=true){
 experienceMode=mode==='advanced'?'advanced':'citizen';
 document.body.dataset.experience=experienceMode;
 window.SmnmWeather?.mode();
 if(typeof renderLocalAir==='function')renderLocalAir();
 window.SmnmThermalMode?.();
 $('#citizen-mode').setAttribute('aria-pressed',String(citizenMode()));
 $('#advanced-mode').setAttribute('aria-pressed',String(!citizenMode()));
 $('#map-filters').open=!citizenMode()&&(!window.matchMedia||!matchMedia('(max-width:900px)').matches);
 const labels={'experience-description':citizenMode()?'mode.citizenDesc':'mode.advancedDesc','experience-layers-title':citizenMode()?'mode.layers':'layers.title','experience-feed-title':citizenMode()?'mode.today':'feed.title'};
 for(const [id,key] of Object.entries(labels)){const el=$('#'+id);el.dataset.i18n=key;el.textContent=t(key);}
 for(const id of ['event-technical','conflict-technical'])$('#'+id).open=!citizenMode();
 if(persist)try{localStorage.setItem('smnm-experience-mode',experienceMode);}catch{}
 if(state.updatedAt){renderSpotlight(state.events.find(e=>e.id===state.selected));renderFeed();}
 requestAnimationFrame(()=>{if(map)map.invalidateSize();if(globe)resizeGlobe();});
}
function showRegionalArticles(article){
 experienceArticle=article;
 const section=$('#news-region-section'),list=$('#news-region-articles');list.replaceChildren();
 const articles=state.selectedRegion?.articles||[];
 const sameRegion=articles.some(a=>a.url===article.url);
 const other=sameRegion?articles.filter(a=>a.url!==article.url).slice(0,5):[];
 renderBulletin('news',SmnmExperience.newsBulletin(article,{language:window.i18n.language,region:sameRegion?state.selectedRegion.location:null,conflict:article.topic==='conflict-media'}));
 section.hidden=!other.length;
 for(const item of other){
  const button=document.createElement('button');button.type='button';button.className='event-related-item';
  const title=document.createElement('strong');title.textContent=item.title;const meta=document.createElement('small');meta.textContent=(item.domain||t('news.source'))+' · '+fmtTime(item.seendate,true);button.append(title,meta);button.onclick=()=>openNewsPreview(item);list.append(button);
 }
}
function showPlainConflict(point){experienceConflict=point;$('#conflict-technical').open=!citizenMode();renderBulletin('conflict',SmnmExperience.newsBulletin(point.headline,{language:window.i18n.language,region:point.location,conflict:true}));}
function stopExperienceSpeech(){
 if(!experienceSpeech)return;
 const old=experienceSpeech;experienceSpeech=null;
 try{globalThis.speechSynthesis?.cancel();}catch{}
 old.button.textContent=t(old.label);old.status.textContent='';
}
function readExperienceSpeech(button,status,text,lang,label){
 if(experienceSpeech?.button===button){stopExperienceSpeech();return;}
 stopExperienceSpeech();
 if(!globalThis.speechSynthesis||!globalThis.SpeechSynthesisUtterance||!text){status.textContent=t('mode.audioUnavailable');return;}
 const utterance=new SpeechSynthesisUtterance(String(text).slice(0,2400));utterance.lang=lang==='en'?'en-US':lang==='es'?'es-ES':lang||window.i18n.locale();utterance.rate=.95;
 const voices=speechSynthesis.getVoices();
 const preferred=voices.find(v=>v.lang.toLowerCase()===utterance.lang.toLowerCase())||voices.find(v=>v.lang.split('-')[0]===utterance.lang.split('-')[0]);
 if(voices.length&&!preferred){status.textContent=t('mode.audioUnavailable');return;}
 if(preferred)utterance.voice=preferred;
 const record={button,status,label,utterance};experienceSpeech=record;
 button.textContent=t('mode.stop');status.textContent=t('mode.audioPlaying');
 const finish=key=>{if(experienceSpeech!==record)return;experienceSpeech=null;button.textContent=t(label);status.textContent=t(key);};
 utterance.onend=()=>finish('mode.audioEnded');utterance.onerror=()=>finish('mode.audioError');
 try{speechSynthesis.speak(utterance);}catch{finish('mode.audioError');}
}
function initExperience(){
 let saved;try{saved=localStorage.getItem('smnm-experience-mode');}catch{}
 setExperienceMode(saved,false);
 $('#citizen-mode').onclick=()=>setExperienceMode('citizen');
 $('#advanced-mode').onclick=()=>setExperienceMode('advanced');
 // A new citizen-mode visitor sees news by region without having to discover a technical layer.
 if(citizenMode()&&!state.showRegions){state.showRegions=true;$('#regions-toggle').checked=true;$('#regions-button').setAttribute('aria-pressed','true');$('#regions-button').textContent=t('stage.regionsActive');}
 for(const id of ['event','news','conflict'])$('#'+id+'-listen').onclick=()=>{const bulletin=experienceBulletins.get(id);if(bulletin)readExperienceSpeech($('#'+id+'-listen'),$('#'+id+'-audio-status'),bulletin.text,bulletin.lang,id==='event'?'mode.listen':'mode.listenNews');};
 for(const id of ['event-dialog','news-dialog','conflict-dialog'])$('#'+id).addEventListener('close',stopExperienceSpeech);
 window.addEventListener('languagechange',()=>{stopExperienceSpeech();setExperienceMode(experienceMode,false);if(experienceEvent&&$('#event-dialog').open)showPlainEvent(experienceEvent);if(experienceArticle&&$('#news-dialog').open)showRegionalArticles(experienceArticle);if(experienceConflict&&$('#conflict-dialog').open)showPlainConflict(experienceConflict);});
}

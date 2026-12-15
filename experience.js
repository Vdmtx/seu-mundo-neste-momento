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
root.SmnmExperience=Object.freeze({aqiKey,eventModel});
})(globalThis);

let experienceMode='citizen',experienceEvent=null,experienceArticle=null,experienceConflict=null,experienceSpeech=null;
function citizenMode(){return experienceMode==='citizen';}
function eventPlainText(event){
 const model=SmnmExperience.eventModel(event);
 const values={source:event.source,category:eventCategoryLabel(event).toLocaleLowerCase(window.i18n.locale()),place:event.location,time:fmtTime(event.timestamp,true),magnitude:model.magnitude};
 return {what:t(model.magnitude===null?'mode.eventIntro':'mode.quakeIntro',values)+(event.cached?' '+t('mode.cached'):''),meaning:model.meaning.map(key=>t(key)).join(' ')};
}
function showPlainEvent(event){
 experienceEvent=event;
 const text=eventPlainText(event);
 $('#event-plain-what').textContent=text.what;$('#event-plain-meaning').textContent=text.meaning;
 $('#event-technical').open=!citizenMode();
}
function showPlainSpot(event){
 if(citizenMode()&&event)$('#spot-summary').textContent=eventPlainText(event).what;
}
function setExperienceMode(mode,persist=true){
 experienceMode=mode==='advanced'?'advanced':'citizen';
 document.body.dataset.experience=experienceMode;
 $('#citizen-mode').setAttribute('aria-pressed',String(citizenMode()));
 $('#advanced-mode').setAttribute('aria-pressed',String(!citizenMode()));
 const labels={'experience-description':citizenMode()?'mode.citizenDesc':'mode.advancedDesc','experience-layers-title':citizenMode()?'mode.layers':'layers.title','experience-feed-title':citizenMode()?'mode.feed':'feed.title'};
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
 const other=articles.some(a=>a.url===article.url)?articles.filter(a=>a.url!==article.url).slice(0,5):[];
 section.hidden=!other.length;
 for(const item of other){
  const button=document.createElement('button');button.type='button';button.className='event-related-item';
  const title=document.createElement('strong');title.textContent=item.title;const meta=document.createElement('small');meta.textContent=(item.domain||t('news.source'))+' · '+fmtTime(item.seendate,true);button.append(title,meta);button.onclick=()=>openNewsPreview(item);list.append(button);
 }
}
function showPlainConflict(point){experienceConflict=point;$('#conflict-technical').open=!citizenMode();}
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
 $('#event-listen').onclick=()=>{if(!experienceEvent)return;const p=eventPlainText(experienceEvent);readExperienceSpeech($('#event-listen'),$('#event-audio-status'),[p.what,p.meaning,t('mode.impactUnknown'),t('mode.nextUnknown')].join(' '),window.i18n.locale(),'mode.listen');};
 $('#news-listen').onclick=()=>{if(experienceArticle)readExperienceSpeech($('#news-listen'),$('#news-audio-status'),experienceArticle.title,experienceArticle.language,'mode.listenNews');};
 $('#conflict-listen').onclick=()=>{const a=experienceConflict?.headline;if(a)readExperienceSpeech($('#conflict-listen'),$('#conflict-audio-status'),a.title,a.language,'mode.listenNews');};
 for(const id of ['event-dialog','news-dialog','conflict-dialog'])$('#'+id).addEventListener('close',stopExperienceSpeech);
 window.addEventListener('languagechange',()=>{stopExperienceSpeech();setExperienceMode(experienceMode,false);if(experienceEvent&&$('#event-dialog').open)showPlainEvent(experienceEvent);});
}

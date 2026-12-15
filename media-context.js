// Runs in the existing classic-script scope, without external keys or automatic media requests.
let mediaTranslationRequest=0;
function mediaLink(container, text, href) {
  const url=safeUrl(href); if(url==='#')return;
  const a=document.createElement('a'); a.className='source-link'; a.textContent=text;
  a.href=url;a.target='_blank';a.rel='noopener noreferrer';container.append(a);
}
function mediaText(container,text){const p=document.createElement('p');p.className='muted';p.textContent=text;container.append(p);}
function mediaSearchUrl(query){const url=new URL('https://www.youtube.com/results');url.searchParams.set('search_query',String(query||'').slice(0,250));return url.href;}
function directVideoUrl(url){
  try{const u=new URL(url);if(u.protocol!=='https:')return null;let id;
    if(['www.youtube.com','youtube.com','m.youtube.com'].includes(u.hostname)&&u.pathname==='/watch')id=u.searchParams.get('v');
    else if(u.hostname==='youtu.be')id=u.pathname.slice(1);
    if(/^[A-Za-z0-9_-]{11}$/.test(id||''))return 'https://www.youtube.com/watch?v='+id;
  }catch{}return null;
}
function cameraDirectory(lat,lon){const url=new URL('https://www.windy.com/-Webcams/webcams');url.searchParams.set('lat',lat);url.searchParams.set('lon',lon);url.searchParams.set('zoom','8');return url.href;}
function videoLinks(container,articles,query){
  const found=new Set();
  for(const v of (articles||[]).flatMap(a=>a.relatedVideos||[])){
    const direct=directVideoUrl(v.url); if(!direct||found.has(direct)||found.size>=3)continue;
    found.add(direct);mediaLink(container,v.source+' · '+v.title+' · '+fmtTime(v.published,true)+' · '+t('media.relatedVideo'),direct);
    const b=document.createElement('button');b.type='button';b.className='source-link';b.textContent=t('media.playReport');b.onclick=()=>{const frame=document.createElement('iframe');frame.src='https://www.youtube-nocookie.com/embed/'+new URL(direct).searchParams.get('v');frame.title=v.title;frame.loading='lazy';frame.allow='fullscreen; encrypted-media; picture-in-picture';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';frame.className='report-player';b.replaceWith(frame);};container.append(b);
  }
  for(const a of articles||[]){
    if(found.size>=3)break;
    const direct=directVideoUrl(a.url);
    if(direct&&!found.has(direct)){found.add(direct);mediaLink(container,(a.domain||t('news.source'))+' · '+t('media.videoDirect'),direct);}
    else if(/\b(v[ií]deo|v[ií]deos|video|videos|assista|watch|ver video)\b/i.test(a.title||'')&&!found.has(a.url)){
      found.add(a.url);mediaLink(container,(a.domain||t('news.source'))+' · '+t('media.videoMention'),a.url);
    }
    if(found.size>=3)break;
  }
  if(!found.size)mediaText(container,t('media.noVideo'));
  if(query)mediaLink(container,t('media.videoSearch'),mediaSearchUrl(query+' '+t('media.reportQuery')));
}
function renderEventMedia(event,articles){
  const container=$('#event-media-links');container.replaceChildren();
  const query=displayEventTitle(event)+' '+event.location;
  videoLinks(container,articles,query);
  const official=/^(USGS|NASA EONET|GDACS|NOAA )/.test(event.source||'');
  const natural=['earthquakes','wildfires','storms','volcanoes','floods','landslides','damFailures','tsunamis'].includes(event.category);
  if(official&&natural&&Number.isFinite(event.lat)&&Number.isFinite(event.lon)){
    const place=normalizedText(event.location+' '+event.title);
    if(event.category==='volcanoes'&&/kilauea|halema/.test(place)){
      mediaLink(container,'USGS · V3cam — Kīlauea, Halemaʻumaʻu · '+t('media.cameraIdentified'),'https://www.usgs.gov/observatories/hvo/v3cam-kilauea-volcano-hawaii-south-halemaumau-crater');
      mediaLink(container,'USGS · '+t('media.cameraSource'),'https://www.usgs.gov/observatories/hvo/multimedia/webcams');
    }
    if(event.category==='volcanoes'&&/yellowstone/.test(place))mediaLink(container,'USGS · Yellowstone Lake · '+t('media.cameraIdentified'),'https://www.usgs.gov/media/webcams/webcam-yellowstone-lake');
    if(event.category==='volcanoes'&&/yellowstone/.test(place))mediaLink(container,'USGS · Biscuit Basin · '+t('media.cameraIdentified'),'https://www.usgs.gov/media/webcams/biscuit-basin-webcam-0');
    if(event.category==='volcanoes'&&/reykjanes|fagradalsfjall|grindavik|sundhnuk/.test(place))mediaLink(container,'Visit Reykjanes · '+t('media.cameraSource'),'https://www.visitreykjanes.is/en/volcano-eruption/eruption-information-everything-you-need-to-know/webcams-from-the-eruption-site');
    mediaLink(container,t('media.cameraSearch'),cameraDirectory(event.lat,event.lon));
    mediaText(container,t('media.cameraNote'));
  }else mediaText(container,t('media.noCamera'));
  renderTranslationControl($('#event-translation'),event.summary, event.source==='USGS'||event.source==='NASA EONET'||event.source==='GDACS'||/^NOAA /.test(event.source)?null:'pt',true);
}
function renderConflictMedia(point){
  const container=$('#conflict-media-links');container.replaceChildren();
  // Only public editorial reports; never camera searches or tactical coordinates for conflicts.
  videoLinks(container,point.articles,(point.headline?.title||'')+' '+point.location);
  mediaText(container,t('media.conflictNote'));
}
function renderNewsMedia(article){
  const container=$('#news-media-links');container.replaceChildren();
  $('#news-brief').textContent=t('media.headlineBrief',{source:article.domain||t('news.source'),title:article.title});
  const reportList=$('#news-related-reports');reportList.replaceChildren();
  const reports=(article.relatedReports||[]).filter(r=>r.source&&r.title&&safeUrl(r.url)!=='#');
  for(const r of reports){mediaLink(reportList,r.source+' · '+r.title+' · '+fmtTime(r.published,true),r.url);if(r.excerpt)mediaText(reportList,t('media.sourceExcerpt')+' '+r.excerpt);}
  if(!reports.length)mediaText(reportList,t('media.noMoreContext'));
  if(article.publisherUrl)mediaLink(container,t('media.publisher'),article.publisherUrl);
  videoLinks(container,[article],article.title+' '+(article.domain||''));
  mediaText(container,t('media.noCamera'));
  const sourceText=[article.title,...reports.map(r=>r.excerpt||r.title)].filter(Boolean).join('\n\n');
  renderTranslationControl($('#news-translation'),sourceText,article.language==='pt-BR'?'pt':article.language,false);
}
function renderTranslationControl(container,original,sourceLanguage,detect){
  const request=++mediaTranslationRequest;
  container.replaceChildren();if(!original)return;
  const target=selectedNewsLanguage()==='pt-BR'?'pt':selectedNewsLanguage();
  if(sourceLanguage===target)return;
  const button=document.createElement('button');button.type='button';button.className='source-link';button.textContent=t('media.translate');
  const status=document.createElement('p');status.className='muted';status.setAttribute('aria-live','polite');container.append(button,status);
  button.onclick=async()=>{
    button.disabled=true;status.textContent=t('media.translating');let translator,detector;
    try{
      let source=sourceLanguage;
      if(!source&&detect&&globalThis.LanguageDetector){
        detector=await globalThis.LanguageDetector.create();
        const detected=await detector.detect(String(original).slice(0,1500));
        source=detected[0]?.detectedLanguage?.split('-')[0];
      }
      if(!source||!globalThis.Translator)throw Error('unsupported');
      if(source===target){status.textContent=t('media.originalLanguage');return;}
      const options={sourceLanguage:source,targetLanguage:target};
      if(await globalThis.Translator.availability(options)==='unavailable')throw Error('unsupported');
      translator=await globalThis.Translator.create(options);
      const translation=await translator.translate(String(original).slice(0,2000));
      if(container.contains(status))status.textContent=t('media.machineTranslation')+' '+translation;
    }catch{if(container.contains(status))status.textContent=t('media.translationUnavailable');}
    finally{translator?.destroy();detector?.destroy();button.disabled=false;}
  };
}
function openIssPanel(){
  const dialog=$('#iss-dialog'),p=state.iss;
  $('#iss-panel-position').textContent=p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)?p.lat.toFixed(2)+'°, '+p.lon.toFixed(2)+'° · '+Math.round(p.altitude)+' km · '+fmtTime(p.timestamp,true):t('iss.unavailable');
  $('#iss-photo-coordinates').textContent=p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)?t('media.issPhotoCoords',{coords:p.lat.toFixed(2)+', '+p.lon.toFixed(2)}):t('media.issPhotoMapNote');
  renderIssPhotoGrid();
  if(!dialog.open)dialog.showModal();
}
function startIssVideo(){
  const frame=document.createElement('iframe');frame.src='https://www.youtube-nocookie.com/embed/ROboUHfPUrU';frame.title='NASA ISS Earth view';frame.loading='lazy';frame.allow='fullscreen; encrypted-media; picture-in-picture';frame.referrerPolicy='strict-origin-when-cross-origin';frame.allowFullscreen=true;
  $('#iss-video-frame').replaceChildren(frame);$('#iss-video-button').hidden=true;
}
function stopIssVideo(){$('#iss-video-frame').replaceChildren();$('#iss-video-button').hidden=false;}

function renderIssPhotoGrid(){
  const grid=$('#iss-photo-grid');grid.replaceChildren();
  const available=(state.snapshot?.issPhotos||[]).filter(p=>/^https:\/\/eol\.jsc\.nasa\.gov\/DatabaseImages\/thumb\/ISS\d{3}\/ISS\d{3}-E-\d+\.jpg$/i.test(p.thumbnail||'')&&/^https:\/\/eol\.jsc\.nasa\.gov\/SearchPhotos\/photo\.pl\?/.test(p.url||'')&&/^\d{4}-\d{2}-\d{2}$/.test(p.date||''));
  const iss=state.iss,near=iss&&Number.isFinite(iss.lat)&&Number.isFinite(iss.lon)?available.filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)).map(p=>({...p,distance:distanceKm(iss.lat,iss.lon,p.lat,p.lon)})).filter(p=>p.distance<=500).sort((a,b)=>a.distance-b.distance||b.date.localeCompare(a.date)).slice(0,3):[];
  const photos=[...near,...available.filter(p=>!near.some(n=>n.id===p.id))].slice(0,6);
  if(near.length)mediaText(grid,t('media.issNearbyArchive'));
  if(!photos.length){mediaText(grid,t('media.issNoPhotos'));return;}
  for(const photo of photos){
    const a=document.createElement('a');a.href=photo.url;a.target='_blank';a.rel='noopener noreferrer';
    const img=document.createElement('img');img.loading='lazy';img.src=photo.thumbnail;img.alt=photo.id;img.onerror=()=>{img.hidden=true;};
    const label=document.createElement('small');label.textContent='NASA · '+photo.id+' · '+photo.date+(Number.isFinite(photo.distance)?' · ~'+Math.round(photo.distance)+' km · '+t('media.issArchive'):'');
    a.append(img,label);grid.append(a);
  }
}

function openVideoHub(){
  const container=$('#videos-list');container.replaceChildren();
  const lang=selectedNewsLanguage(),now=Date.now();
  const rows=(state.snapshot?.mediaVideos||[]).filter(v=>directVideoUrl(v.url)&&v.source&&v.title&&Number.isFinite(Date.parse(v.published))&&Date.parse(v.published)<=now+900000&&now-Date.parse(v.published)<=48*3600000);
  const preferred=rows.filter(v=>v.language===lang),other=rows.filter(v=>v.language!==lang);
  if(!rows.length)mediaText(container,t('media.videoHubEmpty'));
  for(const v of [...preferred,...other].slice(0,24)){
    const section=document.createElement('section');section.className='video-hub-item';
    const title=document.createElement('strong');title.textContent=v.title;section.append(title);
    mediaText(section,v.source+' · '+fmtTime(v.published,true)+' · '+v.language);
    videoLinks(section,[{relatedVideos:[v]}],null);container.append(section);
  }
  const dialog=$('#videos-dialog');if(!dialog.open)dialog.showModal();
}

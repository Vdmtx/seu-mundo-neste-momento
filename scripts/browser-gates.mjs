// Deterministic Chromium test of the public entry point, using the committed real geographic indexes.
// Remote outage and event/weather responses are explicit QA fixtures, never included in published data.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
const {chromium}=await import(pathToFileURL(join(process.env.RUNNER_TEMP,'smnm-browser/node_modules/playwright/index.mjs')).href);
const root=process.cwd(),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml'};
const stamp=new Date().toISOString(),sourceFixture={generatedAt:stamp,events:[],news:[],brazilNews:[],conflictNews:[],airQuality:[{lat:0,lon:0,aqi:63,pm25:9,time:stamp}],sources:{gdacs:'fulfilled',tsunamiPaaq:'fulfilled',tsunamiPheb:'fulfilled'}};
let snapshotDown=false;
const server=createServer(async(req,res)=>{
 try{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);const path=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(!path.startsWith(root+'/')){res.writeHead(403);return res.end();}
 if(pathname==='/data/snapshot.json'&&snapshotDown){res.writeHead(503);return res.end();}
 const body=pathname==='/data/snapshot.json'?JSON.stringify(sourceFixture):await readFile(path);
 res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream'});res.end(body);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const quake={id:'usqa123',properties:{mag:5.5,time:Date.now()-10000,place:'Palu, Indonesia (QA fixture)',url:'https://earthquake.usgs.gov/earthquakes/eventpage/usqa123'},geometry:{coordinates:[119.8,-.9,10]}};
const nasaOld={id:'EONET_12345',title:'QA old open event',categories:[{title:'Wildfires'}],sources:[{id:'QA',url:'https://eonet.gsfc.nasa.gov/'}],geometry:[{type:'Point',date:new Date(Date.now()-35*3600000).toISOString(),coordinates:[120,-.9]}]};
const now=new Date(),day=now.toISOString().slice(0,10);
const hours=Array.from({length:168},(_,i)=>new Date(Date.parse(day+'T00:00Z')+3600000*i).toISOString().slice(0,16));
const days=Array.from({length:7},(_,i)=>new Date(Date.parse(day+'T00:00Z')+86400000*i).toISOString().slice(0,10));
const weatherFixture={current:{temperature_2m:27.1,apparent_temperature:31,weather_code:1,time:now.toISOString().slice(0,16)},hourly:{time:hours,temperature_2m:hours.map(()=>27.1),apparent_temperature:hours.map(()=>31),uv_index:hours.map(()=>0)},daily:{time:days,rain_sum:days.map(()=>0),weather_code:days.map(()=>1),temperature_2m_max:days.map(()=>30),temperature_2m_min:days.map(()=>24)},timezone:'America/Araguaina',timezone_abbreviation:'GMT-3'};
const launch={headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']};
if(process.env.CHROME_BIN)launch.executablePath=process.env.CHROME_BIN;else launch.channel='chrome';
let browser;
try{
 browser=await chromium.launch(launch);
 for(const viewport of [{width:1440,height:900},{width:390,height:844},{width:320,height:700}]){
  const touch=viewport.width<=390,context=await browser.newContext({viewport,hasTouch:touch,isMobile:touch,locale:'pt-BR',deviceScaleFactor:1});
  const page=await context.newPage(),errors=[],net=[];page.on('pageerror',e=>errors.push(e.message));
  let earthquakeMode='hold',nasaMode='hold',airDown=false;
  await page.addInitScript(()=>{Object.defineProperty(navigator,'share',{value:undefined,configurable:true});Object.defineProperty(navigator,'clipboard',{value:{writeText:txt=>window.__qaClipboardAllow?(window.__qaClipboardText=txt,Promise.resolve()):Promise.reject(new DOMException('QA denied','NotAllowedError'))},configurable:true});});
  let release;const hold=new Promise(r=>release=r);
  await page.route('**/*',async r=>{
   const u=new URL(r.request().url());net.push(u.hostname);
   if(u.origin===base)return r.continue();
   if(u.hostname==='unpkg.com'){
    const file=u.pathname.split('/').at(-1);
    if(process.env.TEST_CDN_DIR&&['leaflet.js','leaflet.css','globe.gl.min.js'].includes(file))return r.fulfill({body:await readFile(join(process.env.TEST_CDN_DIR,file)),contentType:file.endsWith('.css')?'text/css':'text/javascript',headers:{'access-control-allow-origin':'*'}});
    return r.continue();
   }
   const fulfill=data=>r.fulfill({json:data,headers:{'access-control-allow-origin':'*'}});
   if(u.hostname==='earthquake.usgs.gov'){if(earthquakeMode==='hold')await hold;return earthquakeMode==='down'?r.abort():fulfill({features:earthquakeMode==='empty'?[]:[quake]});}
   if(u.hostname==='eonet.gsfc.nasa.gov'){if(nasaMode==='hold')await hold;return nasaMode==='down'?r.abort():fulfill({events:nasaMode==='old'?[nasaOld]:[]});}
   if(u.hostname==='geocoding-api.open-meteo.com'){
    const uk={id:1,name:'London',country:'United Kingdom',country_code:'GB',admin1:'England',admin2:'Greater London',latitude:51.5074,longitude:-.1278};
    const ca={id:2,name:'London',country:'Canada',country_code:'CA',admin1:'Ontario',admin2:'Middlesex',latitude:42.9849,longitude:-81.2453};
    return fulfill({results:u.searchParams.get('name').toLowerCase().startsWith('london')?[uk,uk,ca]:[]});
   }
   if(u.hostname==='api.open-meteo.com')return fulfill(weatherFixture);
   if(u.hostname==='air-quality-api.open-meteo.com')return airDown?r.abort():fulfill({current:{us_aqi:91,pm2_5:7,time:weatherFixture.current.time},utc_offset_seconds:-10800,timezone:'America/Araguaina'});
   return r.abort();
  });
  const query='?teste=1&utm_source=community&utm_medium=social&utm_campaign=qa';
  await page.goto(base+query,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof map!=='undefined'&&map);
  assert.equal(await page.locator('#visible-count').textContent(),'—','no false zero while waiting');
  assert.match(await page.locator('#stage-event-status').innerText(),/Consultando/);
  const mapBox=await page.locator('#map').boundingBox();
  assert.ok(mapBox.y<viewport.height-180,'map not in first screen: '+JSON.stringify(mapBox));
  assert.equal(await page.locator('#qa-exit').evaluate(el=>getComputedStyle(el).position),'static');
  assert.ok((await page.locator('#qa-exit').boundingBox()).y>viewport.height);
  assert.equal(await page.locator('#theme-button').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#theme-button').innerText(),'MODO ESCURO · ATIVO');
  assert.equal(await page.locator('#theme-button').getAttribute('aria-label'),'MODO ESCURO');
  await page.locator('#theme-button').click();assert.equal(await page.locator('#theme-button').getAttribute('aria-pressed'),'false');
  assert.equal(await page.locator('html').getAttribute('data-theme'),'light');assert.equal(await page.locator('#theme-button').innerText(),'MODO ESCURO · INATIVO');
  await page.locator('#language-select').selectOption('en');assert.equal(await page.locator('#theme-button').innerText(),'DARK MODE · OFF');assert.equal(await page.locator('#theme-button').getAttribute('aria-pressed'),'false');
  await page.locator('#language-select').selectOption('es');assert.equal(await page.locator('#theme-button').innerText(),'MODO OSCURO · INACTIVO');
  await page.locator('#theme-button').click();assert.equal(await page.locator('#theme-button').innerText(),'MODO OSCURO · ACTIVO');assert.equal(await page.locator('#theme-button').getAttribute('aria-pressed'),'true');
  await page.locator('#theme-button').click();
  await page.locator('#language-select').selectOption('pt-BR');assert.equal(await page.locator('#theme-button').innerText(),'MODO ESCURO · INATIVO');
  assert.ok(await page.locator('.value-proposition').isVisible());assert.equal(await page.locator('#temperature-status').textContent().then(x=>x.includes('DESATIVADA')),false);
  assert.equal(await page.locator('body').getAttribute('data-experience'),'citizen');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'horizontal page overflow');
  earthquakeMode='event';nasaMode='empty';release();
  await page.waitForFunction(()=>state.updatedAt&&state.events.length===1);
  assert.equal(await page.locator('#visible-count').textContent(),'1');
  assert.equal(await page.locator('#stage-event-status').getAttribute('data-phase'),'ready');
  await page.locator('#home-choose').click();await page.locator('#discover-query').fill('London');await page.locator('#discover-form button').click();
  await page.waitForFunction(()=>document.querySelector('#discover-search-list').textContent.includes('United Kingdom'));
  const names=await page.locator('#discover-search-list button').allTextContents();
  assert.equal(names.filter(n=>n.includes('London')&&n.includes('United Kingdom')).length,1);
  assert.ok(names.some(n=>n.includes('London')&&n.includes('Canada')));
  await page.locator('#discover-close').click();
  for(const q of ['São Paulo','Sao Paulo','Rio de Janeiro','Palmas, TO']){
   await page.locator('#home-choose').click();await page.locator('#discover-query').fill(q);await page.locator('#discover-form button').click();
   await page.waitForFunction(()=>document.querySelector('#discover-search-list button'));
   const first=await page.locator('#discover-search-list button').first().innerText();
   assert.match(first,q.includes('Palmas')?/Palmas.*TO/i:q.includes('Rio')?/Rio de Janeiro.*RJ/i:/São Paulo.*SP/i);
   if(q.includes('Palmas'))await page.locator('#discover-search-list button').first().click();else await page.locator('#discover-close').click();
  }
  await page.locator('#discover-close').click();
  await page.waitForSelector('#weather-card .wx-main');
  assert.match(await page.locator('#home-compact-name').innerText(),/Palmas.*TO/);
  assert.match(await page.locator('#home-compact-weather').innerText(),/27,1.*31/);
  assert.match(await page.locator('#region-input').inputValue(),/Palmas.*TO/);
  assert.equal(await page.locator('#weather-card .wx-tile').count(),0);
  assert.match(await page.locator('#wx-citizen-air-note').innerText(),/modo avançado/);
  assert.equal(await page.locator('#local-air-card').isVisible(),false);
  const persisted=await page.evaluate(()=>JSON.parse(localStorage.getItem('smnm-home-place-v1')));assert.equal(persisted.uf,'TO');
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForSelector('#weather-card .wx-main');
  assert.match(await page.locator('#weather-card h3').innerText(),/Palmas.*TO/);
  assert.equal(await page.locator('html').getAttribute('data-theme'),'light');assert.equal(await page.locator('#theme-button').getAttribute('aria-pressed'),'false');
  const restoredMap=await page.evaluate(()=>({zoom:map.getZoom(),center:map.getCenter(),distance:map.getCenter().distanceTo(L.latLng(discoveryReference.lat,discoveryReference.lon))}));
  assert.equal(restoredMap.zoom,5,JSON.stringify(restoredMap));
  // Leaflet at zoom 5 rounds the displayed centre to CSS pixels (~4.9 km/pixel at the equator).
  assert.ok(restoredMap.distance<10000,JSON.stringify(restoredMap));
  await page.waitForFunction(()=>state.events.some(e=>e.id==='usgs-usqa123'));
  // Simulate a different passive highlight on refresh, without a user map-selection action.
  const passive=await page.evaluate(()=>{
   const before={center:map.getCenter(),zoom:map.getZoom(),value:document.querySelector('#coordinate-value').textContent};
   const first=state.events[0],other={...first,id:'usgs-qa-refresh',title:'New distant QA highlight',lat:40,lon:140,timestamp:new Date().toISOString()};
   const original=[...state.events];state.selected=null;state.events.unshift(other);renderAll();
   window.dispatchEvent(new Event('smnm-world'));
   const after={center:map.getCenter(),zoom:map.getZoom(),value:document.querySelector('#coordinate-value').textContent,spot:document.querySelector('#spot-coordinates').textContent};
   state.events=original;renderAll();return {before,after};
  });
  assert.equal(passive.after.value,passive.before.value);assert.equal(passive.after.zoom,passive.before.zoom);assert.deepEqual(passive.after.center,passive.before.center);
  assert.match(passive.after.spot,/40\.00, 140\.00/);assert.match(await page.locator('#coordinate-readout').textContent(),/Ponto selecionado/);
  await page.locator('#event-feed [data-id="usgs-usqa123"]').click();
  await page.waitForSelector('#event-dialog[open]');
  assert.match(await page.locator('#event-detail-location').textContent(),/Palu/);assert.match(await page.locator('#event-plain-what').textContent(),/Palu/);
  assert.match(await page.locator('#weather-card h3').textContent(),/Palmas.*TO/);
  assert.match(await page.locator('#region-input').inputValue(),/Palmas.*TO/);
  const shareHref=await page.locator('#event-share-url').getAttribute('href');
  assert.equal(await page.locator('#event-share-url').innerText(),shareHref);
  assert.ok(await page.locator('#event-share-url').isVisible());
  const sharedUrl=new URL(shareHref);assert.equal(sharedUrl.searchParams.get('event'),'usgs-usqa123');assert.equal(sharedUrl.searchParams.get('utm_source'),'smnm');assert.equal(sharedUrl.searchParams.get('utm_medium'),'share');assert.equal(sharedUrl.searchParams.get('utm_campaign'),'evento');assert.equal(sharedUrl.searchParams.has('teste'),false);
  await page.evaluate(()=>{window.__qaClipboardAllow=true;});
  await page.locator('#event-copy-link').click();
  assert.equal(await page.evaluate(()=>window.__qaClipboardText),shareHref);
  assert.match(await page.locator('#event-share-status').innerText(),/LINK COPIADO/);
  await page.evaluate(()=>{window.__qaClipboardAllow=false;});
  await page.locator('#event-copy-link').click();
  assert.match(await page.locator('#event-share-status').innerText(),/copiar automaticamente/);
  assert.equal(await page.locator('#event-share-url').innerText(),shareHref);
  await page.locator('#event-share-button').click();
  assert.match(await page.locator('#event-share-status').innerText(),/copiar automaticamente/);
  await page.locator('#event-close').click();
  // Explicit point lookup remains available in a temporary weather context.
  await page.evaluate(()=>map.fire('click',{latlng:L.latLng(51.5074,-0.1278)}));
  await page.waitForFunction(()=>document.querySelector('#weather-card h3').textContent.includes('51.507'));
  assert.ok(await page.locator('#wx-context').isVisible());
  assert.match(await page.locator('#home-compact-name').innerText(),/Palmas.*TO/);
  await page.locator('#wx-return-home').click();await page.waitForFunction(()=>document.querySelector('#weather-card h3').textContent.includes('Palmas'));
  assert.equal(await page.locator('#wx-context').isVisible(),false);
  await page.locator('#weather-open').click();await page.locator('#wx-query').fill('Rio de Janeiro RJ');await page.locator('#wx-find').click();
  await page.waitForSelector('#wx-results button');assert.match(await page.locator('#wx-results button').first().innerText(),/Rio de Janeiro.*RJ/);await page.locator('#wx-results button').first().click();
  await page.waitForFunction(()=>document.querySelector('#weather-card h3').textContent.includes('Rio de Janeiro'));
  airDown=true;await page.locator('#advanced-mode').click();
  await page.waitForFunction(()=>document.querySelector('#weather-card').innerText.includes('Qualidade do ar indisponível'),{},{timeout:18000});
  await page.locator('#citizen-mode').click();assert.equal(await page.locator('#weather-card .wx-tile').count(),0);
  airDown=false;await page.locator('#advanced-mode').click();
  await page.waitForFunction(()=>[...document.querySelectorAll('#weather-card .wx-tile')].some(tile=>tile.innerText.includes('AQI')&&tile.querySelector('strong')?.textContent==='91'));
  assert.match(await page.locator('#weather-card').innerText(),/Modelo para Rio de Janeiro/);
  assert.match(await page.locator('#local-air-card').innerText(),/acima de 100 km/);
  assert.doesNotMatch(await page.locator('#local-air-card').innerText(),/AQI.*63/);
  await page.locator('#citizen-mode').click();assert.equal(await page.locator('#local-air-card').isVisible(),false);
  await page.locator('#world-lead-pause').click();assert.equal(await page.locator('#world-lead-pause').getAttribute('aria-pressed'),'true');
  const active=new URL(shareHref);active.searchParams.set('teste','1');
  await page.goto(active.href,{waitUntil:'domcontentloaded'});await page.waitForSelector('#event-dialog[open]');
  assert.match(await page.locator('#event-detail-location').textContent(),/Palu/);assert.match(await page.locator('#event-plain-what').textContent(),/Palu/);
  assert.match(page.url(),/utm_source=smnm/);assert.match(page.url(),/utm_campaign=evento/);
  assert.match(await page.locator('#home-compact-name').textContent(),/Rio de Janeiro.*RJ/);
  const missing=new URL(active);missing.searchParams.set('event','usgs-expiredQA');
  await page.goto(missing.href,{waitUntil:'domcontentloaded'});await page.waitForSelector('#shared-event-status:not([hidden])');
  assert.match(await page.locator('#shared-event-message').innerText(),/não encontrada/);assert.ok((await page.locator('#shared-event-status').boundingBox()).y<viewport.height);
  assert.match(await page.locator('#shared-event-source').getAttribute('href'),/expiredQA/);
  const invalid=new URL(active);invalid.searchParams.set('event','<invalid>');
  await page.goto(invalid.href,{waitUntil:'domcontentloaded'});await page.waitForSelector('#shared-event-status:not([hidden])');
  assert.match(await page.locator('#shared-event-message').innerText(),/inválido/);
  assert.equal(await page.locator('#shared-event-source').isVisible(),false);assert.equal(await page.locator('#shared-event-source').getAttribute('href'),null);
  earthquakeMode='event';nasaMode='old';await page.goto(base+query,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>state.worldPhase==='ready');
  assert.ok(await page.locator('#source-list .source-row.old-records').count());
  const oldSource=page.locator('#source-list .source-row.old-records');
  assert.match(await oldSource.textContent(),/Consulta ao catálogo.*Registro mais recente.*sem registro cartografável novo/);
  assert.equal(await oldSource.evaluate(e=>e.classList.contains('stale')),false);
  assert.equal(await oldSource.evaluate(e=>e.classList.contains('ok')),true);
  assert.match(await oldSource.locator('.source-record-age').innerText(),/Registro antigo · há 35 h/);
  await page.evaluate(()=>{state.sources.get('eonet').checkedAt=new Date(Date.now()-refresh.world*3).toISOString();renderSources()});
  assert.ok(await page.locator('#source-list .source-row.old-records.stale').count());
  assert.match(await oldSource.locator('.source-record-age').innerText(),/Registro antigo/);
  earthquakeMode='event';nasaMode='down';await page.goto(base+query,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>state.worldPhase==='partial');
  assert.equal(await page.locator('#visible-count').textContent(),'1');assert.match(await page.locator('#stage-event-status').innerText(),/Dados parciais/);
  earthquakeMode='empty';nasaMode='empty';await page.goto(base+query,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>state.worldPhase==='ready');
  assert.equal(await page.locator('#visible-count').textContent(),'0');assert.match(await page.locator('#stage-event-status').innerText(),/Nenhuma ocorrência/);
  earthquakeMode='down';nasaMode='down';snapshotDown=true;await page.goto(base+query,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>state.worldPhase==='unavailable');
  assert.equal(await page.locator('#visible-count').textContent(),'—');assert.match(await page.locator('#stage-event-status').innerText(),/indisponíveis/);
  snapshotDown=false;
  assert.equal(net.some(h=>h.includes('googletagmanager')||h.includes('google-analytics')),false);
  assert.equal(errors.length,0,errors.join('\n'));
  console.log('PASS',viewport.width+'px', 'first screen, exact search, saved home, distant event, real search indexes, basic/expert, air outage, pause, UTM, active/missing/invalid shared ID, visible share URL & fallback, theme/locale, QA nonoverlay, EONET older record, AQI context, loaded-empty versus outage, no analytics');
  // Real isolated interaction test with QA disabled only on loopback; all analytics hosts are intercepted and aborted above.
  // This verifies consent and queued event names without sending test traffic to GA4.
  if(viewport.width===1440){
   earthquakeMode='event';nasaMode='empty';snapshotDown=false;
   await page.goto(base+'?teste=0',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>state.worldPhase==='ready');
   await page.locator('#analytics-reject').click();
   await page.locator('#home-choose').click();await page.locator('#discover-query').fill('Palmas TO');await page.locator('#discover-form button').click();await page.waitForSelector('#discover-search-list button');await page.locator('#discover-search-list button').first().click();await page.locator('#discover-close').click();
   assert.deepEqual(await page.evaluate(()=>dataLayer.filter(x=>x[0]==='event').map(x=>x[1])),[]);
   assert.equal(net.some(h=>h.includes('googletagmanager')||h.includes('google-analytics')),false);
   await page.evaluate(()=>localStorage.removeItem('analytics-consent'));
   await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>state.worldPhase==='ready');
   await page.locator('#analytics-accept').click();
   assert.deepEqual(await page.evaluate(()=>dataLayer.filter(x=>x[0]==='event').map(x=>x[1])),[]);
   await page.locator('#home-choose').click();await page.locator('#discover-query').fill('Rio de Janeiro RJ');await page.locator('#discover-form button').click();await page.waitForSelector('#discover-search-list button');await page.locator('#discover-search-list button').first().click();await page.locator('#discover-close').click();
   await page.locator('#event-feed [data-id="usgs-usqa123"]').click();await page.waitForSelector('#event-dialog[open]');
   await page.locator('#event-detail-link').evaluate(e=>e.addEventListener('click',ev=>ev.preventDefault(),{once:true}));await page.locator('#event-detail-link').click();
   await page.evaluate(()=>{window.__qaClipboardAllow=true});await page.locator('#event-copy-link').click();await page.locator('#event-share-button').click();
   await page.evaluate(()=>{window.__qaClipboardAllow=false});await page.locator('#event-copy-link').click();
   const events=await page.evaluate(()=>dataLayer.filter(x=>x[0]==='event').map(x=>Array.from(x)));
   for(const [name,count] of [['smnm_city_selected',1],['smnm_event_source',1],['smnm_share_event',1],['smnm_share_copied',2]])assert.equal(events.filter(e=>e[1]===name).length,count,JSON.stringify(events));
   assert.ok(events.every(e=>e.length===2),'no personal parameters');
   await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>state.worldPhase==='ready');
   assert.equal(await page.evaluate(()=>dataLayer.filter(x=>x[0]==='event'&&x[1]==='smnm_city_selected').length),0);
   console.log('PASS consent isolated locally: city/source/share click/copy success, failed copy not counted, no PII, no restore event');
  }
  await context.close();
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}

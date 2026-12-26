// Real Chromium integration test: production HTML/CSS/JS + pinned Globe.GL + WebGL.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(join(process.env.RUNNER_TEMP,'smnm-browser/node_modules/playwright/index.mjs')).href);
const root=process.cwd(),mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
 try{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);const path=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(!path.startsWith(root+'/')){res.writeHead(403);res.end();return;}const data=await readFile(path);res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
let browser;
const liveHosts=new Set(['api.open-meteo.com','air-quality-api.open-meteo.com','geocoding-api.open-meteo.com']);
const livePayloads=new Map(),capturing=[];
try{
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const mode of [{touch:false,viewport:{width:1440,height:900},name:'MOUSE'},{touch:true,viewport:{width:390,height:844},name:'TOUCH-PORTRAIT'},{touch:true,viewport:{width:856,height:384},name:'TOUCH-LANDSCAPE'},{touch:true,viewport:{width:320,height:700},name:'WEATHER-320'}]){
  const {touch,viewport,name}=mode;
  const context=await browser.newContext({viewport,hasTouch:touch,isMobile:touch,deviceScaleFactor:1});
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.dismiss());
  if(name==='MOUSE')page.on('response',response=>{
    const u=new URL(response.url());if(!liveHosts.has(u.hostname)||response.status()!==200)return;
    capturing.push(response.json().then(body=>{if(!body.error)livePayloads.set(u.href,JSON.stringify(body));}).catch(()=>{}));
  });
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin===base)return route.continue();
    if(u.hostname==='unpkg.com'){
      const file=u.pathname.split('/').at(-1);
      if(process.env.TEST_CDN_DIR&&['leaflet.css','leaflet.js','globe.gl.min.js'].includes(file))return readFile(join(process.env.TEST_CDN_DIR,file)).then(body=>route.fulfill({body,contentType:file.endsWith('.css')?'text/css':'text/javascript',headers:{'access-control-allow-origin':'*'}}));
      return route.continue();
    }
    if(liveHosts.has(u.hostname)){
      if(name==='MOUSE')return route.continue();
      const body=livePayloads.get(u.href);
      return body?route.fulfill({body,contentType:'application/json',headers:{'access-control-allow-origin':'*'}}):route.abort();
    }
    return route.abort();
  });
  await page.goto(base,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>typeof state!=='undefined'&&state.updatedAt&&typeof L!=='undefined',{},{timeout:45000});
  assert.equal(await page.locator('body').getAttribute('data-experience'),'citizen');
  assert.equal(await page.locator('.sources-block').isVisible(),false);
  assert.equal(await page.locator('#map-filters').getAttribute('open'),null);
  await page.locator('#map-filters summary').click();assert.notEqual(await page.locator('#map-filters').getAttribute('open'),null);
  await page.locator('#map-filters summary').click();
  await page.locator('#advanced-mode').click();assert.equal(await page.locator('.sources-block').isVisible(),true);assert.equal(await page.locator('#map-filters').getAttribute('open'),touch?null:'');
  assert.equal(await page.evaluate(()=>localStorage.getItem('smnm-experience-mode')),'advanced');
  await page.locator('#citizen-mode').click();assert.equal(await page.locator('.sources-block').isVisible(),false);
  console.log(name+' PASS citizen/advanced switching and persistence');
  // Real weather endpoint, test the actual citizen/expert controls and city search.
  await page.locator('#weather-open').click();
  await page.locator('#wx-query').fill('Palmas');
  if(viewport.width===320){let seen=0;await page.route('https://geocoding-api.open-meteo.com/**',route=>++seen===1?route.abort():route.fallback());}
  await page.locator('#wx-find').click();
  await page.waitForSelector('#wx-results button',{timeout:24000});
  const palms=page.locator('#wx-results button').filter({hasText:/Tocantins|\bTO\b/i}).first();
  assert.ok(await palms.count(),'Palmas (Tocantins) expected from geocoder');
  await palms.click();
  await page.waitForSelector('#weather-card .wx-main',{timeout:22000});
  assert.match(await page.locator('#weather-card h3').innerText(),/Palmas/i);
  assert.equal(await page.locator('#weather-card .wx-tile').count(),0);
  assert.match(await page.locator('#weather-card .wx-main').innerText(),/°C/);
  await page.locator('#advanced-mode').click();
  await page.waitForSelector('#wx-export-hour');
  await page.waitForFunction(()=>document.querySelector('#weather-card').innerText.includes('PM2.5'),{},{timeout:22000});
  assert.equal(await page.locator('#weather-card .wx-day').count(),7);
  assert.equal(await page.locator('#weather-card .wx-chart').count(),2);
  assert.ok(await page.locator('#weather-card').evaluate(e=>e.scrollWidth<=e.clientWidth+2),'weather card overflow');
  await page.locator('#citizen-mode').click();
  assert.equal(await page.locator('#weather-card .wx-tile').count(),0);
  // Point weather is an explicit temporary exploration; the saved-city summary remains.
  await page.evaluate(()=>map.fire('click',{latlng:L.latLng(51.5074,-0.1278)}));
  assert.match(await page.locator('#home-compact-name').innerText(),/Palmas/);
  assert.ok(await page.locator('#wx-context').isVisible());
  await page.waitForFunction(()=>document.querySelector('#weather-card h3')?.textContent.includes('51.507')&&!!document.querySelector('#weather-card .wx-main'),{},{timeout:22000});
  await page.route('**/v1/forecast?*',r=>r.abort());
  await page.evaluate(()=>map.fire('click',{latlng:L.latLng(0,0)}));
  await page.waitForFunction(()=>document.querySelector('#weather-card').innerText.match(/indisponível|unavailable|no disponible/i),{},{timeout:22000});
  assert.equal(await page.locator('#weather-card .wx-main').count(),0);
  await page.unroute('**/v1/forecast?*');
  await page.locator('#wx-return-home').click();
  await page.waitForFunction(()=>document.querySelector('#weather-card h3').textContent.includes('Palmas'));
  await page.evaluate(()=>clearHomePlace());
  assert.equal(errors.length,0,errors.join('\n'));
  if(name==='MOUSE'){await page.evaluate(()=>searchLocalPlaces('London',[],12));await Promise.all(capturing);for(const host of liveHosts)assert.ok([...livePayloads.keys()].some(url=>new URL(url).hostname===host),'real response missing: '+host);}
  console.log(name+' PASS '+(name==='MOUSE'?'live provider city weather':'same-run live response replay')+', citizen/expert, hourly/daily, UV + AQI, map click, network error and overflow');

  // Real provider response was verified separately; test bounded CAP alert logic with precise XML.
  const capOrigin='https://cap-alerts.s3.amazonaws.com';
  const capNow=new Date().toISOString(),capFuture=new Date(Date.now()+3600000).toISOString(),capPast=new Date(Date.now()-3600000).toISOString();
  const candidates=[['fog','Dense fog warning'],['cancel','Cancellation notice'],['heat','Extreme heat warning'],['expired','Expired blizzard warning'],['test','Tsunami test']];
  function cap(id,event,{type='Alert',status='Actual',expires=capFuture,refs=''}={}) {return '<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2"><identifier>'+id+'</identifier><sender>authority.example</sender><sent>'+capNow+'</sent><status>'+status+'</status><msgType>'+type+'</msgType><scope>Public</scope><references>'+refs+'</references><info><language>en-US</language><event>'+event+'</event><headline>'+event+'</headline><expires>'+expires+'</expires><area><areaDesc>Fixture area</areaDesc></area><severity>Severe</severity><certainty>Likely</certainty></info></alert>';}
  await page.route(capOrigin+'/**',r=>{
    const path=new URL(r.request().url()).pathname;
    if(path==='/unfiltered/rss.xml')return r.fulfill({contentType:'application/xml',headers:{'access-control-allow-origin':'*'},body:'<rss><channel>'+candidates.map(([id,title])=>'<item><title>'+title+'</title><link>'+capOrigin+'/'+id+'.xml</link></item>').join('')+'</channel></rss>'});
    const id=path.slice(1,-4),title=candidates.find(x=>x[0]===id)?.[1]||'Unknown';
    return r.fulfill({contentType:'application/xml',headers:{'access-control-allow-origin':'*'},body:id==='cancel'?cap(id,title,{type:'Cancel',refs:'authority.example,fog,'+capNow}):id==='expired'?cap(id,title,{expires:capPast}):id==='test'?cap(id,title,{status:'Test'}):cap(id,title)});
  });
  await page.locator('#wx-alert-refresh').click();
  await page.waitForSelector('.wx-risk-item',{timeout:20000});
  assert.equal(await page.locator('.wx-risk-item').count(),1);
  assert.match(await page.locator('.wx-risk-item').innerText(),/Extreme heat warning/);
  assert.match(await page.locator('#wx-alert-status').innerText(),/não confirmada|not confirmed|no confirmada/i);
  assert.ok(await page.locator('#wx-alerts').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
  assert.match(await page.locator('.wx-risk-item').innerText(),/não confirmada|not confirmed|no confirmada/i);
  assert.match(await page.locator('#wx-alert-note').innerText(),/GLOBAL/i);
  await page.unroute(capOrigin+'/**');
  await page.route(capOrigin+'/**',r=>new URL(r.request().url()).pathname==='/unfiltered/rss.xml'?r.fulfill({contentType:'application/xml',headers:{'access-control-allow-origin':'*'},body:'<rss><channel><item><title>Dense Fog</title><link>'+capOrigin+'/fail.xml</link></item></channel></rss>'}):r.abort());
  await page.locator('#wx-alert-refresh').click();
  await page.waitForFunction(()=>document.querySelector('#wx-alert-status').innerText.match(/indisponível|unavailable|no disponible/i),{},{timeout:20000});
  assert.equal(await page.locator('.wx-risk-item').count(),0);
  await page.unroute(capOrigin+'/**');
  console.log(name+' PASS CAP sample: cancels, expiry, tests excluded; public heat message with source and unconfirmed validity');
  if(viewport.width===320){await context.close();continue;}

  await page.evaluate(()=>{state.showTemperature=false;state.showSatellite=false;state.showAurora=false;state.showRegions=false;state.showConflicts=false;state.showIss=false;state.showDaylight=false;state.events=[];state.temperatureOnly=false;state.category='all';state.myWorldActive=false;state.priority=false;});
  assert.ok(await page.evaluate(()=>typeof Globe==='undefined'&&!document.querySelector('script[src*="globe.gl"]')));
  if(touch){
   assert.ok(await page.evaluate(()=>!map.dragging.enabled()&&getComputedStyle(document.querySelector('#map')).touchAction==='pan-y'));
   await page.locator('#map-pan').tap();
   assert.ok(await page.evaluate(()=>map.dragging.enabled()));
   await page.locator('#map-pan').tap();
  }
  await page.locator('#map-expand').click();
  await page.waitForFunction(()=>map.dragging.enabled()&&Math.abs(map.getSize().y-document.querySelector('#map').clientHeight)<2&&document.querySelector('#map').clientHeight>=innerHeight-95);
  assert.ok(await page.locator('#map-frame').evaluate(n=>n.scrollWidth<=n.clientWidth+2));
  await page.locator('#map-expand').click();
  const lite=page.locator('#map-lite');
  const initialLite=await lite.getAttribute('aria-pressed');
  await lite.click();assert.notEqual(await lite.getAttribute('aria-pressed'),initialLite);
  await lite.click();assert.equal(await lite.getAttribute('aria-pressed'),initialLite);
  await page.waitForFunction(()=>Math.abs(map.getSize().y-document.querySelector('#map').clientHeight)<2);
  // Deliberately place a dense group at the centre. Fixtures never enter the published dataset.
  const stats=await page.evaluate(()=>{
    const centre=map.getCenter();
    state.events=Array.from({length:403},(_,i)=>({id:'load-'+i,category:i%2?'storms':'earthquakes',severity:i===402?'critical':'low',title:'Alert '+i,location:'Test',lat:centre.lat,lon:centre.lng,metric:'M5',timestamp:new Date().toISOString(),source:'Fixture',url:'https://example.org/'}));
    renderGlobeData();
    const pins=mapMarkers.map(m=>m.getElement());
    const start=performance.now();
    for(let i=0;i<10;i++)renderMapEventMarkers();
    const elapsed=performance.now()-start;
    const same=mapMarkers.every((m,i)=>m.getElement()===pins[i]);
    const grouped=visibleAlertGroups(filteredEvents());
    return {same,elapsed,markers:pins.length,total:grouped.reduce((n,g)=>n+g.events.length,0),risk:grouped[0].severity};
  });
  assert.ok(stats.same);assert.equal(stats.markers,1);assert.equal(stats.total,403);assert.equal(stats.risk,'critical');
  const group=page.locator('#map .map-symbol-host').first();
  if(touch)await group.tap();else await group.click();
  await page.waitForSelector('.alert-group[open]');
  assert.match(await page.locator('.alert-group .discovery-item').first().innerText(),/Alert 402/);
  assert.equal(await page.locator('.alert-group .discovery-item strong').count(),15);
  await page.locator('.alert-group .discovery-item').last().click();
  assert.equal(await page.locator('.alert-group .discovery-item strong').count(),30);
  await page.locator('.alert-group .reading-close').click();
  await page.evaluate(()=>{
    state.priority=true;renderMapEventMarkers();
    if(mapMarkers.length!==1||mapMarkers[0].options.title!=='Alert 402')throw Error('priority filter');
    state.priority=false;state.events=[];renderMapEventMarkers();
    if(alertPins.size)throw Error('stale alert pins');
  });
  console.log(name+' PASS 403 alerts, critical first, pagination, pin reuse '+JSON.stringify(stats));
  console.log(name+' PASS adaptive sizing, pan and page controls, lite toggle, 3D deferred');
  await page.locator('#view-button').click();
  await page.waitForFunction(()=>state.view==='globe'&&!!globe&&!!globe.renderer()?.getContext(),{},{timeout:20000});
  const event={id:'browser-event',category:'floods',severity:'high',title:'Flood browser fixture',location:'Palmas, Tocantins',summary:'Browser test fixture',metric:'HIGH',timestamp:new Date().toISOString(),source:'GDACS',lat:-10.24,lon:-48.3558,url:'https://www.gdacs.org/'};
  const article={title:'Enchente em Palmas (browser fixture)',url:'https://example.org/news',domain:'Browser fixture',language:'pt-BR',seendate:new Date().toISOString()};
  // Exercise the public discovery actions with fixtures, never publish test data.
  await page.evaluate(({event,article})=>{state.events=[event];state.news=[article];state.snapshot={...(state.snapshot||{}),brazilNews:[{...article,brState:'TO'}]};discoveryMunicipalities=null;},{event,article});
  await page.locator('#plan-open').click();
  assert.equal(await page.locator('#plan-free').getAttribute('aria-pressed'),'true');
  await page.locator('#plan-pro').click();
  assert.equal(await page.locator('body').getAttribute('data-edition'),'pro');
  await page.locator('#plan-query').fill('Palmas');
  await page.locator('#plan-results button').filter({hasText:'Palmas · TO'}).first().click({timeout:12000});
  await page.locator('#plan-radius').selectOption('100');
  assert.ok(await page.locator('#plan-places .discovery-item').count()>=1);
  assert.ok(await page.locator('#plan-body').evaluate(n=>n.scrollWidth<=n.clientWidth+2));
  await page.evaluate(()=>{window.print=()=>{window.fixtureReport=document.querySelector('#plan-print').innerText;window.dispatchEvent(new Event('afterprint'))}});
  await page.locator('#plan-report').click();
  assert.match(await page.evaluate(()=>window.fixtureReport),/Palmas/);
  assert.equal(await page.locator('#plan-print').count(),0);
  await page.locator('#plan-free').click();
  assert.equal(await page.locator('#plan-query').count(),0);
  await page.locator('#plan-pro').click();
  assert.equal(await page.locator('#plan-radius').inputValue(),'100');
  assert.match(await page.locator('#plan-places').textContent(),/Palmas/);
  await page.locator('#plan-free').click();
  await page.locator('#plan-close').click();
  console.log(name+' PASS editions, monitoring, radius, report content, free return');
  await page.locator('#discover-today').click();
  assert.match(await page.locator('#discover-today-list').textContent(),/Palmas/);
  assert.ok((await page.locator('#discover-audio-text').textContent()).length>80);
  await page.locator('[data-edition="timeline"]').click();
  assert.ok(await page.locator('#discover-today-list .daily-time').count()>=2);
  assert.ok(await page.locator('#discover-dialog .reading-body').evaluate(n=>n.scrollWidth<=n.clientWidth+2));
  await page.locator('#discover-today-list .daily-time button').first().click();
  await page.waitForSelector('#news-dialog[open],#event-dialog[open]');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#news-dialog[open],#event-dialog[open]',{state:'hidden'});
  assert.ok(await page.locator('#discover-dialog').isVisible());
  await page.locator('#discover-today-panel > .daily-tools').nth(1).locator('button').first().click();
  await page.waitForSelector('#daily-tv[open]');
  await page.locator('#daily-tv button').last().click();
  await page.locator('[data-edition="weather"]').click();
  await page.waitForSelector('#discover-today-list input');
  await page.locator('[data-edition="sources"]').click();
  assert.ok(await page.locator('#discover-today-list .daily-time').count()>0);
  await page.locator('#discover-close').click();
  await page.locator('#discover-search').click();
  await page.locator('#discover-query').fill('Palmas');
  await page.locator('#discover-form button').click();
  await page.waitForFunction(()=>document.querySelector('#discover-search-list').textContent.includes('Palmas')&&document.querySelector('#discover-search-list').textContent.includes('TO'));
  assert.ok(await page.evaluate(()=>discoveryMunicipalities?.length>=5500));
  await page.locator('#discover-close').click();
  await page.locator('#discover-near').click();
  await page.locator('#discover-choose').click();
  await page.locator('#discover-query').fill('Palmas');
  await page.locator('#discover-form button').click();
  await page.locator('#discover-search-list button').filter({hasText:'Palmas · TO'}).first().click();
  assert.match(await page.locator('#discover-near-list').textContent(),/Palmas/);
  await page.locator('#discover-radius').selectOption('100');
  assert.match(await page.locator('#discover-near-list').textContent(),/Palmas/);
  await page.locator('#discover-clear').click();
  assert.equal(await page.locator('#discover-near-list').textContent(),'');
  await context.grantPermissions(['geolocation'],{origin:base});
  await context.setGeolocation({latitude:event.lat,longitude:event.lon,accuracy:50});
  await page.locator('#discover-location').click();
  await page.waitForFunction(()=>document.querySelector('#discover-near-list').textContent.includes('Palmas'),{},{timeout:15000});
  assert.ok(await page.evaluate(()=>Math.abs(discoveryReference.lat+10.24)<.01));
  await page.locator('#discover-clear').click();
  assert.equal(await page.locator('#discover-near-list').textContent(),'');
  await page.locator('#discover-close').click();
  console.log(name+' PASS daily highlights, bulletin, real municipal index, search, manual nearby, geolocation and radius');
  const cases=[
    {id:'browser-event',mode:'event',dialog:'#event-dialog',close:'#event-close'},
    {id:'browser-region',mode:'region',dialog:'#news-dialog',close:'#news-close'},
    {id:'browser-conflict',mode:'conflict',dialog:'#conflict-dialog',close:'#conflict-close'},
    {id:'iss',mode:'iss',dialog:'#iss-dialog',close:'#iss-close'}
  ];
  for(const test of cases){
    await page.evaluate(({test,event,article})=>{
      Object.assign(state,{selected:null,selectedRegion:null,selectedConflict:null,events:[],newsRegions:[],conflictRegions:[],showRegions:false,showConflicts:false,showIss:false,iss:null});
      if(test.mode==='event')state.events=[event];
      if(test.mode==='region'){state.showRegions=true;state.newsRegions=[{id:test.id,kind:'region',name:'Tocantins',country:'Brazil',lat:event.lat,lon:event.lon,title:article.title,headline:article,articles:[article]}];}
      if(test.mode==='conflict'){state.showConflicts=true;state.conflictRegions=[{id:test.id,kind:'conflict-media',location:'Region fixture',referenceType:'admin1',lat:event.lat,lon:event.lon,title:article.title,headline:article,articles:[article]}];}
      if(test.mode==='iss'){state.showIss=true;state.iss={lat:event.lat,lon:event.lon,altitude:420,timestamp:new Date().toISOString()};}
      globe.pointOfView({lat:event.lat,lng:event.lon,altitude:1.6},0);renderGlobeData();
    },{test,event,article});
    const marker=page.locator('#globe-marker-overlay [data-marker-id="'+test.id+'"]');
    await marker.waitFor({state:'visible',timeout:15000});await marker.evaluate(el=>el.scrollIntoView({block:'center',inline:'center'}));
    const hit=await marker.evaluate(el=>{const r=el.getBoundingClientRect();const target=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {ok:target?.closest('.globe-map-symbol')===el,hit:target?.outerHTML.slice(0,500),rect:{x:r.x,y:r.y,width:r.width,height:r.height},viewport:[innerWidth,innerHeight]};});
    assert.equal(hit.ok,true,test.id+' not top hit target: '+JSON.stringify(hit));
    if(touch)await marker.tap({timeout:12000});else await marker.click({timeout:12000});
    await page.waitForFunction(sel=>document.querySelector(sel).open,test.dialog,{timeout:10000});
    if(test.mode==='event'){assert.match(await page.locator('#event-detail-location').textContent(),/Palmas/);assert.match(await page.locator('#event-media-links').textContent(),/Windy|WINDY|CÂMERAS/);assert.match(await page.locator('#event-plain-what').textContent(),/Palmas/);assert.equal(await page.locator('#event-technical').getAttribute('open'),null);await page.locator('#event-technical summary').click();assert.notEqual(await page.locator('#event-technical').getAttribute('open'),null);}
    if(test.mode==='region'||test.mode==='conflict'||test.mode==='event'){const id=test.mode==='region'?'news':test.mode;const transcript=await page.locator('#'+id+'-audio-text').textContent();assert.match(transcript,/Palmas/);assert.ok(transcript.length>80);assert.equal(await page.locator('#'+id+'-listen').isEnabled(),true);}
    const layout=await page.locator(test.dialog).evaluate(dialog=>{
      const header=dialog.querySelector('.reading-header'),body=dialog.querySelector('.reading-body'),close=header?.querySelector('button');
      if(!header||!body||!close)return {ok:false,reason:'missing separated header/body'};
      const h=header.getBoundingClientRect(),b=body.getBoundingClientRect(),c=close.getBoundingClientRect();
      const intersects=(a,z)=>Math.min(a.right,z.right)-Math.max(a.left,z.left)>1&&Math.min(a.bottom,z.bottom)-Math.max(a.top,z.top)>1;
      const floating=[...body.querySelectorAll('button')].filter(el=>el.getClientRects().length&&['absolute','fixed','sticky'].includes(getComputedStyle(el).position)).map(el=>el.id||el.className);
      const actions=body.querySelector('.reading-actions'),title=body.querySelector('h2'),media=body.querySelector('.media-links');
      const contentOverlap=actions&&[title,media].filter(Boolean).some(el=>intersects(actions.getBoundingClientRect(),el.getBoundingClientRect()));
      const before=c.top;body.scrollTop=body.scrollHeight;
      const after=close.getBoundingClientRect();const target=document.elementFromPoint(after.x+after.width/2,after.y+after.height/2);
      const result={ok:h.bottom<=b.top+1&&!intersects(c,b)&&!floating.length&&!contentOverlap&&Math.abs(after.top-before)<1&&target===close&&b.height>50,headerBottom:h.bottom,bodyTop:b.top,bodyHeight:b.height,floating,contentOverlap,closeHit:target===close};
      body.scrollTop=0;return result;
    });
    assert.equal(layout.ok,true,test.mode+' reading layout overlap: '+JSON.stringify(layout));
    console.log(name+' PASS separated controls '+test.mode);
    console.log(name+' OPEN PASS '+test.mode);
    await page.locator(test.close).click({timeout:10000});
    await page.waitForFunction(sel=>!document.querySelector(sel).open,test.dialog);
    console.log(name+' CLOSE PASS '+test.mode);
  }
  await page.evaluate(()=>{globe.pointOfView({lat:10.24,lng:131.6442,altitude:1.6},0);});
  await page.waitForFunction(()=>document.querySelector('#globe-marker-overlay [data-marker-id="iss"]').hidden,{},{timeout:10000});
  await page.locator('#view-button').click();
  await page.waitForFunction(()=>state.view==='map'&&document.querySelector('#globe-marker-overlay').hidden);
  assert.deepEqual(errors,[], 'uncaught browser errors');
  console.log(name+' PASS back hemisphere + 2D switch');
  await context.close();
 }
}finally{await browser?.close();server.close();}

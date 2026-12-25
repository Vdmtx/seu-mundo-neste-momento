// Real Chromium, local production entry point and the actual committed NOAA grids.
// No public-site visits, no Analytics. Other unrelated providers blocked intentionally.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
const {chromium}=await import(pathToFileURL(join(process.env.RUNNER_TEMP,'smnm-browser/node_modules/playwright/index.mjs')).href);
const root=process.cwd(),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml'};
const metadata=JSON.parse(await readFile('data/ocean-thermal.json','utf8')), expected={};
for(const layer of ['sst','anomaly']){
 const bytes=gunzipSync(await readFile('data/'+metadata.layers[layer].path));
 expected[layer]=bytes.readInt16LE((360*1440+160)*2)*.01;
}
const air=JSON.parse(await readFile('data/temperature.json','utf8'));
const native=JSON.parse(await readFile('data/air-thermal-native.json','utf8'));
const expectedAir=gunzipSync(await readFile('data/'+native.layers.air.path)).readInt16LE((360*1440+160)*2)*.01;
const server=createServer(async(req,res)=>{
 try{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);const path=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(!path.startsWith(root+'/')){res.writeHead(403);res.end();return;}
 const content=pathname==='/data/snapshot.json'?JSON.stringify({generatedAt:new Date().toISOString(),events:[],temperatureGrid:air,airQuality:[],sources:{}}):await readFile(path);
 res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream'});res.end(content);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
let browser;
const cdnFiles=new Map([
 ['/leaflet@1.9.4/dist/leaflet.css','leaflet.css'],
 ['/leaflet@1.9.4/dist/leaflet.js','leaflet.js'],
 ['/globe.gl@2.46.1/dist/globe.gl.min.js','globe.gl.min.js']
]);
async function cdn(route,u){
 const filename=cdnFiles.get(u.pathname);
 if(!process.env.TEST_CDN_DIR||!filename)return route.continue();
 return route.fulfill({body:await readFile(join(process.env.TEST_CDN_DIR,filename)),contentType:filename.endsWith('.css')?'text/css':'text/javascript',headers:{'access-control-allow-origin':'*'}});
}
try{
 const launch={headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']};
 if(process.env.CHROME_BIN)launch.executablePath=process.env.CHROME_BIN;else launch.channel='chrome';
 browser=await chromium.launch(launch);
 for(const viewport of [{width:1440,height:900},{width:390,height:844},{width:320,height:700}]){
  const touch=viewport.width<500;
  const context=await browser.newContext({viewport,hasTouch:touch,isMobile:touch,deviceScaleFactor:1,locale:'pt-BR'});
  const page=await context.newPage();const errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin===base){requests.push(u.pathname);return route.continue();}if(u.hostname==='unpkg.com')return cdn(route,u);return route.abort()});
  await page.goto(base,{waitUntil:'domcontentloaded'});try{await page.waitForFunction(()=>typeof map!=='undefined'&&map&&state.temperatureGrid)}catch(e){console.error('Initial UI:',errors,await page.evaluate(()=>({L:typeof L,app:typeof map,selector:!!document.querySelector('#thermal-mode'),body:document.body.innerText.slice(0,400)})));throw e;}
  assert.equal(await page.locator('#thermal-mode option[value="anomaly"]').isDisabled(),true);
  assert.equal(requests.some(p=>p.includes('ocean-thermal')&&p.startsWith('/data/')),false,'no ocean data on initial air view');
  await page.locator('#thermal-mode').selectOption('sst');
  await page.waitForFunction(()=>state.oceanActive?.mode==='sst');
  assert.equal(await page.evaluate(()=>temperatureAt(0,-140)),expected.sst);
  assert.equal(await page.evaluate(()=>temperatureAt(-10.18,-48.33)),null);
  await page.waitForFunction(()=>document.querySelector('#temperature-legend').textContent.includes('NOAA/NCEI OISST'));
  assert.equal(await page.locator('#temperature-legend').isVisible(),true);
  assert.match(await page.locator('#temperature-legend').textContent(),/NOAA\/NCEI OISST v2.1/);
  await page.evaluate(()=>map.setView([-.125,-139.875],7,{animate:false}));
  await page.locator('#map').scrollIntoViewIfNeeded();
  const position=await page.evaluate(()=>{const p=map.latLngToContainerPoint([-.125,-139.875]);return{x:p.x,y:p.y}});
  if(touch)await page.locator('#map').tap({position});else await page.locator('#map').click({position});
  await page.waitForFunction(()=>document.querySelector('#thermal-point-value').textContent.includes('°C'));
  const pointValue=await page.locator('#thermal-point-value').textContent();
  assert.ok(pointValue.includes(new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1,minimumFractionDigits:1}).format(expected.sst)),pointValue);
  assert.equal(await page.locator('#thermal-point').isVisible(),true);
  await page.locator('#thermal-point').scrollIntoViewIfNeeded();
  assert.equal(await page.locator('#thermal-comparison').isVisible(),false);
  assert.equal(requests.some(p=>p.includes('/data/ocean-anomaly')),false,'citizen SST does not fetch anomaly');
  await page.evaluate(()=>{state.events=[{id:'test-marker',category:'earthquakes',severity:'high',title:'Synthetic QA marker',location:'Test',lat:-.125,lon:-139.875,metric:'M5',timestamp:new Date().toISOString(),source:'Fixture',url:'https://example.org/'}];renderGlobeData();});
  await page.waitForFunction(()=>mapMarkers.length===1);
  await page.locator('#advanced-mode').click();
  await page.locator('#thermal-mode').selectOption('anomaly');
  await page.waitForFunction(()=>state.oceanActive?.mode==='anomaly'&&Number.isFinite(comparison?.anomaly));
  assert.equal(await page.evaluate(()=>temperatureAt(0,-140)),expected.anomaly);
  assert.equal(await page.evaluate(()=>mapMarkers.length),1);
  const signed=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1,minimumFractionDigits:1,signDisplay:'always'}).format(expected.anomaly);
  assert.ok((await page.locator('#thermal-point-value').textContent()).includes(signed));
  assert.match(await page.locator('#thermal-comparison-values').textContent(),/1971–2000/);
  assert.ok(await page.locator('.thermal-controls').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
  assert.ok(await page.locator('#thermal-point').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
  if(viewport.width===1440){
   await page.locator('#view-button').click();
   await page.waitForFunction(()=>state.view==='globe'&&activeGlobeTexture.startsWith('data:image/jpeg'),{},{timeout:45000});
   assert.ok(await page.evaluate(()=>globe&&state.oceanActive?.mode==='anomaly'));
   await page.locator('#view-button').click();await page.waitForFunction(()=>state.view==='map');
  }
  await page.locator('#theme-button').click();
  await page.locator('#citizen-mode').click();
  await page.waitForFunction(()=>state.thermalMode==='sst'&&state.oceanActive?.mode==='sst');
  assert.equal(await page.locator('#thermal-comparison').isVisible(),false);
  await page.locator('#thermal-mode').selectOption('air');await page.waitForFunction(()=>state.thermalMode==='air'&&state.temperatureGrid);
  assert.equal(await page.locator('#thermal-mode').inputValue(),'air');
  if(air.observedAt===native.observedAt&&air.modelRun===native.modelRun&&Date.parse(native.observedAt)<=Date.now()){
   await page.waitForFunction(()=>!!currentNativeAir());
   assert.equal(await page.evaluate(()=>airPointValue(0,-140).value),expectedAir);
   assert.match(await page.locator('#thermal-point-meta').textContent(),/0.25°/);
  }
  assert.equal(errors.length,0,errors.join('\n'));
  console.log(viewport.width+'px: initial air, on-demand real SST, citizen/advanced, comparison, theme, no overflow'+(viewport.width===1440?', Globe 3D':''));
  await context.close();
 }
 const fail=await browser.newContext({viewport:{width:390,height:844},locale:'pt-BR'});
 const p=await fail.newPage();
 await p.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin===base){if(u.pathname==='/data/ocean-thermal.json')return route.fulfill({status:503,body:'not available'});return route.continue();}if(u.hostname==='unpkg.com')return cdn(route,u);return route.abort()});
 await p.goto(base,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof map!=='undefined'&&map&&state.temperatureGrid);
 await p.locator('#thermal-mode').selectOption('sst');
 await p.waitForFunction(()=>document.querySelector('#temperature-legend').textContent.includes('indisponíveis'));
 assert.equal(await p.evaluate(()=>temperatureAt(0,-140)),null);
 assert.equal(await p.evaluate(()=>map.hasLayer(temperatureLayer)),false);
 await fail.close();console.log('NOAA manifest failure: explicit unavailable, no substituted air values');
}finally{await browser?.close();server.close();}

import test from 'node:test';
import assert from 'node:assert/strict';
import { selectTemperature, PRIMARY_MAX_AGE_MS, FALLBACK_MAX_AGE_MS } from './temperature-policy.mjs';
import { verifyPublished } from './verify-published.mjs';

const now = Date.parse('2026-12-07T12:00:00Z');
const iso = ago => new Date(now - ago).toISOString();
const row = (ago, extra = {}) => ({ observedAt: iso(ago), step: 1, rows: 1, columns: 2, values: [17, null], ...extra });
const primary = ago => row(ago, { model: 'GFS 0.25°', modelRun: iso(5_000), nativeResolution: .25, texture: 'data/temperature-globe.webp' });
const fallback = ago => row(ago, { model: 'gfs_seamless', step: 12 });

test('prefere NOAA válida mesmo com contingência mais recente', () => {
  assert.equal(selectTemperature(primary(PRIMARY_MAX_AGE_MS - 1), fallback(2000), now).quality, 'primary');
});
test('grade NOAA vence pelo horário válido, não pela data do arquivo', () => {
  assert.equal(selectTemperature({ ...primary(PRIMARY_MAX_AGE_MS), generatedAt: iso(0) }, fallback(1000), now).quality, 'fallback');
});
test('aceita contingência legada e rejeita grade vencida, futura ou truncada', () => {
  assert.equal(selectTemperature(fallback(1000), null, now).quality, 'fallback');
  assert.equal(selectTemperature(primary(-1), fallback(FALLBACK_MAX_AGE_MS), now), null);
  assert.equal(selectTemperature({ ...primary(1000), values: [17] }, null, now), null);
});
function fixture(grid, gridFile, remote = {}, opts = {}) {
  const snapshot = JSON.stringify({ generatedAt: iso(0), temperatureGrid: grid });
  const files = { 'data/snapshot.json': snapshot, [gridFile]: JSON.stringify(grid), 'data/temperature-globe.webp': 'webp' };
  const seen = [];
  return {
    seen,
    options: {
      read: async path => Buffer.from(files[path]),
      fetcher: async url => {
        assert.equal(url.origin, 'https://example.test');
        assert.match(url.pathname, /^\/map\/data\//);
        assert.ok(url.searchParams.get('verify'));
        const path = url.pathname.slice('/map/'.length);
        seen.push(path);
        const body = typeof remote[path] === 'function' ? remote[path]() : remote[path] ?? files[path];
        return new Response(body ?? null, { status: body == null ? 404 : 200 });
      },
      sleep: async () => {},
      attempts: 2,
      ...opts
    }
  };
}
test('verifica snapshot, grade NOAA e textura na URL de projeto', async () => {
  const { options } = fixture(primary(1000), 'data/temperature.json');
  const result = await verifyPublished('https://example.test/map', options);
  assert.deepEqual(result.paths, ['data/snapshot.json', 'data/temperature.json', 'data/temperature-globe.webp']);
});
test('espera a propagação da contingência sem exigir textura NOAA', async () => {
  let hits = 0;
  const grid = fallback(1000);
  const { options, seen } = fixture(grid, 'data/temperature-fallback.json', {
    'data/temperature-fallback.json': () => ++hits === 1 ? 'versão antiga' : JSON.stringify(grid)
  });
  await verifyPublished('https://example.test/map/', options);
  assert.equal(hits, 2);
  assert.equal(seen.includes('data/temperature-globe.webp'), false);
});
test('não aceita o deploy se o snapshot público continuar atrasado', async () => {
  const { options } = fixture(primary(1000), 'data/temperature.json', { 'data/snapshot.json': 'antigo' }, { attempts: 1 });
  await assert.rejects(verifyPublished('https://example.test/map/', options), /conteúdo público diferente/);
});

test('modo Só temperatura limpa as esferas e outras sobreposições, sem alterar preferências', async () => {
  const { readFile } = await import('node:fs/promises');
  const vm = await import('node:vm');
  const app = await readFile(new URL('../app.js', import.meta.url), 'utf8');
  const block = (start, end) => app.slice(app.indexOf('function ' + start + '('), app.indexOf('function ' + end + '('));
  const state = { temperatureOnly: false, showTemperature: false, showAir: true, showIss: true,
    showRegions: true, showConflicts: true, showDaylight: true, showAurora: false,
    showSatellite: true, view: 'globe', iss: { altitude: 420 }, issTrail: [1, 2],
    newsRegions: [{ id: 'news' }], conflictRegions: [{ id: 'conflict' }],
    airQuality: [{ lat: 0, lon: 0, aqi: 40, pm25: 5 }] };
  const ev = { id: 'quake', category: 'earthquakes', severity: 'high', metric: '5.0' };
  const layers = {};
  const globe = Object.fromEntries(['pointsData', 'polygonsData', 'htmlElementsData', 'pathsData', 'ringsData']
    .map(key => [key, rows => { layers[key] = rows; }]));
  const controls = { '#temperature-toggle': {}, '#temperature-status': {}, '#temperature-only-button': { setAttribute() {} } };
  let removed = 0;
  const context = vm.createContext({
    state, globe, renderGlobeMarkers: rows => { layers.htmlElementsData = rows; }, map: null, mapMarkers: [{ remove: () => removed++ }], $: key => controls[key], t: key => key, airColor: () => '#666', severityColors: {},
    syncLayerStatus() {}, updateGlobeTexture() {}, updateTemperaturePresentation() {}, auroraGlobeSurface: () => [], terminatorPath: () => 'terminator',
    toggleSatellite() {}, loadTemperature() {}, filteredEvents: () => [ev], clusterGlobeEvents: e => e, displayEventTitle: () => '',
  });
  vm.runInContext(block('temperatureVisible','loadTemperature').replace(/async $/, '') + block('environmentPoints','renderMapRegions') + block('renderGlobeData','focusCoordinate'), context);
  vm.runInContext('renderGlobeData()', context);
  assert.equal(layers.pointsData.length, 0);
  assert.equal(layers.htmlElementsData.length, 4);
  vm.runInContext('setTemperatureOnly(true); renderGlobeData()', context);
  for (const rows of Object.values(layers)) assert.equal(rows.length, 0);
  assert.equal(controls['#temperature-toggle'].checked, true);
  assert.equal(state.showTemperature, false);
  assert.equal(state.showAir, true);
  assert.equal(state.showSatellite, true);
  vm.runInContext('map = {}; renderMapEventMarkers(); map = null', context);
  assert.equal(removed, 1);
  vm.runInContext('setTemperatureOnly(false); renderGlobeData()', context);
  assert.equal(layers.pointsData.length, 0);
  assert.equal(layers.htmlElementsData.length, 4);
  assert.equal(controls['#temperature-toggle'].checked, false);
  assert.equal(controls['#temperature-toggle'].disabled, false);
});

test('no generic environmental circles or video hub; ISS and event media controls remain',async()=>{
  const {readFile}=await import('node:fs/promises');
  const app=await readFile(new URL('../app.js',import.meta.url),'utf8');
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
  assert.doesNotMatch(app,/L\.circleMarker\(/);
  const stage=html.slice(html.indexOf('class="stage-actions"'),html.indexOf('class="visual-shell"'));
  assert.doesNotMatch(stage,/id="videos-stage-button"/);assert.match(stage,/id="iss-stage-button"/);assert.match(html,/id="event-media-links"/);
  assert.match(html,/id="local-air-card"/);assert.match(app,/renderLocalAir\(lat,lon\)/);
});

test('Windy uses selected coordinates and rejects missing or invalid positions',async()=>{
 const {readFile}=await import('node:fs/promises');const vm=await import('node:vm');
 const src=await readFile(new URL('../media-context.js',import.meta.url),'utf8');
 const block=src.slice(src.indexOf('function cameraDirectory('),src.indexOf('function cameraLinksAt('));
 const c=vm.createContext({state:{snapshot:{eventCoverage:{},events:[],brazilCityHighlights:[]}}});vm.runInContext(block,c);
 assert.equal(vm.runInContext('cameraDirectory(-10.24,-48.3558)',c),'https://www.windy.com/-Webcams/webcams?webcams,-10.240000,-48.355800,12,d:picker');
 assert.equal(vm.runInContext('cameraDirectory(91,0)',c),null);
 assert.equal(vm.runInContext('cameraDirectory(null,0)',c),null);
 assert.equal(vm.runInContext("cameraArticleLocation({url:'https://example.org/a'})",c),null);
 assert.equal(vm.runInContext("cameraArticleLocation({topic:'conflict-media'})",c),null);
});

test('3D HTML markers receive pointer events and dispatch every marker category',async()=>{
 const {readFile}=await import('node:fs/promises');const vm=await import('node:vm');
 const app=await readFile(new URL('../app.js',import.meta.url),'utf8');
 const css=await readFile(new URL('../enhancements.css',import.meta.url),'utf8');
 const actions=[],state={};let stopped=0,prevented=0;
 const document={createElement(tag){return {tag,style:{},dataset:{},listeners:{},setAttribute(){},addEventListener(name,fn){this.listeners[name]=fn;}};}};
 const ctx=vm.createContext({document,state,symbolSvg:()=>'<svg></svg>',symbolKind:p=>p.kind,symbolLabel:p=>p,
   globe:{pointOfView:()=>actions.push('zoom')},renderGlobeData:()=>actions.push('render'),
   selectEvent:id=>actions.push('event:'+id),selectConflictRegion:p=>actions.push('conflict:'+p.id),selectRegion:p=>actions.push('region:'+p.id),
   openIssPanel:()=>actions.push('iss'),openNewsPreview:()=>actions.push('news'),loadWeather:()=>actions.push('weather')});
 vm.runInContext(app.slice(app.indexOf('function activateGlobePoint('),app.indexOf('function currentTheme(')),ctx);
 for(const [point,expected] of [
   [{id:'e',eventId:'e',kind:'event'},'event:e'],[{id:'c',kind:'conflict-media'},'conflict:c'],
   [{id:'r',kind:'region'},'region:r'],[{id:'iss',kind:'iss'},'iss'],[{id:'w',kind:'weather'},'weather']
 ]){
   ctx.point=point;const button=vm.runInContext('globeHtmlElement(point)',ctx);
   assert.equal(button.style.pointerEvents,'auto');assert.equal(button.style.touchAction,'manipulation');
   assert.equal(button.type,'button');assert.equal(button.dataset.markerId,point.id);
   const ev={stopPropagation(){stopped++;},preventDefault(){prevented++;}};
   button.listeners.pointerdown(ev);button.listeners.touchstart(ev);button.onclick(ev);
   assert.equal(actions.at(-1),expected);
 }
 assert.equal(stopped,15);assert.equal(prevented,5);
 ctx.point={id:'cluster',kind:'event',clusterEvents:[{},{}],lat:1,lon:2};
 vm.runInContext('activateGlobePoint(point)',ctx);
 assert.equal(state.expandedGlobeCluster,'cluster');assert.deepEqual(actions.slice(-2),['zoom','render']);
 assert.match(css,/\.globe-map-symbol\s*\{[^}]*pointer-events:\s*auto/);
 assert.match(app,/\.onPointClick\(activateGlobePoint\)/);
});

test('2D and 3D marker actions survive missing or failing analytics',async()=>{
 const {readFile}=await import('node:fs/promises');const vm=await import('node:vm');
 const app=await readFile(new URL('../app.js',import.meta.url),'utf8');
 const globeFn=app.match(/^function activateGlobePoint\([\s\S]*?^\}/m)?.[0];
 const mapFn=app.match(/^function reconcilePins\([\s\S]*?^\}/m)?.[0];
 assert.ok(globeFn);assert.ok(mapFn);
 for(const mode of ['missing','working','throws']){
  const events=[],opened=[];let click;
  const ctx=vm.createContext({selectEvent:id=>opened.push(id),map:{},compactMap:{matches:true},
   L:{marker:()=>({addTo(){return this},on(name,handler){assert.equal(name,'click');click=handler;}})}});
  if(mode!=='missing')ctx.smnmTrack=name=>{events.push(name);if(mode==='throws')throw new Error('analytics unavailable');};
  vm.runInContext(globeFn+'\n'+mapFn,ctx);
  vm.runInContext("activateGlobePoint({eventId:'3D'})",ctx);
  ctx.open2D=()=>opened.push('2D');
  vm.runInContext("reconcilePins(new Map(),[{key:'m',lat:0,lon:0,action:open2D}])",ctx);
  click();
  assert.deepEqual(opened,['3D','2D'],mode);
  assert.deepEqual(events,mode==='missing'?[]:['globe_marker','map_marker'],mode);
 }
});

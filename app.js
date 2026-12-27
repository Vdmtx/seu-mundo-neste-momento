/* Seu Mundo Neste Momento — dados públicos reais; nenhuma leitura é simulada. */
const API = {
  usgs: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson',
  eonet: 'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=250',
  iss: 'https://api.wheretheiss.at/v1/satellites/25544',
  kp: 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json',
  mag: 'https://services.swpc.noaa.gov/json/rtsw/rtsw_mag_1m.json',
  plasma: 'https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json',
  aurora: 'https://services.swpc.noaa.gov/json/ovation_aurora_latest.json',
  weather: 'https://api.open-meteo.com/v1/forecast'
};
const refresh = { world: 300000, snapshot: 900000, iss: 10000, space: 300000, temperature: 1800000 };
const CARTO_BASEMAP_KEY = 'cb1_25k6_1_cf2c5e6bbca5260db3c5d1ac';
const NEWS_MAX_AGE = 24 * 60 * 60 * 1000;
const state = {
  events: [], sources: new Map(), iss: null, issTrail: [], space: null, temperature: [], temperatureGrid: null, aurora: [], airQuality: [], news: [], conflictNews: [], admin1: [], newsRegions: [], conflictRegions: [],
  thermalMode: 'air', oceanActive: null, selected: null, selectedRegion: null, category: 'all', priority: false, showTemperature: true, showAurora: false, temperatureOnly: false,
  showAir: true, showIss: false, showRegions: false, showConflicts: true, showDaylight: true, showSatellite: true,
  view: 'map', updatedAt: null, snapshot: null, notificationsReady: false, newsQuery: null, selectedConflict: null, expandedGlobeCluster: null,
  myWorld: readMyWorld(), myWorldActive: false, detailRegion: null, worldPhase:'loading'
};
const categories = [['all', '00', 'cat.all'], ['earthquakes', '01', 'cat.earthquakes'], ['wildfires', '02', 'cat.wildfires'], ['storms', '03', 'cat.storms'], ['volcanoes', '04', 'cat.volcanoes'], ['floods', '05', 'cat.floods'], ['tsunamis', '06', 'cat.tsunamis'], ['landslides', '07', 'cat.landslides'], ['damFailures', '08', 'cat.damFailures'], ['other', '09', 'cat.other'], ['hazmat', '!', 'cat.hazmat'], ['nuclear', '!!', 'cat.nuclear']];
const myWorldCategoryIds = ['earthquakes', 'wildfires', 'storms', 'volcanoes', 'floods', 'tsunamis', 'landslides', 'damFailures', 'other'];
const MY_WORLD_KEY = 'my-world-preferences-v1';
const severityColors = { critical: '#ff455d', high: '#ff9e44', medium: '#f0d95f', low: '#63a9ff' };
const $ = selector => document.querySelector(selector);
const t = (key, variables = {}) => window.i18n?.t(key, variables) ?? key;
const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

function readMyWorld() {
  const fallback = { regions: [], categories: [], preferredView: 'map' };
  try {
    const stored = JSON.parse(localStorage.getItem('my-world-preferences-v1') || 'null');
    if (!stored || typeof stored !== 'object') return fallback;
    const regions = Array.isArray(stored.regions) ? stored.regions.filter(region => region && typeof region.id === 'string' && typeof region.name === 'string' && Number.isFinite(Number(region.lat)) && Number.isFinite(Number(region.lon))).slice(0, 20).map(region => ({ id: region.id, name: region.name, country: String(region.country || ''), uf:String(region.uf||''),admin1:String(region.admin1||''),admin2:String(region.admin2||''),kind:region.kind||'region', lat: Number(region.lat), lon: Number(region.lon) })) : [];
    const allowed = new Set(['earthquakes', 'wildfires', 'storms', 'volcanoes', 'floods', 'tsunamis', 'landslides', 'damFailures', 'other']);
    const selectedCategories = Array.isArray(stored.categories) ? [...new Set(stored.categories.filter(category => allowed.has(category)))] : [];
    return { regions, categories: selectedCategories, preferredView: stored.preferredView === 'globe' ? 'globe' : 'map' };
  } catch { return fallback; }
}
function saveMyWorld() {
  try { localStorage.setItem(MY_WORLD_KEY, JSON.stringify(state.myWorld)); } catch { /* armazenamento local pode estar desativado */ }
  updateMyWorldButton();
}

function symbolKind(item = {}) {
  if (item.symbol) return item.symbol;
  if (item.kind === 'conflict-media') return 'conflict';
  if (item.kind === 'region') return 'news';
  if (item.kind === 'iss') return 'iss';
  if (item.kind === 'aurora') return 'aurora';
  if (item.kind === 'air') return 'air';
  if (/^NOAA PA|^NOAA PH/.test(item.source || '')) return 'tsunami';
  return item.category || item.kind || 'other';
}
function symbolGlyph(kind) {
  const glyphs = {
    all: '<path d="M7 7h4v4H7zM13 7h4v4h-4zM7 13h4v4H7zM13 13h4v4h-4z"/>',
    earthquakes: '<path d="M4.5 12h4l2-5 3 10 2-5h4"/>',
    wildfires: '<path d="M12.2 4.2c1.1 3.2-2.1 4.2-.8 7.1.8-1 1.8-1.9 2-3.2 3.2 2.8 4.5 5.7 2.8 8.7-1.7 3.1-6.8 3.2-8.6.2-1.7-2.8-.3-5.4 2.5-8.2-.2 2.1.4 3.4 1.2 4.1-.1-3 2.7-4.7.9-8.7z"/>',
    storms: '<path d="M18.8 9.3c-1.5-3.7-7.5-4.2-10.3-1.5-3.1 3-1.1 7.7 2.8 8.1 3.5.4 5.6-3.3 3.4-5.5-1.5-1.5-4.2-.4-3.9 1.5.2 1.1 1.5 1.5 2.2.8"/>',
    volcanoes: '<path d="M3.8 19 9.7 8.5l2.3 3.2 2.1-3.2L20.2 19zM11.2 6.4c-1.3-1-.8-2.2.1-2.8M14 6.2c1.4-1 .9-2.2 0-3"/>',
    floods: '<path d="M3.5 9.5c2.2-1.8 4.3 1.8 6.5 0s4.3 1.8 6.5 0 3.8.7 4 .9M3.5 14c2.2-1.8 4.3 1.8 6.5 0s4.3 1.8 6.5 0 3.8.7 4 .9M3.5 18.5c2.2-1.8 4.3 1.8 6.5 0s4.3 1.8 6.5 0 3.8.7 4 .9"/>',
    tsunami: '<path d="M3.5 16.8c3.8-6.5 8.1-7.8 11.7-5.7-2.1-.1-3.7 1-4 2.6 2.5-1.1 5.5-.7 8.3 1.7-4.2-.7-6.8 3.5-10.8 3.1-2.1-.2-3.8-.8-5.2-1.7z"/>',
    tsunamis: '<path d="M3.5 16.8c3.8-6.5 8.1-7.8 11.7-5.7-2.1-.1-3.7 1-4 2.6 2.5-1.1 5.5-.7 8.3 1.7-4.2-.7-6.8 3.5-10.8 3.1-2.1-.2-3.8-.8-5.2-1.7z"/>',
    landslides: '<path d="M4 18h16M5 16l5-9 3 5 2-3 4 7M10 13l2 2M14 14l2 2"/>',
    damFailures: '<path d="M5 6v12M19 6v12M5 9h14M9 9v9M15 9v9M3 19h18"/>',
    hazmat: '<circle cx="12" cy="12" r="2"/><circle cx="12" cy="7" r="3"/><circle cx="7.7" cy="14.6" r="3"/><circle cx="16.3" cy="14.6" r="3"/>',
    nuclear: '<circle cx="12" cy="12" r="1.5"/><path d="M12 10 9.2 5.1A7.8 7.8 0 0 1 14.8 5zM10.2 13 4.6 13a7.8 7.8 0 0 0 2.8 4.8zM13.8 13l2.8 4.8a7.8 7.8 0 0 0 2.8-4.8z"/>',
    conflict: '<rect x="5" y="5" width="14" height="14" rx="1"/><path d="M8 8h5M8 11h8M8 14h5M16.5 14v3M16.5 18.5v.1"/>',
    news: '<path d="M5 6h11.5A2.5 2.5 0 0 1 19 8.5V18H7a2 2 0 0 1-2-2zM8 9h6M8 12h8M8 15h5"/>',
    iss: '<path d="M9 9h6v6H9zM3 6l5 2-2 4-4-2zM21 18l-5-2 2-4 4 2zM12 3v4M12 17v4"/>',
    aurora: '<path d="M4 16c3.2-7.5 6.4-7.5 9.6 0M9 17c3.2-7.5 6.4-7.5 9.6 0"/>',
    air: '<path d="M4 9h10c3.2 0 3.2-4 0-4-1.4 0-2.3.8-2.5 1.8M4 13h14c3.2 0 3.2 4 0 4-1.4 0-2.3-.8-2.5-1.8M4 17h7"/>',
    other: '<path d="M12 4.5 19.5 12 12 19.5 4.5 12zM12 8v5M12 16v.1"/>'
  };
  return glyphs[kind] || glyphs.other;
}
function symbolSvg(kind, color = '#60e6da', selected = false) {
  const accent = selected ? '#c7ff4a' : color;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.4" fill="#071017" fill-opacity=".92" stroke="${accent}" stroke-width="${selected ? 2 : 1.35}"/><g fill="none" stroke="#eef7f5" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">${symbolGlyph(kind)}</g></svg>`;
}
function symbolMarkup(kind, color, selected = false) { return `<span class="event-symbol" aria-hidden="true">${symbolSvg(kind, color, selected)}</span>`; }
const leafletIconCache = new Map();
function leafletSymbolIcon(kind, color, selected = false, size = 28, count = 1) {
  count=Math.min(count,100);
  const key = `${kind}-${color}-${selected}-${size}-${count}`;
  const badge = count > 1 ? `<b class="map-symbol-count">${count > 99 ? '99+' : count}</b>` : '';
  if (!leafletIconCache.has(key)) leafletIconCache.set(key, L.divIcon({ className: 'map-symbol-host', html: `<span class="map-symbol ${selected ? 'selected' : ''}">${symbolSvg(kind, color, selected)}${badge}</span>`, iconSize: [size, size], iconAnchor: [size / 2, size / 2], tooltipAnchor: [0, -size / 2] }));
  return leafletIconCache.get(key);
}
function symbolLabel(kind) {
  const keys = { earthquakes: 'cat.earthquakes', wildfires: 'cat.wildfires', storms: 'cat.storms', volcanoes: 'cat.volcanoes', floods: 'cat.floods', tsunamis: 'cat.tsunamis', landslides: 'cat.landslides', damFailures: 'cat.damFailures', hazmat: 'cat.hazmat', nuclear: 'cat.nuclear', other: 'cat.other', tsunami: 'cat.tsunamis' };
  return t(keys[kind] || 'cat.other');
}

function safeUrl(value) { try { const url = new URL(String(value)); return ['http:', 'https:'].includes(url.protocol) ? url.href : '#'; } catch { return '#'; } }
function timeoutFetch(url, options = {}, ms = 15000) { const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), ms); return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer)); }
async function json(url, ms = 15000) { const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),ms); try{const response=await fetch(url,{headers:{Accept:'application/json'},signal:controller.signal});if(!response.ok)throw new Error(`HTTP ${response.status}`);return await response.json();}finally{clearTimeout(timer);} }
function source(id, label, ok, count = 0, message = '', publishedAt = null, staleAfterMs = null) { state.sources.set(id, { id, label, ok, count, message, publishedAt, staleAfterMs, checkedAt: new Date().toISOString() }); renderSources(); }
function riskForQuake(magnitude) { return magnitude >= 6.5 ? 'critical' : magnitude >= 5.5 ? 'high' : magnitude >= 4.5 ? 'medium' : 'low'; }
function naturalCategory(raw = '') { const text = raw.toLowerCase(); if (text.includes('wildfire')) return 'wildfires'; if (text.includes('storm') || text.includes('cyclone') || text.includes('severe')) return 'storms'; if (text.includes('volcano')) return 'volcanoes'; if (text.includes('tsunami')) return 'tsunamis'; if (text.includes('landslide')) return 'landslides'; if (text.includes('flood')) return 'floods'; return 'other'; }
function naturalRisk(category, date) { const hours = (Date.now() - new Date(date).getTime()) / 36e5; if (category === 'volcanoes' || category === 'storms') return hours < 48 ? 'high' : 'medium'; if (category === 'wildfires' || category === 'floods') return hours < 72 ? 'medium' : 'low'; return 'low'; }
function fmtTime(value, withDate = false) { const date = new Date(value); if (value == null || Number.isNaN(+date)) return '—'; return new Intl.DateTimeFormat(window.i18n.locale(), {day:'2-digit',month:'short',...(date.getUTCFullYear()!==new Date().getUTCFullYear()?{year:'numeric'}:{}),hour:'2-digit',minute:'2-digit',timeZone:'UTC'}).format(date) + ' UTC'; }
function timeAgo(value) { const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000)); const relative = new Intl.RelativeTimeFormat(window.i18n.locale(), { numeric: 'always', style: 'narrow' }); if (seconds < 60) return relative.format(-seconds, 'second'); if (seconds < 3600) return relative.format(-Math.floor(seconds / 60), 'minute'); return relative.format(-Math.floor(seconds / 3600), 'hour'); }
function sourceFreshness(item) {
  // EONET lists open events, often days old. Its last geometry is not the API's update clock.
  if(item.id==='eonet'&&item.ok){
    const checked=Date.parse(item.checkedAt), latest=Date.parse(item.publishedAt||'');
    const stale=Number.isFinite(checked)&&Date.now()-checked>refresh.world*2;
    const old=Number.isFinite(latest)&&Date.now()-latest>24*3600000;
    const eventText=Number.isFinite(latest)?t(old?'sources.eonetOld':'sources.eonetLatest',{time:fmtTime(item.publishedAt)}):t('sources.eonetEmpty');
    return {stale,old,recordAgeHours:old?Math.floor((Date.now()-latest)/3600000):null,text:t('sources.eonetChecked',{time:fmtTime(item.checkedAt)})+' · '+eventText};
  }
  const publishedDate = new Date(item.publishedAt); const hasPublication = item.publishedAt && !Number.isNaN(+publishedDate); const reference = hasPublication ? item.publishedAt : item.checkedAt; const age = Date.now() - new Date(reference).getTime(); const stale = item.ok && item.staleAfterMs != null && Number.isFinite(age) && age > item.staleAfterMs; return { stale, text: `${t(hasPublication ? 'sources.published' : 'sources.checked')} ${timeAgo(reference)}` }; }
function tableLast(raw) { if (!Array.isArray(raw) || !raw.length) return null; if (raw[0] && typeof raw[0] === 'object' && !Array.isArray(raw[0])) return raw.reduce((latest, row) => !latest || new Date(row.time_tag || 0) > new Date(latest.time_tag || 0) ? row : latest, null); if (raw.length < 2 || !Array.isArray(raw[0])) return null; const headers = raw[0]; for (let index = raw.length - 1; index > 0; index--) if (Array.isArray(raw[index])) return Object.fromEntries(headers.map((key, column) => [key, raw[index][column]])); return null; }
function num(value) { return SmnmIntegrity.num(value); }
function utcTimestamp(value) { return SmnmIntegrity.timestamp(value); }
function sample(rows, maximum) { if (rows.length <= maximum) return rows; const step = rows.length / maximum; return Array.from({ length: maximum }, (_, index) => rows[Math.floor(index * step)]); }
function kpScale(kp) { if (kp == null) return ['—','—']; if (kp < 5) return ['G0', t('kp.none')]; if (kp < 6) return ['G1', t('kp.minor')]; if (kp < 7) return ['G2', t('kp.moderate')]; if (kp < 8) return ['G3', t('kp.strong')]; if (kp < 9) return ['G4', t('kp.severe')]; return ['G5', t('kp.extreme')]; }

async function loadSnapshot() {
  try {
    const next = SmnmIntegrity.bulletin(await json(`data/snapshot.json?t=${Date.now()}`, 15000));
    if(!next)throw Error('Snapshot stale or invalid');
    source('snapshot','SMNM',true,next.events.length,'',next.generatedAt,45*60000);
    next.events = next.events.filter(event=>SmnmIntegrity.event(event)).map(event => ({ ...event, timestamp: utcTimestamp(event.timestamp) }));
    state.snapshot = next;
    state.airQuality = next.airQuality || [];
    renderLocalAir();
    state.temperatureGrid = next.temperatureGrid || null; if(thermalPoint&&!oceanMode())void loadNativeAir();
    state.temperature = [];
    state.news = next.news || [];
    syncLayerStatus();
    state.conflictNews = next.conflictNews || [];
    if (state.admin1.length) { rebuildNewsRegions(); rebuildConflictRegions(); }
    if(!next.newsOnly){
    source('gdacs', 'GDACS', next.sources?.gdacs === 'fulfilled', next.events.filter(event => event.source === 'GDACS').length, t('sources.snapshot15'), next.generatedAt, 45 * 60000);
    source('tsunami', 'NOAA TSUNAMI', next.sources?.tsunamiPaaq === 'fulfilled' || next.sources?.tsunamiPheb === 'fulfilled', next.events.filter(event => /^NOAA PA|^NOAA PH/.test(event.source)).length, t('sources.activeOnly'), next.generatedAt, 45 * 60000);
    source('air', 'OPEN-METEO AR', state.airQuality.length > 0, state.airQuality.length, t('sources.grid15'), next.generatedAt, 45 * 60000);
    source('temperature-grid', state.temperatureGrid?.source || 'NOAA GFS', Boolean(state.temperatureGrid), state.temperatureGrid?.values?.filter(Number.isFinite).length || 0, '', state.temperatureGrid?.observedAt || null, 8 * 3600000);
    }else{
      for(const id of ['gdacs','tsunami','air','temperature-grid'])state.sources.delete(id);
    }
    source('news-cache', 'GOOGLE NEWS RSS', state.news.length > 0, state.news.length, t('sources.newsCache'), next.generatedAt, 45 * 60000);
    source('conflict-media', 'GOOGLE NEWS / CONFLITOS', state.conflictNews.length > 0, state.conflictNews.length, t('sources.conflictMedia'), next.generatedAt, 45 * 60000);
  } catch(error) {
    const previous=state.snapshot;
    if(previous&&!SmnmIntegrity.recent(previous.generatedAt,45*60000)){
      state.snapshot=SmnmIntegrity.bulletin(previous);
      state.news=state.snapshot?.news||[];state.conflictNews=state.snapshot?.conflictNews||[];
      state.airQuality=[];state.temperatureGrid=null;
      if(state.admin1.length){rebuildNewsRegions();rebuildConflictRegions()}
    }
    source('snapshot','SMNM',false,0,error.message,previous?.generatedAt,45*60000);renderLocalAir();syncLayerStatus();
  }
  window.dispatchEvent(new Event('smnm-bulletin'));
}

function snapshotOnlyEvents() { return SmnmIntegrity.recent(state.snapshot?.generatedAt,45*60000)?(state.snapshot.events||[]).filter(event=>SmnmIntegrity.event(event)&&(event.source==='GDACS'||/^NOAA PA|^NOAA PH/.test(event.source)||event.source==='COBERTURA JORNALÍSTICA MULTIFONTE')):[]; }
function dedupeEvents(events) { return [...new Map(events.map(event => [event.id, event])).values()]; }

let worldRequest=null;
async function loadWorld(bulletinReady){
 if(worldRequest)return worldRequest;
 worldRequest=(async()=>{
  if(!state.updatedAt){state.worldPhase='loading';renderFeed();}
  const feeds=Promise.allSettled([json(API.usgs),json(API.eonet)]);
  await bulletinReady;
  const tasks=await feeds, now=Date.now(),checkedAt=new Date(now).toISOString();
  const previous=state.events,events=[...snapshotOnlyEvents()];
  const quakeRows=feature=>{
    const p=feature?.properties||{},c=feature?.geometry?.coordinates||[],m=num(p.mag),timestamp=utcTimestamp(p.time);
    if(!feature?.id||m===null||!timestamp)return [];
    const row={id:'usgs-'+feature.id,category:'earthquakes',severity:riskForQuake(m),title:t('event.quake',{magnitude:m.toFixed(1)}),location:p.place||t('event.unknownLocation'),summary:t('event.quakeSummary',{depth:num(c[2])?.toFixed(1)??'—'}),metric:'M '+m.toFixed(1),timestamp,source:'USGS',lat:c[1],lon:c[0],url:p.url,checkedAt};
    return SmnmIntegrity.event(row,now)?[row]:[];
  };
  const eonetRows=item=>{
    const g=item?.geometry?.at(-1);if(!item?.id||g?.type!=='Point'||!Array.isArray(g.coordinates))return [];
    const category=naturalCategory(item.categories?.[0]?.title||'');if(category==='earthquakes')return [];
    const row={id:'eonet-'+item.id,category,severity:naturalRisk(category,g.date),title:t(({wildfires:'event.wildfire',storms:'event.storm',volcanoes:'event.volcano',floods:'event.flood'})[category]||'event.other'),location:item.title,summary:item.description||t('event.eonetSummary'),metric:num(g.magnitudeValue)!==null?g.magnitudeValue+' '+(g.magnitudeUnit||''):t('event.active'),timestamp:utcTimestamp(g.date),source:'NASA EONET'+(item.sources?.[0]?.id?' / '+item.sources[0].id:''),lat:g.coordinates[1],lon:g.coordinates[0],url:item.sources?.[0]?.url||item.link,checkedAt};
    return SmnmIntegrity.event(row,now)?[row]:[];
  };
  for(const [i,key,label,field,parser] of [[0,'usgs','USGS','features',quakeRows],[1,'eonet','NASA EONET','events',eonetRows]]){
    try{
      if(tasks[i].status!=='fulfilled')throw tasks[i].reason;
      const raw=SmnmIntegrity.rows(tasks[i].value,field), parsed=raw.flatMap(parser);
      // A nonempty USGS response with no valid earthquake is corruption, not a successful empty feed.
      if(i===0&&raw.length&&!parsed.length)throw Error('No valid USGS records');
      events.push(...parsed);source(key,label,true,parsed.length,'',parsed.map(e=>e.timestamp).sort().at(-1)||null);
    }catch(error){
      const cached=SmnmIntegrity.fallbackEvents(label,state.snapshot,previous,now);
      events.push(...cached);source(key,label,false,cached.length,t('integrity.fallback',{count:cached.length})+' · '+(error?.message||'Unavailable'),cached.map(e=>e.cachedAt).sort().at(-1)||null,45*60000);
    }
  }
  state.events=dedupeEvents(events).sort((a,b)=>Date.parse(b.timestamp)-Date.parse(a.timestamp));
  state.updatedAt=checkedAt;
  const eventSources=['usgs','eonet','gdacs','tsunami'].map(id=>state.sources.get(id));
  const answered=eventSources.filter(x=>x?.ok&&!sourceFreshness(x).stale).length;
  state.worldPhase=answered===eventSources.length&&state.sources.get('snapshot')?.ok?'ready':answered||state.events.length?'partial':'unavailable';
  renderSources();
  if(state.selected&&!state.events.some(e=>e.id===state.selected))state.selected=null;
  window.dispatchEvent(new Event('smnm-world'));
  try{processCriticalNotifications();}catch(error){console.warn('Notification unavailable',error);}
  renderAll();
 })();
 try{return await worldRequest;}finally{worldRequest=null;}
}

function addIssTrail(point) {
  const previous = state.issTrail.at(-1);
  if (!previous || Math.abs(previous.lat - point.lat) + Math.abs(previous.lon - point.lon) > 0.01) state.issTrail.push({ lat: point.lat, lon: point.lon });
  if (state.issTrail.length > 90) state.issTrail.splice(0, state.issTrail.length - 90);
}
async function loadIss() {
  try {
    const data = await json(API.iss, 9000);
    state.iss = { lat: data.latitude, lon: data.longitude, altitude: data.altitude, velocity: data.velocity, timestamp: new Date(data.timestamp * 1000).toISOString() };
    if(!SmnmIntegrity.iss(state.iss))throw Error('Invalid ISS position');
    addIssTrail(state.iss); source('iss', 'ISS / WTIA', true, 1, '', state.iss.timestamp, 60000);
    $('#iss-status').textContent = `ISS: ${state.iss.lat.toFixed(2)}°, ${state.iss.lon.toFixed(2)}° · ${Math.round(state.iss.altitude)} KM`;
  } catch (error) {
    const fallback = [state.snapshot?.iss,state.iss].filter(p=>SmnmIntegrity.iss(p)).sort((a,b)=>Date.parse(b.timestamp)-Date.parse(a.timestamp))[0];
    state.iss=fallback||null;
    if (fallback) { source('iss', 'ISS / SNAPSHOT', false, 1, t('integrity.fallback',{count:1}), fallback.timestamp, 30 * 60000); }
    else source('iss', 'ISS / WTIA', false, 0, error.message);
    $('#iss-status').textContent = fallback ? t('iss.snapshot') : t('iss.unavailable');
  }
  syncLayerStatus();if(state.showIss&&!state.temperatureOnly)renderGlobeData();
}

function spaceTimes(){
 const s=state.space;
 return [['Kp',s.time],['Bz',s.bzTime],['km/s',s.windTime]].map(([k,v])=>k+' '+fmtTime(v,true)).join(' · ');
}
async function loadSpace() {
  const results = await Promise.allSettled([json(API.kp), json(API.mag), json(API.plasma), json(API.aurora, 25000)]);
  const kpRow = results[0].status === 'fulfilled' ? tableLast(results[0].value) : null;
  const magRow = results[1].status === 'fulfilled' ? tableLast(results[1].value) : null;
  const plasmaRow = results[2].status === 'fulfilled' ? tableLast(results[2].value) : null;
  const backup=state.snapshot?.space;
  const reading=(row,value,key)=>{
    const live={value:num(value),at:utcTimestamp(row?.time_tag)};
    const saved={value:num(backup?.[key]),at:utcTimestamp(backup?.[key+'Time'] || (key==='kp'?backup?.time:null))};
    return [live,saved].filter(x=>x.value!=null&&x.at&&Date.parse(x.at)<=Date.now()+60000)
      .sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))[0]||{value:null,at:null};
  };
  const K=reading(kpRow,kpRow?.Kp??kpRow?.kp,'kp'),B=reading(magRow,magRow?.bz_gsm??magRow?.bz,'bz'),W=reading(plasmaRow,plasmaRow?.proton_speed??plasmaRow?.speed,'wind');
  const kp=K.value,bz=B.value,wind=W.value,time=K.at;
  state.space={kp,bz,wind,time,bzTime:B.at,windTime:W.at};
  source('noaa-kp','NOAA KP',kp!=null,Number(kp!=null),'',K.at,30*60000);
  source('solar-wind','NOAA VENTO SOLAR',wind!=null,Number(wind!=null),'',W.at,30*60000);
  source('noaa-bz','NOAA Bz',bz!=null,Number(bz!=null),'',B.at,30*60000);
  const scale = kpScale(kp); $('#kp-value').textContent = kp == null ? '—' : kp.toFixed(1); $('#kp-scale').textContent = `${scale[0]} · ${scale[1]}`; $('#bz-value').textContent = bz == null ? '—' : bz.toFixed(1); $('#wind-value').textContent = wind == null ? '—' : Math.round(wind); $('#space-time').textContent = spaceTimes();
  if (results[3].status === 'fulfilled') {
    const raw = results[3].value;
    state.aurora = (raw.coordinates || []).flatMap(point => { const rawLon = num(point[0]), lat = num(point[1]), intensity = num(point[2]); if (rawLon == null || lat == null || intensity == null || intensity < 3) return []; const lon = rawLon > 180 ? rawLon - 360 : rawLon; return Math.abs(Math.round(lat)) % 2 || Math.abs(Math.round(lon)) % 2 ? [] : [{ lat, lon, intensity }]; });
    source('ovation', 'NOAA OVATION', true, state.aurora.length, '', raw['Observation Time'] || raw['Forecast Time'] || null, 90 * 60000);
  } else { state.aurora = state.snapshot?.aurora || []; source('ovation', 'NOAA OVATION', false, state.aurora.length, results[3].reason?.message,state.snapshot?.generatedAt||null,90*60000); }
  $('#aurora-status').textContent = state.showAurora ? t('layer.auroraCells', { count: state.aurora.length }) : t('status.auroraOff'); renderGlobeData();
}

const oceanText=key=>SmnmOcean.text(key), oceanMode=()=>state.thermalMode!=='air';
let oceanManifest=null, oceanManifestPromise=null, oceanManifestChecked=0, oceanManifestError=false, oceanRequest=0, oceanGrids=new Map(), oceanLoading=false, thermalPoint=null, comparison=null;
function activeThermalData(){return oceanMode()?state.oceanActive:state.temperatureGrid}
function cachedOcean(layer,meta){return oceanGrids.get(meta?.layers?.[layer]?.sha256)?.values||null}
async function getOceanManifest(){
 if(oceanManifest&&Date.now()-oceanManifestChecked<refresh.temperature)return oceanManifest;
 if(oceanManifestPromise)return oceanManifestPromise;
 oceanManifestPromise=(async()=>{
  try{
   const next=SmnmOcean.manifest(await json('data/ocean-thermal.json',12000));
   if(oceanManifest&&Date.parse(next.observedAt)<Date.parse(oceanManifest.observedAt))throw Error('Older ocean manifest');
   if(!oceanManifest||next.layers.sst.sha256!==oceanManifest.layers.sst.sha256||next.layers.anomaly.sha256!==oceanManifest.layers.anomaly.sha256){oceanGrids.clear();comparison=null;}
   oceanManifest=next;oceanManifestError=false;oceanManifestChecked=Date.now();return next;
  }catch(error){oceanManifestError=true;if(oceanManifest){oceanManifestChecked=Date.now()-refresh.temperature+5*60000;return oceanManifest;}throw error;}
  finally{oceanManifestPromise=null;}
 })();
 return oceanManifestPromise;
}
async function getOceanLayer(meta,layer){
 const item=meta.layers[layer],key=item.sha256;
 if(oceanGrids.has(key))return oceanGrids.get(key).promise;
 const entry={values:null,promise:null};
 entry.promise=(async()=>{
  const response=await timeoutFetch('data/'+item.path,{},18000);
  if(!response.ok)throw Error('HTTP '+response.status);
  if(!response.body)throw Error('OISST response body unavailable');
  const zipped=await SmnmOcean.bounded(response.body,SmnmOcean.MAX_BYTES+65536);
  const grid=await SmnmOcean.decode(zipped,item);
  entry.values=grid;return grid;
 })().catch(error=>{if(oceanGrids.get(key)===entry)oceanGrids.delete(key);throw error;});
 oceanGrids.set(key,entry);return entry.promise;
}
function thermalModeChanged(next){
 if(next==='anomaly'&&citizenMode())next='sst';
 if(!['air','sst','anomaly'].includes(next))next='air';
 state.thermalMode=next;state.showTemperature=true;$('#temperature-toggle').checked=true;
 state.oceanActive=null;comparison=null;oceanLoading=false;oceanRequest++;
 $('#thermal-mode').value=next;$('#temperature-readout').hidden=true;
 renderThermalPoint();renderGlobeData();if(state.view==='globe')updateTemperaturePresentation();loadTemperature();
}
function syncThermalControls(){
 const select=$('#thermal-mode');if(!select)return;
 $('#thermal-mode-label').textContent=oceanText('label');
 for(const option of select.options){option.textContent=oceanText(option.value);if(option.value==='anomaly')option.disabled=option.hidden=citizenMode()}
 if(citizenMode()&&state.thermalMode==='anomaly'){thermalModeChanged('sst');return;}
 select.value=state.thermalMode;renderThermalPoint();if(temperatureVisible()&&activeThermalData())updateTemperaturePresentation();if(oceanMode()&&thermalPoint&&!citizenMode())void loadOceanComparison();
}
window.SmnmThermalMode=syncThermalControls;
function oceanStatus(){
 if(!state.oceanActive)return oceanText(oceanLoading?'loading':'unavailable');
 const meta=state.oceanActive.meta;
 return oceanText(state.thermalMode)+' · '+SmnmOcean.description(meta)+(oceanManifestError?' · '+oceanText('sourceError'):'');
}
async function loadOceanChoice(){
 const mode=state.thermalMode, request=++oceanRequest, prior=state.oceanActive?.mode===mode?state.oceanActive:null;
 oceanLoading=true;$('#temperature-status').textContent=oceanStatus();updateTemperaturePresentation();renderThermalPoint();
 try{
  const meta=await getOceanManifest();
  if(request!==oceanRequest||!temperatureVisible())return;
  const grid=await getOceanLayer(meta,mode);
  if(request!==oceanRequest||!temperatureVisible())return;
  state.oceanActive={meta,grid,mode};oceanLoading=false;
  source('ocean-thermal','NOAA/NCEI OISST v2.1',true,meta.layers[mode].validCells,oceanManifestError?oceanText('sourceError'):'',meta.sourcePublishedAt,Math.max(0,SmnmOcean.STALE_MS-(Date.parse(meta.sourcePublishedAt)-Date.parse(meta.observedAt))));
 }catch(error){if(request!==oceanRequest)return;state.oceanActive=prior;oceanLoading=false;
  oceanManifestError=true;
  if(prior)source('ocean-thermal','NOAA/NCEI OISST v2.1',true,prior.meta.layers[mode].validCells,oceanText('sourceError'),prior.meta.sourcePublishedAt,Math.max(0,SmnmOcean.STALE_MS-(Date.parse(prior.meta.sourcePublishedAt)-Date.parse(prior.meta.observedAt))));
  else source('ocean-thermal','NOAA/NCEI OISST v2.1',false,0,error.message);
 }
 if(request!==oceanRequest)return;
 $('#temperature-status').textContent=oceanStatus();renderGlobeData();updateTemperaturePresentation();renderThermalPoint();
 if(thermalPoint&&!citizenMode())void loadOceanComparison();
}
async function loadOceanComparison(){
 const active=state.oceanActive,point=thermalPoint;
 if(!oceanMode()||citizenMode()||!active||!point||!temperatureVisible())return;
 if(!Number.isFinite(SmnmOcean.value(active.grid,point.lat,point.lon)))return;
 try{
  const [sst,anomaly]=await Promise.all([getOceanLayer(active.meta,'sst'),getOceanLayer(active.meta,'anomaly')]);
  if(thermalPoint!==point||state.oceanActive!==active||citizenMode()||!temperatureVisible())return;
  comparison={active,point,sst:SmnmOcean.value(sst,point.lat,point.lon),anomaly:SmnmOcean.value(anomaly,point.lat,point.lon)};
  renderThermalPoint();
 }catch{/* If either independent layer is unavailable, no invented comparison. */}
}
let airNativeCache=null, airNativeLoading=null, airNativeFailedKey='', airNativeFailedAt=0;
function currentNativeAir(){
 const base=state.temperatureGrid,meta=airNativeCache?.meta;
 return base?.modelRun===meta?.modelRun&&base?.observedAt===meta?.observedAt&&meta?airNativeCache:null;
}
function airPointValue(lat,lon){
 const native=currentNativeAir(),value=SmnmOcean.airValue(native?.grid,lat,lon);
 return Number.isFinite(value)?{value,step:.25}:{value:airTemperatureAt(lat,lon),step:state.temperatureGrid?.step};
}
async function loadNativeAir(){
 const base=state.temperatureGrid;if(!base?.modelRun||base.nativeResolution!==.25||!thermalPoint||oceanMode()||!temperatureVisible()||currentNativeAir())return;
 const key=base.modelRun+'|'+base.observedAt;
 if(airNativeLoading===key||airNativeFailedKey===key&&Date.now()-airNativeFailedAt<300000)return;
 airNativeLoading=key;
 try{
  const meta=SmnmOcean.airManifest(await json('data/air-thermal-native.json',10000));
  if(meta.modelRun!==base.modelRun||meta.observedAt!==base.observedAt)throw Error('Native grid does not match snapshot');
  const item=meta.layers.air,response=await timeoutFetch('data/'+item.path,{},18000);
  if(!response.ok||!response.body)throw Error('Native air HTTP '+response.status);
  const zipped=await SmnmOcean.bounded(response.body,SmnmOcean.AIR_GRID.rows*SmnmOcean.AIR_GRID.columns*2+65536);
  const grid=await SmnmOcean.decode(zipped,item,SmnmOcean.AIR_GRID);
  if(state.temperatureGrid?.modelRun===base.modelRun&&state.temperatureGrid?.observedAt===base.observedAt){
   airNativeCache={meta,grid};renderThermalPoint();
  }
 }catch{airNativeFailedKey=key;airNativeFailedAt=Date.now();}finally{if(airNativeLoading===key)airNativeLoading=null;}
}
function selectThermalPoint(lat,lon){thermalPoint={lat,lon};comparison=null;renderThermalPoint();if(oceanMode()&&!citizenMode())void loadOceanComparison();else if(!oceanMode())void loadNativeAir();}
function renderThermalPoint(){
 const host=$('#thermal-point');if(!host)return;
 host.hidden=!thermalPoint||!temperatureVisible();if(host.hidden){if(!temperatureVisible())$('#temperature-readout').hidden=true;return;}
 const {lat,lon}=thermalPoint, active=activeThermalData(), mode=state.thermalMode;
 const localAir=oceanMode()?null:airPointValue(lat,lon),val=localAir?localAir.value:temperatureAt(lat,lon), title=$('#thermal-point-value'), meta=$('#thermal-point-meta'), detail=$('#thermal-comparison');
 title.textContent=oceanText(mode)+' · '+(Number.isFinite(val)?SmnmOcean.format(val,mode==='anomaly'):oceanText(oceanMode()?(oceanLoading?'loading':active?'noPoint':'unavailable'):'airUnavailable'));
 if(state.view==='globe'||state.lightMap||matchMedia('(pointer:coarse)').matches||$('#map-frame').classList.contains('expanded')){
  const readout=$('#temperature-readout');readout.textContent=title.textContent;readout.hidden=false;
 }
 const coord=oceanText('point')+' '+lat.toFixed(2)+'°, '+normalizeLon(lon).toFixed(2)+'°';
 meta.textContent=coord+(active?' · '+(oceanMode()?SmnmOcean.description(active.meta)+(oceanManifestError?' · '+oceanText('sourceError'):''):(localAir?.step===.25&&currentNativeAir()?currentNativeAir().meta.source:active.source||'NOAA GFS')+' · '+oceanText('approx')+' · '+fmtTime(active.observedAt,true)+' · '+oceanText('airGrid')+' '+(localAir?.step||active.step)+'°'):'');
 detail.hidden=!oceanMode()||citizenMode()||!active;
 if(!detail.hidden){
  $('#thermal-comparison-title').textContent=oceanText('detail');
  $('#thermal-comparison-note').textContent=oceanText('ice');
  $('#thermal-source-link').textContent=oceanText('source');$('#thermal-enso-link').textContent=oceanText('enso');
  const row=comparison?.point===thermalPoint&&comparison?.active===active?comparison:null;
  const show=Number.isFinite(row?.sst)&&Number.isFinite(row?.anomaly);
  $('#thermal-comparison-values').textContent=show?oceanText('sst')+' '+SmnmOcean.format(row.sst)+' · '+oceanText('climate')+' ≈ '+SmnmOcean.format(row.sst-row.anomaly)+' · '+oceanText('difference')+' '+SmnmOcean.format(row.anomaly,true):'';
  const meter=$('#thermal-anomaly-meter');meter.hidden=!show;if(show){meter.value=row.anomaly;meter.setAttribute('aria-label',oceanText('difference')+' '+SmnmOcean.format(row.anomaly,true));}
 }
}
function temperatureVisible() { return state.showTemperature || state.temperatureOnly; }


function setTemperatureOnly(active) {
  state.temperatureOnly = active;
  $('#temperature-only-button').setAttribute('aria-pressed', String(active));
  const toggle = $('#temperature-toggle');
  toggle.checked = temperatureVisible();
  toggle.disabled = active;
  toggleSatellite(state.showSatellite);
  if (temperatureVisible()) loadTemperature();
  else { $('#temperature-status').textContent = t('status.temperatureOff'); renderGlobeData(); }
  if(typeof renderFeed==='function')renderFeed();
}

async function loadTemperature() {
  if (!temperatureVisible()) return;
  if (oceanMode()) return loadOceanChoice();
  if (!state.temperatureGrid) { $('#temperature-status').textContent = t('layer.tempUnavailable'); renderGlobeData(); renderThermalPoint(); return; }
  $('#temperature-status').textContent = temperatureStatus(); renderGlobeData(); updateTemperaturePresentation(); if(thermalPoint)void loadNativeAir();
}

async function loadAdmin1(options = {}) {
  const silent = options.silent === true;
  if (state.admin1.length) return state.newsRegions;
  if (!silent) $('#region-status').textContent = t('layer.regionsLoading');
  try {
    const data = await json('data/admin1.json', 30000);
    state.admin1 = (data.regions || []).map(([name, countryIndex, lat, lon], index) => ({ id: `region-${index}`, kind: 'region', name, country: data.countries[countryIndex], lat, lon, title: name, location: t('region.click', { country: data.countries[countryIndex] }), metric: t('region.metric'), color: '#60e6da' })); source('natural-earth', 'NATURAL EARTH', true, state.admin1.length, 'Administrative centers');
    rebuildNewsRegions(); rebuildConflictRegions(); if (!silent) $('#region-status').textContent = t('layer.regionsCount', { count: state.newsRegions.length }); return state.newsRegions;
  } catch (error) { source('natural-earth', 'NATURAL EARTH', false, 0, error.message); if (!silent) $('#region-status').textContent = t('layer.regionsUnavailable'); return []; }
}

function myWorldMatches(event) {
  const categoryMatch = !state.myWorld.categories.length || state.myWorld.categories.includes(event.category);
  const regionMatch = !state.myWorld.regions.length || state.myWorld.regions.some(region => distanceKm(event.lat, event.lon, region.lat, region.lon) <= 700);
  return categoryMatch && regionMatch;
}
function filteredEvents() { return state.events.filter(event => (state.category === 'all' || event.category === state.category) && (!state.priority || ['critical', 'high'].includes(event.severity)) && (!state.myWorldActive || myWorldMatches(event))); }
function displayEventTitle(event) {
  if (event.source === 'GDACS') return t({ wildfires: 'event.gdacsWildfire', floods: 'event.gdacsFlood', storms: 'event.gdacsStorm', volcanoes: 'event.gdacsVolcano', other: 'event.gdacsOther' }[event.category] || 'event.gdacsOther');
  if (/^NOAA PA|^NOAA PH/.test(event.source)) return t('event.tsunami');
  return event.title;
}
function renderCategories() { $('#category-list').innerHTML = categories.map(([id, , labelKey]) => { const count = id === 'all' ? state.events.length : state.events.filter(event => event.category === id).length; if (['nuclear', 'hazmat'].includes(id) && count === 0) return ''; const active = state.category === id; return `<button class="category ${active ? 'active' : ''}" data-category="${id}">${symbolMarkup(id, active ? '#c7ff4a' : '#60e6da', active)}<span>${esc(t(labelKey))}</span><span class="count">${state.worldPhase==='loading'||(!count&&state.worldPhase!=='ready')?'—':count}</span></button>`; }).join(''); document.querySelectorAll('.category').forEach(button => button.onclick = () => { state.category = button.dataset.category; state.selected = null; renderAll(); }); }
function renderSources() { const list = [...state.sources.values()]; const decorated = list.map(item => ({ ...item, freshness: sourceFreshness(item) })); $('#source-list').innerHTML = decorated.length ? decorated.map(item => `<div class="source-row ${item.ok ? 'ok' : ''} ${item.freshness.stale ? 'stale' : ''}${item.freshness.old ? ' old-records' : ''}" title="${esc(item.message || '')}"><span><i></i><span>${esc(item.label)}<small>${esc(item.freshness.text)}${item.freshness.stale ? ` · ${esc(t('sources.stale'))}` : ''}${item.freshness.old ? `<strong class="source-record-age">${esc(t('sources.eonetRecordAge',{hours:item.freshness.recordAgeHours}))}</strong>` : ''}</small></span></span><b>${item.ok ? esc(t('sources.ok', { count: item.count })) : esc(t('sources.fail'))}</b></div>`).join('') : `<span class="muted">${esc(t('sources.loading'))}</span>`; const healthy = decorated.filter(item => item.ok && !item.freshness.stale).length; $('#source-count').textContent = state.worldPhase==='loading'?'…':healthy; $('#online-dot').className = `live-dot ${healthy === 0 ? 'offline' : healthy < decorated.length ? 'partial' : ''}`; $('#system-status').textContent = state.worldPhase==='loading'?t('system.syncing'):healthy === 0 ? t('system.offline') : healthy < decorated.length || state.worldPhase!=='ready' ? t('system.partial') : t('system.online'); }
function renderFeed() { const available=filteredEvents(); const rank={critical:4,high:3,medium:2,low:1}; const rows = (citizenMode()?[...available].sort((a,b)=>(rank[b.severity]||0)-(rank[a.severity]||0)||Date.parse(b.timestamp)-Date.parse(a.timestamp)):available).slice(0, 12); const phase=state.worldPhase,loading=phase==='loading',limited=phase==='partial'||phase==='unavailable';
 $('#visible-count').textContent=state.temperatureOnly||loading||limited&&!available.length?'—':String(available.length);
 $('#feed-count').textContent=loading||limited&&!rows.length?'—':String(rows.length);
 $('#stage-event-status').textContent=t(state.temperatureOnly?'gates.thermalHidden':loading?'gates.loading':phase==='unavailable'?'gates.unavailable':phase==='partial'?'gates.partial':!available.length?'gates.empty':'gates.loaded');
 $('#stage-event-status').dataset.phase=phase;
 $('#stage-event-status').setAttribute('aria-busy',String(loading)); $('#event-feed').innerHTML = rows.length ? rows.map(event => { const selected = state.selected === event.id; return `<button class="event-item ${selected ? 'active' : ''}" data-id="${esc(event.id)}">${symbolMarkup(symbolKind(event), severityColors[event.severity], selected)}<span><strong>${esc(displayEventTitle(event))}</strong><small>${esc(event.location)} · ${fmtTime(event.timestamp)}</small></span><span>${esc(event.metric)}</span></button>`; }).join('') : `<p class="muted" style="padding:18px">${esc(t(loading?'gates.loading':limited?'gates.partialEmpty':'event.none'))}</p>`; document.querySelectorAll('.event-item').forEach(button => button.onclick = () => selectEvent(button.dataset.id)); if(!loading&&!available.length&&(state.category!=='all'||state.priority||state.myWorldActive)){const reset=document.createElement('button');reset.type='button';reset.className='event-item reset-event-filters';const lang=window.i18n.language;reset.textContent=lang==='es'?'Mostrar todos los eventos':lang==='en'?'Show all events':'Exibir todos os eventos';reset.onclick=()=>{state.category='all';state.priority=false;state.myWorldActive=false;$('#priority-toggle').checked=false;updateMyWorldButton();renderAll();};$('#event-feed').append(reset);} }
function openSharedEvent(){
 const id=new URL(location.href).searchParams.get('event');if(id===null)return;
 const box=$('#shared-event-status'),link=$('#shared-event-source'),message=$('#shared-event-message');
 if(id.length<=120&&state.events.some(e=>e.id===id)){box.hidden=true;selectEvent(id);return;}
 box.hidden=false;
 message.textContent=!id||id.length>120||!/^[A-Za-z0-9_-]+$/.test(id)?t('gates.invalidEvent'):t('gates.missingEvent');
 link.hidden=true;link.removeAttribute('href');
 if(/^usgs-[A-Za-z0-9]{4,40}$/.test(id)){link.href='https://earthquake.usgs.gov/earthquakes/eventpage/'+encodeURIComponent(id.slice(5))+'/executive';link.hidden=false;}
 else if(/^eonet-EONET_\d+$/.test(id)){link.href='https://eonet.gsfc.nasa.gov/api/v3/events/'+encodeURIComponent(id.slice(6));link.hidden=false;}
}
function selectEvent(id, openDetails = true) { state.selected = id; const event = state.events.find(item => item.id === id); if (!event) return; renderSpotlight(event); renderFeed(); focusCoordinate(event.lat, event.lon, 1.6); selectThermalPoint(event.lat,event.lon); if(!homeSelected()){loadWeather(event.lat, event.lon,event.location); loadNews(event.location, event.lat, event.lon);} setCameraLink(cameraEventAllowed(event)?{lat:event.lat,lon:event.lon}:null); if (openDetails) openEventDetail(event); }
function renderSpotlight(event) { if (!event) event = filteredEvents()[0]; if (!event) { for(const id of ['risk-chip','spot-title','spot-location','spot-summary','spot-metric','spot-source','spot-time','spot-coordinates'])$('#'+id).textContent='—'; $('#spot-link').hidden=true; $('#event-detail-button').hidden=true; return; } $('#risk-chip').textContent = t(`risk.${event.severity}`); $('#risk-chip').style.borderColor = severityColors[event.severity]; $('#risk-chip').style.color = severityColors[event.severity]; $('#spot-title').textContent = displayEventTitle(event).toUpperCase(); $('#spot-location').textContent = event.location; $('#spot-summary').textContent = event.summary; $('#spot-metric').textContent = event.metric; $('#spot-source').textContent = event.source+(event.cached?' · '+t('integrity.cached'):''); $('#spot-time').textContent = fmtTime(event.timestamp, true); $('#spot-coordinates').textContent = event.source==='COBERTURA JORNALÍSTICA MULTIFONTE'?t('integrity.approximate'):`${event.lat.toFixed(2)}, ${event.lon.toFixed(2)}`; const link = $('#spot-link'); const verified = safeUrl(event.url); link.hidden = verified === '#'; if (verified !== '#') link.href = verified; const details = $('#event-detail-button'); details.hidden = false; details.onclick = () => openEventDetail(event); showPlainSpot(event); /* The passive highlight must not change the selected map point. */ }

function eventCategoryLabel(event) { return t(categories.find(([id]) => id === event.category)?.[2] || 'cat.other'); }
function coordinateLabel(value, positive, negative) { return `${Math.abs(Number(value)).toFixed(5)}° ${Number(value) >= 0 ? positive : negative}`; }
function distanceKm(lat1, lon1, lat2, lon2) {
  const radians = value => value * Math.PI / 180, radius = 6371;
  const dLat = radians(lat2 - lat1), dLon = radians(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dLon / 2) ** 2;
  return radius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
function nearestAdminRegion(event) {
  return state.admin1.reduce((nearest, region) => {
    const distance = distanceKm(event.lat, event.lon, region.lat, region.lon);
    return !nearest || distance < nearest.distance ? { region, distance } : nearest;
  }, null);
}
function isFavoriteRegion(region) { return Boolean(region && state.myWorld.regions.some(item => item.id === region.id)); }
function updateEventFavoriteButton() {
  const button = $('#event-favorite-button'); if (!button) return;
  button.hidden = !state.detailRegion;
  if (state.detailRegion) button.textContent = t(isFavoriteRegion(state.detailRegion) ? 'myWorld.removeRegion' : 'myWorld.saveRegion');
}
function toggleFavoriteRegion(region) {
  if (!region) return;
  const existing = state.myWorld.regions.findIndex(item => item.id === region.id);
  if (existing >= 0) state.myWorld.regions.splice(existing, 1);
  else if (state.myWorld.regions.length < 20) state.myWorld.regions.push({ id: region.id, name: region.name, country: region.country,uf:region.uf||'',admin1:region.admin1||'',admin2:region.admin2||'',kind:region.kind||'region',lat:region.lat,lon:region.lon });
  saveMyWorld(); renderMyWorld(); updateEventFavoriteButton(); if (state.myWorldActive) renderAll();
}
function myWorldResultLabel(region) { return discoveryPlaceName(region); }
function renderMyWorldSearchResults(regions = null) {
  const container = $('#my-world-results'); if (!container) return;
  if (regions == null) { container.innerHTML = `<p class="muted">${esc(t('myWorld.searchStart'))}</p>`; return; }
  if (!regions.length) { container.innerHTML = `<p class="muted">${esc(t('myWorld.noResults'))}</p>`; return; }
  container.innerHTML = regions.map(region => `<div class="my-world-region-row"><span><strong>${esc(region.name)}</strong><small>${esc([region.uf||region.admin1,region.country].filter(Boolean).join(' · '))}</small></span><button type="button" data-my-world-add="${esc(region.id)}">${esc(isFavoriteRegion(region) ? t('myWorld.remove') : t('myWorld.add'))}</button></div>`).join('');
  container.querySelectorAll('[data-my-world-add]').forEach(button => button.onclick = () => { const region=regions.find(item=>item.id===button.dataset.myWorldAdd);toggleFavoriteRegion(region);renderMyWorldSearchResults(regions); });
}
function renderMyWorld() {
  const favorites = $('#my-world-favorites'), categoryBox = $('#my-world-categories'); if (!favorites || !categoryBox) return;
  favorites.innerHTML = `<h4>${esc(t('myWorld.favoritesTitle'))}</h4>${state.myWorld.regions.length ? state.myWorld.regions.map(region => `<div class="my-world-region-row saved"><span><strong>${esc(region.name)}</strong><small>${esc([region.uf||region.admin1,region.country].filter(Boolean).join(' · '))}</small></span><span class="my-world-region-actions"><button type="button" data-my-world-focus="${esc(region.id)}">${esc(t('myWorld.focus'))}</button><button type="button" data-my-world-remove="${esc(region.id)}">${esc(t('myWorld.remove'))}</button></span></div>`).join('') : `<p class="muted">${esc(t('myWorld.favoritesEmpty'))}</p>`}`;
  favorites.querySelectorAll('[data-my-world-focus]').forEach(button => button.onclick = () => { const region = state.myWorld.regions.find(item => item.id === button.dataset.myWorldFocus); if (!region) return; $('#my-world-dialog').close(); focusCoordinate(region.lat, region.lon, 1.35); chooseHomePlace({...region,kind:region.kind||'region'},{focus:false}); });
  favorites.querySelectorAll('[data-my-world-remove]').forEach(button => button.onclick = () => toggleFavoriteRegion(state.myWorld.regions.find(item => item.id === button.dataset.myWorldRemove)));
  categoryBox.innerHTML = myWorldCategoryIds.map(id => { const key = categories.find(([category]) => category === id)?.[2] || 'cat.other'; return `<label><input type="checkbox" value="${id}" ${state.myWorld.categories.includes(id) ? 'checked' : ''}><span>${symbolMarkup(id, '#60e6da')} ${esc(t(key))}</span></label>`; }).join('');
  categoryBox.querySelectorAll('input').forEach(input => input.onchange = () => { state.myWorld.categories = [...categoryBox.querySelectorAll('input:checked')].map(item => item.value); saveMyWorld(); renderMyWorldSummary(); if (state.myWorldActive) renderAll(); });
  $('#my-world-view').value = state.myWorld.preferredView;
  $('#my-world-apply').textContent = t(state.myWorldActive ? 'myWorld.showAll' : 'myWorld.apply');
  renderMyWorldSummary(); updateMyWorldButton();
}
function renderMyWorldSummary() {
  const summary = $('#my-world-summary'); if (!summary) return;
  const count = state.events.filter(myWorldMatches).length;
  summary.textContent = t('myWorld.matches', { count });
}
function updateMyWorldButton() {
  const button = $('#my-world-button'); if (!button) return;
  const count = state.myWorld.regions.length + state.myWorld.categories.length;
  button.classList.toggle('active', state.myWorldActive);
  button.dataset.count = count ? String(count) : '';
  button.setAttribute('aria-pressed', String(state.myWorldActive));
}
let myWorldSearchSerial=0;
async function searchMyWorldRegions(rawQuery,remote=false) {
 const query=String(rawQuery||'').trim(),serial=++myWorldSearchSerial;
 if(query.length<2){renderMyWorldSearchResults(null);return;}
 $('#my-world-results').innerHTML='<p class="muted">'+esc(t('sources.loading'))+'</p>';
 const places=await discoveryPlaces();if(serial!==myWorldSearchSerial)return;
 const results=remote?await searchLocalPlaces(query,places,12):SmnmDiscovery.rankPlaces(places,query,brazilStateCodes,12);
 if(serial!==myWorldSearchSerial)return;
 renderMyWorldSearchResults(results);
 if(results.remoteUnavailable)$('#my-world-results').append(discoveryText('p',t('gates.placeLimited'),'muted'));
}
function openMyWorld() {
  renderMyWorld(); renderMyWorldSearchResults(null); $('#my-world-search').value = '';
  const dialog = $('#my-world-dialog'); if (!dialog.open) dialog.showModal();
}
const eventNewsStopwords = new Set(['about', 'active', 'activity', 'alert', 'area', 'coast', 'east', 'earthquake', 'event', 'flood', 'from', 'incendio', 'near', 'north', 'oeste', 'perto', 'regiao', 'region', 'south', 'storm', 'terremoto', 'tempestade', 'typhoon', 'west', 'wildfire']);
function eventNewsTokens(value) { return normalizedText(value).split(/[^\p{L}\p{N}]+/u).filter(token => token.length >= 4 && !eventNewsStopwords.has(token) && !/^\d+$/.test(token)); }
function relatedNewsForEvent(event, nearby) {
  const eventLocation = newsComparable(event.location), regionNameValue = nearby?.region?.name || '', country = nearby?.region?.country || '';
  const locationTokens = [...new Set(eventNewsTokens(`${event.location} ${event.title}`))];
  return recentNews().map(article => {
    const text = newsComparable(article.title), locationPhrase = eventLocation.trim().length >= 5 && text.includes(eventLocation);
    const regionPhrase = regionNameValue && newsHasPhrase(text, regionSearchName(regionNameValue));
    const matchedTokens = locationTokens.filter(token => text.includes(` ${token} `));
    const countryMatch = country && newsHasPhrase(text, country);
    const localMatch = locationPhrase || regionPhrase || matchedTokens.length > 0;
    const score = (locationPhrase ? 14 : 0) + (regionPhrase ? 9 : 0) + matchedTokens.length * 3 + (countryMatch ? 1 : 0);
    return { article, score, localMatch };
  }).filter(row => row.localMatch && row.score >= 3).sort((a, b) => b.score - a.score || new Date(b.article.seendate) - new Date(a.article.seendate)).slice(0, 5).map(row => row.article);
}
function renderEventRelatedNews(articles) {
  const container = $('#event-related-news');
  if (!articles.length) { container.innerHTML = `<p class="muted">${esc(t('eventDetail.noRelated'))}</p>`; return; }
  container.innerHTML = articles.map((article, index) => `<button type="button" class="event-related-item" data-event-news-index="${index}"><strong>${esc(article.title)}</strong><small>${esc(article.domain || t('news.source'))} · ${esc(article.seendate ? fmtTime(article.seendate, true) : t('news.noTime'))}</small></button>`).join('');
  container.querySelectorAll('[data-event-news-index]').forEach(button => button.onclick = () => openNewsPreview(articles[Number(button.dataset.eventNewsIndex)]));
}
async function enrichEventDetail(event) {
  await loadAdmin1({ silent: true });
  if (state.selected !== event.id || !$('#event-dialog').open) return;
  const nearby = nearestAdminRegion(event), withinRange = nearby && nearby.distance <= 600;
  state.detailRegion = withinRange ? nearby.region : null;
  $('#event-detail-near-region').textContent = withinRange ? `${nearby.region.name} · ${nearby.region.country}` : t('eventDetail.noNearbyRegion');
  $('#event-detail-distance').textContent = withinRange ? t('eventDetail.distanceApprox', { distance: Math.round(nearby.distance) }) : '';
  updateEventFavoriteButton();
  const articles = relatedNewsForEvent(event, withinRange ? nearby : null);
  renderEventRelatedNews(articles); renderEventMedia(event, articles);
}
function openEventDetail(event) {
  window.smnmCard?.(event, true);
  if(experienceEvent?.id!==event.id)stopExperienceSpeech();
  showPlainEvent(event);
  state.selected = event.id;
  state.detailRegion = null;
  const risk = $('#event-detail-risk'); risk.textContent = t(`risk.${event.severity}`); risk.style.color = severityColors[event.severity];
  $('#event-detail-title').textContent = displayEventTitle(event); $('#event-detail-location').textContent = event.location; $('#event-detail-summary').textContent = event.summary;
  $('#event-detail-category').textContent = eventCategoryLabel(event); $('#event-detail-metric').textContent = event.metric; $('#event-detail-source').textContent = event.source+(event.cached?' · '+t('integrity.cached'):'');
  $('#event-detail-time').textContent = fmtTime(event.timestamp, true); $('#event-detail-coordinates').textContent = event.source==='COBERTURA JORNALÍSTICA MULTIFONTE'?t('integrity.approximate'):`${coordinateLabel(event.lat, 'N', 'S')} · ${coordinateLabel(event.lon, 'E', 'W')}`; $('#event-detail-checked').textContent = state.updatedAt ? fmtTime(state.updatedAt, true) : '—';
  $('#event-detail-reported-location').textContent = event.location; $('#event-detail-near-region').textContent = t('eventDetail.locating'); $('#event-detail-distance').textContent = '';
  const mapUrl = new URL('https://www.openstreetmap.org/'); mapUrl.searchParams.set('mlat', event.lat); mapUrl.searchParams.set('mlon', event.lon); mapUrl.hash = `map=7/${event.lat}/${event.lon}`; $('#event-map-link').href = mapUrl.href; $('#event-map-link').hidden=event.source==='COBERTURA JORNALÍSTICA MULTIFONTE';
  $('#event-related-news').innerHTML = `<p class="muted">${esc(t('eventDetail.relatedLoading'))}</p>`;
  renderEventMedia(event, []);
  updateEventFavoriteButton();
  const link = $('#event-detail-link'), verified = safeUrl(event.url); link.hidden = verified === '#'; if (verified !== '#') link.href = verified;
  shareDialogEvent=event;
  const url=smnmShareURL(event.id), shareLink=$('#event-share-url');
  shareLink.href=url;shareLink.textContent=url;
  $('#event-share-status').textContent = ''; const dialog = $('#event-dialog'); if (!dialog.open) dialog.showModal(); enrichEventDetail(event);
}
let shareDialogEvent=null;
function selectDisplayedShareURL(){
  const selection=window.getSelection?.();
  if(selection){const range=document.createRange();range.selectNodeContents($('#event-share-url'));selection.removeAllRanges();selection.addRange(range);}
}
async function copySelectedEventLink(){
  const status=$('#event-share-status'),url=$('#event-share-url').href;
  if(!shareDialogEvent)return;
  try{await navigator.clipboard.writeText(url);status.textContent=t('eventDetail.linkCopied');smnmTrack('share_copied');}
  catch{selectDisplayedShareURL();status.textContent=t('eventDetail.copyManual');}
}
async function shareSelectedEvent() {
  const event = shareDialogEvent; if (!event) return;
  const url = smnmShareURL(event.id);
  const text = `${displayEventTitle(event)}\n${event.location}\n${event.metric} · ${fmtTime(event.timestamp, true)}\n${t('eventDetail.source')}: ${event.source}`;
  const status = $('#event-share-status');
  try {
    if (navigator.share) {await navigator.share({ title: displayEventTitle(event), text, url });status.textContent=t('eventDetail.shareSent');}
    else { await navigator.clipboard.writeText(`${text}\n${url}`); status.textContent = t('eventDetail.copied'); smnmTrack('share_copied'); }
  } catch (error) { if (error.name !== 'AbortError') {selectDisplayedShareURL();status.textContent=t('eventDetail.copyManual');} }
}

let globe, map, baseMapLayer, satelliteLayer, regionLayer, conflictLayer, issTrailLayer, temperatureLayer, auroraLayer, regionRenderFrame, activeGlobeTexture = '', fallbackTemperatureTexture = null, auroraTextureCache = null, auroraTextureRequest = 0;
let mapMarkers = [], environmentMarkers = [], issMapMarker = null;
function activateGlobePoint(point) {
  try { smnmTrack('globe_marker'); } catch { /* Optional analytics must not block navigation. */ }
  if (point.clusterEvents?.length) { state.expandedGlobeCluster = point.id; globe?.pointOfView({ lat: point.lat, lng: point.lon, altitude: .72 }, 700); renderGlobeData(); return; }
  if (point.eventId) selectEvent(point.eventId);
  else if (point.kind === 'conflict-media') selectConflictRegion(point);
  else if (point.kind === 'region') { selectRegion(point); if(point.headline?.url)openNewsPreview(point.headline); }
  else if (point.kind === 'iss') openIssPanel();
  else loadWeather(point.lat, point.lon,point.title);
}
function globeHtmlElement(point) {
  const element = document.createElement('button'), count = point.clusterEvents?.length || 1;
  element.type = 'button'; element.className = `globe-map-symbol ${point.selected ? 'selected' : ''}`;
  // Globe.GL uses CSS2DRenderer; its overlay has pointer-events:none by default.
  // Explicitly re-enable hit-testing on each marker, including touch devices.
  element.style.pointerEvents = 'auto';
  element.style.touchAction = 'manipulation';
  element.dataset.markerId = String(point.id || point.eventId || '');
  element.innerHTML = `${symbolSvg(symbolKind(point), point.color || '#60e6da', point.selected)}${count > 1 ? `<b>${count > 99 ? '99+' : count}</b>` : ''}`;
  element.title = [point.title, point.metric, point.location].filter(Boolean).join(' · ');
  element.setAttribute('aria-label', element.title || symbolLabel(symbolKind(point)));
  const stopMarkerGesture = event => { event.stopPropagation(); };
  // Do not start the orbit-control drag when a gesture starts on a marker.
  for (const name of ['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend','dblclick']) {
    element.addEventListener(name, stopMarkerGesture, { passive: true });
  }
  element._smnmPoint = point;
  element.onclick = event => { event.preventDefault(); event.stopPropagation(); activateGlobePoint(element._smnmPoint); };
  return element;
}

// Independent DOM overlay: the WebGL globe handles camera movement only.
let globeMarkerFrame=0, globeMarkerSignature='', globeMarkersDirty=true;
const globeMarkerElements=new Map();
function renderGlobeMarkers(points){
  const overlay=$('#globe-marker-overlay');
  if(!overlay)return;
  const next=new Set();
  for(const point of points){
    if(!Number.isFinite(point.lat)||!Number.isFinite(point.lon))continue;
    const id=String(point.id||point.eventId||[point.kind,point.lat,point.lon].join(':'));
    if(next.has(id))continue;next.add(id);
    const signature=JSON.stringify([point.title,point.metric,point.location,point.color,point.selected,point.clusterEvents?.length,symbolKind(point)]);
    let item=globeMarkerElements.get(id);
    if(!item){const element=globeHtmlElement(point);element.dataset.markerId=id;overlay.append(element);item={element,signature};globeMarkerElements.set(id,item);}
    else if(item.signature!==signature){
      // Update in place, so periodic data refresh cannot remove the button during a touch.
      const fresh=globeHtmlElement(point);
      item.element.innerHTML=fresh.innerHTML;item.element.className=fresh.className;item.element.title=fresh.title;
      item.element.setAttribute('aria-label',fresh.getAttribute('aria-label'));item.signature=signature;
    }
    item.element._smnmPoint=point;
  }
  for(const [id,item] of globeMarkerElements)if(!next.has(id)){item.element.remove();globeMarkerElements.delete(id);}
  overlay.hidden=state.view!=='globe'||!next.size;
  globeMarkersDirty=true;
  if(state.view==='globe'&&!globeMarkerFrame)globeMarkerFrame=requestAnimationFrame(positionGlobeMarkers);
}
function positionGlobeMarkers(){
  globeMarkerFrame=0;
  if(!globe||state.view!=='globe'||document.hidden)return;
  const overlay=$('#globe-marker-overlay'),cam=globe.camera(),host=$('#globe');
  if(!overlay||!cam||!host)return;
  const {x:cx,y:cy,z:cz}=cam.position;
  const width=host.clientWidth,height=host.clientHeight;
  const q=cam.quaternion, signature=[cx,cy,cz,q.x,q.y,q.z,q.w,width,height,cam.zoom].join(',');
  if(globeMarkersDirty||signature!==globeMarkerSignature){
    globeMarkersDirty=false;globeMarkerSignature=signature;
    const radius=globe.getGlobeRadius(),rr=radius*radius;
    for(const {element} of globeMarkerElements.values()){
      const p=element._smnmPoint, surface=globe.getCoords(p.lat,p.lon,0);
      // Perspective horizon: reject the far side, rather than projecting invisible markers over the front.
      const visible=cx*surface.x+cy*surface.y+cz*surface.z>rr*1.002;
      const altitude=p.kind==='iss'?.075:p.selected?.055:.035;
      const projected=visible?globe.getScreenCoords(p.lat,p.lon,altitude):null;
      const onScreen=!!projected&&Number.isFinite(projected.x)&&Number.isFinite(projected.y)&&projected.x>=0&&projected.x<=width&&projected.y>=0&&projected.y<=height;
      element.hidden=!onScreen;
      if(onScreen){element.style.left=projected.x+'px';element.style.top=projected.y+'px';element.style.zIndex=p.selected?'4':p.kind==='iss'?'3':'1';}
    }
  }
  globeMarkerFrame=requestAnimationFrame(positionGlobeMarkers);
}

function currentTheme() { return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'; }
function mapTileUrl() { return `https://{s}.basemaps.cartocdn.com/${currentTheme() === 'light' ? 'light_all' : 'dark_all'}/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(CARTO_BASEMAP_KEY)}`; }
function applyMapTheme() {
 if(!map)return;
 if(baseMapLayer)baseMapLayer.remove();
 const notice=$('#map-tile-notice'), retry=$('#map-tile-retry'),message=$('#map-tile-status');
 let ok=0,fail=0;
 const layer=L.tileLayer(state.lightMap?mapTileUrl().replace('{r}',''):mapTileUrl(),{attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener noreferrer">CARTO</a>',subdomains:'abcd',maxZoom:18,keepBuffer:state.lightMap?1:2,updateWhenIdle:state.lightMap||L.Browser.mobile});
 baseMapLayer=layer;notice.hidden=true;message.textContent='';
 layer.on('loading',()=>{ok=fail=0;notice.hidden=true;message.textContent=''});
 layer.on('tileload',()=>ok++);layer.on('tileerror',()=>fail++);
 layer.on('load',()=>{if(baseMapLayer!==layer)return;notice.hidden=!fail||state.view!=='map';message.textContent=t(ok?'gates.mapPartial':'gates.mapUnavailable');});
 retry.onclick=()=>{notice.hidden=true;layer.redraw();map.invalidateSize({animate:false});};
 layer.addTo(map);layer.bringToBack();
}
function setTheme(theme, persist = true) {
  const next = theme === 'light' ? 'light' : 'dark'; document.documentElement.dataset.theme = next; document.documentElement.style.colorScheme = next;
  const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = next === 'light' ? '#eaf1f0' : '#05090d';
  const button = $('#theme-button'); if (button) { button.textContent = t('theme.dark')+' · '+t(next==='dark'?'theme.enabled':'theme.disabled'); button.setAttribute('aria-label',t('theme.dark'));button.setAttribute('aria-pressed', String(next === 'dark'));button.title=t(next==='dark'?'theme.light':'theme.dark'); }
  if (persist) try { localStorage.setItem('site-theme', next); } catch { /* armazenamento pode estar desativado */ }
  applyMapTheme(); if (map) setTimeout(() => map.invalidateSize(), 30);
}

/* Touch navigation and demand-loaded WebGL. Keep 2D usable on its own. */
const compactMap=matchMedia('(pointer:coarse), (max-width:900px)');
const mapLabel=(pt,en,es)=>i18n.language==='pt-BR'?pt:i18n.language==='es'?es:en;
state.lightMap=Boolean(matchMedia("(pointer:coarse)").matches || navigator.connection?.saveData || (navigator.deviceMemory && navigator.deviceMemory<=4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency<=4));
try{
 const mode=localStorage.getItem('smnm-light-map');
 if(mode!==null)state.lightMap=mode==='1';
}catch{}
let globeLibrary=null,frameOpen=false,dragMap=false,restoreSatellite=false;
async function loadGlobeLibrary(){
 if(typeof Globe==='function')return true;
 if(globeLibrary)return globeLibrary;
 const button=$('#view-button');
 button.disabled=true;button.textContent=mapLabel('Abrindo 3D…','Loading 3D…','Cargando 3D…');
 globeLibrary=new Promise(resolve=>{
  const src=$('#globe-lib').content.querySelector('script'),script=document.createElement('script');
  script.integrity=src.integrity;script.crossOrigin=src.crossOrigin;script.src=src.src;
  const timer=setTimeout(()=>finish(false),25000);
  function finish(ok){clearTimeout(timer);script.onload=script.onerror=null;if(!ok)script.remove();resolve(ok)}
  script.onload=()=>finish(typeof Globe==='function');script.onerror=()=>finish(false);
  document.head.append(script);
 });
 try{return await globeLibrary}finally{globeLibrary=null;button.disabled=false;button.textContent=t('stage.globe3d')}
}
function syncGlobeActivity(){
 if(!globe)return;
 if(document.hidden||state.view!=='globe'){
  globe.pauseAnimation?.();
  if(state.view!=='globe')renderGlobeMarkers([]);
 }else{
  globe.resumeAnimation?.();globeMarkersDirty=true;
  if(!globeMarkerFrame)globeMarkerFrame=requestAnimationFrame(positionGlobeMarkers);
 }
}
function syncMapTools(){
 $('#map-frame').classList.toggle('light-map',state.lightMap);
 const pan=$('#map-pan'),expand=$('#map-expand'),lite=$('#map-lite');
 const touch=compactMap.matches,canMove=frameOpen||dragMap||!touch;
 pan.hidden=!touch||frameOpen||state.view!=='map';
 pan.textContent=canMove?mapLabel('Rolar página','Scroll page','Desplazar página'):mapLabel('Mover mapa','Move map','Mover mapa');
 $('#map').classList.toggle('page-scroll',!canMove);
 if(map)canMove?map.dragging.enable():map.dragging.disable();
 expand.textContent=frameOpen?mapLabel('↙ Voltar','↙ Back','↙ Volver'):mapLabel('⛶ Ampliar','⛶ Expand','⛶ Ampliar');
 expand.setAttribute('aria-pressed',frameOpen);
 lite.textContent=mapLabel('Modo leve','Lite mode','Modo ligero')+(state.lightMap?' ✓':'');
 lite.setAttribute('aria-pressed',state.lightMap);
 lite.title=mapLabel('Reduz detalhes gráficos e desliga o satélite ao ativar','Reduces graphics and turns off satellite imagery when enabled','Reduce detalles y desactiva el satélite al activar');
}
function bindMapFrame(){
 const frame=$('#map-frame'),expand=$('#map-expand'),sat=$('#satellite-toggle');
 let pending=0;
 function size(){
  cancelAnimationFrame(pending);
  pending=requestAnimationFrame(()=>{
   if(state.view==='map')map?.invalidateSize({animate:false,debounceMoveend:true});
   else resizeGlobe();
  });
 }
 const resize=()=>{dragMap=false;syncMapTools();size()};
 if(window.ResizeObserver)new ResizeObserver(size).observe($('.visual-shell'));
 window.addEventListener('resize',size);
 window.addEventListener('languagechange',syncMapTools);
 compactMap.addEventListener?.('change',resize);
 document.addEventListener('visibilitychange',syncGlobeActivity);
 $('#map-pan').onclick=()=>{dragMap=!dragMap;syncMapTools()};
 function toggle(){
  frameOpen=!frameOpen;dragMap=false;
  frame.classList.toggle('expanded',frameOpen);
  document.documentElement.classList.toggle('map-expanded',frameOpen);
  syncMapTools();size();expand.focus({preventScroll:true});
  if(!frameOpen)frame.scrollIntoView({block:'nearest'});
 }
 expand.onclick=toggle;
 document.addEventListener('keydown',e=>{
  if(!frameOpen||document.querySelector('dialog[open]'))return;
  if(e.key==='Escape'){e.preventDefault();toggle()}
  if(e.key==='Tab'){
   const nodes=[...frame.querySelectorAll('button:not([disabled]),a[href],[tabindex="0"]')].filter(n=>n.getClientRects().length);
   if(e.shiftKey&&document.activeElement===nodes[0]){e.preventDefault();nodes.at(-1)?.focus()}
   else if(!e.shiftKey&&document.activeElement===nodes.at(-1)){e.preventDefault();nodes[0]?.focus()}
  }
 });
 if(state.lightMap){restoreSatellite=state.showSatellite;state.showSatellite=false;sat.checked=false}
 sat.addEventListener('change',()=>{restoreSatellite=false});
 $('#map-lite').onclick=()=>{
  state.lightMap=!state.lightMap;
  try{localStorage.setItem('smnm-light-map',state.lightMap?'1':'0')}catch{}
  if(state.lightMap){restoreSatellite=state.showSatellite;sat.checked=false;toggleSatellite(false)}
  else if(restoreSatellite){sat.checked=true;toggleSatellite(true);restoreSatellite=false}
  applyMapTheme();
  if(globe)globe.renderer().setPixelRatio(state.lightMap?1:Math.min(devicePixelRatio||1,2));
  syncMapTools();renderGlobeData();
 };
 syncMapTools();
}

function initVisuals() {
  try {
    map = L.map('map', { worldCopyJump: true, preferCanvas: true, zoomAnimation: !state.lightMap, fadeAnimation: !state.lightMap, markerZoomAnimation: !state.lightMap }).setView([18, 0], 2);
    map.createPane('temperaturePane'); map.getPane('temperaturePane').style.zIndex = 250; map.getPane('temperaturePane').style.pointerEvents = 'none';
    map.createPane('auroraPane'); map.getPane('auroraPane').style.zIndex = 255; map.getPane('auroraPane').style.pointerEvents = 'none';
    applyMapTheme();
    temperatureLayer = createTemperatureFieldLayer();
    auroraLayer = createAuroraFieldLayer();
    map.on('click', event => { const ll=event.latlng.wrap(); renderCoordinate(ll.lat,ll.lng); loadWeather(ll.lat,ll.lng); });
    map.on('mousemove', event => updateTemperatureReadout(event.latlng));
    map.on('mouseout', () => { const readout = $('#temperature-readout'); if (readout) readout.hidden = true; });
    map.on('moveend zoomend', scheduleMapOverlays);
    $('#globe').hidden = true; $('#map').hidden = false; $('#view-button').textContent = t('stage.globe3d'); $('#visual-loading').hidden = true;
    setTimeout(() => map.invalidateSize(), 50);
  } catch { map = null; }
  bindMapFrame();
  if (!map) $('#visual-loading').innerHTML = `<strong>${esc(t('stage.unavailable'))}</strong>`;
  renderGlobeData();
}

function initGlobe() {
  if (globe) return true;
  try {
    globe = Globe()($('#globe')).backgroundColor('rgba(0,0,0,0)').globeImageUrl(globeBaseUrl()).bumpImageUrl('assets/earth-topology.png').showAtmosphere(true).atmosphereColor('#53d9de').atmosphereAltitude(.15).showGraticules(true)
      .pointLat('lat').pointLng('lon').pointRadius(point => point.kind === 'conflict-media' ? .12 : point.kind === 'region' ? .07 : point.kind === 'temperature' ? .18 : point.kind === 'aurora' ? .12 : point.kind === 'air' ? .16 : point.kind === 'iss' ? .55 : state.selected === point.id ? .55 : .34)
      .pointAltitude(point => point.kind === 'iss' ? .09 : point.kind === 'conflict-media' ? .045 : state.selected === point.id ? .07 : point.kind === 'event' ? .035 : .008).pointColor('color')
      .pointLabel(point => `<div class="globe-label"><span>${esc(point.metric || point.kind.toUpperCase())}</span><strong>${esc(point.title || '')}</strong><small>${esc(point.location || '')}</small></div>`)
      .onPointClick(activateGlobePoint).onGlobeClick(({ lat, lng }, event) => { if (event?.target?.closest?.('.globe-map-symbol')) return; renderCoordinate(lat, lng); loadWeather(lat, lng); })
      .pathPoints('points').pathPointLat('lat').pathPointLng('lon').pathColor('color').pathStroke('stroke')
      .polygonGeoJsonGeometry('geometry').polygonCapColor('color').polygonSideColor(() => 'rgba(0,0,0,0)').polygonStrokeColor(() => null).polygonAltitude(cell => cell.altitude).polygonCapCurvatureResolution(2).polygonsTransitionDuration(0)
      .ringLat('lat').ringLng('lon').ringColor(point => point.color).ringMaxRadius(point => point.radius).ringPropagationSpeed(2).ringRepeatPeriod(1400);
    // Manual navigation keeps the target steady while the user reads or taps a marker.
    globe.controls().autoRotate = false; globe.controls().autoRotateSpeed = .16; globe.controls().enableDamping = true;
    globe.renderer().setPixelRatio(state.lightMap?1:Math.min(devicePixelRatio||1,2));
    window.addEventListener('resize', resizeGlobe); resizeGlobe(); renderGlobeData(); return true;
  } catch (error) {
    globe = null; return false;
  }
}

function resizeGlobe() { const box = $('#globe').getBoundingClientRect(); if (globe && box.width>0 && box.height>0) { globe.width(box.width).height(box.height); globeMarkersDirty=true; } }
function tempColor(value) { if (value <= -25) return '#6d4dff'; if (value <= -10) return '#447dff'; if (value <= 0) return '#53c6ff'; if (value <= 10) return '#55e5c3'; if (value <= 20) return '#bddd4e'; if (value <= 30) return '#ffbc42'; if (value <= 38) return '#ff7043'; return '#e83e58'; }

const temperatureStops = [[-55, [68, 45, 180]], [-35, [78, 91, 232]], [-20, [64, 153, 238]], [-5, [70, 205, 225]], [10, [75, 207, 166]], [20, [187, 218, 78]], [30, [255, 190, 66]], [40, [255, 103, 61]], [55, [205, 36, 75]]];
function temperatureGridPoints(grid) {
  if (!grid?.values?.length || !Number.isFinite(grid.step)) return [];
  return grid.values.flatMap((temperature, index) => {
    if (!Number.isFinite(temperature)) return [];
    const row = Math.floor(index / grid.columns), column = index % grid.columns;
    return [{ lat: grid.latMin + row * grid.step, lon: grid.lonMin + column * grid.step, temperature }];
  });
}
function temperatureStatus() {
  if(oceanMode())return oceanStatus();
  const grid = state.temperatureGrid;
  if (!grid) return t('layer.tempUnavailable');
  const details = temperatureDetails(grid);
  return t('layer.tempField', { ...details, min: Number(grid.min).toFixed(1), max: Number(grid.max).toFixed(1) });
}
function temperatureDetails(grid) {
  const fallback = grid.quality === 'fallback' || grid.model === 'gfs_seamless';
  const format = new Intl.NumberFormat(window.i18n.locale(), { maximumFractionDigits: 2 });
  const step = Number.isFinite(grid.step) ? format.format(grid.step) + '°' : '—';
  const native = Number.isFinite(grid.nativeResolution) ? format.format(grid.nativeResolution) + '°' : null;
  return {
    source: grid.source || 'NOAA GFS',
    resolution: native && native !== step ? t('temperature.resolutions', { native, step }) : t('temperature.grid', { step }),
    time: fmtTime(grid.observedAt, true),
    mode: fallback ? t('temperature.fallback') : t('temperature.primary')
  };
}
function interpolateTemperatureColor(value, alpha = 158) {
  if (!Number.isFinite(value)) return [0, 0, 0, 0];
  let lower = temperatureStops[0], upper = temperatureStops.at(-1);
  for (let index = 1; index < temperatureStops.length; index++) if (value <= temperatureStops[index][0]) { lower = temperatureStops[index - 1]; upper = temperatureStops[index]; break; }
  const ratio = Math.max(0, Math.min(1, (value - lower[0]) / Math.max(.001, upper[0] - lower[0])));
  return [...lower[1].map((channel, index) => Math.round(channel + (upper[1][index] - channel) * ratio)), alpha];
}
function temperatureAt(lat,lon){return oceanMode()?SmnmOcean.value(state.oceanActive?.grid,lat,lon):airTemperatureAt(lat,lon)}
function airTemperatureAt(lat, lon) {
  const grid = state.temperatureGrid;
  if (!grid?.values?.length) return null;
  const boundedLat = Math.max(grid.latMin, Math.min(grid.latMax, lat));
  const wrappedLon = ((lon - grid.lonMin) % 360 + 360) % 360 + grid.lonMin;
  const row = (boundedLat - grid.latMin) / grid.step, column = (wrappedLon - grid.lonMin) / grid.step;
  const row0 = Math.floor(row), row1 = Math.min(grid.rows - 1, row0 + 1), col0 = Math.floor(column) % grid.columns, col1 = (col0 + 1) % grid.columns;
  const dy = row - row0, dx = column - Math.floor(column);
  const values = [grid.values[row0 * grid.columns + col0], grid.values[row0 * grid.columns + col1], grid.values[row1 * grid.columns + col0], grid.values[row1 * grid.columns + col1]];
  const valid = values.filter(Number.isFinite); if (!valid.length) return null; if (valid.length < 4) return valid[0];
  return values[0] * (1 - dx) * (1 - dy) + values[1] * dx * (1 - dy) + values[2] * (1 - dx) * dy + values[3] * dx * dy;
}
const temperaturePalette=Array.from({length:1101},(_,i)=>Uint8ClampedArray.from(interpolateTemperatureColor(i/10-55)));
function createTemperatureFieldLayer() {
  const FieldLayer = L.Layer.extend({
    onAdd(currentMap) {
      this._lastFrame=null;this._map = currentMap; this._canvas = L.DomUtil.create('canvas', 'temperature-field-canvas'); this._canvas.setAttribute('aria-hidden', 'true');
      currentMap.getPane('temperaturePane').appendChild(this._canvas); currentMap.on('moveend resize',this.redraw,this);this.redraw();
    },
    onRemove(currentMap) { currentMap.off('moveend resize',this.redraw,this);cancelAnimationFrame(this._scheduled);this._scheduled=0;this._canvas?.remove();this._lastData=null; },
    redraw() {
      if(!this._map||this._scheduled)return;
      this._scheduled=requestAnimationFrame(()=>{this._scheduled=0;if(this._map)this._reset()});
    },
    _reset() {
      const size = this._map.getSize(), topLeft = this._map.containerPointToLayerPoint([0, 0]);
      if(!size.x||!size.y||state.view!=='map')return;
      const pos=this._map.getPixelOrigin();
      const key=[size.x,size.y,topLeft.x,topLeft.y,pos.x,pos.y,this._map.getZoom(),state.lightMap,currentTheme()].join(':');
      const data=activeThermalData();if(this._lastFrame===key&&this._lastData===data)return;
      this._lastFrame=key;this._lastData=data;
      L.DomUtil.setPosition(this._canvas,topLeft); this._canvas.width = Math.max(1, size.x); this._canvas.height = Math.max(1, size.y); this._draw(size);
    },
    _draw(size) {
      if (!temperatureVisible() || !activeThermalData()) return;
      const scale = state.lightMap ? 9 : 4, width = Math.max(1, Math.ceil(size.x / scale)), height = Math.max(1, Math.ceil(size.y / scale));
      const field = document.createElement('canvas'); field.width = width; field.height = height; const context = field.getContext('2d'), image = context.createImageData(width, height), temperatures = new Float32Array(width * height), zoom = this._map.getZoom(), origin = this._map.getPixelOrigin().add(this._map.containerPointToLayerPoint([0,0]));
      // Leaflet's Mercator longitude and latitude axes are independent.
      const lon=new Float64Array(width);
      for(let x=0;x<width;x++)lon[x]=this._map.unproject([origin.x+x*scale,origin.y],zoom).lng;
      for(let y=0;y<height;y++){
        const lat=this._map.unproject([origin.x,origin.y+y*scale],zoom).lat;
        for(let x=0;x<width;x++){
          const temperature=temperatureAt(lat,lon[x]),index=y*width+x;
          if(!Number.isFinite(temperature)){temperatures[index]=NaN;continue}
          temperatures[index]=temperature;
          image.data.set(oceanMode()?SmnmOcean.rgba(state.thermalMode,temperature):temperaturePalette[Math.max(0,Math.min(1100,Math.round(temperature*10)+550))],index*4);
        }
      }
      context.putImageData(image, 0, 0); const output = this._canvas.getContext('2d'); output.imageSmoothingEnabled = !oceanMode(); output.drawImage(field, 0, 0, size.x, size.y); if(!state.lightMap&&!oceanMode())drawTemperatureContours(output, temperatures, width, height, scale);
    }
  });
  return new FieldLayer();
}
function drawTemperatureContours(context, temperatures, width, height, scale) {
  const segmentCases = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 2], [0, 1]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[0, 2]], 10: [[0, 3], [1, 2]], 11: [[1, 2]], 12: [[1, 3]], 13: [[0, 1]], 14: [[3, 0]] };
  const edgePoint = (edge, x, y, level, a, b, c, d) => {
    const between = (first, second) => Math.max(0, Math.min(1, (level - first) / ((second - first) || .001)));
    if (edge === 0) return [(x + between(a, b)) * scale, y * scale];
    if (edge === 1) return [(x + 1) * scale, (y + between(b, c)) * scale];
    if (edge === 2) return [(x + between(d, c)) * scale, (y + 1) * scale];
    return [x * scale, (y + between(a, d)) * scale];
  };
  context.save(); context.lineWidth = .65; context.strokeStyle = currentTheme() === 'light' ? 'rgba(20,35,40,.34)' : 'rgba(255,255,255,.32)';
  for (let level = -40; level <= 50; level += 10) {
    context.beginPath();
    for (let y = 0; y < height - 1; y++) for (let x = 0; x < width - 1; x++) {
      const a = temperatures[y * width + x], b = temperatures[y * width + x + 1], c = temperatures[(y + 1) * width + x + 1], d = temperatures[(y + 1) * width + x];
      if (!Number.isFinite(a+b+c+d)) continue;
      const mask = (a >= level ? 1 : 0) | (b >= level ? 2 : 0) | (c >= level ? 4 : 0) | (d >= level ? 8 : 0);
      if(!mask||mask===15)continue;
      for (const pair of segmentCases[mask]) { const start = edgePoint(pair[0], x, y, level, a, b, c, d), end = edgePoint(pair[1], x, y, level, a, b, c, d); context.moveTo(start[0], start[1]); context.lineTo(end[0], end[1]); }
    }
    context.stroke();
  }
  context.restore();
}
function updateTemperatureReadout(latlng) {
  const readout = $('#temperature-readout'); if (!readout || !temperatureVisible() || state.view !== 'map') { if (readout) readout.hidden = true; return; }
  const localAir=oceanMode()?null:airPointValue(latlng.lat,latlng.lng),value=localAir?localAir.value:temperatureAt(latlng.lat,latlng.lng);
  if(oceanMode()){readout.textContent=state.oceanActive?oceanText(state.thermalMode)+' · '+(Number.isFinite(value)?SmnmOcean.format(value,state.thermalMode==='anomaly'):oceanText('noPoint')):oceanText(oceanLoading?'loading':'unavailable');readout.hidden=false;return;}
  if (!Number.isFinite(value)) { readout.hidden = true; return; }
  readout.textContent = SmnmOcean.format(value)+' · '+oceanText('approx')+' · '+(localAir.step===.25&&currentNativeAir()?currentNativeAir().meta.source:state.temperatureGrid.source||'NOAA GFS')+' · '+fmtTime(state.temperatureGrid.observedAt)+' · '+localAir.step+'°'; readout.hidden = false;
}
function updateTemperaturePresentation() {
  const active = Boolean(temperatureVisible() && activeThermalData()), mapActive = Boolean(map && state.view === 'map' && active);
  if (mapActive && !map.hasLayer(temperatureLayer)) temperatureLayer.addTo(map); else if (!mapActive && temperatureLayer && map.hasLayer(temperatureLayer)) temperatureLayer.remove();
  if (mapActive) temperatureLayer.redraw();
  const legend = $('#temperature-legend');
  if (legend) {
    legend.hidden = !temperatureVisible()||(!active&&!oceanMode());
    const title=legend.querySelector('[data-i18n="temperature.legend"]'), bar=legend.querySelector('.temperature-scale'),ticks=legend.querySelector('.temperature-ticks');
    if(oceanMode()){
     if(title)title.textContent=oceanStatus()+' · '+oceanText('ice');
     bar.style.background=SmnmOcean.gradient(state.thermalMode);
     ticks.replaceChildren(...(state.thermalMode==='sst'?['−2','5','15','25','35 °C']:['≤−5','−3','−1','0','+1','+3','≥+5 °C']).map(x=>Object.assign(document.createElement('b'),{textContent:x})));
     bar.hidden=ticks.hidden=!active;
    }else if(active){
     if(title)title.textContent=t('temperature.legendDetail',temperatureDetails(state.temperatureGrid));
     bar.style.background='';bar.hidden=ticks.hidden=false;
     ticks.replaceChildren(...['−40','−20','0','20','40','50 °C'].map(x=>Object.assign(document.createElement('b'),{textContent:x})));
    }
  }
  const readout = $('#temperature-readout'); if (readout && !mapActive) readout.hidden = true;
  renderThermalPoint();updateGlobeTexture();
}

function auroraAlpha(intensity) { return Math.max(.035, Math.min(.72, .025 + Number(intensity || 0) / 115)); }
function auroraSignature() {
  if (!state.aurora.length) return 'empty';
  const checksum = sample(state.aurora, 80).reduce((sum, point) => sum + Math.round(point.intensity * 10) + Math.round(point.lat * 3) + Math.round(point.lon), 0);
  return `${state.aurora.length}-${checksum}`;
}
function auroraColor(point) { return point.lat >= 0 ? [56, 255, 132] : [177, 80, 255]; }
function paintAuroraGlow(context, x, y, radius, point) {
  const [red, green, blue] = auroraColor(point), alpha = auroraAlpha(point.intensity);
  const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, `rgba(${red},${green},${blue},${alpha})`);
  gradient.addColorStop(.42, `rgba(${red},${green},${blue},${alpha * .52})`);
  gradient.addColorStop(1, `rgba(${red},${green},${blue},0)`);
  context.fillStyle = gradient; context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}
function createAuroraFieldLayer() {
  const AuroraLayer = L.Layer.extend({
    onAdd(currentMap) {
      this._lastFrame=null;this._map = currentMap; this._canvas = L.DomUtil.create('canvas', 'aurora-field-canvas'); this._canvas.setAttribute('aria-hidden', 'true'); this._canvas.style.pointerEvents = 'none';
      currentMap.getPane('auroraPane').appendChild(this._canvas); currentMap.on('moveend resize',this.redraw,this);this.redraw();
    },
    onRemove(currentMap) { currentMap.off('moveend resize',this.redraw,this);cancelAnimationFrame(this._scheduled);this._scheduled=0;this._canvas?.remove();this._lastData=null; },
    redraw() {
      if(!this._map||this._scheduled)return;
      this._scheduled=requestAnimationFrame(()=>{this._scheduled=0;if(this._map)this._reset()});
    },
    _reset() {
      const size = this._map.getSize(), topLeft = this._map.containerPointToLayerPoint([0, 0]);
      if(!size.x||!size.y||state.view!=='map')return;
      const pos=this._map.getPixelOrigin();
      const key=[size.x,size.y,topLeft.x,topLeft.y,pos.x,pos.y,this._map.getZoom(),state.lightMap,currentTheme()].join(':');
      if(this._lastFrame===key&&this._lastData===state.aurora)return;
      this._lastFrame=key;this._lastData=state.aurora;
      L.DomUtil.setPosition(this._canvas,topLeft); this._canvas.width = Math.max(1, size.x); this._canvas.height = Math.max(1, size.y);
      if (state.temperatureOnly || !state.showAurora || !state.aurora.length) return;
      const context = this._canvas.getContext('2d'), zoom = this._map.getZoom(), radius = Math.max(9, Math.min(58, 11 * Math.pow(1.55, zoom - 2)));
      context.clearRect(0, 0, size.x, size.y); context.save(); context.globalCompositeOperation = 'screen';
      for (const point of state.aurora) {
        const projected = this._map.latLngToContainerPoint([point.lat, point.lon]);
        if (projected.x < -radius || projected.x > size.x + radius || projected.y < -radius || projected.y > size.y + radius) continue;
        paintAuroraGlow(context, projected.x, projected.y, radius, point);
      }
      context.restore();
    }
  });
  return new AuroraLayer();
}
function updateAuroraPresentation() {
  if (!map || !auroraLayer) return;
  const active = !state.temperatureOnly && state.showAurora && state.view === 'map' && state.aurora.length > 0;
  if (active && !map.hasLayer(auroraLayer)) auroraLayer.addTo(map); else if (!active && map.hasLayer(auroraLayer)) auroraLayer.remove();
  if (active) auroraLayer.redraw();
}

function auroraGlobeSurface() {
  if (state.temperatureOnly || !state.showAurora || !state.aurora.length) return [];
  const bins = new Map();
  for (const point of state.aurora) {
    const lat = Math.round(point.lat / 4) * 4, lon = Math.floor(normalizeLon(point.lon) / 4) * 4, key = `${lat}:${lon}`;
    const current = bins.get(key);
    if (!current || point.intensity > current.intensity) bins.set(key, { lat, lon, intensity: Number(point.intensity || 0) });
  }
  return [...bins.values()].filter(cell => cell.intensity >= 8).map(cell => {
    const halfLat = 2.8, halfLon = 2.8, south = Math.max(-89.5, cell.lat - halfLat), north = Math.min(89.5, cell.lat + halfLat), west = Math.max(-180, cell.lon - halfLon), east = Math.min(180, cell.lon + halfLon);
    const alpha = Math.max(.1, Math.min(.42, .06 + (cell.intensity - 7) / 20));
    return {
      geometry: { type: 'Polygon', coordinates: [[[west, south], [west, north], [east, north], [east, south], [west, south]]] },
      color: cell.lat >= 0 ? `rgba(35,255,118,${alpha})` : `rgba(170,70,255,${alpha})`,
      altitude: .003 + Math.min(.003, cell.intensity / 6000)
    };
  });
}

function globeBaseUrl() { return !state.temperatureOnly && state.showSatellite ? gibsGlobeUrl(satelliteDate()) : 'assets/earth-night.jpg'; }
function loadTextureImage(url) {
  return new Promise((resolve, reject) => { const image = new Image(); image.crossOrigin = 'anonymous'; image.onload = () => resolve(image); image.onerror = reject; image.src = url; });
}
async function auroraGlobeUrl() {
  const key = `${globeBaseUrl()}-${auroraSignature()}`;
  if (auroraTextureCache?.key === key) return auroraTextureCache.url;
  let base;
  try { base = await loadTextureImage(globeBaseUrl()); } catch { base = await loadTextureImage('assets/earth-night.jpg'); }
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 512;
  const context = canvas.getContext('2d'); context.drawImage(base, 0, 0, canvas.width, canvas.height); context.save(); context.globalCompositeOperation = 'screen';
  for (const point of state.aurora) {
    const x = (normalizeLon(point.lon) + 180) / 360 * canvas.width, y = (90 - point.lat) / 180 * canvas.height;
    const radius = 21 + Math.min(15, point.intensity * .18);
    paintAuroraGlow(context, x, y, radius, point);
    if (x < radius) paintAuroraGlow(context, x + canvas.width, y, radius, point);
    if (x > canvas.width - radius) paintAuroraGlow(context, x - canvas.width, y, radius, point);
  }
  context.restore(); auroraTextureCache = { key, url: canvas.toDataURL('image/jpeg', .9) }; return auroraTextureCache.url;
}
function browserTemperatureTexture() {
  const grid = state.temperatureGrid, key = grid?.observedAt || '';
  if (!grid) return null;
  if (fallbackTemperatureTexture?.key === key) return fallbackTemperatureTexture.url;
  const canvas = document.createElement('canvas'); canvas.width = 720; canvas.height = 360;
  const context = canvas.getContext('2d'), image = context.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
    const lat = 90 - (y + .5) * 180 / canvas.height, lon = -180 + (x + .5) * 360 / canvas.width;
    const color = interpolateTemperatureColor(temperatureAt(lat, lon), 255), offset = (y * canvas.width + x) * 4;
    image.data[offset] = color[0]; image.data[offset + 1] = color[1]; image.data[offset + 2] = color[2]; image.data[offset + 3] = 255;
  }
  context.putImageData(image, 0, 0); fallbackTemperatureTexture = { key, url: canvas.toDataURL('image/jpeg', .86) };
  return fallbackTemperatureTexture.url;
}
function temperatureGlobeUrl() {
  const grid = state.temperatureGrid;
  if (!grid) return null;
  if (grid.texture) return `${grid.texture}?v=${encodeURIComponent(grid.modelRun || grid.observedAt || grid.generatedAt || '')}`;
  return browserTemperatureTexture();
}
let oceanTextureCache=null;
function oceanGlobeTexture(active){
 const key=active.meta.layers[active.mode].sha256+'-'+state.lightMap;
 if(oceanTextureCache?.key===key)return oceanTextureCache.promise;
 const promise=(async()=>{
  const canvas=document.createElement('canvas');canvas.width=state.lightMap?720:1440;canvas.height=canvas.width/2;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#122733';ctx.fillRect(0,0,canvas.width,canvas.height);
  try{ctx.drawImage(await loadTextureImage('assets/earth-night.jpg'),0,0,canvas.width,canvas.height)}catch{}
  const overlay=document.createElement('canvas');overlay.width=canvas.width;overlay.height=canvas.height;const oc=overlay.getContext('2d'),im=oc.createImageData(overlay.width,overlay.height);
  for(let y=0;y<overlay.height;y++)for(let x=0;x<overlay.width;x++){
   const lat=90-(y+.5)*180/overlay.height,lon=-180+(x+.5)*360/overlay.width;
   const v=SmnmOcean.value(active.grid,lat,lon);if(Number.isFinite(v))im.data.set(SmnmOcean.rgba(active.mode,v),(y*overlay.width+x)*4);
  }
  oc.putImageData(im,0,0);ctx.drawImage(overlay,0,0);return canvas.toDataURL('image/jpeg',.88);
 })().catch(()=>null);
 oceanTextureCache={key,promise};return promise;
}
async function updateGlobeTexture() {
  if (!globe || state.view!=='globe') return;
  const req=++auroraTextureRequest;
  const next = temperatureVisible()&&oceanMode()&&state.oceanActive?await oceanGlobeTexture(state.oceanActive):(temperatureVisible()&&!oceanMode()?temperatureGlobeUrl():null)||globeBaseUrl();
  if(req!==auroraTextureRequest||state.view!=='globe')return;
  const url=next||globeBaseUrl();if(url&&url!==activeGlobeTexture){activeGlobeTexture=url;globe.globeImageUrl(url);}
}
function airColor(value) { if (value <= 50) return '#55e58d'; if (value <= 100) return '#f0d95f'; if (value <= 150) return '#ff9e44'; if (value <= 200) return '#ff455d'; if (value <= 300) return '#a45cff'; return '#7b1734'; }
function normalizeLon(lon) { return ((lon + 540) % 360) - 180; }

function terminatorPath(date = new Date()) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0); const day = Math.floor((date - start) / 86400000);
  const hour = date.getUTCHours() + date.getUTCMinutes() / 60; const gamma = 2 * Math.PI / 365 * (day - 1 + (hour - 12) / 24);
  const declination = .006918 - .399912 * Math.cos(gamma) + .070257 * Math.sin(gamma) - .006758 * Math.cos(2 * gamma) + .000907 * Math.sin(2 * gamma) - .002697 * Math.cos(3 * gamma) + .00148 * Math.sin(3 * gamma);
  const equation = 229.18 * (.000075 + .001868 * Math.cos(gamma) - .032077 * Math.sin(gamma) - .014615 * Math.cos(2 * gamma) - .040849 * Math.sin(2 * gamma));
  const sunLon = normalizeLon((720 - (date.getUTCHours() * 60 + date.getUTCMinutes()) - equation) / 4);
  const lat1 = declination, lon1 = sunLon * Math.PI / 180, distance = Math.PI / 2;
  const points = [];
  for (let bearing = 0; bearing <= 360; bearing += 2) { const angle = bearing * Math.PI / 180; const lat2 = Math.asin(Math.sin(lat1) * Math.cos(distance) + Math.cos(lat1) * Math.sin(distance) * Math.cos(angle)); const lon2 = lon1 + Math.atan2(Math.sin(angle) * Math.sin(distance) * Math.cos(lat1), Math.cos(distance) - Math.sin(lat1) * Math.sin(lat2)); points.push({ lat: lat2 * 180 / Math.PI, lon: normalizeLon(lon2 * 180 / Math.PI) }); }
  return { points, color: '#f0d95f', stroke: .42 };
}

function regionName(region) { return region?.name || '—'; }
function regionCountry(region) { return region?.country || '—'; }
function selectedNewsLanguage() { return window.i18n?.language || 'pt-BR'; }
function newsComparable(value) { return ` ${normalizedText(value).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `; }
function newsHasPhrase(comparable, value) { const phrase = newsComparable(value).trim(); return phrase.length >= 3 && comparable.includes(` ${phrase} `); }
function regionSearchName(name) { return String(name || '').replace(/^(?:de|da|do|das|dos)\s+/i, ''); }
function recentNews() {
  const now = Date.now();
  const language = selectedNewsLanguage();
  return state.news.filter(article => { const time = new Date(article.seendate).getTime(); return article.language === language && Number.isFinite(time) && time <= now && now - time <= NEWS_MAX_AGE; }).sort((a, b) => new Date(b.seendate) - new Date(a.seendate));
}
const brazilStateCodes = {acre:'AC',alagoas:'AL',amapa:'AP',amazonas:'AM',bahia:'BA',ceara:'CE',federal:'DF','distrito federal':'DF','espirito santo':'ES',goias:'GO',maranhao:'MA','mato grosso':'MT','mato grosso do sul':'MS','minas gerais':'MG',para:'PA',paraiba:'PB',parana:'PR',pernambuco:'PE',piaui:'PI','rio de janeiro':'RJ','rio grande do norte':'RN','rio grande do sul':'RS',rondonia:'RO',roraima:'RR','santa catarina':'SC','sao paulo':'SP',sergipe:'SE',tocantins:'TO'};
function brazilRegionCode(region) { return /^(brazil|brasil)$/i.test(region.country) ? brazilStateCodes[normalizedText(region.name)] : null; }
function recentBrazilNews(code) {
  const now = Date.now();
  return (state.snapshot?.brazilNews || []).filter(article => {
    const time = Date.parse(article.seendate);
    return article.brState === code && Number.isFinite(time) && time <= now && now-time <= NEWS_MAX_AGE;
  }).sort((a,b)=>Number(b.brSignificant)-Number(a.brSignificant)||Date.parse(b.seendate)-Date.parse(a.seendate)).slice(0,5);
}
// Normalize the 4,500+ region names once per administrative dataset.
let indexedRegions;
function regionIndex(){
 if(indexedRegions?.source===state.admin1)return indexedRegions;
 const counts=new Map(),names=new Set(),aliases=new Map();
 const entries=state.admin1.map(region=>{
  const name=regionSearchName(region.name),key=newsComparable(name).trim();
  const country=newsComparable(region.country).trim();
  names.add(country);counts.set(key,(counts.get(key)||0)+1);
  if(!aliases.has(country))aliases.set(country,countryNames(region.country).map(newsComparable).filter(a=>a.length>=5));
  return {region,key,country,phrase:' '+key+' ',length:name.length,brCode:brazilRegionCode(region),aliases:aliases.get(country)};
 });
 for(const e of entries){e.unique=counts.get(e.key)===1;e.ambiguous=!e.unique||names.has(e.key)}
 const specific=entries.filter(e=>e.key.length>=4).sort((a,b)=>b.length-a.length);
 const countries=countryCentres().sort((a,b)=>Math.max(...countryNames(b.country).map(n=>n.length))-Math.max(...countryNames(a.country).map(n=>n.length)));
 return indexedRegions={source:state.admin1,entries,specific,countries};
}
function rebuildNewsRegions() {
  if (!state.admin1.length) { state.newsRegions = []; return []; }
  const articles = recentNews().map(article => ({ article, text: newsComparable(article.title) }));
  const {entries}=regionIndex();
  state.newsRegions = entries.flatMap(({region,key,ambiguous,country,brCode,aliases}) => {
    if(key.length<3)return [];
    const matches=brCode?recentBrazilNews(brCode):articles.filter(row=>row.text.includes(' '+key+' ')&&aliases.some(alias=>row.text.includes(alias))).slice(0,5).map(row=>row.article);
    if (!matches.length) return [];
    const displayName = brCode === 'DF' ? 'Distrito Federal' : region.name;
    return [{ ...region, name: displayName, articles: matches, headline: matches[0], title: matches[0].title, metric: t('region.newsMetric'), location: `${displayName} · ${region.country}` }];
  });
  const now=Date.now();
  const cities=(state.snapshot?.brazilCityHighlights||[]).filter(city=>city.reference==='municipality'&&Number.isFinite(city.lat)&&Number.isFinite(city.lon)&&Date.parse(city.timestamp)<=now+900000&&now-Date.parse(city.timestamp)<=NEWS_MAX_AGE&&city.articles?.length>=2).map(city=>({...city,kind:'region',municipal:true,country:'Brazil',name:city.name,title:city.articles[0].title,headline:city.articles[0],metric:t('media.cityReference'),location:city.name+' · '+city.uf+' · Brazil'}));
  state.newsRegions = [...cities,...state.newsRegions];
  if (state.showRegions) $('#region-status').textContent = t('layer.regionsCount', { count: state.newsRegions.length });
  return state.newsRegions;
}
function selectRegion(region) { if(homeSelected()){state.selectedRegion=region;focusCoordinate(region.lat,region.lon,1.35);loadWeather(region.lat,region.lon,regionName(region));return;} state.selectedRegion = region; const name = regionName(region), country = regionCountry(region); state.newsQuery = { term: name, lat: region.lat, lon: region.lon, country }; $('#region-input').value = `${name}, ${country}`; $('#region-status').textContent = t('layer.regionSelected', { name: name.toUpperCase() }); focusCoordinate(region.lat, region.lon, 1.35); loadWeather(region.lat, region.lon,region.name); if (region.articles?.length) renderNews(region.articles, name); else loadNews(name, region.lat, region.lon, country); setCameraLink(region.municipal?{lat:region.lat,lon:region.lon,approx:true}:null); renderGlobeData(); }

const conflictCountryAliases = {
  Ukraine: ['Ucrânia', 'Ucrania'], Russia: ['Rússia', 'Rusia'], Syria: ['Síria', 'Siria'], Lebanon: ['Líbano', 'Libano'],
  Yemen: ['Iêmen', 'Iemen', 'Yemén'], Sudan: ['Sudão', 'Sudán'], 'S. Sudan': ['Sudão do Sul', 'Sudán del Sur', 'South Sudan'],
  Myanmar: ['Mianmar', 'Birmania'], 'South Korea': ['Coreia do Sul', 'Corea del Sur'], 'North Korea': ['Coreia do Norte', 'Corea del Norte'],
  'Republic of the Congo': ['República do Congo', 'República del Congo'], 'Democratic Republic of the Congo': ['República Democrática do Congo', 'República Democrática del Congo'],
  'United States of America': ['Estados Unidos', 'EUA', 'EEUU', 'United States'], 'United Kingdom': ['Reino Unido'],
  Germany: ['Alemanha', 'Alemania'], France: ['França', 'Francia'], Spain: ['Espanha', 'España'], China: ['China'],
  Israel: ['Israel'], Iran: ['Irã', 'Irán'], Somalia: ['Somália', 'Somalia']
};
function recentConflictNews() {
  const now = Date.now(), language = selectedNewsLanguage();
  return state.conflictNews.filter(article => { const time = new Date(article.seendate).getTime(); return article.language === language && Number.isFinite(time) && time <= now && now - time <= NEWS_MAX_AGE; }).sort((a, b) => new Date(b.seendate) - new Date(a.seendate));
}
function countryNames(country) { return [country, ...(conflictCountryAliases[country] || [])]; }
function countryCentres() {
  const groups = new Map();
  state.admin1.forEach(region => { const rows = groups.get(region.country) || []; rows.push(region); groups.set(region.country, rows); });
  return [...groups].map(([country, regions]) => ({ country, lat: regions.reduce((sum, region) => sum + region.lat, 0) / regions.length, lon: regions.reduce((sum, region) => sum + region.lon, 0) / regions.length }));
}
function rebuildConflictRegions() {
  if (!state.admin1.length) { state.conflictRegions = []; return []; }
  const {specific,countries}=regionIndex();
  const groups = new Map();
  for (const article of recentConflictNews()) {
    const text = newsComparable(article.title);
    let match=specific.find(entry=>text.includes(entry.phrase)&&entry.aliases.some(alias=>text.includes(alias)))?.region;
    let key, point;
    if (match) {
      key = `admin1:${match.id}`;
      point = { id: `conflict-${match.id}`, kind: 'conflict-media', lat: match.lat, lon: match.lon, name: match.name, country: match.country, location: `${match.name} · ${match.country}`, referenceType: 'admin1' };
    } else {
      match = countries.find(country => countryNames(country.country).some(name => newsHasPhrase(text, name)));
      if (!match) continue;
      key = `country:${match.country}`;
      point = { id: `conflict-country-${normalizedText(match.country).replace(/\W+/g, '-')}`, kind: 'conflict-media', lat: match.lat, lon: match.lon, name: match.country, country: match.country, location: match.country, referenceType: 'country' };
    }
    const group = groups.get(key) || { ...point, articles: [] };
    if (group.articles.length < 5) group.articles.push(article);
    groups.set(key, group);
  }
  state.conflictRegions = [...groups.values()].slice(0, 30).map(point => ({ ...point, headline: point.articles[0], title: point.articles[0]?.title || point.location, metric: t('conflict.mediaMetric'), color: '#ff9e44' }));
  if (state.showConflicts) $('#conflict-status').textContent = state.conflictRegions.length ? t('layer.conflictsCount', { count: state.conflictRegions.length }) : t('layer.conflictsEmpty');
  return state.conflictRegions;
}
function renderConflictArticles(articles) {
  const rows = (articles || []).slice(0, 5), container = $('#conflict-news');
  container.innerHTML = rows.length ? rows.map((article, index) => `<button class="event-related-item" type="button" data-conflict-news="${index}"><strong>${esc(article.title)}</strong><small>${esc(article.domain || t('news.source'))} · ${esc(article.seendate ? fmtTime(article.seendate, true) : t('news.noTime'))}</small></button>`).join('') : `<p class="muted">${esc(t('conflict.noArticles'))}</p>`;
  container.querySelectorAll('[data-conflict-news]').forEach(button => button.onclick = () => openNewsPreview(rows[Number(button.dataset.conflictNews)]));
}
function selectConflictRegion(point) {
  stopExperienceSpeech();showPlainConflict(point);
  state.selectedConflict = point;
  focusCoordinate(point.lat, point.lon, 1.5);
  setCameraLink(null);
  $('#conflict-title').textContent = point.headline?.title || point.title;
  $('#conflict-location').textContent = point.location;
  $('#conflict-scope').textContent = point.location;
  $('#conflict-reference').textContent = t(point.referenceType === 'admin1' ? 'conflict.referenceAdmin1' : 'conflict.referenceCountry');
  $('#conflict-coordinates').textContent = `${coordinateLabel(point.lat, 'N', 'S')} · ${coordinateLabel(point.lon, 'E', 'W')}`;
  $('#conflict-time').textContent = point.headline?.seendate ? fmtTime(point.headline.seendate, true) : '—';
  renderConflictArticles(point.articles);
  renderConflictMedia(point);
  const dialog = $('#conflict-dialog'); if (!dialog.open) dialog.showModal();
  renderGlobeData();
}

function environmentPoints() {
  // Keep the environmental grid as data, never as spheres or circular map markers.
  return [];
}

// Keep Leaflet elements when their appearance is unchanged. A click always
// reads the latest record, even if the DOM node survived a data refresh.
const alertPins=new Map(),newsPins=new Map(),conflictPins=new Map();
const alertWeight={critical:4,high:3,medium:2,low:1};
function reconcilePins(pool,rows){
 const keep=new Set();
 for(const row of rows){
  const {key,lat,lon,icon,title,tip,action,priority=0}=row;
  keep.add(key);
  let pin=pool.get(key);
  if(!pin){
   const marker=L.marker([lat,lon],{icon,keyboard:true,title,zIndexOffset:priority}).addTo(map);
   pin={marker,icon,title,priority,lat,lon};pool.set(key,pin);
   marker.on('click',()=>{
    try { smnmTrack('map_marker'); } catch { /* Optional analytics must not block navigation. */ }
    pin.action();
   });
   if(!compactMap.matches)marker.bindTooltip(()=>pin.tip);
  }else{
   if(pin.lat!==lat||pin.lon!==lon)pin.marker.setLatLng([lat,lon]);
   if(pin.priority!==priority)pin.marker.setZIndexOffset(priority);
   if(pin.icon!==icon||pin.title!==title){
    pin.marker.options.title=title;
    if(pin.icon!==icon)pin.marker.setIcon(icon);
    const element=pin.marker.getElement();if(element)element.title=title;
   }
  }
  Object.assign(pin,{lat,lon,icon,title,tip,action,priority});
 }
 for(const [key,pin] of pool)if(!keep.has(key)){pin.marker.remove();pool.delete(key)}
}
function showAlertGroup(group){
 const items=[...group.events].sort((a,b)=>alertWeight[b.severity]-alertWeight[a.severity]||Date.parse(b.timestamp)-Date.parse(a.timestamp));
 const dialog=document.createElement('dialog');dialog.className='event-dialog reading-dialog discovery-dialog alert-group';
 const header=discoveryText('div','','reading-header'),body=discoveryText('div','','reading-body');
 const label=items.length+' · '+t('discover.events');
 dialog.setAttribute('aria-label',label);
 const close=discoveryText('button',t('mode.close'),'reading-close');close.onclick=()=>dialog.close();
 header.append(discoveryText('h2',label),close);
 const tools=discoveryText('div','','daily-tools');
 const zoom=discoveryText('button',mapLabel('Aproximar no mapa','Zoom in','Acercar en el mapa'));
 zoom.onclick=()=>{dialog.close();map.setView([group.anchor.lat,group.lon],Math.min(map.getMaxZoom(),map.getZoom()+2),{animate:false})};
 if(map.getZoom()<map.getMaxZoom()){tools.append(zoom);body.append(tools)}
 let start=0;
 const more=discoveryText('button',mapLabel('Mostrar mais','Show more','Mostrar más'),'event-related-item discovery-item');
 function append(){
  more.remove();
  for(const item of items.slice(start,start+15)){
   const b=discoveryEvent(item);
   b.prepend(discoveryText('small',t(`risk.${item.severity}`)));
   b.onclick=()=>{dialog.close();selectEvent(item.id)};
   body.append(b);
  }
  start+=15;if(start<items.length)body.append(more);
 }
 more.onclick=append;append();
 dialog.append(header,body);document.body.append(dialog);dialog.onclose=()=>dialog.remove();dialog.showModal();
}
function visibleAlertGroups(events){
 const z=map.getZoom(),center=map.getCenter().lng,size=map.getSize();
 const cell=state.lightMap?58:compactMap.matches?46:32;
 const bounds=map.getPixelBounds(),groups=new Map(),padding=cell;
 for(const event of events){
  const lon=event.lon+360*Math.round((center-event.lon)/360);
  const p=map.project([event.lat,lon],z);
  const x=p.x-bounds.min.x,y=p.y-bounds.min.y;
  if(x < -padding||y < -padding||x>size.x+padding||y>size.y+padding)continue;
  const key=Math.floor(p.x/cell)+':'+Math.floor(p.y/cell);
  const kind=symbolKind(event);
  let group=groups.get(key);
  if(!group){group={key,anchor:event,lon,kind,events:[],inside:false};groups.set(key,group)}
  group.events.push(event);
  if(kind!==group.kind)group.kind='all';
  const inside=x>=0&&x<=size.x&&y>=0&&y<=size.y;
  if((inside&&!group.inside)||(inside===group.inside&&alertWeight[event.severity]>alertWeight[group.anchor.severity])){
   group.anchor=event;group.lon=lon;
  }
  group.inside ||= inside;
  if(!group.severity||alertWeight[event.severity]>alertWeight[group.severity])group.severity=event.severity;
 }
 return [...groups.values()];
}
function renderMapEventMarkers(){
 if(!map)return;
 if(state.temperatureOnly){
  for(const marker of mapMarkers)marker.remove();
  mapMarkers=[];alertPins.clear();return;
 }
 if(state.view!=='map')return;
 const groups=visibleAlertGroups(filteredEvents());
 const rows=groups.map(group=>{
  const {anchor,events,lon,kind,severity}=group,count=events.length,many=count>1;
  const selected=state.selected!=null&&events.some(e=>e.id===state.selected);
  const priority=alertWeight[severity]*1000+(selected?5000:0);
  const title=many?count+' · '+(kind==='all'?t('discover.events'):symbolLabel(kind))+' · '+t(`risk.${severity}`):displayEventTitle(anchor);
  const color=selected&&!many?'#c7ff4a':severityColors[severity];
  return {key:many?'g:'+group.key:'e:'+anchor.id,lat:anchor.lat,lon,title,priority,
   icon:leafletSymbolIcon(kind,color,selected&&!many,selected?34:many?30:28,count),
   tip:esc(title)+(many?'':' · '+esc(anchor.metric)),
   action:()=>many?showAlertGroup(group):selectEvent(anchor.id)};
 });
 reconcilePins(alertPins,rows);
 mapMarkers=Array.from(alertPins.values(),pin=>pin.marker);
}
function renderMapRegions(){
 if(!map||state.view!=='map')return;
 const bounds=map.getBounds().pad(.12);
 const visible=state.temperatureOnly||!state.showRegions?[]:state.newsRegions.filter(r=>bounds.contains([r.lat,r.lon])).slice(0,40);
 reconcilePins(newsPins,visible.map(region=>{
  const selected=region===state.selectedRegion;
  return {key:region.id??region.lat+':'+region.lon,lat:region.lat,lon:region.lon,
   icon:leafletSymbolIcon('news',selected?'#c7ff4a':region.municipal?'#ffb454':'#60e6da',selected,selected||region.municipal?31:25),
   title:regionName(region)+' · '+regionCountry(region),
   tip:esc(regionName(region))+' · '+esc(regionCountry(region))+'<br>'+esc(region.headline?.title||''),
   action:()=>{selectRegion(region);if(region.headline?.url)openNewsPreview(region.headline)}};
 }));
}
function renderMapConflicts(){
 if(!map||state.view!=='map')return;
 const bounds=map.getBounds().pad(.12);
 const visible=state.temperatureOnly||!state.showConflicts?[]:state.conflictRegions.filter(p=>bounds.contains([p.lat,p.lon])).slice(0,30);
 reconcilePins(conflictPins,visible.map(point=>{
  const selected=point===state.selectedConflict;
  return {key:point.id??point.lat+':'+point.lon,lat:point.lat,lon:point.lon,title:point.location,
   icon:leafletSymbolIcon('conflict',selected?'#c7ff4a':'#ff9e44',selected,selected?33:28),
   tip:esc(t('conflict.eyebrow'))+'<br>'+esc(point.location)+'<br>'+esc(point.headline?.title||''),
   action:()=>selectConflictRegion(point)};
 }));
}

function scheduleMapOverlays() {
  cancelAnimationFrame(regionRenderFrame);
  regionRenderFrame = requestAnimationFrame(() => { renderMapEventMarkers(); renderMapRegions(); renderMapConflicts(); });
}

function clusterGlobeEvents(points) {
  const cellSize = 12, ranks = { critical: 4, high: 3, medium: 2, low: 1 }, groups = new Map();
  points.forEach(point => {
    const kind = symbolKind(point), key = `${kind}:${Math.floor((point.lat + 90) / cellSize)}:${Math.floor((point.lon + 180) / cellSize)}`;
    const group = groups.get(key) || { key, kind, points: [], lat: 0, lon: 0, severity: 'low' };
    group.points.push(point); group.lat += point.lat; group.lon += point.lon;
    if (ranks[point.severity] > ranks[group.severity]) group.severity = point.severity;
    groups.set(key, group);
  });
  return [...groups.values()].flatMap(group => {
    if (group.points.length === 1 || state.expandedGlobeCluster === group.key || group.points.some(point => point.selected)) return group.points;
    const count = group.points.length;
    return [{ id: group.key, kind: 'event-cluster', symbol: group.kind, clusterEvents: group.points, lat: group.lat / count, lon: group.lon / count, severity: group.severity, color: severityColors[group.severity], title: `${count} · ${symbolLabel(group.kind)}`, metric: t('map.clusterMetric'), location: t('map.clusterHint') }];
  });
}

function syncLayerStatus(){
 const checked=id=>state.sources.has(id);
 const pending=(pt,en,es)=>mapLabel(pt,en,es);
 $('#air-status').textContent=!state.showAir?t('status.airOff'):state.airQuality.length?t('layer.airPoints',{count:state.airQuality.length}):checked('snapshot')?t('layer.airUnavailable'):t('gates.airLoading');
 $('#iss-status').textContent=!state.showIss?t('gates.issOff'):state.iss?`ISS: ${state.iss.lat.toFixed(2)}°, ${state.iss.lon.toFixed(2)}° · ${Math.round(state.iss.altitude)} KM · ${fmtTime(state.iss.timestamp)}${(!state.sources.get('iss')?.ok||Date.now()-Date.parse(state.iss.timestamp)>60000)?' · '+t('sources.stale'):''}`:checked('iss')?t('iss.unavailable'):t('status.issWaiting');
 $('#aurora-status').textContent=!state.showAurora?t('status.auroraOff'):!checked('ovation')?pending('AURORA: CONSULTANDO','AURORA: LOADING','AURORA: CONSULTANDO'):state.sources.get('ovation').ok?t('layer.auroraCells',{count:state.aurora.length}):pending('AURORA: FONTE INDISPONÍVEL','AURORA: SOURCE UNAVAILABLE','AURORA: FUENTE NO DISPONIBLE');
 if(state.showRegions&&!state.admin1.length)$('#region-status').textContent=checked('natural-earth')?t('layer.regionsUnavailable'):t('layer.regionsLoading');
 else if(!state.showRegions)$('#region-status').textContent=t('status.regionsOff');
 if(state.showConflicts&&!state.admin1.length)$('#conflict-status').textContent=checked('natural-earth')?pending('CONFLITOS: BASE REGIONAL INDISPONÍVEL','CONFLICTS: REGIONAL INDEX UNAVAILABLE','CONFLICTOS: ÍNDICE REGIONAL NO DISPONIBLE'):t('layer.conflictsLoading');
 else if(!state.showConflicts)$('#conflict-status').textContent=t('status.conflictsOff');
 if(temperatureVisible()&&!state.temperatureGrid&&!oceanMode()&&!checked('snapshot'))$('#temperature-status').textContent=t('layer.tempLoading');
}
function renderGlobeData() {
  syncLayerStatus();
  if (globe && state.view==='globe') {
  const events=state.temperatureOnly?[]:filteredEvents();
  const eventPoints = events.map(event => { const selected = state.selected === event.id; return { ...event, title: displayEventTitle(event), eventId: event.id, kind: 'event', selected, color: selected ? '#c7ff4a' : severityColors[event.severity] }; });
  const iconPoints = clusterGlobeEvents(eventPoints);
  if (!state.temperatureOnly && state.showIss && state.iss) iconPoints.push({ ...state.iss, id: 'iss', kind: 'iss', color: '#60e6da', title: t('iss.title'), location: t('iss.altitude', { altitude: Math.round(state.iss.altitude) }), metric: 'ISS' });
  if (!state.temperatureOnly && state.showRegions && globe) iconPoints.push(...state.newsRegions.slice(0, 80).map(region => ({ ...region, selected: region === state.selectedRegion, color: region === state.selectedRegion ? '#c7ff4a' : region.municipal ? '#ffb454' : '#60e6da' })));
  if (!state.temperatureOnly && state.showConflicts && globe) iconPoints.push(...state.conflictRegions.slice(0, 30).map(point => ({ ...point, selected: point === state.selectedConflict, color: point === state.selectedConflict ? '#c7ff4a' : '#ff9e44' })));
  const environmental = environmentPoints();
    updateTemperaturePresentation();
    globe.pointsData(environmental);
    globe.polygonsData(auroraGlobeSurface());
    globe.htmlElementsData([]);
    renderGlobeMarkers(state.view === 'globe' ? iconPoints : []);
    const paths = []; if (!state.temperatureOnly && state.showDaylight) paths.push(terminatorPath()); if (!state.temperatureOnly && state.showIss && state.showIssTrail === true && state.issTrail.length > 1) paths.push({ points: state.issTrail, color: '#60e6da', stroke: .55 }); globe.pathsData(paths);
    globe.ringsData(state.lightMap?[]:events.filter(event => event.category === 'earthquakes' && Number(String(event.metric).replace(/[^0-9.]/g, '')) >= 4.5).slice(0, 30).map(event => ({ lat: event.lat, lon: event.lon, color: severityColors[event.severity], radius: Math.max(1.2, Number(String(event.metric).replace(/[^0-9.]/g, '')) * .55) })));
  }
  if (map && (state.view==="map"||state.temperatureOnly)) {
    environmentMarkers.forEach(marker => marker.remove());
    renderMapEventMarkers();
    environmentMarkers = [];
    if (issMapMarker) { issMapMarker.remove(); issMapMarker = null; }
    if (!state.temperatureOnly && state.showIss && state.iss) issMapMarker = L.marker([state.iss.lat, state.iss.lon], { icon: leafletSymbolIcon('iss', '#60e6da', false, 34), keyboard: true, title: t('iss.title') }).bindTooltip(`${esc(t('iss.title'))} · ${Math.round(state.iss.altitude)} KM`).on('click', openIssPanel).addTo(map);
    if (issTrailLayer) issTrailLayer.remove(); issTrailLayer = !state.temperatureOnly && state.showIss && state.showIssTrail === true && state.issTrail.length > 1 ? L.polyline(state.issTrail.map(point => [point.lat, point.lon]), { color: '#60e6da', weight: 1, opacity: .65, dashArray: '3 6' }).addTo(map) : null;
    updateTemperaturePresentation(); updateAuroraPresentation(); renderMapRegions(); renderMapConflicts();
  }
}

function focusCoordinate(lat, lon, altitude = 1.8) { if (state.view === 'globe' && globe) globe.pointOfView({ lat, lng: lon, altitude }, 900); if (state.view === 'map' && map) state.lightMap?map.setView([lat,lon],5,{animate:false}):map.flyTo([lat, lon], 5, { duration: .8 }); renderCoordinate(lat, lon); }
function renderCoordinate(lat, lon) { $('#coordinate-value').textContent = `LAT ${lat.toFixed(4)}° · LON ${lon.toFixed(4)}°`; }

let airSelectedCoordinate = null;
function renderLocalAir(lat, lon) {
  if(Number.isFinite(lat)&&Number.isFinite(lon))airSelectedCoordinate={lat,lon};
  const card=$('#local-air-card');card.hidden=citizenMode()||!state.showAir||state.temperatureOnly||!airSelectedCoordinate;
  if(card.hidden)return;
  const p=airSelectedCoordinate;
  let nearest=null;
  for(const row of state.airQuality||[]){
    if(!Number.isFinite(row.lat)||!Number.isFinite(row.lon)||!Number.isFinite(row.aqi))continue;
    const d=distanceKm(p.lat,p.lon,row.lat,row.lon);
    if(!nearest||d<nearest.distance)nearest={row,distance:d};
  }
  // The global 15° sampling grid is not a measurement of the chosen city, nor a substitute for CAMS locally.
  // Never present a distant cell's AQI as if it applied to this location.
  const stamp=nearest&&utcTimestamp(nearest.row.time||nearest.row.timestamp);
  const fresh=SmnmIntegrity.recent(state.snapshot?.generatedAt,45*60000)&&stamp&&SmnmIntegrity.recent(stamp,3*3600000);
  card.textContent=!nearest||!fresh?t('media.airGridUnavailable'):nearest.distance>100?t('media.airGridFar',{distance:Math.round(nearest.distance)}):t('media.airGridReference',{aqi:Math.round(nearest.row.aqi),pm:nearest.row.pm25==null?'—':Number(nearest.row.pm25).toFixed(1),distance:Math.round(nearest.distance),coords:nearest.row.lat.toFixed(2)+'°, '+nearest.row.lon.toFixed(2)+'°',time:fmtTime(stamp)});

}
async function loadWeather(lat, lon, name,home=false) {
  if(!SmnmIntegrity.coord({lat,lon}))return;
  selectThermalPoint(lat,lon);
  // Keep the existing nearby snapshot AQI indicator distinct from local model estimates.
  renderLocalAir(lat,lon);
  const ok=await SmnmWeather.load(lat,lon,name,{home});
  if(ok!==null)source('weather','OPEN-METEO',ok,ok?1:0);
}

let currentNews = [];
function openNewsPreview(article) { window.smnmCard?.(article, false); const url = safeUrl(article.url); if (url === '#') return; stopExperienceSpeech();showRegionalArticles(article); $('#news-preview-title').textContent = article.title; $('#news-preview-context').hidden = !article.brState; $('#news-preview-context').textContent = article.brState ? t('news.brContext', { state: article.brState, category: ({hazmat:t('news.br.hazmat'),health:t('news.br.health'),natural:t('news.br.natural'),fire:t('news.br.fire'),accident:t('news.br.accident'),security:t('news.br.security')}[article.brCategory] || '—') }) : ''; $('#news-preview-meta').textContent = `${article.domain || t('news.source')} · ${article.seendate ? fmtTime(article.seendate,true) : t('news.noTime')}${article.brState ? ' · PT-BR' : ''}`; $('#news-preview-link').href = url; renderNewsMedia(article); setCameraLink(cameraArticleLocation(article)); if (!$('#news-dialog').open) $('#news-dialog').showModal(); }
function renderNews(articles, label) { currentNews = articles.filter(article => article.brState || article.language === selectedNewsLanguage()).slice(0, 6); const list = $('#news-list'); const snap=state.sources.get('snapshot');const coverage=snap&&(!snap.ok||sourceFreshness(snap).stale)?t('gates.newsLimited'):!snap?t('sources.loading'):'';const note = `<p class="muted">${esc(t(currentNews.some(article => article.brState) ? 'news.brCoverage' : 'news.coverage'))}</p>`+(coverage?`<p class="muted">${esc(coverage)}</p>`:''); list.innerHTML = note + (currentNews.length ? currentNews.map((article, index) => `<button class="news-item news-preview-button" type="button" data-news-index="${index}"><strong>${esc(article.title)}</strong><small>${esc(article.domain || t('news.source'))} · ${esc(article.seendate ? fmtTime(article.seendate, true) : t('news.noTime'))}</small></button>`).join('') : `<p class="muted">${esc(t('news.none', { term: label }))}</p>`); list.querySelectorAll('[data-news-index]').forEach(button => button.onclick = () => openNewsPreview(currentNews[Number(button.dataset.newsIndex)])); }
function normalizedText(value) { return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
async function loadNews(term, lat = null, lon = null, country = '') {
  const list = $('#news-list'); const clean = String(term || '').replace(/[<>\[\]{}]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100); const cleanCountry = String(country || '').replace(/[<>\[\]{}]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80); if (!clean) return;
  state.newsQuery = { term: clean, lat, lon, country: cleanCountry };
  list.innerHTML = `<p class="muted">${esc(t('news.loading'))}</p>`; setCameraLink(null);
  const brKey = normalizedText(clean.split(',')[0].trim()); const brCode = brazilStateCodes[brKey];
  if (brCode && (!cleanCountry || /^(brazil|brasil)$/i.test(cleanCountry))) { renderNews(recentBrazilNews(brCode), clean); return; }
  const query = [clean, cleanCountry].filter(Boolean).join(' '); const phrase = normalizedText(clean); const tokens = normalizedText(query).split(/\s+/).filter(token => token.length >= 3);
  const articles = recentNews().map(article => { const haystack = normalizedText(`${article.title} ${article.domain || ''}`); const score = (phrase && haystack.includes(phrase) ? 8 : 0) + tokens.reduce((total, token) => total + (haystack.includes(token) ? 1 : 0), 0); return { article, score }; }).filter(row => row.score > 0).sort((a, b) => b.score - a.score || new Date(b.article.seendate) - new Date(a.article.seendate)).slice(0, 6).map(row => row.article);
  renderNews(articles, clean, query); source('news-cache', 'GOOGLE NEWS RSS', state.news.length > 0, state.news.length, t('sources.newsCache'), state.snapshot?.generatedAt || null, 45 * 60000);
}

function setEnvironment(kind, active) {
  const stateKey = `show${kind[0].toUpperCase()}${kind.slice(1)}`;
  state[stateKey] = active;
  if(kind==='temperature'&&!active){oceanRequest++;oceanLoading=false;}
  $(`#${kind}-toggle`).checked = active;
  if (!temperatureVisible()) $('#temperature-status').textContent = t('status.temperatureOff');
  if (!state.showAurora) $('#aurora-status').textContent = t('status.auroraOff');
  if (!state.showAir) $('#air-status').textContent = t('status.airOff');
  if (temperatureVisible()) loadTemperature();
  if (state.showAurora) $('#aurora-status').textContent = t('layer.auroraCells', { count: state.aurora.length });
  if (state.showAir) $('#air-status').textContent = state.airQuality.length ? t('layer.airPoints', { count: state.airQuality.length }) : t('layer.airUnavailable');
  renderLocalAir(); renderGlobeData(); updateTemperaturePresentation();
}

function satelliteDate() { const date = new Date(Date.now() - 86400000); return date.toISOString().slice(0, 10); }
function gibsGlobeUrl(date) { const url = new URL('https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi'); Object.entries({ SERVICE: 'WMS', REQUEST: 'GetMap', VERSION: '1.3.0', LAYERS: 'VIIRS_SNPP_CorrectedReflectance_TrueColor', STYLES: '', FORMAT: 'image/jpeg', TRANSPARENT: 'false', HEIGHT: '1024', WIDTH: '2048', CRS: 'EPSG:4326', BBOX: '-90,-180,90,180', TIME: date }).forEach(([key, value]) => url.searchParams.set(key, value)); return url.href; }
function toggleSatellite(active) {
  state.showSatellite = active; const date = satelliteDate();
  updateGlobeTexture();
  if (map) { if (satelliteLayer) { satelliteLayer.remove(); satelliteLayer = null; } if (active && !state.temperatureOnly) satelliteLayer = L.tileLayer.wms('https://gibs.earthdata.nasa.gov/wms/epsg3857/best/wms.cgi', { layers: 'VIIRS_SNPP_CorrectedReflectance_TrueColor', format: 'image/jpeg', transparent: false, time: date, attribution: 'NASA GIBS', opacity: .82, maxZoom: 9, className: 'satellite-tiles' }).addTo(map); }
  $('#satellite-status').textContent = active && !state.temperatureOnly ? t('layer.satelliteOn', { date }) : t('status.satelliteOff');
}

function storedAlertIds() { try { return new Set(JSON.parse(localStorage.getItem('seen-critical-events') || '[]')); } catch { return new Set(); } }
function saveAlertIds(ids) { try { localStorage.setItem('seen-critical-events', JSON.stringify([...ids].slice(-200))); } catch { /* armazenamento pode estar desativado */ } }
function processCriticalNotifications() {
  const critical = state.events.filter(event => event.severity === 'critical'&&!event.cached&&event.source!=='COBERTURA JORNALÍSTICA MULTIFONTE'&&SmnmIntegrity.recent(event.timestamp,24*3600000));
  const seen = storedAlertIds();
  if (!state.notificationsReady) { critical.forEach(event => seen.add(event.id)); saveAlertIds(seen); return; }
  for (const event of critical) {
    if ((!document.getElementById('daily-local')?.checked || (state.myWorld.regions.length && myWorldMatches(event))) && !seen.has(event.id) && Notification.permission === 'granted') new Notification(displayEventTitle(event), { body: `${event.location} · ${event.metric}`, tag: event.id });
    seen.add(event.id);
  }
  saveAlertIds(seen);
}
async function enableNotifications() {
  const button = $('#notification-button');
  if (!('Notification' in window)) { button.textContent = t('notifications.unsupported'); button.disabled = true; return; }
  const permission = await Notification.requestPermission();
  if (permission === 'granted') { state.notificationsReady = true; try { localStorage.setItem('browser-alerts-enabled', 'true'); } catch { /* armazenamento pode estar desativado */ } saveAlertIds(new Set(state.events.filter(event => event.severity === 'critical').map(event => event.id))); button.textContent = t('notifications.active'); }
  else button.textContent = t('notifications.denied');
}

function renderAll() { document.body.classList.toggle('nuclear-alert', state.events.some(event => event.category === 'nuclear')); document.body.classList.toggle('hazmat-alert', !state.events.some(event => event.category === 'nuclear') && state.events.some(event => event.category === 'hazmat')); renderCategories(); renderFeed(); renderSpotlight(state.events.find(event => event.id === state.selected)); renderGlobeData(); $('#footer-sync').textContent = state.updatedAt ? t('system.sync', { time: fmtTime(state.updatedAt, true) }) : t('footer.sync'); }
function refreshLanguageUI() {
  setTheme(currentTheme(), false);
  $('#regions-button').textContent = state.showRegions ? t('stage.regionsActive') : t('stage.regions');
  $('#regions-button').setAttribute('aria-pressed', String(state.showRegions));
  $('#view-button').textContent = state.view === 'globe' ? t('stage.map2d') : t('stage.globe3d');
  if (!temperatureVisible()) $('#temperature-status').textContent = t('status.temperatureOff');
  else $('#temperature-status').textContent = temperatureStatus();
  if (!state.showAurora) $('#aurora-status').textContent = t('status.auroraOff'); else $('#aurora-status').textContent = t('layer.auroraCells', { count: state.aurora.length });
  if (!state.showAir) $('#air-status').textContent = t('status.airOff'); else $('#air-status').textContent = state.airQuality.length ? t('layer.airPoints', { count: state.airQuality.length }) : t('layer.airUnavailable');
  if (!state.showRegions) $('#region-status').textContent = t('status.regionsOff'); else if (state.selectedRegion) $('#region-status').textContent = t('layer.regionSelected', { name: regionName(state.selectedRegion).toUpperCase() }); else $('#region-status').textContent = t('layer.regionsCount', { count: state.newsRegions.length });
  if (!state.showConflicts) $('#conflict-status').textContent = t('status.conflictsOff'); else $('#conflict-status').textContent = state.conflictRegions.length ? t('layer.conflictsCount', { count: state.conflictRegions.length }) : t('layer.conflictsEmpty');
  toggleSatellite(state.showSatellite); renderSources(); renderLocalAir();renderAll(); clock();
  if (state.space) { const scale = kpScale(state.space.kp); $('#kp-scale').textContent = `${scale[0]} · ${scale[1]}`; $('#space-time').textContent = spaceTimes(); }
  $('#notification-button').textContent = state.notificationsReady ? t('notifications.active') : t('intel.notifications');
  updateMyWorldButton(); if ($('#my-world-dialog')?.open) renderMyWorld(); updateEventFavoriteButton();
}
async function switchView(nextView, silent = false) {
  if (nextView === state.view) return true;
  if (nextView === 'globe' && (!(await loadGlobeLibrary()) || !initGlobe())) { if (!silent) alert(t('alert.webgl')); return false; }
  if (nextView === 'map' && !map) return false;
  state.view = nextView;
  syncMapTools();
  syncGlobeActivity();
  $('#globe').hidden = state.view === 'map'; $('#map').hidden = state.view === 'globe';if(state.view==='globe')$('#map-tile-notice').hidden=true;else if($('#map-tile-status').textContent)$('#map-tile-notice').hidden=false;
  $('#view-button').textContent = state.view === 'globe' ? t('stage.map2d') : t('stage.globe3d');
  renderGlobeData();
  if (state.view === 'map') setTimeout(() => { map.invalidateSize(); updateTemperaturePresentation();scheduleMapOverlays(); }, 50);
  else { resizeGlobe(); updateTemperaturePresentation(); }
  return true;
}
function bind() {
  $('#theme-button').onclick = () => setTheme(currentTheme() === 'dark' ? 'light' : 'dark');
  $('#priority-toggle').onchange = event => { state.priority = event.target.checked; state.selected = null; renderAll(); };
  $('#iss-toggle').onchange = event => { state.showIss = event.target.checked; renderGlobeData(); };
  $('#iss-stage-button').onclick = openIssPanel;
  $('#iss-panel-button').onclick = openIssPanel; $('#iss-close').onclick = () => $('#iss-dialog').close(); $('#iss-trail-toggle').onchange = event => { state.showIssTrail = event.target.checked; renderGlobeData(); };
  $('#iss-video-button').onclick = startIssVideo; $('#iss-dialog').addEventListener('close', stopIssVideo);
  for(const id of ['event-dialog','conflict-dialog','news-dialog']) $( '#'+id ).addEventListener('close',event=>event.currentTarget.querySelectorAll('iframe.report-player').forEach(frame=>frame.remove()));
  $('#temperature-only-button').onclick = () => setTemperatureOnly(!state.temperatureOnly);
  $('#temperature-toggle').onchange = event => setEnvironment('temperature', event.target.checked);
  $('#thermal-mode').onchange=event=>thermalModeChanged(event.target.value);
  window.addEventListener('languagechange',syncThermalControls);
  syncThermalControls();
  $('#aurora-toggle').onchange = event => setEnvironment('aurora', event.target.checked);
  $('#air-toggle').onchange = event => setEnvironment('air', event.target.checked);
  const toggleRegions = async active => { state.showRegions = active; $('#regions-toggle').checked = active; $('#regions-button').textContent = active ? t('stage.regionsActive') : t('stage.regions'); $('#regions-button').setAttribute('aria-pressed', String(active)); if (active){await loadAdmin1();if(state.showRegions&&state.admin1.length)$('#region-status').textContent=t('layer.regionsCount',{count:state.newsRegions.length});} else $('#region-status').textContent = t('status.regionsOff'); renderGlobeData(); };
  $('#regions-toggle').onchange = event => toggleRegions(event.target.checked);
  $('#regions-button').onclick = () => toggleRegions(true);
  const toggleConflicts = async active => { state.showConflicts = active; $('#conflicts-toggle').checked = active; if (active) { $('#conflict-status').textContent = t('layer.conflictsLoading'); await loadAdmin1({ silent: true }); rebuildConflictRegions(); } else { state.selectedConflict = null; $('#conflict-status').textContent = t('status.conflictsOff'); if ($('#conflict-dialog').open) $('#conflict-dialog').close(); } renderGlobeData(); };
  $('#conflicts-toggle').onchange = event => toggleConflicts(event.target.checked);
  $('#daylight-toggle').onchange = event => { state.showDaylight = event.target.checked; renderGlobeData(); };
  $('#satellite-toggle').onchange = event => toggleSatellite(event.target.checked);
  $('#view-button').onclick = () => switchView(state.view === 'globe' ? 'map' : 'globe');
  $('#refresh-button').onclick = async () => { await loadSnapshot(); await Promise.allSettled([loadWorld(), loadIss(), loadSpace()]); if (temperatureVisible()) loadTemperature(); };
  $('#locate-button').onclick = () => openDiscovery('near');
  $('#intel-form').onsubmit = event => {event.preventDefault();const value=$('#region-input').value.trim();if(!value)return;openDiscovery('search');discovery('query').value=value;discoverySearch();};
  $('#notification-button').onclick = enableNotifications;
  $('#my-world-button').onclick = openMyWorld; $('#my-world-close').onclick = () => $('#my-world-dialog').close();
  let myWorldSearchTimer;$('#my-world-search-form').onsubmit = event => {event.preventDefault();clearTimeout(myWorldSearchTimer);searchMyWorldRegions($('#my-world-search').value,true);};
  $('#my-world-search').oninput = event => { clearTimeout(myWorldSearchTimer); myWorldSearchTimer = setTimeout(() => searchMyWorldRegions(event.target.value), 180); };
  $('#my-world-apply').onclick = () => { state.myWorldActive = !state.myWorldActive; state.selected = null; renderAll(); renderMyWorld(); };
  $('#my-world-view').onchange = async event => { const requested = event.target.value === 'globe' ? 'globe' : 'map'; if (await switchView(requested)) { state.myWorld.preferredView = requested; saveMyWorld(); } else event.target.value = state.myWorld.preferredView; };
  $('#event-favorite-button').onclick = () => toggleFavoriteRegion(state.detailRegion);
  $('#about-button').onclick = () => $('#about-dialog').showModal(); $('#about-close').onclick = () => $('#about-dialog').close(); $('#news-close').onclick = () => $('#news-dialog').close(); $('#event-close').onclick = () => $('#event-dialog').close(); $('#conflict-close').onclick = () => $('#conflict-dialog').close(); $('#event-share-button').onclick = shareSelectedEvent;$('#event-copy-link').onclick=copySelectedEventLink;
  $('#language-select').onchange = event => window.i18n.set(event.target.value);
  window.addEventListener('languagechange', () => { state.admin1.forEach(region => { region.location = t('region.click', { country: region.country }); region.metric = t('region.metric'); }); rebuildNewsRegions(); rebuildConflictRegions(); if ($('#conflict-dialog').open) $('#conflict-dialog').close(); state.selectedConflict = null; if(discoveryReference?.manual)renderHomeNews();else if (state.selectedRegion) { const updatedRegion = state.newsRegions.find(region => region.id === state.selectedRegion.id); if (updatedRegion) { state.selectedRegion = updatedRegion; renderNews(updatedRegion.articles || [], regionName(updatedRegion)); } else renderNews([], regionName(state.selectedRegion)); } else if (discoveryReference?.manual)renderHomeNews();else if (state.newsQuery) loadNews(state.newsQuery.term, state.newsQuery.lat, state.newsQuery.lon, state.newsQuery.country); refreshLanguageUI(); loadWorld(); const selected = state.events.find(item => item.id === state.selected); if (selected && $('#event-dialog').open) openEventDetail(selected); });
}
function clock() { const now = new Date(); $('#utc-clock').textContent = now.toLocaleString(window.i18n.locale(), { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'UTC' }).toUpperCase() + ' UTC'; if (state.updatedAt) $('#sync-age').textContent = t('system.sync', { time: timeAgo(state.updatedAt) }); }
async function refreshSnapshot() { await loadSnapshot(); await loadWorld(); if (state.showAir || state.showAurora || temperatureVisible()) renderGlobeData(); }
async function start() { bind(); initExperience(); initDiscovery(); setTheme(currentTheme(), false); updateMyWorldButton(); try { if ('Notification' in window && Notification.permission === 'granted' && localStorage.getItem('browser-alerts-enabled') === 'true') { state.notificationsReady = true; $('#notification-button').textContent = t('notifications.active'); } } catch { /* armazenamento pode estar desativado */ } clock(); setInterval(clock, 1000); initVisuals(); restoreHomePlace(); toggleSatellite(state.showSatellite); const bulletinReady=loadSnapshot(); if (state.showConflicts) void loadAdmin1({silent:true}).then(()=>state.view==='map'?scheduleMapOverlays():renderGlobeData()); if (state.myWorld.preferredView === 'globe') switchView('globe', true); else if(homeSelected()&&map&&!new URL(location.href).searchParams.has('event')){map.setView([discoveryReference.lat,discoveryReference.lon],5,{animate:false});renderCoordinate(discoveryReference.lat,discoveryReference.lon);} const worldReady=loadWorld(bulletinReady);void loadIss();void bulletinReady.then(loadSpace);await worldReady;openSharedEvent(); setInterval(loadWorld, refresh.world); setInterval(refreshSnapshot, refresh.snapshot); setInterval(()=>{if(!document.hidden && (!state.lightMap||state.showIss||$('#iss-dialog').open))loadIss()}, refresh.iss); setInterval(loadSpace, refresh.space); setInterval(() => { if (temperatureVisible()) loadTemperature(); }, refresh.temperature); setInterval(() => { renderSources(); if (state.showDaylight && state.view==="globe" && !document.hidden) renderGlobeData(); }, 60000); }
start();

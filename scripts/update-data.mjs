import '../integrity.js';
import { collectEditorialNews } from './editorial-news.mjs';
import { selectTemperature, usableTemperature, FALLBACK_MAX_AGE_MS } from './temperature-policy.mjs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { loadBrazilNews } from './brazil-news.mjs';
import { municipalHighlights } from './municipal-news.mjs';
import { loadIssPhotos } from './iss-photos.mjs';
import { collectMediaFeeds, matchCoverage, matchEventCoverage } from './media-feeds.mjs';
import { BRAZIL_STATES } from './brazil-news.mjs';

const googleNewsFeed = (query, hl, gl, ceid) => {
  const url = new URL('https://news.google.com/rss/search');
  url.searchParams.set('q', `(${query}) when:1d`); url.searchParams.set('hl', hl); url.searchParams.set('gl', gl); url.searchParams.set('ceid', ceid);
  return url.href;
};

const URLS = {
  usgs: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson',
  eonet: 'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=250',
  iss: 'https://api.wheretheiss.at/v1/satellites/25544',
  kp: 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json',
  mag: 'https://services.swpc.noaa.gov/json/rtsw/rtsw_mag_1m.json',
  plasma: 'https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json',
  aurora: 'https://services.swpc.noaa.gov/json/ovation_aurora_latest.json',
  gdacs: 'https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=TC;FL;VO;DR;WF&alertlevel=Green;Orange;Red',
  tsunamiPaaq: 'https://www.tsunami.gov/events/xml/PAAQAtom.xml',
  tsunamiPheb: 'https://www.tsunami.gov/events/xml/PHEBAtom.xml',
  air: 'https://air-quality-api.open-meteo.com/v1/air-quality',
  temperature: 'https://api.open-meteo.com/v1/gfs',
  newsPt: 'https://news.google.com/rss/search?q=%28terremoto%20OR%20inc%C3%AAndio%20OR%20inunda%C3%A7%C3%A3o%20OR%20ciclone%20OR%20vulc%C3%A3o%20OR%20tsunami%20OR%20evacua%C3%A7%C3%A3o%20OR%20conflito%29%20when%3A1d&hl=pt-BR&gl=BR&ceid=BR%3Apt-419',
  newsEn: 'https://news.google.com/rss/search?q=%28earthquake%20OR%20wildfire%20OR%20flood%20OR%20cyclone%20OR%20volcano%20OR%20tsunami%20OR%20evacuation%20OR%20conflict%29%20when%3A1d&hl=en-US&gl=US&ceid=US%3Aen',
  newsEs: 'https://news.google.com/rss/search?q=%28terremoto%20OR%20incendio%20OR%20inundaci%C3%B3n%20OR%20cicl%C3%B3n%20OR%20volc%C3%A1n%20OR%20tsunami%20OR%20evacuaci%C3%B3n%20OR%20conflicto%29%20when%3A1d&hl=es-419&gl=MX&ceid=MX%3Aes-419',
  conflictPt: googleNewsFeed('guerra OR conflito armado OR ataque aéreo OR bombardeio OR artilharia OR míssil OR cessar-fogo OR evacuação', 'pt-BR', 'BR', 'BR:pt-419'),
  conflictEn: googleNewsFeed('war OR armed conflict OR airstrike OR shelling OR artillery OR missile attack OR ceasefire OR evacuation', 'en-US', 'US', 'US:en'),
  conflictEs: googleNewsFeed('guerra OR conflicto armado OR ataque aéreo OR bombardeo OR artillería OR misil OR alto el fuego OR evacuación', 'es-419', 'MX', 'MX:es-419')
};

async function get(url, text = false) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(15000),
    headers: { Accept: text ? 'application/atom+xml,text/xml' : 'application/json', 'User-Agent': 'SeuMundoMonitor/3.0 GitHub Actions' }
  });
  if (!response.ok) throw new Error(`${url} HTTP ${response.status}`);
  return text ? response.text() : response.json();
}

const number = SmnmIntegrity.num;
const settled = result => result.status === 'fulfilled' ? result.value : null;
const quakeRisk = magnitude => magnitude >= 6.5 ? 'critical' : magnitude >= 5.5 ? 'high' : magnitude >= 4.5 ? 'medium' : 'low';
const alertRisk = level => level === 'Red' ? 'critical' : level === 'Orange' ? 'high' : 'medium';
const naturalCategory = value => {
  const text = String(value || '').toLowerCase();
  if (text.includes('wildfire')) return 'wildfires';
  if (text.includes('storm') || text.includes('cyclone') || text.includes('severe')) return 'storms';
  if (text.includes('volcano')) return 'volcanoes';
  if (text.includes('flood')) return 'floods';
  return 'other';
};
const last = table => {
  if (!Array.isArray(table) || !table.length) return null;
  if (table[0] && typeof table[0] === 'object' && !Array.isArray(table[0])) {
    return table.reduce((latest, row) => !latest || new Date(row.time_tag || 0) > new Date(latest.time_tag || 0) ? row : latest, null);
  }
  return table.length > 1 && Array.isArray(table[0]) ? Object.fromEntries(table[0].map((header, index) => [header, table.at(-1)[index]])) : null;
};
const xmlText = value => String(value || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, ' ').replace(/&(?:amp|#38);/g, '&').replace(/&quot;|&#34;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const xmlTag = (entry, tag) => xmlText(entry.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'))?.[1] || '');
const utcTimestamp = SmnmIntegrity.timestamp;

function parseNews(xml, language, strictDate = false) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].flatMap(([, item]) => {
    const title = xmlTag(item, 'title');
    const url = xmlTag(item, 'link');
    const published = xmlTag(item, 'pubDate');
    const source = xmlTag(item, 'source');
    const rawPublisher = item.match(/<source\b[^>]*\burl=["']([^"']+)["']/i)?.[1] || '';
    const publisherUrl = /^https:\/\//i.test(rawPublisher) ? xmlText(rawPublisher) : null;
    if (!title || !/^https?:\/\//i.test(url) || !SmnmIntegrity.recent(published,48*3600000)) return [];
    return [{ title, url, domain: source || 'Google News', publisherUrl, seendate: utcTimestamp(published), language }];
  });
}

const normalized = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const floodTerms = /\b(floods?|flash flood|flooding|glof|inundac(?:ao|oes|ion|iones)|inunda(?:cao|coes|cion|ciones)|enchente|alagamento|riada)\b/i;
const landslideTerms = /\b(landslides?|mudslides?|debris flow|deslizamentos?|corrida de massa|avalanche)\b/i;
const damFailureTerms = /\b(dam (?:collapse|failure|burst)|tailings dam|barragem de rejeitos|rompimento (?:de|da) barragem|represa rompeu)\b/i;
const severeImpactTerms = /\b(deadly|devastat|fatal|kills?|killed|deaths?|missing|desaparecid|mort[oa]s?|mortes?|catastrof|destrui|arrastad)\b/i;

async function deriveMediaDisasterEvents(articles) {
  let geography;
  try { geography = JSON.parse(await readFile('data/admin1.json', 'utf8')); }
  catch { return []; }
  const countries = geography?.countries || [], regions = geography?.regions || [];
  const countryRows = countries.map((name, index) => {
    const points = regions.filter(region => region[1] === index);
    if (!points.length) return null;
    return {
      name, match: normalized(name),
      lat: points.reduce((sum, point) => sum + point[2], 0) / points.length,
      lon: points.reduce((sum, point) => sum + point[3], 0) / points.length
    };
  }).filter(row => row && row.match.length >= 4);
  const groups = new Map(), cutoff = Date.now() - 48 * 3600000;
  for (const article of articles) {
    const normalizedTitle = normalized(article.title);
    if (new Date(article.seendate).getTime() < cutoff) continue;
    const category = damFailureTerms.test(normalizedTitle) ? 'damFailures' : floodTerms.test(normalizedTitle) ? 'floods' : landslideTerms.test(normalizedTitle) ? 'landslides' : null;
    if (!category) continue;
    const title = normalized(article.title);
    const country = countryRows
      .map(row => ({ ...row, position: title.search(new RegExp(`(^|[^a-z])${row.match.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`)) }))
      .filter(row => row.position >= 0)
      .sort((a, b) => a.position - b.position || b.match.length - a.match.length)[0];
    if (!country) continue;
    const key = country.name;
    const group = groups.get(key) || { country, categories: new Map() };
    const categoryGroup = group.categories.get(category) || { articles: [], domains: new Set() };
    if (!categoryGroup.domains.has(normalized(article.domain))) {
      categoryGroup.domains.add(normalized(article.domain));
      categoryGroup.articles.push(article);
    }
    group.categories.set(category, categoryGroup);
    groups.set(key, group);
  }
  return [...groups.values()].flatMap(group => {
    const [category, categoryGroup] = [...group.categories.entries()].sort((a, b) => b[1].articles.length - a[1].articles.length)[0] || [];
    if (!categoryGroup || categoryGroup.articles.length < 3) return [];
    const latest = categoryGroup.articles.sort((a, b) => new Date(b.seendate) - new Date(a.seendate))[0];
    const severe = categoryGroup.articles.length >= 5 && severeImpactTerms.test(normalized(categoryGroup.articles.map(article => article.title).join(' ')));
    const labels = { floods: 'Inundação', landslides: 'Deslizamento ou fluxo de detritos', damFailures: 'Rompimento de barragem' };
    return [{
      id: `media-${category}-${normalized(group.country.name).replace(/[^a-z0-9]+/g, '-')}`,
      category, severity: severe ? 'high' : 'medium', title: `${labels[category]} com cobertura jornalística relevante`,
      location: `${group.country.name} · localização aproximada`,
      summary: `Ocorrência identificada em ${categoryGroup.articles.length} veículos independentes nas últimas 48 horas. O marcador representa aproximadamente o país até que uma fonte cartográfica oficial publique coordenadas mais precisas.`,
      metric: `${categoryGroup.articles.length} FONTES`, timestamp: latest.seendate, source: 'COBERTURA JORNALÍSTICA MULTIFONTE',
      lat: group.country.lat, lon: group.country.lon, url: latest.url
    }];
  });
}

function parseTsunami(xml, center) {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/gi)].flatMap(([, entry]) => {
    const summary = xmlTag(entry, 'summary');
    const category = summary.match(/Category:\s*(Warning|Watch|Advisory|Threat)/i)?.[1];
    const lat = number(xmlTag(entry, 'geo:lat'));
    const lon = number(xmlTag(entry, 'geo:long'));
    if (!category || lat === null || lon === null) return [];
    const href = entry.match(/<link[^>]+rel=["']alternate["'][^>]+href=["']([^"']+)/i)?.[1] || 'https://www.tsunami.gov/';
    const updated = utcTimestamp(xmlTag(entry, 'updated')); if(!updated||!SmnmIntegrity.coord({lat,lon}))return [];
    return [{
      id: `tsunami-${center}-${updated}`,
      category: 'tsunamis',
      severity: /warning|threat/i.test(category) ? 'critical' : 'high',
      title: `Alerta de tsunami: ${category}`,
      location: center === 'PAAQ' ? 'Pacífico e Alasca' : 'Pacífico, Caribe e Atlântico',
      summary: summary.slice(0, 360) || `Boletim ${category} publicado pelo centro de alerta de tsunamis.`,
      metric: category.toUpperCase(), timestamp: updated, source: `NOAA ${center}`, lat, lon, url: href
    }];
  });
}

async function loadAirQuality() {
  const coordinates = [];
  for (let lat = -75; lat <= 75; lat += 15) for (let lon = -180; lon < 180; lon += 15) coordinates.push({ lat, lon });
  const batches = [];
  for (let index = 0; index < coordinates.length; index += 80) batches.push(coordinates.slice(index, index + 80));
  const results = await Promise.allSettled(batches.map(async batch => {
    const url = new URL(URLS.air);
    url.searchParams.set('latitude', batch.map(point => point.lat).join(','));
    url.searchParams.set('longitude', batch.map(point => point.lon).join(','));
    url.searchParams.set('current', 'us_aqi,pm2_5');
    url.searchParams.set('timezone', 'GMT');
    const raw = await get(url);
    return (Array.isArray(raw) ? raw : [raw]).flatMap(row => {
      const aqi = number(row.current?.us_aqi);
      const pm25 = number(row.current?.pm2_5);
      return aqi === null ? [] : [{ lat: row.latitude, lon: row.longitude, aqi, pm25, time: row.current?.time }];
    });
  }));
  const points = results.flatMap(result => result.status === 'fulfilled' ? result.value : []);
  if (!points.length) throw new Error('Open-Meteo Air Quality sem leituras');
  return points;
}

async function mapLimit(items, limit, worker) {
  const output = new Array(items.length);
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      try { output[index] = { status: 'fulfilled', value: await worker(items[index], index) }; }
      catch (reason) { output[index] = { status: 'rejected', reason }; }
    }
  }));
  return output;
}

async function loadTemperatureGrid() {
  const fallbackPath = 'data/temperature-fallback.json';
  const readGrid = async path => {
    try { return JSON.parse(await readFile(path, 'utf8')); }
    catch { return null; }
  };
  const [primary, fallback] = await Promise.all([readGrid('data/temperature.json'), readGrid(fallbackPath)]);
  const selected = selectTemperature(primary, fallback);
  if (selected) {
    if (selected.quality === 'fallback' && selected.observedAt !== fallback?.observedAt) {
      await writeFile(fallbackPath, `${JSON.stringify(selected)}\n`);
    }
    return { ...selected, cached: true };
  }

  // A grade de 12° mantém a coleta gratuita abaixo do limite por minuto. A
  // visualização interpola essas células; não apresenta os pontos como medições.
  const step = 12, latMin = -84, latMax = 84, lonMin = -180, lonMax = 168;
  const coordinates = [];
  for (let lat = latMin; lat <= latMax; lat += step) for (let lon = lonMin; lon <= lonMax; lon += step) coordinates.push({ lat, lon });
  const batches = [];
  for (let index = 0; index < coordinates.length; index += 80) batches.push({ index, points: coordinates.slice(index, index + 80) });
  const values = new Array(coordinates.length).fill(null);
  const times = [];
  const results = await mapLimit(batches, 1, async batch => {
    const url = new URL(URLS.temperature);
    url.searchParams.set('latitude', batch.points.map(point => point.lat).join(','));
    url.searchParams.set('longitude', batch.points.map(point => point.lon).join(','));
    url.searchParams.set('current', 'temperature_2m');
    url.searchParams.set('models', 'gfs_seamless');
    url.searchParams.set('cell_selection', 'nearest');
    url.searchParams.set('temperature_unit', 'celsius');
    url.searchParams.set('timezone', 'GMT');
    const raw = await get(url);
    const rows = Array.isArray(raw) ? raw : [raw];
    rows.forEach((row, offset) => {
      const temperature = number(row.current?.temperature_2m);
      if (temperature !== null) values[batch.index + offset] = Math.round(temperature * 10) / 10;
      if (utcTimestamp(row.current?.time)) times.push(utcTimestamp(row.current.time));
    });
    return rows.length;
  });
  const valid = values.filter(value => value !== null);
  if (valid.length < coordinates.length * .8) {
    const firstFailure = results.find(result => result.status === 'rejected')?.reason;
    const detail = firstFailure instanceof Error ? firstFailure.message : String(firstFailure || 'sem detalhe');
    throw new Error(`GFS incompleto: ${valid.length}/${coordinates.length} células; primeira falha: ${detail}`);
  }
  const grid = {
    source: 'NOAA GFS via Open-Meteo', model: 'gfs_seamless', variable: 'temperature_2m', unit: '°C',
    generatedAt: new Date().toISOString(), observedAt: times.sort().at(-1), quality: 'fallback',
    step, latMin, latMax, lonMin, lonMax, rows: Math.round((latMax - latMin) / step) + 1,
    columns: Math.round((lonMax - lonMin) / step) + 1, values,
    min: Math.min(...valid), max: Math.max(...valid), batches: { fulfilled: results.filter(result => result.status === 'fulfilled').length, total: batches.length }
  };
  if (!usableTemperature(grid, FALLBACK_MAX_AGE_MS)) throw new Error('Open-Meteo: horário da grade térmica inválido ou desatualizado');
  await writeFile(fallbackPath, `${JSON.stringify(grid)}\n`);
  return grid;
}

const mediaFeedsTask = collectMediaFeeds();
const editorialTask = collectEditorialNews(url=>get(url,true),parseNews);
const issPhotoTask = loadIssPhotos().then(photos=>({photos,status:'fulfilled'})).catch(error=>{console.warn('NASA photo gallery:',error.message);return {photos:[],status:'rejected'};});
const brazilNewsTask = loadBrazilNews(async url => {
  const response = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { Accept: 'application/rss+xml,text/xml', 'User-Agent': 'SeuMundoMonitor/3.0 GitHub Actions' } });
  if (!response.ok) throw new Error('RSS HTTP ' + response.status);
  const xml = await response.text();
  if (!/<rss\b/i.test(xml)) throw new Error('RSS inválido');
  return parseNews(xml, 'pt-BR', true);
});
const results = await Promise.allSettled([
  get(URLS.usgs), get(URLS.eonet), get(URLS.iss), get(URLS.kp), get(URLS.mag), get(URLS.plasma),
  get(URLS.aurora), get(URLS.gdacs), get(URLS.tsunamiPaaq, true), get(URLS.tsunamiPheb, true), loadAirQuality(),
  get(URLS.newsPt, true), get(URLS.newsEn, true), get(URLS.newsEs, true),
  get(URLS.conflictPt, true), get(URLS.conflictEn, true), get(URLS.conflictEs, true), loadTemperatureGrid()
]);
const [quakes, eonet, iss, kp, mag, plasma, aurora, gdacs, tsunamiPaaq, tsunamiPheb, air, newsPt, newsEn, newsEs, conflictPt, conflictEn, conflictEs, temperatureGrid] = results;
const sourceNames = ['USGS', 'NASA EONET', 'ISS', 'NOAA Kp', 'NOAA magnetômetro', 'NOAA plasma', 'NOAA aurora', 'GDACS', 'Tsunami PAAQ', 'Tsunami PHEB', 'Open-Meteo ar', 'Notícias PT', 'Notícias EN', 'Notícias ES', 'Conflitos PT', 'Conflitos EN', 'Conflitos ES', 'Open-Meteo GFS'];
results.forEach((result, index) => {
  if (result.status === 'rejected') console.warn(`[fonte indisponível] ${sourceNames[index]}: ${result.reason?.message || result.reason}`);
});
let events = [];

if (quakes.status === 'fulfilled') events.push(...(Array.isArray(quakes.value?.features)?quakes.value.features:[]).flatMap(feature => {
  const magnitude = number(feature?.properties?.mag),time=utcTimestamp(feature?.properties?.time),coordinates=feature?.geometry?.coordinates;
  if(magnitude===null||!time||!Array.isArray(coordinates)||!feature.id)return [];
  return [{
    id: `usgs-${feature.id}`, category: 'earthquakes', severity: quakeRisk(magnitude), title: `Terremoto ${magnitude.toFixed(1)}`,
    location: feature.properties.place || 'Local não informado', summary: `Evento sísmico publicado pelo USGS. Profundidade aproximada de ${number(feature.geometry.coordinates[2])?.toFixed(1) ?? '—'} km.`,
    metric: `M ${magnitude.toFixed(1)}`, timestamp: time, source: 'USGS',
    lat: feature.geometry.coordinates[1], lon: feature.geometry.coordinates[0], url: feature.properties.url
  }];
}));

if (eonet.status === 'fulfilled') events.push(...(eonet.value.events || []).flatMap(item => {
  const geometry = item.geometry?.at(-1);
  if (!geometry || geometry.type !== 'Point' || !Array.isArray(geometry.coordinates) || !item.id) return [];
  const category = naturalCategory(item.categories?.[0]?.title);
  if (category === 'earthquakes') return [];
  return [{
    id: `eonet-${item.id}`, category, severity: ['volcanoes', 'storms'].includes(category) ? 'high' : ['wildfires', 'floods'].includes(category) ? 'medium' : 'low',
    title: { wildfires: 'Incêndio ativo', storms: 'Tempestade monitorada', volcanoes: 'Atividade vulcânica', floods: 'Inundação ativa', other: 'Evento natural' }[category] || 'Evento natural',
    location: item.title, summary: item.description || 'Evento aberto acompanhado pelo NASA EONET.',
    metric: geometry.magnitudeValue ? `${geometry.magnitudeValue} ${geometry.magnitudeUnit || ''}` : 'ATIVO', timestamp: geometry.date,
    source: 'NASA EONET', lat: geometry.coordinates[1], lon: geometry.coordinates[0], url: item.sources?.[0]?.url || item.link
  }];
}));

if (gdacs.status === 'fulfilled') events.push(...(gdacs.value.features || []).flatMap(feature => {
  const properties = feature.properties || {};
  const coordinates = feature.geometry?.type === 'Point' ? feature.geometry.coordinates : null;
  if (!coordinates || String(properties.iscurrent) !== 'true') return [];
  const type = properties.eventtype;
  const category = { TC: 'storms', FL: 'floods', VO: 'volcanoes', WF: 'wildfires', DR: 'other' }[type] || 'other';
  return [{
    id: `gdacs-${type}-${properties.eventid}-${properties.episodeid}`, category, severity: alertRisk(properties.alertlevel),
    title: { TC: 'Ciclone tropical', FL: 'Inundação GDACS', VO: 'Atividade vulcânica', WF: 'Incêndio GDACS', DR: 'Desastre monitorado' }[type] || 'Desastre monitorado',
    location: [properties.name, properties.country].filter(Boolean).join(' · ') || 'Local não informado',
    summary: properties.severitydata?.severitytext || properties.description || 'Evento atual publicado pelo sistema global GDACS.',
    metric: String(properties.alertlevel || 'ATIVO').toUpperCase(), timestamp: utcTimestamp(properties.datemodified || properties.fromdate),
    source: 'GDACS', lat: coordinates[1], lon: coordinates[0], url: properties.url?.report || 'https://www.gdacs.org/'
  }];
}));

if (tsunamiPaaq.status === 'fulfilled') events.push(...parseTsunami(tsunamiPaaq.value, 'PAAQ'));
if (tsunamiPheb.status === 'fulfilled') events.push(...parseTsunami(tsunamiPheb.value, 'PHEB'));

const kpRow = kp.status === 'fulfilled' ? last(kp.value) : null;
const magRow = mag.status === 'fulfilled' ? last(mag.value) : null;
const plasmaRow = plasma.status === 'fulfilled' ? last(plasma.value) : null;
const auroraPoints = aurora.status === 'fulfilled' ? (aurora.value.coordinates || []).flatMap(point => {
  const rawLon = number(point[0]); const lat = number(point[1]); const intensity = number(point[2]);
  if (rawLon === null || lat === null || intensity === null || intensity < 3) return [];
  const lon = rawLon > 180 ? rawLon - 360 : rawLon;
  return Math.abs(Math.round(lat)) % 2 || Math.abs(Math.round(lon)) % 2 ? [] : [{ lat, lon, intensity }];
}) : [];
const news = [...new Map([
  ...(newsPt.status === 'fulfilled' ? parseNews(newsPt.value, 'pt-BR') : []),
  ...(newsEn.status === 'fulfilled' ? parseNews(newsEn.value, 'en') : []),
  ...(newsEs.status === 'fulfilled' ? parseNews(newsEs.value, 'es') : [])
].map(article => [article.title.toLowerCase(), article])).values()].sort((a, b) => new Date(b.seendate) - new Date(a.seendate)).slice(0, 120);
// Country-level media clusters remain news, not geolocated physical incidents.
// No inferred country-centroid disaster markers are emitted.

const conflictNews = ['pt-BR', 'en', 'es'].flatMap((language, index) => {
  const result = [conflictPt, conflictEn, conflictEs][index];
  return (result.status === 'fulfilled' ? parseNews(result.value, language) : []).map(article => ({ ...article, topic: 'conflict-media' })).sort((a, b) => new Date(b.seendate) - new Date(a.seendate)).slice(0, 20);
});

const brazilNews = await brazilNewsTask;
const municipalities = JSON.parse(await readFile('data/br-municipios.json','utf8'));
const mediaFeeds = await mediaFeedsTask;
function enrichCoverage(article){
  const candidate = {...article,brStateName:BRAZIL_STATES[article.brState]};
  return {...article,relatedVideos:matchCoverage(candidate,mediaFeeds.videos),relatedReports:matchCoverage(candidate,mediaFeeds.news)};
}
const enrichedBrazil = brazilNews.articles.map(enrichCoverage);
const cityHighlights = municipalHighlights(enrichedBrazil, municipalities);
const issPhotoData = await issPhotoTask;
events=[...new Map(events.filter(e=>SmnmIntegrity.event(e)).map(e=>[e.id,{...e,timestamp:utcTimestamp(e.timestamp)}])).values()];
const eventCoverage = Object.fromEntries(events.map(event=>[event.id,{videos:matchEventCoverage(event,mediaFeeds.videos),reports:matchEventCoverage(event,mediaFeeds.news)}]).filter(([,row])=>row.videos.length||row.reports.length));
const issPosition=iss.status==='fulfilled'?{lat:iss.value.latitude,lon:iss.value.longitude,altitude:iss.value.altitude,velocity:iss.value.velocity,timestamp:utcTimestamp(number(iss.value.timestamp)===null?null:number(iss.value.timestamp)*1000)}:null;
const editorial = await editorialTask;
const snapshot = {
  editorialNews: editorial.articles,
  editorialNewsSources: editorial.status,
  issPhotos: issPhotoData.photos,
  issPhotoStatus: issPhotoData.status,
  brazilCityHighlights: cityHighlights,
  mediaFeedStatus: mediaFeeds.status,
  eventCoverage,
  brazilNews: enrichedBrazil,
  brazilNewsSources: brazilNews.status,
  generatedAt: new Date().toISOString(),
  events: events.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)),
  iss: SmnmIntegrity.iss(issPosition)?issPosition:null,
  space: { kp: number(kpRow?.Kp ?? kpRow?.kp), bz: number(magRow?.bz_gsm ?? magRow?.bz), wind: number(plasmaRow?.proton_speed ?? plasmaRow?.speed), time: utcTimestamp(kpRow?.time_tag), kpTime: utcTimestamp(kpRow?.time_tag), bzTime: utcTimestamp(magRow?.time_tag), windTime: utcTimestamp(plasmaRow?.time_tag) },
  aurora: auroraPoints,
  airQuality: settled(air) || [],
  temperatureGrid: settled(temperatureGrid),
  news: news.map(enrichCoverage),
  conflictNews: conflictNews.map(enrichCoverage),
  sources: Object.fromEntries(['usgs', 'eonet', 'iss', 'kp', 'mag', 'plasma', 'ovation', 'gdacs', 'tsunamiPaaq', 'tsunamiPheb', 'airQuality', 'newsPt', 'newsEn', 'newsEs', 'conflictPt', 'conflictEn', 'conflictEs', 'temperatureGrid'].map((name, index) => [name, results[index].status]))
};

await mkdir('data', { recursive: true });
await writeFile('data/snapshot.json', JSON.stringify(snapshot));
console.log(`snapshot: ${snapshot.events.length} events, ${snapshot.aurora.length} aurora cells, ${snapshot.airQuality.length} air-quality points, ${snapshot.temperatureGrid?.values?.filter(value => value !== null).length || 0} temperature cells, ${snapshot.news.length} news items, ${snapshot.conflictNews.length} conflict-media items`);

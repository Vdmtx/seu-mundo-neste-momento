/* NOAA OISST daily ocean analyses. Same immutable grid format as the Android app. */
(function(root){
'use strict';
const GRID=Object.freeze({rows:720,columns:1440,lat0:89.875,lon0:-179.875,latStep:-.25,lonStep:.25,scale:.01,missing:-32768,encoding:'int16-le-gzip'});
const AIR_GRID=Object.freeze({...GRID,rows:721,lat0:90,lon0:-180});
const MAX_BYTES=GRID.rows*GRID.columns*2, STALE_MS=72*3600000, SHA=/^[a-f0-9]{64}$/;
const stops={
 sst:[[-2,[71,69,179]],[0,[69,106,223]],[5,[57,160,230]],[10,[57,198,222]],[15,[64,207,164]],[20,[175,218,81]],[25,[255,205,66]],[30,[255,106,58]],[35,[188,34,73]]],
 anomaly:[[-5,[40,64,170]],[-3,[52,115,220]],[-1,[123,194,232]],[0,[236,237,233]],[1,[250,190,133]],[3,[220,76,62]],[5,[137,21,68]]]
};
function manifest(raw,now=Date.now()){
 if(!raw||raw.schemaVersion!==1||raw.source!=='NOAA/NCEI OISST v2.1'||raw.climatology!=='1971–2000'||typeof raw.preliminary!=='boolean'||raw.icePolicy!=='exclude-positive-NOAA-sea-ice-concentration')throw Error('Invalid OISST metadata');
 if(Object.keys(GRID).some(k=>raw.grid?.[k]!==GRID[k]))throw Error('Invalid OISST grid');
 const day=Date.parse(raw.observedAt), published=Date.parse(raw.sourcePublishedAt), generated=Date.parse(raw.generatedAt);
 if(!Number.isFinite(day)||!/^\d{4}-\d\d-\d\dT00:00:00Z$/.test(raw.observedAt)||!Number.isFinite(published)||!Number.isFinite(generated)||day>published||published>generated||generated>now+300000||day>now)throw Error('Invalid OISST date');
 const date=raw.observedAt.slice(0,10).replace(/-/g,'');
 for(const name of ['sst','anomaly']){
  const item=raw.layers?.[name];
  if(!item||!SHA.test(item.sha256)||item.path!==`ocean-${name}-${date}-${item.sha256.slice(0,12)}.i16.gz`||item.unit!=='°C'||!Number.isFinite(item.min)||!Number.isFinite(item.max)||item.min>item.max||!Number.isInteger(item.validCells)||item.validCells<300000||item.validCells>850000)throw Error('Invalid OISST layer');
 }
 return raw;
}
function stale(meta,now=Date.now()){return now-Date.parse(meta.observedAt)>=STALE_MS}
async function bounded(stream,limit){
 const reader=stream.getReader(),parts=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();throw Error('Grid size exceeds bound')}parts.push(value)}}
 finally{reader.releaseLock()}
 const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length}return bytes;
}
async function decode(compressed,layer,grid=GRID){
 const maxBytes=grid.rows*grid.columns*2;
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',compressed)),x=>x.toString(16).padStart(2,'0')).join('');
 if(digest!==layer.sha256)throw Error('OISST checksum mismatch');
 const bytes=await bounded(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip')),maxBytes);
 if(bytes.byteLength!==maxBytes)throw Error('OISST grid length mismatch');
 const values=new Int16Array(maxBytes/2),view=new DataView(bytes.buffer);let n=0,min=Infinity,max=-Infinity;
 for(let i=0;i<values.length;i++){const q=view.getInt16(2*i,true);values[i]=q;if(q===GRID.missing)continue;n++;if(q<min)min=q;if(q>max)max=q;}
 if(n!==layer.validCells||Math.abs(min*.01-layer.min)>1e-6||Math.abs(max*.01-layer.max)>1e-6)throw Error('OISST grid statistics mismatch');
 return values;
}
function airManifest(raw,now=Date.now()){
 if(!raw||raw.schemaVersion!==1||!['NOAA/NCEP GFS','NOAA/NCEP GFS via NOMADS'].includes(raw.source)||raw.kind!=='model_estimate'||Object.keys(AIR_GRID).some(k=>raw.grid?.[k]!==AIR_GRID[k]))throw Error('Invalid native GFS metadata');
 const valid=Date.parse(raw.observedAt),run=Date.parse(raw.modelRun),generated=Date.parse(raw.generatedAt);
 if(![valid,run,generated].every(Number.isFinite)||!Number.isInteger(raw.forecastHour)||raw.forecastHour<0||valid!==run+raw.forecastHour*3600000||valid>now||generated>now+300000||generated<valid)throw Error('Invalid GFS chronology');
 const stamp=raw.observedAt.slice(0,13).replace(/[-T]/g,''),item=raw.layers?.air;
 if(!item||!SHA.test(item.sha256)||item.path!==`air-temperature-${stamp}-${item.sha256.slice(0,12)}.i16.gz`||item.unit!=='°C'||!Number.isInteger(item.validCells)||item.validCells<1000000||item.validCells>AIR_GRID.rows*AIR_GRID.columns||!Number.isFinite(item.min)||!Number.isFinite(item.max)||item.min < -100||item.max>70||item.min>item.max)throw Error('Invalid GFS layer');
 return raw;
}
function airValue(grid,lat,lon){if(!grid||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90)return null;
 const row=Math.min(AIR_GRID.rows-1,Math.max(0,Math.round((90-lat)/.25))),col=Math.round((((lon+180)%360+360)%360)/.25)%AIR_GRID.columns;
 const q=grid[row*AIR_GRID.columns+col];return q===AIR_GRID.missing||!Number.isFinite(q)?null:q*.01;
}
function index(lat,lon){if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat < -90||lat>90)return -1;
 const row=Math.min(GRID.rows-1,Math.max(0,Math.floor((90-lat)/.25)));
 const norm=((lon+180)%360+360)%360;
 return row*GRID.columns+Math.min(GRID.columns-1,Math.floor(norm/.25));
}
function value(grid,lat,lon){const i=index(lat,lon);if(!grid||i<0||i>=grid.length)return null;const q=grid[i];return q===GRID.missing||!Number.isFinite(q)?null:q*GRID.scale}
function color(layer,val,alpha=158){if(!Number.isFinite(val))return [0,0,0,0];const colors=stops[layer];const clipped=Math.max(colors[0][0],Math.min(colors.at(-1)[0],val));let a=colors[0],b=colors[1];for(let i=1;i<colors.length;i++){a=colors[i-1];b=colors[i];if(clipped<=b[0])break;}
 const p=(clipped-a[0])/(b[0]-a[0]);return [...a[1].map((x,i)=>Math.round(x+(b[1][i]-x)*p)),alpha];
}
const colors={};for(const name of ['sst','anomaly'])colors[name]=Array.from({length:1201},(_,i)=>Uint8ClampedArray.from(color(name,(i-600)/10)));
function rgba(layer,val){if(!Number.isFinite(val))return [0,0,0,0];return colors[layer][Math.max(0,Math.min(1200,Math.round(val*10)+600))]}
function gradient(layer){const list=stops[layer],min=list[0][0],max=list.at(-1)[0];return 'linear-gradient(90deg,'+list.map(([v,[r,g,b]])=>`rgb(${r},${g},${b}) ${(v-min)/(max-min)*100}%`).join(',')+')'}
const messages={
 'pt-BR':{label:'Mapa térmico',air:'Ar a 2 m',sst:'Superfície do oceano',anomaly:'Anomalia oceânica',loading:'Consultando NOAA…',unavailable:'Dados oceânicos indisponíveis.',noPoint:'Sem leitura oceânica nesta célula; pode ser terra, gelo ou lacuna.',daily:'análise diária interpolada de observações',prelim:'preliminar',final:'final',stale:'desatualizada',point:'Ponto consultado',approx:'estimativa de modelo',airUnavailable:'Temperatura do ar indisponível.',climate:'Média histórica da célula (1971–2000)',difference:'Diferença em relação à média',detail:'Comparação térmica local',source:'Fonte NOAA OISST',enso:'Boletim oficial El Niño / La Niña',sourceError:'última leitura em cache; consulta falhou',ice:'Terra, gelo marinho e lacunas sem cor. Valor médio da célula de 0,25°, não medição pontual.',airGrid:'Grade de leitura',airDate:'Validade UTC'},
 en:{label:'Thermal map',air:'Air at 2 m',sst:'Ocean surface',anomaly:'Ocean anomaly',loading:'Checking NOAA…',unavailable:'Ocean data unavailable.',noPoint:'No ocean reading in this cell: land, ice or missing data.',daily:'daily interpolated observation-based analysis',prelim:'preliminary',final:'final',stale:'outdated',point:'Selected point',approx:'model estimate',airUnavailable:'Air temperature unavailable.',climate:'Historical cell mean (1971–2000)',difference:'Departure from mean',detail:'Local thermal comparison',source:'NOAA OISST source',enso:'Official El Niño / La Niña bulletin',sourceError:'last cached reading; request failed',ice:'Land, sea ice and missing values have no colour. 0.25° grid-cell value, not a point measurement.',airGrid:'Reading grid',airDate:'Valid UTC'},
 es:{label:'Mapa térmico',air:'Aire a 2 m',sst:'Superficie del océano',anomaly:'Anomalía oceánica',loading:'Consultando NOAA…',unavailable:'Datos oceánicos no disponibles.',noPoint:'Sin lectura oceánica en esta celda: tierra, hielo o dato ausente.',daily:'análisis diario interpolado de observaciones',prelim:'preliminar',final:'final',stale:'desactualizado',point:'Punto consultado',approx:'estimación de modelo',airUnavailable:'Temperatura del aire no disponible.',climate:'Media histórica de la celda (1971–2000)',difference:'Diferencia frente a la media',detail:'Comparación térmica local',source:'Fuente NOAA OISST',enso:'Boletín oficial El Niño / La Niña',sourceError:'última lectura en caché; consulta fallida',ice:'Tierra, hielo marino y datos ausentes sin color. Valor de celda de 0,25°, no medición puntual.',airGrid:'Cuadrícula de lectura',airDate:'Validez UTC'}
};
function text(key,lang=root.i18n?.language||'pt-BR'){return (messages[lang]||messages['pt-BR'])[key]||key}
function description(meta){return [meta.source,meta.observedAt.slice(0,10)+' UTC',text('daily'),meta.preliminary?text('prelim'):text('final'),stale(meta)?text('stale'):null,'0,25°'].filter(Boolean).join(' · ')}
function format(val,sign=false){if(!Number.isFinite(val))return '—';return new Intl.NumberFormat(root.i18n?.locale?.()||'pt-BR',{maximumFractionDigits:1,minimumFractionDigits:1,signDisplay:sign?'always':'auto'}).format(val)+' °C'}
root.SmnmOcean={GRID,AIR_GRID,MAX_BYTES,STALE_MS,manifest,airManifest,airValue,stale,bounded,decode,index,value,color,rgba,gradient,text,description,format};
if(typeof module!=='undefined'&&module.exports)module.exports=root.SmnmOcean;
})(globalThis);

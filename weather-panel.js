/* Noncommercial experimental weather panel. No key. Forecast and conditions are model estimates, not observed alerts. */
(() => {
const terms={
 pt:{heading:'Clima da localidade',point:'Ponto no mapa',search:'Cidade, estado ou país',find:'Buscar local',open:'CLIMA E RISCOS',loading:'Consultando previsão meteorológica…',failed:'Clima indisponível. Tente outra vez.',pick:'Escolha um ponto no mapa ou pesquise uma localidade.',now:'Condição estimada',feels:'Sensação térmica',rain:'Previsão de chuva hoje',rainYes:'Há possibilidade de chuva',rainNo:'Sem chuva prevista',rainSnow:'Sem chuva prevista; há previsão de neve',rainMissing:'Chuva: sem previsão disponível',local:'Hora local',estimate:'Estimativas de modelo · Open-Meteo · piloto não comercial',hourly:'Próximas horas',days:'Previsão de 7 dias',max:'Máx.',min:'Mín.',prob:'Prob. máx. horária',hourProb:'Prob. precipitação',total:'Chuva prevista',uv:'Índice UV',uvMax:'UV máximo hoje',humidity:'Umidade',wind:'Vento',gust:'Rajadas',dir:'Direção (de)',dew:'Ponto de orvalho',pressure:'Pressão ao nível do mar',trend:'Tendência prevista (3 h)',visibility:'Visibilidade',snow:'Neve prevista hoje',fog:'Neblina',fogYes:'Neblina prevista hoje',fogNo:'Sem neblina prevista',sunrise:'Nascer do sol',sunset:'Pôr do sol',air:'Qualidade do ar',aqi:'AQI (escala dos EUA)',pm:'PM',moon:'Dados lunares: fonte não integrada nesta prévia.',low:'Baixo',mod:'Moderado',high:'Alto',very:'Muito alto',extreme:'Extremo',good:'Boa',unhealthySensitive:'Ruim para grupos sensíveis',unhealthy:'Ruim',veryUnhealthy:'Muito ruim',hazardous:'Perigosa',clear:'Céu limpo',cloud:'Nublado',mist:'Neblina',drizzle:'Garoa',rainy:'Chuva',snowy:'Neve',storm:'Trovoada',unknown:'Indisponível',none:'Nenhum local encontrado.',forecast:'Previsão',precip:'Probabilidade de precipitação',up:'Subindo',down:'Caindo',steady:'Estável',note:'Não substitui os avisos oficiais; consulte as fontes locais.',airSource:'Estimativa de qualidade do ar · CAMS via Open-Meteo',download:'Baixar previsões CSV',solar:'Sol',aqMissing:'Qualidade do ar indisponível',locError:'Busca indisponível. Selecione no mapa.',next12:'Próximas 12 horas',csvDaily:'Baixar 7 dias CSV'},
 en:{heading:'Local weather',point:'Map point',search:'City, state or country',find:'Search place',open:'WEATHER & RISKS',loading:'Loading weather forecast…',failed:'Weather unavailable. Try again.',pick:'Select a point on the map or search for a place.',now:'Estimated conditions',feels:'Feels like',rain:'Rain outlook today',rainYes:'Chance of rain',rainNo:'No rain forecast',rainSnow:'No rain forecast; snow forecast',rainMissing:'Rain forecast unavailable',local:'Local time',estimate:'Model estimates · Open-Meteo · noncommercial pilot',hourly:'Next hours',days:'7-day forecast',max:'High',min:'Low',prob:'Max hourly probability',hourProb:'Precipitation probability',total:'Forecast rainfall',uv:'UV index',uvMax:'Max UV today',humidity:'Humidity',wind:'Wind',gust:'Gusts',dir:'Direction (from)',dew:'Dew point',pressure:'Sea-level pressure',trend:'Forecast trend (3 h)',visibility:'Visibility',snow:'Forecast snow today',fog:'Fog',fogYes:'Fog forecast today',fogNo:'No fog forecast',sunrise:'Sunrise',sunset:'Sunset',air:'Air quality',aqi:'US AQI scale',pm:'PM',moon:'Lunar data: source not integrated in this preview.',low:'Low',mod:'Moderate',high:'High',very:'Very high',extreme:'Extreme',good:'Good',unhealthySensitive:'Unhealthy for sensitive groups',unhealthy:'Unhealthy',veryUnhealthy:'Very unhealthy',hazardous:'Hazardous',clear:'Clear',cloud:'Cloudy',mist:'Fog',drizzle:'Drizzle',rainy:'Rain',snowy:'Snow',storm:'Thunderstorm',unknown:'Unavailable',none:'No matching places.',forecast:'Forecast',precip:'Precipitation probability',up:'Rising',down:'Falling',steady:'Stable',note:'Not a substitute for official warnings; check local sources.',airSource:'Air quality estimate · CAMS via Open-Meteo',download:'Download hourly CSV',solar:'Sun',aqMissing:'Air quality unavailable',locError:'Search unavailable. Select on map.',next12:'Next 12 hours',csvDaily:'Download 7-day CSV'},
 es:{"heading":"Clima de la localidad","point":"Punto en el mapa","search":"Ciudad, región o país","find":"Buscar lugar","open":"CLIMA Y RIESGOS","loading":"Consultando el pronóstico…","failed":"Clima no disponible. Inténtalo de nuevo.","pick":"Elige un punto en el mapa o busca una localidad.","now":"Condición estimada","feels":"Sensación térmica","rain":"Previsión de lluvia hoy","rainYes":"Posibilidad de lluvia","rainNo":"Sin lluvia prevista","rainSnow":"Sin lluvia prevista; se prevé nieve","rainMissing":"Pronóstico de lluvia no disponible","local":"Hora local","estimate":"Estimaciones de modelo · Open-Meteo · piloto no comercial","hourly":"Próximas horas","days":"Previsión de 7 días","max":"Máx.","min":"Mín.","prob":"Prob. máx. horaria","hourProb":"Prob. de precipitación","total":"Lluvia prevista","uv":"Índice UV","uvMax":"UV máximo hoy","humidity":"Humedad","wind":"Viento","gust":"Ráfagas","dir":"Dirección (desde)","dew":"Punto de rocío","pressure":"Presión al nivel del mar","trend":"Tendencia prevista (3 h)","visibility":"Visibilidad","snow":"Nieve prevista hoy","fog":"Niebla","fogYes":"Niebla prevista hoy","fogNo":"Sin niebla prevista","sunrise":"Salida del sol","sunset":"Puesta del sol","air":"Calidad del aire","aqi":"ICA (escala de EE. UU.)","pm":"PM","moon":"Datos lunares: fuente no integrada en esta versión.","low":"Bajo","mod":"Moderado","high":"Alto","very":"Muy alto","extreme":"Extremo","good":"Buena","unhealthySensitive":"Mala para grupos sensibles","unhealthy":"Mala","veryUnhealthy":"Muy mala","hazardous":"Peligrosa","clear":"Despejado","cloud":"Nublado","mist":"Niebla","drizzle":"Llovizna","rainy":"Lluvia","snowy":"Nieve","storm":"Tormenta eléctrica","unknown":"No disponible","none":"No se encontraron lugares.","forecast":"Pronóstico","precip":"Probabilidad de precipitación","up":"Subiendo","down":"Bajando","steady":"Estable","note":"No sustituye a los avisos oficiales; consulta fuentes locales.","airSource":"Estimación de calidad del aire · CAMS vía Open-Meteo","download":"Descargar horas CSV","solar":"Sol","aqMissing":"Calidad del aire no disponible","locError":"Búsqueda no disponible. Selecciona en el mapa.","next12":"Próximas 12 horas","csvDaily":"Descargar 7 días CSV"}
};
const isNum=v=>typeof v==='number'&&Number.isFinite(v);
const validCoord=(lat,lon)=>isNum(lat)&&isNum(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180;
const safe=(v)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lang=()=>document.documentElement.lang.toLowerCase().startsWith('pt')?'pt':document.documentElement.lang.toLowerCase().startsWith('es')?'es':'en';
const L=k=>terms[lang()][k]||k;
const fmt=(v,u='',digits=1)=>isNum(v)?new Intl.NumberFormat(lang()==='pt'?'pt-BR':lang(),{maximumFractionDigits:digits}).format(v)+u:'—';
const byHour=(data)=>{const t=data?.hourly?.time||[],now=data?.current?.time;if(typeof now!=='string')return -1;return t.findIndex(x=>typeof x==='string'&&x>=now.slice(0,13)+':00');};
const localDay=data=>String(data?.current?.time||'').slice(0,10);
const todayIndex=data=>(data?.daily?.time||[]).indexOf(localDay(data));
const field=(data,section,key,i)=>data?.[section]?.[key]?.[i];
const currentKeys='temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl,dew_point_2m,visibility,uv_index,is_day';
const hourlyKeys='temperature_2m,apparent_temperature,precipitation_probability,rain,uv_index,visibility,weather_code,snowfall,pressure_msl,wind_speed_10m,wind_gusts_10m,relative_humidity_2m,dew_point_2m,wind_direction_10m';
const dailyKeys='uv_index_max,temperature_2m_max,temperature_2m_min,apparent_temperature_max,precipitation_probability_max,precipitation_sum,rain_sum,snowfall_sum,weather_code,sunrise,sunset';
const params=(base,obj)=>{const u=new URL(base);for(const [k,v]of Object.entries(obj))u.searchParams.set(k,v);return u;};
function rainOutlook(data,i){
 const d=data.daily||{}, amount=d.rain_sum?.[i],p=d.precipitation_probability_max?.[i];
 // Probability includes snow, so classify rain using rain amount + WMO rain codes, never imply 'zero probability'.
 const code=d.weather_code?.[i],rainCode=isNum(code)&&((code>=51&&code<=67)||(code>=80&&code<=82)||code>=95);
 if(rainCode||isNum(amount)&&amount>0)return 'rainYes';
 if(isNum(amount)&&amount===0&&isNum(code)){if(isNum(d.snowfall_sum?.[i])&&d.snowfall_sum[i]>0||code>=71&&code<=77||code>=85&&code<=86)return 'rainSnow';return 'rainNo';}
 return 'rainMissing';
}
function weatherKind(c){if(c===0)return 'clear';if(c>=1&&c<=3)return 'cloud';if(c===45||c===48)return 'mist';if(c>=51&&c<=57)return 'drizzle';if(c>=61&&c<=67||c>=80&&c<=82)return 'rainy';if(c>=71&&c<=77||c>=85&&c<=86)return 'snowy';if(c>=95)return 'storm';return 'unknown';}
const uvRisk=v=>!isNum(v)||v<0?'unknown':v<3?'low':v<6?'mod':v<8?'high':v<11?'very':'extreme';
const aqiRisk=v=>!isNum(v)||v<0?'unknown':v<=50?'good':v<=100?'mod':v<=150?'unhealthySensitive':v<=200?'unhealthy':v<=300?'veryUnhealthy':'hazardous';
const icon=k=>({clear:'☀',cloud:'☁',mist:'≋',drizzle:'☂',rainy:'☂',snowy:'❄',storm:'ϟ'}[k]||'—');
const tile=(label,v,sub='')=>'<div class="wx-tile"><small>'+safe(label)+'</small><strong>'+safe(v)+'</strong>'+(sub?'<span>'+safe(sub)+'</span>':'')+'</div>';
const timestr=v=>typeof v==='string'&&v.includes('T')?v.slice(8,10)+'/'+v.slice(5,7)+' '+v.slice(11,16):'—';
const dateLabel=v=>{if(!/^\d{4}-\d\d-\d\d$/.test(v||''))return'—';return new Intl.DateTimeFormat(lang()==='pt'?'pt-BR':lang(),{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(v+'T12:00Z'));};
function chart(series,label){
 const all=series.flatMap(r=>r.values.filter(isNum));if(!all.length)return '';
 let min=Math.min(...all),max=Math.max(...all);if(min===max){min-=1;max+=1;}const N=Math.max(2,...series.map(r=>r.values.length));
 const x=i=>12+i*236/(N-1),y=v=>64-(v-min)*50/(max-min);
 const paths=series.map(r=>{let d='',prev=false;for(let j=0;j<r.values.length;j++){const v=r.values[j];if(isNum(v)){d+=(prev?'L':'M')+x(j).toFixed(1)+','+y(v).toFixed(1)+' ';prev=true;}else prev=false;}return '<path fill="none" stroke="'+r.color+'" stroke-width="2.2" d="'+d+'"/>';}).join('');
 return '<div class="wx-chart"><small>'+safe(label)+' · '+fmt(min)+' — '+fmt(max)+'</small><svg viewBox="0 0 260 72" role="img" aria-label="'+safe(label)+'"><path d="M12 14H248M12 39H248M12 64H248" stroke="currentColor" opacity=".17"/>'+paths+'</svg><div>'+series.map(r=>'<span style="color:'+r.color+'">● '+safe(r.name)+'</span>').join(' ')+'</div></div>';
}
let selected=null, homeRecord=null, sequence=0, homeSequence=0, searchSeq=0;
const cache=new Map(), aqCache=new Map();
const card=()=>document.getElementById('weather-card');
function expert(){return document.body.dataset.experience==='advanced';}
function compactHome(){
 const name=document.getElementById('home-compact-name'),summary=document.getElementById('home-compact-weather');
 if(!name||!summary)return;
 const p=typeof discoveryReference!=='undefined'?discoveryReference:null;
 name.removeAttribute('data-i18n');
 name.textContent=p?(p.manual?discoveryPlaceName(p):t('discover.near')):t('gates.noHome');
 if(!p){summary.textContent='';return}
 const wx=homeRecord&&homeRecord.lat===p.lat&&homeRecord.lon===p.lon?homeRecord:null;
 if(!wx?.weather){summary.textContent=L(wx?.error?'failed':'loading');return}
 const data=wx.weather,w=data.current||{};
 summary.textContent=fmt(w.temperature_2m,' °C')+' · '+L('feels')+' '+fmt(w.apparent_temperature,' °C')+' · '+L(rainOutlook(data,todayIndex(data)))+' · '+String(w.time||'—').replace('T',' ')+' '+zone(data)+' · Open-Meteo';
}
const zone=data=>{
 const offset=data?.utc_offset_seconds;
 if(!isNum(offset))return String(data?.timezone_abbreviation||data?.timezone||'');
 const sign=offset<0?'−':'+',abs=Math.abs(offset);
 return 'UTC'+sign+String(Math.floor(abs/3600)).padStart(2,'0')+':'+String(Math.floor((abs%3600)/60)).padStart(2,'0');
};
function render(){
 compactHome();
 const ctx=document.getElementById('wx-context');
 if(ctx){ctx.hidden=!(typeof homeSelected==='function'&&homeSelected()&&selected&&!selected.isHome);document.getElementById('wx-context-message').textContent=t('gates.temporaryContext');}
 const c=card();if(!c)return;
 const s=selected;if(!s){c.innerHTML='<p>'+safe(L('pick'))+'</p>';return;}
 const name=s.name||L('point')+' '+s.lat.toFixed(3)+'°, '+s.lon.toFixed(3)+'°';
 let head='<h3>'+safe(name)+'</h3>';
 if(!s.weather){c.innerHTML=head+'<p>'+safe(L(s.error?'failed':'loading'))+'</p>';return;}
 const data=s.weather,w=data.current||{},di=todayIndex(data),i=byHour(data),daily=data.daily||{},hour=data.hourly||{};
 head+='<p class="wx-meta">'+safe(L('now'))+' · '+safe(L('local'))+' '+safe(w.time?.replace('T',' ')||'—')+' '+safe(zone(data))+'</p>';
 let basic='<div class="wx-main"><strong>'+fmt(w.temperature_2m,' °C')+'</strong><p>'+safe(L('feels'))+' <b>'+fmt(w.apparent_temperature,' °C')+'</b></p><p>'+safe(L('rain'))+': <b>'+safe(L(rainOutlook(data,di)))+'</b></p></div>';
 const note='<p class="wx-meta">'+safe(L('estimate'))+' · <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a></p>';
 if(!expert()){c.innerHTML=head+basic+note+'<p class="wx-meta" id="wx-citizen-air-note">'+safe(t('gates.airInAdvanced'))+'</p>';return;}
 const dk=weatherKind(w.weather_code), uv=w.uv_index, pv=hour.pressure_msl?.[i],pf=hour.pressure_msl?.[i+3];
 const delta=isNum(pv)&&isNum(pf)?pf-pv:null;
 const trend=isNum(delta)?L(Math.abs(delta)<.5?'steady':delta>0?'up':'down')+' · '+fmt(delta,' hPa'):'—';
 const fogCodes=(hour.weather_code||[]).filter((v,j)=>hour.time?.[j]?.startsWith(localDay(data))&&j>=i);
 const fog=fogCodes.some(v=>v===45||v===48)?L('fogYes'):fogCodes.length&&fogCodes.every(isNum)?L('fogNo'):'—';
 const a=s.air?.current||{};
 const info=[tile(L('uv'),fmt(uv,'',1),L(uvRisk(uv))),tile(L('uvMax'),fmt(daily.uv_index_max?.[di]),L(uvRisk(daily.uv_index_max?.[di]))),tile(L('humidity'),fmt(w.relative_humidity_2m,'%',0)),tile(L('wind'),fmt(w.wind_speed_10m,' km/h'),L('dir')+' '+fmt(w.wind_direction_10m,'°',0)),tile(L('gust'),fmt(w.wind_gusts_10m,' km/h')),tile(L('dew'),fmt(w.dew_point_2m,' °C')),tile(L('pressure'),fmt(w.pressure_msl,' hPa')),tile(L('trend'),trend),tile(L('visibility'),fmt(isNum(w.visibility)?w.visibility/1000:null,' km',2)),tile(L('fog'),fog),tile(L('snow'),fmt(daily.snowfall_sum?.[di],' cm')),tile(L('total'),fmt(daily.rain_sum?.[di],' mm')),tile(L('sunrise'),timestr(daily.sunrise?.[di])),tile(L('sunset'),timestr(daily.sunset?.[di]))].join('');
 const dailyRows=(daily.time||[]).slice(Math.max(0,di),Math.max(0,di)+7).map((day,j)=>{let n=Math.max(0,di)+j,k=weatherKind(daily.weather_code?.[n]);return '<div class="wx-day"><b>'+safe(dateLabel(day))+'</b><span title="'+safe(L(k))+'">'+icon(k)+' '+safe(L(k))+'</span><span>'+fmt(daily.precipitation_probability_max?.[n],'%',0)+'</span><strong>'+fmt(daily.temperature_2m_min?.[n],'°',0)+' / '+fmt(daily.temperature_2m_max?.[n],'°',0)+'</strong></div>';}).join('');
 const hrs=(hour.time||[]).slice(Math.max(i,0),Math.max(i,0)+12).map((time,j)=>{let n=Math.max(i,0)+j,k=weatherKind(hour.weather_code?.[n]);return '<div class="wx-hour"><small>'+timestr(time)+'</small><span title="'+safe(L(k))+'">'+icon(k)+'</span><b>'+fmt(hour.temperature_2m?.[n],'°',0)+'</b><small>'+fmt(hour.precipitation_probability?.[n],'%',0)+'</small></div>';}).join('');
 let air=tile(L('aqi'),fmt(a.us_aqi,'',0),L(aqiRisk(a.us_aqi)))+tile('PM2.5',fmt(a.pm2_5,' µg/m³'))+tile('PM10',fmt(a.pm10,' µg/m³'))+tile('NO₂',fmt(a.nitrogen_dioxide,' µg/m³'))+tile('O₃',fmt(a.ozone,' µg/m³'));
 const hoursRange=k=>(hour[k]||[]).slice(Math.max(i,0),Math.max(i,0)+24);
 const graphs=chart([{name:L('now'),color:'#60e6da',values:hoursRange('temperature_2m')},{name:L('feels'),color:'#ff9e44',values:hoursRange('apparent_temperature')}],lang()==='pt'?'Temperatura e sensação · 24 h (°C)':lang()==='es'?'Temperatura y sensación · 24 h (°C)':'Temperature & feels-like · 24 h (°C)')+chart([{name:L('uv'),color:'#d49aff',values:hoursRange('uv_index')}],L('uv')+' · 24 h');
 let extra='<p class="wx-condition">'+icon(dk)+' '+safe(L(dk))+' · '+safe(L('max'))+' '+fmt(daily.temperature_2m_max?.[di],' °C')+' / '+safe(L('min'))+' '+fmt(daily.temperature_2m_min?.[di],' °C')+'</p><h4>'+safe(L('next12'))+'</h4><div class="wx-hours">'+hrs+'</div>'+graphs+'<p class="wx-meta">'+safe(L('precip'))+' (%)</p><h4>'+safe(L('days'))+'</h4><p class="wx-meta">'+safe(L('prob'))+' (%) · '+safe(L('min'))+'/'+safe(L('max'))+'</p><div>'+dailyRows+'</div><div class="wx-grid">'+info+'</div><h4>'+safe(L('air'))+'</h4>'+(s.air?'<p class="wx-meta">'+safe(L('airSource'))+' · '+safe(t('gates.localAirModel',{point:name,coords:s.lat.toFixed(3)+'°, '+s.lon.toFixed(3)+'°'}))+' · '+safe(a.time?.replace('T',' ')||'—')+' '+safe(zone(s.air))+'</p><div class="wx-grid">'+air+'</div>':'<p class="wx-meta">'+safe(L(s.airError?'aqMissing':'loading'))+'</p>')+'<p class="wx-meta">'+safe(L('moon'))+'</p><div class="wx-actions"><button id="wx-export-hour" type="button">'+safe(L('download'))+'</button><button id="wx-export-day" type="button">'+safe(L('csvDaily'))+'</button></div><p class="wx-meta">'+safe(L('note'))+'</p>';
 c.innerHTML=head+basic+extra+note;
 for(const [id,key]of [['wx-export-hour','hourly'],['wx-export-day','daily']])document.getElementById(id)?.addEventListener('click',()=>exportCSV(data,key));
}
function exportCSV(data,key){
 if(!expert())return;const obj=data[key]||{},keys=Object.keys(obj).filter(k=>Array.isArray(obj[k]));if(!keys.length)return;
 const escCSV=v=>'"'+String(v??'').replace(/"/g,'""')+'"',units=data[key+'_units']||{};
 const lines=[['latitude','longitude','timezone',...keys.map(k=>k+' '+(units[k]||''))].map(escCSV).join(',')];
 for(let j=0;j<(obj.time||[]).length;j++)lines.push([selected.lat,selected.lon,data.timezone,...keys.map(k=>obj[k][j])].map(escCSV).join(','));
 const url=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='SMNM-'+key+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function load(lat,lon,name,{home=false}={}){
 if(!validCoord(lat,lon))return false;
 const n=home?++homeSequence:++sequence,key=lat.toFixed(3)+','+lon.toFixed(3);
 const record={lat,lon,name,key,isHome:home};
 const current=()=>home?n===homeSequence:n===sequence&&selected===record;
 if(home){sequence++;homeRecord=record;}
 selected=record;card().hidden=false;render();
 try{
  const hit=cache.get(key);
  const data=hit&&Date.now()-hit.at<600000?hit.data:await retryJson(params('https://api.open-meteo.com/v1/forecast',{latitude:lat,longitude:lon,current:currentKeys,hourly:hourlyKeys,daily:dailyKeys,forecast_days:7,timezone:'auto'}),current);
  if(!current())return null;
  if(!data?.current||!isNum(data.current.temperature_2m))throw Error('Missing temperature');
  if(data!==hit?.data)cache.set(key,{data,at:Date.now()});if(cache.size>25)cache.delete(cache.keys().next().value);
  record.weather=data;render();
  if(expert()&&selected===record)void airLoad(record);
  return true;
 }catch(e){if(!current())return null;record.error=true;render();return false;}
}
async function airLoad(s){
 if(!expert()||!s?.weather||s.air||s.airPending)return;
 s.airPending=true;
 const current=()=>selected===s&&expert();
 try{const hit=aqCache.get(s.key),data=hit&&Date.now()-hit.at<600000?hit.data:await retryJson(params('https://air-quality-api.open-meteo.com/v1/air-quality',{latitude:s.lat,longitude:s.lon,current:'us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone',timezone:'auto'}),current);if(!data?.current||!isNum(data.current.us_aqi))throw Error('Air unavailable');aqCache.set(s.key,{data,at:Date.now()});if(aqCache.size>25)aqCache.delete(aqCache.keys().next().value);if(current())s.air=data;}
 catch{if(current())s.airError=true;}finally{s.airPending=false;if(current())render();}
}
function mode(){render();if(expert()&&selected?.weather)void airLoad(selected);}
function open(){document.getElementById('weather-section').scrollIntoView({behavior:'instant',block:'start'});}
async function retryJson(url,stillCurrent){
 let failure;
 for(let i=0;i<2;i++){if(!stillCurrent())return null;try{return await json(url,6500);}catch(e){failure=e;if(i===0)await new Promise(r=>setTimeout(r,350));}}
 throw failure;
}
async function search(value){
 const n=++searchSeq,results=document.getElementById('wx-results');results.replaceChildren();if(value.trim().length<2)return;
 results.textContent=L('loading');
 try{const places=await discoveryPlaces();if(n!==searchSeq)return;const data=await searchLocalPlaces(value,places,12);if(n!==searchSeq)return;results.replaceChildren();
 data.forEach(x=>{const b=document.createElement('button');b.type='button';b.textContent=discoveryPlaceName(x);b.onclick=()=>{results.replaceChildren();chooseHomePlace(x,{focus:true});};results.append(b);});
 if(data.remoteUnavailable)results.append(document.createTextNode(t('gates.placeLimited')));if(!results.children.length&&!data.remoteUnavailable)results.textContent=L('none');
 }catch{if(n===searchSeq)results.textContent=L('locError');}
}
function bind(){document.getElementById('home-choose').onclick=()=>openDiscovery('search',true);document.getElementById('home-details').onclick=()=>{if(homeSelected())refreshHomeWeather();open();};document.getElementById('wx-return-home').onclick=refreshHomeWeather;document.getElementById('weather-open').onclick=open;document.getElementById('wx-form').onsubmit=e=>{e.preventDefault();search(document.getElementById('wx-query').value);};document.getElementById('wx-title').textContent=L('heading');document.getElementById('wx-query').placeholder=L('search');document.getElementById('wx-find').textContent=L('find');document.getElementById('weather-open').textContent=L('open');mode();}
window.SmnmWeather={load,mode,bind,open,uvRisk,aqiRisk,rainOutlook,clear:()=>{sequence++;homeSequence++;searchSeq++;selected=null;homeRecord=null;render();}};
window.addEventListener('DOMContentLoaded',bind);window.addEventListener('languagechange',bind);window.addEventListener('smnm-home-change',compactHome);
})();

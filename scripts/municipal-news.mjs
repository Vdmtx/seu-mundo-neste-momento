// City references are editorial, never precise incident locations or official alerts.
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const major=/\b(?:calamidade|evacuacao|evacuados|desabrigados|desalojados|grandes proporcoes|grande porte|alerta vermelho|interdicao total|milhares|colapso)\b/;
import { BRAZIL_STATES } from './brazil-news.mjs';
const safeCategories=new Set(['natural','fire','accident']);
const stop=new Set(['para','apos','sobre','com','sem','pelo','pela','pelos','pelas','uma','uns','das','dos','deixa','deixam','cidade','municipio','estado','regiao','mais','menos','atinge','atingem']);
function words(s){return new Set(norm(s).split(' ').filter(w=>w.length>=4&&!stop.has(w)));}
function similarity(a,b){const x=words(a),y=words(b);let same=0;for(const w of x)if(y.has(w))same++;return same/Math.max(1,Math.min(x.size,y.size));}
function hasCity(title,name,uf){
  const t=' '+norm(title)+' ',n=norm(name);
  if(n.length<4)return false;
  if(n===norm(BRAZIL_STATES[uf]))return t.includes(' cidade de '+n+' ')||t.includes(' municipio de '+n+' ');
  return [' em ',' no ',' na ',' municipio de ',' cidade de '].some(prefix=>t.includes(prefix+n+' '));
}
export function municipalHighlights(articles,cities,now=Date.now()){
  const result=[];
  for(const a of articles||[]){
    const time=Date.parse(a.seendate);
    if(!a.brSignificant||!safeCategories.has(a.brCategory)||!major.test(norm(a.title))||!Number.isFinite(time)||now-time>86400000||time>now+900000)continue;
    const hits=cities.filter(c=>c[2]===a.brState&&hasCity(a.title,c[1],a.brState)).sort((a,b)=>b[1].length-a[1].length);
    // Reject multiple distinct place mentions; don't infer a city from the state name alone.
    if(!hits.length||hits.slice(1).some(c=>!norm(hits[0][1]).includes(norm(c[1]))))continue;
    const city=hits[0], [id,name,uf,lat,lon]=city;
    if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)continue;
    const sources=[a,...articles.filter(b=>b!==a&&b.brState===uf&&b.brCategory===a.brCategory&&b.brSignificant&&hasCity(b.title,name,uf)&&similarity(a.title,b.title)>=.55&&Math.abs(Date.parse(b.seendate)-time)<=43200000)];
    const independent=[...new Map(sources.filter(s=>s.domain&&s.url).map(s=>[norm(s.domain),s])).values()];
    if(independent.length<2)continue;
    const key='br-city-'+id+'-'+a.brCategory;
    if(result.some(x=>x.id===key))continue;
    result.push({id:key,name,uf,lat,lon,category:a.brCategory,articles:independent.slice(0,3),timestamp:a.seendate,reference:'municipality'});
  }
  return result.sort((a,b)=>Date.parse(b.timestamp)-Date.parse(a.timestamp)).slice(0,12);
}

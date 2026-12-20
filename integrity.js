/* Shared validation for the browser and the publication pipeline. */
(function(root){
'use strict';
const num=value=>{
  if(typeof value!=='number'&&typeof value!=='string')return null;
  if(typeof value==='string'&&!value.trim())return null;
  const n=Number(value);return Number.isFinite(n)?n:null;
};
const timestamp=value=>{
  if(typeof value==='number')return Number.isFinite(value)&&value>0&&Number.isFinite(new Date(value).getTime())?new Date(value).toISOString():null;
  if(typeof value!=='string'||!value.trim())return null;
  const s=value.trim();
  const iso=s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/i);
  if(iso){
    const [year,month,day]=iso.slice(1,4).map(Number),d=new Date(Date.UTC(year,month-1,day));
    if(d.getUTCFullYear()!==year||d.getUTCMonth()!==month-1||d.getUTCDate()!==day||Number(iso[4]||0)>23||Number(iso[5]||0)>59||Number(iso[6]||0)>59)return null;
    const normalized=iso[4]&&!/(Z|[+-]\d\d:?\d\d)$/i.test(s)?s.replace(' ','T')+'Z':s;
    const n=Date.parse(normalized);return Number.isFinite(n)?new Date(n).toISOString():null;
  }
  // Accept standard RSS dates only, never permissive parsing of arbitrary strings.
  if(!/^(?:[A-Za-z]{3},\s+)?\d{1,2}\s+[A-Za-z]{3}\s+\d{4}\s+\d{2}:\d{2}:\d{2}\s+(?:GMT|UTC|[+-]\d{4})$/i.test(s))return null;
  const n=Date.parse(s);return Number.isFinite(n)?new Date(n).toISOString():null;
};
const coord=p=>Number.isFinite(p?.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p?.lon)&&Math.abs(p.lon)<=180;
const recent=(date,maxAge,now=Date.now())=>{const t=Date.parse(timestamp(date)||'');return Number.isFinite(t)&&t<=now+900000&&t>=now-maxAge;};
const http=value=>{try{return ['https:','http:'].includes(new URL(value).protocol);}catch{return false;}};
const categories=new Set(['earthquakes','wildfires','storms','volcanoes','floods','tsunamis','landslides','damFailures','other','hazmat','nuclear']);
const severity=new Set(['low','medium','high','critical']);
const event=(row,now=Date.now())=>!!row&&coord(row)&&typeof row.id==='string'&&row.id.length>2&&categories.has(row.category)&&severity.has(row.severity)&&typeof row.title==='string'&&!!row.title.trim()&&typeof row.location==='string'&&!!row.location.trim()&&typeof row.source==='string'&&!!row.source.trim()&&http(row.url)&&!!timestamp(row.timestamp)&&Date.parse(timestamp(row.timestamp))<=now+900000;
const iss=(row,now=Date.now())=>coord(row)&&Number.isFinite(row.altitude)&&row.altitude>100&&row.altitude<1000&&recent(row.timestamp,30*60000,now);
const rows=(value,key)=>{if(!Array.isArray(value?.[key]))throw Error('Invalid source payload: '+key);return value[key];};
const fallbackEvents=(source,snapshot,previous,now=Date.now())=>{
  const freshSnapshot=recent(snapshot?.generatedAt,45*60000,now);
  const match=e=>source==='USGS'?e.source==='USGS':String(e.source).startsWith('NASA EONET');
  const usable=e=>event(e,now)&&match(e)&&(source!=='USGS'||recent(e.timestamp,25*3600000,now));
  const options=[];
  if(freshSnapshot)for(const e of snapshot.events||[])if(usable(e))options.push({...e,cached:true,cachedAt:snapshot.generatedAt});
  for(const e of previous||[])if(usable(e)&&recent(e.cachedAt||e.checkedAt,45*60000,now))options.push({...e,cached:true,cachedAt:e.cachedAt||e.checkedAt});
  const byId=new Map();for(const e of options){const old=byId.get(e.id);if(!old||Date.parse(e.cachedAt)>Date.parse(old.cachedAt))byId.set(e.id,e);}
  return [...byId.values()];
};
// Avoid giving a delayed bulletin a new publication time. Never revive expired alerts.
function bulletin(raw, now=Date.now()){
 if(!raw||!Array.isArray(raw.events)||!recent(raw.generatedAt,86400000,now))return null;
 const fresh=recent(raw.generatedAt,45*60000,now);
 const out=fresh?{...raw}:{generatedAt:raw.generatedAt,events:[],newsOnly:true,editorialNewsSources:raw.editorialNewsSources};
 for(const key of ['news','conflictNews','brazilNews','editorialNews']){
  out[key]=(Array.isArray(raw[key])?raw[key]:[]).filter(a=>{
   if(key==='editorialNews'&&!['science','technology','economy','initiatives'].includes(a?.editorialTopic))return false;
   const at=timestamp(a?.seendate||a?.published);
   return typeof a?.title==='string'&&a.title.trim()&&http(a.url)&&at&&recent(at,86400000,now)&&Date.parse(at)<=now;
  });
 }
 return out;
}
root.SmnmIntegrity=Object.freeze({bulletin,num,timestamp,coord,recent,http,event,iss,rows,fallbackEvents});
})(globalThis);

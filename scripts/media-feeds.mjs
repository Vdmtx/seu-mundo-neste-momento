// Public publisher metadata only. No scraped full articles, unverified camera coordinates or API keys.
export const CHANNELS=[
 {id:'UCZ1AN0K9F_cib3kY-UcYcng',name:'TV Jovem Record',language:'pt-BR',region:'Tocantins'},
 {id:'UCSv9d0kQegylHWpP83jWSQg',name:'TV Brasil',language:'pt-BR'},
 {id:'UCXdXYG8dUmEv6jhEji_lSHg',name:'Jornalismo TV Cultura',language:'pt-BR'},
 {id:'UChqUTb7kYRX8-EiaN3XFrSQ',name:'Reuters',language:'en'},
 {id:'UC16niRr50-MSBwiO3YDb3RA',name:'BBC News',language:'en'},
 {id:'UCknLrEdhRCp1aegoMqRaCZg',name:'DW News',language:'en'}
];
export const NEWS_FEEDS=[
 {name:'Agência Brasil',url:'https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml',host:'agenciabrasil.ebc.com.br',language:'pt-BR'},
 {name:'G1',url:'https://g1.globo.com/rss/g1/',host:'g1.globo.com',language:'pt-BR'}
];
export const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const stop=new Set('sobre para pela pelo pelas pelos depois ainda nesta neste nessa nesse apos diante entre contra mais menos como veja video videos imagens reportagem reportagens noticia noticias jornal jornalismo brasil news live update updates video footage latest after before with from into about says reported today yesterday breaking authorities government people city state region cidade estado regiao deixa deixam mortos mortas mortes vitimas deaths killed dead feridos injured milhares thousands'.split(' '));
const topicWords=new Set('enchente enchentes inundacao inundacoes flood floods flooding incendio incendios wildfire wildfires fire fires earthquake earthquakes terremoto terremotos tempestade tempestades storm storms acidente acidentes crash crashes explosion explosao deslizamento landslide landslides vulcao volcano eruption erupcao conflito conflict guerra war ataque attack attacks'.split(' '));
const tokens=s=>new Set(norm(s).split(' ').filter(w=>w.length>=4&&!stop.has(w)&&!topicWords.has(w)));
const entity=(s,v)=>(' '+norm(s)+' ').includes(' '+norm(v)+' ');
function comparableTopic(s){
  const x=norm(s);
  const pairs=[['tsunami',/\btsunamis?\b/],['flood',/\b(?:enchentes?|inundac(?:ao|oes)|alagamentos?|floods?|flooding)\b/],['fire',/\b(?:incendios?|queimadas|fires?|wildfires?)\b/],['quake',/\b(?:terremotos?|earthquakes?|quake)\b/],['storm',/\b(?:tempestades?|ciclones?|storms?|cyclones?|tornado|typhoon|hurricane)\b/],['slide',/\b(?:deslizamentos?|landslides?|mudslides?)\b/],['volcano',/\b(?:vulcao|vulcanica|volcano|eruption|erupcao)\b/],['accident',/\b(?:acidentes?|colisao|crashes?|crash|explosao|explosion|desabamento|collapse)\b/],['conflict',/\b(?:guerra|war|conflito|conflict|bombardeio|shelling|airstrike|ataque|attack)\b/],['health',/\b(?:surto|epidemia|outbreak|epidemic)\b/]];
  return pairs.filter(([,r])=>r.test(x)).map(([k])=>k);
}
function xmlText(s){return String(s||'').replace(/<!\[CDATA\[|\]\]>/g,'').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&quot;|&#34;/g,'"').replace(/&apos;|&#39;/g,"'").replace(/&lt;|&gt;/g,' ').replace(/&#(\d+);/g,(_,n)=>{const v=Number(n);return v>0&&v<=0x10ffff?String.fromCodePoint(v):' ';}).replace(/\s+/g,' ').trim();}
function tag(s,name){return xmlText(s.match(new RegExp('<'+name+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/'+name+'>','i'))?.[1]);}
function recent(value,now){const t=Date.parse(value);return Number.isFinite(t)&&t<=now+900000&&now-t<=48*3600000;}
function allowedUrl(raw,host){try{const u=new URL(raw);return u.protocol==='https:'&&u.hostname===host?u.href:null;}catch{return null;}}
export function parseVideoFeed(xml,channel,now=Date.now()){
 const out=[];
 for(const [,entry] of String(xml).matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi)){
  const id=tag(entry,'yt:videoId'),owner=tag(entry,'yt:channelId'),title=tag(entry,'title'),published=tag(entry,'published');
  if(owner!==channel.id||!/^[-_A-Za-z0-9]{11}$/.test(id)||!title||!recent(published,now))continue;
  if(!comparableTopic(title).length)continue;
  out.push({id,channelId:channel.id,source:channel.name,title:title.slice(0,200),published:new Date(published).toISOString(),language:channel.language,url:'https://www.youtube.com/watch?v='+id});
 }
 return out;
}
export function parsePublisherFeed(xml,feed,now=Date.now()){
 const out=[];
 for(const [,entry] of String(xml).matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)){
  const title=tag(entry,'title'),url=allowedUrl(tag(entry,'link'),feed.host),published=tag(entry,'pubDate');
  if(!url||!title||!recent(published,now)||!comparableTopic(title).length)continue;
  // Preserve only public headline/link/date. Short source excerpt, not a full article summary.
  const description=tag(entry,'description').replace(/https?:\/\/\S+/g,'').trim();
  const clean=description&&!/^\s*(leia mais|read more|clique aqui|veja mais)\b/i.test(description)&&norm(description)!==norm(title);
  const words=clean?description.split(/\s+/):[];
  const excerpt=words.length>=7?words.slice(0,18).join(' ')+(words.length>18?'…':''):null;
  out.push({source:feed.name,title:title.slice(0,220),url,published:new Date(published).toISOString(),language:feed.language,excerpt});
 }
 return out.slice(0,40);
}
export function matchCoverage(article,candidates,now=Date.now()){
 const title=article.title||'', when=Date.parse(article.seendate||article.published), a=tokens(title),topics=comparableTopic(title);
 if(!topics.length||!recent(article.seendate||article.published,now)||a.size<2)return [];
 return (candidates||[]).flatMap(item=>{
   const time=Date.parse(item.published);
   if(item.language!==article.language||!recent(item.published,now)||Math.abs(time-when)>24*3600000||!comparableTopic(item.title).some(topic=>topics.includes(topic)))return [];
   const b=tokens(item.title), overlap=[...a].filter(w=>b.has(w)),score=overlap.length/Math.max(1,Math.min(a.size,b.size));
   // Require multiple distinguishing shared terms and high similarity; never infer matching from topic alone.
   if(overlap.length<2||score<.66)return [];
   // Regional items must also explicitly name their state or one distinctive named place shared in the title.
   if(article.brState&&article.brStateName&&!entity(item.title,article.brStateName)){
      const exactCity=article.cityName&&entity(item.title,article.cityName);
      if(!exactCity)return [];
   }
   return [{item,score,overlap:overlap.length}];
 }).sort((a,b)=>b.overlap-a.overlap||b.score-a.score||Date.parse(b.item.published)-Date.parse(a.item.published)).slice(0,3).map(r=>r.item);
}
async function fetchText(url){const r=await fetch(url,{signal:AbortSignal.timeout(9000),headers:{Accept:'application/rss+xml, application/atom+xml, text/xml','User-Agent':'SeuMundoMonitor/3.0 GitHub Actions'}});if(!r.ok)throw Error('HTTP '+r.status);return r.text();}
export async function collectMediaFeeds(fetcher=fetchText,now=Date.now()){
 const tasks=[...CHANNELS.map(c=>({key:c.name,url:'https://www.youtube.com/feeds/videos.xml?channel_id='+c.id,parse:s=>{if(!/<feed\b/i.test(s))throw Error('invalid Atom');return parseVideoFeed(s,c,now);},kind:'video'})),...NEWS_FEEDS.map(c=>({key:c.name+' RSS',url:c.url,parse:s=>{if(!/<rss\b/i.test(s))throw Error('invalid RSS');return parsePublisherFeed(s,c,now);},kind:'news'}))];
 const status={},videos=[],news=[];
 await Promise.all(tasks.map(async task=>{try{const rows=task.parse(await fetcher(task.url));(task.kind==='video'?videos:news).push(...rows);status[task.key]={status:'fulfilled',count:rows.length};}catch{status[task.key]={status:'rejected',count:0};}}));
 return {videos,news,status};
}


// Match reports to the incident itself, not the nearest administrative centroid.
const eventTopics={earthquakes:/\b(?:terremotos?|earthquakes?|quakes?|sismos?)\b/,wildfires:/\b(?:incendios?|queimadas|wildfires?|forest fires?|fires?)\b/,storms:/\b(?:tempestades?|storms?|ciclones?|cyclones?|tornado|typhoon|furacao|hurricane)\b/,volcanoes:/\b(?:vulcao|vulcanica|volcano|volcanic|eruption|erupcao)\b/,floods:/\b(?:enchentes?|inundac(?:ao|oes)|alagamentos?|floods?|flooding)\b/,landslides:/\b(?:deslizamentos?|landslides?|mudslides?)\b/,damFailures:/\b(?:barragem|dam collapse|dam failure)\b/,tsunamis:/\btsunamis?\b/};
const vagueLocation=/^(?:local nao informado|unknown location|pacifico|pacific|atlantic|atlantico|alaska|oceano|ocean|brazil|brasil|united states|eua|world|global|offshore|near coast|coast|country|regiao|region|islands?)$/;
export function eventLocality(event){
 let raw=String(event.location||'').split(/[,·]/)[0].trim();
 raw=raw.replace(/^\d+(?:\.\d+)?\s*km\s+(?:[NSEW]{1,3}\s+)?(?:of|de)\s+/i,'').replace(/^(?:wildfire|fire|flood|volcano|tropical cyclone|tropical storm|hurricane|typhoon|incendio|inundacao|vulcao|storm)\s*[-: ]+\s*/i,'').replace(/\s+(?:wildfire|forest fire|fire|flood|volcano|eruption|storm)$/i,'').trim();
 const name=norm(raw);
 if(name.length<4||vagueLocation.test(name)||/\b(?:ocean|oceano|offshore|region|regiao|sea|mar|coast|costa|pacifico|pacific|atlantico|atlantic|caribe|caribbean)\b/.test(name)||/^\d+$/.test(name))return null;
 return name;
}
export function matchEventCoverage(event,candidates,now=Date.now()){
 const topic=eventTopics[event.category],place=eventLocality(event),when=Date.parse(event.timestamp);
 if(!topic||!place||!Number.isFinite(when)||when>now+900000)return [];
 // An open volcano/fire may have old observation dates: only recent reports, with a bounded window.
 return (candidates||[]).filter(row=>{
   const published=Date.parse(row.published||row.seendate),title=norm(row.title);
   if(!recent(row.published||row.seendate,now)||published<when-6*3600000||published>when+48*3600000)return false;
   if(!topic.test(title)||!entity(title,place))return false;
   if(event.category==='earthquakes'){
     const expected=Number(String(event.metric||'').match(/\d+(?:\.\d+)?/)?.[0]);
     const magnitude=title.match(/\b(?:magnitude|magnitud|m)\s+(\d+)(?:\s+(\d))?\b/);
     if(magnitude&&Number.isFinite(expected)&&Math.abs(Number(magnitude[1]+'.'+(magnitude[2]||'0'))-expected)>.25)return false;
     // Earthquake reports without magnitude cannot distinguish repeated shocks.
     if(!magnitude)return false;
   }
   return true;
 }).sort((a,b)=>Date.parse(b.published||b.seendate)-Date.parse(a.published||a.seendate)).slice(0,3);
}

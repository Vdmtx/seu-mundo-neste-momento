// Thematic RSS collection stays isolated from geolocated events and risk alerts.
export const EDITORIAL_TOPICS=Object.freeze({
 science:['descoberta científica OR pesquisa científica OR astronomia','scientific discovery OR scientific research OR astronomy','descubrimiento científico OR investigación científica OR astronomía'],
 technology:['tecnologia OR inovação digital OR inteligência artificial','technology OR digital innovation OR artificial intelligence','tecnología OR innovación digital OR inteligencia artificial'],
 economy:['economia OR inflação OR mercado de trabalho','economy OR inflation OR job market','economía OR inflación OR mercado laboral'],
 initiatives:['projeto social OR conservação ambiental OR iniciativa comunitária','community initiative OR conservation success OR social project','proyecto social OR conservación ambiental OR iniciativa comunitaria']
});
const locales=[['pt-BR','pt-BR','BR','BR:pt-419'],['en','en-US','US','US:en'],['es','es-419','MX','MX:es-419']];
export async function collectEditorialNews(fetchText,parseNews,now=Date.now()){
 const tasks=Object.entries(EDITORIAL_TOPICS).flatMap(([topic,queries])=>locales.map(([language,hl,gl,ceid],i)=>({topic,language,hl,gl,ceid,q:queries[i]})));
 const articles=[],status={};
 // Bound concurrent extra RSS requests. One provider failure cannot break the snapshot.
 for(let i=0;i<tasks.length;i+=4)await Promise.all(tasks.slice(i,i+4).map(async({topic,language,hl,gl,ceid,q})=>{
  const key=topic+':'+language;
  const url=new URL('https://news.google.com/rss/search');
  url.searchParams.set('q','('+q+') when:1d');
  for(const [k,v] of Object.entries({hl,gl,ceid}))url.searchParams.set(k,v);
  try{
   const text=await fetchText(url.href);
   if(!/<rss\b/i.test(text))throw Error('RSS inválido');
   const unique=new Set();
   const items=parseNews(text,language,true).filter(a=>{
    const t=Date.parse(a.seendate);if(!Number.isFinite(t)||t>now||t<now-86400000||unique.has(a.url))return false;
    unique.add(a.url);return true;
   }).sort((a,b)=>Date.parse(b.seendate)-Date.parse(a.seendate)).slice(0,8);
   articles.push(...items.map(a=>({...a,editorialTopic:topic})));status[key]='fulfilled';
  }catch{status[key]='rejected'}
 }));
 return {articles:articles.sort((a,b)=>Date.parse(b.seendate)-Date.parse(a.seendate)),status};
}

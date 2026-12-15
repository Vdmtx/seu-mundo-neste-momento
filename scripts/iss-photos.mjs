export const NASA_GALLERY='https://eol.jsc.nasa.gov/SearchPhotos/ShowQueryResults-Table.pl?results=Latest_ISS_Imagery';
export function parseIssPhotos(html){
  const photos=new Map();
  for(const row of String(html).matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
    const s=row[1], image=s.match(/(?:https:\/\/eol\.jsc\.nasa\.gov)?\/DatabaseImages\/thumb\/(ISS\d{3})\/(ISS\d{3}-E-\d+)\.jpg\b/i);
    const date=s.match(/>\s*(20\d{6})\s*</);
    if(!image||!date||!image[2].startsWith(image[1]+'-E-'))continue;
    const raw=date[1],taken=raw.slice(0,4)+'-'+raw.slice(4,6)+'-'+raw.slice(6,8);
    if(!Number.isFinite(Date.parse(taken))||new Date(taken).toISOString().slice(0,10)!==taken||Date.parse(taken)>Date.now()+86400000)continue;
    const id=image[2].toUpperCase(), mission=image[1].toUpperCase(),frame=id.split('-').at(-1);
    const location=s.match(/latitude\s+(-?(?:\d+(?:\.\d+)?|\.\d+))\s+and\s+longitude\s+(-?(?:\d+(?:\.\d+)?|\.\d+))\s+marked/i);
    const lat=location?Number(location[1]):null,lon=location?Number(location[2]):null;
    const valid=Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180;
    photos.set(id,{id,date:taken,thumbnail:'https://eol.jsc.nasa.gov/DatabaseImages/thumb/'+mission+'/'+id+'.jpg',url:'https://eol.jsc.nasa.gov/SearchPhotos/photo.pl?frame='+frame+'&mission='+mission+'&roll=E',lat:valid?lat:null,lon:valid?lon:null});
  }
  return [...photos.values()].sort((a,b)=>b.date.localeCompare(a.date)||Number(b.id.split('-').at(-1))-Number(a.id.split('-').at(-1))).slice(0,80);
}
export async function loadIssPhotos(){
  const res=await fetch(NASA_GALLERY,{signal:AbortSignal.timeout(12000),headers:{'User-Agent':'SeuMundoMonitor/3.0 GitHub Actions',Accept:'text/html'}});
  if(!res.ok)throw Error('NASA gallery HTTP '+res.status);
  const result=parseIssPhotos(await res.text());if(!result.length)throw Error('NASA gallery without recognizable photo metadata');return result;
}

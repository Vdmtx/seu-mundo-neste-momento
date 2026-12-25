/* Carry forward immutable thermal data between Pages builds without committing
 * multi-megabyte generated binaries into main every forecast cycle. */
import {readFile,writeFile,rename,readdir,unlink} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const O=createRequire(import.meta.url)('../ocean-thermal.js');
const specs=[
 {name:'ocean-thermal.json',parse:O.manifest,layers:['sst','anomaly'],days:7,pattern:/^ocean-(?:sst|anomaly)-(\d{8})-[a-f0-9]{12}\.i16\.gz$/},
 {name:'air-thermal-native.json',parse:O.airManifest,layers:['air'],days:1,pattern:/^air-temperature-(\d{10})-[a-f0-9]{12}\.i16\.gz$/}
];
const hash=b=>createHash('sha256').update(b).digest('hex');
const BASE='https://vdmtx.github.io/seu-mundo-neste-momento/data/';
async function atomic(path,bytes){const temporary=path+'.'+randomUUID()+'.tmp';try{await writeFile(temporary,bytes);await rename(temporary,path)}finally{await unlink(temporary).catch(()=>{})}}
async function validLocal(dir,spec,now){
 try{const bytes=await readFile(join(dir,spec.name)),meta=spec.parse(JSON.parse(bytes),now);
  for(const name of spec.layers){const item=meta.layers[name],binary=await readFile(join(dir,item.path));if(hash(binary)!==item.sha256)return null}
  return {bytes,meta}
 }catch{return null;}
}
async function get(fetcher,url,max){const r=await fetcher(url,{cache:'no-store',signal:AbortSignal.timeout(20000)});if(r.status===404)return null;if(!r.ok)throw Error(url.href+' HTTP '+r.status);const bytes=Buffer.from(await O.bounded(r.body,max));return bytes;}
function newer(a,b){return Date.parse(a.observedAt)>Date.parse(b.observedAt)||a.observedAt===b.observedAt&&Date.parse(a.generatedAt)>Date.parse(b.generatedAt);}
export async function hydrate({dir='data',base=BASE,fetcher=fetch,now=Date.now(),allowSeed=false}={}){
 const reports=[];
 for(const spec of specs){
  const local=await validLocal(dir,spec,now),url=new URL(spec.name,base);url.searchParams.set('thermal',randomUUID());
  const published=await get(fetcher,url,64*1024);
  let selected;
  if(!published){
   if(!allowSeed||!local)throw Error('Último manifesto público ausente: '+spec.name+'; não republicar versão antiga');
   selected=local;reports.push(spec.name+': seed inicial real');
  }else{
   const remote=spec.parse(JSON.parse(published),now);
   if(local&&newer(local.meta,remote)){
    selected=local;reports.push(spec.name+': cache/seed mais recente válido');
   }else{
    for(const name of spec.layers){
     const item=remote.layers[name],filename=join(dir,item.path);
     let binary=await readFile(filename).catch(()=>null);
     if(!binary||hash(binary)!==item.sha256){
      const fileUrl=new URL(item.path,base);
      binary=await get(fetcher,fileUrl,3*1024*1024);
      if(!binary||hash(binary)!==item.sha256)throw Error('Arquivo público térmico inválido: '+item.path);
      await atomic(filename,binary);
     }
    }
    // Keep source timestamps exactly as published; never renew the observation.
    await atomic(join(dir,spec.name),published);selected={meta:remote,bytes:published};
    reports.push(spec.name+': manifesto publicado preservado');
   }
  }
  // Old immutable data files remain during the useful CDN window, then are
  // removed from the restored artifact/cache (not from git history).
  const date=new Date(Date.parse(selected.meta.observedAt)-spec.days*86400000).toISOString();
  const cutoff=date.slice(0,spec.days===1?13:10).replace(/[-T]/g,'');
  for(const file of await readdir(dir)){
   const match=file.match(spec.pattern);
   if(match&&match[1]<cutoff)await unlink(join(dir,file));
  }
 }
 return reports;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{console.log((await hydrate({allowSeed:process.argv.includes('--allow-seed')})).join('\n'))}
 catch(error){console.error(error.message);process.exitCode=1}
}

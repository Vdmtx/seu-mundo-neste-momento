import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {hydrate} from './hydrate-thermal-assets.mjs';
const src=new URL('../data/',import.meta.url);
const manifests=['ocean-thermal.json','air-thermal-native.json'],files={};
for(const name of manifests){
 const bytes=await readFile(new URL(name,src));files[name]=bytes;
 for(const item of Object.values(JSON.parse(bytes).layers))files[item.path]=await readFile(new URL(item.path,src));
}
const now=Math.max(...manifests.map(name=>Date.parse(JSON.parse(files[name]).generatedAt)))+1000;
const fetcher=async url=>{const f=url.pathname.split('/').at(-1),body=files[f];return new Response(body||null,{status:body?200:404})};
async function temp(t,seed=false){const dir=await mkdtemp(join(tmpdir(),'smnm-thermal-test-'));t.after(()=>rm(dir,{recursive:true,force:true}));if(seed)for(const [name,b] of Object.entries(files))await writeFile(join(dir,name),b);return dir;}
test('hydrates exact last published manifests and assets without changing timestamps',async t=>{
 const dir=await temp(t);
 await hydrate({dir,fetcher,now});
 for(const [name,b] of Object.entries(files))assert.deepEqual(await readFile(join(dir,name)),b);
});
test('only first feature push can use valid local seed when public manifests do not exist',async t=>{
 const dir=await temp(t,true),missing=async()=>new Response(null,{status:404});
 await assert.rejects(hydrate({dir,fetcher:missing,now}),/não republicar versão antiga/);
 await hydrate({dir,fetcher:missing,now,allowSeed:true});
 for(const name of manifests)assert.deepEqual(await readFile(join(dir,name)),files[name]);
});
test('rejects remote denial or wrong immutable hash rather than rolling data back',async t=>{
 const dir=await temp(t);
 await assert.rejects(hydrate({dir,fetcher:async()=>new Response(null,{status:503}),now}),/HTTP 503/);
 const corrupt=async url=>url.pathname.endsWith('.i16.gz')?new Response('invalid',{status:200}):fetcher(url);
 await assert.rejects(hydrate({dir,fetcher:corrupt,now}),/Arquivo público térmico inválido/);
 assert.ok(!(await readdir(dir)).includes('ocean-thermal.json'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
import {createRequire} from 'node:module';
const O=createRequire(import.meta.url)('../ocean-thermal.js');
const data=new URL('../data/',import.meta.url);
const raw=JSON.parse(await readFile(new URL('ocean-thermal.json',data),'utf8'));
const now=Date.parse(raw.generatedAt)+1000;
const meta=O.manifest(raw,now);
const grid={};
for(const name of ['sst','anomaly'])grid[name]=await O.decode(await readFile(new URL(meta.layers[name].path,data)),meta.layers[name]);
test('manifest validates exact cell-centres, data timestamp, source and safe immutable assets',()=>{
 assert.equal(O.GRID.rows,720);assert.equal(O.GRID.columns,1440);
 for(const edit of [x=>x.grid.latStep=.25,x=>x.preliminary='yes',x=>x.layers.sst.path='../anything',x=>x.climatology='1991–2020',x=>x.generatedAt='unknown',x=>x.source='other']){
  const x=structuredClone(raw);edit(x);assert.throws(()=>O.manifest(x,now));
 }
 assert.equal(O.stale(meta,Date.parse(meta.observedAt)+O.STALE_MS-1),false);
 assert.equal(O.stale(meta,Date.parse(meta.observedAt)+O.STALE_MS),true);
});
test('native ocean samples exact little endian values; dateline wraps and land remains missing',async()=>{
 for(const name of ['sst','anomaly']){
  const direct=gunzipSync(await readFile(new URL(meta.layers[name].path,data)));
  for(const [lat,lon] of [[0,-140],[-10,-120],[0,180],[0,-180],[44,180],[-89.875,179.875]]){
   const row=Math.max(0,Math.min(719,Math.floor((90-lat)/.25))),column=Math.floor((((lon+180)%360+360)%360)/.25);
   const raw=direct.readInt16LE((row*1440+column)*2),expected=raw===-32768?null:raw*.01;
   assert.equal(O.value(grid[name],lat,lon),expected);
  }
  assert.equal(O.value(grid[name],-10.18,-48.33),null,'land remains missing at Palmas');
  assert.equal(O.value(grid[name],0,180),O.value(grid[name],0,-180));
  assert.equal(O.value(grid[name],91,0),null);
 }
 if(meta.observedAt.startsWith('2026-12-23')){
   assert.equal(O.value(grid.sst,0,-140),30.8);assert.equal(O.value(grid.anomaly,0,-140),5.28);
 }
});
test('bad checksum and malformed decompressed data are rejected',async()=>{
 const source=await readFile(new URL(meta.layers.sst.path,data));const corrupt=Buffer.from(source);corrupt[5]^=1;
 await assert.rejects(O.decode(corrupt,meta.layers.sst),/checksum/);
 const tiny=gzipSync(Buffer.alloc(4));await assert.rejects(O.decode(tiny,{...meta.layers.sst,sha256:createHash('sha256').update(tiny).digest('hex')}),/length/);
});
test('anomaly is signed, zero neutral, out-of-scale values retain readings, nodata transparent',()=>{
 const zero=O.color('anomaly',0);assert.deepEqual(zero,[236,237,233,158]);assert.deepEqual(O.color('anomaly',12),O.color('anomaly',5));assert.deepEqual(O.color('sst',null),[0,0,0,0]);
 assert.notDeepEqual(O.color('anomaly',-3),O.color('anomaly',3));
});

test('GFS 0.25° native point field: verified run, direct quantized values and longitude wrap',async()=>{
 const raw=JSON.parse(await readFile(new URL('air-thermal-native.json',data),'utf8'));
 const meta=O.airManifest(raw,Date.parse(raw.generatedAt)+1000),item=meta.layers.air;
 const bytes=await readFile(new URL(item.path,data)),grid=await O.decode(bytes,item,O.AIR_GRID);
 assert.equal(grid.length,721*1440);
 assert.equal(O.airValue(grid,0,-180),O.airValue(grid,0,180));
 if(meta.observedAt==='2026-12-25T02:00:00Z'){
  assert.equal(O.airValue(grid,-10.18,-48.33),24.6);
  assert.equal(O.airValue(grid,51.5074,-.1278),11.3);
  assert.equal(O.airValue(grid,0,-140),29.18);
 }
 const bad=structuredClone(raw);bad.forecastHour+=1;assert.throws(()=>O.airManifest(bad,Date.parse(raw.generatedAt)+1000));
});

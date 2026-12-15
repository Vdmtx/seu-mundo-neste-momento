import test from 'node:test';
import assert from 'node:assert/strict';
import '../discovery.js';
const D=globalThis.SmnmDiscovery,now=Date.parse('2026-12-15T12:00:00Z');
const event={id:'e1',lat:-10.24,lon:-48.35,title:'Flood',location:'Palmas',category:'floods',severity:'high',url:'https://example.org/event',timestamp:new Date(now-1000).toISOString()};
test('accent-insensitive multiword search and translated topic keywords',()=>{assert.ok(D.score('terremotos no Japão',['Earthquake','Japan'])>0);assert.ok(D.score('Palmas Tocantins',['Palmas','Tocantins','Brazil'])>0);assert.equal(D.score('Palmas Tocantins',['Palmas','Paraná']),0);assert.equal(D.score('noticias de',['anything']),0);});
test('municipal references and geographic distances reject invalid coordinates',()=>{assert.equal(D.municipality([1,'Palmas','TO',null,0]),null);assert.equal(D.municipality([1,'Palmas','TO',-10,-48]).uf,'TO');assert.equal(D.distance(event,event),0);assert.ok(D.distance({lat:0,lon:179},{lat:0,lon:-179})<230);assert.equal(D.distance(event,{lat:null,lon:0}),Infinity);});
test('nearby records are bounded by radius and sorted by distance',()=>{assert.deepEqual(D.nearby([event,{...event,id:'far',lat:30},{...event,id:'near',lat:-10.3}],event,100).map(r=>r.event.id),['e1','near']);});
test('daily highlights exclude future, expired and cached records and diversify categories',()=>{const result=D.highlights({events:[event,{...event,id:'duplicate'},{...event,id:'old',timestamp:new Date(now-90000000).toISOString()},{...event,id:'cache',category:'storms',cached:true}],now});assert.deepEqual(result.events.map(e=>e.id),['e1']);});
test('daily news deduplicates titles and URLs, excludes stale news, and represents different Brazilian states',()=>{const a={title:'A noticia',url:'https://example.org/a',seendate:new Date(now-2000).toISOString(),language:'pt-BR',brState:'TO'};const result=D.highlights({brazil:[a,{...a,url:'https://example.org/b',title:'B noticia',brState:'TO'},{...a,url:'https://example.org/c',title:'C noticia',brState:'SP'}],news:[a,{...a,url:'https://example.org/z',title:'A notícia'},{...a,url:'https://example.org/old',title:'old',seendate:new Date(now-90000000).toISOString()}],now});assert.equal(result.brazil.length,2);assert.equal(result.world.length,0);});
test('overnight uses local clock, excludes future, stale cache and daytime entries',()=>{
 const morning=new Date(2026,11,15,9).getTime();
 const events=[-3,-2,0,6,7,8,10].map(h=>({...event,id:String(h),timestamp:new Date(2026,11,15,h).toISOString()}));
 const data={events:[...events,{...events[2],id:'cached',cached:true}],news:[],conflictNews:[]};
 assert.deepEqual(D.edition(data,'en','night',morning).rows.map(r=>r.item.id),['7','6','0','-2']);
 assert.equal(D.edition(data,'en','night',new Date(2026,11,15,5).getTime()).rows.length,2);
 assert.equal(D.edition(data,'en','day',morning).rows.length,6);
});
test('timeline merges articles by URL and respects language and timestamps',()=>{
 const a={title:'Report',url:'https://example.org/a',language:'en',seendate:new Date(now-500).toISOString()};
 const data={events:[event],news:[a,{...a,language:'es',title:'Otra',url:a.url+'2'}],conflictNews:[a],snapshot:{brazilNews:[a]}};
 assert.deepEqual(D.edition(data,'en','timeline',now).rows.map(r=>r.item.title),['Report','Flood']);
 assert.equal(D.edition({...data,events:[]},'en','day',now+86400000).rows.length,0);
});

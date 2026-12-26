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

test('real municipal and administrative indexes: exact capital, qualified UF, homonyms and deduplicated labels',async()=>{
 const {readFile}=await import('node:fs/promises');
 const a=JSON.parse(await readFile(new URL('../data/admin1.json',import.meta.url),'utf8'));
 const b=JSON.parse(await readFile(new URL('../data/br-municipios.json',import.meta.url),'utf8'));
 const states={'sao paulo':'SP','rio de janeiro':'RJ','tocantins':'TO','parana':'PR'};
 const data=[...b.map(D.municipality),...a.regions.map(([name,i,lat,lon],id)=>({name,country:a.countries[i],lat,lon,kind:'region',id:'region-'+id}))];
 for(const q of ['São Paulo','Sao Paulo','são paulo','São Paulo SP']){const r=D.rankPlaces(data,q,states);assert.equal(r[0].name,'São Paulo');assert.equal(r[0].uf,'SP');assert.equal(r[0].kind,'municipality');}
 for(const q of ['Rio de Janeiro','rio de janeiro','Rio de Janeiro RJ'])assert.equal(D.rankPlaces(data,q,states)[0].uf,'RJ');
 assert.deepEqual(D.rankPlaces(data,'Palmas',states).filter(x=>x.name==='Palmas').map(x=>x.uf),['TO','PR']);
 for(const q of ['Palmas TO','Palmas, TO','Palmas Tocantins'])assert.deepEqual(D.rankPlaces(data,q,states).map(x=>x.uf),['TO']);
 assert.equal(D.rankPlaces(data,'Abadia de Goiás',states)[0].name,'Abadia de Goiás');assert.equal(D.rankPlaces(data,'SP',states)[0].name,'São Paulo');assert.equal(D.rankPlaces(data,'RJ',states)[0].name,'Rio de Janeiro');
 assert.equal(D.rankPlaces(data,'zzxyqnonexistent',states).length,0);
 assert.ok(D.rankPlaces(data,'Palmaas',states).some(x=>x.name==='Palmas'));
 const p=D.savedPlace(D.rankPlaces(data,'Palmas TO',states)[0]);assert.equal(p.manual,true);assert.equal(p.uf,'TO');
 assert.equal(D.savedPlace({lat:0,lon:0,name:'GPS',country:'Brazil'}),null);
 assert.equal(D.savedPlace({...p,lat:200}),null);
});

test('international homonyms stay distinct while same place duplicates are removed (QA fixtures)',()=>{
 const city=(name,country,countryCode,admin1,admin2,lat,lon)=>({kind:'city',name,country,countryCode,admin1,admin2,lat,lon});
 const london=city('London','United Kingdom','GB','England','Greater London',51.5074,-.1278);
 const canada=city('London','Canada','CA','Ontario','Middlesex',42.9849,-81.2453);
 const coimbra=city('Coimbra','Portugal','PT','Coimbra','Coimbra',40.2056,-8.4195);
 const br=D.municipality([1,'Coimbra','MG',-20.85,-42.8]);
 const sameNameOtherDistrict=city('Coimbra','Portugal','PT','Coimbra','Another QA district',40.6,-8.4);
 const data=[london,{...london},canada,coimbra,{...coimbra},br,sameNameOtherDistrict];
 assert.equal(D.rankPlaces(data,'London').length,2);
 assert.equal(D.rankPlaces(data,'London UK')[0].countryCode,'GB');
 assert.equal(D.rankPlaces(data,'London CA')[0].countryCode,'CA');
 assert.equal(D.rankPlaces(data,'Coimbra').length,3);
 assert.ok(D.rankPlaces(data,'Coimbra').some(x=>x.country==='Brazil'));
});

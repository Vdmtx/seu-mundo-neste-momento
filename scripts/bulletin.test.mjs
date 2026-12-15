import test from 'node:test';
import assert from 'node:assert/strict';
import '../integrity.js';
import '../discovery.js';
const now=Date.parse('2026-12-15T22:46:00Z');
const ago=m=>new Date(now-m*60000).toISOString();
const article={title:'Teste',language:'pt-BR',url:'https://example.org/news',seendate:ago(365)};
const data={generatedAt:ago(360),events:[{id:'old'}],airQuality:[{}],space:{kp:1},news:[article],brazilNews:[{...article,brState:'TO'}],conflictNews:[article]};
const read=(obj=data)=>SmnmIntegrity.bulletin(obj,now);
test('Boletim atrasado mantém notícias datadas, sem reativar alertas e sensores',()=>{
 const snapshot=read();
 assert.deepEqual(snapshot.events,[]);
 assert.equal(snapshot.airQuality,undefined);
 assert.equal(snapshot.space,undefined);
 assert.equal(snapshot.generatedAt,data.generatedAt);
 assert.equal(snapshot.brazilNews.length,1);
 assert.equal(snapshot.conflictNews.length,1);
 const edition=SmnmDiscovery.edition({...snapshot,snapshot},'pt-BR','day',now);
 assert.equal(edition.rows.length,1);
 assert.equal(edition.rows[0].item.seendate,article.seendate);
});
test('Recusa links inseguros, títulos inválidos e publicações fora da janela',()=>{
 const news=[{url:'javascript:void(0)'},{title:null},{seendate:ago(1441)},{seendate:ago(-1)},{seendate:'???'}].map(a=>({...article,...a}));
 assert.deepEqual(read({...data,news}).news,[]);
 assert.equal(read({...data,generatedAt:ago(1441)}),null);
});
test('O limite de 45 minutos continua valendo para alertas',()=>{
 assert.equal(read({...data,generatedAt:ago(45)}).events.length,1);
 assert.equal(read({...data,generatedAt:ago(46)}).events.length,0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import '../experience.js';
const E=globalThis.SmnmExperience;
test('earthquake explanations distinguish magnitude from observed damage',()=>{
 assert.deepEqual(E.eventModel({category:'earthquakes',metric:'M 6.8'}),{category:'earthquakes',magnitude:6.8,meaning:['mode.earthquakes','mode.quakeLarge']});
 assert.equal(E.eventModel({category:'earthquakes',metric:'—'}).magnitude,null);
 assert.equal(E.eventModel({category:'earthquakes',metric:'M 3.2'}).meaning[1],'mode.quakeSmall');
 assert.equal(E.eventModel({category:'earthquakes',metric:'M 5.2'}).meaning[1],'mode.quakeModerate');
});
test('tsunami alert levels are explained but never inferred',()=>{
 assert.deepEqual(E.eventModel({category:'tsunamis',metric:'WATCH'}).meaning,['mode.tsunamis','mode.watch']);
 assert.deepEqual(E.eventModel({category:'tsunamis',metric:'unknown'}).meaning,['mode.tsunamis']);
});
test('AQI categories use the US index and missing numbers are unavailable',()=>{
 for(const [v,key] of [[0,'aqiGood'],[50,'aqiGood'],[51,'aqiModerate'],[101,'aqiSensitive'],[151,'aqiUnhealthy'],[201,'aqiVery'],[301,'aqiHazard']])assert.equal(E.aqiKey(v),'mode.'+key);
 for(const v of [null,undefined,NaN,-1,'50'])assert.equal(E.aqiKey(v),null);
});
test('unknown event category receives only a generic explanation',()=>{assert.deepEqual(E.eventModel({category:'unknown',metric:'M 7'}),{category:'other',magnitude:null,meaning:['mode.other']});});

test('news bulletin attributes the headline, date and bounded source excerpt',()=>{
 const article={title:'Enchente afeta bairros de Palmas',domain:'Jornal A',language:'pt-BR',seendate:'2026-12-15T12:00:00Z',relatedReports:[{title:'Enchente em Palmas',source:'Jornal B',language:'pt-BR',excerpt:'A prefeitura publicou orientações para os moradores dos bairros afetados.',url:'https://example.org/report'}]};
 const result=E.newsBulletin(article,{region:'Tocantins'});
 assert.match(result.text,/Segundo Jornal A/);assert.match(result.text,/Publicação:/);assert.match(result.text,/Jornal B informa/);assert.match(result.text,/não indica o local exato/);assert.equal(result.limited,false);assert.ok(result.seconds>=20);
});
test('limited bulletin does not invent impacts, dates or translated reporting',()=>{
 const result=E.newsBulletin({title:'Storm reported',domain:'Example',language:'en',seendate:'invalid',relatedReports:[{source:'Outro',language:'pt-BR',excerpt:'Informação não correspondente ao idioma',url:'https://example.org'}]},{language:'pt-BR',conflict:true});
 assert.equal(result.lang,'en');assert.equal(result.limited,true);assert.match(result.text,/insufficient detail/);assert.match(result.text,/not independent confirmation/);assert.doesNotMatch(result.text,/Published:|Informação/);
 assert.equal(E.newsBulletin(null).text,'');
});

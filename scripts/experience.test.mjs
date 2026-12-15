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

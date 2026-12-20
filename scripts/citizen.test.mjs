import test from 'node:test';
import assert from 'node:assert/strict';
import '../citizen.js';
import {collectEditorialNews} from './editorial-news.mjs';
const {diverseEvents,favoriteEvents}=globalThis.SmnmCitizen;
test('diversified events prefer severity without repeating categories',()=>{
 const a={id:'a',category:'fire',severity:'high',timestamp:'2026-12-20T11:00:00Z'};
 const b={id:'b',category:'fire',severity:'medium',timestamp:'2026-12-20T12:00:00Z'};
 const c={id:'c',category:'flood',severity:'low',timestamp:'2026-12-20T10:00:00Z'};
 assert.deepEqual(diverseEvents([b,c,a],2),[a,c]);
});
test('favorite dashboard respects category and distance and does not select everything when empty',()=>{
 const a={category:'fire',lat:1},b={category:'flood',lat:2},c={category:'fire',lat:15};
 assert.deepEqual(favoriteEvents([a,b,c],{regions:[{lat:0}],categories:['fire']},(e,p)=>Math.abs(e.lat-p.lat)*100),[a]);
 assert.deepEqual(favoriteEvents([a,b],{},()=>0),[]);
});
test('editorial collection retains attribution, bounded counts and isolation on failure',async()=>{
 const now=Date.parse('2026-12-20T10:00:00Z');
 const result=await collectEditorialNews(async(url)=>{if(url.includes('gl=US'))throw Error('unavailable');return '<rss></rss>'},(_,language)=>[{language,title:'Fixture',domain:'Source',url:'https://example.org/1',seendate:new Date(now).toISOString()},{language,title:'Old',url:'https://example.org/2',seendate:new Date(now-90000000).toISOString()}],now);
 assert.equal(result.articles.length,8);
 assert.equal(Object.keys(result.status).length,12);
 assert.equal(result.status['science:en'],'rejected');
 assert.ok(result.articles.every(r=>r.domain==='Source'&&!('lat' in r)));
});

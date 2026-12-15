import test from 'node:test';
import assert from 'node:assert/strict';
import {CHANNELS,NEWS_FEEDS,parseVideoFeed,parsePublisherFeed,matchCoverage,collectMediaFeeds,matchEventCoverage,eventLocality} from './media-feeds.mjs';
const now=Date.parse('2026-12-15T12:00:00Z'),date='2026-12-15T10:00:00Z',c=CHANNELS[0];
const videoXml='<feed><entry><yt:videoId>AbCdEf12345</yt:videoId><yt:channelId>'+c.id+'</yt:channelId><title>Enchente atinge bairros de Palmas no Tocantins</title><published>'+date+'</published></entry></feed>';
test('Atom: only recent videos from the configured owner and topic',()=>{const v=parseVideoFeed(videoXml,c,now);assert.equal(v.length,1);assert.equal(v[0].url,'https://www.youtube.com/watch?v=AbCdEf12345');assert.equal(parseVideoFeed(videoXml.replace(c.id,'fake'),c,now).length,0);assert.equal(parseVideoFeed(videoXml.replace(date,'2026-12-01T00:00:00Z'),c,now).length,0);});
test('source RSS: short attributed excerpt and publisher host',()=>{const xml='<rss><item><title>Enchente atinge bairros de Palmas no Tocantins</title><link>https://g1.globo.com/teste</link><pubDate>'+date+'</pubDate><description>Autoridades locais acompanham as condições das chuvas e orientam moradores das áreas atingidas durante a madrugada desta terça-feira no município.</description></item></rss>';const rows=parsePublisherFeed(xml,NEWS_FEEDS[1],now);assert.equal(rows.length,1);assert.ok(rows[0].excerpt.split(/\s+/).length<=18);assert.equal(parsePublisherFeed(xml.replace('g1.globo.com','other.example'),NEWS_FEEDS[1],now).length,0);});
test('automatic match rejects same topic, wrong state, age and language',()=>{const v=parseVideoFeed(videoXml,c,now)[0];const article={title:'Enchente atinge bairros de Palmas no Tocantins',language:'pt-BR',seendate:date,brState:'TO',brStateName:'Tocantins'};assert.equal(matchCoverage(article,[v],now).length,1);assert.equal(matchCoverage(article,[{...v,title:'Enchente atinge bairros de Palmas no Paraná'}],now).length,0);assert.equal(matchCoverage(article,[{...v,title:'Enchente no Tocantins'}],now).length,0);assert.equal(matchCoverage(article,[{...v,published:'2026-12-01T00:00:00Z'}],now).length,0);assert.equal(matchCoverage(article,[{...v,language:'en'}],now).length,0);});
test('source outage does not fabricate rows or fail the full snapshot',async()=>{const r=await collectMediaFeeds(async url=>url.includes(c.id)?videoXml:Promise.reject(Error('offline')),now);assert.equal(r.videos.length,1);assert.equal(r.status[c.name].status,'fulfilled');assert.equal(r.status['BBC News'].status,'rejected');assert.equal(r.news.length,0);});

test('event coverage requires location, topic and compatible publication time',()=>{
 const e={category:'floods',location:'Palmas, Tocantins',timestamp:date};
 const row={title:'Enchente em Palmas atinge bairros',published:date,source:'Jornal',url:'https://example.com/video'};
 assert.equal(matchEventCoverage(e,[row],now).length,1);
 assert.equal(matchEventCoverage(e,[{...row,title:'Incêndio em Palmas'}],now).length,0);
 assert.equal(matchEventCoverage(e,[{...row,title:'Enchente no Tocantins'}],now).length,0);
 assert.equal(matchEventCoverage(e,[{...row,published:'2026-12-14T01:00:00Z'}],now).length,0);
 assert.equal(eventLocality({location:'Pacífico e Alasca'}),null);
});
test('earthquakes require magnitude compatibility, not merely location',()=>{
 const e={category:'earthquakes',location:'10 km NW of Hilo, Hawaii',timestamp:date,metric:'M 5.5'};
 const r={title:'Earthquake magnitude 5.5 near Hilo',published:date};
 assert.equal(matchEventCoverage(e,[r],now).length,1);
 assert.equal(matchEventCoverage(e,[{...r,title:'Earthquake magnitude 4.1 near Hilo'}],now).length,0);
 assert.equal(matchEventCoverage(e,[{...r,title:'Earthquake near Hilo'}],now).length,0);
});

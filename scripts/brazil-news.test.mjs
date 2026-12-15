import test from 'node:test';
import assert from 'node:assert/strict';
import {BRAZIL_STATES,brazilFeedUrl,brazilStateForTitle,classifyBrazilHeadline,selectBrazilNews,loadBrazilNews} from './brazil-news.mjs';
const now = Date.parse('2026-12-15T12:00:00Z');
const row = (title,extra={}) => ({title,domain:'Jornal Local',url:'https://example.com/'+encodeURIComponent(title),language:'pt-BR',seendate:new Date(now-60000).toISOString(),...extra});
test('27 UFs e consultas regionais independentes',()=>{
  assert.equal(Object.keys(BRAZIL_STATES).length,27);
  assert.equal(new Set(Object.keys(BRAZIL_STATES).map(brazilFeedUrl)).size,27);
  assert.match(new URL(brazilFeedUrl('TO')).searchParams.get('q'),/"Tocantins"/);
});
test('não confunde Pará com preposição nem MT com MS',()=>{
  assert.equal(brazilStateForTitle('Alerta para chuvas fortes'),null);
  assert.equal(brazilStateForTitle('Enchente no Pará'),'PA');
  assert.equal(brazilStateForTitle('Enchente em Mato Grosso do Sul'),'MS');
  assert.equal(brazilStateForTitle('Enchente em Mato Grosso'),'MT');
  assert.equal(brazilStateForTitle('Enchentes em Goiás e Tocantins'),null);
});
test('prioriza impacto, descarta notícia comum, duplicata, data antiga e fonte sem localização',()=>{
  const important=row('Enchente deixa desabrigados no Tocantins');
  const result=selectBrazilNews('TO',[row('Acidente em Tocantins'),row('Festa no Tocantins'),important,important,row('Inundação no Pará'),row('Enchente no Tocantins',{seendate:'2026-12-10T00:00:00Z'}),row('Enchente em cidade - Jornal Tocantins',{domain:'Jornal Tocantins'}),row('Tempestade no Tocantins')],now);
  assert.equal(result.length,2);
  assert.equal(result[0].brSignificant,true);
  assert.equal(result[0].brState,'TO');
  assert.equal(classifyBrazilHeadline('Acidente sem grande repercussão'),null);
});
test('limita cinco resultados por UF e não inventa localização municipal',()=>{
  const result=selectBrazilNews('TO',Array.from({length:9},(_,i)=>row('Enchente no Tocantins '+i)),now);
  assert.equal(result.length,5); assert.ok(result.every(x=>!('lat' in x)&&!('lon' in x)));
});
test('falha de um feed não bloqueia os demais; concorrência máxima quatro',async()=>{
  let active=0,max=0;
  const result=await loadBrazilNews(async url=>{
    active++;max=Math.max(max,active);await Promise.resolve();active--;
    if(new URL(url).searchParams.get('q').includes('"Acre"'))throw Error('indisponível');
    return [];
  },now);
  assert.equal(Object.keys(result.status).length,27);assert.equal(result.status.AC,'rejected');assert.equal(result.status.TO,'fulfilled');assert.ok(max<=4);
});

/* Bounded sample of public CAP messages; not worldwide coverage or a safety guarantee. */
(() => {
const rss='https://cap-alerts.s3.amazonaws.com/unfiltered/rss.xml',origin='https://cap-alerts.s3.amazonaws.com';
const lex={
 pt:{heading:'Riscos e avisos oficiais — amostra global',note:'Previsões da cidade estão acima. Esta é uma amostra GLOBAL de mensagens de autoridades, não filtrada pela cidade selecionada; vigência não confirmada. Consulte a fonte local para decisões de segurança.',button:'Consultar amostra global de avisos',loading:'Consultando mensagens CAP recentes…',error:'Fonte de avisos indisponível. Consulte os links oficiais.',empty:'Nenhuma mensagem com prazo informado futuro encontrada nesta amostra. Isso não significa ausência de risco.',sample:'Amostra dos 100 registros recentes: até 16 mensagens temáticas + 4 de cancelamento. Vigência não confirmada: cancelamentos neutros ou fora do recorte podem faltar.',count:'mensagens verificadas',fail:'falhas de consulta',skipped:'consultas não realizadas por limite de tempo',checked:'Consulta',expires:'Prazo informado (vigência não confirmada)',starts:'Início (fuso informado)',issued:'Emissão',certainty:'Certeza informada',severity:'Severidade informada',source:'Abrir mensagem CAP preservada',more:'Área e orientações na fonte original',fog:'Neblina',heat:'Calor extremo / aviso de calor',snow:'Neve / nevasca',tsunami:'Tsunami',unknown:'Não informado'},
 en:{heading:'Risks & official warnings — global sample',note:'City forecasts appear above. This is a GLOBAL sample of authority messages, not filtered to the selected city; current validity is not confirmed. Check your local source for safety decisions.',button:'Check global sample of warnings',loading:'Checking recent CAP messages…',error:'Warning feed unavailable. Check official links.',empty:'No message with a future reported expiry found in this sample. This does not establish absence of risk.',sample:'Sample of 100 recent records: up to 16 topic messages + 4 cancellations. Current validity not confirmed: neutral or outside-window cancellations may be missing.',count:'messages checked',fail:'failed requests',skipped:'queries not attempted due to time limit',checked:'Checked',expires:'Reported expiry (current validity not confirmed)',starts:'Starts (reported zone)',issued:'Issued',certainty:'Reported certainty',severity:'Reported severity',source:'Open preserved CAP message',more:'Area and advice in original source',fog:'Fog',heat:'Extreme heat / heat warning',snow:'Snow / blizzard',tsunami:'Tsunami',unknown:'Not reported'},
 es:{heading:'Riesgos y avisos oficiales — muestra global',note:'Pronósticos de la ciudad arriba. Esta es una muestra GLOBAL de mensajes de autoridades, no filtrada por la ciudad seleccionada; vigencia no confirmada. Consulta la fuente local para decisiones de seguridad.',button:'Consultar muestra global de avisos',loading:'Consultando mensajes CAP recientes…',error:'Fuente no disponible. Consulta enlaces oficiales.',empty:'No hay mensajes con vencimiento informado futuro en esta muestra. Esto no confirma ausencia de riesgo.',sample:'Muestra de 100 registros recientes: hasta 16 mensajes temáticos + 4 de cancelación. Vigencia no confirmada: pueden faltar cancelaciones neutras o fuera del recorte.',count:'mensajes consultados',fail:'consultas fallidas',skipped:'consultas sin efectuar por límite de tiempo',checked:'Consulta',expires:'Vencimiento informado (vigencia no confirmada)',starts:'Inicio (zona informada)',issued:'Emisión',certainty:'Certeza informada',severity:'Severidad informada',source:'Abrir mensaje CAP conservado',more:'Área y consejos en fuente original',fog:'Niebla',heat:'Calor extremo / aviso de calor',snow:'Nieve / ventisca',tsunami:'Tsunami',unknown:'No informado'}
};
const lang=()=>document.documentElement.lang.startsWith('pt')?'pt':document.documentElement.lang.startsWith('es')?'es':'en',T=k=>lex[lang()][k]||k;
const $r=id=>document.getElementById(id);
const child=(node,k)=>Array.from(node?.children||[]).find(x=>x.localName===k);
const kids=(node,k)=>Array.from(node?.children||[]).filter(x=>x.localName===k);
const val=(node,k)=>child(node,k)?.textContent?.trim()||'';
const kind=s=>{const v=String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'');if(/tsunami|津波|海嘯|海啸/i.test(v))return'tsunami';if(/fog|neblina|nevoeiro|niebla|bruma|brouillard|nebel|大雾|浓雾/i.test(v))return'fog';if(/blizzard|snow|neve|nevasca|nieve|ventisca|neige|schnee|暴雪/i.test(v))return'snow';if(/heat|calor|canicule|hitzewelle|高温/i.test(v))return'heat';return null;};
function xml(s){const d=new DOMParser().parseFromString(s,'application/xml');if(d.querySelector('parsererror'))throw Error('XML inválido');return d;}
function canonical(link){
 try{const u=new URL(link);if(u.protocol!=='https:'||!['cap-alerts.s3.amazonaws.com','cap-alerts.s3.us-east-1.amazonaws.com'].includes(u.hostname)||u.search||u.hash||!/^\/[A-Za-z0-9_./-]+\.xml$/.test(u.pathname)||u.pathname.split('/').some(x=>x==='..'||x==='.'))return null;return origin+u.pathname;}catch{return null;}
}
function candidates(doc){
 const all=Array.from(doc.querySelectorAll('item')).slice(0,100),buckets=new Map(),cancellations=[];
 for(const i of all){const title=val(i,'title'),k=kind(title),link=canonical(val(i,'link'));if(link&&/cancel|lift|annul|anulad|retirad|encerrad|解除/i.test(title)&&cancellations.length<4&&!cancellations.some(x=>x.url===link)){cancellations.push({title,k,url:link});}if(k&&link){if(!buckets.has(k))buckets.set(k,[]);const b=buckets.get(k);if(!b.some(x=>x.url===link)&&b.length<4)b.push({title,k,url:link});}}
 return [...new Map([...cancellations,...[...buckets.values()].flat()].map(x=>[x.url,x])).values()];
}
const date=v=>{const n=Date.parse(v);return typeof v==='string'&&/T/.test(v)&&Number.isFinite(n)&&/(Z|[+-]\d\d:\d\d)$/i.test(v)?n:NaN;};
function parseCap(doc, candidate, now){
 const a=doc.documentElement;if(a?.localName!=='alert'||val(a,'status')!=='Actual'||val(a,'scope')!=='Public')return null;
 const sent=val(a,'sent'),stamp=date(sent),type=val(a,'msgType'),id=val(a,'identifier'),sender=val(a,'sender');
 if(!id||!sender||!Number.isFinite(stamp)||stamp>now+300000||!['Alert','Update','Cancel'].includes(type))return null;
 const refs=val(a,'references').split(/\s+/).map(r=>r.split(',')).filter(p=>p.length>=3).map(p=>p[0]+'|'+p[1]);
 const key=sender+'|'+id;if(type==='Cancel')return {key,refs,supersedes:true,items:[]};
 const items=[];
 for(const info of kids(a,'info')){
  const exp=val(info,'expires'),end=date(exp),start=val(info,'onset')||val(info,'effective')||sent;
  if(!Number.isFinite(end)||end<=now||end<stamp)continue;
  const event=val(info,'event')||candidate.title,k=kind(event)||candidate.k;if(!k)continue;
  const areas=kids(info,'area').map(v=>val(v,'areaDesc')).filter(Boolean).join(' · ');
  items.push({k,key,event,headline:val(info,'headline')||event,sender:val(info,'senderName')||sender,sent,exp,start,area:areas,severity:val(info,'severity'),certainty:val(info,'certainty'),description:val(info,'description'),instruction:val(info,'instruction'),url:candidate.url,language:val(info,'language')});
 }
 return {key,refs,supersedes:type==='Update',items};
}
function selectMessages(records,locale){
 const superseded=new Set(records.filter(r=>r.supersedes).flatMap(r=>r.refs));
 const keys=new Set(),out=[];
 for(const row of records){if(superseded.has(row.key)||keys.has(row.key)||!row.items.length)continue;keys.add(row.key);out.push(row.items.find(x=>x.language.toLowerCase().startsWith(locale))||row.items.find(x=>x.language.toLowerCase().startsWith('en'))||row.items[0]);}
 return out;
}
let last=null,running=false;
const text=(tag,content)=>{const e=document.createElement(tag);e.textContent=String(content||'').slice(0,2400);return e;};
function render(){
 if(!$r('wx-alert-title'))return;
 $r('wx-alert-title').textContent=T('heading');$r('wx-alert-note').textContent=T('note');$r('wx-alert-refresh').textContent=T('button');$r('wx-alert-refresh').disabled=running;
 const status=$r('wx-alert-status'),list=$r('wx-alert-list');list.replaceChildren();
 if(running){status.textContent=T('loading');return;}
 if(!last){status.textContent=T('sample');return;}
 if(last.error||(!last.checked&&last.failed)){status.textContent=T('error')+(last.failed?' · '+last.failed+' '+T('fail'):'');return;}
 const now=Date.now(),messages=selectMessages(last.records,lang()).filter(r=>date(r.exp)>now);
 status.textContent=T('sample')+' · '+T('checked')+': '+new Date(last.at).toLocaleString()+' · '+last.checked+' '+T('count')+' · '+last.failed+' '+T('fail')+(last.skipped?' · '+last.skipped+' '+T('skipped'):'');
 if(!messages.length)list.append(text('p',T('empty')));
 for(const row of messages){
  const a=document.createElement('article');a.className='wx-risk-item';
  a.append(text('small',T(row.k)+' · '+row.sender),text('strong',row.headline),text('p',row.area||T('unknown')),
    text('small',T('issued')+': '+row.sent+' · '+T('starts')+': '+row.start+' · '+T('expires')+': '+row.exp),
    text('small',T('severity')+': '+(row.severity||T('unknown'))+' · '+T('certainty')+': '+(row.certainty||T('unknown'))));
  const d=document.createElement('details');d.append(text('summary',T('more')),text('p',row.description||T('unknown')));if(row.instruction)d.append(text('p',row.instruction));a.append(d);
  const l=text('a',T('source'));l.href=row.url;l.target='_blank';l.rel='noopener noreferrer';a.append(l);list.append(a);
 }
}
async function get(url,ms=7000){const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),ms);try{const r=await fetch(url,{signal:ctrl.signal,headers:{Accept:'application/xml,text/xml'}});if(!r.ok)throw Error('HTTP '+r.status);const txt=await r.text();if(txt.length>3000000)throw Error('oversize');return xml(txt);}finally{clearTimeout(timer);}}
async function refresh(){
 if(running)return;running=true;render();
 try{
  const rows=candidates(await get(rss)),records=[];let checked=0,failed=0,attempted=0;const deadline=Date.now()+15000;
  for(let i=0;i<rows.length;i+=4){const remaining=deadline-Date.now();if(remaining<=0)break;const batch=rows.slice(i,i+4);attempted+=batch.length;const result=await Promise.allSettled(batch.map(async row=>parseCap(await get(row.url,Math.min(7000,remaining)),row,Date.now())));for(const r of result){if(r.status==='fulfilled'){checked++;if(r.value)records.push(r.value);}else failed++;}}
  last={records,checked,failed,skipped:rows.length-attempted,at:Date.now()};
 }catch{last={error:true};}
 finally{running=false;render();}
}
function bind(){const b=$r('wx-alert-refresh');if(b)b.onclick=refresh;render();}
window.SmnmRisks={kind,canonical,parseCap,candidates,selectMessages,refresh};window.addEventListener('DOMContentLoaded',bind);window.addEventListener('languagechange',render);
})();

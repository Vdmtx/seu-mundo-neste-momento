const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const storage=()=>({getItem(k){return this[k]},setItem(k,v){this[k]=v},removeItem(k){delete this[k]}});
const base='https://vdmtx.github.io/seu-mundo-neste-momento/',camp='?utm_source=whatsapp&utm_medium=social&utm_campaign=lancamento&utm_content=status';
let localStorage=storage(),sessionStorage=storage();
function page(query){
const hooks={},nodes={},scripts=[];
const get=id=>nodes[id]??={hidden:true,addEventListener(t,f){this[t]=f}};
const w={URL,URLSearchParams,location:new URL(base+query),localStorage,sessionStorage,document:{documentElement:{dataset:{},style:{}},head:{append:n=>scripts.push(n)},body:{append:n=>{}},createElement:()=>({style:{}}),getElementById:get,addEventListener:(k,f)=>hooks[k]=f},addEventListener:(k,f)=>hooks[k]=f,MutationObserver:class {constructor(f){this.f=f} observe(d){d.openNow=()=>{d.open=true;this.f()}}},$:s=>get(s.slice(1))};w.window=w;
vm.createContext(w);vm.runInContext(fs.readFileSync('bootstrap.js','utf8'),w);hooks.DOMContentLoaded();
const code=fs.readFileSync('daily.js','utf8');vm.runInContext(code.slice(code.indexOf('const track='),code.indexOf('const local=')),w);
return {w,get,scripts,click:id=>hooks.click({target:{closest:()=>({id})}})}}
let p=page(camp);p.click('map-pan');assert.equal(p.w.dataLayer.length,1);p.get('analytics-reject').onclick();assert.equal(page(camp).scripts.length,0);
localStorage=storage();p=page(camp);p.get('analytics-accept').onclick();p.w.loadAnalytics();assert.equal(p.scripts.length,1);assert.equal(p.w.location.search,camp);assert.equal(p.w.dataLayer.filter(x=>x[0]==='config').length,1);assert.equal(p.w.dataLayer.find(x=>x[0]==='config')[2].page_location,base+camp);
p.click('map-expand');p.get('map-filters').change();p.get('news-dialog').openNow();p.get('event-dialog').openNow();p.w.smnmTrack('map_marker');p.w.smnmTrack('globe_marker');assert.deepEqual([...p.w.dataLayer].filter(x=>x[0]==='event').map(x=>x[1]),['smnm_map_expand','smnm_map_filter','smnm_news_open','smnm_event_open','smnm_map_marker','smnm_globe_marker']);console.log('PASS consent, campaign, config, six interaction events');
for(const q of ['?teste=1','',camp]){p=page(q);p.click('map-pan');assert.equal(p.scripts.length,0);assert.equal(p.w.dataLayer.length,1)}
const u=new URL(p.w.smnmShareURL('a&b'));assert.equal(u.searchParams.get('event'),'a&b');assert.equal(u.searchParams.get('utm_source'),'smnm');assert.equal(u.searchParams.has('teste'),false);assert.equal(page('?teste=0').scripts.length,1);
console.log('PASS tab isolation, exit, sharing',u.href);

localStorage=storage();sessionStorage=storage();
const shared=new URL(page('?teste=1').w.smnmShareURL('usgs-live-record'));
assert.equal(shared.searchParams.has('teste'),false);
assert.equal(shared.searchParams.get('utm_campaign'),'evento');
sessionStorage=storage();
p=page(shared.search);assert.equal(p.scripts.length,0);
p.get('analytics-accept').onclick();assert.equal(p.w.location.search,shared.search);
assert.equal(p.w.dataLayer.find(x=>x[0]==='config')[2].page_location,shared.href);
p=page(shared.search);assert.equal(p.scripts.length,1);
assert.equal(p.w.dataLayer.find(x=>x[0]==='config')[2].page_location,shared.href);
console.log('PASS shared event attribution before and after consent');

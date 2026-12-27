const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const app=fs.readFileSync('app.js','utf8'),discovery=fs.readFileSync('discovery.js','utf8');
const snippet=(source,start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)+start.length));
const run=(source,sandbox)=>{vm.createContext(sandbox);vm.runInContext(source,sandbox);return sandbox};
test('EONET old record is not an old catalogue check',()=>{
 const now=Date.UTC(2026,11,27,12);
 const ctx=run(snippet(app,'function sourceFreshness(','function tableLast('),{Date:class extends Date{static now(){return now}},refresh:{world:600000},t:(key,args)=>key+JSON.stringify(args||{}),fmtTime:x=>x,timeAgo:x=>x});
 const fresh={id:'eonet',ok:true,checkedAt:new Date(now-600000).toISOString(),publishedAt:new Date(now-35*3600000).toISOString()};
 let result=ctx.sourceFreshness(fresh);assert.equal(result.old,true);assert.equal(result.stale,false);assert.equal(result.recordAgeHours,35);
 result=ctx.sourceFreshness({...fresh,checkedAt:new Date(now-1800000).toISOString()});assert.equal(result.stale,true);assert.equal(result.old,true);
 result=ctx.sourceFreshness({...fresh,publishedAt:null});assert.equal(result.old,false);assert.equal(result.recordAgeHours,null);assert.match(result.text,/eonetEmpty/);
 result=ctx.sourceFreshness({...fresh,ok:false});assert.equal(result.old,undefined);assert.equal(result.stale,false);
});
test('theme updates visible indicator but preserves accessible toggle name',()=>{
 const elements={},node=id=>elements[id]??={setAttribute(k,v){this[k]=v}};
 const ctx=run(snippet(app,'function setTheme(','/* Touch navigation'),{
  $:node,t:x=>x,document:{documentElement:{dataset:{},style:{}},querySelector:()=>null},localStorage:{setItem(){}},applyMapTheme(){},map:null
 });
 ctx.setTheme('dark');assert.equal(node('#theme-button').textContent,'theme.dark · theme.enabled');assert.equal(node('#theme-button')['aria-pressed'],'true');assert.equal(node('#theme-button')['aria-label'],'theme.dark');
 ctx.setTheme('light');assert.equal(node('#theme-button').textContent,'theme.dark · theme.disabled');assert.equal(node('#theme-button')['aria-pressed'],'false');assert.equal(node('#theme-button')['aria-label'],'theme.dark');
});
test('passive spotlight never changes selected-point readout',()=>{
 const nodes={},node=id=>nodes[id]??={style:{}};node('#coordinate-value').textContent='LAT -10.2000° · LON -48.3000°';
 const ctx=run(snippet(app,'function renderSpotlight(','function eventCategoryLabel('),{
  $:node,filteredEvents:()=>[],t:x=>x,severityColors:{low:'#abc'},displayEventTitle:e=>e.title,fmtTime:x=>x,safeUrl:x=>x,openEventDetail(){},showPlainSpot(){},renderCoordinate(){assert.fail('Passive highlight changed map point')}
 });
 ctx.renderSpotlight({title:'Distant',lat:40,lon:140,location:'Distant',summary:'',metric:'',severity:'low',source:'USGS',timestamp:'2026-12-27',url:'https://example.test'});
 assert.equal(node('#spot-coordinates').textContent,'40.00, 140.00');assert.equal(node('#coordinate-value').textContent,'LAT -10.2000° · LON -48.3000°');
});
test('home selection is counted only on manual valid selection, not restore',()=>{
 const calls=[],ctx=run(snippet(discovery,'function chooseHomePlace(','function clearHomePlace('),{
  SmnmDiscovery:{savedPlace:p=>p?.kind?p:null},discoveryReference:null,discoveryLocationSerial:0,HOME_KEY:'home',localStorage:{setItem(){}},$:()=>({}),discoveryPlaceName:()=>'',renderHomeNews(){},refreshHomeWeather(){},focusCoordinate(){},discoveryNearbyRender(){},window:{dispatchEvent(){}},Event:class{},smnmTrack:key=>calls.push(key)
 });
 assert.equal(ctx.chooseHomePlace(null),false);
 ctx.chooseHomePlace({kind:'city'},{persist:false});ctx.chooseHomePlace({kind:'municipality'});ctx.chooseHomePlace({kind:'region'});
 assert.deepEqual(calls,['city_selected','place_selected']);
});
test('copy analytics only after clipboard resolves; denied/cancelled not counted',async()=>{
 const keys=[],nodes={'#event-share-url':{href:'https://example.test/?event=x'},'#event-share-status':{}};
 let allow=true;const navigator={clipboard:{writeText:async()=>{if(!allow)throw Error('denied')}}};
 const ctx=run(snippet(app,'async function copySelectedEventLink(','let globe, map'),{
  $:id=>nodes[id],shareDialogEvent:{id:'x',title:'Test',location:'',metric:'',source:'USGS'},navigator,smnmTrack:key=>keys.push(key),t:x=>x,selectDisplayedShareURL(){},smnmShareURL:()=>nodes['#event-share-url'].href,displayEventTitle:e=>e.title,fmtTime:x=>x
 });
 await ctx.copySelectedEventLink();assert.deepEqual(keys,['share_copied']);
 allow=false;await ctx.copySelectedEventLink();assert.equal(keys.length,1);assert.equal(nodes['#event-share-status'].textContent,'eventDetail.copyManual');
 await ctx.shareSelectedEvent();assert.equal(keys.length,1);
 allow=true;await ctx.shareSelectedEvent();assert.deepEqual(keys,['share_copied','share_copied']);
 navigator.share=async()=>{throw {name:'AbortError'}};await ctx.shareSelectedEvent();assert.equal(keys.length,2);
});

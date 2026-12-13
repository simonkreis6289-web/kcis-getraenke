const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{parseHTML}=require('linkedom'),{spawnSync}=require('node:child_process');
const read=file=>fs.readFileSync(file,'utf8'),key='kcis_main_display_percent_v1';
function fixture({saved='130',blocked=false,application='main'}={}){
 const {document,window}=parseHTML(read('getraenke-abrechnung.html')),storage=new Map([[key,saved]]),writes=[],resize=[];
 document.documentElement.dataset.kcApplication=application;
 const c={document,innerWidth:1280,innerHeight:800,Event:window.Event,MutationObserver:class{observe(){}},addEventListener:(name,fn)=>{if(name==='resize')resize.push(fn);},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>writes.push([k,v]),removeItem:k=>{if(blocked)throw Error('Storage disabled');storage.delete(k);}}};c.window=c;vm.createContext(c);vm.runInContext(read('js/app-layout.js'),c);
 return {document,c,storage,writes};
}
test('removed percentage preference is discarded and cannot change the layout',()=>{
 for(const saved of ['80','100','130','180','bad']){
  const a=fixture({saved});assert.equal(a.storage.has(key),false);assert.equal(a.writes.length,0);
  assert.equal(a.document.documentElement.style.getPropertyValue('--app-display-scale'),undefined);
  assert.equal(a.document.getElementById('app-display-size'),null);
  assert.equal(a.document.documentElement.dataset.appWidth,'wide');
 }
});
test('blocked storage does not prevent the fixed layout',()=>{
 const a=fixture({blocked:true});assert.equal(a.document.documentElement.dataset.appWidth,'wide');assert.equal(a.writes.length,0);
});
test('main-app fixed layout remains isolated from dashboard and stations',()=>{
 const a=fixture({application:'dashboard'});assert.equal(a.storage.get(key),'130');
 for(const file of ['dashboard.html','dashboard-compat.html','getraenkestation.html','wurfstation.html'])assert.doesNotMatch(read(file),/(?:js|css)\/app-layout\./);
 assert.doesNotMatch(read('js/app-layout.js'),/firestore|persistState|dashboardSettings|setFirestoreState/i);
 const html=read('getraenke-abrechnung.html');assert.doesNotMatch(html,/app-display-(?:size|percent|reset|settings)/);
 assert.doesNotMatch(read('css/app-layout.css'),/\bzoom\s*:/);
 assert.match(html,/width=device-width, initial-scale=1\.0"/);
});
const command=process.env.CHROMIUM_PATH||['google-chrome','chromium','chromium-browser'].find(cmd=>spawnSync(cmd,['--version'],{timeout:5000}).status===0);
const chromium=command&&(path.isAbsolute(command)?command:(process.env.PATH||'').split(path.delimiter).map(dir=>path.join(dir,command)).find(file=>fs.existsSync(file)));
let pw;try{pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');}catch{}
test('real browser: fixed sizes, touch targets, responsive booking/game tables and popups across phone, tablet and desktop widths',{skip:(!chromium||!pw)&&'Working Chromium and Playwright required',timeout:180000},async()=>{
 const {populated,isolated}=require('./helpers/app-display-fixture.cjs'),html=isolated(await populated());
 const server=require('node:http').createServer((req,res)=>{res.setHeader('content-type','text/html');res.end(html);});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
 browser=await pw.chromium.launch({executablePath:chromium,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const page=await browser.newPage();await page.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:')?route.continue():route.abort());
 const errors=[];page.on('pageerror',error=>errors.push(error.message));await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});
 for(const [width,height] of [[360,800],[390,844],[844,390],[800,1280],[1280,800],[1366,768],[1920,1080],[2000,1200]]){
  await page.setViewportSize({width,height});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await page.evaluate(()=>window.displaySample('settings'));
  for(const view of ['settings','drinks','penalties','boerse','tausend','poker','ansagen','haushoch','haustief']){
   await page.evaluate(value=>window.displaySample(value),view);
   const failures=await page.evaluate(()=>{
    const out=[];for(const el of document.querySelectorAll('body *')){
     const style=getComputedStyle(el),rect=el.getBoundingClientRect();
     if(!rect.width||!rect.height||style.display==='none'||style.visibility==='hidden'||el.closest('.side-nav,.kc-fixed-table-header,[data-content-measure],.club-editor-measure'))continue;
     const scroller=el.parentElement?.closest('.drinks-table-wrap'),nativeScroll=scroller&&scroller.scrollWidth>scroller.clientWidth+1&&getComputedStyle(scroller).overflowX==='auto';
     if((rect.right>innerWidth+2||rect.left < -2)&&!nativeScroll)out.push((el.id||el.className||el.tagName)+' outside viewport');
     if(el.matches('.quick-penalty-bar button,.kc-admin-tab,.game-input-panel .gi-throw,.header-menu-button,.counter-btn,#app-display-size,#app-display-reset')&&(rect.width<43.5||rect.height<43.5))out.push((el.id||el.className)+' touch target '+rect.width+'x'+rect.height);
    }return out.slice(0,12);
   });
   assert.deepEqual(failures,[],`${width}x${height}, fixed, ${view}`);
  }
  await page.evaluate(()=>{window.displaySample('settings');document.getElementById('drink-modal').classList.remove('hidden');});
  const fits=await page.locator('#drink-modal .modal').evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1&&el.scrollWidth<=el.clientWidth+1;});
  assert(fits,`popup ${width}x${height} fixed`);
 }
 await page.setViewportSize({width:2600,height:1000});
 await page.evaluate(()=>{
  const table=document.getElementById('drinks-header').closest('table');
  for(const row of table.rows)while(row.cells.length>3)row.lastElementChild.remove();
  const body=document.getElementById('drinks-body'),row=body.firstElementChild;
  for(let i=0;i<16;i++)body.append(row.cloneNode(true));
 });
 {
  await page.evaluate(()=>{window.displaySample('drinks');const head=document.getElementById('drinks-header');window.scrollTo(0,scrollY+head.getBoundingClientRect().top+100);});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const pin=await page.evaluate(()=>{
   const layer=[...document.querySelectorAll('.kc-fixed-table-header')].find(el=>!el.hidden&&getComputedStyle(el).display!=='none');
   if(!layer)return {missing:true,mode:document.documentElement.dataset.appWidth,scale:document.documentElement.style.getPropertyValue('--app-display-scale'),scroll:scrollY,heading:document.getElementById('drinks-header').getBoundingClientRect().toJSON()};
   const actual=layer.getBoundingClientRect(),wrap=document.querySelector('#tab-getraenke-uebersicht .drinks-table-wrap').getBoundingClientRect();
   return {left:actual.left,expected:wrap.left+1,width:actual.width,expectedWidth:wrap.width-2};
  });
  assert(pin&&!pin.missing,'pinned booking header appears without app scaling '+JSON.stringify(pin));assert(Math.abs(pin.left-pin.expected)<2,JSON.stringify(pin));assert(Math.abs(pin.width-pin.expectedWidth)<4,JSON.stringify(pin));
 }
 await page.evaluate(()=>window.scrollTo(0,0));
 await page.evaluate(()=>localStorage.setItem('kcis_main_display_percent_v1','135'));
 await page.reload({waitUntil:'domcontentloaded'});
 assert.equal(await page.locator('#app-display-size').count(),0);
 assert.equal(await page.evaluate(()=>localStorage.getItem('kcis_main_display_percent_v1')),null);
 assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).zoom),'1');
 assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});

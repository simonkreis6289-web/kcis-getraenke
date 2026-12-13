const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {parseHTML}=require('linkedom');
function app(width=1722,height=1033,saved='130') {
 const {document,window}=parseHTML(fs.readFileSync('getraenke-abrechnung.html','utf8')),storage=new Map([['kcis_main_display_percent_v1',saved]]);
 const context={document,innerWidth:width,innerHeight:height,Event:window.Event,MutationObserver:class{observe(){}},localStorage:{removeItem:key=>storage.delete(key)},addEventListener(){}};
 context.window=context;vm.runInNewContext(fs.readFileSync('js/app-layout.js','utf8'),context);
 return {document,storage};
}
test('viewport breakpoints are independent of every retired percentage preference',()=>{
 for(const saved of ['80','100','130','180']){
  const a=app(1722,1033,saved);assert.equal(a.document.documentElement.dataset.appWidth,'wide');
  assert.equal(a.document.documentElement.style.getPropertyValue('--app-display-scale'),undefined);assert.equal(a.storage.size,0);
 }
 assert.equal(app(1033,1722).document.documentElement.dataset.appWidth,'compact');
 assert.equal(app(360,800).document.documentElement.dataset.appWidth,'phone');
});
const executable=process.env.CHROMIUM_PATH;
test('fixed tablet controls have identical sizes in mobile, desktop and standalone-like browser contexts',{skip:!executable&&'Working Chromium required',timeout:30000},async()=>{
 const {isolated}=require('./helpers/app-display-fixture.cjs');
 const browser=await require('playwright').chromium.launch({executablePath:executable,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const sizes=[];
  for(const mobile of [false,true]){
   const page=await browser.newPage({viewport:{width:1722,height:1033},deviceScaleFactor:1200/1033,isMobile:mobile,hasTouch:true});
   await page.route('**/*',r=>r.abort());await page.setContent(isolated(fs.readFileSync('getraenke-abrechnung.html','utf8')));
   await page.evaluate(()=>{document.getElementById('app').style.display='block';displaySample('settings');});
   sizes.push(await page.locator('.header-menu-button').evaluate(el=>({height:el.getBoundingClientRect().height,zoom:getComputedStyle(document.documentElement).zoom})));
   assert.equal(await page.locator('#app-display-size').count(),0);await page.close();
  }
  assert.deepEqual(sizes[0],sizes[1]);assert.equal(sizes[0].zoom,'1');assert(sizes[0].height>=56);
 }finally{await browser.close();}
});

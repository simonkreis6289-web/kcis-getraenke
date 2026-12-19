const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),{isolated}=require('./helpers/app-display-fixture.cjs');
const css=read('css/app-readability.css'),raw=read('getraenke-abrechnung.html');
test('statistics button sizing is scoped to the main app and its versioned stylesheet',()=>{
 assert(css.includes('html[data-kc-application="main"] #tab-strafen-statistik .stats-menu > button'));
 for(const f of ['getraenke-abrechnung.html','sw.js'])assert(read(f).includes('css/app-readability.css?v=20261219-v411'));
 for(const f of ['dashboard.html','dashboard-compat.html','wurfstation.html','getraenkestation.html'])assert(!read(f).includes('app-readability.css'));
});
test('all five statistics tabs are readable at 1033 dp, retain switching and fit narrower screens',{skip:!process.env.CHROMIUM_PATH},async()=>{
 const browser=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage({viewport:{width:1033,height:690}});
  await page.route('**/*',r=>r.abort());await page.setContent(isolated(raw));
  await page.addScriptTag({content:'window.ACTIVE_CLUB=null;'+read('js/period-statistics-app.js')});
  await page.evaluate(()=>{document.getElementById('app').style.display='block';for(const panel of document.querySelectorAll('.main-panel'))panel.classList.add('hidden');document.getElementById('main-auswertung').classList.remove('hidden');document.getElementById('tab-strafen-statistik').classList.remove('hidden');document.getElementById('tab-logbuch').classList.add('hidden');});
  const tabs=page.locator('#tab-strafen-statistik .stats-menu > button');
  const keys=['current','period','penalties','throws','games'];
  assert.equal(await tabs.count(),5);
  for(const [width,height] of [[1033,690],[1722,950],[740,850],[390,780]]){
   await page.setViewportSize({width,height});
   const items=await tabs.evaluateAll(nodes=>nodes.map(e=>{const r=e.getBoundingClientRect();return {w:r.width,h:r.height,left:r.left,right:r.right,top:r.top,font:parseFloat(getComputedStyle(e).fontSize),overflow:e.scrollWidth-e.clientWidth,vertical:e.scrollHeight-e.clientHeight};}));
   assert(items.every(e=>e.font>=(width>760?20:18)&&e.w>=44&&e.h>=54&&e.left>=-1&&e.right<=width+1&&e.overflow<=1&&e.vertical<=1),JSON.stringify({width,items}));
   if(width>=1033)assert(items.every(e=>Math.abs(e.top-items[0].top)<1),'all five tabs share one row');
   for(const key of keys){
    await page.locator('[data-stats-tab="'+key+'"]').click();
    assert.equal(await page.locator('[data-stats-tab="'+key+'"]').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('.stats-menu > button[aria-pressed="true"]').count(),1);
    for(const k of keys)assert.equal(await page.locator('#'+k+'-statistics-panel').evaluate(e=>e.hidden),k!==key);
    const actions=await page.locator('#tab-strafen-statistik :is(.primary-btn,.secondary-btn,.stats-select-button):visible').evaluateAll(nodes=>nodes.map(e=>{const r=e.getBoundingClientRect();return {label:e.textContent,font:parseFloat(getComputedStyle(e).fontSize),height:r.height,overflow:e.scrollWidth-e.clientWidth};}));
    assert(actions.every(e=>e.font>=(width>480?18:16)&&e.height>=48&&e.overflow<=1),JSON.stringify({width,key,actions}));
   }
   await page.locator('[data-stats-tab="current"]').click();
   if(process.env.TABLET_SCREENSHOT_DIR&&width===1033){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.TABLET_SCREENSHOT_DIR,'v411-statistics-buttons.png')});}
  }
 }finally{await browser.close();}
});

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {isolated}=require('./helpers/app-display-fixture.cjs');
const read=file=>fs.readFileSync(file,'utf8');

test('attendance and arrival dialog sizing is main-app-only and versioned for offline updates',()=>{
 const html=read('getraenke-abrechnung.html'),sw=read('sw.js');
 for(const asset of ['css/app-readability.css','js/main-release.js']){
  const reference=html.match(new RegExp(asset.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\?v=[0-9]+-v[0-9]+'))?.[0];
  assert(reference);assert(sw.includes('./'+reference));
 }
 const release=read('js/main-release.js').match(/version: '[0-9]+-([0-9]+)'/)[1];
 assert(sw.includes("kcis-cache-v"+release+"'"));
 for(const file of ['dashboard.html','dashboard-compat.html','wurfstation.html','getraenkestation.html'])assert(!read(file).includes('app-readability.css'));
});

test('attendance and arrival are large, responsive and usable with the real dialog handlers',{skip:!process.env.CHROMIUM_PATH&&'Working Chromium required',timeout:120000},async()=>{
 const browser=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage();
  await page.route('**/*',r=>r.abort());
  await page.setContent(isolated(read('getraenke-abrechnung.html')));
  // Exercise the existing handlers with local sample data only; never book or sync.
  await page.addScriptTag({content:"var persons=[{name:'Alexander Mustermann'}],arrivalEditPerson=null; function getNowTimeString(){return '19:30';}\n"+read('js/persons.js')});
  await page.evaluate(()=>displaySample('attendance'));
  const box=id=>page.locator(id+' .modal');
  const fit=async id=>{
   const layout=await box(id).evaluate(el=>{
    const r=el.getBoundingClientRect();
    return {width:r.width,height:r.height,fits:r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,overflow:el.scrollWidth-el.clientWidth,title:parseFloat(getComputedStyle(el.querySelector('h3')).fontSize),subtitle:parseFloat(getComputedStyle(el.querySelector('.modal-sub')).fontSize)};
   });
   assert(layout.fits&&layout.overflow<=1,JSON.stringify(layout));
   assert(layout.title>=27&&layout.subtitle>=19,JSON.stringify(layout));
   return layout;
  };
  const measure=selector=>page.locator(selector).evaluateAll(els=>els.map(el=>({height:el.getBoundingClientRect().height,font:parseFloat(getComputedStyle(el).fontSize),overflow:el.scrollWidth-el.clientWidth})));
  for(const [width,height] of [[1033,690],[1033,1722],[844,390],[390,844]]){
   await page.setViewportSize({width,height});
   await page.evaluate(()=>openAttendanceStatusModal(persons[0]));
   const status=await fit('#attendance-status-modal');
   const choices=await measure('#attendance-status-modal .attendance-choice');
   const buttons=await measure('#attendance-status-modal .modal-btns button');
   assert.equal(choices.length,4);
   assert(choices.every(c=>c.height>=(width>560?136:76)&&c.font>=(width>560?23:19)&&c.overflow<=1),JSON.stringify(choices));
   assert(buttons.every(c=>c.height>=54&&c.font>=20));
   if(width===1033){
    assert.equal(status.width,740);
    const rects=await page.locator('#attendance-status-modal .attendance-choice').evaluateAll(nodes=>nodes.map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y]}));
    assert(rects[0][1]===rects[1][1]&&rects[2][1]===rects[3][1]&&rects[0][1]<rects[2][1]);
   }
   if(process.env.TABLET_SCREENSHOT_DIR&&width===1033&&height===690){
    fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});
    await page.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v404-status.png'});
   }
   await page.locator('#attendance-status-modal .present').click();
   assert(await page.locator('#attendance-status-modal').isHidden());
   assert(await page.locator('#arrival-modal').isVisible());
   assert.equal(await page.locator('#arrival-modal-sub').textContent(),'Alexander Mustermann ist angekommen.');
   const arrival=await fit('#arrival-modal');
   if(width===1033)assert.equal(arrival.width,660);
   assert(await page.locator('#arrival-now-check').isChecked());
   const checkbox=await page.locator('#arrival-now-check').boundingBox();
   assert(checkbox.width>=32&&checkbox.height>=32);
   assert(await page.locator('#arrival-time-row').isHidden());
   const arrivalButtons=await measure('#arrival-modal .modal-btns button');
   assert(arrivalButtons.every(c=>c.height>=54&&c.font>=20));
   if(process.env.TABLET_SCREENSHOT_DIR&&width===1033&&height===690)await page.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v404-arrival.png'});
   await page.locator('#arrival-modal .modal-check').click();
   assert(await page.locator('#arrival-time-input').isVisible());
   assert.equal(await page.locator('#arrival-time-input').inputValue(),'19:30');
   await page.locator('#arrival-time-input').fill('18:45');
   assert.equal(await page.locator('#arrival-time-input').inputValue(),'18:45');
   await fit('#arrival-modal');
   if(process.env.TABLET_SCREENSHOT_DIR&&width===1033&&height===690)await page.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v404-arrival-manual.png'});
   await page.locator('#arrival-modal .modal-cancel').click();
   assert(await page.locator('#arrival-modal').isHidden());
   await page.evaluate(()=>openAttendanceStatusModal(persons[0]));
   await page.locator('#attendance-status-modal .modal-cancel').click();
   assert(await page.locator('#attendance-status-modal').isHidden());
  }
 }finally{await browser.close();}
});

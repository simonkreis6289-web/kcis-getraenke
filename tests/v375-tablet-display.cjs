const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const command=process.env.CHROMIUM_PATH||['google-chrome','chromium','chromium-browser'].find(cmd=>spawnSync(cmd,['--version'],{timeout:5000}).status===0),executable=command&&(path.isAbsolute(command)?command:(process.env.PATH||'').split(path.delimiter).map(dir=>path.join(dir,command)).find(file=>fs.existsSync(file)));
test('main-app defaults are readable at 100%; attendance, seating, Lotterie, bookings and popup grids fit at 80/100/130/180%',{skip:!executable&&'Working Chromium required',timeout:240000},async()=>{
 const html=require('./helpers/app-display-fixture.cjs').isolated(await require('./helpers/tablet-display-fixture.cjs').populated(16)),browser=await require('playwright').chromium.launch({executablePath:executable,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 const page=await browser.newPage();await page.route('**/*',r=>r.abort());const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setContent(html,{waitUntil:'domcontentloaded'});const failures=new Map();
 for(const [width,height]of [[360,800],[844,390],[800,1280],[1280,800],[1366,768],[1600,960],[1722,1033],[1033,1722],[2000,1200]])for(const percent of [80,100,130,180]){
  await page.setViewportSize({width,height});await page.evaluate(value=>{const el=document.getElementById('app-display-size');el.value=value;el.dispatchEvent(new Event('input'));},String(percent));
  for(const view of ['attendance','seating','penalties','drinks','lotterie','settings','boerse','tausend','poker','ansagen','haushoch','haustief']){
   await page.evaluate(v=>displaySample(v),view);
   const issues=await page.evaluate(()=>{
    const out=[];for(const el of document.querySelectorAll('body *')){
     const r=el.getBoundingClientRect(),css=getComputedStyle(el);if(!r.width||!r.height||css.visibility==='hidden'||el.closest('.side-nav,.kc-fixed-table-header,[data-content-measure],.club-editor-measure'))continue;
     const scroller=el.parentElement?.closest('.drinks-table-wrap'),nativeScroll=scroller&&scroller.scrollWidth>scroller.clientWidth+1&&getComputedStyle(scroller).overflowX==='auto';
     if((r.left < -2 || r.right>innerWidth+2)&&!nativeScroll)out.push((el.id||el.className||el.tagName)+' outside viewport');
     if(el.matches('.counter,.seat-pool-person,.seating-chair,.person-card,.game-cell-btn')&&el.scrollWidth>el.clientWidth+2)out.push((el.id||el.className)+' content clipped');
     if(el.matches('.counter')){const nodes=[...el.children].map(c=>c.getBoundingClientRect());for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++)if(Math.min(nodes[i].right,nodes[j].right)-Math.max(nodes[i].left,nodes[j].left)>1&&Math.min(nodes[i].bottom,nodes[j].bottom)-Math.max(nodes[i].top,nodes[j].top)>1)out.push('counter overlap');}
     if(el.matches('.counter-btn,.seat-pool-person,.seating-chair,.game-cell-btn,.quick-penalty-bar button')&&(r.width<43.5||r.height<43.5))out.push('small touch target '+el.className);
    }return out.slice(0,12);
   });for(const issue of issues)if(!failures.has(view+': '+issue))failures.set(view+': '+issue,`${width}x${height} ${percent}% ${view}: ${issue}`);
  }
  await page.evaluate(()=>displaySample('settings'));
  for(const id of ['round-modal','lotterie-throw-modal','drink-modal','free-strafe-modal','tiberius-throw-modal','quick-penalty-modal','table-assignment-modal','member-profile-modal']){
   const exists=await page.locator('#'+id).count();if(!exists)continue;
   await page.evaluate(id=>document.getElementById(id).classList.remove('hidden'),id);
   const popup=await page.locator('#'+id+' .modal').evaluate(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,scroll:el.scrollWidth,width:el.clientWidth};});
   if(!(popup.left>=-1&&popup.right<=width+1&&popup.top>=-1&&popup.bottom<=height+1&&popup.scroll<=popup.width+2)&&!failures.has(id))failures.set(id,`${id} ${width}x${height} ${percent}% `+JSON.stringify(popup));
   const overlaps=await page.locator('#'+id+' .counter').evaluateAll(nodes=>nodes.some(node=>{const parts=[...node.children].map(el=>el.getBoundingClientRect());return parts.some((a,i)=>parts.slice(i+1).some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1));}));if(overlaps&&!failures.has(id+' overlap'))failures.set(id+' overlap',id+' popup counters overlap');
   await page.evaluate(id=>document.getElementById(id).classList.add('hidden'),id);
  }
 }
 assert.deepEqual([...failures.values()],[]);
 await page.setViewportSize({width:2000,height:1200});await page.evaluate(()=>{const el=document.getElementById('app-display-size');el.value='100';el.dispatchEvent(new Event('input'));displaySample('attendance');});
 assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).fontSize),'20px');assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).zoom),'1');
 assert(await page.locator('.person-name').first().evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=20));
 await page.evaluate(()=>displaySample('seating'));assert(await page.locator('.seat-plan-name').first().evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=20));assert(await page.locator('.seating-chair').first().evaluate(el=>el.getBoundingClientRect().height>=76));
 await page.evaluate(()=>displaySample('penalties'));assert.equal(await page.locator('#strafen-header').evaluate(el=>el.closest('table').dataset.appReflow),'false','booking tables preserve their original single-row matrix');
 await page.evaluate(()=>displaySample('lotterie'));assert.equal(await page.locator('#lotterie-board table').getAttribute('data-app-reflow'),'false');assert.equal(await page.locator('#lotterie-board tbody tr').count(),15);
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
test('popup headings fit with a wider fallback font at maximum display size',{skip:!executable&&'Working Chromium required',timeout:30000},async()=>{
 const html=require('./helpers/app-display-fixture.cjs').isolated(fs.readFileSync('getraenke-abrechnung.html','utf8')),browser=await require('playwright').chromium.launch({executablePath:executable,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 const page=await browser.newPage({viewport:{width:360,height:800}});await page.route('**/*',r=>r.abort());await page.setContent(html,{waitUntil:'domcontentloaded'});
 await page.evaluate(()=>{const el=document.getElementById('app-display-size');el.value='180';el.dispatchEvent(new Event('input'));document.getElementById('drink-modal').classList.remove('hidden');document.querySelector('#drink-modal h3').style.fontFamily='monospace';});
 const sizes=await page.locator('#drink-modal .modal').evaluate(el=>({dialog:[el.scrollWidth,el.clientWidth],heading:[el.querySelector('h3').scrollWidth,el.querySelector('h3').clientWidth]}));
 assert(sizes.dialog[0]<=sizes.dialog[1]+1&&sizes.heading[0]<=sizes.heading[1]+1,JSON.stringify(sizes));
 }finally{await browser.close();}
});

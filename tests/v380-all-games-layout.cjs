const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const executable=process.env.CHROMIUM_PATH;
test('all catalog games and their actual throw dialogs use fixed tablet sizes through real CSS requests and an installed service worker',{skip:!executable&&'Working Chromium required',timeout:240000},async()=>{
 const raw=process.env.KC_ALL_GAMES_FIXTURE?fs.readFileSync(process.env.KC_ALL_GAMES_FIXTURE,'utf8'):await require('./helpers/all-games-tablet-fixture.cjs').populated(8);
 const html=require('./helpers/app-display-fixture.cjs').isolated(raw,{linkedStyles:true});
 const root=path.resolve('.'),requests=[],server=require('node:http').createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(pathname==='/'||pathname==='/getraenke-abrechnung.html'){res.setHeader('content-type','text/html; charset=utf-8');res.end(html);return;}
  const file=path.resolve(root,'.'+decodeURIComponent(pathname));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.statusCode=404;res.end();return;}
  res.setHeader('content-type',file.endsWith('.css')?'text/css':file.endsWith('.js')?'text/javascript':'application/octet-stream');res.end(fs.readFileSync(file));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await require('playwright').chromium.launch({executablePath:executable,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage({viewport:{width:1722,height:950},isMobile:true,hasTouch:true,deviceScaleFactor:1200/1033});
  await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  page.on('response',r=>{if(r.url().includes('/css/app-layout.css'))requests.push({status:r.status(),url:r.url()});});
  await page.goto(origin+'/getraenke-abrechnung.html',{waitUntil:'load'});
  await page.evaluate(async()=>{
   localStorage.setItem('kcis_main_display_percent_v1','130');
   const old=await caches.open('kcis-cache-v379');await old.put('css/app-display.css?v=20261213-v379',new Response('html{zoom:.5}'));
   await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready;
  });
  await page.reload({waitUntil:'load'});
  assert(requests.length>0&&requests.every(r=>r.status===200),JSON.stringify(requests));
  assert.equal(await page.evaluate(()=>localStorage.getItem('kcis_main_display_percent_v1')),null);
  assert.equal(await page.locator('#app-display-size').count(),0);
  const keys=await page.locator('body').evaluate(el=>JSON.parse(el.dataset.tabletGames));
  assert(keys.length>=41,'every game from the real catalog is populated');
  const failures=[];
  for(const [width,height]of [[1722,950],[1280,800],[1033,1722]]){
   await page.setViewportSize({width,height});
   for(const key of keys){
    await page.evaluate(key=>displaySample(key),key);
    const issues=await page.locator('#tab-'+key).evaluate(view=>{
     const out=[];for(const el of view.querySelectorAll('*')){
      const r=el.getBoundingClientRect(),css=getComputedStyle(el);if(!r.width||!r.height||css.visibility==='hidden')continue;
      if(r.left < -2||r.right>innerWidth+2){
       let scroll=false;for(let p=el.parentElement;p&&p!==view;p=p.parentElement){const s=getComputedStyle(p);if(['auto','scroll'].includes(s.overflowX)&&p.scrollWidth>p.clientWidth+1){scroll=true;break;}}
       if(!scroll)out.push((el.id||el.className||el.tagName)+' outside viewport');
      }
      if(el.matches('.game-input-panel .gi-throw')&&(r.width<43.5||r.height<79.5))out.push('small throw button');
     }
     return out.slice(0,8);
    });
    for(const issue of issues)failures.push(width+'x'+height+' '+key+': '+issue);
   }
   for(const key of ['haushoch','haustief']){
    await page.evaluate(k=>displaySample(k),key);
    const sizes=await page.locator('#tab-'+key).evaluate(view=>({name:parseFloat(getComputedStyle(view.querySelector('.haus-player')).fontSize),digit:parseFloat(getComputedStyle(view.querySelector('.haus-slot')).fontSize),height:view.querySelector('.haus-slot').getBoundingClientRect().height}));
    assert(sizes.name>=22&&sizes.digit>=36&&sizes.height>=80,JSON.stringify(sizes));
   }
   const popups=await page.locator('[data-sample-popup]').evaluateAll(nodes=>nodes.map(el=>el.id));
   assert(popups.length>=6);
   for(const id of popups){
    await page.evaluate(id=>{displaySample('haushoch');document.getElementById(id).classList.remove('hidden')},id);
    const sizes=await page.locator('#'+id+' .game-throw-dialog-card').evaluate(el=>{const r=el.getBoundingClientRect();return {width:r.width,left:r.left,right:r.right,top:r.top,bottom:r.bottom,overflow:el.scrollWidth-el.clientWidth,font:parseFloat(getComputedStyle(el.querySelector('h3')).fontSize),buttons:[...el.querySelectorAll('.game-pinpad-numbers .gi-throw')].map(b=>b.getBoundingClientRect().height)}});
    assert(sizes.width>=859&&sizes.left>=0&&sizes.right<=width+1&&sizes.top>=0&&sizes.bottom<=height+1&&sizes.overflow<=1&&sizes.font>=34&&sizes.buttons.every(h=>h>=104),id+' '+JSON.stringify(sizes));
    await page.evaluate(id=>document.getElementById(id).classList.add('hidden'),id);
   }
  }
  assert.deepEqual([...new Set(failures)],[]);
  if(process.env.TABLET_SCREENSHOT_DIR){
   fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await page.setViewportSize({width:1722,height:950});
   for(const key of keys){await page.evaluate(k=>displaySample(k),key);await page.screenshot({path:path.join(process.env.TABLET_SCREENSHOT_DIR,'game-'+key+'.png')});}
   for(const key of ['haushoch','haustief']){await page.evaluate(k=>{displaySample(k);document.getElementById('sample-popup-'+k).classList.remove('hidden')},key);await page.screenshot({path:path.join(process.env.TABLET_SCREENSHOT_DIR,'popup-'+key+'.png')});await page.evaluate(k=>document.getElementById('sample-popup-'+k).classList.add('hidden'),key);}
  }
 }finally{await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});

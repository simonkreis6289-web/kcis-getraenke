const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(p,'utf8');
test('tablet workspace is main-app-only and contains no business or scaling operations',()=>{
 for(const file of ['dashboard.html','dashboard-compat.html','getraenkestation.html','wurfstation.html'])assert(!read(file).includes('tablet-workspace'));
 assert(!/firestore|persistState|saveToFirestore|localStorage|\.zoom\b|\.scale\b/.test(read('js/tablet-workspace.js')));
 assert(read('getraenke-abrechnung.html').includes('css/tablet-workspace.css'));
});
test('all tablet workspaces, game preparations and action bars fit at reference size and simulated 80–130 percent browser zoom',{skip:!process.env.CHROMIUM_PATH&&'Working Chromium required',timeout:420000},async()=>{
 const raw=process.env.KC_WORKSPACE_FIXTURE?read(process.env.KC_WORKSPACE_FIXTURE):await require('./helpers/tablet-workspace-fixture.cjs').populated();
 const {isolated}=require('./helpers/app-display-fixture.cjs');
 const browser=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 const shots=process.env.TABLET_SCREENSHOT_DIR;
 if(shots)fs.mkdirSync(shots,{recursive:true});
 try{
  const page=await browser.newPage({viewport:{width:1722,height:950},isMobile:true,hasTouch:true,deviceScaleFactor:1200/1033});await page.route('**/*',r=>r.abort());
  const show=async(view,key)=>{await page.evaluate(({view,key})=>{
   document.getElementById('workspace-setup-samples')?.classList.add('hidden');document.querySelectorAll('[data-workspace-setup]').forEach(n=>n.classList.add('hidden'));
   if(view==='setup'){displaySample('spiele-hub');document.getElementById('tab-spiele-hub').classList.add('hidden');document.getElementById('workspace-setup-samples').classList.remove('hidden');document.getElementById('workspace-setup-'+key).classList.remove('hidden');}
   else if(['notizen','info','dashboard','einstellungen','getraenkepreise','strafpreise','termingruende','termine','spiele','getraenkestation','wurfstation'].includes(view)){
    displaySample('settings');document.querySelectorAll('#main-verwaltung > [id^="tab-"]').forEach(n=>n.classList.add('hidden'));document.getElementById('tab-'+view).classList.remove('hidden');document.querySelectorAll('#main-verwaltung > .kc-admin-tabs button').forEach(b=>b.classList.toggle('active',b.dataset.kcTab===view));
   }else displaySample(view);
   document.querySelector('.side-nav').classList.remove('menu-open');window.scrollTo(0,0);
  },{view,key});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
  const statusSamples=async()=>page.evaluate(()=>{for(const [id,value]of Object.entries({'stat-bahnzeit':'24:55:44','stat-bahnpreis':'175,00 €','stat-strafen':'200,70 €','stat-gosseking':'Marcel'}))document.getElementById(id).textContent=value;document.querySelectorAll('.kc-counter-app .kc-counter strong').forEach((el,i)=>el.textContent=['6','9','3','202','1.255'][i]);});
  const snapshot=async(label,view,key)=>{if(shots){await show(view,key);await page.screenshot({path:path.join(shots,label+'.png'),fullPage:!['before-status','after-status','before-actions','after-actions'].includes(label)});}};
  const scenes=[['settings','einstellungen'],['dashboard','dashboard'],['games','spiele-hub'],['notes','notizen'],['documents','info'],['setup','setup','haushoch'],['actions','boerse'],['status','einstellungen']];
  await page.setContent(isolated(raw,{omitWorkspace:true}),{waitUntil:'domcontentloaded'});await statusSamples();
  for(const [name,view,key]of scenes)await snapshot('before-'+name,view,key);
  const booking=async(view,body)=>{await show(view);return page.locator('#'+body+' tr').evaluateAll(rows=>rows.filter(r=>r.querySelector('.counter')).map(r=>({height:r.getBoundingClientRect().height,cols:[...r.cells].map(c=>c.getBoundingClientRect().width),buttons:[...r.querySelectorAll('.counter-btn')].map(b=>[b.getBoundingClientRect().width,b.getBoundingClientRect().height])})));};
  const baseline={drinks:await booking('drinks','drinks-body'),penalties:await booking('penalties','strafen-body')};
  await page.setContent(isolated(raw),{waitUntil:'domcontentloaded'});await statusSamples();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  for(const [name,view,key]of scenes)await snapshot('after-'+name,view,key);
  assert.deepEqual(await booking('drinks','drinks-body'),baseline.drinks,'accepted drinks table geometry stays identical');
  assert.deepEqual(await booking('penalties','strafen-body'),baseline.penalties,'accepted penalty table geometry stays identical');
  const keys=await page.locator('body').evaluate(el=>JSON.parse(el.dataset.tabletGames));assert(keys.length>=41);
  const failures=[];
  const fit=async(selector,context)=>{const issues=await page.locator(selector).evaluate(view=>{
   const issues=[];for(const e of view.querySelectorAll('*')){const r=e.getBoundingClientRect(),s=getComputedStyle(e);if(!r.width||!r.height||s.visibility==='hidden'||e.closest('[aria-hidden=true],[data-content-measure],[data-editor-measure]'))continue;
    if(r.left< -2||r.right>innerWidth+2){let scrolling=false;for(let p=e.parentElement;p&&p!==view;p=p.parentElement){const css=getComputedStyle(p);if(['auto','scroll'].includes(css.overflowX)&&p.scrollWidth>p.clientWidth+1){scrolling=true;break;}}if(!scrolling)issues.push((e.id||e.className||e.tagName)+' horizontal overflow');}
   }return issues.slice(0,8);
  });failures.push(...issues.map(x=>context+': '+x));};
  for(const [factor,width,height]of [...[.8,1,1.1,1.2,1.3].map(f=>[f,Math.round(1722/f),Math.round(950/f)]),['portrait',1033,1722]]){await page.setViewportSize({width,height});
   await show('einstellungen');
   const status=await page.locator('.status-bar').evaluate(bar=>{const c=[...bar.children].map(e=>{const r=e.getBoundingClientRect();return r.top+r.height/2;});return {rows:Math.max(...c)-Math.min(...c),overflow:bar.scrollWidth-bar.clientWidth,text:[...bar.querySelectorAll('.stat-val,.stat-label,.kc-counter span,.kc-counter strong')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent),gaps:[...bar.querySelectorAll('.stat')].slice(1).map((e,i)=>e.getBoundingClientRect().left-bar.querySelectorAll('.stat')[i].getBoundingClientRect().right)};});
   assert(status.rows<2&&status.overflow<=1&&status.text.length===0,'one complete status row at zoom '+factor+': '+JSON.stringify(status));
   if(factor===1)assert(status.gaps.every(g=>g>=7.5),'reference status values have larger gaps');
   const tabs=await page.locator('#main-verwaltung > .kc-admin-tabs').evaluate(nav=>({overflow:nav.scrollWidth-nav.clientWidth,items:[...nav.children].map(b=>({top:b.getBoundingClientRect().top,height:b.getBoundingClientRect().height,font:parseFloat(getComputedStyle(b).fontSize)}))}));
   assert(tabs.overflow<=1&&tabs.items.every(b=>b.height>=96&&b.font>=16),'large administrative tabs fit: '+JSON.stringify({factor,tabs}));
   if(factor!=='portrait')assert(Math.max(...tabs.items.map(t=>t.top))-Math.min(...tabs.items.map(t=>t.top))<2,'administrative tabs stay in one row on landscape tablet');
   for(const view of ['einstellungen','dashboard','notizen','info','getraenkepreise','strafpreise','termingruende','termine','spiele','getraenkestation','wurfstation']){await show(view);await fit('#tab-'+view,factor+' '+view);}
   await show('dashboard');
   for(const panel of await page.locator('.dashboard-settings-section').evaluateAll(nodes=>nodes.map(e=>e.id))){await page.evaluate(id=>{document.querySelectorAll('.dashboard-settings-section').forEach(e=>e.hidden=e.id!==id)},panel);await fit('#'+panel,factor+' '+panel);}
   await page.evaluate(()=>{document.querySelectorAll('.dashboard-settings-section').forEach(e=>e.hidden=e.id!=='dashboard-settings-panel-layout');});
   await show('spiele-einstellungen');
   for(const id of await page.locator('#tab-spiele-einstellungen [data-game-property]').evaluateAll(nodes=>nodes.map(e=>e.id))){await page.evaluate(id=>document.querySelectorAll('#tab-spiele-einstellungen [data-game-property]').forEach(e=>{e.hidden=e.id!==id;e.classList.toggle('hidden',e.id!==id);}),id);await fit('#'+id,factor+' game settings '+id);}
   for(const key of keys){
    await show(key);const actions=await page.locator('#tab-'+key+' .tablet-game-action').evaluateAll(nodes=>nodes.map(b=>{const r=b.getBoundingClientRect();return {width:r.width,height:r.height,top:r.top,font:parseFloat(getComputedStyle(b).fontSize)};}));
    assert(actions.length===4&&actions.every(b=>b.width>=159&&b.height>=60&&b.font>=14),'four shared readable actions: '+JSON.stringify({factor,key,actions}));
    assert(Math.max(...actions.map(a=>a.width))-Math.min(...actions.map(a=>a.width))<1,'four equally wide actions: '+JSON.stringify({factor,key,actions}));
    assert(Math.max(...actions.map(a=>a.top))-Math.min(...actions.map(a=>a.top))<2,'four actions in one row: '+JSON.stringify({factor,key,actions}));
    const header=await page.locator('#tab-'+key+' .game-title-with-actions').evaluate(el=>{const title=el.querySelector('.section-title,h2,h3'),r=title.getBoundingClientRect(),a=el.querySelector('.tablet-game-action').getBoundingClientRect();return {left:r.left,right:r.right,buttonLeft:a.left,delta:Math.abs(r.top+r.height/2-a.top-a.height/2)};});
    assert(header.right<=header.buttonLeft+1&&header.delta<2,'heading left, actions right in one row: '+JSON.stringify({factor,key,header}));
    await fit('#tab-'+key,factor+' game '+key);
    await show('setup',key);await fit('#workspace-setup-'+key,factor+' setup '+key);
    const chips=await page.locator('#workspace-setup-'+key+' .gs-chip').evaluateAll(nodes=>nodes.map(c=>({name:parseFloat(getComputedStyle(c.querySelector('.gs-name')).fontSize),avatar:c.querySelector('.gs-avatar').getBoundingClientRect().width,buttons:[...c.querySelectorAll('button')].map(b=>b.getBoundingClientRect().height)})));
    assert(chips.length>=8&&chips.every(c=>c.name>=22&&c.avatar>=56&&c.buttons.every(h=>h>=56)),'large names, avatars and order controls: '+key);
    const overlaps=await page.locator('#workspace-setup-'+key+' .gs-chip').evaluateAll(nodes=>nodes.filter(c=>{const a=c.querySelector('.gs-avatar').getBoundingClientRect(),n=c.querySelector('.gs-name').getBoundingClientRect();return a.width&&n.width&&(n.left<a.right+8||n.right>c.getBoundingClientRect().right-10);}).map(c=>c.textContent));
    assert.deepEqual(overlaps,[],'avatars and complete names stay separated in every team and seat card: '+key);
   }
  }
  assert.deepEqual([...new Set(failures)],[]);
  await page.setViewportSize({width:1722,height:950});await show('dashboard');
  assert.equal(await page.locator('.dashboard-settings-section:visible').count(),1,'only the selected dashboard settings page is visible');
  const dwell=await page.locator('.dashboard-dwell input').evaluateAll(nodes=>nodes.map(e=>({height:e.getBoundingClientRect().height,font:parseFloat(getComputedStyle(e).fontSize)})));assert(dwell.every(e=>e.height>=56&&e.font>=22),'dashboard table times are readable: '+JSON.stringify(dwell));
  await show('spiele-hub');for(const category of ['pairs','sides','solo']){await page.evaluate(key=>document.querySelectorAll('.game-hub-category').forEach(e=>e.hidden=!e.id.endsWith(key)),category);await fit('#tab-spiele-hub','category '+category);}
  const cards=await page.locator('.game-category-grid .game-hub-card').evaluateAll(nodes=>nodes.filter(e=>e.getBoundingClientRect().width).map(e=>({height:e.getBoundingClientRect().height,width:e.getBoundingClientRect().width,font:parseFloat(getComputedStyle(e.querySelector('.title')).fontSize)})));assert(cards.length>0&&cards.every(c=>c.height>=252&&c.width>=220&&c.font>=23),'larger uniform game tiles');assert(Math.max(...cards.map(c=>c.height))-Math.min(...cards.map(c=>c.height))<1,'game choices have uniform height across rows');
  await show('notizen');
  const noteSizes=await page.locator('.club-note-text').evaluateAll(nodes=>nodes.filter(e=>e.getBoundingClientRect().width).map(e=>parseFloat(getComputedStyle(e).fontSize)));assert(noteSizes.length>=1&&noteSizes.every(n=>n>=22),'actual note text is readable');
  await show('info');assert(await page.locator('#club-statutes-reader .club-statutes-document').evaluate(e=>parseFloat(getComputedStyle(e).fontSize)>=20),'document text is readable');
  assert.deepEqual([...new Set(failures)],[]);
  if(shots)fs.writeFileSync(path.join(shots,'checks.json'),JSON.stringify({games:keys,people:16,zoomFactors:[.8,1,1.1,1.2,1.3],acceptedTablesUnchanged:true},null,2));
 }finally{await browser.close();}
});

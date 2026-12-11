const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{spawnSync}=require('node:child_process');
const {create,browserHTML}=require('./helpers/uniform-scoreboard-fixture.cjs'),read=file=>fs.readFileSync(file,'utf8');
test('all individual extra-game scoreboards use the same stored player accents, avatars and one starter flag in app and dashboard',()=>{
 const f=create();
 for(const key of f.c.KCExtraGames.keys.filter(k=>f.c.KCGameOverview.category(k)==='solo').concat('mensch'))for(const dashboard of [false,true]){
  const s=f.state(key),before=JSON.stringify(s),root=f.document.createElement('main');root.innerHTML=f.markup(key,s,dashboard);
  f.c.KCPlayerRows.styleSoloRows(root,f.people);f.c.KCPlayerRows.styleSoloRows(root,f.people);
  const labels=[...root.querySelectorAll('.solo-player-label')];assert.equal(labels.length,8,key);
  assert.equal(root.querySelectorAll('.player-start-marker').length,1,key);
  for(const label of labels){const name=label.closest('[data-player-row]').dataset.playerRow,person=f.people.find(p=>p.name===name);assert.equal(label.style.getPropertyValue('--solo-player-color'),person.playerColor,key);assert(label.closest('[data-player-row]').classList.contains('player-score-row'));}
  for(const group of root.querySelectorAll('[data-solo-player-rows]'))if(group.closest('table'))assert(group.closest('table').classList.contains('player-score-table'),key);
  assert(!root.querySelector('.mensch-color-dot'),key);assert.equal(JSON.stringify(s),before,key+' is presentation only');
 }
});
test('Hektik rotates the current thrower to the top without changing frozen order and reuses row-motion metadata',()=>{
 const f=create(),s=f.state('hektik'),saved=s.players.slice(),expected=f.c.KCClubGames.current(s);
 for(const dashboard of [false,true]){const root=f.document.createElement('main');root.innerHTML=f.markup('hektik',s,dashboard);assert.equal(root.querySelector('tbody tr').dataset.playerRow,expected);assert(root.querySelector('tbody tr').classList.contains('club-game-active-row'));assert.equal(root.querySelector('tbody').dataset.playerRows,'hektik');}
 assert.deepEqual(s.players,saved);
});
test('updating an existing player label refreshes its colour without duplicating avatar or starter',()=>{
 const f=create(),root=f.document.createElement('main');root.innerHTML=f.markup('mensch',f.state('mensch'));
 f.c.KCPlayerRows.styleSoloRows(root,f.people);const count=root.querySelectorAll('.solo-player-avatar').length;f.people[0].playerColor='#123456';f.c.KCPlayerRows.styleSoloRows(root,f.people);
 assert.equal(root.querySelector('[data-player-row="Julian"] .solo-player-label').style.getPropertyValue('--solo-player-color'),'#123456');assert.equal(root.querySelectorAll('.solo-player-avatar').length,count);assert.equal(root.querySelectorAll('.player-start-marker').length,1);
});
test('party boards show live round wood prominently, keep awarded points separate, omit rosters and retain final round totals',()=>{
 const f=create(),s=f.state('parteienspiel');s.roundTotals={T1:32,T2:18};s.scores={T1:14,T2:0};
 for(const dashboard of [false,true]){const root=f.document.createElement('main');root.innerHTML=f.markup('parteienspiel',s,dashboard);assert.deepEqual([...root.querySelectorAll('[data-party-round-holz]')].map(el=>el.textContent),['32','18']);assert.deepEqual([...root.querySelectorAll('.party-score-card footer strong')].map(el=>el.textContent),['14','0']);for(const person of f.people)assert(!root.querySelector('.party-score-cards').textContent.includes(person.name));assert.match(root.querySelector('.party-live-round').textContent,/noch offen/);}
 s.finished=true;s.active=false;s.round=6;s.roundTotals={T1:0,T2:0};s.roundResults=[{round:5,totals:{T1:32,T2:18},winner:'T1',points:14}];const root=f.document.createElement('main');root.innerHTML=f.markup('parteienspiel',s);assert.deepEqual([...root.querySelectorAll('[data-party-round-holz]')].map(el=>el.textContent),['32','18']);assert.match(root.querySelector('.party-round-caption').textContent,/Runde 5/);assert(!root.querySelector('.party-live-round'));
});
test('Abschreibung Kranz popup offers 1–9 and 12; cancelling or choosing does not alter game or bookings',async()=>{
 const source=read('tests/v230-player-rows.cjs'),{app}=new Function('require','__dirname',source.slice(0,source.indexOf('const keys='))+';return {app};')(require,__dirname),a=await app();await a.c.indStart('abschreibung');
 const before=JSON.stringify(a.run('getFirestoreState()')),pending=a.c.KCKranzUI.select('abschreibung');
 const buttons=[...a.document.querySelectorAll('.kc-kranz-choices button')];assert.deepEqual(buttons.map(b=>Number(b.textContent)),[1,2,3,4,5,6,7,8,9,12]);buttons.at(-1).click();assert.equal(await pending,12);assert.equal(JSON.stringify(a.run('getFirestoreState()')),before);
 const second=a.c.KCKranzUI.select('abschreibung');a.document.querySelector('.kc-kranz-dialog .secondary-btn').click();assert.equal(await second,null);assert.equal(JSON.stringify(a.run('getFirestoreState()')),before);
});
const command=process.env.CHROMIUM_PATH||['google-chrome','chromium','chromium-browser'].find(cmd=>spawnSync(cmd,['--version'],{timeout:5000}).status===0),chromium=command&&(path.isAbsolute(command)?command:(process.env.PATH||'').split(path.delimiter).map(dir=>path.join(dir,command)).find(file=>fs.existsSync(file)));
test('real Chromium: menu keeps normal 76px height and game borders/chart remain readable across dashboard sizes',{skip:!chromium&&'Working Chromium required',timeout:120000},async()=>{
 const browser=await require('playwright').chromium.launch({executablePath:chromium,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 const page=await browser.newPage({viewport:{width:1366,height:768}});await page.route('**/*',r=>r.abort());const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const {populated,isolated}=require('./helpers/app-display-fixture.cjs');await page.setContent(isolated(await populated()),{waitUntil:'domcontentloaded'});
 for(const [width,height] of [[1366,768],[1280,800],[844,390]]){
  await page.setViewportSize({width,height});await page.evaluate(()=>document.querySelector('.side-nav').classList.add('menu-open'));
  const menu=await page.locator('.side-menu-head').evaluateAll(nodes=>nodes.map(el=>({height:el.getBoundingClientRect().height,font:parseFloat(getComputedStyle(el.querySelector('strong')).fontSize)})));
  assert(menu.length>=6);assert(menu.every(item=>item.height>=75.5&&item.font>=16),JSON.stringify(menu));
 }
 for(const count of [7,8,16])for(const finished of [false,true]){
  await page.setContent(browserHTML(count,finished),{waitUntil:'domcontentloaded'});
  for(const [width,height] of [[1240,820],[850,480],[480,410]]){
   await page.evaluate(([w,h])=>{for(const area of document.querySelectorAll('[data-sample]')){area.style.width=w+'px';area.style.height=h+'px';const board=area.querySelector('.tv-board');if(area.dataset.sample==='parteienspiel')fitPartyBoard(area,board);if(area.dataset.sample==='abschreibung')fitAbschreibungBoard(area,board);if(area.dataset.sample==='hektik')fitHektikBoard(area,board);}},[width,height]);
   const issues=await page.evaluate(()=>{const out=[];for(const area of document.querySelectorAll('[data-sample="hektik"],[data-sample="abschreibung"],[data-sample="mensch"],[data-sample="parteienspiel"]')){
    const kind=area.dataset.sample;for(const row of area.querySelectorAll('.player-score-row')){const label=row.querySelector('.solo-player-label'),el=kind==='abschreibung'?row:label,css=getComputedStyle(el);if(parseFloat(css.borderLeftWidth)!==4||css.borderLeftStyle!=='solid')out.push(kind+' missing colour border');}
    if(kind==='parteienspiel'){const board=area.querySelector('.tv-board');if(board.scrollHeight>board.clientHeight+2)out.push('party board clipped');for(const el of area.querySelectorAll('.party-score-card,.party-round-history'))if(el.scrollHeight>el.clientHeight+2||el.scrollWidth>el.clientWidth+2)out.push('party clipped '+el.className);if(area.clientWidth>1000&&parseFloat(getComputedStyle(area.querySelector('[data-party-round-holz]')).fontSize)<48)out.push('small party wood');}
    if(kind==='abschreibung'){
     const board=area.querySelector('.tv-board');if(board.style.zoom!=='1')out.push('Abschreibung whole-board zoom');
     for(const el of area.querySelectorAll('.abschreibung-chart,.abschreibung-chart ul,.abschreibung-chart li,.abschreibung-chart-track'))if(el.scrollHeight>el.clientHeight+2||el.scrollWidth>el.clientWidth+2)out.push('chart clipped '+el.className);
     for(const fill of area.querySelectorAll('.abschreibung-chart-fill'))if(fill.getBoundingClientRect().width<fill.parentElement.clientWidth*.8)out.push('thin bar');
     if(area.clientWidth>1000&&area.querySelectorAll('.abschreibung-row').length<=8&&parseFloat(getComputedStyle(area.querySelector('.abschreibung-chart-value')).fontSize)<24)out.push('small points');
    }
   }return out;});assert.deepEqual(issues,[],count+' players '+width+'x'+height);
  }
 }
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

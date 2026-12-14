const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{parseHTML}=require('linkedom');
const read=p=>fs.readFileSync(p,'utf8'),plain=x=>JSON.parse(JSON.stringify(x));
function vegas(count=6,rounds=2,custom=false){
 const {document}=parseHTML('<html><body><main></main></body></html>'),c={document};c.window=c;vm.createContext(c);
 for(const p of ['js/evening-counters.js','js/kranz-policy.js','js/game-player-rows.js','js/games/club-games-core.js','js/games/extra-core.js','js/games/club-games-view.js'])vm.runInContext(read(p),c);
 const names=['Alexander Mustermann','Daniel','Simon','Julian','Marco','Marius','David','Marcel',...Array.from({length:8},(_,i)=>'Kegler '+(i+9))].slice(0,count),people=names.map(name=>({name,present:true})),M=c.KCExtraGames,ctx={people,now:'2026-12-14T19:00:00Z',eveningStartedAt:'today'};let state=M.empty('lasvegas'),seq=0;
 function run(action,fields={}){state=M.command(state,{action,gameKey:'lasvegas',gameId:'indgame_vegas_layout',opId:'ind_vegas_'+(++seq),expectedRevision:state.revision,...fields},ctx).state;return state;}
 const ordered=custom?[...names.slice(2),...names.slice(0,2)]:names,pairs=Array.from({length:Math.ceil(count/2)},(_,i)=>({names:ordered.slice(i*2,i*2+2)}));
 run('start',{players:names,pairs,config:{...M.defaults('lasvegas'),rounds}});
 c.persons=people;c.sixEscape=value=>String(value).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
 const source=read('js/games/sechstage.js');vm.runInContext(source.slice(source.indexOf('function sixAvatar('),source.indexOf('function sechsTogglePlayer(')),c);
 const html=dashboard=>c.renderNewClubBoard(state,{dashboard});
 return {c,document,names,run,html,get state(){return state;}};
}
function check(g){
 const before=JSON.stringify(g.state),expected=g.state.finished?g.state.pairs.slice().sort((a,b)=>b.points-a.points):[...g.state.pairs.slice(g.state.index),...g.state.pairs.slice(0,g.state.index)];
 for(const dashboard of [false,true]){
  const {document}=parseHTML(g.html(dashboard)),body=document.querySelector('tbody'),rows=[...body.children],flag=body.querySelector('.player-start-marker');
  assert.deepEqual(rows.map(r=>r.dataset.playerRow),plain(expected.map(t=>t.id)));assert.equal(body.dataset.playerStarter,'pair0');assert.equal(body.dataset.playerStartLabel,'Startteam');
  assert.equal(body.querySelectorAll('.player-start-marker').length,1);assert.equal(flag.closest('tr').dataset.playerRow,'pair0');assert.equal(flag.getAttribute('aria-label'),'Startteam');assert(rows.every(r=>r.querySelector('th').classList.contains('player-start-slot')));
  g.c.KCPlayerRows.markStarter(body);assert.equal(body.querySelectorAll('.player-start-marker').length,1,'no duplicate marker after layout');
  if(g.state.active)assert.equal(rows[0].className,'club-game-active-row');
 }
 assert.equal(JSON.stringify(g.state),before,'display never reorders or changes the stored game');
}
test('Las Vegas App and TV rotate the active pair, retain the original startteam across round sorting, undo and completion',()=>{
 const g=vegas(6,2,true);assert(!g.state.startPairs[0].names.includes(g.names[0]));check(g);
 for(const pins of [6,9,1]){g.run('throw',{kind:'pins',pins});check(g);g.run('throw',{kind:'pins',pins});check(g);g.run('secure');check(g);}
 assert.equal(g.state.round,2);assert.equal(g.state.pairs[0].id,'pair1','the scoring rules reorder the next round');assert.equal(g.c.KCPlayerRows.starter(g.state),'pair0');
 g.run('throw',{kind:'pins',pins:2});g.run('throw',{kind:'pins',pins:2});g.run('secure');check(g);g.run('undo');check(g);g.run('secure');check(g);
 g.run('throw',{kind:'pins',pins:1});g.run('throw',{kind:'pins',pins:9});check(g);assert.equal(g.state.history.at(-1).roundOutcome.failed,true);
 while(g.state.active){g.run('throw',{kind:'pins',pins:1});g.run('throw',{kind:'pins',pins:1});g.run('secure');check(g);}
 const copy=plain(g.state);delete copy.startPairs;assert.equal(g.c.KCPlayerRows.starter(copy),'pair0','older frames with stable pair IDs retain the flag');
});
test('Las Vegas uses the existing hold and row animation after securing, with one flag through repeated sync frames',()=>{
 const g=vegas(),clock=new Map(),animations=[];let serial=0;
 const update=g.c.KCPlayerRows.createMotion({now:()=>0,schedule(fn,ms){clock.set(++serial,{fn,ms});return serial;},cancel:id=>clock.delete(id),timing:()=>({holdSeconds:1.5,moveSeconds:.8})});
 function render(){g.document.querySelector('main').innerHTML=g.html(false);const body=g.document.querySelector('tbody');body.getClientRects=()=>[{}];for(const row of body.children){row.getBoundingClientRect=()=>({left:0,top:[...body.children].indexOf(row)*100});row.animate=(frames,options)=>{animations.push(options);return {};};}update(body);return body;}
 render();g.run('throw',{kind:'pins',pins:6});render();g.run('throw',{kind:'pins',pins:6});render();g.run('secure');const body=render();assert.equal(body.firstElementChild.dataset.playerRow,'pair0');assert.equal(body.firstElementChild.querySelector('.new-game-score').textContent,'36');const timer=[...clock.values()][0];assert.equal(timer.ms,1500);timer.fn();assert.equal(body.firstElementChild.dataset.playerRow,'pair1');assert(animations.some(a=>a.duration===800));assert.equal(body.querySelectorAll('.player-start-marker').length,1);check(g);
});
test('Las Vegas singleton and one-pair games keep their marker and the app stylesheet stays out of TV and station pages',()=>{
 for(const count of [2,3,7]){const g=vegas(count);check(g);g.run('throw',{kind:'pins',pins:5});g.run('throw',{kind:'pins',pins:5});g.run('secure');check(g);}
 for(const p of ['dashboard.html','dashboard-compat.html','wurfstation.html','getraenkestation.html'])assert(!read(p).includes('css/las-vegas-app.css'));
});
test('Las Vegas app has large complete names, live values and long round scores; TV retains its fitting',{skip:!process.env.CHROMIUM_PATH&&'Working Chromium required',timeout:90000},async()=>{
 const browser=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage();await page.route('**/*',r=>r.abort());await page.setContent(require('./helpers/app-display-fixture.cjs').isolated(read('getraenke-abrechnung.html')));await page.evaluate(()=>{document.getElementById('app').style.display='block';displaySample('lasvegas');});
  for(const [width,height]of [[1722,950],[1033,1722],[1325,731],[390,844]]){
   await page.setViewportSize({width,height});
   for(const rounds of [1,6,12]){
    const g=vegas(16,rounds);g.state.index=3;g.state.roundValue=15116750;g.state.series=[8,8,8];g.state.calculation=['1782 × 8 = 14256','1889593 × 8 = 15116750'];g.state.pairs.forEach(t=>{t.points=15116750;t.rounds=[{failed:true,total:15116750}];});
    await page.locator('#lasvegas-board').evaluate((e,html)=>e.innerHTML=html,g.html(false));
    const sizes=await page.locator('#lasvegas-board').evaluate(root=>{const font=s=>parseFloat(getComputedStyle(root.querySelector(s)).fontSize),live=root.querySelector('.vegas-live'),rect=live.getBoundingClientRect();return {display:getComputedStyle(root.querySelector('table')).display,rows:[...root.querySelectorAll('tbody tr')].map(e=>getComputedStyle(e).display),name:font('.new-game-person'),number:font('.vegas-number'),score:font('.vegas-live-score strong'),calc:font('.vegas-live-calculation strong'),help:font('.ind-help'),left:rect.left,right:rect.right,first:root.querySelector('tbody tr').dataset.playerRow,values:[...root.querySelectorAll('.vegas-number')].map(e=>{const r=e.getBoundingClientRect(),c=e.closest('td').getBoundingClientRect();return {nowrap:getComputedStyle(e).whiteSpace,inside:r.left>=c.left&&r.right<=c.right,overflow:e.scrollWidth-e.clientWidth};})};});
    assert(sizes.display==='table'&&sizes.rows.every(d=>d==='table-row')&&sizes.name>=24&&sizes.number>=28&&sizes.score>=48&&sizes.calc>=28&&sizes.help>=18&&sizes.left>=0&&sizes.right>sizes.left+100&&sizes.right<=width+1&&sizes.first==='pair3'&&sizes.values.every(v=>v.inside&&v.overflow<2&&v.nowrap==='nowrap'),JSON.stringify({width,rounds,sizes}));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'app never overflows horizontally');
    const scroll=await page.locator('#lasvegas-board .ind-table-scroll').evaluate(e=>({right:e.getBoundingClientRect().right,width:e.clientWidth,content:e.scrollWidth,overflow:getComputedStyle(e).overflowX}));assert(scroll.right<=width+1&&scroll.overflow==='auto'&&(width>=1100||scroll.content>scroll.width),'wide round values stay reachable in their own scroll region: '+JSON.stringify(scroll));
    if(width===1722&&rounds===6&&process.env.TABLET_SCREENSHOT_DIR){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await page.locator('#lasvegas-board').screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v392-las-vegas-app-after.png'});}
   }
  }
  const dashboard=read('dashboard.html'),styles=[...dashboard.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n')+'\n'+[...dashboard.matchAll(/<link[^>]+href="(css\/[^"?]+)[^"]*"/g)].map(m=>read(m[1])).join('\n'),fit=dashboard.slice(dashboard.indexOf('function fitVegasBoard('),dashboard.indexOf('function fitExpansionBoard('));
  await page.setViewportSize({width:1920,height:1080});const g=vegas(16,6);g.state.index=2;g.state.roundValue=14256;g.state.calculation=['1782 × 8 = 14256'];
  await page.setContent('<html data-kc-application="dashboard"><style>'+styles+'body{display:block;height:auto;overflow:auto}.stage-body{display:block;width:1260px;height:820px;padding:12px;box-sizing:border-box}</style><main id="game-body"><section class="stage-body"><div class="tv-board">'+g.html(true)+'</div></section></main><script>'+fit+';fitVegasBoard(document.querySelector(".stage-body"),document.querySelector(".tv-board"));</script></html>');
  assert.equal(await page.locator('tbody tr').first().getAttribute('data-player-row'),'pair2');assert.equal(await page.locator('.player-start-marker').count(),1);
  const tv=()=>page.locator('.vegas-table,.vegas-live-score strong,.new-game-person').evaluateAll(nodes=>nodes.map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height,getComputedStyle(e).fontSize];})),before=await tv();await page.addStyleTag({content:read('css/las-vegas-app.css')});assert.deepEqual(await tv(),before,'larger app text does not alter TV sizing');
  if(process.env.TABLET_SCREENSHOT_DIR)await page.locator('.stage-body').screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v392-las-vegas-tv-after.png'});
 }finally{await browser.close();}
});

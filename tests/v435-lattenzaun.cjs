const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {randomUUID}=require('node:crypto');
const read=f=>fs.readFileSync(f,'utf8'),copy=v=>JSON.parse(JSON.stringify(v));
const env={};env.window=env;vm.createContext(env);
for(const n of ['evening-counters','games/extra-core','wurf-core'])vm.runInContext(read('js/'+n+'.js'),env);
const core=env.KCExtraGames,key='lattenzaun',counts=[2,3,5,8,10,12,16];
const names=['Lena','Nico','Hannah','Felix','Mia','Jonas','Robin','Paula','Kai','Luca','Ben','Emily','Moritz','Jana','Tom','Leonie'];
function game(n,options={},starter=names[0]){
 const players=names.slice(0,n),ctx={people:players.map(name=>({name,present:true})),now:'2026-12-31T12:00:00Z',eveningStartedAt:'today',
  catalog:['Gosse','9er','Kranz','Durchgeworfen'].map(label=>({label,key:label}))};
 let s=core.empty(key);
 function act(action,fields={},opId='ind_'+randomUUID()){
  const req={gameKey:key,gameId:'indgame_demo',opId,expectedRevision:s.revision,action,...fields};
  const before=s,result=core.command(s,req,ctx);
  s=result.state;
  if(result.repeat)return result;
  return core.effects(before,s,req,ctx);
 }
 act('start',{players,config:{...core.defaults(key),...options},starter});
 return {get s(){return s;},act,roll:(pins,id)=>act('throw',typeof pins==='string'?{kind:pins}:{kind:'pins',pins},id),restore:v=>s=copy(v)};
}
const fixedId=prefix=>'ind_'+prefix.padEnd(8,'0')+'-0000-4000-8000-000000000000';
test('fixed order, replay and complete shuffled rounds with two to sixteen players',()=>{
 for(const n of counts)for(const mode of [0,1,2]){
  const g=game(n,{shuffle:!!mode,allowRepeat:mode===2},names[1]);
  const first=g.s.players.slice();
  assert.equal(first[0],names[1]);
  for(let r=1;r<=12;r++){
   const order=g.s.players.slice();
   assert.deepEqual(copy(order).sort(),names.slice(0,n).sort());
   for(const name of order){
    assert.equal(g.s.round,r);assert.equal(core.current(g.s),name);g.roll(6);
    assert.equal(g.s.rows[name].length,r);
   }
   if(!mode){assert.deepEqual(g.s.players,first);assert(!g.s.history.at(-1).nextOrder);}
   else{
    assert.deepEqual(g.s.originalPlayerOrder,first);
    assert.deepEqual(g.s.history.at(-1).nextOrder,g.s.players);
    if(mode===1)assert.notEqual(g.s.players[0],order.at(-1));
   }
   g.restore(g.s);
  }
  const snapshot=copy(g.s);g.roll(5);g.act('undo');
  for(const field of ['round','index','previous','rows','history','scores','players'])assert.deepEqual(copy(g.s[field]),snapshot[field]);
 }
});
test('all admissible permutations of four players, no retry loops, optional self-comparison',()=>{
 for(const allowRepeat of [false,true]){
  const g=game(4,{shuffle:true,allowRepeat});
  for(let i=0;i<3;i++)g.roll(7);
  const base=g.s,orders=new Set();
  for(let i=0;i<72;i++){
   g.restore(base);g.roll(7,fixedId(Math.floor((i+.5)*2**32/72).toString(16).padStart(8,'0')));
   orders.add(g.s.players.join('|'));
   if(!allowRepeat)assert.notEqual(g.s.players[0],names[3]);
  }
  assert.equal(orders.size,allowRepeat?24:18);
 }
 for(const [a,b] of [[7,5],[5,8],[6,6]])for(const self of [true,false]){
  const g=game(3,{shuffle:true,allowRepeat:true});
  g.roll(a);g.roll(a);g.roll(a,fixedId(self?'ffff':'0000'));
  assert.equal(core.current(g.s)===names[2],self);
  const loser=b>a?names[2]:core.current(g.s);g.roll(b);
  assert.equal(g.s.scores[loser],Math.abs(b-a));assert.equal(g.s.previous.pins,b);
 }
});
test('special throws keep comparison, charges and stats, retry and undo the boundary atomically',()=>{
 for(const [value,pins,type] of [['gosse',0,'gosse'],['miss',0,'durchgeworfen'],['kranz',12,'kranz'],[9,9,'9er']]){
  const g=game(3,{shuffle:true,kranzValue:12});
  g.act('next');g.roll(5);g.roll(7);assert.throws(()=>g.act('next'));
  const last=copy(g.s),id='ind_'+randomUUID(),effects=g.roll(value,id),draw=copy(g.s);
  assert.equal(draw.previous.pins,pins);assert.equal(effects.added[0].type,type);
  assert(g.roll(value,id).repeat);assert.deepEqual(copy(g.s),draw);
  g.restore(last);g.roll(value,id);assert.deepEqual(copy(g.s.players),draw.players);
  g.roll(5);g.act('undo');assert.deepEqual(copy(g.s.history),draw.history);
  const undo=g.act('undo');assert.deepEqual(copy(undo.removed),[effects.added[0].id]);
  assert.deepEqual(copy(undo.changes),copy(effects.changes).map(c=>({...c,delta:-1})));
  for(const field of ['previous','round','index','players','scores','history','rows'])assert.deepEqual(copy(g.s[field]),last[field]);
 }
 const g=game(3,{slats:3,shuffle:true});
 g.roll(5);g.roll(6);const money=g.roll(2).moneyAdded;
 assert(g.s.finished);assert.equal(g.s.round,1);assert(!g.s.history.at(-1).nextOrder);
 assert.deepEqual(copy(money.map(b=>b.amountCents)),[10,30]);
 assert.equal(g.act('undo').moneyRemoved.length,2);assert(g.s.active);
});
const source=read('tests/v230-player-rows.cjs');
const {app,fullApp,tv}=new Function('require','__dirname',source.slice(0,source.indexOf('const keys='))+';return {app,fullApp,tv};')(require,__dirname);
const dir=process.env.TABLET_SCREENSHOT_DIR;
const chrome=process.env.CHROMIUM_PATH||(process.env.GITHUB_ACTIONS&&fs.existsSync('/usr/bin/google-chrome')?'/usr/bin/google-chrome':null);
async function shot(page,label,selector){
 if(!dir)return;
 fs.mkdirSync(dir,{recursive:true});
 await page.locator(selector).screenshot({path:dir+'/V435-'+label+'.png',timeout:6000});
}
test('saved settings, app, direct throw, dashboard and reload agree',{timeout:90000},async()=>{
 const a=await app(),option=k=>a.document.getElementById('extra-lattenzaun-'+k);
 a.c.showGameProperty(key);a.c.renderExtraSettings();
 assert(!option('shuffle').checked);assert(option('allowRepeat').disabled);
 option('shuffle').checked=true;a.c.updateFenceOptions();assert(!option('allowRepeat').disabled);
 option('allowRepeat').checked=true;
 assert(await a.c.saveExtraSettings(key));assert(await a.c.KCSharedSync.waitForUpload());
 await a.c.indStart(key);
 for(const pins of [6,5,7])await a.c.indAction(key,'throw',{pins,kind:'pins'});
 assert(await a.c.KCSharedSync.waitForUpload());
 const d=tv(a.db);
 const turn=a.c.KCWurf.context(a.c.KCTabletSync.server);
 const command={id:'wurf_'+randomUUID(),evening:turn.evening,payload:copy(a.c.KCWurf.envelope(turn,{kind:'pins',pins:6}))};
 a.c.KCWurfAdmin={coupled:true};
 assert(await a.c.KCWurfApp.processLocal('club',command,()=>true));
 assert(await a.c.KCTabletSync.waitForUpload());d.update();
 const state=a.db.root().lattenzaunState;
 assert.equal(state.round,2);assert.equal(state.previous.pins,6);
 const b=fullApp(a.db);await b.select();
 assert(b.document.getElementById('extra-lattenzaun-allowRepeat').checked);
 for(const doc of [a.document,b.document,d.document]){
  assert.deepEqual([...doc.querySelectorAll('.extra-fence-row')].map(r=>r.dataset.playerRow),copy(state.players));
  assert.equal(doc.querySelector('.extra-fence-next-thrower').dataset.playerRow,state.players[0]);
 }
 if(chrome){
  const browser=await launch();
  try{
   const page=await browser.newPage({viewport:{width:1280,height:800}});
   await page.route('**/*',r=>r.abort());
   await page.setContent(require('./helpers/app-display-fixture.cjs').isolated(a.document.toString()));
   await page.evaluate(()=>{displaySample('spiele-einstellungen');for(const input of document.querySelectorAll('.fence-settings input'))input.checked=true;});
   assert(await page.locator('.fence-settings label').evaluateAll(labels=>labels.length===2&&labels.every(l=>l.offsetHeight>=55&&l.scrollWidth<=l.clientWidth+1)));
   await shot(page,'Einstellungen','#game-property-lattenzaun');
   await page.evaluate(()=>displaySample('lattenzaun'));
   assert.equal(await page.locator('.fence-live .extra-fence-last b').textContent(),'6 Holz');
   await shot(page,'Tablet','#tab-lattenzaun');
  }finally{await browser.close();}
 }
 a.c.KCTabletSync.begin('other');b.c.KCTabletSync.begin('other');
});
function launch(){return require('playwright').chromium.launch({executablePath:chrome,args:['--no-sandbox','--disable-dev-shm-usage']});}
test('dashboard draw, landing, fast input, interruption, reconnect and undo',{skip:!chrome,timeout:90000},async()=>{
 const b=await launch();
 try{
  const p=await b.newPage({viewport:{width:1920,height:1080}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const html=read('dashboard.html');
  await p.setContent(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link\b[^>]*>/g,''));
  for(const [,file] of html.matchAll(/<link rel="stylesheet" href="(css\/[^"?]+)/g))await p.addStyleTag({content:read(file)});
  for(const n of ['player-colors','game-player-rows','game-overview','games/extra-core','games/extra-view','dashboard-fence'])await p.addScriptTag({content:read('js/'+n+'.js')});
  const extract=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
  await p.addScriptTag({content:'let fitInProgress=false;'+extract('function fitTvBoard(){',"if(typeof ResizeObserver!=='undefined')")+extract('function dashboardSeatAvatar(','function renderDashboardSeating(')});
  await p.clock.install({time:new Date(2026,11,31,12,0,0)});
  await p.clock.pauseAt(new Date(2026,11,31,12,1,0));
  await p.evaluate(names=>{
   const host=document.getElementById('game-body');
   const people=names.map((name,i)=>{
    const canvas=document.createElement('canvas');canvas.width=canvas.height=72;
    const c=canvas.getContext('2d'),color='hsl('+i*137+',58%,38%)';
    const circle=(x,y,r,fill)=>{c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();};
    circle(36,36,51,'hsl('+i*137+',64%,85%)');circle(36,77,27,color);
    const skin=['#ffcca2','#df9e74','#f4bd88','#a9674d'][i%4];
    circle(36,30,19,skin);circle(36,24,19,['#522f24','#251909','#b67129'][i%3]);
    circle(36,35,16,skin);circle(30,33,1.8,'#221911');circle(42,33,1.8,'#221911');
    c.beginPath();c.arc(36,38,5,.25,Math.PI-.25);c.stroke();
    c.fillStyle=color;
    return {name,isGuest:true,playerColor:c.fillStyle,avatarData:canvas.toDataURL()};
   });
   window.show=s=>{
    if(s)window.latest=s;
    const state=window.latest;
    if(KCFenceTV.update(host,state,people,dashboardSeatAvatar,null,fitTvBoard,()=>show()))return;
    host.innerHTML='<div class="tv-board">'+renderExtraGameBoard(state,{dashboard:true,playerColor:n=>people.find(p=>p.name===n).playerColor})+'</div>';
    KCPlayerRows.styleSoloRows(host,people,dashboardSeatAvatar);fitTvBoard();
   };
  },names);
  const show=s=>p.evaluate(s=>show(s),s);
  const freeze=ms=>p.evaluate(t=>{
   for(const a of document.querySelector('.fence-drawing').getAnimations({subtree:true})){a.pause();a.currentTime=t;}
  },ms);
  const verify=async s=>{
   assert.deepEqual(await p.locator('.extra-fence-row').evaluateAll(rows=>rows.map(r=>[r.dataset.playerRow,r.querySelectorAll('i.filled').length])),copy(s.players.map(n=>[n,s.scores[n]])));
   assert.equal(await p.locator('[aria-current=true]').first().getAttribute('data-player-row'),core.current(s));
   assert.equal(await p.locator('.fence-tile').count(),0);
   assert.equal(await p.locator('.extra-fence-last b').textContent(),s.previous.pins+' Holz');
   assert(await p.locator('.extra-fences').evaluate(table=>{
    const rows=[...table.children];
    return rows.at(-1).getBoundingClientRect().bottom<=document.querySelector('#game-body').getBoundingClientRect().bottom+1&&
     rows.every(r=>r.querySelector('strong').scrollWidth<=r.querySelector('strong').clientWidth+1);
   }));
  };
  for(const n of counts){
   const g=game(n,{shuffle:true,allowRepeat:true});
   const roll=()=>g.roll(7,'ind_c236ab58-ff11-4051-9778-b98016381a7b');
   for(let i=0;i<n-1;i++)g.roll([5,7,3,6,5,4,8,6,4,3][i%10]);
   await p.evaluate(()=>KCFenceTV.reset());await show(g.s);await verify(g.s);
   if(n===10)await shot(p,'Spielansicht','#game-body');
   roll();await show(g.s);await show(g.s);
   assert.equal(await p.locator('.fence-tile .seat-avatar-image').count(),n);
   assert(await p.locator('.fence-tile').evaluateAll(tiles=>tiles.every(t=>t.style.getPropertyValue('--solo-player-color'))));
   assert.equal(await p.locator('.extra-fence-last b').textContent(),'7 Holz');
   await p.clock.runFor(1900);await freeze(2340);
   if(n===16||n===10)await shot(p,'Auslosung-'+n,'#game-body');
   if(n===16){await freeze(3730);await shot(p,'Einsortieren','#game-body');}
   if(n===5){g.roll(4);await show(g.s);assert.equal(await p.locator('.extra-fence-last b').textContent(),'7 Holz');}
   await p.clock.runFor(3050);await verify(g.s);
   if(n===16||n===10)await shot(p,'Reihenfolge-'+n,'#game-body');
   await show(g.s);await verify(g.s);
   if(n===2){
    // Coalesced direct frames include a self-comparison and another draw.
    g.roll(5);g.roll(7,fixedId('ffff'));g.roll(5);g.roll(5,fixedId('0000'));
    await show(g.s);
    assert.equal(await p.locator('.fence-draw-title span').textContent(),'DURCHGANG 3');
    await p.clock.runFor(4950);
    assert.equal(await p.locator('.fence-draw-title span').textContent(),'DURCHGANG 4');
    await p.clock.runFor(4950);await verify(g.s);
   }
   if(n===3){
    for(let i=0;i<n;i++)g.roll(6);
    await show(g.s);assert.equal(await p.locator('.fence-tile').count(),n);
    g.act('undo');await show(g.s);await verify(g.s);
    g.roll(4);await show(g.s);await p.evaluate(()=>KCFenceTV.reset());
    await show(g.s);await verify(g.s);await p.clock.runFor(6000);await verify(g.s);
   }
  }
  for(const [a,b] of [[7,5],[5,8],[6,6],['gosse',7],['miss',4],['kranz',5],[9,7]]){
   const g=game(3,{shuffle:true,allowRepeat:true});
   g.roll(5);g.roll(6);await p.evaluate(()=>KCFenceTV.reset());await show(g.s);
   g.roll(a,fixedId('ffff'));await show(g.s);
   assert.equal(await p.locator('.extra-fence-last small').textContent(),'Vorgabe von '+names[2]);
   assert.equal(await p.locator('.extra-fence-next strong').textContent(),names[2]);
   g.roll(b);await show(g.s);await p.clock.runFor(4950);await verify(g.s);
  }
  for(const shuffle of [true,false]){
   const g=game(3,{shuffle,slats:3});
   g.roll(5);g.roll(6);await p.evaluate(()=>KCFenceTV.reset());await show(g.s);
   g.roll(2);await show(g.s);assert.equal(await p.locator('.fence-tile').count(),0);
   assert.match(await p.locator('.extra-result').textContent(),/Abrechnung/);
  }
  assert.deepEqual(errors,[]);
 }finally{await b.close();}
});

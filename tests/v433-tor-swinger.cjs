const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(f,'utf8'),copy=v=>JSON.parse(JSON.stringify(v));
const names=['Marcel','Marco','Daniel','David','Simon','Alexander','Marius','Julian','Christian','Sebastian','Andreas','Christopher','Jessica','Johannes','Benjamin','Katharina'];
const env={window:null};env.window=env;vm.createContext(env);
for(const n of ['evening-counters','games/club-games-core','games/extra-core','games/club-games-view','wurf-core'])vm.runInContext(read('js/'+n+'.js'),env);
const core=env.KCExtraGames,g=env.KCClubGames;
function game(n,autoPairs){
 const players=names.slice(0,n),gameKey='swingerclub';
 const ctx={people:players.map(name=>({name,present:true})),now:'2026-12-31T12:00:00Z',eveningStartedAt:'2026-12-31T11:00:00Z',
  catalog:[{key:'g',label:'Gosse'},...[1,2,3].map(i=>({key:'l'+i,label:i+'. Verlierer'}))]};
 let s=core.empty(gameKey),op=0;
 function run(action,fields={}){
  const before=copy(s),req={gameKey,gameId:'indgame_v433',opId:'ind_v433_'+(++op),expectedRevision:s.revision,action,...fields};
  s=core.command(before,req,ctx).state;
  const effects=core.effects(before,s,req,ctx);
  assert.deepEqual(copy(core.command(copy(s),req,ctx).state),copy(s));
  return effects;
 }
 run('start',{players,config:{rounds:4,throws:1,autoPairs}});
 return {run,get s(){return s;}};
}
test('automatic draws 3–16 preserve scores, singles and prior rounds through replay',()=>{
 assert.equal(g.defaults('swingerclub').autoPairs,false);
 for(let n=3;n<=16;n++){
  const f=game(n,true),expected=Object.fromEntries(f.s.players.map(n=>[n,0]));
  for(let r=1;r<=4;r++){
   const prev=copy(f.s.pairs),oldRounds=copy(f.s.pairRounds);
   for(const [i,t] of prev.entries()){
    for(const name of t.names)expected[name]+=i+1;
    f.run('throw',{kind:'pins',knocked:Array.from({length:i+1},(_,j)=>j+1)});
   }
   assert.deepEqual(copy(f.s.pairRounds.slice(0,-1)),oldRounds);
   assert.deepEqual(copy(f.s.scores),expected);
   if(r===4){assert(f.s.finished);assert.equal(f.s.history.at(-1).nextPairs,undefined);break;}
   assert.equal(f.s.round,r+1);assert.equal(g.current(f.s),f.s.pairs[0].names[0]);
   assert.deepEqual(copy(f.s.pairs.flatMap(t=>t.names)).sort(),copy(f.s.players).sort());
   for(const team of f.s.pairs)assert(!prev.some(p=>p.names.length===team.names.length&&team.names.every(n=>p.names.includes(n))));
   const saved=copy(f.s.pairs);
   f.run('throw',{kind:'vorbei'});f.run('undo');
   assert.deepEqual(copy(f.s.pairs),saved);
  }
  assert.equal(f.s.pairRounds.length,4);assert(f.s.winners.length>0);
 }
});
test('undo round-closing gutter including team change and penalty, both modes',()=>{
 for(const auto of [true,false]){
  const f=game(5,auto);
  for(let i=0;i<2;i++)f.run('throw',{kind:'vorbei'});
  const before=copy(f.s);
  f.run('throw',{kind:'gosse'});
  if(!auto){
   assert.throws(()=>f.run('pairs',{pairs:[f.s.pairs[0],f.s.pairs[0],f.s.pairs[2]]}));
   f.run('pairs',{pairs:f.s.pairs});assert.deepEqual(copy(f.s.pairs.map(t=>t.names)),before.pairs.map(t=>t.names));
  }
  const undo=f.run('undo');
  assert.equal(undo.changes[0].delta,-1);assert.equal(undo.removed.length,1);
  for(const k of ['index','pairs','pairRounds','round','scores','history','standing'])assert.deepEqual(copy(f.s[k]),before[k]);
 }
});
test('Tor uses actual hits, scoring, penalties and undo at deuce and match point',async()=>{
 const c={window:{},document:{getElementById:()=>null},getGroupLabel:String,KCThrows:env.KCThrows,
  getSoloThrowPenalty:()=>({key:'g',punished:[]}),changeMultipleSyncedPersonCounters:async()=>true,
  addPenaltyStatsEntry:()=>null,getFirstLoserStrafeKey:()=> 'loser',renderAll(){},persistState(){}};
 vm.createContext(c);vm.runInContext(read('js/games/tor.js'),c);
 const s=c.torState={...c.createTorState(),active:true,teams:{T1:['A'],T2:['B']}};
 const roll=(kind,...pins)=>c.applyTorThrow({kind,pins,thrower:s.teams[s.current][0]});
 await roll('pins',1,5,7);assert.deepEqual(copy(s.standing),[2,3,4,6,8,9]);
 await roll('gosse');assert.equal(s.current,'T2');await roll('miss');assert.equal(s.current,'T1');
 await roll('pins',...s.standing);assert.equal(s.scores.T1,1);assert.equal(s.standing.length,9);
 await c.undoTorThrow();assert.equal(s.scores.T1,0);assert.equal(s.standing.length,6);
 for(const [x,y,win] of [[4,4,false],[4,5,false],[5,5,false],[5,4,true]]){
  Object.assign(s,{scores:{T1:x,T2:y},standing:[1,2,3,4,5,6,7,8,9],current:'T1'});
  await roll('kranz');assert.equal(s.finished,win);assert.equal(s.scores.T1,x+1);
  assert.equal(s.history.at(-1).hit.includes(5),false);
  await c.undoTorThrow();assert(s.active);assert.equal(s.scores.T1,x);
 }
});
test('TV playback, coalesced throws, goal, winner, reload, manual and automatic draw',{skip:!process.env.CHROMIUM_PATH},async()=>{
 const b=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const p=await b.newPage({viewport:{width:1920,height:1080}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const html=read('dashboard.html');
  await p.setContent(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link\b[^>]*>/g,''));
  for(const [,file] of html.matchAll(/<link rel="stylesheet" href="(css\/[^"?]+)/g))await p.addStyleTag({content:read(file)});
  for(const n of ['games/club-games-core','games/club-games-view','dashboard-tor','dashboard-swinger'])await p.addScriptTag({content:read('js/'+n+'.js')});
  const extract=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
  await p.addScriptTag({content:'let fitInProgress=false;'+extract('function fitTvBoard(){',"if(typeof ResizeObserver!=='undefined')")+extract('function dashboardSeatAvatar(','function renderDashboardSeating(')});
  const shot=async label=>{
   const dir=process.env.TABLET_SCREENSHOT_DIR;
   if(dir){fs.mkdirSync(dir,{recursive:true});await p.locator('#game-body').screenshot({path:dir+'/v433-'+label+'.png'});}
  };
  await p.evaluate(names=>{
   const host=document.getElementById('game-body');
   const view={label:k=>k==='T1'?'Wand':'TV',color:k=>k==='T1'?'#29a2ff':'#fe505c',avatar:n=>dashboardSeatAvatar({isGuest:true},n).outerHTML};
   const pins=[1,2,3,4,5,6,7,8,9];
   const state={active:true,teams:{T1:names.slice(0,8),T2:names.slice(8)},scores:{T1:5,T2:4},standing:pins,current:'T1',history:[]};
   const paint=()=>{if(!KCTorTV.update(host,state,'demo',view,paint))host.innerHTML=KCTorTV.board(state,view);fitTvBoard();};
   window.demo={host,view,pins,state,paint};
   paint();
  },names);
  assert.equal(await p.locator('.goal-roster .goal-player').count(),16);
  assert.equal(await p.locator('.goal-status').filter({hasText:'MATCHBALL'}).count(),1);
  await shot('match');
  // Freeze the presentation clock, so a slow PNG encoder cannot skip a scene.
  await p.clock.install({time:new Date(2026,11,31,12,0,0)});
  await p.clock.pauseAt(new Date(2026,11,31,12,1,0));
  await p.evaluate(()=>{
   const {state:s,paint,pins}=demo;
   const hit=(kind,team,hit)=>{s.history.push({kind,team,hit,pins:hit.length,thrower:s.teams[team][0],before:{scores:{...s.scores},standing:s.standing}});
    s.standing=s.standing.filter(n=>!hit.includes(n));};
   hit('pins','T1',[1,3]);hit('miss','T1',[]);hit('gosse','T2',[]);hit('pins','T1',s.standing);
   s.scores.T1++;s.finished=true;s.active=false;s.winner='T1';paint();paint();
  });
  await p.clock.runFor(720);
  assert.equal(await p.locator('[data-pin="1"].is-down').count(),1);
  assert.equal(await p.locator('.goal-board .is-down').count(),2);
  await p.clock.runFor(500);assert.equal(await p.locator('.shot-miss').count(),1);
  await p.clock.runFor(1170);assert.equal(await p.locator('.shot-gutter').count(),1);
  await p.clock.runFor(2290);assert.equal(await p.locator('.goal-film').count(),1);
  assert.equal(await p.locator('.goal-board .is-down').count(),9);
  assert.equal(await p.locator('.tor-tv-active>span').textContent(),'Wand');
  const started=await p.evaluate(()=>performance.now());
  const frame=async(ms,label)=>{
   await p.clock.runFor(ms);
   await p.evaluate(start=>{for(const a of document.querySelector('.goal-film').getAnimations({subtree:true})){a.pause();a.currentTime=performance.now()-start;}},started);
   await shot(label);
  };
  await frame(975,'shot');await frame(2375,'goal');await frame(1120,'winner');
  assert.equal(await p.locator('.goal-lineup .seat-avatar').count(),8);
  await p.clock.runFor(1500);assert.equal(await p.locator('.goal-film').count(),0);
  await p.evaluate(()=>{KCTorTV.reset();demo.paint();demo.paint();});
  assert.equal(await p.locator('.goal-film,.shot').count(),0);
  assert.equal(await p.locator('.tor-tv-team strong').last().textContent(),'6');
  // A second goal arrives while the first is playing. A reload midway
  // through the film must immediately show the latest confirmed score.
  await p.evaluate(()=>{
   const {state:s,paint,pins}=demo;
   Object.assign(s,{active:true,finished:false,winner:'',scores:{T1:4,T2:4},standing:pins,history:[]});paint();
   for(const team of ['T1','T2']){
    s.history.push({kind:'kranz',hit:pins.filter(n=>n!==5),team,thrower:s.teams[team][0],before:{standing:pins,scores:{...s.scores}}});
    s.scores[team]++;paint();
   }
  });
  await p.clock.runFor(1900);
  assert.equal(await p.locator('.goal-film').count(),1);
  assert.equal(await p.locator('.goal-board .is-down').count(),8);
  assert.equal(await p.locator('.goal-win').count(),0);
  await p.evaluate(()=>{KCTorTV.reset();demo.paint();});
  await p.clock.runFor(8000);
  assert.equal(await p.locator('.goal-film,.shot').count(),0);
  assert.deepEqual(await p.locator('.tor-tv-team strong').allTextContents(),['5','5']);
  assert.equal(await p.locator('.goal-status').filter({hasText:'MATCHBALL'}).count(),0);
  const swing=async s=>p.evaluate(s=>{
   const {host,view}=demo;host.innerHTML='<div class="tv-board">'+renderClubGameBoard(s,{dashboard:true})+'</div>';
   KCSwingerTV.update(host,s,s.id+s.players.length,false,view.avatar);fitTvBoard();
  },s);
  for(const auto of [false,true]){
   const f=game(auto?16:15,auto);await swing(f.s);
   for(let i=0;i<8;i++)f.run('throw',{kind:'vorbei'});
   await swing(f.s);
   if(!auto){
    const pairs=g.drawPairs(f.s);
    await p.evaluate(data=>KCSwingerTV.preview(data),{id:f.s.id,revision:f.s.revision,drawn:true,animate:true,teams:pairs.map(t=>t.names.map(n=>names.indexOf(n)))});
    assert.match(await p.locator('.sw-results').textContent(),/Einzelteam/);
    await p.waitForTimeout(2600);await shot('draw');
    f.run('pairs',{pairs,drawn:true});await swing(f.s);
    assert.equal(await p.locator('.sw-draw').count(),0);
   }else{
    await swing(f.s);assert.equal(await p.locator('.sw-results .seat-avatar').count(),16);
    await p.clock.runFor(4300);assert.equal(await p.locator('.sw-draw').count(),0);
   }
  }
  assert.deepEqual(errors,[]);
 }finally{await b.close();}
});

const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8'),plain=x=>JSON.parse(JSON.stringify(x));
function fixture(...args){const source=read('tests/v394-tresor-dashboard.cjs');return new Function('require',source.slice(0,source.indexOf("test('Tresor promotes"))+';return fixture;')(require)(...args);}
function clock(){let time=Date.now(),id=0;const jobs=new Map();return {now:()=>time,schedule:(fn,delay)=>{jobs.set(++id,{at:time+delay,fn});return id;},cancel:id=>jobs.delete(id),size:()=>jobs.size,tick(ms){const end=time+ms;while(true){const next=[...jobs].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;time=next[1].at;jobs.delete(next[0]);next[1].fn();}time=end;}};}
function playback(timer){const c={window:{},setTimeout,clearTimeout,Date};vm.createContext(c);vm.runInContext(read('js/dashboard-tresor.js'),c);return c.window.KCTresorPlayback.create(timer);}
const options={scope:'club|evening',timings:{moveSeconds:.8,holdSeconds:.7}};
const hero=(f,frame)=>require('linkedom').parseHTML(f.c.renderExpansionGameBoard(f.state,{dashboard:true,tresorFrame:frame})).document.querySelector('.vault-hero');
test('correct and incorrect throws keep the throwing team above the field through animation and the subsequent pause',()=>{
 const f=fixture(),timer=clock(),update=playback(timer);let paints=0;
 assert.equal(update(f.state,()=>paints++,options),null);
 f.run('throw',{kind:'pins',pins:1});const saved=JSON.stringify(f.state),frame=update(f.state,()=>paints++,options);
 assert.equal(frame.shot.team,'safe1');assert(frame.shot.hit);assert.equal(f.state.teams[f.state.index].id,'safe2');assert.equal(hero(f,frame).dataset.expRow,'safe1');assert(hero(f,frame).classList.contains('vault-result-hit'));assert(hero(f,frame).querySelector('.vault-digit-hit'));
 assert.equal(frame.animationMs,1200);assert.equal(frame.pauseMs,700);timer.tick(1201);assert.equal(update(f.state,()=>paints++,options),frame);timer.tick(698);assert.equal(update(plain(f.state),()=>paints++,options),frame);timer.tick(1);assert.equal(update(f.state,()=>paints++,options),null);assert.equal(hero(f,null).dataset.expRow,'safe2');assert.equal(paints,1);assert.equal(JSON.stringify(f.state),saved);
 f.run('throw',{kind:'pins',pins:3});const wrong=update(f.state,()=>{},options);assert(!wrong.shot.hit);assert.equal(hero(f,wrong).dataset.expRow,'safe2');assert(hero(f,wrong).classList.contains('vault-result-miss'));assert(hero(f,wrong).querySelector('.vault-digit-miss'));assert.equal(wrong.state.teams[1].progress,0);
});
test('batched throws play in order without revealing future progress, and duplicate snapshots do not restart feedback',()=>{
 const f=fixture(),timer=clock(),update=playback(timer);update(f.state,()=>{},options);
 f.run('throw',{kind:'pins',pins:1});const one=update(f.state,()=>{},options);timer.tick(300);
 f.run('throw',{kind:'pins',pins:3});f.run('throw',{kind:'pins',pins:1});const saved=JSON.stringify(f.state);
 assert.equal(update(f.state,()=>{},options),one);assert.equal(update(plain(f.state),()=>{},options).startedAt,one.startedAt);assert.equal(timer.size(),1);
 timer.tick(1600);const two=update(f.state,()=>{},options);assert.equal(two.shot.team,'safe2');assert.equal(two.state.teams[2].progress,0);assert.equal(two.state.history.length,2);
 timer.tick(1900);const three=update(f.state,()=>{},options);assert.equal(three.shot.team,'safe3');assert.equal(three.state.teams[2].progress,1);timer.tick(1900);assert.equal(update(f.state,()=>{},options),null);assert.equal(JSON.stringify(f.state),saved);
});
test('undo, replacement histories, new games, club changes, hidden pages and controls cancel stale timers',()=>{
 for(const reset of ['undo','replacement','game','club','hidden','reduced','control','null']){
  const f=fixture(),timer=clock(),update=playback(timer);let paints=0;update(f.state,()=>paints++,options);f.run('throw',{kind:'pins',pins:1});update(f.state,()=>paints++,options);
  let state=plain(f.state),opts={...options};if(reset==='undo'){f.run('undo');state=f.state;}if(reset==='replacement')state.history[0].id='changed';if(reset==='game')state.id='indgame_new';if(reset==='club')opts.scope='another|evening';if(reset==='hidden')opts.hidden=true;if(reset==='reduced')opts.reduced=true;if(reset==='control')state.history.push({id:'control',action:'next'});if(reset==='null')state=null;
  assert.equal(update(state,()=>paints++,opts),null,reset);assert.equal(timer.size(),0,reset);timer.tick(5000);assert.equal(paints,0,reset);
 }
});
test('initial hydration never replays old throws; the last hit finishes visually before the result; reduced motion retains readable feedback',()=>{
 const f=fixture(4,1),timer=clock(),update=playback(timer);update(f.state,()=>{},options);f.run('throw',{kind:'pins',pins:1});const saved=JSON.stringify(f.state),frame=update(f.state,()=>{},options);assert(f.state.finished);assert(frame.state.active&&!frame.state.finished);assert(hero(f,frame).classList.contains('is-open'));assert(!hero(f,frame).querySelector('.exp-winner'));timer.tick(1900);assert.equal(update(f.state,()=>{},options),null);assert(hero(f,null).querySelector('.exp-winner'));assert.equal(JSON.stringify(f.state),saved);
 const hydrated=playback(clock());assert.equal(hydrated(f.state,()=>{},options),null);
 const r=fixture(),c=clock(),u=playback(c);u(r.state,()=>{},{...options,reduced:true});r.run('throw',{kind:'miss'});const reduced=u(r.state,()=>{},{...options,reduced:true});assert.equal(reduced.animationMs,0);assert.equal(reduced.pauseMs,700);c.tick(700);assert.equal(u(r.state,()=>{},{...options,reduced:true}),null);
 for(const kind of ['pins','kranz']){const j=fixture(),t=clock(),u=playback(t);j.state.config.nineJoker=true;j.state.config.wreathJoker=true;u(j.state,()=>{},options);j.run('throw',{kind,pins:9});const joker=u(j.state,()=>{},options);assert(joker.shot.joker&&joker.shot.hit);assert.equal(joker.state.teams[0].progress,1);assert(hero(j,joker).classList.contains('vault-result-hit'));}
 const source=read('js/dashboard-tresor.js');assert(!/\.command\(|persistState|saveToFirestore|localStorage/.test(source));
 const html=read('dashboard.html');assert(html.includes('tresorFrame?.shot.id'));assert(html.includes('abschreibungFrame,fenceFrame,tresorFrame,slatColor:'));assert.equal((html.match(/tresorPlayback\?\.\(null\)/g)||[]).length,2);
});
test('visible TV feedback animates, holds the team, queues the next throw and enlarges waiting-team names and numbers',{skip:!process.env.CHROMIUM_PATH&&'Working Chromium required',timeout:45000},async()=>{
 const html=read('dashboard.html'),styles=[...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n')+[...html.matchAll(/<link[^>]+rel="stylesheet"[^>]*>/g)].map(m=>{const p=m[0].match(/href="([^"?]+)/)?.[1];return p?.startsWith('css/')?read(p):'';}).join('\n');
 const start=html.indexOf('function fitExpansionBoard('),fit=html.slice(start,html.indexOf('\nfunction ',start+10));
 const b=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{const p=await b.newPage({viewport:{width:1260,height:820}});await p.route('**/*',r=>r.abort());await p.emulateMedia({reducedMotion:'no-preference'});await p.clock.install({time:new Date('2026-12-15T10:00:00Z')});await p.clock.pauseAt(new Date('2026-12-15T10:00:01Z'));await p.setContent('<!doctype html><style>'+styles+'</style><body style="display:block"><main class="stage-body" id="game-body" style="width:1260px;height:820px;box-sizing:border-box;padding:8px"></main>');
 for(const file of ['js/kranz-policy.js','js/games/club-games-core.js','js/games/expansion-core.js','js/games/extra-core.js','js/games/expansion-view.js','js/game-player-rows.js','js/dashboard-tresor.js'])await p.addScriptTag({content:read(file)});
 await p.addScriptTag({content:'let sample,visibleFrame;const gameState=()=>sample;'+fit+';const playback=KCTresorPlayback.create();function paint(){visibleFrame=playback(sample,paint,{scope:"test",reduced:matchMedia("(prefers-reduced-motion: reduce)").matches,timings:{moveSeconds:.8,holdSeconds:.7}});const area=document.getElementById("game-body");area.innerHTML="<div class=tv-board>"+renderExpansionGameBoard(sample,{dashboard:true,tresorFrame:visibleFrame})+"</div>";fitExpansionBoard(area,area.firstElementChild);}window.feed=s=>{sample=s;paint();};'});
 const f=fixture();await p.evaluate(s=>feed(s),plain(f.state));
 const text=await p.locator('.vault-other .exp-person').first().evaluate(e=>parseFloat(getComputedStyle(e).fontSize)),number=await p.locator('.vault-other .vault-code strong').first().evaluate(e=>parseFloat(getComputedStyle(e).fontSize));assert(text>=24&&number>=32,JSON.stringify({text,number}));
 f.run('throw',{kind:'pins',pins:1});await p.evaluate(s=>feed(s),plain(f.state));assert.equal(await p.locator('.vault-hero').getAttribute('data-exp-row'),'safe1');assert(await p.locator('.vault-result-hit .vault-digit-hit').count());const before=await p.locator('.vault-wheel-rotor').first().evaluate(e=>getComputedStyle(e).transform);await p.clock.runFor(200);await p.locator('.vault-wheel-rotor').first().evaluate(e=>{const animation=e.getAnimations()[0];if(animation)animation.currentTime=600;});const after=await p.locator('.vault-wheel-rotor').first().evaluate(e=>getComputedStyle(e).transform);assert.notEqual(before,after,'wheel visibly rotates');
 if(process.env.TABLET_SCREENSHOT_DIR){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await p.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v395-hit.png'});}
 f.run('throw',{kind:'pins',pins:3});await p.evaluate(s=>feed(s),plain(f.state));await p.clock.runFor(1100);assert.equal(await p.locator('.vault-hero').getAttribute('data-exp-row'),'safe1','first team stays through completed animation');
 await p.clock.runFor(600);assert.equal(await p.locator('.vault-hero.vault-result-miss').getAttribute('data-exp-row'),'safe2');assert.match(await p.locator('.vault-result-miss .vault-steel-door').evaluate(e=>getComputedStyle(e).animationName),/vault-denied/);
 if(process.env.TABLET_SCREENSHOT_DIR){await p.clock.runFor(32);await p.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v395-miss.png'});}
 await p.clock.runFor(1300);assert.equal(await p.locator('.vault-hero').getAttribute('data-exp-row'),'safe2','wrong throw also waits after animation');await p.clock.runFor(600);assert.equal(await p.locator('.vault-hero').getAttribute('data-exp-row'),'safe3');
 await p.emulateMedia({reducedMotion:'reduce'});f.run('throw',{kind:'miss'});await p.evaluate(s=>feed(s),plain(f.state));assert.equal(await p.locator('.vault-hero .vault-steel-door').evaluate(e=>getComputedStyle(e).animationName),'none');
 await p.emulateMedia({reducedMotion:'no-preference'});const end=fixture(4,1);await p.evaluate(s=>feed(s),plain(end.state));end.run('throw',{kind:'pins',pins:1});await p.evaluate(s=>feed(s),plain(end.state));assert.equal(await p.locator('.vault-hero.is-open').getAttribute('data-exp-row'),'safe1');assert.match(await p.locator('.vault-steel-door').evaluate(e=>getComputedStyle(e).animationName),/vault-door-open/);
 }finally{await b.close();}
});

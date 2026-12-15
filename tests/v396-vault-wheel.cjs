const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8'),plain=x=>JSON.parse(JSON.stringify(x));
function fixture(...args){const source=read('tests/v394-tresor-dashboard.cjs');return new Function('require',source.slice(0,source.indexOf("test('Tresor promotes"))+';return fixture;')(require)(...args);}
test('new artwork stays exclusive to the dashboard and the main menu retains its click action',()=>{
 const {parseHTML}=require('linkedom'),main=parseHTML(read('getraenke-abrechnung.html')).document;
 assert.equal(main.querySelector('.header-menu-button').getAttribute('onclick'),'toggleOverlayMenu()');
 const f=fixture();assert.equal(require('linkedom').parseHTML(f.render()).document.querySelectorAll('.vault-wheel-spoke').length,6);assert(!f.render(false).includes('vault-wheel-rotor'));
 for(const p of ['getraenkestation.html','wurfstation.html'])assert(!read(p).includes('header-settlement.css'));
});
test('the circular wheel rotates before the door opens fully and reveals golden light',{skip:!process.env.CHROMIUM_PATH&&'Working Chromium required',timeout:45000},async()=>{
 const html=read('dashboard.html'),styles=[...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n')+[...html.matchAll(/<link[^>]+rel="stylesheet"[^>]*>/g)].map(m=>{const p=m[0].match(/href="([^"?]+)/)?.[1];return p?.startsWith('css/')?read(p):'';}).join('\n');
 const start=html.indexOf('function fitExpansionBoard('),fit=html.slice(start,html.indexOf('\nfunction ',start+10));
 const f=fixture(4,1);vm.runInContext(read('js/dashboard-tresor.js'),f.c);const update=f.c.KCTresorPlayback.create({schedule:()=>1,cancel:()=>{}});update(f.state);f.run('throw',{kind:'pins',pins:1});const frame=plain(update(f.state));const saved=JSON.stringify(f.state);
 const b=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{const p=await b.newPage();await p.route('**/*',r=>r.abort());await p.emulateMedia({reducedMotion:'no-preference'});await p.setContent('<!doctype html><style>'+styles+'</style><body style="display:block"><main class="stage-body" id="game-body" style="padding:8px;box-sizing:border-box"></main>');
 for(const file of ['js/kranz-policy.js','js/games/club-games-core.js','js/games/expansion-core.js','js/games/extra-core.js','js/games/expansion-view.js','js/game-player-rows.js'])await p.addScriptTag({content:read(file)});
 await p.addScriptTag({content:'let sample;const gameState=()=>sample;'+fit});
 const setTime=async time=>p.locator('.vault-hero').evaluate((hero,time)=>{for(const animation of hero.getAnimations({subtree:true})){animation.pause();animation.currentTime=time;}},time);
 for(const [w,h]of [[1260,820],[850,480],[480,410]]){
  await p.setViewportSize({width:w,height:h});await p.evaluate(({state,frame})=>{sample=state;frame.startedAt=Date.now();const body=document.getElementById('game-body');body.style.width=innerWidth+'px';body.style.height=innerHeight+'px';body.innerHTML='<div class="tv-board">'+renderExpansionGameBoard(state,{dashboard:true,tresorFrame:frame})+'</div>';fitExpansionBoard(body,body.firstElementChild);},{state:plain(f.state),frame});
  await setTime(0);
  const wheel=await p.locator('.vault-wheel').evaluate(e=>({w:e.clientWidth,h:e.clientHeight,spokes:e.querySelectorAll('.vault-wheel-spoke').length}));assert(Math.abs(wheel.w-wheel.h)<1&&wheel.w>=24&&wheel.spokes===6,JSON.stringify({w,wheel}));
  assert.equal(await p.locator('.vault-cavity').evaluate(e=>Number(getComputedStyle(e,'::before').opacity)),0,'no light before unlocking');
  await setTime(660);
  const spin=await p.locator('.vault-wheel-rotor').evaluate(e=>{const m=new DOMMatrix(getComputedStyle(e).transform);return {x:m.m11,y:m.m12};});assert(Math.abs(spin.x)<.02&&Math.abs(spin.y-1)<.02,'wheel turns 450 degrees: '+JSON.stringify(spin));
  const closed=await p.locator('.vault-steel-door').evaluate(e=>new DOMMatrix(getComputedStyle(e).transform).m11);assert(closed>.99,'wheel finishes before the door swings');
  await setTime(1200);
  const opened=await p.locator('.vault-steel-door').evaluate(e=>new DOMMatrix(getComputedStyle(e).transform).m11);assert(opened<-.2,'door opens past 90 degrees: '+opened);
  const glow=await p.locator('.vault-cavity').evaluate(e=>({opacity:Number(getComputedStyle(e,'::before').opacity),background:getComputedStyle(e,'::before').backgroundImage,rays:Number(getComputedStyle(e.querySelector('.vault-rays')).opacity)}));assert(glow.opacity>.95&&glow.rays>.6&&glow.background.includes('radial-gradient'),JSON.stringify(glow));
  if(process.env.TABLET_SCREENSHOT_DIR){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await p.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v396-open-'+w+'.png'});}
 }
 await p.emulateMedia({reducedMotion:'reduce'});assert.equal(await p.locator('.vault-wheel-rotor').evaluate(e=>getComputedStyle(e).animationName),'none');assert.equal(JSON.stringify(f.state),saved);
 }finally{await b.close();}
});

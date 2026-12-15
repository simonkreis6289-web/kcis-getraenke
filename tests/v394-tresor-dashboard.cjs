const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8'),plain=x=>JSON.parse(JSON.stringify(x));
function fixture(count=8,digits=4,solo=false){
 const c={};c.window=c;vm.createContext(c);for(const p of ['js/kranz-policy.js','js/games/club-games-core.js','js/games/expansion-core.js','js/games/extra-core.js','js/games/expansion-view.js','js/game-player-rows.js'])vm.runInContext(read(p),c);
 const people=Array.from({length:count},(_,i)=>({name:i===0?'Alexander Mustermann':'Kegler '+(i+1),present:true}));
 const ctx={people,now:'2026-12-15T05:00:00Z',eveningStartedAt:'today'},M=c.KCExtraGames;let seq=0,state=M.empty('tresor');
 const run=(action,fields={})=>state=M.command(state,{action,gameKey:'tresor',gameId:'indgame_v394',opId:'ind_v394_'+(++seq),expectedRevision:state.revision,...fields},ctx).state;
 const pairs=Array.from({length:Math.ceil(count/(solo?1:2))},(_,i)=>({names:people.slice(i*(solo?1:2),(i+1)*(solo?1:2)).map(p=>p.name)}));
 run('start',{players:people.map(p=>p.name),pairs,codes:pairs.map(()=>({digits:Array.from({length:digits},(_,i)=>i%8+1)})),config:{...c.KCExpansionGames.defaults('tresor'),digits,nineJoker:false,wreathJoker:false}});
 return {c,run,get state(){return state;},render:(dashboard=true)=>c.renderExpansionGameBoard(state,{dashboard,playerColor:()=> '#345678'})};
}
test('Tresor promotes the actual current team without changing its order, code, score or main-app markup',()=>{
 const {parseHTML}=require('linkedom'),f=fixture();
 const check=()=>{const before=JSON.stringify(f.state),d=parseHTML(f.render()).document,t=f.state.teams[f.state.index];assert.equal(d.querySelector('.vault-hero').dataset.expRow,t.id);assert.equal(d.querySelectorAll('.vault-hero').length,1);assert.deepEqual([...d.querySelectorAll('.vault-other')].map(e=>e.dataset.expRow),Array.from(f.state.teams.filter(x=>x.id!==t.id),x=>x.id));assert.equal(d.querySelectorAll('.exp-safe').length,f.state.teams.length);assert.equal(d.querySelectorAll('[data-exp-digit]').length,f.state.config.digits*f.state.teams.length);assert.equal(d.querySelectorAll('.player-start-marker').length,1);assert.equal(JSON.stringify(f.state),before);assert(!f.render(false).includes('vault-tv-layout'));};
 check();f.run('throw',{kind:'pins',pins:1});check();assert.equal(f.state.teams[0].progress,1);f.run('throw',{kind:'miss'});check();f.run('undo');check();f.run('undo');check();
 const end=fixture(4,1);end.run('throw',{kind:'pins',pins:1});const d=parseHTML(end.render()).document;assert(end.state.finished);assert.equal(d.querySelector('.vault-hero').dataset.expRow,end.state.winners[0]);assert(d.querySelector('.vault-hero.is-open'));assert(d.querySelector('.exp-winner'));assert(!d.querySelector('[aria-current=true]'));
 assert(!read('getraenke-abrechnung.html').includes('css/dashboard-tresor.css'));assert(!read('getraenkestation.html').includes('css/dashboard-tresor.css'));assert(!read('wurfstation.html').includes('css/dashboard-tresor.css'));
});
test('Tresor hero and all other safes fit wide and narrow TV panels, including long names and nine code digits',{skip:!process.env.CHROMIUM_PATH&&'Working Chromium required',timeout:120000},async()=>{
 const html=read('dashboard.html'),head='<!doctype html><html><head><meta charset="utf-8"><style>'+[...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n')+'</style>'+[...html.matchAll(/<link[^>]+rel="stylesheet"[^>]*>/g)].map(m=>{const p=m[0].match(/href="([^"?]+)/)?.[1];return p?.startsWith('css/')?'<style>'+read(p)+'</style>':'';}).join('');
 const start=html.indexOf('function fitExpansionBoard('),fit=html.slice(start,html.indexOf('\nfunction ',start+10));
 const b=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{const p=await b.newPage();await p.route('**/*',r=>r.abort());await p.setContent(head+'</head><body style="display:block"><main class="stage-body" id="game-body" style="padding:8px"></main></body>');await p.addScriptTag({content:'let sample;const gameState=()=>sample;'+fit});
 for(const [w,h]of [[1260,820],[850,480],[480,410],[1920,1080]])for(const count of [4,8,16])for(const digits of [1,4,9]){
  const f=fixture(count,digits,count===16&&w===1260&&digits===9);f.run('throw',{kind:'pins',pins:1});const state=plain(f.state),markup='<div class="tv-board">'+f.render()+'</div>';
  await p.setViewportSize({width:w,height:h});await p.evaluate(({state,markup})=>{sample=state;const area=document.getElementById('game-body');area.style.width=innerWidth+'px';area.style.height=innerHeight+'px';area.style.boxSizing='border-box';area.innerHTML=markup;fitExpansionBoard(area,area.firstElementChild);},{state,markup});
  const sizes=await p.locator('.vault-tv-layout').evaluate(e=>{const hero=e.querySelector('.vault-hero').getBoundingClientRect();return {height:e.clientHeight,bottom:e.getBoundingClientRect().bottom,hero:hero.height,others:[...e.querySelectorAll('.vault-other')].map(e=>e.getBoundingClientRect().top),clips:[...e.querySelectorAll('.vault-card,.vault-card-content,.exp-code,.exp-person,.exp-safe-door')].filter(e=>e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2).map(e=>({name:e.className,w:e.clientWidth,sw:e.scrollWidth,h:e.clientHeight,sh:e.scrollHeight}))};});
  assert(sizes.hero>=100&&sizes.height>h*.9&&sizes.bottom<=h&&sizes.others.every(y=>y>=sizes.hero),'active team above all other teams '+JSON.stringify({w,h,count,digits,sizes}));assert.deepEqual(sizes.clips,[],JSON.stringify({w,h,count,digits,sizes}));
  if(process.env.TABLET_SCREENSHOT_DIR&&count===8&&digits===4){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await p.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v394-tresor-'+w+'.png'});}
 }
 await p.emulateMedia({reducedMotion:'reduce'});assert.equal(await p.locator('.vault-card').first().evaluate(e=>getComputedStyle(e).animationName),'none');
 }finally{await b.close();}
});

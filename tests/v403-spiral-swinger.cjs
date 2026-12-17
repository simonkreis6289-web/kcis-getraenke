const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
const read=f=>fs.readFileSync(f,'utf8'),copy=v=>JSON.parse(JSON.stringify(v));
const names=['Marcel','Marco','Daniel','David','Simon','Alexander','Marius','Julian','Christian','Sebastian','Andreas','Christopher','Jessica','Johannes','Benjamin','Katharina'];
const people=names.map(name=>({name,present:true}));
const evening='2026-12-17T19:00:00Z';
const catalog=[{key:'g',label:'Gosse'},{key:'d',label:'Durchgeworfen'},{key:'n',label:'9er'},{key:'k',label:'Kranz'},...Array.from({length:3},(_,i)=>({key:'l'+i,label:(i+1)+'. Verlierer'}))];
const files=['evening-counters','games/club-games-core','games/extra-core','games/club-games-view','games/table-games-core','wurf-core'];
const c={window:null};c.window=c;vm.createContext(c);for(const n of files)vm.runInContext(read('js/'+n+'.js'),c);
function fixture(env,key,n=8){
 const core=key==='gluecksspirale'?env.KCTableGames:env.KCExtraGames,players=names.slice(0,n),ctx={people:people.slice(0,n),catalog,now:evening,eveningStartedAt:evening},gameId=key==='gluecksspirale'?'game_spiral':'indgame_swinger',prefix=key==='gluecksspirale'?'table_':'ind_';
 let state=core.empty(key),seq=0;
 function run(action,fields={}){const req={gameKey:key,action,gameId,opId:prefix+'v403_'+(++seq),expectedRevision:state.revision,...fields},before=state;state=core.command(state,req,ctx).state;return core.effects(before,state,req,ctx);}
 run('start',{players,config:{...core.defaults?.(key),rounds:2,throws:4},teams:Array.from({length:Math.ceil(n/2)},(_,i)=>({players:players.slice(i*2,i*2+2)})),target:50});
 return {get s(){return state;},run};
}
test('Swingerclub neutral miss uses one throw, preserves standing pins and is distinct from gutter and through throw',()=>{
 const f=fixture(c,'swingerclub'),before=copy(f.s),root={currentEveningStartedAt:evening,persons:people,dashboardActiveGame:'swingerclub',swingerclubState:f.s};
 const turn=c.KCWurf.context(root);assert.equal(turn.name,names[0]);
 assert.equal(c.KCWurf.check(root,evening,c.KCWurf.envelope(turn,{kind:'vorbei'}),true).key,'swingerclub');
 const out=f.run('throw',{kind:'vorbei'});assert.equal(f.s.pairThrows,1);assert.equal(f.s.pairs[0].points,0);assert.deepEqual(copy(f.s.standing),before.standing);assert.equal(c.KCClubGames.current(f.s),names[1]);
 assert.deepEqual(copy(out.changes),[]);assert.deepEqual(copy(out.added),[]);assert.deepEqual(copy(f.s.history.at(-1).physicalThrow),{kind:'vorbei',pins:0});
 assert.equal(c.KCThrows.stats(f.s.history.at(-1).physicalThrow).notThrough,true);
 assert.match(c.renderClubGameBoard(f.s,{dashboard:true}),/Vorbeigeworfen.*Keine Wurfstrafe/);
 assert.deepEqual(copy(f.run('undo').changes),[]);assert.equal(f.s.pairThrows,0);assert.equal(c.KCClubGames.current(f.s),names[0]);
 assert.equal(f.run('throw',{kind:'gosse'}).changes[0].key,'g');assert.equal(f.run('throw',{kind:'miss'}).changes[0].key,'d');
 assert.match(read('js/games/club-games-ui.js'),/kind:\\'vorbei\\'\}\)\">Vorbeigeworfen/);
});
test('spiral TV uses identical scores and teams, including single teams and exact target, without changing app or Blackjack renderer',()=>{
 const f=fixture(c,'gluecksspirale',7);f.run('throw',{kind:'pins',pins:8});
 const tv=parseHTML(c.renderTableGameBoard(f.s,{dashboard:true})).document,app=parseHTML(c.renderTableGameBoard(f.s)).document;
 assert.equal(tv.querySelectorAll('.spiral-tv-token').length,4);assert(tv.querySelector('.spiral-tv-track'));assert.match(tv.querySelector('.tg-spiral-current').textContent,/8\s*\/ 50/);assert.match(tv.querySelector('.spiral-tv-last').textContent,/Marcel.*8 Holz/);assert.equal(app.querySelector('.spiral-tv-track'),null);assert(app.querySelector('.tg-spiral-rounds'));
});
const executable=process.env.CHROMIUM_PATH;
test('visual TV stages fit 1920 and 1280, animate spiral on throws, and keep tablet typography large', {skip:!executable&&'Chromium required'},async()=>{
 const b=await require('playwright').chromium.launch({executablePath:executable,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const p=await b.newPage({viewport:{width:1920,height:1080}});
  const html=read('dashboard.html');await p.setContent(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link\b[^>]*>/g,''));
  for(const [,file] of html.matchAll(/<link rel="stylesheet" href="(css\/[^"?]+)/g))await p.addStyleTag({content:read(file)});
  for(const n of [...files,'dashboard-spiral','dashboard-swinger'])await p.addScriptTag({content:read('js/'+n+'.js')});
  const a=html.indexOf('function fitTvBoard(){'),e=html.indexOf("if(typeof ResizeObserver!=='undefined')",a);await p.addScriptTag({content:'let fitInProgress=false;\n'+html.slice(a,e)});
  const screen=async name=>{if(process.env.TABLET_SCREENSHOT_DIR){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await p.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/'+name+'.png'});}};
  for(const [w,h,n] of [[1920,1080,8],[1280,720,16]]){
   await p.setViewportSize({width:w,height:h});
   const sp=fixture(c,'gluecksspirale',n);for(let i=0;i<Math.min(n,6);i++)sp.run('throw',{kind:'pins',pins:5});
   const scope='spiral-'+w;
   await p.evaluate(({s,scope})=>{const box=document.getElementById('game-body');box.innerHTML='<div class="tv-board tg-tv-board">'+renderTableGameBoard(s,{dashboard:true})+'</div>';KCSpiralTV.update(box,s,scope);fitTvBoard();},{s:sp.s,scope});
   await p.waitForTimeout(100);
   sp.run('throw',{kind:'pins',pins:7});
   await p.evaluate(({s,scope})=>{const box=document.getElementById('game-body');box.innerHTML='<div class="tv-board tg-tv-board">'+renderTableGameBoard(s,{dashboard:true})+'</div>';KCSpiralTV.update(box,s,scope);fitTvBoard();},{s:sp.s,scope});
   assert(await p.evaluate(()=>KCSpiralTV.inspect().animation));await p.waitForTimeout(1250);
   const actual=await p.evaluate(()=>KCSpiralTV.inspect());assert.equal(actual.animation,false);assert.deepEqual(actual.positions,copy(sp.s.scores));
   await p.evaluate(({s,scope})=>{const box=document.getElementById('game-body');box.innerHTML='<div class="tv-board tg-tv-board">'+renderTableGameBoard(s,{dashboard:true})+'</div>';KCSpiralTV.update(box,s,scope);fitTvBoard();},{s:sp.s,scope});assert.equal(await p.evaluate(()=>KCSpiralTV.inspect().animation),false);assert.equal(await p.locator('.spiral-tv-track canvas').count(),1);
   const fit=await p.evaluate(()=>{const el=document.querySelector('.tg-spiral-tv'),a=el.querySelector('.spiral-tv-arena'),r=el.querySelector('.tg-spiral-teams');return {canvas:el.querySelector('canvas').width,arena:a.clientHeight,teamScroll:r.scrollHeight,teamHeight:r.clientHeight};});assert(fit.canvas>100&&fit.arena>100&&fit.teamScroll<=fit.teamHeight+2,JSON.stringify(fit));
   await screen('v403-spiral-'+w);
   const sw=fixture(c,'swingerclub',n);sw.run('throw',{kind:'pins',knocked:[1,2,3,4]});
   const showSwing=async()=>p.evaluate(({s,scope})=>{KCSpiralTV.update(null);const box=document.getElementById('game-body');box.innerHTML='<div class="tv-board">'+renderClubGameBoard(s,{dashboard:true})+'</div>';KCSwingerTV.update(box,s,scope);fitTvBoard();},{s:sw.s,scope:'swing-'+w});
   await showSwing();assert.equal(await p.locator('.swinger-tv-lane.shot').count(),0);sw.run('throw',{kind:'vorbei'});await showSwing();assert.equal(await p.locator('.swinger-tv-lane.shot-miss').count(),1);await p.waitForTimeout(1100);await showSwing();assert.equal(await p.locator('.swinger-tv-lane.shot-miss').count(),0);
   const swingerFit=await p.evaluate(()=>{const el=document.querySelector('.swinger-tv-board'),a=el.querySelector('.swinger-tv-arena'),r=el.querySelector('.swinger-tv-ranking ol');return {players:r.children.length,pins:el.querySelectorAll('.swinger-tv-pin:not(.is-down)').length,arena:a.clientHeight,scroll:r.scrollHeight,height:r.clientHeight};});assert.equal(swingerFit.players,n);assert.equal(swingerFit.pins,5);assert(swingerFit.arena>100&&swingerFit.scroll<=swingerFit.height+2,JSON.stringify(swingerFit));
   assert.equal(await p.evaluate(()=>KCSpiralTV.inspect()),null);await screen('v403-swinger-'+w);
  }
  const tablet=read('getraenke-abrechnung.html');await p.setViewportSize({width:1033,height:690});await p.setContent(tablet.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link\b[^>]*>/g,''));
  for(const [,file] of tablet.matchAll(/<link rel="stylesheet" href="(css\/[^"?]+)/g))await p.addStyleTag({content:read(file)});
  await p.addScriptTag({content:read('js/games/table-games-core.js')});
  const sp=fixture(c,'gluecksspirale',8);await p.evaluate(s=>{document.getElementById('loading-screen').style.display='none';const app=document.querySelector('#app');app.style.display='block';app.innerHTML='<main style="padding:12px"><div id="gluecksspirale-board">'+renderTableGameBoard(s)+'</div></main>';},sp.s);
  assert.equal(await p.locator('.tg-spiral-names').first().evaluate(e=>getComputedStyle(e).fontSize),'19px');await screen('v403-spiral-tablet');
 }finally{await b.close();}
});

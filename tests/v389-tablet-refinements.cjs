const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{parseHTML}=require('linkedom');
const read=p=>fs.readFileSync(p,'utf8');
function cowGame(dashboard=false,bonus=10){
 const {document,window}=parseHTML('<html><body><main></main></body></html>'),animations=[],c={document,console};c.window=c;vm.createContext(c);
 for(const f of ['js/game-player-rows.js','js/evening-counters.js','js/games/club-games-core.js','js/games/additional-core.js','js/games/expansion-core.js','js/games/extra-core.js','js/games/additional-view.js','js/games/expansion-view.js'])vm.runInContext(read(f),c);
 const M=c.KCExtraGames,players=['Anna','Ben'],ctx={people:players.map((name,i)=>({name,present:true,tisch:i?'T1':'T2'})),seatingOrder:['Anna',...Array(7).fill(''),'Ben'],now:'2026-12-14T08:30:00Z',eveningStartedAt:'today'};let state=M.empty('kuhstall'),sequence=0;
 function command(action,fields={}){state=M.command(state,{action,gameKey:'kuhstall',gameId:'indgame_cow_visual',opId:'ind_cow_'+(++sequence),expectedRevision:state.revision,...fields},ctx).state;return state;}
 command('start',{players,config:{...M.defaults('kuhstall'),cowCount:3,cowNumbers:[5],bonus}});
 function paint(){document.querySelector('main').innerHTML=c.renderExpansionGameBoard(state,{dashboard});for(const chip of document.querySelectorAll('[data-exp-cow] .exp-game-chip')){const cow=Number(chip.closest('[data-exp-cow]').dataset.expCow);chip.getBoundingClientRect=()=>({left:100+cow*200,top:180,width:64,height:64});}for(const can of document.querySelectorAll('.exp-milk-can'))can.getBoundingClientRect=()=>({left:can.closest('[data-exp-milk]').dataset.expMilk==='T1'?20:800,top:500,width:60,height:80});for(const el of document.querySelectorAll('*'))el.animate=(frames,options)=>{const a={element:el,frames,options};animations.push(a);return a;};
  const create=document.createElement.bind(document);document.createElement=(...args)=>{const el=create(...args);el.animate=(frames,options)=>{const a={element:el,frames,options};animations.push(a);return a;};return el;};c.animateExpansionBoard(document.querySelector('main'),state);document.createElement=create;
 }
 return {c,document,window,command,paint,animations,get state(){return state;}};
}
for(const dashboard of [false,true])test((dashboard?'TV':'App')+': milk bonus labels, actual flight origin, duplicate paints, undo and reduced motion preserve game state',()=>{
 const g=cowGame(dashboard);g.paint();g.command('throw',{kind:'pins',pins:5});g.paint();
 if(!dashboard){const chip=g.document.querySelector('[data-exp-cow="1"] button');chip.getBoundingClientRect=()=>({left:360,top:200,width:64,height:64});chip.dispatchEvent(new g.window.Event('click',{bubbles:true}));}
 g.command('choose',{value:5,cow:1});const saved=JSON.stringify(g.state);g.paint();
 const notice=g.document.querySelector('[data-exp-cow="1"] .exp-cow-cleared');assert.match(notice.textContent,/Gemolken/);assert.match(notice.textContent,/\+10 Punkte/);assert(notice.textContent.includes(g.state.teams.find(t=>t.id===g.state.history.at(-1).milkChange.team).name));assert(!g.document.querySelector('.exp-rules-summary'));
 const flight=g.animations.find(a=>a.element.className==='exp-milk-flight');assert(flight);assert.equal(flight.frames[0].left,dashboard?'332px':'392px');assert.equal(flight.frames[0].top,dashboard?'212px':'232px');assert.equal(flight.frames.at(-1).top,'540px');assert(flight.frames[1].top!=='212px');flight.onfinish();assert(!g.document.querySelector('.exp-milk-flight'));
 const count=g.animations.length;g.paint();assert.equal(g.animations.length,count,'same sync frame never replays the animation');assert.equal(JSON.stringify(g.state),saved,'rendering and animation never change a score or event');
 g.command('undo');g.paint();assert(!g.document.querySelector('.exp-cow-cleared'));assert.equal(g.animations.length,count,'undo never replays a forward flight');
 g.c.matchMedia=()=>({matches:true});g.command('choose',{value:5,cow:0});g.paint();assert.equal(g.animations.length,count,'reduced motion creates no flight');
 const other=cowGame(dashboard,25);other.command('throw',{kind:'pins',pins:5});other.command('choose',{value:5,cow:0});other.paint();assert.match(other.document.querySelector('.exp-cow-cleared').textContent,/\+25 Punkte/);assert(!other.animations.length,'initial hydration does not replay a historical event');
});
// Reproduce a completed five-round stock ledger, not just the first empty round.
function finishedStockMarkup(){
 const c={console};c.window=c;vm.createContext(c);
 for(const f of ['js/game-player-rows.js','js/evening-counters.js','js/games/club-games-core.js','js/games/additional-core.js','js/games/expansion-core.js','js/games/extra-core.js','js/games/additional-view.js','js/games/expansion-view.js'])vm.runInContext(read(f),c);
 const M=c.KCExtraGames,players=['Alexander Mustermann','Armin Burghardt','Thomas Huckes','Maximilian Weber',...Array.from({length:12},(_,i)=>'Kegler '+(i+5))];
 const ctx={people:players.map(name=>({name,present:true})),now:'2026-12-29T18:00:00Z',eveningStartedAt:'today'};
 let s=M.empty('boerse'),seq=0;
 const run=(action,fields)=>{s=M.command(s,{action,gameKey:'boerse',gameId:'indgame_five_rounds',opId:'ind_stock_'+(++seq),expectedRevision:s.revision,...fields},ctx).state;};
 run('start',{players,config:{...M.defaults('boerse'),rounds:5}});
 for(let i=0;i<80;i++){run('stake',{stake:25});run('throw',{kind:'pins',pins:6+i%4});}
 assert(s.finished);assert(s.players.every(n=>s.rows[n].length===5));
 return c.renderExpansionGameBoard(s,{avatar:()=>'<span class="gs-avatar">AB</span>'});
}
function toastMarkup(surface){
 const {document}=parseHTML('<html><body></body></html>'),c={document,Intl,ACTIVE_CLUB:'test',performance:{now:()=>0},setTimeout:()=>1,clearTimeout(){},requestAnimationFrame:()=>1,cancelAnimationFrame(){},getAvatarHtml:()=>'<span class="person-avatar">J</span>'};c.window=c;vm.createContext(c);for(const file of ['js/dashboard-layout.js','js/penalty-categories.js','js/penalty-booking-toasts.js'])vm.runInContext(read(file),c);
 const labels=['Gosse','9er','Kranz','Durchgeworfen','Klingel','1. Verlierer','2. Verlierer','3. Verlierer','Kugel bringen','Lustwurf','Schnapszahl','Kugel fällt','Verhungern','Anschreiben'];
 const before={currentEveningStartedAt:'today',STRAFEN:labels.map((label,i)=>({key:'s'+i,label})),strafPrices:{s2:1},persons:Array.from({length:16},(_,i)=>({name:'Spieler '+(i+1),strafen:{s2:0},strafTotal:0}))},after=JSON.parse(JSON.stringify(before));after.persons.forEach(p=>{p.strafen.s2=1;p.strafTotal=1;});
 c.KCPenaltyBookingToasts.configure({surface});c.KCPenaltyBookingToasts.committed(before,after);const host=document.getElementById('penalty-booking-toasts');host.firstElementChild.style.opacity='1';host.firstElementChild.style.transform='none';return host.outerHTML;
}
test('tablet number choices, booking feedback, avatar insets and status positions fit actual markup',{skip:!process.env.CHROMIUM_PATH&&'Working Chromium required',timeout:420000},async()=>{
 const raw=process.env.KC_REFINEMENT_FIXTURE?read(process.env.KC_REFINEMENT_FIXTURE):await require('./helpers/tablet-refinements-fixture.cjs').populated(),{isolated}=require('./helpers/app-display-fixture.cjs');
 const browser=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage();await page.route('**/*',r=>r.abort());await page.setContent(isolated(raw));
  for(const [width,height]of [[1722,950],[1033,1722],[1325,731]]){
   await page.setViewportSize({width,height});await page.locator('html').evaluate(e=>e.dataset.kcApplication='main');
   const positions=()=>page.locator('.status-bar .stat').evaluateAll(nodes=>nodes.map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]}));
   const initial=await positions();const dividers=await page.addStyleTag({content:'.status-bar .stat::after{content:""!important;display:block!important;position:absolute;top:8%;bottom:8%;right:-5px;border-right:1px solid #293d6e30}'});assert.deepEqual(await positions(),initial,'removing decorative lines never shifts a metric');await dividers.evaluate(e=>e.remove());
   assert(await page.locator('.status-bar .stat').first().evaluate(e=>getComputedStyle(e,'::after').display==='none'));
   await page.evaluate(()=>displaySample('boerse'));
   const stake=await page.locator('#tab-boerse .exp-stake').evaluate(e=>{
    const controls=[...e.querySelectorAll('button,input')].map(n=>{const r=n.getBoundingClientRect();return {w:r.width,h:r.height,font:parseFloat(getComputedStyle(n).fontSize),left:r.left,right:r.right};});
    return {controls,quick:e.querySelector('.exp-stake-quick').children.length,fixed:e.querySelector('.exp-stake-fixed').children.length,steps:e.querySelector('.exp-stake-steps').children.length,overflow:e.scrollWidth-e.clientWidth};
   });
   assert.equal(stake.quick,5);assert.equal(stake.fixed,4);assert.equal(stake.steps,6);assert.equal(stake.controls.length,19);
   assert(stake.controls.every(t=>t.w>=48&&t.h>=70&&t.font>=22&&t.left>=0&&t.right<=width+1)&&stake.overflow<2,JSON.stringify({width,stake}));
   assert(await page.locator('#boerse-board .stock-rate-preview').count()>=9);
   assert(await page.locator('#boerse-board .stock-round-table tbody tr').count()>=2);
   const aligned=await page.locator('#boerse-board .stock-round-table table').evaluate(table=>{
    const rows=[...table.querySelectorAll('tbody tr')].map(row=>[...row.cells].map(cell=>cell.getBoundingClientRect().left));
    return rows.every(row=>row.length===rows[0].length&&row.every((x,i)=>Math.abs(x-rows[0][i])<1));
   });assert(aligned,'fixed round columns align across players');
   const rowSize=await page.locator('#boerse-board .stock-round-table tbody tr').first().evaluate(row=>({name:row.cells[0].getBoundingClientRect().width,height:row.getBoundingClientRect().height,points:parseFloat(getComputedStyle(row.querySelector('.stock-value-cell .exp-number')).fontSize)}));
   assert(rowSize.name>=250&&rowSize.name<=280&&rowSize.height>=70&&rowSize.points>=20,JSON.stringify({width,rowSize}));
   const finished=await page.locator('#boerse-board').evaluate((host,markup)=>{
    const original=host.innerHTML;host.innerHTML=markup;
    const table=host.querySelector('.stock-round-table table'),rows=[...table.tBodies[0].rows];
    const rects=rows.map(row=>[...row.cells].map(cell=>cell.getBoundingClientRect()));
    const names=rows.map(row=>{
     const strong=row.querySelector('.stock-name-cell .exp-person strong'),node=strong.firstChild,text=node.textContent;
     const words=[...text.matchAll(/\S+/g)].map(word=>{const range=document.createRange();range.setStart(node,word.index);range.setEnd(node,word.index+word[0].length);return range.getClientRects().length;});
     return {text,width:strong.getBoundingClientRect().width,words};
    });
    const data={count:rows.length,columns:rects[0].length,nameWidth:rects[0][0].width,rowHeight:rects[0][0].height,tableWidth:table.getBoundingClientRect().width,wrapWidth:table.parentElement.clientWidth,aligned:rects.every(row=>row.every((r,i)=>Math.abs(r.left-rects[0][i].left)<1)),names};
    host.innerHTML=original;return data;
   },finishedStockMarkup());
   assert(finished.count===16&&finished.columns===12&&finished.nameWidth>=250&&finished.rowHeight>=70&&finished.tableWidth<=finished.wrapWidth+2&&finished.aligned&&finished.names.every(n=>n.width>=150&&n.words.every(count=>count===1)),JSON.stringify({width,finished}));

   for(const [view,selector,count]of [['siebener','.ind-place button',7],['tausend','.thousand-arrange button',6],['poker','.poker-cards label',5],['kuhstall','.exp-udder button',1]]){
    await page.evaluate(view=>displaySample(view),view);const targets=await page.locator('#tab-'+view+' '+selector).evaluateAll(nodes=>nodes.filter(e=>e.getBoundingClientRect().width).map(e=>{const r=e.getBoundingClientRect();return {w:r.width,h:r.height,font:parseFloat(getComputedStyle(e).fontSize),left:r.left,right:r.right};}));
    assert(targets.length>=count&&targets.every(t=>t.w>=48&&t.h>=48&&t.font>=26&&t.left>=0&&t.right<=width+1),JSON.stringify({view,width,targets}));
    if(view==='kuhstall'){
     const scores=await page.locator('.exp-milk-teams').evaluate(root=>{const r=root.getBoundingClientRect(),mid=r.left+r.width/2;return [...root.querySelectorAll('.exp-milk-score>b')].map(e=>{const range=document.createRange();range.selectNodeContents(e);const b=range.getBoundingClientRect();return {left:b.left-mid,right:b.right-mid};});});
     assert(scores[0].right<=0&&scores[0].right> -50&&scores[1].left>=0&&scores[1].left<50,'both scores sit beside the middle: '+JSON.stringify(scores));
    }
   }
   for(const view of ['drinks','penalties']){await page.evaluate(v=>displaySample(v),view);const offsets=await page.locator((view==='drinks'?'#drinks-body':'#strafen-body')+' .table-avatar').evaluateAll(nodes=>nodes.map(e=>e.getBoundingClientRect().left-e.closest('td').getBoundingClientRect().left));assert(offsets.length&&offsets.every(x=>x>=5.5),'avatars are inset from the frame: '+view);}
   for(const surface of ['app','dashboard']){
    await page.locator('html').evaluate((e,surface)=>e.dataset.kcApplication=surface==='app'?'main':'dashboard',surface);
    await page.locator('#penalty-booking-toasts').evaluateAll(nodes=>nodes.forEach(n=>n.remove()));await page.evaluate(html=>document.body.insertAdjacentHTML('beforeend',html),toastMarkup(surface));
    const sizes=await page.locator('#penalty-booking-toasts').evaluate(host=>({width:host.getBoundingClientRect().width,overflow:host.scrollWidth-host.clientWidth,rows:[...host.querySelectorAll('tbody tr')].map(e=>e.getBoundingClientRect().height),font:parseFloat(getComputedStyle(host.querySelector('tbody b')).fontSize)}));
    assert(sizes.overflow<2&&sizes.rows.every(h=>h>=(surface==='app'?34:35)),JSON.stringify({surface,width,sizes}));if(surface==='app')assert(sizes.width<=width*.925&&sizes.font>=18,'narrower tablet toast with readable numbers');
   }
  }
 }finally{await browser.close();}
});
test('Poker score table and hand ranking both fill their TV area',{skip:!process.env.CHROMIUM_PATH&&'Working Chromium required',timeout:30000},async()=>{
 const browser=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage({viewport:{width:1920,height:1080}});await page.route('**/*',r=>r.abort());
  const html=read('dashboard.html'),css=[...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n')+'\n'+[...html.matchAll(/<link[^>]+href="(css\/[^"?]+)[^"]*"/g)].map(m=>read(m[1])).join('\n'),fit=html.slice(html.indexOf('function fitClassicScoreTable('),html.indexOf('function fitHektikBoard('));
  for(const count of [2,8,16]){const f=require('./helpers/uniform-scoreboard-fixture.cjs').create(count),root=f.document.createElement('section');root.innerHTML=f.markup('poker',f.state('poker'));f.c.KCPlayerRows.styleSoloRows(root,f.people);
   for(const [w,h]of [[1260,820],[850,480],[480,410]]){
    await page.setContent('<style>'+css+'body{display:block;height:auto;overflow:auto}.stage-body{display:block;width:'+w+'px;height:'+h+'px;padding:12px;box-sizing:border-box}</style><main id="game-body"><section class="stage-body">'+root.innerHTML+'</section></main><script>'+fit+';fitClassicScoreTable(document.querySelector(".stage-body"),document.querySelector(".tv-board"));</script>');
    const sizes=await page.locator('.classic-table-and-ranking').evaluate(e=>{const table=e.querySelector('table').getBoundingClientRect(),scroll=e.querySelector('.ind-table-scroll').getBoundingClientRect(),list=e.querySelector('.poker-ranking-list'),r=list.getBoundingClientRect(),items=[...list.children].map(c=>c.getBoundingClientRect());return {table:table.height,scroll:scroll.height,list:r.height,span:items.at(-1).bottom-items[0].top,overflow:list.scrollHeight-list.clientHeight,horizontal:list.scrollWidth-list.clientWidth};});
    assert(Math.abs(sizes.table-sizes.scroll)<3&&Math.abs(sizes.list-sizes.span)<3&&sizes.overflow<2&&sizes.horizontal<2,JSON.stringify({w,h,count,sizes}));
   }
  }
 }finally{await browser.close();}
});

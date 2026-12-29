const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm'),{spawnSync}=require('node:child_process');
const read=f=>fs.readFileSync(f,'utf8'),chromium=process.env.CHROMIUM_PATH||['chromium','chromium-browser','google-chrome'].find(cmd=>spawnSync(cmd,['--version'],{timeout:5000}).status===0);
test('real Chromium: expansion boards, Pfälzerspiel and Poker use TV space without clipping at 7/16 players, eight teams, large capital and narrow TV panels',{skip:!chromium&&'Chromium unavailable',timeout:90000},async()=>{
 const c={};c.window=c;vm.createContext(c);for(const file of ['js/games/club-games-core.js','js/games/additional-core.js','js/games/expansion-core.js','js/games/extra-core.js','js/games/expansion-view.js','js/games/additional-view.js','js/games/extra-view.js','js/game-player-rows.js'])vm.runInContext(read(file),c);
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kc-exp-tv-'));try{
 const people=Array.from({length:16},(_,i)=>({name:'Kegler '+(i+1),present:true,tisch:i%2?'T2':'T1'})),states={},sections=[];
 for(const [w,h,count] of [[1260,820,7],[850,480,16],[480,410,16]])for(const key of c.KCExpansionGames.keys)for(const digits of key==='tresor'?[4,9]:[4]){
  const context={people:people.slice(0,count),seatingOrder:Array.from({length:16},(_,i)=>people[(i%8)*2+(i<8?1:0)]?.name),now:'2026-12-03T19:00:00Z',eveningStartedAt:'today'},s=c.KCExtraGames.command(null,{action:'start',gameKey:key,gameId:'indgame_layout',opId:'ind_start',expectedRevision:0,players:people.slice(0,count).map(p=>p.name),config:{...c.KCExpansionGames.defaults(key),...(key==='tresor'?{digits}:key==='platteputzen'?{startNumbers:[5,6,7,10,12,16,19,21,24,27,34,42,49,56,62,99]}:{})}},context).state;
  if(key==='boerse'){for(const [i,n] of s.players.entries())s.scores[n]=123456789012.34/(i+1);s.index=2;}
  if(key==='ansagen')s.scores[s.players[0]]=7;
  const id=key+'-'+w+(digits===9?'-9':'');states[id]=s;
  sections.push('<section class="stage-body" data-sample="'+id+'" style="width:'+w+'px;height:'+h+'px;padding:12px;box-sizing:border-box"><div class="tv-board">'+c.renderExpansionGameBoard(s,{dashboard:true})+'</div></section>');
 }
 for(const [w,h,count] of [[1260,820,7],[850,480,16],[480,410,16]])for(const key of ['pfaelzer','poker']){
  const players=people.slice(0,count).map(p=>p.name);
  const context={people:people.slice(0,count),now:'2026-12-03T19:00:00Z',eveningStartedAt:'today'};
  let s=c.KCExtraGames.command(null,{action:'start',gameKey:key,gameId:'indgame_pfalz',opId:'ind_pfalz_start',expectedRevision:0,players,config:c.KCExtraGames.defaults(key)},context).state;
  for(let i=0;key==='pfaelzer'&&i<players.length;i++){
   s=c.KCExtraGames.command(s,{action:'throw',gameKey:key,gameId:s.id,opId:'ind_pfalz_throw_'+i,expectedRevision:s.revision,kind:'pins',pins:w===850?4:i%9+1},context).state;
  }
  sections.push('<section class="stage-body" data-classic="'+key+'" data-players="'+count+'" style="width:'+w+'px;height:'+h+'px;padding:12px;box-sizing:border-box"><div class="tv-board">'+c.renderClassicGameBoard(s)+'</div></section>');
 }
 const html=read('dashboard.html'),base=[...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map(m=>m[1]).join('\n'),links=[...html.matchAll(/<link[^>]+href="(css\/[^"?]+)[^"]*"[^>]*>/g)].map(m=>read(m[1])).join('\n');
 const fit=html.slice(html.indexOf('function fitExpansionBoard('),html.indexOf('function fitTvBoard('));
 const fitClassic=html.slice(html.indexOf('function fitClassicScoreTable('),html.indexOf('function fitHektikBoard('));
 const gutterRow='<aside class="dashboard-side-full" style="width:190px"><div id="gutters"><div class="listrow gutter-leader"><span class="name"><span class="tv-buy-indicators"><i class="tv-buy-dot"></i><i class="tv-buy-dot"></i><i class="tv-buy-dot"></i></span><span class="gutter-name">Alexander Mustermann</span></span><span class="gutter-tally"><span></span><span></span><span></span><span></span></span><span class="value gutter-count">4 ×</span></div></div></aside>';
 const fixture='<!doctype html><meta charset="utf-8"><style>'+base+'\n'+links+'\nbody{display:block;width:2000px;height:auto;overflow:auto}.stage-body{display:block;position:relative;overflow:hidden}.tv-board{max-width:none}</style><main id="game-body">'+sections.join('')+'</main>'+gutterRow+'<script>const fixtures='+JSON.stringify(states)+';let sample;const gameState=()=>fixtures[sample];'+read('js/table-alignment.js')+fit+fitClassic+`\nconst errors=[];for(const area of document.querySelectorAll('[data-sample]')){sample=area.dataset.sample;const board=area.querySelector('.tv-board');fitExpansionBoard(area,board);const game=board.querySelector('.exp-board');for(const selector of ['.exp-board','.exp-stock-table','.exp-connect-stage','.exp-side','.exp-connect-center','.exp-safe','.exp-safe-members','.exp-safe-door','.exp-code','.exp-number','.exp-capital','.exp-plate-table','.exp-cow','.exp-milk-team','.exp-forecast-table','.exp-stock-rates'])for(const el of board.querySelectorAll(selector)){if(el.scrollHeight>el.clientHeight+2||el.scrollWidth>el.clientWidth+2)errors.push(sample+' '+selector+' clipped '+el.scrollWidth+'/'+el.clientWidth+' x '+el.scrollHeight+'/'+el.clientHeight);}if(/^(boerse|platteputzen|ansagen)-/.test(sample)){const wrap=game.querySelector('.exp-stock-table'),table=wrap.querySelector('table');if(table.getBoundingClientRect().height<wrap.clientHeight-5)errors.push(sample+' leaves unused table height');}if(sample.startsWith('boerse-')){const hint=game.querySelector('.stock-overtake'),rect=hint.getBoundingClientRect(),table=game.querySelector('.stock-last-throw').getBoundingClientRect();if(!hint.querySelector('.stock-overtake-target')||rect.width<=0||rect.height<=0||(game.classList.contains('stock-narrow')?rect.top<table.bottom-2:rect.left<table.right-2))errors.push(sample+' overtake hint overlaps scoreboard');}if(sample.startsWith('platteputzen-')){const active=game.querySelector('.exp-plate-table .is-current'),name=active.querySelector('.exp-person'),throws=active.querySelector('.exp-plate-throws');if(getComputedStyle(name).outlineStyle!=='none'||getComputedStyle(throws).textAlign!=='center'||getComputedStyle(active.cells[0]).borderLeftStyle!=='solid')errors.push(sample+' has inconsistent player or throw styling');}if(sample.startsWith('ansagen-')){const active=game.querySelector('.exp-forecast-table tr.is-current'),strikes=active.querySelector('td.exp-forecast-strikes');if(!strikes.classList.contains('kc-numeric-cell')||getComputedStyle(strikes).textAlign!=='center'||getComputedStyle(active.cells[0]).borderLeftStyle!=='solid')errors.push(sample+' has inconsistent player or strike styling');}if(board.getBoundingClientRect().bottom>area.getBoundingClientRect().bottom+2)errors.push(sample+' outside panel');}for(const area of document.querySelectorAll('[data-classic]')){
 const board=area.querySelector('.tv-board'),scroll=board.querySelector('.ind-table-scroll'),table=scroll.querySelector('table');
 const label=area.dataset.classic+' '+area.clientWidth;
 const name=table.querySelector('tbody th');
 name.classList.add('solo-player-label','player-start-slot');
 name.insertAdjacentHTML('afterbegin','<span class="player-start-marker"></span><span class="solo-player-avatar">K</span>');
 name.style.setProperty('--solo-player-color','#123456');
 fitClassicScoreTable(area,board);
 const names=[...board.querySelectorAll('.pfaelzer-number-players .pfaelzer-name')];
 if(area.dataset.classic==='pfaelzer'&&names.filter(name=>{const rect=name.getBoundingClientRect();return rect.height>0&&rect.bottom<=scroll.getBoundingClientRect().top;}).length!==Number(area.dataset.players))errors.push(label+' hides assigned names');
 if(getComputedStyle(name).borderLeftColor!=='rgb(18, 52, 86)')errors.push(label+' missing player color');
 const tableSize=table.getBoundingClientRect(),scrollSize=scroll.getBoundingClientRect();
 if(Math.abs(tableSize.height-scrollSize.height)>3||Math.abs(tableSize.width-scrollSize.width)>3)errors.push(label+' table does not fit '+tableSize.width+'/'+scrollSize.width+' x '+tableSize.height+'/'+scrollSize.height);
}
const row=document.querySelector('#gutters .listrow'),gutterName=row.querySelector('.gutter-name'),tally=row.querySelector('.gutter-tally');
const gutterStyle=getComputedStyle(gutterName),marks=tally.getBoundingClientRect(),badge=row.querySelector('.gutter-count').getBoundingClientRect();
if(gutterStyle.whiteSpace!=='nowrap'||gutterStyle.textOverflow!=='ellipsis'||gutterName.scrollWidth<=gutterName.clientWidth)errors.push('Gossenkönig does not truncate long names');
if(tally.firstElementChild.getBoundingClientRect().left<=row.getBoundingClientRect().left+row.clientWidth*.5||Math.abs(badge.left-marks.right)>6||Math.abs(marks.top+marks.height/2-badge.top-badge.height/2)>1)errors.push('Gossenkönig tally not aligned beside the count '+[marks.left,row.getBoundingClientRect().left,row.clientWidth,badge.left,marks.right,marks.top,marks.height,badge.top,badge.height].join('/'));
document.body.dataset.layoutErrors=JSON.stringify(errors);</script>`;
 const file=path.join(dir,'fixture.html');fs.writeFileSync(file,fixture);
 if(process.env.PLAYWRIGHT_MODULE){
  const browser=await require(process.env.PLAYWRIGHT_MODULE).chromium.launch({executablePath:chromium,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  try{const page=await browser.newPage({viewport:{width:2000,height:1200}});await page.setContent(fixture);const errors=await page.getAttribute('body','data-layout-errors');assert.deepEqual(JSON.parse(errors),[]);if(process.env.KC_LAYOUT_SCREENSHOT_DIR)for(const key of ['boerse','viergewinnt','tresor'])await page.locator('[data-sample="'+key+'-850"]').screenshot({path:path.join(process.env.KC_LAYOUT_SCREENSHOT_DIR,'v355-'+key+'.png')});}finally{await browser.close();}
 }else{
  const result=spawnSync(chromium,['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-first-run','--window-size=2000,1200','--user-data-dir='+path.join(dir,'profile'),'--dump-dom','file://'+file],{encoding:'utf8',timeout:60000,maxBuffer:10e6});
  assert.equal(result.status,0,result.stderr);const {parseHTML}=require('linkedom'),doc=parseHTML(result.stdout).document;assert(doc.body.hasAttribute('data-layout-errors'),'browser script executed');assert.deepEqual(JSON.parse(doc.body.dataset.layoutErrors),[]);
 }
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

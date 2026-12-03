const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm'),{spawnSync}=require('node:child_process');
const read=f=>fs.readFileSync(f,'utf8'),chromium=process.env.CHROMIUM_PATH||['chromium','chromium-browser','google-chrome'].find(cmd=>spawnSync(cmd,['--version'],{timeout:5000}).status===0);
test('real Chromium: all three boards use TV space without clipping at 7/16 players, eight teams, large capital and narrow TV panels',{skip:!chromium&&'Chromium unavailable',timeout:90000},async()=>{
 const c={};c.window=c;vm.createContext(c);for(const file of ['js/games/club-games-core.js','js/games/expansion-core.js','js/games/extra-core.js','js/games/expansion-view.js'])vm.runInContext(read(file),c);
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kc-exp-tv-'));try{
 const people=Array.from({length:16},(_,i)=>({name:'Kegler '+(i+1),present:true,tisch:i%2?'T2':'T1'})),states={},sections=[];
 for(const [w,h,count] of [[1260,820,7],[850,480,16],[480,410,16]])for(const key of c.KCExpansionGames.keys)for(const digits of key==='tresor'?[4,9]:[4]){
  const context={people:people.slice(0,count),now:'2026-12-03T19:00:00Z',eveningStartedAt:'today'},s=c.KCExtraGames.command(null,{action:'start',gameKey:key,gameId:'indgame_layout',opId:'ind_start',expectedRevision:0,players:people.slice(0,count).map(p=>p.name),config:{...c.KCExpansionGames.defaults(key),...(key==='tresor'?{digits}:{})}},context).state;
  if(key==='boerse')for(const [i,n] of s.players.entries())s.scores[n]=123456789012.34/(i+1);
  const id=key+'-'+w+(digits===9?'-9':'');states[id]=s;
  sections.push('<section class="stage-body" data-sample="'+id+'" style="width:'+w+'px;height:'+h+'px;padding:12px;box-sizing:border-box"><div class="tv-board">'+c.renderExpansionGameBoard(s,{dashboard:true})+'</div></section>');
 }
 const html=read('dashboard.html'),base=[...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map(m=>m[1]).join('\n'),links=[...html.matchAll(/<link[^>]+href="(css\/[^"?]+)[^"]*"[^>]*>/g)].map(m=>read(m[1])).join('\n');
 const fit=html.slice(html.indexOf('function fitExpansionBoard('),html.indexOf('function fitTvBoard('));
 const fixture='<!doctype html><meta charset="utf-8"><style>'+base+'\n'+links+'\nbody{display:block;width:2000px;height:auto;overflow:auto}.stage-body{display:block;position:relative;overflow:hidden}.tv-board{max-width:none}</style>'+sections.join('')+'<script>const fixtures='+JSON.stringify(states)+';let sample;const gameState=()=>fixtures[sample];'+fit+`\nconst errors=[];for(const area of document.querySelectorAll('[data-sample]')){sample=area.dataset.sample;const board=area.querySelector('.tv-board');fitExpansionBoard(area,board);const game=board.querySelector('.exp-board');for(const selector of ['.exp-board','.exp-stock-table','.exp-connect-stage','.exp-side','.exp-connect-center','.exp-safe','.exp-safe-members','.exp-safe-door','.exp-code','.exp-number','.exp-capital'])for(const el of board.querySelectorAll(selector)){if(el.scrollHeight>el.clientHeight+2||el.scrollWidth>el.clientWidth+2)errors.push(sample+' '+selector+' clipped '+el.scrollWidth+'/'+el.clientWidth+' x '+el.scrollHeight+'/'+el.clientHeight);}if(board.getBoundingClientRect().bottom>area.getBoundingClientRect().bottom+2)errors.push(sample+' outside panel');}document.body.dataset.layoutErrors=JSON.stringify(errors);</script>`;
 const file=path.join(dir,'fixture.html');fs.writeFileSync(file,fixture);
 if(process.env.PLAYWRIGHT_MODULE){
  const browser=await require(process.env.PLAYWRIGHT_MODULE).chromium.launch({executablePath:chromium,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--single-process','--no-zygote','--disable-gpu']});
  try{const page=await browser.newPage({viewport:{width:2000,height:1200}});await page.setContent(fixture);const errors=await page.getAttribute('body','data-layout-errors');assert.deepEqual(JSON.parse(errors),[]);if(process.env.KC_LAYOUT_SCREENSHOT_DIR)for(const key of ['boerse','viergewinnt','tresor'])await page.locator('[data-sample="'+key+'-850"]').screenshot({path:path.join(process.env.KC_LAYOUT_SCREENSHOT_DIR,'v355-'+key+'.png')});}finally{await browser.close();}
 }else{
  const result=spawnSync(chromium,['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-first-run','--window-size=2000,1200','--user-data-dir='+path.join(dir,'profile'),'--dump-dom','file://'+file],{encoding:'utf8',timeout:60000,maxBuffer:10e6});
  assert.equal(result.status,0,result.stderr);const {parseHTML}=require('linkedom'),doc=parseHTML(result.stdout).document;assert(doc.body.hasAttribute('data-layout-errors'),'browser script executed');assert.deepEqual(JSON.parse(doc.body.dataset.layoutErrors),[]);
 }
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

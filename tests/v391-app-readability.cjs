const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{parseHTML}=require('linkedom');
const read=p=>fs.readFileSync(p,'utf8'),css=read('css/app-readability.css');
function cowMarkup(count,length,dashboard=false){
 const c={console,document:parseHTML('<html><body></body></html>').document};c.window=c;vm.createContext(c);
 for(const f of ['js/game-player-rows.js','js/evening-counters.js','js/games/club-games-core.js','js/games/additional-core.js','js/games/expansion-core.js','js/games/extra-core.js','js/games/additional-view.js','js/games/expansion-view.js'])vm.runInContext(read(f),c);
 const players=['Anna','Ben'],ctx={people:players.map((name,i)=>({name,present:true,tisch:i?'T1':'T2'})),seatingOrder:['Anna',...Array(7).fill(''),'Ben'],now:'2026-12-14T18:00:00Z',eveningStartedAt:'today'},M=c.KCExtraGames;
 let state=M.command(M.empty('kuhstall'),{action:'start',gameKey:'kuhstall',gameId:'indgame_layout',opId:'ind_start_layout',players,expectedRevision:0,config:{...M.defaults('kuhstall'),cowCount:count,cowNumbers:Array.from({length},(_,i)=>i%9+1)}},ctx).state;
 if(length>1)state=M.command(state,{action:'throw',gameKey:'kuhstall',gameId:state.id,opId:'ind_throw_layout',expectedRevision:state.revision,kind:'pins',pins:1},ctx).state;
 return c.renderExpansionGameBoard(state,{dashboard});
}
function toastMarkup(){
 const {document}=parseHTML('<html><body></body></html>'),c={document,Intl,ACTIVE_CLUB:'test',performance:{now:()=>0},setTimeout:()=>1,clearTimeout(){},requestAnimationFrame:()=>1,cancelAnimationFrame(){},getAvatarHtml:()=>'<span class="person-avatar">J</span>'};c.window=c;vm.createContext(c);
 for(const file of ['js/dashboard-layout.js','js/penalty-categories.js','js/penalty-booking-toasts.js'])vm.runInContext(read(file),c);
 const labels=['Gosse','9er','Kranz','Durchgeworfen','Klingel','1. Verlierer','2. Verlierer','3. Verlierer','Kugel bringen','Lustwurf','Schnapszahl','Kugel fällt','Verhungern','Anschreiben'];
 const before={currentEveningStartedAt:'today',STRAFEN:labels.map((label,i)=>({key:'s'+i,label})),persons:Array.from({length:16},(_,i)=>({name:'Spieler '+(i+1),strafen:{},strafTotal:0}))},after=JSON.parse(JSON.stringify(before));after.persons.forEach(p=>{p.strafen.s2=12;p.strafTotal=197.7;});
 c.KCPenaltyBookingToasts.configure({surface:'app'});c.KCPenaltyBookingToasts.committed(before,after);const host=document.getElementById('penalty-booking-toasts');host.firstElementChild.style.opacity='1';host.firstElementChild.style.transform='none';for(const el of host.querySelectorAll('[data-booking-to]'))el.textContent=el.dataset.bookingCount==='true'?el.dataset.bookingTo:(Number(el.dataset.bookingTo)/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});return host.outerHTML;
}
test('new readability stylesheet is loaded only by the operator app and cached for offline use',()=>{
 assert(read('getraenke-abrechnung.html').includes('css/app-readability.css?'));assert(read('sw.js').includes('./css/app-readability.css?'));
 for(const file of ['dashboard.html','dashboard-compat.html','wurfstation.html','getraenkestation.html'])assert(!read(file).includes('app-readability.css'));
 assert.match(read('js/start-review.js'),/modal.className='modal start-review-dialog'/);
});
test('larger booking numbers, feedback, cow circles and all shared start dialogs fit the app',{skip:!process.env.CHROMIUM_PATH&&'Working Chromium required',timeout:420000},async()=>{
 let raw=process.env.KC_READABILITY_FIXTURE?read(process.env.KC_READABILITY_FIXTURE):await require('./helpers/tablet-refinements-fixture.cjs').populated();
 raw=raw.replace(/<head>[\s\S]*?<\/head>/i,read('getraenke-abrechnung.html').match(/<head>[\s\S]*?<\/head>/i)[0]);
 const html=require('./helpers/app-display-fixture.cjs').isolated(raw),browser=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage();await page.route('**/*',r=>r.abort());await page.setContent(html);
  for(const [width,height]of [[1722,950],[1033,1722],[1325,731],[844,390],[390,844]]){
   await page.setViewportSize({width,height});
   for(const view of ['drinks','penalties']){
    await page.evaluate(v=>displaySample(v),view);const root=view==='drinks'?'#drinks-body':'#strafen-body';
    await page.locator(root+' .counter-val').evaluateAll(nodes=>nodes.forEach((e,i)=>e.textContent=['1','12','123'][i%3]));
    const sizes=await page.locator(root+' .counter').evaluateAll(nodes=>nodes.map(e=>{const n=e.querySelector('.counter-val'),r=n.getBoundingClientRect(),cell=e.closest('td').getBoundingClientRect(),minus=e.querySelector('.minus').getBoundingClientRect(),plus=e.querySelector('.plus')?.getBoundingClientRect();return {font:parseFloat(getComputedStyle(n).fontSize),overflow:n.scrollWidth-n.clientWidth,inside:r.left>=cell.left-.5&&r.right<=cell.right+.5,left:r.left-minus.right,right:plus?plus.left-r.right:5,touch:minus.height};}));
    assert(sizes.length&&sizes.every(s=>s.font>=28&&s.overflow<2&&s.inside&&s.left>=3.5&&s.right>=3.5&&s.touch>=50),JSON.stringify({view,width,sizes:sizes.slice(0,20)}));
    const sum=await page.locator(root+' .total-cell').first().evaluate(e=>parseFloat(getComputedStyle(e).fontSize));assert(sum>=24);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'only the matrix scrolls, never the app');
    if(process.env.TABLET_SCREENSHOT_DIR&&width===1722){
     fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});
     await page.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v391-'+view+'-after.png'});
     await page.evaluate(()=>[...document.querySelectorAll('style')].find(e=>e.textContent.startsWith('/* Operator app only:')).sheet.disabled=true);
     await page.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v391-'+view+'-before.png'});
     await page.evaluate(()=>[...document.querySelectorAll('style')].find(e=>e.textContent.startsWith('/* Operator app only:')).sheet.disabled=false);
    }
   }
   await page.evaluate(markup=>{document.getElementById('penalty-booking-toasts')?.remove();document.body.insertAdjacentHTML('beforeend',markup);},toastMarkup());
   const feedback=await page.locator('#penalty-booking-toasts').evaluate(e=>({overflow:e.scrollWidth-e.clientWidth,values:[...e.querySelectorAll('tbody td b')].map(b=>({font:parseFloat(getComputedStyle(b).fontSize),overflow:b.scrollWidth-b.clientWidth})),row:e.querySelector('tbody tr').getBoundingClientRect().height}));
   assert(feedback.overflow<2&&feedback.row>=48&&feedback.values.every(v=>v.font>=22&&v.overflow<2),JSON.stringify({width,feedback}));
   if(process.env.TABLET_SCREENSHOT_DIR&&width===1722)await page.locator('#penalty-booking-toasts').screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v391-booking-feedback-after.png'});
   await page.locator('#penalty-booking-toasts').evaluate(e=>e.remove());
   await page.evaluate(()=>displaySample('kuhstall'));
   for(const [count,length]of [[3,9],[6,24],[1,1]]){
    await page.locator('#tab-kuhstall .exp-board').evaluate((e,markup)=>e.outerHTML=markup,cowMarkup(count,length));
    const circles=await page.locator('#tab-kuhstall .exp-cow').evaluateAll(cows=>cows.map(cow=>{const r=cow.getBoundingClientRect(),chips=[...cow.querySelectorAll('.exp-game-chip')].map(e=>{const b=e.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2,w:b.width,h:b.height,left:b.left,right:b.right,top:b.top,bottom:b.bottom,font:parseFloat(getComputedStyle(e).fontSize)};});return {inside:chips.every(c=>c.left>=r.left&&c.right<=r.right&&c.top>=r.top&&c.bottom<=r.bottom),chips,overlap:chips.some((a,i)=>chips.slice(i+1).some(b=>Math.hypot(a.x-b.x,a.y-b.y)<(a.w+b.w)/2-1))};}));
    assert(circles.length===count&&circles.every(c=>c.inside&&!c.overlap&&c.chips.length===length&&c.chips.every(b=>Math.abs(b.w-b.h)<1&&b.w>=(width>700?80:44)&&b.font>=(width>700?44:30))),JSON.stringify({width,count,length,circles}));
    if(process.env.TABLET_SCREENSHOT_DIR&&width===1722&&count===3)await page.locator('#tab-kuhstall .exp-cows').screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v391-cows-after.png'});
   }
  }
  await page.setViewportSize({width:1722,height:950});
  await page.addScriptTag({content:"window.ACTIVE_CLUB='test';window.currentEveningStartedAt='today';window.gameSetupState=()=>({active:false});window.gameSetupNames=()=>Array(16).fill('Name');window.getFirestoreState=()=>({});window.KCGameFinePolicy={titles:{}};"+read('js/start-review.js')});
  const starts=await page.locator('button[onclick]').evaluateAll(nodes=>[...new Map(nodes.map(b=>[KCStartReview.key(b),b.getAttribute('onclick')]).filter(([k])=>k)).values()]);assert(starts.length>=41);
  for(const [width,height]of [[1722,950],[1033,1722],[390,844],[844,390]]){
   await page.setViewportSize({width,height});
   for(const action of starts){
    await page.evaluate(action=>{const b=document.createElement('button');b.id='review-test-start';b.setAttribute('onclick',action);document.body.append(b);b.click();},action);
    const dialog=await page.locator('.start-review-dialog').evaluate(e=>{const r=e.getBoundingClientRect(),buttons=[...e.querySelectorAll('.modal-actions button')];return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,overflow:e.scrollWidth-e.clientWidth,font:parseFloat(getComputedStyle(e.querySelector('dd')).fontSize),buttons:buttons.map(b=>{const x=b.getBoundingClientRect();return {h:x.height,top:x.top,bottom:x.bottom,overflow:b.scrollWidth-b.clientWidth};})};});
    assert(dialog.left>=0&&dialog.right<=width+1&&dialog.top>=0&&dialog.bottom<=height+1&&dialog.overflow<2&&dialog.font>=22&&dialog.buttons.every(b=>b.h>=48&&b.top>=dialog.top&&b.bottom<=dialog.bottom+1&&b.overflow<2),JSON.stringify({width,height,action,dialog}));
    if(process.env.TABLET_SCREENSHOT_DIR&&width===1722&&action===starts[0])await page.locator('.start-review-dialog').screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v391-start-review-after.png'});
    await page.locator('[data-cancel]').click();await page.locator('#review-test-start').evaluate(e=>e.remove());
   }
  }
  // Even if this app stylesheet is injected accidentally, TV geometry stays identical.
  await page.setViewportSize({width:1920,height:1080});await page.setContent('<html data-kc-application="dashboard"><style>'+read('css/expansion-games.css')+read('css/penalty-booking-toasts.css')+'</style><div id="main-spiele">'+cowMarkup(3,9,true)+'</div>'+toastMarkup()+'</html>');
  const geometry=()=>page.locator('.exp-game-chip,.penalty-booking-table b').evaluateAll(nodes=>nodes.map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height,getComputedStyle(e).fontSize];}));const before=await geometry();await page.addStyleTag({content:css});assert.deepEqual(await geometry(),before,'dashboard unchanged');
 }finally{await browser.close();}
});

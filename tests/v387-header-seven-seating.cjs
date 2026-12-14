const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),{parseHTML}=require('linkedom');
const read=p=>fs.readFileSync(p,'utf8');
function model(){const c={};c.window=c;vm.createContext(c);for(const file of ['js/kranz-policy.js','js/games/individual-core.js','js/game-player-rows.js','js/games/individual-view.js'])vm.runInContext(read(file),c);return c;}
function state(){return {id:'test',gameKey:'siebener',sevenVersion:2,active:true,players:['Anna','Ben'],index:0,round:2,turn:[3,5],scores:{Anna:80,Ben:0},sheet:{Anna:{7:{value:8,throws:[2,4],cents:10}},Ben:{}},config:{seven:{targets:[7,14,21],pinCents:10,addLimit:2,kranzMode:'fixed',kranzValue:8,divisor:1}},history:[],winners:[]};}
test('seven live card projects current throws, remaining targets and addition without changing rules or state',()=>{
 const c=model(),s=state(),before=JSON.stringify(s),doc=parseHTML(c.renderIndividualBoard(s,{dashboard:true})).document;
 assert(doc.querySelector('.seven-tv-board'));assert.equal(doc.querySelector('.seven-live-name').textContent,'Anna');
 assert.equal(doc.querySelector('.seven-live-result>strong').textContent,'15');assert.match(doc.querySelector('.seven-live-result small').textContent,/8/);
 assert.deepEqual([...doc.querySelectorAll('.seven-live-targets .is-open .seven-target-number')].map(e=>Number(e.textContent)),[14,21]);
 assert.equal(doc.querySelector('tbody tr').dataset.playerRow,'Anna');assert.equal(JSON.stringify(s),before);
 assert(!parseHTML(c.renderIndividualBoard(s)).document.querySelector('.seven-live-card'),'main app keeps its existing board');
 s.turn=[0];let out=parseHTML(c.renderIndividualBoard(s,{dashboard:true})).document;assert.equal(out.querySelector('.seven-live-throw strong').textContent,'0');assert.equal(out.querySelectorAll('.seven-live-throw.is-empty').length,1);assert(!out.querySelector('.seven-live-result'));
 s.turn=[3,5];s.addUsed={Anna:2};out=parseHTML(c.renderIndividualBoard(s,{dashboard:true})).document;assert(!out.querySelector('.seven-live-result small'),'used-up addition is not offered');
 s.active=false;s.finished=true;s.winners=['Ben'];out=parseHTML(c.renderIndividualBoard(s,{dashboard:true})).document;assert.equal(out.querySelector('.seven-live-name').textContent,'Ben');assert(!out.querySelector('.seven-live-throws'));
});
test('dashboard seats and seven table occupy the available height at multiple TV sizes',{skip:!process.env.CHROMIUM_PATH&&'Working Chromium required',timeout:120000},async()=>{
 const fixture=process.env.KC_SEVEN_FIXTURE?JSON.parse(read(process.env.KC_SEVEN_FIXTURE)):await require('./helpers/seven-dashboard-fixture.cjs').populated();
 const {isolated}=require('./helpers/seven-dashboard-fixture.cjs'),browser=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage();await page.route('**/*',r=>r.abort());await page.setContent(isolated(fixture.html));
  await page.evaluate(shell=>{document.getElementById('game-body').innerHTML=shell;const main=document.querySelector('main.dashboard'),right=document.querySelector('.side.right');main.style.gridTemplateColumns='minmax(0,1fr) minmax(0,24%)';document.querySelector('.side.left').hidden=true;right.classList.add('dashboard-side-full');right.style.gridTemplateRows='minmax(0,1fr)';right.hidden=false;for(const p of document.querySelectorAll('.side.right .panel'))p.hidden=p.id!=='dashboard-panel-seating';document.getElementById('dashboard-panel-seating').hidden=false;},fixture.shell);
  for(const [width,height]of [[1920,1080],[1280,720],[1722,950]]){
   await page.setViewportSize({width,height});
   for(const count of [2,4,8,12,16]){
    await page.evaluate(({shell,count})=>{document.getElementById('game-body').innerHTML=shell;document.querySelector('.seven-tv-board').style.setProperty('--seven-player-count',String(count));[...document.querySelectorAll('.seven-tv-table tbody tr')].slice(count).forEach(e=>e.remove());}, {shell:fixture.shell,count});
    const sizes=await page.locator('.seven-tv-board').evaluate(board=>{const r=board.getBoundingClientRect(),table=board.querySelector('table').getBoundingClientRect(),card=board.querySelector('aside');return {height:r.height,table:table.height,bottom:table.bottom,overflow:board.scrollHeight-board.clientHeight,width:board.scrollWidth-board.clientWidth,card:card.scrollHeight-card.clientHeight};});
    assert(sizes.height>height*.55&&Math.abs(sizes.table-sizes.height)<3&&sizes.overflow<3&&sizes.width<3&&sizes.card<3,JSON.stringify({width,height,count,sizes}));
   }
   for(const count of [2,4,8]){
    await page.evaluate(({seats,count})=>{const p=document.getElementById('dashboard-seating');p.innerHTML=seats;for(const column of p.querySelectorAll('.tv-seat-column')){const sample=column.firstElementChild.cloneNode(true);column.replaceChildren();column.style.setProperty('--seat-rows',String(count));for(let i=0;i<count;i++)column.append(sample.cloneNode(true));}}, {seats:fixture.seats,count});
    const sizes=await page.locator('.tv-seat-column-left').evaluate(column=>{const r=column.getBoundingClientRect(),rows=[...column.children].map(c=>c.getBoundingClientRect());return {height:r.height,gap:parseFloat(getComputedStyle(column).rowGap),rows:rows.map(r=>r.height),span:rows.at(-1).bottom-rows[0].top,overflow:column.scrollHeight-column.clientHeight};});
    assert(Math.abs(sizes.span-sizes.height)<2&&sizes.overflow<2&&sizes.rows.every(h=>Math.abs(h-(sizes.height-sizes.gap*(count-1))/count)<2),JSON.stringify({width,height,count,sizes}));
   }
   await page.evaluate(({shell,seats})=>{document.getElementById('game-body').innerHTML=shell;document.querySelector('.seven-tv-board').style.setProperty('--seven-player-count','8');[...document.querySelectorAll('.seven-tv-table tbody tr')].slice(8).forEach(e=>e.remove());document.getElementById('dashboard-seating').innerHTML=seats;},{shell:fixture.shell,seats:fixture.seats});
   if(process.env.TABLET_SCREENSHOT_DIR){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.TABLET_SCREENSHOT_DIR,'v387-dashboard-'+width+'.png')});}
  }
 }finally{await browser.close();}
});

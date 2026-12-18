const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{parseHTML}=require('linkedom');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),copy=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
const {isolated}=require('./helpers/app-display-fixture.cjs');
const source=read('tests/v215-shared-sync.cjs'),evening='2026-11-12T19:00:00Z',rootPath='clubs/club/state/current',personPath=name=>'clubs/club/livePersons/'+encodeURIComponent(name.toLocaleLowerCase('de'));
const {database,initial,fullApp}=new Function('read','copy','assert','vm','parseHTML','require','evening','rootPath','personPath',
 source.slice(source.indexOf('function database('),source.indexOf("test('two devices increment"))+source.slice(source.indexOf('function fullApp('),source.indexOf("test('the complete app boots"))+';return {database,initial,fullApp};')(read,copy,assert,vm,parseHTML,require,evening,rootPath,personPath);
const raw=read('getraenke-abrechnung.html'),css=read('css/game-dialog-readability.css');
const throwIds=['tannenbaum-throw-modal','darts-throw-modal','lotterie-throw-modal','tiberius-throw-modal','plusminus-edit-modal'];
const otherIds=['tannenbaum-kranz-number-modal','seven-kranz-modal','tannenbaum-penalty-player-modal','darts-penalty-player-modal','tiberius-hit-modal','tiberius-thrower-modal','darts-score-setup-modal','tannenbaum-restore-modal','kranz-modal','buy-throw-modal','table-assignment-modal','sechs-assignment-modal','solo-start-draw-modal','coinflip-modal','random-game-modal','loser-quick-modal','team-loss-quick-modal'];
const rules=[...parseHTML(raw).document.querySelectorAll('.modal-overlay[id$="-rules-modal"]')].map(e=>e.id);
const screenshots=process.env.TABLET_SCREENSHOT_DIR;
async function shot(page,name){if(screenshots){fs.mkdirSync(screenshots,{recursive:true});await page.screenshot({path:path.join(screenshots,'v409-'+name+'.png')});}}
async function browser(){return require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});}
async function inspect(page,selector,{allVisible=false,numberMin=0,widthMin=0,minTouch=48}={}){
 const data=await page.locator(selector).evaluate(card=>{
  const r=card.getBoundingClientRect(),toRect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};};
  const items=[...card.querySelectorAll('button,input:not([type=hidden]):not([type=checkbox]):not([type=radio]),select,textarea')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').map(e=>({...toRect(e),label:e.getAttribute('aria-label')||e.textContent.trim().slice(0,40)||e.id,font:parseFloat(getComputedStyle(e.querySelector('.game-pin-circle,strong')||e).fontSize),numeric:e.matches('.kranz-value-btn,.gi-throw[data-pin],.pinpad-btn,.haus-modal-option')&&!e.matches('[data-throw-kind]')}));
  return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom,scrollWidth:card.scrollWidth,clientWidth:card.clientWidth,scrollHeight:card.scrollHeight,clientHeight:card.clientHeight,items};
 });
 const viewport=page.viewportSize(),label=selector+' '+viewport.width+'×'+viewport.height;
 assert(data.w>=widthMin&&data.x>=-1&&data.right<=viewport.width+1&&data.y>=-1&&data.bottom<=viewport.height+1,label+' card '+JSON.stringify(data));
 assert(data.scrollWidth<=data.clientWidth+1,label+' horizontal scroll '+data.scrollWidth+'/'+data.clientWidth);
 assert(data.items.length,label+' must have controls');
 for(const item of data.items){
  assert(item.w>=minTouch-1&&item.h>=minTouch-1,label+' small target '+JSON.stringify(item));
  assert(item.x>=data.x-1&&item.right<=data.right+1,label+' horizontal clipping '+JSON.stringify(item));
  if(item.numeric)assert(item.font>=numberMin,label+' small number '+JSON.stringify(item));
  if(allVisible)assert(item.y>=data.y-1&&item.bottom<=data.bottom+1,label+' target not initially visible '+JSON.stringify(item));
 }
 if(!allVisible){
  // Scrollable cards still expose their final action (including nested scrolling grids).
  const gridLast=page.locator(selector).locator(':is(.kc-avatar-picker,.persons-grid,.quick-penalty-person-grid) button:visible').last();
  if(await gridLast.count()){
   await gridLast.scrollIntoViewIfNeeded();
   assert(await gridLast.evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),label+' final player inaccessible');
  }
  const last=page.locator(selector).locator('button:visible').last();
  await last.scrollIntoViewIfNeeded();
  const bounds=await last.boundingBox();
  assert(bounds&&bounds.y>=-1&&bounds.y+bounds.height<=viewport.height+1,label+' last action inaccessible');
 }
 return data;
}
test('only the main app loads the game dialog stylesheet, with offline cache and an audited game modal inventory',()=>{
 assert(raw.includes('css/game-dialog-readability.css?v=20261218-v409'));
 assert(read('sw.js').includes('./css/game-dialog-readability.css?v=20261218-v409'));
 assert(!read('dashboard.html').includes('game-dialog-readability.css'));
 assert(!read('wurfstation.html').includes('game-dialog-readability.css'));
 for(const id of [...throwIds,...otherIds]){assert(raw.includes(id),id);assert(css.includes('#'+id),id);}
 assert(css.includes('[id$="-rules-modal"]'));assert(css.includes('.kc-kranz-dialog:not(.kc-thrower-dialog)'));
});
test('real six-day race chooses Kranz via the enlarged shared picker, then books exactly one throw; cancel is harmless',async()=>{
 const root=initial();root.persons.push({...copy(root.persons[0]),name:'C'},{...copy(root.persons[1]),name:'D'});root.extraGameSettings={kranzRules:{sechstage:{mode:'choose'}}};
 const db=database({[rootPath]:root}),app=fullApp(db);await app.select();
 await app.c.sechsRun('start',{raceId:'race_v409',teams:[{players:['A','B']},{players:['C','D']}],bonus:false});
 assert.equal(db.root().sechstageState.kranzRule.mode,'choose');
 const before=copy(db.root());
 let pending=app.c.sechsThrow('kranz');
 let dialog=app.document.querySelector('.kc-kranz-dialog');assert(dialog);
 assert.deepEqual([...dialog.querySelectorAll('.kranz-value-btn')].map(b=>Number(b.textContent)),[1,2,3,4,5,6,7,8,9,12]);
 if(process.env.CHROMIUM_PATH){
  const b=await browser();
  try{
   const page=await b.newPage({viewport:{width:1033,height:690}});
   await page.route('**/*',r=>r.abort());
   const html=app.document.toString().replace(/<head>[\s\S]*?<\/head>/i,raw.match(/<head>[\s\S]*?<\/head>/i)[0]);
   // Real rendered game and Kranz modal; no production Firebase access.
   await page.setContent(isolated(html));await page.evaluate(()=>window.displaySample('sechstage'));
   const m=await inspect(page,'.kc-kranz-dialog',{allVisible:true,numberMin:36,widthMin:700,minTouch:64});
   assert.equal(m.w,720);assert.equal(m.items.filter(i=>i.numeric).length,10);
   await shot(page,'six-days-kranz');
  }finally{await b.close();}
 }
 dialog.querySelector('.secondary-btn').click();await pending;assert.deepEqual(db.root(),before);
 pending=app.c.sechsThrow('kranz');dialog=app.document.querySelector('.kc-kranz-dialog');
 [...dialog.querySelectorAll('.kranz-value-btn')].find(b=>b.textContent==='12').click();await pending;
 assert.equal(db.root().sechstageState.history.length,1);assert.equal(db.root().sechstageState.history[0].kranzValue,12);
});
test('all 32 shared Kranz variants, legacy game selectors, assignments and rules fit tablet and narrow/short displays',{skip:!process.env.CHROMIUM_PATH},async()=>{
 const b=await browser();
 try{
  const page=await b.newPage({viewport:{width:1033,height:690}});
  await page.route('**/*',r=>r.abort());await page.setContent(isolated(raw));
  // Actual shared picker and keypad builders; populate legacy grids with representative
  // numbers/players because the isolated layout fixture deliberately has no backend.
  await page.addScriptTag({content:"const ACTIVE_CLUB='test',currentEveningStartedAt='test';window.KCGameFinePolicy={titles:{sechstage:'Sechs-Tage-Rennen'}};"});
  for(const file of ['js/kranz-policy.js','js/kranz-ui.js','js/game-throw-keypad.js'])await page.addScriptTag({content:read(file)});
  await page.addScriptTag({content:read('js/game-inputs.js').split('function installGameThrowDialogs()')[0]});
  const keys=await page.evaluate(()=>KCKranzPolicy.keys);
  assert.equal(keys.length,32);
  for(const [width,height] of [[1033,690],[1033,540],[390,780]]){
   await page.setViewportSize({width,height});
   for(const key of keys){
    await page.evaluate(key=>{KCKranzUI.select(key,{active:true,kranzRule:{mode:'choose'}});},key);
    const expected=await page.evaluate(key=>KCKranzPolicy.values(key).filter(n=>key!=='abschreibung'||n!==10&&n!==11),key);
    assert.deepEqual(await page.locator('.kc-kranz-choices button').allTextContents(),expected.map(String));
    await inspect(page,'.kc-kranz-dialog',{allVisible:height>=690,numberMin:width===1033&&height===690?36:30,widthMin:width===1033?700:320,minTouch:width===1033&&height===690?64:48});
    await page.locator('.kc-kranz-dialog > .secondary-btn').click();
   }
   for(const id of [...throwIds,...otherIds,...rules,'haus-throw-modal']){
    await page.evaluate(id=>{
     if(id==='haus-throw-modal'&&!document.getElementById(id)){
      const overlay=document.createElement('div');overlay.id=id;overlay.className='haus-modal-overlay';overlay.innerHTML='<div class="haus-modal-card"><h3>Hohe / Tiefe Hausnummer</h3><p>Wurf auswählen</p><div class="haus-modal-grid"></div><button class="haus-modal-cancel">Abbrechen</button></div>';document.body.append(overlay);
     }
     const modal=document.getElementById(id);document.body.append(modal);modal.classList.remove('hidden');
     const grid=modal.querySelector('.darts-number-grid,.tannenbaum-number-grid,.pinpad-grid,.haus-modal-grid,.kranz-value-grid');
     if(grid&&!modal.classList.contains('game-throw-dialog')){
      if(!grid.children.length)for(const number of [1,2,3,4,5,6,7,8,9,12]){const btn=document.createElement('button');btn.className=modal.classList.contains('kranz-picker')?'kranz-value-btn':'pinpad-btn';btn.textContent=number===12&&!modal.classList.contains('kranz-picker')?'Kranz':String(number);grid.append(btn);}
      if(!modal.classList.contains('kranz-picker'))normalizeGameThrowDialog(modal,'.darts-number-grid,.tannenbaum-number-grid,.pinpad-grid,.haus-modal-grid');
     }
     const names=['Alexander Mustermann',...Array.from({length:15},(_,i)=>'Spieler '+(i+2))];
     const loserGroups=modal.querySelector('#loser-quick-groups');
     if(loserGroups&&!loserGroups.children.length)for(let rank=1;rank<=3;rank++){const section=document.createElement('section');section.innerHTML='<h4>'+rank+'. Verlierer</h4><div class="quick-penalty-person-grid"></div>';loserGroups.append(section);}

     for(const g of modal.querySelectorAll('.kc-avatar-picker,.persons-grid,.quick-penalty-person-grid')){
      if(g.children.length)continue;
      for(const name of names){const btn=document.createElement('button');btn.className=g.classList.contains('kc-avatar-picker')?'kc-avatar-option':g.classList.contains('persons-grid')?'team-btn':'quick-penalty-person-btn';btn.innerHTML=(g.classList.contains('kc-avatar-picker')?'<span class="kc-avatar-image">A</span>':'')+'<span>'+name+'</span>';g.append(btn);}
     }
     for(const el of modal.querySelectorAll('select'))if(!el.options.length)for(const name of names)el.add(new Option(name,name));
    },id);
    const selector='#'+id+' > :is(.modal,.haus-modal-card)';
    await inspect(page,selector,{numberMin:width===1033&&height===690?32:25,minTouch:48,widthMin:width===1033?680:310});
    if(width===1033&&height===690&&['plusminus-edit-modal','sechs-assignment-modal','darts-score-setup-modal','haus-throw-modal'].includes(id))await shot(page,id);
    await page.evaluate(id=>{const m=document.getElementById(id);if(id==='haus-throw-modal')m.remove();else m.classList.add('hidden');},id);
   }
  }
 }finally{await b.close();}
});

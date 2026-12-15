const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),{parseHTML}=require('linkedom');
const read=p=>fs.readFileSync(p,'utf8');
async function populated(){
 const source=read('tests/v230-player-rows.cjs'),{app}=new Function('require','__dirname',source.slice(0,source.indexOf('const keys='))+';return {app};')(require,path.resolve('tests'));
 const a=await app();
 assert.equal(a.document.getElementById('saveBtn'),null);
 let focused=false;a.document.getElementById('kc-operator').focus=()=>focused=true;
 a.run(a.document.getElementById('kc-operator-badge').getAttribute('onclick'));assert(focused);assert(!a.document.getElementById('tab-einstellungen').classList.contains('hidden'));
 a.run(a.document.getElementById('club-notes-alert').getAttribute('onclick'));assert(!a.document.getElementById('tab-notizen').classList.contains('hidden'));
 a.run("DRINKS=[{key:'bier',label:'Großes Bier'},{key:'wasser',label:'Mineralwasser'}];prices={bier:2.5,wasser:1.5};const first=persons[0];persons=Array.from({length:16},(_,i)=>({...JSON.parse(JSON.stringify(first)),name:i===0?'Alexander Mustermann':'Spieler '+(i+1),present:true,isGuest:i>12,drinks:{bier:12,wasser:2},paid:i%2?34:10,rounds:[{reason:'Geburtstagsrunde mit langer Beschreibung',drinks:{bier:4},total:10}]}));renderAbrechnung();");
 const note={id:'note_ui',text:'Informationen zum nächsten Kegelabend: Bitte den Termin gemeinsam abstimmen und die Absprachen hier festhalten.',priority:'high',createdAt:'2026-12-14T18:00:00Z',done:false};
 a.document.querySelector('#club-notes-reader [data-content-body]').innerHTML=a.c.KCClubContent.noteMarkup(note,note.text,false,true);
 a.c.KCClubContent.noteAlert(a.document.getElementById('club-notes-alert'),[note,{...note,id:'note_later',priority:'low',targetDate:'2027-12-01'}],false,[],'2026-12-14');
 a.c.openPaymentModal(a.run('persons[0]'));
 return a.document.toString();
}
test('only the duplicate header save control is removed; operator navigation and payment confirmation stay available',()=>{
 const {document}=parseHTML(read('getraenke-abrechnung.html'));assert(!document.getElementById('saveBtn'));assert.equal(document.getElementById('kc-operator-badge').getAttribute('onclick'),"showSideTab('verwaltung','einstellungen');document.getElementById('kc-operator').focus()");
 assert.equal(document.querySelector('#payment-modal .modal-ok').getAttribute('onclick'),'confirmPayment()');assert.equal(document.querySelector('#payment-modal .modal-cancel').getAttribute('onclick'),'closeModal()');
 for(const p of ['dashboard.html','dashboard-compat.html','wurfstation.html','getraenkestation.html'])assert(!read(p).includes('css/header-settlement.css'));
 assert(read('sw.js').includes('./css/header-settlement.css?'));
});
test('larger header hints, plain status link, settlement cards and payment modal fit tablets and phones',{skip:!process.env.CHROMIUM_PATH&&'Working Chromium required',timeout:180000},async()=>{
 const raw=process.env.KC_HEADER_SETTLEMENT_FIXTURE?read(process.env.KC_HEADER_SETTLEMENT_FIXTURE):await populated();
 if(process.env.KC_HEADER_SETTLEMENT_EXPORT)fs.writeFileSync(process.env.KC_HEADER_SETTLEMENT_EXPORT,raw);
 const browser=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage();await page.route('**/*',r=>r.abort());await page.setContent(require('./helpers/app-display-fixture.cjs').isolated(raw));
  await page.addScriptTag({content:"window.visits=[];window.showSideTab=(main,sub)=>{visits.push([main,sub]);document.querySelectorAll('.main-panel').forEach(e=>e.classList.add('hidden'));document.getElementById('main-'+main).classList.remove('hidden');document.querySelectorAll('#main-'+main+'>[id^=tab-]').forEach(e=>e.classList.add('hidden'));document.getElementById('tab-'+sub).classList.remove('hidden');};"});
  await page.locator('.app-header-title h1').evaluate(e=>e.textContent='KC Invaliden Schwadron');
  for(const [width,height]of [[1722,950],[1033,1722],[1280,800],[1325,731],[390,844],[844,390]]){
   await page.setViewportSize({width,height});await page.evaluate(()=>{document.getElementById('payment-modal').classList.add('hidden');displaySample('drinks');document.getElementById('tab-getraenke-uebersicht').classList.add('hidden');document.getElementById('tab-getraenke-abrechnung').classList.remove('hidden');});
   const cards=await page.locator('#tab-getraenke-abrechnung .abrech-card').evaluateAll(nodes=>nodes.map(e=>{const r=e.getBoundingClientRect();return {w:r.width,h:r.height,left:r.left,right:r.right,font:parseFloat(getComputedStyle(e.querySelector('.abrech-name')).fontSize),total:parseFloat(getComputedStyle(e.querySelector('.abrech-total')).fontSize),overflow:e.scrollWidth-e.clientWidth};}));
   assert(cards.length===16&&cards.every(e=>e.w>=Math.min(300,width-48)&&e.h>=300&&e.font>=26&&e.total>=56&&e.left>=0&&e.right<=width+1&&e.overflow<2),JSON.stringify({width,cards}));
   const note=await page.locator('#club-notes-alert').evaluate(e=>{const r=e.getBoundingClientRect();return {w:r.width,h:r.height,font:parseFloat(getComputedStyle(e).fontSize),dot:e.querySelector('.club-note-deferred-dot')?.getBoundingClientRect().width};});assert(note.w>=(width>700?80:64)&&note.h>=(width>700?80:64)&&note.font>=38&&note.dot>=16,JSON.stringify({width,note}));
   const hamburger=await page.locator('.header-menu-button').evaluate(e=>{const r=e.getBoundingClientRect();return {w:r.width,h:r.height,font:parseFloat(getComputedStyle(e).fontSize)};});assert.deepEqual(hamburger,{w:note.w,h:note.h,font:note.font},'menu button matches adjacent info button');
   const menu=await page.evaluate(()=>{const nav=document.querySelector('.side-nav');nav.classList.add('menu-open');const top=nav.getBoundingClientRect().top,toggle=document.querySelector('.header-menu-button').getBoundingClientRect().bottom;nav.classList.remove('menu-open');return {top,toggle};});assert(menu.toggle<=menu.top,'menu toggle stays reachable: '+JSON.stringify({width,menu}));
   if(width===1722&&process.env.TABLET_SCREENSHOT_DIR){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await page.locator('#tab-getraenke-abrechnung .abrech-grid').first().screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v393-settlement-after.png'});}
   for(const [state,color]of [['signed-in','rgb(74, 222, 128)'],['signed-out','rgb(255, 99, 105)'],['loading','rgb(250, 204, 21)'],['error','rgb(255, 99, 105)']]){
    await page.locator('#kc-operator-badge').evaluate((e,state)=>{e.dataset.state=state;e.querySelector('span').textContent=state==='signed-in'?'Angemeldet':'Anmeldung erforderlich';},state);
    const status=await page.locator('#kc-operator-badge').evaluate(e=>({background:getComputedStyle(e).backgroundColor,border:getComputedStyle(e).borderTopWidth,dot:getComputedStyle(e,'::before').backgroundColor,height:e.getBoundingClientRect().height,font:parseFloat(getComputedStyle(e).fontSize)}));assert.equal(status.background,'rgba(0, 0, 0, 0)');assert.equal(status.border,'0px');assert.equal(status.dot,color);assert(status.height>=44&&status.font>=16);
   }
   await page.locator('#kc-operator-badge').click();assert.equal(await page.evaluate(()=>document.activeElement.id),'kc-operator');assert.deepEqual(await page.evaluate(()=>visits.at(-1)),['verwaltung','einstellungen']);
   await page.locator('#club-notes-alert').click();assert.deepEqual(await page.evaluate(()=>visits.at(-1)),['verwaltung','notizen']);
   const noteFont=await page.locator('#club-notes-reader .club-note-text').evaluate(e=>({font:parseFloat(getComputedStyle(e).fontSize),width:e.getBoundingClientRect().width}));assert(noteFont.font>=26&&noteFont.width>100);
   await page.locator('#shared-sync-status').evaluate(e=>{e.open=true;e.querySelector('.shared-sync-label').textContent='TV nicht verbunden · Cloudspeicherung bestätigt';});
   const panel=await page.locator('.shared-sync-panel').evaluate(e=>{const r=e.getBoundingClientRect();return {w:r.width,left:r.left,right:r.right,font:parseFloat(getComputedStyle(e).fontSize),overflow:e.scrollWidth-e.clientWidth};});assert(panel.w>=Math.min(599,width-32)&&panel.left>=0&&panel.right<=width+1&&panel.font>=18&&panel.overflow<2,JSON.stringify({width,panel}));await page.locator('#shared-sync-status').evaluate(e=>e.open=false);
   if(width===1722&&process.env.TABLET_SCREENSHOT_DIR){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await page.locator('.app-header').screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v393-header-after.png'});}
   await page.evaluate(()=>{showSideTab('getraenke','getraenke-abrechnung');document.getElementById('payment-modal').classList.remove('hidden');});
   const modal=await page.locator('#payment-modal .modal').evaluate(e=>{const r=e.getBoundingClientRect(),input=e.querySelector('#modal-paid-input'),check=e.querySelector('#modal-left-check');return {w:r.width,left:r.left,right:r.right,top:r.top,bottom:r.bottom,overflow:e.scrollWidth-e.clientWidth,font:parseFloat(getComputedStyle(input).fontSize),height:input.getBoundingClientRect().height,check:check.getBoundingClientRect().width,title:parseFloat(getComputedStyle(e.querySelector('h3')).fontSize)};});
   assert(modal.w>=Math.min(899,width-32)&&modal.left>=0&&modal.right<=width+1&&modal.top>=0&&modal.bottom<=height+1&&modal.overflow<2&&modal.font>=32&&modal.height>=64&&modal.check>=28&&modal.title>=34,JSON.stringify({width,height,modal}));
   const last=page.locator('#payment-modal .modal-ok');await last.scrollIntoViewIfNeeded();const button=await last.boundingBox();assert(button.height>=64&&button.y+button.height<=height,'payment action reachable');
   if(width===1722&&process.env.TABLET_SCREENSHOT_DIR)await page.locator('#payment-modal .modal').screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v393-payment-after.png'});
  }
 }finally{await browser.close();}
});

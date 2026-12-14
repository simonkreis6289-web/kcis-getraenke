const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{parseHTML}=require('linkedom');
const read=p=>fs.readFileSync(p,'utf8');
const avatar=read('js/games/start-setup.js').split('\n').filter(line=>line.startsWith('function gsEscape(')||line.startsWith('function gameSetupAvatar(')).join('\n');
const picker=read('js/wurf-app.js').split(' async function main(')[0]+'window.testChooseThrower=chooseName;})();';
function ui(){
 const {document}=parseHTML('<html><body><button id="opener">Wurf</button></body></html>'),c={document,applyTorThrow(){},applyDartsThrow(){},applyTannenbaumThrow(){}};c.window=c;vm.createContext(c);vm.runInContext(picker,c);return c;
}
test('one shared main-app picker covers the three named team games and preserves direct choice, cancel and focus handling',async()=>{
 const c=ui(),opener=c.document.getElementById('opener');let focused=0;opener.focus=()=>focused++;Object.defineProperty(c.document,'activeElement',{value:opener,writable:true});
 const names=['Simon','Daniel','Alexander Mustermann','Gast <Name>'];
 let result=c.testChooseThrower(names,'Wand · Wer hat geworfen?'),dialog=c.document.querySelector('.kc-thrower-dialog'),buttons=[...dialog.querySelectorAll('.kc-wurf-name-button')];
 assert.deepEqual(buttons.map(b=>b.getAttribute('aria-label')),names);assert.deepEqual(buttons.map(b=>b.querySelector('.kc-wurf-name-label').textContent),names);assert(buttons.every(b=>b.querySelector('.kc-wurf-name-avatar').getAttribute('aria-hidden')==='true'));assert(!dialog.querySelector('Name'),'names are rendered as text');
 buttons[2].onclick();assert.equal(await result,names[2]);assert.equal(focused,1);assert(!c.document.querySelector('.kc-thrower-dialog'));
 for(const way of ['button','escape','outside']){
  result=c.testChooseThrower(names,'TV · Wer hat geworfen?');const backdrop=c.document.querySelector('.kc-kranz-backdrop');
  if(way==='button')backdrop.querySelector('.kc-wurf-name-cancel').onclick();else if(way==='escape')backdrop.onkeydown({key:'Escape',preventDefault(){}});else backdrop.onclick({target:backdrop});
  assert.equal(await result,null);assert(!c.document.querySelector('.kc-thrower-dialog'));
 }
 result=c.testChooseThrower(names,'Wand');dialog=c.document.querySelector('.kc-thrower-dialog');const first=dialog.querySelector('.kc-wurf-name-button'),cancel=dialog.querySelector('.kc-wurf-name-cancel'),backdrop=dialog.parentElement;let firstFocused=0,cancelFocused=0;first.focus=()=>firstFocused++;cancel.focus=()=>cancelFocused++;
 c.document.activeElement=cancel;backdrop.onkeydown({key:'Tab',shiftKey:false,preventDefault(){}});assert.equal(firstFocused,1);c.document.activeElement=first;backdrop.onkeydown({key:'Tab',shiftKey:true,preventDefault(){}});assert.equal(cancelFocused,1);cancel.onclick();await result;
 assert.match(read('js/wurf-app.js'),/teamActions=\{tor:applyTorThrow,darts:applyDartsThrow,tannenbaum:applyTannenbaumThrow\}/);
 for(const file of ['dashboard.html','dashboard-compat.html','wurfstation.html','getraenkestation.html'])assert(!read(file).includes('thrower-picker.css'),'styles are main-app-only');
});
test('thrower popup matches the throw dialog width and has large names, avatars and usable scrolling at tablet and phone sizes',{skip:!process.env.CHROMIUM_PATH&&'Working Chromium required',timeout:30000},async()=>{
 const browser=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage();await page.route('**/*',r=>r.abort());await page.setContent(require('./helpers/app-display-fixture.cjs').isolated(read('getraenke-abrechnung.html')));
  await page.addScriptTag({content:'window.applyTorThrow=window.applyDartsThrow=window.applyTannenbaumThrow=()=>{};window.gameSetupPeople=()=>[];'+avatar+';'+picker});
  for(const [width,height,count]of [[1722,950,4],[1033,1722,16],[844,390,4],[390,844,4],[1722,950,16]]){
   await page.setViewportSize({width,height});await page.evaluate(count=>{window.selectedThrower=undefined;window.testChooseThrower(Array.from({length:count},(_,i)=>['Simon','Daniel','Alexander Mustermann','Gastkegler mit längerem Namen'][i%4]+(i>=4?' '+i:'')),'⚫ Wand · Wer hat geworfen?').then(n=>window.selectedThrower=n);},count);
   const sizes=await page.locator('.kc-thrower-dialog').evaluate(dialog=>{const r=dialog.getBoundingClientRect(),grid=dialog.querySelector('.kc-wurf-names'),cancel=dialog.querySelector('.kc-wurf-name-cancel').getBoundingClientRect();return {width:r.width,left:r.left,right:r.right,top:r.top,bottom:r.bottom,overflow:dialog.scrollWidth-dialog.clientWidth,cancel:cancel.bottom,gridOverflow:grid.scrollWidth-grid.clientWidth,buttons:[...grid.children].map(b=>{const r=b.getBoundingClientRect(),avatar=b.querySelector('.kc-wurf-name-avatar').getBoundingClientRect(),label=b.querySelector('.kc-wurf-name-label');return {width:r.width,height:r.height,font:parseFloat(getComputedStyle(label).fontSize),avatar:avatar.width,textOverflow:label.scrollWidth-label.clientWidth,contentFits:label.getBoundingClientRect().bottom<=r.bottom-1&&label.getBoundingClientRect().top>=avatar.bottom+7};})};});
   assert(sizes.left>=0&&sizes.right<=width+1&&sizes.top>=0&&sizes.bottom<=height+1&&sizes.cancel<=sizes.bottom&&sizes.overflow<2&&sizes.gridOverflow<2,JSON.stringify({width,height,sizes}));
   assert(sizes.width>=Math.min(860,width-32)-1,'same wide popup as throw input');assert(sizes.buttons.length===count&&sizes.buttons.every(b=>b.width>=139&&b.height>=112&&b.font>=22&&b.avatar>=52&&b.textOverflow<2&&b.contentFits),'large complete names: '+JSON.stringify({width,height,sizes}));
   if(process.env.TABLET_SCREENSHOT_DIR&&width===1722){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await page.locator('.kc-thrower-dialog').screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v390-thrower-'+count+'-players.png'});}
   const last=page.locator('.kc-wurf-name-button').last();await last.scrollIntoViewIfNeeded();const final=await last.getAttribute('data-thrower');await last.click();assert.equal(await page.evaluate(()=>window.selectedThrower),final);assert.equal(await page.locator('.kc-thrower-dialog').count(),0);
  }
 }finally{await browser.close();}
});

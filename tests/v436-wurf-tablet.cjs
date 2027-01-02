const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(f,'utf8');
const env={};env.window=env;vm.createContext(env);
for(const name of ['wurf-core','games/hausnummer-core','wurf-panel'])vm.runInContext(read('js/'+name+'.js'),env);
function game(key='haustief'){
 return {currentEveningStartedAt:'today',tabletSequence:1,dashboardActiveGame:key,
  persons:[{name:'Simon',present:true,isGuest:true},{name:'Nico',present:true,isGuest:true}],
  [key+'State']:{active:true,id:'first',playerOrder:['Simon','Nico'],currentPlayerIndex:0,
   rows:{Simon:[{value:0,isGosse:true},null,null],Nico:[null,null,null]}}};
}
test('Both house games expose only current positions and keep mobile projection unchanged',()=>{
 for(const key of ['haushoch','haustief']){
  const root=game(key),before=JSON.stringify(root);
  const view=env.KCWurfPanel.view(root);
  assert.deepEqual([...view.turn.digits],[key==='haushoch'?0:9,null,null]);
  assert.deepEqual([...view.turn.places],[1,2]);
  assert.equal(view.persons.length,1);
  assert.equal(view.turn.state,undefined);
  assert.equal(env.KCWurf.stationView(root).turn.digits,undefined);
  assert.equal(JSON.stringify(root),before);
  const payload=env.KCWurf.envelope(view.turn,{kind:'pins',pins:6,place:1});
  assert.equal(env.KCWurf.check(root,'today',payload,true).name,'Simon');
  root.wurfTurns={[key]:'new-turn'};
  assert.throws(()=>env.KCWurf.check(root,'today',payload,true),/Spielzug/);
 }
});

test('Local tablet session and phone use independent credentials and controls',()=>{
 const {parseHTML}=require('linkedom'),{webcrypto}=require('node:crypto');
 const {document}=parseHTML(read('getraenke-abrechnung.html')),field=id=>document.getElementById('panel-'+id);
 const storage=new Map([['kc-wurf-lan-club','true']]),links=[];
 let linkUrl,loggedIn=true,booked=0;
 field('qr').getContext=()=>({fillRect(){}});
 const ctx={document,crypto:webcrypto,RTCPeerConnection:class{},navigator:{onLine:true},URL,URLSearchParams,location:{href:'https://example.test/club/'},
  localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  KCTabletSync:{ready:true,server:game()},KCWurf:env.KCWurf,hausThrowValue:env.hausThrowValue,
  KCWurfApp:{processLocal:()=>booked++},KCWurfLink:{create:options=>{
   const link={...options,frames:[],publish(data){this.frames.push(data);},close(){this.closed=true;}};
   links.push(link);return link;
  }},qrcode:()=>({addData:s=>linkUrl=s,make(){},getModuleCount:()=>1,isDark:()=>true}),
  setTimeout:()=>1,clearTimeout(){},confirm:()=>true,addEventListener(){}};
 ctx.window=ctx;vm.runInNewContext(read('js/wurf-panel.js'),ctx);
 const panel=ctx.KCWurfPanel.admin({selectedClub:()=> 'club',allowed:()=>loggedIn});
 assert.equal(links.length,0);
 field('pair').onclick();
 assert.match(linkUrl,/wurf-tablet.html#club=club/);
 assert.equal(links[0].frames[0].turn,undefined);
 const message=(link,data)=>link.onMessage(data,()=>{},()=>true);
 message(links[0],{type:'throw'});
 assert.equal(booked,0);
 message(links[0],{type:'register',generation:'a'.repeat(64)});
 assert(links[0].closed);assert.equal(links.length,2);
 assert.equal(links[1].frames[0].turn.name,'Simon');
 panel.publish('club',{...game(),tabletSequence:20},false);
 assert.equal(links[1].frames.length,1);
 message(links[0],{type:'register',generation:'b'.repeat(64)});
 assert.equal(links.length,2);
 links[1].onStatus({direct:true});assert(panel.coupled);
 loggedIn=false;panel.refresh();assert(!panel.coupled);assert(links[1].closed);
 loggedIn=true;panel.refresh();assert.equal(links[2].control.generation,'a'.repeat(64));
 field('revoke').onclick();assert(links[2].closed);
 message(links[2],{type:'throw'});assert.equal(booked,0);
 assert.deepEqual([...storage],[['kc-wurf-lan-club','true']]);
 field('pair').onclick();field('cancel').onclick();
 message(links[3],{type:'register',generation:'f'.repeat(64)});
 assert.equal(links.length,4);
});

// Real Chromium peer connections. Substitute only Firebase signalling and local
// fixture data. Never contact a real club or save a real pairing code.
const chrome=process.env.CHROMIUM_PATH||(process.env.GITHUB_ACTIONS&&'/usr/bin/google-chrome');
test('QR, LAN, house positions, team pin pad, receipt and reconnect in Chromium',
 {skip:!chrome,timeout:65000},async()=>{
 const {chromium}=require('playwright');
 const browser=await chromium.launch({executablePath:chrome,args:['--no-sandbox','--disable-features=WebRtcHideLocalIpsWithMdns']});
 const errors=[],signals=[];
 try{
  const owner=await browser.newPage(),station=await browser.newPage({viewport:{width:1280,height:800}});
  const base='http://localhost:9000/';
  const adminPage=read('getraenke-abrechnung.html').split('<section id="kc-panel"')[1].split('</section>')[0];
  for(const page of [owner,station]){
   page.on('pageerror',err=>errors.push(err.message));
   await page.route('**/*',route=>{
    const url=new URL(route.request().url()),path=url.pathname.slice(1);
    if(url.origin!==new URL(base).origin||path==='sw.js')return route.abort();
    if(path==='host')return route.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><section id="kc-panel"'+adminPage+'</section>'});
    if(path==='js/firebase.js')return route.fulfill({contentType:'text/javascript',body:''});
    if(path==='js/station-client.js')return route.fulfill({contentType:'text/javascript',body:'export const validCode=()=>false,stationClient=()=>{throw Error("phone pairing")},validClub=()=>true;'});
    if(!fs.existsSync(path))return route.abort();
    return route.fulfill({path});
   });
   await page.exposeFunction('signal',async(club,row)=>{
    signals.push(row.action);
    const target=page===owner?station:owner;
    const value={viewerId:row.viewerId,connectionId:row.connectionId,source:row.source,expiresAt:Date.now()+120000,[row.action]:row.description};
    await target.evaluate(value=>window.listeners[value.viewerId]?.(value),value);
    return true;
   });
   await page.addInitScript(()=>{
    window.listeners={};
    window.firestoreApi={subscribeDashboardAnswer(club,id,cb){listeners[id]=cb;return ()=>delete listeners[id];},sendDashboardSignal:window.signal};
   });
  }
  await owner.goto(base+'host');
  for(const name of ['vendor/station-qr','dashboard-link','wurf-link','wurf-core','games/hausnummer-core','wurf-panel','kranz-policy']){
   await owner.addScriptTag({url:base+'js/'+name+'.js'});
  }
  const url=await owner.evaluate(root=>{
   const original=qrcode;
   window.qrcode=(...args)=>{
    const qr=original(...args),add=qr.addData;
    qr.addData=value=>{window.linkURL=value;add(value);};return qr;
   };
   window.KCTabletSync={ready:true,server:root,originalApi:firestoreApi};
   window.KCWurfApp={processLocal(club,request,authorized,panelId){
    if(!authorized())throw Error('not authorized');
    const p=request.payload;
    if(p.panelAction){
     const bar=KCWurfPanel.controls(root,panelId);
     if(!Object.keys(bar.scope).every(k=>p[k]===bar.scope[k]))throw Error('Stale action');
     const buyer=root.persons.find(x=>x.name===(p.buyer||bar.undo.buyer));
     buyer.boughtThrows=(buyer.boughtThrows||0)+(p.panelAction==='buy'?1:-1);
     root.wurfLocalReceipts=[{id:request.id,panelId,evening:request.evening,payload:p}];
     root.tabletSequence++;panel.publish(club,root,false);
     return;
    }
    KCWurf.check(root,request.evening,request.payload,true);
    window.booked=request.payload;
    root.tabletSequence++;root.haustiefState.currentPlayerIndex=1;
    panel.publish(club,root,false);
   }};
   window.panel=KCWurfPanel.admin({selectedClub:()=> 'club',allowed:()=>true});
   document.getElementById('panel-pair').click();
   return window.linkURL;
  },game());
  assert(url);
  await station.goto(url);
  const title=station.locator('.wurf-turn strong');
  const fit=async()=>assert(await station.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight+1));
  const shot=async label=>{if(process.env.PANEL_SHOTS)await station.screenshot({path:process.env.PANEL_SHOTS+'/'+label+'.png'});};
  try{
   await title.waitFor({timeout:18000});
   assert.equal(await title.textContent(),'Simon');
   await station.setViewportSize({width:1280,height:800});
   assert.equal(await station.evaluate(()=>location.hash),'');
   assert.equal(await station.evaluate(()=>localStorage.getItem('kc-wurf-club')),null);
   assert.deepEqual(await station.locator('.panel-digits strong').allTextContents(),['9','–','–']);
   assert(await station.locator('.panel-digits button').first().isDisabled());
   await station.locator('.panel-digits button').last().click();await fit();await shot('haus');
   const count=signals.length;
   await owner.locator('#panel-theme').selectOption('light');
   await station.locator('html[data-theme=light]').waitFor({timeout:4000});
   await fit();await shot('hell');
   await station.locator('#panel-buy').click();
   await station.locator('#panel-dialog[open]').waitFor();
   await shot('kauf');
   await station.locator('#panel-options button').filter({hasText:'Nico'}).click();
   await station.locator('#panel-undo:enabled').waitFor();
   assert.equal(await owner.evaluate(()=>KCTabletSync.server.persons[1].boughtThrows),1);
   await station.locator('#panel-undo').click();
   assert.match(await station.locator('#panel-detail').innerText(),/Nico/);
   await station.locator('#panel-dismiss').click();
   await station.locator('#panel-undo').click();
   await station.locator('#panel-options button').click();
   await station.locator('#panel-undo:disabled').waitFor();
   assert.equal(await owner.evaluate(()=>KCTabletSync.server.persons[1].boughtThrows),0);
   await owner.locator('#panel-theme').selectOption('dark');
   await station.locator('html[data-theme=dark]').waitFor();
   assert.equal(await station.locator('.panel-digits button').last().getAttribute('aria-pressed'),'true');
   await station.waitForTimeout(450);
   await station.locator('[data-pin="7"]').click();
   await station.waitForFunction(()=>document.querySelector('.wurf-turn strong')?.textContent==='Nico'&&document.querySelector('#wurf-feedback')?.dataset.kind==='pins');
   assert.equal(await owner.evaluate(()=>booked.place),2);
   assert.equal(signals.length,count);
   await station.setViewportSize({width:1024,height:600});await shot('haus-klein');await fit();
   await station.reload();await title.waitFor({timeout:12000});
   assert.equal(await title.textContent(),'Nico');
   await owner.evaluate(()=>{
    const root=KCTabletSync.server;
    root.dashboardActiveGame='tor';root.tabletSequence++;
    root.torState={active:true,id:'match',current:'T1',teams:{T1:['Simon','Nico'],T2:[]},
     scores:{T1:3,T2:2},standing:[1,2,4,5,6,8,9]};
    panel.publish('club',root,false);
   });
   await station.locator('[data-club-pin="4"]').click();
   assert(await station.locator('[data-club-pin="3"]').isDisabled());
   await fit();await shot('tor');
   await station.locator('.wurf-hit').click();
   assert.equal(await station.locator('.kc-wurf-names button').count(),2);
   owner.on('dialog',d=>d.accept());
   await owner.locator('#panel-revoke').click();
   await title.waitFor({state:'detached',timeout:15000});
   assert.equal(await station.locator('[data-pin]').count(),0);
   assert.deepEqual(errors,[]);
  }catch(error){
   console.log(signals,errors,await owner.locator('#panel-status').textContent(),await station.locator('body').innerText());
   throw error;
  }
 }finally{await browser.close();}
});

function tabletFixture(){
 const source=read('tests/v363-wurfstation.cjs');
 return new Function('require','__dirname',source.slice(0,source.indexOf("test('Tor records"))+
  'return {setup,startTor,randomUUID};')(require,__dirname);
}
async function panelGame(){
 const {setup,startTor,randomUUID}=tabletFixture();
 const {app,db}=await setup();
 await startTor(app);
 const panel='wurf_panel_'+'a'.repeat(32);
 const root=()=>app.c.KCTabletSync.server;
 const bar=()=>app.c.KCWurfPanel.controls(root(),panel);
 const command=(panelAction,fields={})=>({id:'wurf_'+randomUUID(),evening:bar().evening,payload:{...bar().scope,panelAction,...fields}});
 const send=(request,id=panel)=>app.c.KCWurfApp.processLocal('club',request,()=>true,id);
 const shot=fields=>send({id:'wurf_'+randomUUID(),evening:bar().evening,payload:app.c.KCWurf.envelope(app.c.KCWurf.context(root()),fields)});
 return {app,db,root,bar,command,send,shot};
}
test('V437 bought throws are single, bounded and reversible without advancing the game',async()=>{
 const {app,db,root,bar,command,send}=await panelGame();
 const before=JSON.stringify(root().torState);
 const buy=()=>command('buy',{buyer:'A',used:bar().players.find(x=>x.name==='A').used});
 await assert.rejects(send(buy(),''));
 await assert.rejects(send(command('buy',{buyer:'unknown',used:0})));
 const first=buy(),other=buy();
 await send(first);
 await send(first);
 await assert.rejects(send(other));
 assert.equal(bar().players[0].used,1);
 assert.equal(bar().undo.buyer,'A');
 const cancel=command('undo');
 await send(cancel);await send(cancel);
 assert.equal(bar().players[0].used,0);
 assert.equal(bar().undo,null);
 for(let n=0;n<bar().max;n++)await send(buy());
 await assert.rejects(send(buy()));
 assert.equal(JSON.stringify(root().torState),before);
 assert(await app.c.KCTabletSync.waitForUpload());
 assert.equal(db.root().persons.find(x=>x.name==='A').boughtThrows,bar().max);
});
test('V437 undo uses the game handler and refuses a superseded or foreign correction',async()=>{
 const {app,db,root,bar,command,send,shot}=await panelGame();
 await shot({kind:'pins',pins:[1,2,3],thrower:'A'});
 assert.equal(root().torState.history.length,1);
 assert(bar().undo);
 const cancel=command('undo');
 await assert.rejects(send(cancel,'other'));
 await send(cancel);await send(cancel);
 assert.equal(root().torState.history.length,0);
 assert.equal(bar().undo,null);
 await shot({kind:'pins',pins:[1,2,3],thrower:'A'});
 const stale=command('undo');
 await shot({kind:'pins',pins:[4,5],thrower:'A'});
 await assert.rejects(send(stale));
 assert.equal(root().torState.history.length,2);
 assert(await app.c.KCTabletSync.waitForUpload());
 assert.equal(db.root().torState.history.length,2);
});
test('V437 house and Lattenzaun corrections restore the previous turn and special fines',async()=>{
 const {app,root,bar,command,send,shot}=await panelGame();
 for(const key of ['haushoch','lattenzaun']){
  if(key==='haushoch')await app.c.startHausGame('hoch');else {app.c.indEnsure();await app.c.indStart(key);}
  await app.c.KCTabletSync.waitForUpload();
  const turn=()=>app.c.KCWurf.context(root());
  assert.equal(turn()?.key,key);
  const name=turn().name;
  const penalties=()=>JSON.stringify(root().persons.map(p=>p.strafen));
  const before=penalties();
  await shot({kind:'gosse',...(key==='haushoch'?{place:0}:{})});
  assert(bar().undo,key);
  await send(command('undo'));
  assert.equal(turn().name,name);
  assert.equal(penalties(),before);
  assert.equal(bar().undo,null);
 }
});

const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright'),{buildSync}=require('esbuild');
const read=f=>fs.readFileSync(f,'utf8');
const authHost=process.env.FIREBASE_AUTH_EMULATOR_HOST,env=process.env.FIRESTORE_EMULATOR_HOST,exe=process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/google-chrome')?'/usr/bin/google-chrome':null);
const {initializeTestEnvironment}=require('@firebase/rules-unit-testing');
const {doc,setDoc}=require('firebase/firestore');
const model={};new Function('window',read('js/dashboard-access.js'))(model);
const M=model.KCDisplayStore;
test('two successful closures, in either order, are required. No closure on export, pause or a different evening',()=>{
 for(const categories of [['getraenke','strafen'],['strafen','getraenke']]){
  const apply=(s,category,e='today')=>M.closure(s,{...s},[{path:'clubs/club/archive/1',value:{category,eveningStartedAt:e,status:'closed'}}]);
  const start={currentEveningStartedAt:'today'};
  let s=apply(start,categories[0]);s=apply(s,categories[0]);
  assert(!s.dashboardClosed);assert(!apply(s,categories[1],'yesterday').dashboardClosed);
  assert(!M.closure(s,{...s,paused:true},[]).dashboardClosed);
  assert.equal(apply(s,categories[1]).dashboardClosed,'today');assert(!start.dashboardClosures);
 }
 const late=Date.parse('2026-12-23T21:15:00+01:00');
 assert.equal(new Date(late+M.lifetime).toISOString(),'2026-12-24T08:15:00.000Z');
});
test('guest projection includes one game without profiles, archive records, private documents or hidden code',()=>{
 const privateData='PRIVATE';
 const view=M.publicView({persons:[{present:true,name:'Player',paid:privateData,birthDate:privateData},{present:false,name:privateData}],
  dashboardActiveGame:'tresor',tresorState:{finishPenalties:[privateData],startCodes:[privateData],history:[{target:privateData}],scores:{A:3},teams:[{code:[privateData]}],undoStack:[privateData]},pokerState:{deck:privateData},
  cashStandingOrders:privateData,stationEvents:privateData,penaltyStatsLog:privateData,clubCalendarData:privateData,dashboardClubContent:{open:true,kind:'notes'}});
 assert(!JSON.stringify(view).includes(privateData));assert.equal(view.tresorState.scores.A,3);assert.equal(view.persons.length,1);
 const vault=M.publicView({dashboardActiveGame:'tresor',tresorState:{config:{unknownDigits:[{position:1},{position:3}]},teams:[{progress:1,code:[5,4,8]}]}});
 assert.deepEqual(vault.tresorState.teams[0].code,[5,4,null]);
});
test('approved viewers share dashboard settings, payments, tables and live events without internal records',()=>{
 const at=new Date().toISOString();
 const view=M.publicView({currentEveningStartedAt:at,persons:[{present:true,name:'A',paid:3,strafTotal:7,drinks:{bier:2},strafen:{gosse:3},rounds:[{total:5,notes:'PRIVATE'}],email:'PRIVATE'},
 {left:true,isDrinksOnly:true,name:'B',paid:1},{present:false,name:'PRIVATE'}],DRINKS:[{key:'bier'}],prices:{bier:2,secret:'PRIVATE'},STRAFEN:[{key:'gosse'}],strafPrices:{gosse:1},
 dashboardSettings:{carouselSeconds:9,panels:{seating:{enabled:true}},tickerMessages:[{text:'Willkommen',enabled:true},{text:'PRIVATE',enabled:false}]},
 stationEvents:[{id:'one',evening:at,at,description:'Bier',token:'PRIVATE'}],dashboardClubContent:{open:false,kind:'notes'},directClubDocuments:{notes:'PRIVATE'},cashBookSettings:{secret:'PRIVATE'}});
 assert.equal(view.persons.length,2);assert.equal(view.persons[0].paid,3);assert.equal(view.persons[0].strafTotal,7);
 assert.equal(view.persons[0].drinks.bier,2);assert.equal(view.persons[0].strafen.gosse,3);assert.equal(view.prices.bier,2);
 assert.equal(view.dashboardSettings.carouselSeconds,9);assert.equal(view.dashboardSettings.tickerMessages[0].text,'Willkommen');
 assert.equal(view.stationEvents[0].description,'Bier');assert(!JSON.stringify(view).includes('PRIVATE'));
});
test('real Chromium and local Firestore: tablet queue, two anonymous screens, full dashboard, guest, refresh and revoke',
 {skip:!env||!authHost||!exe,timeout:210000},async()=>{
 assert.match(authHost,/^127\.0\.0\.1:\d+$/);
 assert.match(env,/^127\.0\.0\.1:\d+$/);
 const projectId='demo-kcis-station',club='testclub',evening=new Date(Date.now()-120000).toISOString();
 const root={syncProtocol:1,syncInitialized:true,syncRevision:1,tabletSequence:1,currentEveningStartedAt:evening,
  persons:[{name:'Alex',present:true,drinks:{beer:1},strafen:{},paid:1,strafTotal:3}],dashboardSettings:{tickerMessages:[{id:'hello',text:'Unser Testabend',enabled:true}],tableWidth:{left:21,right:19}},DRINKS:[{key:'beer',label:'Bier'}],STRAFEN:[],prices:{beer:2},strafPrices:{},dashboardGameOverview:{open:true,revision:1}};
 const lab=await initializeTestEnvironment({projectId,firestore:{rules:read('firebase/dashboard.rules')}});
 const browser=await chromium.launch({executablePath:exe,headless:true,args:['--no-sandbox','--disable-features=WebRtcHideLocalIpsWithMdns']});
 const errors=[];
 const {initializeApp,deleteApp}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth');
 const adminApp=initializeApp({projectId},'local-operator');
 const email='operator@example.invalid',password=crypto.randomUUID();
 try{
  await getAuth(adminApp).createUser({uid:'tablet',email,password});
  await getAuth(adminApp).setCustomUserClaims('tablet',{kcOperator:true});
  await lab.clearFirestore();
  await lab.withSecurityRulesDisabled(async ctx=>{
   const db=ctx.firestore();await setDoc(doc(db,'screenOperators','tablet'),{clubs:[club]});
   await setDoc(doc(db,'clubs',club),{name:'Testclub'});
   await setDoc(doc(db,'clubs',club,'state','current'),root);
  });
  const sdk=buildSync({bundle:true,format:'iife',write:false,stdin:{resolveDir:process.cwd(),contents:`
   import {initializeApp} from 'firebase/app';
   import * as sdk from 'firebase/firestore';
   import {getAuth,connectAuthEmulator,signInAnonymously,signInWithEmailAndPassword} from 'firebase/auth';
   const app=initializeApp({projectId:'demo-kcis-station',apiKey:'demo',appId:'test'},window.testId==='tablet'?'[DEFAULT]':location.hash.includes('watch=')?'kc-guest':'kc-display');
   const auth=getAuth(app);
   connectAuthEmulator(auth,'http://${authHost}',{disableWarnings:true});
   const db=sdk.getFirestore(app);
   window.login=(email,password)=>signInWithEmailAndPassword(auth,email,password);
   sdk.connectFirestoreEmulator(db,'127.0.0.1',${Number(env.split(':')[1])});
   window.install=()=>{
    const store=KCDisplayStore.create({...sdk,db,auth,signInAnonymously});
    window.liveCount=0;window.store=store;window.firestoreApi={displayStore:store,
     subscribeToClubState(c,next,fail){window.liveCount++;const off=sdk.onSnapshot(sdk.doc(db,'clubs',c,'state','current'),{includeMetadataChanges:true},s=>next(s.data(),s.metadata),fail);return ()=>{off();window.liveCount--;};},
     loadClubState:async c=>(await sdk.getDocFromServer(sdk.doc(db,'clubs',c,'state','current'))).data()
    };
   };
   window.KCFirestoreForTV=install;
   if(window.KCDisplayStore)install();`}}).outputFiles[0].text;
  async function page(uid,url,w=1033){
   const p=await browser.newPage({viewport:{width:w,height:690}});
   // The intercepted test page needs loopback access to the two local emulators in Chrome.
   await p.context().grantPermissions(['local-network-access'],{origin:'http://127.0.0.1:8137'});
   p.setDefaultTimeout(30000);p.on('pageerror',err=>errors.push([uid,err.message,err.stack?.slice(0,350)]));
   await p.addInitScript(id=>{window.testId=id;if(id==='tv')window.RTCPeerConnection=window.webkitRTCPeerConnection=undefined;},uid);
   await p.route('**/*',route=>{
    const url=new URL(route.request().url()),path=url.pathname.slice(1);
    if(url.host===env||url.host===authHost)return route.continue();
    if(url.hostname!=='127.0.0.1')return route.abort();
    if(path==='test.html')return route.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><link rel="stylesheet" href="css/dashboard-access.css"><div id="devices"></div><div id="guests"></div><div class="modal" id="critical"><input id="draft" value="75"></div><script src="js/dashboard-access.js"></script><script src="js/dashboard-link.js"></script><script src="js/dashboard-admin.js"></script><script src="js/firebase.js"></script>'});
    if(['js/firebase.js','tv-compat/firebase.js'].includes(path))return route.fulfill({contentType:'text/javascript',body:sdk});
    if(!/^([a-zA-Z0-9._-]+\/)*[a-zA-Z0-9_-]+\.(js|css|html)$/.test(path)||!fs.existsSync(path))return route.abort();
    return route.fulfill({path});
   });
   await p.goto('http://127.0.0.1:8137/'+url,{waitUntil:'domcontentloaded',timeout:60000});
   return p;
  }
  const tablet=await page('tablet','test.html');
  assert.deepEqual(await tablet.evaluate(async({email,password})=>{
   await window.login(email,password);return store.clubs();
  },{email,password}),[{id:club,name:'Testclub'}]);
  await tablet.evaluate(root=>{
   const s=window.s={club:'testclub',root};
   window.ACTIVE_CLUB='Testclub';window.showToast=text=>window.feedback=text;
   KCDisplayAdmin.mount(devices,guests);KCDisplayAdmin.operator('tablet');
   const publish=()=>s.link?.publish(s.root,s.root.tabletSequence,s.root.currentEveningStartedAt,{},{confirmed:true,revision:s.root.syncRevision});
   s.display=KCDisplayAdmin.start(store,s,()=>{},publish);s.display.confirm(root);
  },root);
  await tablet.getByText('Externen Zugriff einschalten').click();
  await tablet.locator('#guests input').waitFor();
  const link=await tablet.locator('#guests input').inputValue();
  const viewer=await page('marius',link.split('/').pop(),390);
  await viewer.locator('.kc-access input').fill('Marius');await viewer.getByText('Zugang anfragen').click();
  await tablet.waitForFunction(()=>s.display.waiting.length===1);
  assert.equal(await viewer.evaluate(()=>liveCount),0);assert.equal(await tablet.locator('.kc-access-modal').count(),0);
  assert.equal(await tablet.locator('#draft').inputValue(),'75');
  await tablet.locator('#critical').evaluate(n=>n.hidden=true);
  await tablet.locator('.kc-access-modal .yes').click();
  await viewer.locator('.kc-access-gate').waitFor({state:'hidden'});
  for(const size of [{width:390,height:690},{width:1366,height:768}]){
   await viewer.setViewportSize(size);
   for(const selector of ['.side.left','.side.right','#dashboard-ticker','#drinks','#fines','#gutters','#dashboard-seating'])
    await viewer.locator(selector).waitFor({state:'visible',timeout:6000});
   assert.match(await viewer.locator('#drinks-total').textContent(),/2,00/);
   assert.match(await viewer.locator('#drinks-paid-total').textContent(),/1,00/);
   assert.match(await viewer.locator('#fines-total').textContent(),/3,00/);
   assert.match(await viewer.locator('#dashboard-ticker').textContent(),/Unser Testabend/);
   assert.match(await viewer.locator('main.dashboard').evaluate(n=>n.style.gridTemplateColumns),/21%.*19%/);
   assert.equal(await viewer.locator('#tv-link-check').isVisible(),false);
  }
  const firstGuest=await viewer.evaluate(()=>store.identity());
  await viewer.reload();await viewer.locator('.kc-access-gate').waitFor({state:'hidden'});
  assert.equal(firstGuest,await viewer.evaluate(()=>store.identity()));
  const forwarded=await page('forwarded',link.split('/').pop(),420);
  await forwarded.locator('.kc-access input').fill('Marius');
  assert.notEqual(firstGuest,await forwarded.evaluate(()=>store.identity()));await forwarded.getByText('Zugang anfragen').click();
  await tablet.locator('.kc-access-modal .no').click();await forwarded.getByText(/abgelehnt/).waitFor();
  assert.equal(await forwarded.evaluate(()=>liveCount),0);
  const screens=[];
  for(const uid of ['tv','laptop']){
   const p=await page(uid,uid==='tv'?'dashboard-compat.html':'dashboard.html');
   await p.getByText('Kopplungscode anzeigen').click();
   const code=await p.locator('.kc-access-code').textContent();
   await tablet.getByText(/Neues Vereinsdashboard hinzufügen/).click();
   const inputs=tablet.locator('.kc-access-modal input');await inputs.first().fill(code);
   await inputs.last().fill(uid);await tablet.getByText('Dauerhaft koppeln').click();
   await p.locator('.kc-access-gate').waitFor({state:'hidden'});
   screens.push(p);
  }
  assert.equal(await screens[0].evaluate(()=>liveCount),1);
  await screens[0].reload();await screens[0].locator('.kc-access-gate').waitFor({state:'hidden'});
  assert.equal(await tablet.evaluate(()=>s.display.screens.length),2);
  const laptop=await screens[1].evaluate(()=>store.identity());
  const local=await tablet.waitForFunction(id=>s.display.modeFor(id)==='direct',laptop,{timeout:12000}).then(()=>true,()=>false);
  console.log('Laptop WebRTC (local runner)',local,'root listeners',await screens[1].evaluate(()=>liveCount));
  if(local){
   assert.equal(await screens[1].evaluate(()=>liveCount),0);
   const result=await tablet.evaluate(id=>s.display.test(()=>{},id),laptop);
   assert.equal(result.via,'webrtc');
   // Reproduce step 6 with real ICE/DTLS/SCTP but no viewer route statistics.
   await screens[1].evaluate(()=>{
    window.emptyReports=0;
    RTCPeerConnection.prototype.getStats=async()=>{window.emptyReports++;return new Map();};
    if(window.RTCIceTransport)RTCIceTransport.prototype.getSelectedCandidatePair=()=>null;
   });
   await tablet.evaluate(id=>s.link.revoke(id),laptop);
   await screens[1].waitForFunction(()=>window.emptyReports>0&&window.liveCount===0);
   await tablet.waitForFunction(id=>s.display.modeFor(id)==='direct',laptop);
   const reconnected=await tablet.evaluate(id=>s.display.test(()=>{},id),laptop);
   assert.equal(reconnected.via,'webrtc');
   console.log('V416 WebRTC after reconnect without viewer stats',reconnected.via);
  }else assert.equal(await screens[1].evaluate(()=>liveCount),1);
  assert(await tablet.evaluate(()=>document.documentElement.scrollWidth<=1033));
  assert.equal(await viewer.locator('#kc-wlan-show').isVisible(),false);
  for(const p of [tablet,screens[1],screens[0]]){
   if(p===tablet)await p.locator('#devices article').filter({has:p.locator('h3',{hasText:/^laptop ·/})}).getByText('WLAN-Diagnose').click();
   else {await p.locator('.dashboard-footer summary').click();await p.locator('#kc-wlan-show').click();}
   const panel=p.locator('.kc-wlan');
   const report=await panel.locator('textarea').inputValue();
   assert.match(report,/WLAN-Diagnose/);assert(!report.includes(laptop));
   assert(await panel.locator('section').evaluate(el=>el.scrollWidth<=el.clientWidth));
   await panel.getByText('Aktualisieren',{exact:true}).click();
   await panel.getByText('Diagnose kopieren').click();
   await panel.getByText(/kopiert|markiert/).waitFor();
   await panel.getByText('Schließen',{exact:true}).click();
  }
  await tablet.getByRole('button',{name:'Entfernen',exact:true}).click();
  await viewer.getByText(/Zuschauerzugang wurde beendet/).waitFor();
  await tablet.evaluate(id=>store.change('testclub',s.display.evening,id,'revoke'),laptop);
  await screens[1].getByText(/Gerätefreigabe wurde entzogen/).waitFor();
  assert.equal(await screens[0].evaluate(()=>liveCount),1);
  // A new link closes a still-pending window and clears the operator's queue.
  await tablet.evaluate(()=>store.control('testclub','Testclub',s.display.evening,'rotate',s.display.gate.key));
  await tablet.waitForFunction(old=>document.querySelector('#guests input')?.value!==old,link);
  const next=await tablet.locator('#guests input').inputValue();
  const waiting=await page('waiting',next.split('/').pop(),390);
  await waiting.locator('.kc-access input').fill('Nora');await waiting.getByText('Zugang anfragen').click();
  await tablet.waitForFunction(()=>s.display.waiting.length===1);
  await tablet.evaluate(()=>store.control('testclub','Testclub',s.display.evening,'disable',s.display.gate.key));
  await waiting.getByText(/nicht mehr gültig/).waitFor();
  await tablet.waitForFunction(()=>s.display.waiting.length===0);
  assert.equal(await screens[0].evaluate(()=>liveCount),1);
  assert.deepEqual(errors,[]);
 }catch(e){console.error(errors);for(const context of browser.contexts())for(const p of context.pages())console.error(await p.evaluate(()=>[window.testId,window.feedback,document.querySelector('.kc-access-gate')?.innerText,document.querySelector('#guests')?.innerText?.slice(0,140)]).catch(()=>null));throw e;}
 finally{await browser.close();await lab.cleanup();await deleteApp(adminApp);}
});

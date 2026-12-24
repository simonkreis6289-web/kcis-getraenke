const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright'),{buildSync}=require('esbuild');
const {initializeTestEnvironment}=require('@firebase/rules-unit-testing');
const {initializeApp,deleteApp}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth');
const {doc,setDoc}=require('firebase/firestore');
const auth=process.env.FIREBASE_AUTH_EMULATOR_HOST,fire=process.env.FIRESTORE_EMULATOR_HOST;
const exe=process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/google-chrome')?'/usr/bin/google-chrome':null);
test('V413 full tablet starts with existing operator, switches between two clubs and pairs a browser only for the selected club',
 {skip:!auth||!fire||!exe,timeout:150000},async()=>{
 for(const host of [auth,fire])assert.match(host,/^127\.0\.0\.1:\d+$/);
 const projectId='demo-kcis-station',email='two-clubs@example.invalid',password=crypto.randomUUID();
 const admin=initializeApp({projectId},'two-clubs');
 const lab=await initializeTestEnvironment({projectId,firestore:{rules:fs.readFileSync('firebase/dashboard.rules','utf8')}});
 const browser=await chromium.launch({executablePath:exe,headless:true,args:['--no-sandbox']});
 const errors=[];
 try{
  await getAuth(admin).createUser({uid:'two-clubs',email,password});
  await getAuth(admin).setCustomUserClaims('two-clubs',{kcOperator:true});
  await lab.clearFirestore();
  await lab.withSecurityRulesDisabled(async ctx=>{
   const db=ctx.firestore(),clubs=['testclub-a','testclub-b'];
   await setDoc(doc(db,'screenOperators','two-clubs'),{clubs});
   for(const name of ['Testclub A','Testclub B','Fremder Club']){
    const id=name.toLowerCase().replace(' ','-');
    await setDoc(doc(db,'clubs',id),{name});
    await setDoc(doc(db,'clubs',id,'state','current'),{
     syncProtocol:1,syncInitialized:true,syncRevision:1,tabletSequence:1,currentEveningStartedAt:new Date(Date.now()-120000).toISOString(),
     persons:[],DRINKS:[],STRAFEN:[],prices:{},strafPrices:{},dashboardGameOverview:{open:true,revision:1}
    });
   }
  });
  // Serve the original browser modules. Replace only the SDK endpoints with local emulator instances.
  const sdk=buildSync({bundle:true,format:'esm',write:false,stdin:{resolveDir:process.cwd(),contents:`
   import * as app from 'firebase/app';
   import * as auth from 'firebase/auth';
   import * as fire from 'firebase/firestore';
   export * from 'firebase/app';
   export * from 'firebase/auth';
   export * from 'firebase/firestore';
   export function initializeApp(options,name){
    const instance=app.initializeApp({projectId:'demo-kcis-station',apiKey:'demo',appId:'test'},name);
    auth.connectAuthEmulator(auth.getAuth(instance),'http://${auth}',{disableWarnings:true});
    fire.connectFirestoreEmulator(fire.getFirestore(instance),'127.0.0.1',${Number(fire.split(':')[1])});
    return instance;
   }`}}).outputFiles[0].text;
  async function open(path){
   const page=await browser.newPage({viewport:{width:1033,height:720},serviceWorkers:'block'});
   // The intercepted test page needs loopback access to the two local emulators in Chrome.
   await page.context().grantPermissions(['local-network-access'],{origin:'http://127.0.0.1:8137'});
   page.setDefaultTimeout(18000);
   page.on('pageerror',err=>errors.push(err.message));
   page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource'))console.log(m.text().slice(0,170));});
   await page.route('**/*',route=>{
    const url=new URL(route.request().url()),file=url.pathname.slice(1);
    if(url.host===auth||url.host===fire)return route.continue();
    if(url.host!=='127.0.0.1:8137')return route.abort();
    if(file==='sdk.js')return route.fulfill({contentType:'text/javascript',body:sdk});
    if(!/^([a-zA-Z0-9._-]+\/)*[a-zA-Z0-9_-]+\.(js|css|html)$/.test(file)||!fs.existsSync(file))return route.abort();
    if(file.endsWith('.js'))return route.fulfill({contentType:'text/javascript',body:fs.readFileSync(file,'utf8').replace(/https:\/\/www\.gstatic\.com\/firebasejs\/12\.0\.0\/firebase-(app|auth|firestore)\.js/g,'/sdk.js')});
    return route.fulfill({path:file});
   });
   await page.goto('http://127.0.0.1:8137/'+path,{waitUntil:'domcontentloaded'});
   return page;
  }
  const tablet=await open('getraenke-abrechnung.html');
  await tablet.locator('#kc-operator-email').fill(email);
  await tablet.locator('#kc-operator-password').fill(password);
  await tablet.locator('#kc-operator-submit').click();
  await tablet.waitForFunction(()=>document.querySelectorAll('#club-list .club-name').length===2);
  assert.deepEqual(await tablet.locator('#club-list .club-name').allTextContents(),['Testclub A','Testclub B']);
  async function select(name){
   await tablet.getByText(name,{exact:true}).first().click();
   await tablet.waitForFunction(()=>window.KCTabletSync?.ready);
   await tablet.evaluate(()=>KCDisplayAdmin.open());
   await tablet.getByText(/Neues Vereinsdashboard hinzufügen/).waitFor();
  }
  await select('Testclub A');
  const laptop=await open('dashboard.html');
  await laptop.getByText('Kopplungscode anzeigen').click();
  const code=await laptop.locator('.kc-access-code').textContent();
  await tablet.getByText(/Neues Vereinsdashboard hinzufügen/).click();
  const inputs=tablet.locator('.kc-access-modal input');
  await inputs.first().fill(code);await inputs.last().fill('Testlaptop');
  await tablet.getByText('Dauerhaft koppeln').click();
  await laptop.locator('.kc-access-gate').waitFor({state:'hidden'});
  assert.match(await laptop.locator('#dashboard-club-title').textContent(),/Testclub A/);
  await tablet.locator('#dashboard-settings-panel-devices article').waitFor();
  assert(await tablet.evaluate(()=>document.documentElement.scrollWidth<=1033));
  await tablet.locator('#dashboard-settings-tab-audience').click();
  await tablet.getByText('Externen Zugriff einschalten').click();
  const link=await tablet.getByLabel('Zuschauerlink',{exact:true}).inputValue();
  const guest=await open(link.split('/').pop());
  await guest.getByLabel('Dein Name').fill('Nora');
  await guest.getByRole('button',{name:'Zugang anfragen'}).click();
  await tablet.locator('.kc-access-modal .yes').click();
  await guest.locator('.kc-access-gate').waitFor({state:'hidden'});
  assert.match(await guest.locator('#dashboard-club-title').textContent(),/Testclub A/);
  // The tablet publishes one projection per confirmed update. Neither guest nor laptop reloads.
  async function confirmed(syncRevision,changes){
   await lab.withSecurityRulesDisabled(async ctx=>{
    const db=ctx.firestore();
    await setDoc(doc(db,'clubs','testclub-a','state','current'),{syncRevision,syncOperation:'sync_simulated_'+syncRevision,tabletSequence:syncRevision,...changes},{merge:true});
   });
  }
  await confirmed(101,{dashboardSettings:{tableWidth:{left:24,right:20},tickerMessages:[{id:'one',enabled:true,text:'Alle sehen das'}]}});
  for(const screen of [guest,laptop]){
   await screen.waitForFunction(()=>document.querySelector('#dashboard-ticker').textContent.includes('Alle sehen das'));
   assert.match(await screen.locator('main.dashboard').evaluate(n=>n.style.gridTemplateColumns),/24%.*20%/);
  }
  async function statute(text){
   await lab.withSecurityRulesDisabled(async ctx=>setDoc(doc(ctx.firestore(),'clubs','testclub-a','documents','statutes'),{revision:2,text}));
  }
  await statute('Unser Testdokument');
  await confirmed(102,{dashboardClubContent:{open:true,kind:'statutes',turn:0,session:'only-visible'}});
  await guest.locator('#club-content-dashboard').getByText(/Unser Testdokument/).first().waitFor();
  await statute('Neue Fassung');
  await guest.locator('#club-content-dashboard').getByText(/Neue Fassung/).first().waitFor();
  await confirmed(103,{dashboardClubContent:{open:false},dashboardCashView:{open:true,mode:'summary'}});
  await guest.locator('#cash-dashboard-overlay').waitFor();
  await laptop.waitForFunction(()=>document.querySelector('#cash-dashboard-scroll table'));
  assert.equal(await guest.locator('#cash-dashboard-scroll').innerText(),await laptop.locator('#cash-dashboard-scroll').innerText());
  await confirmed(104,{dashboardCashView:{open:false}});
  await guest.locator('#cash-dashboard-overlay').waitFor({state:'hidden'});
  await tablet.getByRole('button',{name:'Entfernen',exact:true}).click();
  await guest.getByText(/Zuschauerzugang wurde beendet/).waitFor();
  await tablet.evaluate(()=>goToClubSelection());
  await select('Testclub B');
  assert.equal(await tablet.locator('#dashboard-settings-panel-devices article').count(),0);
  assert.match(await laptop.locator('#dashboard-club-title').textContent(),/Testclub A/);
  await tablet.evaluate(()=>goToClubSelection());
  await select('Testclub A');
  await tablet.locator('#dashboard-settings-panel-devices article').getByText(/Testlaptop/).waitFor();
  assert.deepEqual(errors,[]);
 }catch(e){
  console.log(errors);
  for(const ctx of browser.contexts())for(const p of ctx.pages())console.log(await p.evaluate(()=>[document.getElementById('kc-operator-status')?.textContent,document.getElementById('kc-operator-error')?.textContent,document.querySelector('#dashboard-settings-panel-devices')?.innerText?.slice(0,80),document.querySelector('#club-list')?.innerText?.slice(0,100)]).catch(()=>null));
  throw e;
 }finally{await browser.close();await lab.cleanup();await deleteApp(admin);}
});

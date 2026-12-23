const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{parseHTML}=require('linkedom');
const read=p=>fs.readFileSync(p,'utf8'),copy=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
const evening='2026-11-28T19:00:00Z',rootPath='clubs/club/state/current',personPath=name=>'clubs/club/livePersons/'+encodeURIComponent(name.toLowerCase());
const src=read('tests/v215-shared-sync.cjs'),factory=src.slice(src.indexOf('function database('),src.indexOf("test('two devices increment"))+src.slice(src.indexOf('function fullApp('),src.indexOf("test('the complete app boots")).replace('KC_TABLET_MODE:false','KC_TABLET_MODE:true');
const {database,initial,fullApp}=new Function('read','copy','assert','vm','parseHTML','require','evening','rootPath','personPath',factory+';return {database,initial,fullApp};')(read,copy,assert,vm,parseHTML,require,evening,rootPath,personPath);
const labels=['Verhungern','Gosse','Klingel','1. Verlierer','2. Verlierer','3. Verlierer','Lustwurf','Kugel bringen','Anschreiben','Schnapszahl','9er','Kranz','Durchgeworfen'];
function root(){const r=initial();r.eveningCounters={gutters:0,nines:0,wreaths:0,throws:0,pins:0};r.STRAFEN=labels.map((label,i)=>({key:'custom_'+i,label}));r.strafPrices=Object.fromEntries(r.STRAFEN.map((s,i)=>[s.key,[2,.2,2,1,.5,.2,.5,.5,.1,1,1,1,1][i]]));r.persons.push({...copy(r.persons[0]),name:'Gast',isGuest:true});r.persons.forEach(p=>p.strafen={});return r;}
const code=(a,s)=>a.run(s),upload=a=>a.c.KCSharedSync.waitForUpload();
test('quick booking uses configured keys and prices, never changes throw stats for incidental penalties, and keeps minus controls',async()=>{
 const seed=root();seed.eveningCounters={gutters:2,nines:1,wreaths:0,throws:12,pins:45};const db=database({[rootPath]:seed}),a=fullApp(db);await a.select();
 const baseline=copy(db.root().eveningCounters),catalog=copy(db.root().STRAFEN),select=a.document.querySelector('.quick-penalty-bar');
 assert.equal(select.querySelectorAll('button').length,12);assert(!select.querySelector('.menu-toggle-btn'));
 assert.equal(a.document.querySelector('.app-header-identity').firstElementChild.textContent,'☰');
 for(const [type,index] of [['klingel',2],['kugelbringen',7],['lustwurf',6],['schnapszahl',9]]){
  a.c.openPenaltyQuick(type);a.c.toggleQuickPenaltyPerson('Gast');await Promise.all([a.c.confirmQuickPenalty(),a.c.confirmQuickPenalty()]);assert(await upload(a));
  assert.equal(db.root().persons.find(p=>p.name==='Gast').strafen['custom_'+index],1);
 }
 assert.deepEqual(copy(db.root().eveningCounters),baseline);assert.equal(db.root().penaltyStatsLog.length,0);assert.deepEqual(db.root().STRAFEN,catalog);
 assert.equal(db.root().persons.find(p=>p.name==='Gast').strafTotal,4);assert.equal(db.root().persons[0].strafTotal,0);
 const headings=[...a.document.querySelectorAll('#strafen-header th')].map(el=>el.textContent);assert(headings.indexOf('9er')<headings.indexOf('Verhungern'));assert(headings.includes('Kranz'));assert(headings.includes('Durchgeworfen'));
 for(const row of a.document.querySelectorAll('#strafen-body tr')){for(const td of row.querySelectorAll('td.quick-penalty-column')){assert.equal(td.querySelectorAll('.minus').length,1);assert.equal(td.querySelectorAll('.plus').length,0);}assert.equal(row.querySelectorAll('.plus').length,2);}
 await a.c.changeStrafe('Gast','custom_2',-1);assert(await upload(a));assert.equal(db.root().persons.find(p=>p.name==='Gast').strafen.custom_2,0);assert.equal(db.root().persons.find(p=>p.name==='Gast').strafTotal,2);
});
test('loser dialog supports ties at all levels, one batch, cancellation, moved selections and repeated-submit protection',async()=>{
 const r=root();r.persons.push({...copy(r.persons[0]),name:'C'}, {...copy(r.persons[0]),name:'D'}, {...copy(r.persons[0]),name:'E'});const db=database({[rootPath]:r}),a=fullApp(db);await a.select();const before=copy(db.root().eveningCounters);
 a.c.openLoserQuickModal();const click=(rank,name)=>a.document.querySelectorAll('#loser-quick-groups section')[rank].querySelector('[data-person-name="'+name+'"]').onclick();
 click(0,'A');click(1,'A');assert.equal(a.document.querySelectorAll('#loser-quick-groups section')[0].querySelectorAll('.selected').length,0);
 a.c.closeLoserQuickModal();assert.equal(db.root().persons[0].strafTotal,0);
 a.c.openLoserQuickModal();for(const [rank,names] of [[0,['A','B']],[1,['Gast','C']],[2,['D','E']]])for(const name of names)click(rank,name);
 await Promise.all([a.c.confirmLoserQuick(),a.c.confirmLoserQuick()]);assert(await upload(a));
 for(const [names,key,total] of [[['A','B'],'custom_3',1],[['Gast','C'],'custom_4',.5],[['D','E'],'custom_5',.2]])for(const name of names){const p=db.root().persons.find(p=>p.name===name);assert.equal(p.strafen[key],1);assert.equal(p.strafTotal,total);}
 assert.deepEqual(copy(db.root().eveningCounters),before);assert.equal(db.root().penaltyStatsLog.length,0);assert(a.document.getElementById('loser-quick-modal').classList.contains('hidden'));
 a.c.openLoserQuickModal();click(0,'A');code(a,"persons.find(p=>p.name==='A').left=true");await a.c.confirmLoserQuick();assert.equal(db.root().persons[0].strafen.custom_3,1);
});
test('separate physical quick buttons book the correct other-player column and physical counters',async()=>{
 const db=database({[rootPath]:root()}),a=fullApp(db);await a.select();
 for(const type of ['9er','kranz','durchgeworfen','gosse']){a.c.openPenaltyQuick(type);a.c.toggleQuickPenaltyPerson('A');await a.c.confirmQuickPenalty();assert(await upload(a));}
 const r=db.root();assert.deepEqual(copy(r.eveningCounters),{gutters:1,nines:1,wreaths:1,throws:4,pins:17});assert.equal(r.persons[0].strafen.custom_1,1);assert.equal(r.persons[0].strafen.custom_10||0,0);
 for(const p of r.persons.slice(1)){for(const key of ['custom_10','custom_11','custom_12'])assert.equal(p.strafen[key],1);assert.equal(p.strafen.custom_1||0,0);}
});
test('independent toast settings save through Firebase and reload without replay',async()=>{
 const db=database({[rootPath]:root()}),a=fullApp(db);await a.select();a.c.KCDashboardSettingsApp.render();
 for(const [id,n] of [['penalty-booking-appSeconds',11],['penalty-booking-tvSeconds',18]]){const input=a.document.getElementById(id);assert(input);input.value=String(n);input.oninput();}
 assert(await a.c.KCDashboardSettingsApp.save());assert(await upload(a));assert.deepEqual(db.root().dashboardSettings.penaltyBookings,{appSeconds:11,tvSeconds:18});
 a.c.openPenaltyQuick('klingel');a.c.toggleQuickPenaltyPerson('A');await a.c.confirmQuickPenalty();assert([...a.timers.values()].some(t=>t.ms===11000));assert(await upload(a));
 const b=fullApp(db);await b.select();assert.equal(b.document.getElementById('penalty-booking-appSeconds').value,'11');assert(!b.document.getElementById('penalty-booking-toasts'));
});
function toasts(){const {document}=parseHTML('<html><body></body></html>'),timers=new Map();let id=0;const c={window:null,document,Intl,console,performance:{now:()=>0},setTimeout:(fn,ms)=>{timers.set(++id,{fn,ms});return id;},clearTimeout:i=>timers.delete(i),requestAnimationFrame:()=>1,cancelAnimationFrame(){}};c.window=c;vm.createContext(c);for(const p of ['js/dashboard-layout.js','js/evening-counters.js','js/penalty-categories.js','js/game-fine-policy.js','js/penalty-booking-toasts.js'])vm.runInContext(read(p),c);return {c,document,timers};}
test('TV shares animated row, colors and avatars, ignores initial/stale/repeated snapshots and handles refunds, club reset and disabled duration',()=>{
 const {c,document,timers}=toasts(),M=c.KCPenaltyBookingToasts;M.configure({surface:'dashboard',avatar:()=>{const span=document.createElement('span');span.className='seat-avatar';span.textContent='A';return span;}});
 let r=root();r.syncProtocol=1;r.syncRevision=1;r.dashboardSettings={penaltyBookings:{appSeconds:7,tvSeconds:13}};r.persons[0].playerColor='#fde100';M.observe(copy(r),'club');assert(!document.getElementById('penalty-booking-toasts'));
 const next=copy(r);next.syncRevision=2;next.syncOperation='booking1';next.persons[0].strafen.custom_2=1;next.persons[0].strafTotal=2;M.observe(copy(next),'club');let host=document.getElementById('penalty-booking-toasts');assert(host.classList.contains('penalty-booking-tv'));assert(host.querySelector('.seat-avatar'));assert.match(host.innerHTML,/#fde100/);assert.equal(host.querySelectorAll('thead th').length,labels.length+5);assert.equal([...timers.values()][0].ms,13000);
 const html=host.innerHTML;M.observe(copy(next),'club');M.observe(copy(r),'club');assert.equal(host.innerHTML,html);assert.equal(timers.size,1);
 const refund=copy(next);refund.syncRevision=3;refund.syncOperation='refund';refund.persons[0].strafen.custom_2=0;refund.persons[0].strafTotal=0;timers.values().next().value.fn();M.observe(refund,'club');host=document.getElementById('penalty-booking-toasts');assert.match(host.textContent,/-2,00/);assert(host.querySelector('[data-booking-from="1"][data-booking-to="0"]'));
 M.observe(copy(refund),'other-club');assert(!document.getElementById('penalty-booking-toasts'));
 const disabled=copy(refund);disabled.syncRevision++;disabled.syncOperation='off';disabled.dashboardSettings.penaltyBookings.tvSeconds=0;disabled.persons[0].strafen.custom_2=1;disabled.persons[0].strafTotal=2;M.observe(disabled,'other-club');assert(!document.getElementById('penalty-booking-toasts'));
});
test('duration bounds, stable categories and the authorized direct dashboard keep separate cloud and preview paths',()=>{
 const {c}=toasts();assert.deepEqual(copy(c.KCDashboardLayout.penaltyBookings()),{appSeconds:5,tvSeconds:5});assert.deepEqual(copy(c.KCDashboardLayout.penaltyBookings({appSeconds:-1,tvSeconds:999})),{appSeconds:0,tvSeconds:60});assert.deepEqual(copy(c.KCDashboardLayout.normalize({penaltyBookings:{appSeconds:'12',tvSeconds:'bad'}}).penaltyBookings),{appSeconds:12,tvSeconds:5});
 const catalog=root().STRAFEN,before=copy(catalog);c.KCPenaltyCategories.ordered(catalog);assert.deepEqual(catalog,before);assert.equal(c.KCPenaltyCategories.key(catalog,'kugelbringen'),'custom_7');assert.equal(c.KCPenaltyCategories.type({label:'Kugel fällt'}),'');
 const html=read('dashboard.html');assert(html.includes("KCPenaltyBookingToasts?.observe(data,clubId)"));const direct=html.slice(html.indexOf('function acceptDirect('),html.indexOf('let state=null'));assert(direct.includes('KCPenaltyBookingToasts?.observeDirect?.(state,clubId)'));assert(!direct.includes('observe(state,clubId)'));assert(html.includes('penalty-booking-toasts.css'));assert(read('css/cash-overview.css').includes('repeat(6,minmax(0,1fr))'));
});

test('approved direct preview animates before the cloud receipt, never again on confirmation',()=>{
 const {c,document,timers}=toasts(),M=c.KCPenaltyBookingToasts;M.configure({surface:'dashboard'});
 const before={...root(),syncProtocol:1,syncRevision:6,tabletSequence:7};
 M.observe(copy(before),'club');
 const shot=copy(before);shot.tabletSequence++;shot.persons[0].strafen.custom_2=1;shot.persons[0].strafTotal=2;
 M.observeDirect(copy(shot),'club');
 assert(document.getElementById('penalty-booking-toasts'));
 M.observeDirect(copy(shot),'club');M.observe({...shot,syncRevision:7},'club');
 assert.equal(timers.size,1);
 timers.values().next().value.fn();
 assert(!document.getElementById('penalty-booking-toasts'));
});

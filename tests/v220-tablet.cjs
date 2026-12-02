const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{parseHTML}=require('linkedom');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),copy=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x)),evening='2026-11-12T19:00:00Z',rootPath='clubs/club/state/current',personPath=name=>'clubs/club/livePersons/'+encodeURIComponent(name.toLocaleLowerCase('de'));
const src=read('tests/v215-shared-sync.cjs'),factory=src.slice(src.indexOf('function database('),src.indexOf("test('two devices increment"))+src.slice(src.indexOf('function fullApp('),src.indexOf("test('the complete app boots")).replace('KC_TABLET_MODE:false','KC_TABLET_MODE:true');
const {database,initial,apiClient,context,fullApp}=new Function('read','copy','assert','vm','parseHTML','require','evening','rootPath','personPath',factory+';return {database,initial,apiClient,context,fullApp};')(read,copy,assert,vm,parseHTML,require,evening,rootPath,personPath);
const tick=()=>new Promise(r=>setImmediate(r));
async function fixture(){const db=database({[rootPath]:initial()}),native=db.sdk.runTransaction;let hold=false,release,entered;db.sdk.runTransaction=async(...args)=>{if(hold){entered=true;await new Promise(r=>release=r);hold=false;}return native(...args);};const a=fullApp(db);await a.select();return {a,db,hold(){hold=true;},release(){release();},entered:()=>entered};}
test('tablet accepts repeated drinks immediately while an upload is held, then coalesces them for the TV',async()=>{
 const f=await fixture(),{a,db}=f;await a.c.changeDrink('A','beer',1);assert.equal(a.run('persons[0].drinks.beer'),1);assert.equal(db.root().persons[0].drinks.beer,0);f.hold();const upload=a.c.KCSharedSync.waitForUpload();for(let i=0;i<10&&!f.entered();i++)await tick();assert(f.entered());for(let i=0;i<4;i++)assert(await a.c.changeDrink('A','beer',1));assert.equal(a.run('persons[0].drinks.beer'),5);assert(a.c.KCSharedSync.ready);assert.equal(a.c.KCSharedSync.working,false);f.release();assert(await upload);assert(await a.c.KCSharedSync.waitForUpload());assert.equal(db.root().persons[0].drinks.beer,5);assert.equal(db.data.get(personPath('A')).drinks.beer,5);
});
test('unconfirmed tablet entries survive a reload and incoming server snapshots cannot erase them',async()=>{
 const {a,db}=await fixture();await a.c.changeDrink('A','beer',1);a.c.KCSharedSync.receive(db.root(),{});assert.equal(a.run('persons[0].drinks.beer'),1);const b=fullApp(db);for(const [k,v] of a.storage)b.storage.set(k,v);await b.select();assert.equal(b.run('persons[0].drinks.beer'),1);assert(await b.c.KCSharedSync.waitForUpload());assert.equal(db.root().persons[0].drinks.beer,1);
});
test('two open apps follow confirmed Firebase updates in both directions without echo writes',async()=>{
 const {a,db}=await fixture();assert(await a.c.KCSharedSync.waitForUpload());
 const b=fullApp(db);await b.select();assert(await b.c.KCSharedSync.waitForUpload());
 db.deliver();
 const original=db.root();
 assert(await a.c.changeDrink('A','beer',1));assert(await a.c.KCSharedSync.waitForUpload());
 assert.equal(b.run('persons[0].drinks.beer'),0);
 const confirmed=db.root(),commits=db.commits();
 b.c.KCSharedSync.receive(confirmed,{fromCache:true});b.c.KCSharedSync.receive(confirmed,{pending:true});
 assert.equal(b.run('persons[0].drinks.beer'),0);
 db.deliver();
 assert.equal(b.run('persons[0].drinks.beer'),1);
 assert.equal(b.c.KCSharedSync.diagnostics().cloudSequence,confirmed.tabletSequence);
 b.c.KCSharedSync.receive(original);
 assert.equal(b.run('persons[0].drinks.beer'),1);
 assert.equal(db.commits(),commits);
 assert.equal(JSON.parse(b.storage.get('kcis_tablet_outbox_club')).pending,null);
 assert(await b.c.changeDrink('B','beer',1));assert(await b.c.KCSharedSync.waitForUpload());
 db.deliver();
 assert.equal(a.run('persons[0].drinks.beer'),1);
 assert.equal(a.run('persons[1].drinks.beer'),1);
 assert(await a.c.startNewKegelabend());assert(await a.c.KCSharedSync.waitForUpload());
 db.deliver();
 assert.equal(b.run('currentEveningStartedAt'),db.root().currentEveningStartedAt);
 assert.equal(b.run('persons[0].drinks.beer'),0);
});
test('a lost acknowledgement retries the same tablet batch without adding a drink twice',async()=>{
 const {a,db}=await fixture();await a.c.changeDrink('A','beer',1);db.lose();assert.equal(await a.c.KCSharedSync.waitForUpload(),false);assert.equal(db.root().persons[0].drinks.beer,1);assert(await a.c.KCSharedSync.reconnect());assert.equal(db.root().persons[0].drinks.beer,1);
});
test('the cloud status stays next to the version while the indicator and status details update',async()=>{
 const {a,db}=await fixture(),status=a.document.getElementById('shared-sync-status');
 const dot=status.querySelector('summary'),label=status.querySelector('.shared-sync-label');
 assert.equal(status.nextElementSibling.id,'versionInfo');
 assert.equal(status.closest('header'),a.document.querySelector('#app > header'));
 assert.equal(status.hasAttribute('open'),false);
 assert.equal(await a.c.KCSharedSync.waitForUpload(),true);
 assert.equal(status.dataset.mode,'ready');
 await a.c.changeDrink('A','beer',1);
 assert.equal(status.dataset.mode,'saving');
 assert.match(dot.getAttribute('aria-label'),/Cloudspeicherung läuft/);
 status.setAttribute('open','');
 assert.match(status.querySelector('.shared-sync-error-details').textContent,/lokal gespeichert/);
 db.fail(true);assert.equal(await a.c.KCSharedSync.waitForUpload(),false);
 assert.equal(status.dataset.mode,'error');assert.match(label.textContent,/Cloudspeicherung ausstehend/);
 assert.equal(status.querySelector('.shared-sync-retry').hidden,false);
 db.fail(false);assert(await a.c.KCSharedSync.reconnect());
 assert.equal(status.dataset.mode,'ready');assert.equal(status.hasAttribute('open'),true);
 a.c.navigator.onLine=false;a.c.KCSharedSync.status();
 assert.equal(status.dataset.mode,'offline');assert.match(dot.getAttribute('aria-label'),/offline/i);
 assert.equal(a.document.querySelectorAll('#shared-sync-status').length,1);
});
test('after a browser disconnect Tiberius keeps accepting local throws and prevents an evening reset until Firebase confirms',async()=>{
 const {a,db}=await fixture();a.run('tiberiusState.targets=[9];tiberiusState.columnCount=1;tiberiusState.targetsGenerated=true');await a.c.startTiberiusGameFinal('A');
 assert(await a.c.KCSharedSync.waitForUpload());const before=copy(db.root());
 const undo=a.document.querySelector('#tab-tiberius .game-dashboard-toolbar [data-game-undo]');
 assert(undo?.disabled);
 a.c.navigator.onLine=false;
 for(const pins of [0,9,0,9,0,9])await a.c.handleTiberiusThrow(pins);
 assert.equal(a.run('tiberiusState.throws.length'),6);assert.equal(a.run('tiberiusState.currentPlayerIndex'),0);
 assert.equal(a.run("penaltyStatsLog.filter(entry=>entry.type==='gosse').length"),3);
 assert.equal(a.run('persons[0].strafen.gosse'),3);assert.equal(a.run('persons[0].strafen.nine'),3);
 assert.equal(await a.c.startNewKegelabend(),false);assert.equal(a.run('currentEveningStartedAt'),before.currentEveningStartedAt);
 assert.deepEqual(db.root(),before);
 a.c.navigator.onLine=true;db.fail(true);
 assert.equal(await a.c.startNewKegelabend(),false);
 assert.equal(a.c.KCSharedSync.diagnostics().cloudSequence,before.tabletSequence);
 assert(!undo.disabled);
 await Promise.all([undo.onclick(),undo.onclick()]);
 assert.equal(a.run('persons[0].strafen.nine'),2);
 db.fail(false);assert(await a.c.KCSharedSync.reconnect());
 assert.equal(db.root().tiberiusState.throws.length,5);assert.equal(db.root().persons[0].strafen.gosse,3);
 assert.equal(db.root().persons[0].strafen.nine,2);assert.equal(db.root().penaltyStatsLog.length,5);
 await undo.onclick();assert(await a.c.KCSharedSync.waitForUpload());
 assert.equal(db.root().persons[0].strafen.gosse,2);
 assert.equal(db.root().penaltyStatsLog.filter(entry=>entry.type==='gosse').length,2);
 assert(await a.c.startNewKegelabend());assert(await a.c.KCSharedSync.waitForUpload());
 assert.notEqual(db.root().currentEveningStartedAt,before.currentEveningStartedAt);
 assert.equal(db.root().persons[0].strafen.gosse,0);
});
test('a competing tablet sequence retains both tablets’ bookings instead of reporting a false acknowledgement',async()=>{
 const {a,db}=await fixture(),b=fullApp(db);await b.select();
 assert(await a.c.changeDrink('A','beer',1));assert(await b.c.changeDrink('B','beer',1));
 assert(await a.c.KCSharedSync.waitForUpload());db.deliver();
 assert.equal(b.run('persons[1].drinks.beer'),1);
 assert.equal(await b.c.KCSharedSync.waitForUpload(),false);
 assert.equal(db.root().persons[0].drinks.beer,1);assert.equal(db.root().persons[1].drinks.beer,0);
 const failed=JSON.parse(b.storage.get('kcis_tablet_outbox_club')).inflight;
 assert(failed);assert.match(b.c.KCSharedSync.diagnostics().error,/sync-conflict/);
 const backup=b.document.querySelector('.shared-sync-backup');
 assert.equal(backup.hidden,false);
 assert.match(b.document.querySelector('.shared-sync-error-details').textContent,/bis zum Abgleich nicht erneut eingeben/);
 const beforeBackup=copy(db.root()),outbox=b.storage.get('kcis_tablet_outbox_club');
 let backupFile,downloadName;
 b.c.Blob=Blob;
 b.c.URL={createObjectURL(file){backupFile=file;return 'blob:tablet-backup';},revokeObjectURL(){}};
 const createElement=b.document.createElement.bind(b.document);
 b.document.createElement=(tag,...args)=>{
  const element=createElement(tag,...args);
  if(tag==='a')element.click=()=>{downloadName=element.download;};
  return element;
 };
 await backup.onclick();
 assert.match(downloadName,/^kegelclub-tablet-abgleich-\d{4}-\d{2}-\d{2}\.json$/);
 const report=JSON.parse(await backupFile.text());
 assert.deepEqual(report.tabletOutbox,JSON.parse(outbox));
 assert.deepEqual(report.firebaseState.value,beforeBackup);
 assert.deepEqual(report.receipts,[{opId:failed.opId,status:'ok',value:null}]);
 assert.deepEqual(db.root(),beforeBackup);
 assert.equal(b.storage.get('kcis_tablet_outbox_club'),outbox);
 const c=fullApp(db);for(const [k,v] of b.storage)c.storage.set(k,v);await c.select();
 assert.equal(await c.c.KCSharedSync.waitForUpload(),false);
 assert.equal(JSON.parse(c.storage.get('kcis_tablet_outbox_club')).inflight.opId,failed.opId);
 assert.equal(c.run('persons[1].drinks.beer'),1);
});
test('an older evening can be archived locally before opening the confirmed Firebase evening',async()=>{
 const {a,db}=await fixture(),b=fullApp(db);await b.select();
 await b.c.changeDrink('A','beer',1);
 assert(await a.c.startNewKegelabend());assert(await a.c.KCSharedSync.waitForUpload());
 assert.equal(await b.c.KCSharedSync.waitForUpload(),false);
 const outboxKey='kcis_tablet_outbox_club',archiveKey='kcis_tablet_recovery_club';
 const savedOutbox=b.storage.get(outboxKey),confirmed=copy(db.root()),commits=db.commits();
 const button=b.document.querySelector('.shared-sync-adopt-cloud');
 assert.equal(button.hidden,false);
 assert.match(b.c.KCSharedSync.diagnostics().error,/anderen Kegelabend/);
 const setItem=b.c.localStorage.setItem;
 b.c.localStorage.setItem=(key,value)=>{if(key===archiveKey)throw Error('Speicher voll');setItem(key,value);};
 assert.equal(await button.onclick(),false);
 assert.equal(b.storage.get(outboxKey),savedOutbox);
 assert.equal(b.run('persons[0].drinks.beer'),1);
 b.c.localStorage.setItem=setItem;
 assert(await button.onclick());
 assert.deepEqual(JSON.parse(b.storage.get(archiveKey))[0].tabletOutbox,JSON.parse(savedOutbox));
 assert.equal(JSON.parse(b.storage.get(outboxKey)).inflight,null);
 assert.equal(JSON.parse(b.storage.get(outboxKey)).pending,null);
 assert.equal(b.run('currentEveningStartedAt'),confirmed.currentEveningStartedAt);
 assert.deepEqual(db.root(),confirmed);
 assert.equal(db.commits(),commits);
 assert.equal(button.hidden,true);
 assert.equal(b.document.querySelector('.shared-sync-local-archive').hidden,false);
 const c=fullApp(db);for(const [key,value] of b.storage)c.storage.set(key,value);await c.select();
 assert.equal(c.document.querySelector('.shared-sync-local-archive').hidden,false);
 assert(await c.c.startNewKegelabend());assert(await c.c.KCSharedSync.waitForUpload());
 assert.notEqual(db.root().currentEveningStartedAt,confirmed.currentEveningStartedAt);
});
test('a stalled SDK request releases the upload, preserves its receipt ID and can be retried',async()=>{
 const {a,db,hold,release,entered}=await fixture();await a.c.changeDrink('A','beer',1);hold();
 const waiting=a.c.KCSharedSync.waitForUpload();for(let i=0;i<10&&!entered();i++)await tick();assert(entered());
 const deadline=[...a.timers.values()].find(timer=>timer.ms===30000);assert(deadline);deadline.fn();
 assert.equal(await waiting,false);assert.match(a.c.KCSharedSync.diagnostics().error,/deadline-exceeded/);
 assert.equal(a.c.KCSharedSync.diagnostics().uploading,false);
 const first=JSON.parse(a.storage.get('kcis_tablet_outbox_club')).inflight;assert(first);
 release();await tick();
 assert(await a.c.KCSharedSync.reconnect());assert.equal(db.root().persons[0].drinks.beer,1);
 assert(db.data.has('clubs/club/syncCommands/'+first.opId));
});
test('legacy throws remain locally available without waiting for the previous upload',async()=>{
 const {a,db}=await fixture();await a.c.startMenschGameFinal('A');await a.c.applyMenschThrow(4);await a.c.applyMenschThrow(5);assert.equal(a.run('menschState.scores.A'),4);assert.equal(a.run('menschState.scores.B'),5);assert.equal(db.root().menschState,undefined);assert(await a.c.KCSharedSync.waitForUpload());assert.equal(db.root().menschState.scores.A,4);assert.equal(db.root().menschState.scores.B,5);
});
test('starting Hindernislauf closes the overview and aborting it books no result',async()=>{
 const {a,db}=await fixture();await a.c.indStart('hindernis',a.c.gameSetupNames('hindernis')[0]);assert.equal(a.run('dashboardActiveGame'),'hindernis');assert.equal(a.run('KCSharedSync.server.dashboardGameOverview.open'),false);assert(a.document.querySelector('#tab-hindernis [data-abort-game]'));const before=copy(a.run('persons'));await a.c.cancelCurrentGame('hindernis');assert.equal(a.run('hindernisState.active'),false);assert.deepEqual(copy(a.run('persons.map(p=>p.strafen)')),before.map(p=>p.strafen));assert(await a.c.KCSharedSync.waitForUpload());assert.equal(db.root().hindernisState.active,false);assert(db.root().dashboardGameOverview.open);assert.equal(db.root().strafenHistory.length,0);
});
test('Bahn starten asks for a timestamp, runs from that timestamp and uploads the stopped elapsed time',async()=>{
 const {a,db}=await fixture();a.run('bahnPreisProStunde=20');a.c.toggleBahnTimer();assert.equal(a.run('bahnTimerRunning'),false);assert(a.document.getElementById('bahn-start-time'));const time=new Date(Date.now()-65*60000);a.document.getElementById('bahn-start-time').value=new Date(time.getTime()-time.getTimezoneOffset()*60000).toISOString().slice(0,16);await a.c.confirmBahnStart();assert(a.run('bahnTimerRunning'));assert(a.run('getBahnElapsedSeconds()')>=3900);assert.equal(a.c.calcBahnPreis(),40);a.c.toggleBahnTimer();const seconds=a.run('bahnElapsedSeconds');assert(seconds>=3900);assert(await a.c.KCSharedSync.waitForUpload());assert.equal(db.root().bahnElapsedSeconds,seconds);assert.equal(db.root().bahnTimerRunning,false);
});
test('all games can be aborted without an end result, keeping already recorded counter entries',async()=>{
 const value=initial(),db=database({[rootPath]:value}),c=apiClient(db);const makers=['createTannenbaumState','createDartsState','createLotterieState','createTiberiusState','createMenschState','createPlusminusState','createHausState','createSichernState','createFuchsjagdState','createTorState'];for(const name of makers)c[name]=()=>({active:false,finished:false,id:'',history:[]});
 const root=db.data.get(rootPath);for(const k of c.KCSharedCore.games)root[k+'State']={active:true,finished:false,id:k,revision:2,startedAt:evening};await c.firestoreApi.initializeSharedState('club',{},'sync_abort_initialize');
 for(const gameKey of c.KCSharedCore.games){const before=copy(db.root().persons.map(p=>p.strafen));await c.firestoreApi.cancelGame('club',{gameKey},context(db,'cancelGame'));assert.equal(db.root()[gameKey+'State'].active,false,gameKey);assert.deepEqual(db.root().persons.map(p=>p.strafen),before,gameKey);assert.equal(db.root().strafenHistory.length,0);}
});
test('successive document edits also use the tablet revision while the previous edit is still unconfirmed',async()=>{
 const {a,db}=await fixture();const one=await a.c.firestoreApi.updateClubContent('club',{kind:'statutes',action:'save',text:'Erste Fassung',expectedRevision:0,opId:'content_tablet_first'});assert.equal(one.revision,1);const two=await a.c.firestoreApi.updateClubContent('club',{kind:'statutes',action:'save',text:'Zweite Fassung',expectedRevision:1,opId:'content_tablet_second'});assert.equal(two.revision,2);assert(await a.c.KCSharedSync.waitForUpload());assert.equal(db.data.get('clubs/club/documents/statutes').text,'Zweite Fassung');assert.equal(db.data.get('clubs/club/documents/statutes').revision,2);
});

test('tablet shows configured pin milestones and repeated digits immediately, above fines, without replay on reload',async()=>{
 const root={...initial(),eveningCounters:{gutters:0,nines:0,wreaths:0,throws:0,pins:102},dashboardSettings:{
  milestoneToasts:{items:[{id:'110',pins:110,enabled:true,text:'110 geschafft!',color:'#f4c66a',seconds:6}],
   repeated:{enabled:true,text:'Schnapszahl erreicht!',color:'#80d99c',seconds:9}}
 }};
 const db=database({[rootPath]:root}),app=fullApp(db);await app.select();
 app.run('tiberiusState.targets=[12];tiberiusState.columnCount=1;tiberiusState.targetsGenerated=true');
 await app.c.startTiberiusGameFinal('A');
 assert.equal(app.document.getElementById('app-milestone-toast'),null);
 app.c.navigator.onLine=false;
 await app.c.handleTiberiusThrow(9);
 const toast=app.document.getElementById('app-milestone-toast');
 const fines=app.document.getElementById('penalty-booking-toasts');
 assert.match(toast?.textContent||'',/110 geschafft!.*111 Pins/);
 assert.equal(toast.style.background,'#f4c66a');
 assert.equal(toast.style.getPropertyValue('--toast-phase-duration'),'720ms');
 assert(parseInt(toast.style.getPropertyValue('--toast-stack-bottom'))>parseInt(fines.style.getPropertyValue('--toast-stack-bottom')));
 assert.equal(db.root().eveningMilestones?.events?.length||0,0);
 const consumeTimer=ms=>{const entry=[...app.timers].find(([,timer])=>timer.ms===ms);assert(entry,'missing timer '+ms);app.timers.delete(entry[0]);entry[1].fn();};
 consumeTimer(6000*.88);consumeTimer(720);
 assert.match(toast.textContent,/Schnapszahl erreicht!/);
 assert.equal(toast.style.background,'#80d99c');
 app.c.navigator.onLine=true;
 assert(await app.c.KCSharedSync.waitForUpload());db.deliver();
 consumeTimer(9000*.88);consumeTimer(1080);
 assert(toast.hidden);
 assert.equal(db.root().eveningMilestones.events.length,2);
 const reloaded=fullApp(db);await reloaded.select();
 assert.equal(reloaded.document.getElementById('app-milestone-toast'),null);
});

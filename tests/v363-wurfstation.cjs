const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {randomUUID}=require('node:crypto');
const {parseHTML}=require('linkedom');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const copy=value=>value===undefined?undefined:JSON.parse(JSON.stringify(value));
const evening='2026-12-08T19:00:00Z',rootPath='clubs/club/state/current';
const personPath=name=>'clubs/club/livePersons/'+encodeURIComponent(name.toLocaleLowerCase('de'));
const source=read('tests/v215-shared-sync.cjs');
const factory=source.slice(source.indexOf('function database('),source.indexOf("test('two devices increment"))+
 source.slice(source.indexOf('function fullApp('),source.indexOf("test('the complete app boots")).replace('KC_TABLET_MODE:false','KC_TABLET_MODE:true');
const {database,initial,fullApp}=new Function('read','copy','assert','vm','parseHTML','require','evening','rootPath','personPath',
 factory+';return {database,initial,fullApp};')(read,copy,assert,vm,parseHTML,require,evening,rootPath,personPath);
const control={uid:'wurf-geraet',generation:'wurf-freigabe'};
const flush=()=>new Promise(resolve=>setImmediate(resolve));

async function setup(){
 const seed=initial();
 seed.currentEveningStartedAt=evening;
 seed.persons.forEach((p,i)=>{p.tisch=i?'T2':'T1';p.present=true;});
 seed.extraGameSettings={kranzRules:{darts:{mode:'choose'}}};
 const db=database({[rootPath]:seed,'clubs/club/wurfControl/current':control});
 const app=fullApp(db);app.c.renderAll=()=>{};await app.select();app.c.KCWurfAdmin={coupled:true};
 return {db,app};
}
async function selectName(app,name){
 for(let tries=0;tries<20&&!app.document.querySelector('.kc-wurf-names');tries++)await flush();
 const button=[...app.document.querySelectorAll('.kc-wurf-names button')].find(el=>el.dataset.thrower===name);
 assert(button,'Name zur Direktbuchung: '+name);
 button.onclick();
}
function shot(db,app,fields){
 const turn=app.c.KCWurf.context(db.root()),id='wurf_'+randomUUID();
 const entry={id,...control,evening,payload:app.c.KCWurf.envelope(turn,fields),status:'queued',createdAt:'server-time'};
 const doc='clubs/club/wurfCommands/'+id;
 db.data.set(doc,copy(entry));
 return {entry,receipt:()=>db.data.get(doc)};
}
async function startTor(app){
 await app.c.startTorGame();
 app.run("torState.coinPending=false;torState.current='T1';persistState()");
 assert(await app.c.KCTabletSync.waitForUpload());
}
test('Tor records six and nine actual pins by name, retains rack positions and undoes penalties together',async()=>{
 const {db,app}=await setup();
 await startTor(app);
 app.run('torState.selected=[1,2,3,4,5,6]');
 const first=app.c.torThrow('pins');
 assert.equal(db.root().torState.history.length,0);
 await selectName(app,'A');assert.equal(await first,true);assert(await app.c.KCTabletSync.waitForUpload());
 assert.deepEqual(db.root().torState.standing,[7,8,9]);
 const spare=shot(db,app,{kind:'pins',pins:[7,8,9],thrower:'A'});
 assert.equal(await app.c.KCWurfApp.process('club',spare.entry),true);
 assert.equal(spare.receipt().status,'applied');
 const nine=shot(db,app,{kind:'pins',pins:[1,2,3,4,5,6,7,8,9],thrower:'B'});
 assert.equal(await app.c.KCWurfApp.process('club',nine.entry),true);
 assert.equal(db.root().torState.history[0].pins,6);
 assert.equal(db.root().torState.history[0].thrower,'A');
 assert.equal(db.root().torState.history[2].thrower,'B');
 assert.deepEqual(db.root().personalThrows.rows.map(row=>[row.name,row.throws,row.pins,row.nines]),[['A',2,9,0],['B',1,9,1]]);
 assert.equal(db.root().persons.find(p=>p.name==='A').strafen.nine,1);
 await app.c.undoTorThrow();assert(await app.c.KCTabletSync.waitForUpload());
 assert.deepEqual(db.root().personalThrows.rows.map(row=>[row.name,row.pins]),[['A',9]]);
 assert.equal(db.root().persons.find(p=>p.name==='A').strafen.nine,0);
});
function wlanShot(app,fields){
 const turn=app.c.KCWurf.context(app.c.KCTabletSync.server);
 return {id:'wurf_'+randomUUID(),evening:turn.evening,payload:copy(app.c.KCWurf.envelope(turn,fields))};
}
test('tablet publishes the local throw immediately; a direct phone retry books exactly once even while Firebase is down',async()=>{
 const {db,app}=await setup();
 await startTor(app);
 const published=[];
 app.c.KCWurfAdmin={coupled:true,publish:(_,root)=>published.push(copy(root))};
 db.fail(true);
 app.run('torState.selected=[1,2,3,4,5,6]');
 const local=app.c.torThrow('pins');
 await selectName(app,'A');
 assert.equal(await local,true);
 assert.equal(published.at(-1).torState.history[0].pins,6);
 assert.equal(db.root().torState.history.length,0);
 const station=wlanShot(app,{kind:'pins',pins:[7,8,9],thrower:'A'});
 assert.equal(await app.c.KCWurfApp.processLocal('club',station,()=>true),true);
 assert.equal(app.c.KCWurf.context(published.at(-1)).team,'T2');
 assert.equal(await app.c.KCWurfApp.processLocal('club',station,()=>true),true);
 assert.equal(published.at(-1).torState.history.length,2);
 db.fail(false);assert(await app.c.KCTabletSync.waitForUpload());
 assert.deepEqual(db.root().torState.history.map(row=>row.pins),[6,3]);
});
test('simultaneous tablet and paired WLAN station accept only one input; the tablet keeps working after a drop',async()=>{
 const {db,app}=await setup();
 await startTor(app);
 const station=wlanShot(app,{kind:'pins',pins:[1,2,3,4,5,6],thrower:'A'});
 app.run('torState.selected=[1,2,3,4,5,6]');
 const tablet=app.c.torThrow('pins');
 await selectName(app,'A');
 const results=await Promise.allSettled([tablet,app.c.KCWurfApp.processLocal('club',station,()=>true)]);
 assert.equal(results.filter(result=>result.status==='fulfilled'&&result.value===true).length,1);
 assert.match(results.find(result=>result.status==='rejected').reason.message,/Spielzug hat sich geändert/);
 assert.equal(app.c.KCTabletSync.server.torState.history.length,1);
 const spare=wlanShot(app,{kind:'pins',pins:[7,8,9],thrower:'A'});
 await assert.rejects(app.c.KCWurfApp.processLocal('club',spare,()=>false),/Direktverbindung wurde beendet/);
 app.c.KCWurfAdmin={coupled:false};
 app.run('torState.selected=[7,8,9]');
 const next=app.c.torThrow('pins');
 await selectName(app,'A');
 assert.equal(await next,true);
 assert(await app.c.KCTabletSync.waitForUpload());
 assert.equal(db.root().torState.history.length,2);
});
test('Darts asks for Kranz value before the name, and cancelling a normal Tannenbaum throw writes nothing',async()=>{
 const {db,app}=await setup();
 await app.c.startDartsGame();assert(await app.c.KCTabletSync.waitForUpload());
 const darts=app.c.gameInputThrow('darts',12);
 assert(!app.document.querySelector('.kc-wurf-names'));
 app.document.querySelector('.kc-kranz-choices button[aria-label="7 zählen"]').onclick();
 await selectName(app,'A');assert.equal(await darts,true);assert(await app.c.KCTabletSync.waitForUpload());
 const hit=db.root().dartsState.roundThrows.T1[0];
 assert.equal(hit.value,7);assert.equal(hit.physicalThrow.pins,8);assert.equal(hit.thrower,'A');
 await app.c.startTannenbaumSetup();assert(await app.c.KCTabletSync.waitForUpload());
 const before=copy(db.root()),tannenbaum=app.c.gameInputThrow('tannenbaum',6);
 const cancel=app.document.querySelector('.kc-wurf-names').nextElementSibling;cancel.onclick();
 await tannenbaum;assert.deepEqual(db.root(),before);
 const next=app.c.gameInputThrow('tannenbaum',6);
 await selectName(app,'A');assert.equal(await next,true);assert(await app.c.KCTabletSync.waitForUpload());
 const treeHit=db.root().tannenbaumState.history[0];
 assert.equal(treeHit.number,6);assert.equal(treeHit.physicalThrow.pins,6);assert.equal(treeHit.thrower,'A');
 assert.equal(db.root().personalThrows.rows.find(row=>row.name==='A').throws,2);
});
test('Hausnummer keeps the selected place, stale game changes and revoked station commands reject',async()=>{
 const {db,app}=await setup();
 await app.c.startHausGame('tief');assert(await app.c.KCTabletSync.waitForUpload());
 const first=shot(db,app,{kind:'gosse',place:2});
 assert.equal(await app.c.KCWurfApp.process('club',first.entry),true);
 const row=db.root().haustiefState.rows[first.entry.payload.player];
 assert.equal(row[2].gameValue,9);assert.equal(row[2].physicalThrow.pins,0);assert.equal(row[0],null);
 const old=shot(db,app,{kind:'pins',pins:6,place:1});
 await app.c.startDartsGame();assert(await app.c.KCTabletSync.waitForUpload());
 assert.equal(await app.c.KCWurfApp.process('club',old.entry),false);
 assert.equal(old.receipt().status,'rejected');
 const revoked=shot(db,app,{kind:'pins',pins:6,thrower:'A'});
 db.data.set('clubs/club/wurfControl/current',{...control,generation:'widerrufen'});
 assert.equal(await app.c.KCWurfApp.process('club',revoked.entry),false);
 assert.match(revoked.receipt().result.description,/Wurffreigabe/);
});
test('older team throws stay unassigned while the first fully named throws remain visible',()=>{
 const c={};c.window=c;vm.createContext(c);vm.runInContext(read('js/evening-counters.js'),c);
 const before={currentEveningStartedAt:evening,persons:[{name:'A'},{name:'B'}],
  personalThrows:{schema:1,partial:false,rows:[]},torState:{active:true,startedAt:evening,history:[{team:'T1',kind:'pins',pins:3}]}};
 const after=copy(before);
 after.torState.history.push({team:'T1',kind:'pins',pins:6,thrower:'A'},{team:'T2',kind:'pins',pins:9,thrower:'B'});
 c.KCEveningCounters.transition(before,after,['tor']);
 assert.deepEqual(copy(after.personalThrows.rows.map(row=>[row.name,row.pins])),[['A',6],['B',9]]);
 assert.equal(after.personalThrows.unassigned.length,1);
 assert.equal(after.torState.history[0].thrower,undefined);
 assert.equal(c.KCEveningCounters.personalArchive(after.personalThrows).unassignedCount,1);
});

test('each installable app keeps its identity and has an exclusive navigation scope',()=>{
 const base=new URL('https://example.test/kcis-getraenke/');
 const apps=[
  ['manifest.json','getraenke-abrechnung.html','/kcis-getraenke/getraenke-abrechnung.html'],
  ['station.webmanifest','getraenkestation.html','/getraenkestation.html'],
  ['wurfstation.webmanifest','wurfstation.html','/wurfstation.html']
 ].map(([file,page,id])=>{
  const manifest=JSON.parse(read(file));
  const start=new URL(manifest.start_url,base);
  const scope=new URL(manifest.scope,base);
  const identity=manifest.id?new URL(manifest.id,start.origin+'/'):start;
  assert.equal(start.href,new URL(page,base).href);
  assert.equal(identity.pathname,id);
  assert.equal(scope.pathname,start.pathname);
  return {start,scope};
 });
 for(const app of apps)for(const other of apps){
  assert.equal(other.start.pathname.startsWith(app.scope.pathname),app===other);
 }
});

test('throw station uses its own install and home screen icons',()=>{
 const station=JSON.parse(read('wurfstation.webmanifest'));
 const otherIcons=['manifest.json','station.webmanifest'].flatMap(file=>JSON.parse(read(file)).icons.map(icon=>icon.src));
 const {document}=parseHTML(read('wurfstation.html'));
 for(const icon of station.icons){
  assert(!otherIcons.includes(icon.src));
  const png=fs.readFileSync(path.join(__dirname,'..',icon.src));
  assert.equal(png.toString('ascii',12,16),'IHDR');
  assert.equal(png.readUInt32BE(16)+'x'+png.readUInt32BE(20),icon.sizes);
 }
 assert.equal(document.querySelector('link[rel="apple-touch-icon"]').getAttribute('href'),station.icons[0].src);
 assert.equal(document.querySelector('.station-header img').getAttribute('src'),station.icons[0].src);
});

test('station pauses without a direct channel and advances on the tablet receipt',async()=>{
 const {document}=parseHTML(read('wurfstation.html'));
 const eveningRoot={
  currentEveningStartedAt:evening,dashboardActiveGame:'tannenbaum',tabletSequence:1,
  persons:[{name:'Simon',present:true,tisch:'T1',isGuest:true},{name:'Daniel',present:true,tisch:'T2',isGuest:true}],
  groupSettings:{T1:{name:'Team Gold'},T2:{name:'Team Blau'}},
  tannenbaumState:{active:true,id:'live',currentTeam:'T1'}
 };
 let callbacks,submitted;
 const client={
  user:async()=>({uid:'station'}),heartbeat:async()=>{},
  watchControl:(_,callback)=>callback({uid:'station',generation:'gen'}),
  submit:()=>assert.fail('an isolated phone must never send a Firebase throw')
 };
 const storage=new Map([['kc-wurf-club','club']]);
 const c=vm.createContext({
  document,URLSearchParams,location:{hash:''},navigator:{onLine:true},crypto:{randomUUID},
  localStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)},
  stationClient:()=>client,validClub:club=>club==='club',validCode:()=>false,addEventListener(){},setInterval(){},
  KCWurfLink:{create:options=>{
   callbacks=options;return {sendMessage:request=>{submitted=request;return true;}};
  }}
 });
 c.window=c;
 for(const file of ['js/kranz-policy.js','js/wurf-core.js','js/game-throw-keypad.js','js/dashboard-event-toasts.js']){
  vm.runInContext(read(file),c);
 }
 vm.runInContext(read('js/wurf-station.js').replace(/^import .*\n/,'').replace('export async function','async function'),c);
 await c.startWurfStation();
 const button=(selector,label)=>[...document.querySelectorAll(selector)].find(node=>node.textContent.includes(label));
 const key=()=>document.querySelector('[data-throw-kind="kranz"]');
 const value=()=>button('#wurf-board button','12').onclick();
 assert(!key());
 callbacks.onFrame({state:c.KCWurf.stationView(eveningRoot)});
 callbacks.onStatus({direct:true});
 key().onclick();value();button('#wurf-board button','Abbrechen').onclick();
 assert.equal(submitted,undefined);
 key().onclick();value();button('.kc-wurf-names button','Simon').onclick();
 assert.equal(submitted.payload.kind,'kranz');
 assert.equal(submitted.payload.kranzValue,12);
 assert.equal(submitted.payload.thrower,'Simon');
 const feedback=document.getElementById('wurf-feedback');
 assert(feedback.hidden);
 const root={...eveningRoot,tannenbaumState:{...eveningRoot.tannenbaumState,currentTeam:'T2'},tabletSequence:2};
 callbacks.onMessage({type:'receipt',id:submitted.id,status:'applied',view:c.KCWurf.stationView(root)});
 assert.equal(feedback.dataset.kind,'kranz');
 assert.match(feedback.textContent,/Kranz!.*Simon.*Am Tablet gespeichert/);
 assert.equal(document.querySelector('.wurf-turn strong').textContent,'Team Blau');
 callbacks.onStatus({direct:false});
 assert(!key());
 assert.match(document.getElementById('wurf-status').textContent,/Pausiert/);
});

test('Tor: KC Wurf Vorbei stays neutral on a partial rack, Gosse alone is fined and undo restores each turn',async()=>{
 const {db,app}=await setup();
 await startTor(app);
 const send=async fields=>{
  const request=shot(db,app,fields);
  assert.equal(await app.c.KCWurfApp.process('club',request.entry),true);
  assert.equal(request.receipt().status,'applied');
 };
 await send({kind:'pins',pins:[2,5,7],thrower:'A'});
 const before=copy(db.root());
 await send({kind:'miss',thrower:'A'});
 const after=copy(db.root());
 assert.equal(after.torState.current,'T2');
 assert.deepEqual(after.torState.standing,[1,3,4,6,8,9]);
 assert.deepEqual(after.torState.scores,before.torState.scores);
 assert.deepEqual(after.persons.map(p=>p.strafen),before.persons.map(p=>p.strafen));
 assert.deepEqual(after.penaltyStatsLog,before.penaltyStatsLog);
 assert.equal(after.personalThrows.throughs.counts.A||0,0);
 assert.equal(after.personalThrows.rows.find(p=>p.name==='A').throws,2);
 const gutter=wlanShot(app,{kind:'gosse',thrower:'B'});
 assert.equal(await app.c.KCWurfApp.processLocal('club',gutter,()=>true),true);
 assert(await app.c.KCTabletSync.waitForUpload());
 assert.equal(db.root().torState.current,'T1');
 assert.equal(db.root().persons.find(p=>p.name==='B').strafen.gosse,1);
 assert.deepEqual(db.root().torState.standing,before.torState.standing);
 for(const expected of [after,before]){
  await app.c.undoTorThrow();assert(await app.c.KCTabletSync.waitForUpload());
  assert.equal(db.root().torState.current,expected.torState.current);
  assert.deepEqual(db.root().torState.history,expected.torState.history);
  assert.deepEqual(db.root().torState.standing,expected.torState.standing);
  assert.deepEqual(db.root().eveningCounters,expected.eveningCounters);
  assert.deepEqual(db.root().penaltyStatsLog,expected.penaltyStatsLog);
  assert.equal(db.root().persons.find(p=>p.name==='B').strafen.gosse||0,0);
 }
});

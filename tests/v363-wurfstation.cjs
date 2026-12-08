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
 const button=[...app.document.querySelectorAll('.kc-wurf-names button')].find(el=>el.textContent===name);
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
 await selectName(app,'A');assert.equal(await first,true);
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
test('simultaneous tablet and paired station on one turn commit only one throw and reject a stale replay',async()=>{
 const {db,app}=await setup();
 await startTor(app);
 const remote=shot(db,app,{kind:'pins',pins:[1,2,3,4,5,6],thrower:'A'});
 app.run('torState.selected=[1,2,3,4,5,6]');
 const tablet=app.c.torThrow('pins');
 await selectName(app,'A');
 await Promise.all([tablet,app.c.KCWurfApp.process('club',remote.entry)]);
 assert.equal(db.root().torState.history.length,1);
 assert.equal(db.root().personalThrows.rows[0].throws,1);
 assert.equal(remote.receipt().status,'rejected');
 assert.match(remote.receipt().result.description,/Spielzug hat sich geändert/);
 assert.equal(await app.c.KCWurfApp.process('club',remote.entry),false);
 assert.equal(db.root().torState.history.length,1);
});
test('Darts asks for Kranz value before the name, and cancelling a normal Tannenbaum throw writes nothing',async()=>{
 const {db,app}=await setup();
 await app.c.startDartsGame();assert(await app.c.KCTabletSync.waitForUpload());
 const darts=app.c.gameInputThrow('darts',12);
 assert(!app.document.querySelector('.kc-wurf-names'));
 app.document.querySelector('.kc-kranz-choices button[aria-label="7 zählen"]').onclick();
 await selectName(app,'A');assert.equal(await darts,true);
 const hit=db.root().dartsState.roundThrows.T1[0];
 assert.equal(hit.value,7);assert.equal(hit.physicalThrow.pins,8);assert.equal(hit.thrower,'A');
 await app.c.startTannenbaumSetup();assert(await app.c.KCTabletSync.waitForUpload());
 const before=copy(db.root()),tannenbaum=app.c.gameInputThrow('tannenbaum',6);
 const cancel=app.document.querySelector('.kc-wurf-names').nextElementSibling;cancel.onclick();
 await tannenbaum;assert.deepEqual(db.root(),before);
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

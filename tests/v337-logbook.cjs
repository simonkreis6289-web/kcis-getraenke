const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{parseHTML}=require('linkedom');
const read=p=>fs.readFileSync(p,'utf8'),copy=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
const evening='2026-11-28T19:00:00Z',rootPath='clubs/club/state/current',personPath=name=>'clubs/club/livePersons/'+encodeURIComponent(name.toLowerCase());
const src=read('tests/v215-shared-sync.cjs'),factory=src.slice(src.indexOf('function database('),src.indexOf("test('two devices increment"))+src.slice(src.indexOf('function fullApp('),src.indexOf("test('the complete app boots")).replace('KC_TABLET_MODE:false','KC_TABLET_MODE:true');
const {database,initial,fullApp}=new Function('read','copy','assert','vm','parseHTML','require','evening','rootPath','personPath',factory+';return {database,initial,fullApp};')(read,copy,assert,vm,parseHTML,require,evening,rootPath,personPath);
function model(){const c={window:null,Date};c.window=c;vm.createContext(c);for(const p of ['js/evening-counters.js','js/shared-sync-core.js','js/game-fine-policy.js','js/evening-logbook.js'])vm.runInContext(read(p),c);return c.KCEveningLogbook;}
function entries(db){return [...db.data].filter(([p,d])=>p.includes('/documents/abendlog_')&&d.kind==='evening-log-page').flatMap(([,d])=>d.entries);}
test('journal describes actual counters, prices, free fees, payments and reversals without changing any input',()=>{
 const M=model(),a=initial(),b=copy(a);b.persons[0].drinks.beer=2;b.persons[0].strafen.gosse=1;b.persons[0].freeStrafen=[{id:'free1',amount:1.23,reason:'Lustwurf'}];b.cashStandingOrders={payments:[{id:'income_one',personName:'A',amountCents:500}]};const untouched=copy(b);
 const e=M.entries(a,b,{opId:'sync_1'});assert.equal(e.length,1);assert.equal(e[0].lines.filter(x=>x.kind==='drink').length,1);assert(e[0].lines.some(x=>x.label==='Bier'&&x.delta===2&&x.amountCents===400));assert(e[0].lines.some(x=>x.label==='Gosse'&&x.amountCents===50));assert(e[0].lines.some(x=>x.reference==='free1'&&x.amountCents===123));assert(e[0].lines.some(x=>x.reference==='income_one'&&x.amountCents===500));assert.deepEqual(b,untouched);
 const undo=M.entries(b,a,{opId:'sync_undo'})[0];assert(undo.lines.some(x=>x.label==='Bier'&&x.delta===-2));assert(undo.lines.some(x=>x.reference==='free1'&&x.amountCents===-123));
 assert.equal(M.entries(a,copy(a),{opId:'sync_noop'}).length,0);
});
test('journal distinguishes physical gutter/through/wreath, corrections, game start, elimination and finish',()=>{
 const M=model(),a=initial(),b=copy(a);a.haustiefState={id:'g',startedAt:evening,active:true,rows:{A:[]}};b.haustiefState={...copy(a.haustiefState),rows:{A:[{value:9,isGosse:true,physicalThrow:{kind:'gosse',pins:0}},{value:0,physicalThrow:{kind:'durchgeworfen',pins:0}},{value:9,physicalThrow:{kind:'kranz',pins:8}}]}};
 const out=M.entries(a,b,{opId:'sync_roll'})[0].lines;assert.equal(out.filter(x=>x.kind==='throw').length,3);assert(out.some(x=>x.text.includes('Gosse')));assert(out.some(x=>x.text.includes('Durchgeworfen (0)')));assert(out.some(x=>x.text.includes('Kranz')));
 const corrected=copy(b);corrected.haustiefState.rows.A[0].physicalThrow={kind:'9er',pins:9};assert(M.entries(b,corrected,{opId:'sync_fix'})[0].lines.some(x=>x.kind==='correction'));
 const end=copy(corrected);end.haustiefState.finished=true;end.haustiefState.active=false;end.haustiefState.winners=['A'];assert(M.entries(corrected,end,{opId:'sync_end'})[0].lines.some(x=>x.text.includes('abgeschlossen · Sieger: A')));
 const reopened=M.entries(end,corrected,{opId:'sync_reopen'})[0].lines;assert(reopened.some(x=>x.text.includes('wieder geöffnet')));assert(!reopened.some(x=>x.text.includes('gestartet')));
});
test('packed journal pages retain all offline actions, avoid repeated IDs and keep old evenings when starting a new one',()=>{
 const M=model(),a=initial(),b=copy(a);b.persons[0].drinks.beer=1;let docs=[];
 for(let i=0;i<620;i++)docs=M.documents(a,b,{club:'club',opId:'sync_'+i,sequence:i,at:new Date(100000+i).toISOString()},docs);
 assert.equal(M.flatten(docs.filter(d=>d.value.kind==='evening-log-page').map(d=>d.value)).length,620);assert(docs.length<20);
 docs=M.documents(a,b,{club:'club',opId:'sync_0',sequence:0},docs);assert.equal(M.flatten(docs.filter(d=>d.value.kind==='evening-log-page').map(d=>d.value)).length,620);
 const next=copy(b);next.currentEveningStartedAt='2026-12-26T19:00:00Z';next.persons.forEach(p=>p.drinks.beer=0);docs=M.documents(b,next,{club:'club',opId:'sync_new'},docs);
 const all=M.flatten(docs.filter(d=>d.value.kind==='evening-log-page').map(d=>d.value));assert.equal(all.filter(e=>e.eveningStartedAt===next.currentEveningStartedAt).length,1);assert(all.some(e=>e.eveningStartedAt===evening&&e.lines[0].text.includes('beendet')));assert(!all.filter(e=>e.id.startsWith('sync_new')).some(e=>e.lines.some(l=>l.kind==='drink')));
});
test('actual tablet bookings, throws, refunds, lost confirmation and reload retain one journal receipt each',async()=>{
 const db=database({[rootPath]:initial()}),a=fullApp(db);await a.select();const atStart=entries(db).length;assert.equal(atStart,0);
 await a.c.changeDrink('A','beer',1);assert(await a.c.KCSharedSync.waitForUpload());assert(entries(db).some(e=>e.lines.some(l=>l.label==='Bier'&&l.delta===1)));
 await a.c.startHausGame('tief');await a.c.hausThrow('tief',0,true,0);assert(await a.c.KCSharedSync.waitForUpload());const logs=entries(db);assert(logs.some(e=>e.lines.some(l=>l.text.includes('gestartet'))));assert(logs.some(e=>e.lines.some(l=>l.text.includes('Gosse')&&l.kind==='throw')));
 await a.c.undoHausThrow('tief');assert(await a.c.KCSharedSync.waitForUpload());assert(entries(db).some(e=>e.lines.some(l=>l.kind==='correction'&&l.text.includes('zurückgenommen'))));
 db.lose();await a.c.changeDrink('A','beer',1);await a.c.KCSharedSync.waitForUpload();const count=entries(db).length;await a.c.KCSharedSync.reconnect();assert.equal(entries(db).length,count);
 const b=fullApp(db);await b.select();assert.equal(entries(db).length,count);assert(entries(db).length>atStart);assert.equal(new Set(entries(db).map(e=>e.id)).size,entries(db).length);
});
test('a new evening starts its own empty history plus start event and preserves the prior evening documents',async()=>{
 const db=database({[rootPath]:initial()}),a=fullApp(db);await a.select();await a.c.changeDrink('A','beer',1);assert(await a.c.KCSharedSync.waitForUpload());const old=entries(db).map(e=>e.id);await a.c.startNewKegelabend();assert(await a.c.KCSharedSync.waitForUpload());const root=db.root(),next=entries(db).filter(e=>e.eveningStartedAt===root.currentEveningStartedAt);assert.equal(next.length,1);assert(next[0].lines[0].text.includes('gestartet'));for(const id of old)assert(entries(db).some(e=>e.id===id));
});
test('logbook menu reads real journal pages, filters people and retains an old evening after switching to a new one',async()=>{
 const db=database({[rootPath]:initial()}),a=fullApp(db);await a.select();await a.c.changeDrink('A','beer',1);assert(await a.c.KCSharedSync.waitForUpload());
 const watches=new Set(),originalSnapshot=a.c.onSnapshot;a.c.where=(field,operator,value)=>({field,value});a.c.query=(path,filter)=>({path,filter});a.c.onSnapshot=(q,...rest)=>{if(!q.filter)return originalSnapshot(q,...rest);const cb=rest.find(x=>typeof x==='function');const run=()=>cb({docs:[...db.data].filter(([p,d])=>p.startsWith(q.path+'/')&&!p.slice(q.path.length+1).includes('/')&&d[q.filter.field]===q.filter.value).map(([p,d])=>({id:p.split('/').at(-1),data:()=>copy(d)}))});watches.add(run);run();return()=>watches.delete(run);};
 assert(!a.document.querySelector('[data-main="strafen"] [onclick*="strafen-statistik"]'));assert.equal(a.document.getElementById('tab-strafen-statistik').closest('.main-panel').id,'main-auswertung');a.c.toggleSideMenu('auswertung');assert(!a.document.querySelector('[data-main="auswertung"] .side-submenu').classList.contains('hidden'));a.c.showSideTab('auswertung','strafen-statistik');assert(!a.document.getElementById('tab-strafen-statistik').classList.contains('hidden'));a.c.showSideTab('logbuch','logbuch');assert(!a.document.getElementById('main-auswertung').classList.contains('hidden'));assert(a.document.getElementById('logbook-entries').textContent.includes('A · Bier gebucht'));assert.equal(a.document.getElementById('logbook-evening').value,evening);
 a.document.getElementById('logbook-search').value='unbekannt';a.c.KCLogbookApp.filter();assert(a.document.getElementById('logbook-entries').textContent.includes('keine passenden'));a.document.getElementById('logbook-search').value='';a.c.KCLogbookApp.filter();
 await a.c.startNewKegelabend();assert(await a.c.KCSharedSync.waitForUpload());for(const run of [...watches])run();assert(a.document.getElementById('logbook-entries').textContent.includes('Neuer Kegelabend gestartet'));assert(!a.document.getElementById('logbook-entries').textContent.includes('Bier gebucht'));
 a.c.KCLogbookApp.select(evening);assert(a.document.getElementById('logbook-entries').textContent.includes('Bier gebucht'));a.c.showSideTab('strafen','strafen-uebersicht');assert.equal(watches.size,0);
});
test('canonical non-tablet writes log atomically and replaying the exact operation cannot duplicate its log',async()=>{
 const {fullApp:classic}=new Function('read','copy','assert','vm','parseHTML','require','evening','rootPath','personPath',factory.replace('KC_TABLET_MODE:true','KC_TABLET_MODE:false')+';return {fullApp};')(read,copy,assert,vm,parseHTML,require,evening,rootPath,personPath);
 const db=database({[rootPath]:initial()}),a=classic(db);await a.select();const api=a.c.KCSharedSync.originalApi,before=db.root(),context={opId:'sync_logbook_canonical',base:copy(before),eveningStartedAt:evening,method:'changeLivePersonCounter'};
 await api.changeLivePersonCounter('club','A','drinks','beer',1,context);const logged=entries(db);assert(logged.some(e=>e.id===context.opId&&e.lines.some(l=>l.label==='Bier'&&l.delta===1)));const count=logged.length;
 await api.changeLivePersonCounter('club','A','drinks','beer',1,context);assert.equal(entries(db).length,count);assert.equal(db.root().persons[0].drinks.beer,1);
});

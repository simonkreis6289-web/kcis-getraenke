const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8'),plain=x=>JSON.parse(JSON.stringify(x));
function memory(limit=Infinity){const map=new Map();let cap=limit;return {map,setLimit:n=>cap=n,getItem:key=>map.get(key)??null,setItem(key,value){const next=String(value),size=[...map].reduce((n,[k,v])=>n+k.length+(k===key?next.length:v.length),map.has(key)?0:key.length+next.length);if(size>cap)throw Object.assign(Error('quota exceeded'),{name:'QuotaExceededError'});map.set(key,next);}};}
function store(storage){const c={localStorage:storage};c.window=c;vm.createContext(c);for(const file of ['js/vendor/lz-string.min.js','js/local-store.js'])vm.runInContext(read(file),c);return c.KCLocalStore;}
test('quota fallback is lossless for complete pending/inflight batches, Unicode, receipts and undo data',()=>{
 const m=memory(15000),s=store(m),payload={seq:72,inflight:{opId:'sync_first',baseSequence:70,state:{names:['Jörg','😎'],history:Array.from({length:1000},(_,i)=>({id:i,undo:{pins:9,amount:1.5,name:'Jörg',repeated:'Complete original booking record'}}))},documents:[{path:'clubs/club/receipts/first',value:{amountCents:150}}]},pending:{opId:'sync_second',sequence:72,state:{counter:2}},lastConfirmedAt:123};
 s.setJSON('kcis_tablet_outbox_club',payload);assert(m.map.get('kcis_tablet_outbox_club').startsWith('KCZ1:'));assert.throws(()=>JSON.parse(m.map.get('kcis_tablet_outbox_club')));assert.deepEqual(plain(s.getJSON('kcis_tablet_outbox_club')),payload);
 const fresh=store(m);assert.deepEqual(plain(fresh.getJSON('kcis_tablet_outbox_club')),payload);assert.equal(fresh.getJSON('missing'),null);
 const damaged=JSON.parse(m.map.get('kcis_tablet_outbox_club').slice(5));damaged.checksum='bad';assert.throws(()=>fresh.decode('KCZ1:'+JSON.stringify(damaged)),/Sicherung/);
});
test('full origin compacts the redundant club cache atomically without deleting any data or preferences',()=>{
 const m=memory(),s=store(m),cache={activeClub:'Club',clubs:{Club:{history:'Complete original history '.repeat(20000),names:['Julian','Marcel']}}};m.setItem('kcis_club_system_v1',JSON.stringify(cache));m.setItem('kcis_main_display_percent_v1','130');m.setLimit([...m.map].reduce((n,[k,v])=>n+k.length+v.length,0)+100);
 const payload={pending:{opId:'sync_keep',state:{booking:'pending '.repeat(5000)}},inflight:null,seq:4};s.setJSON('kcis_tablet_outbox_club',payload);
 assert.deepEqual(plain(s.getJSON('kcis_club_system_v1')),cache);assert.deepEqual(plain(s.getJSON('kcis_tablet_outbox_club')),payload);assert.equal(m.getItem('kcis_main_display_percent_v1'),'130');assert(m.getItem('kcis_club_system_v1').startsWith('KCZ1:'));
});
const source=read('tests/v220-tablet.cjs'),{fixture,fullApp}=new Function('require','__dirname',source.slice(0,source.indexOf("test('tablet accepts"))+';return {fixture,fullApp};')(require,__dirname);
function quota(a){const native=a.c.localStorage.setItem;let blocked=false;a.c.localStorage.setItem=(key,value)=>{if(blocked||key.startsWith('kcis_tablet_outbox_')&&String(value).length>6000&&!String(value).startsWith('KCZ1:'))throw Object.assign(Error('quota exceeded'),{name:'QuotaExceededError'});return native(key,value);};return ()=>blocked=true;}
test('compressed inflight plus successor survive reload and lost confirmation without losing or doubling bookings',async()=>{
 const f=await fixture(),{a,db}=f;quota(a);assert(await a.c.changeDrink('A','beer',1));f.hold();const upload=a.c.KCSharedSync.waitForUpload();for(let i=0;i<30&&!f.entered();i++)await new Promise(r=>setImmediate(r));assert(f.entered());assert(await a.c.changeDrink('B','beer',1));assert(await a.c.changeDrink('A','beer',1));
 const saved=new Map(a.storage),s=a.c.KCLocalStore.getJSON('kcis_tablet_outbox_club');assert(s.inflight&&s.pending);assert(a.storage.get('kcis_tablet_outbox_club').startsWith('KCZ1:'));
 f.release();assert(await upload);const b=fullApp(db);for(const [key,value]of saved)b.storage.set(key,value);quota(b);await b.select();db.lose();await b.c.KCSharedSync.waitForUpload();assert(await b.c.KCSharedSync.reconnect());assert(await b.c.KCSharedSync.waitForUpload());assert.equal(db.root().persons.find(p=>p.name==='A').drinks.beer,2);assert.equal(db.root().persons.find(p=>p.name==='B').drinks.beer,1);
 const commits=db.commits();assert(await b.c.KCSharedSync.reconnect());assert.equal(db.commits(),commits);
});
test('genuine storage exhaustion preserves the previous queue and rolls back an unpersisted booking',async()=>{
 const {a,db}=await fixture(),block=quota(a);assert(await a.c.changeDrink('A','beer',1));const saved=a.storage.get('kcis_tablet_outbox_club'),before=plain(a.run('persons'));block();assert.equal(await a.c.changeDrink('A','beer',1),false);assert.equal(a.storage.get('kcis_tablet_outbox_club'),saved);assert.deepEqual(plain(a.run('persons')),before);assert.equal(db.root().persons[0].drinks.beer,0);
});
test('compressed offline game and drink bookings reload intact and still support undo after upload',async()=>{
 const {a,db}=await fixture();quota(a);await a.c.startHausGame('hoch');assert(await a.c.KCSharedSync.waitForUpload());a.c.navigator.onLine=false;
 await a.c.hausThrow('hoch',4,false,0);assert(await a.c.changeDrink('A','beer',1));const expected=plain(a.run('getFirestoreState()'));
 assert(a.storage.get('kcis_tablet_outbox_club').startsWith('KCZ1:'));
 const b=fullApp(db);b.c.navigator.onLine=false;for(const [key,value]of a.storage)b.storage.set(key,value);quota(b);await b.select();
 assert.deepEqual(plain(b.run('haushochState')),expected.haushochState);assert.deepEqual(plain(b.run('persons')),expected.persons);
 b.c.navigator.onLine=true;assert(await b.c.KCSharedSync.reconnect());assert(await b.c.KCSharedSync.waitForUpload());assert.deepEqual(db.root().haushochState,expected.haushochState);assert.equal(db.root().persons.find(p=>p.name==='A').drinks.beer,1);
 await b.c.undoHausThrow('hoch');assert(await b.c.KCSharedSync.waitForUpload());assert.notDeepEqual(db.root().haushochState,expected.haushochState);assert.equal(db.root().persons.find(p=>p.name==='A').drinks.beer,1);
});

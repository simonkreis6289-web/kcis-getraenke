const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
const read=p=>fs.readFileSync(p,'utf8');
const copy=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
const evening='2026-12-18T19:00:00Z',rootPath='clubs/club/state/current';
const personPath=name=>'clubs/club/livePersons/'+encodeURIComponent(name.toLocaleLowerCase('de'));
// Same full tablet and transactional Firestore fixture as v336.
const src=read('tests/v215-shared-sync.cjs');
const factory=src.slice(src.indexOf('function database('),src.indexOf("test('two devices increment"))+
  src.slice(src.indexOf('function fullApp('),src.indexOf("test('the complete app boots")).replace('KC_TABLET_MODE:false','KC_TABLET_MODE:true');
const {database,initial,fullApp}=new Function('read','copy','assert','vm','parseHTML','require','evening','rootPath','personPath',
  factory+';return {database,initial,fullApp};')(read,copy,assert,vm,parseHTML,require,evening,rootPath,personPath);

function club() {
  const seed=initial();
  seed.STRAFEN.push({key:'old',label:'Verhungern'});
  seed.strafPrices.old=0.5;
  seed.persons[0].strafen.old=2;
  for (const [name,flags] of Object.entries({
    Gast:{isGuest:true},Fort:{left:true},Abwesend:{present:false,attendanceStatus:'absent'},
    Inaktiv:{inactive:true},Theke:{isDrinksOnly:true}
  })) seed.persons.push({...copy(seed.persons[1]),name,...flags});
  seed.eveningCounters={gutters:1,nines:2,wreaths:0,throws:8,pins:41};
  return database({[rootPath]:seed});
}
async function load(db) {
  const app=fullApp(db);
  await app.select();
  assert(app.c.KCSharedSync.ready);
  const el=id=>app.document.getElementById(id);
  const buttons=()=>[...app.document.querySelectorAll('.quick-penalty-bar button')];
  const sync=async()=>{assert(await app.c.KCSharedSync.waitForUpload());return db.root();};
  function add(name,target='self',fast=false,price='0.35') {
    el('new-strafe-name').value=name;
    el('new-strafe-price').value=price;
    el('new-strafe-target').value=target;
    el('new-strafe-fast').checked=fast;
    app.c.addStrafe();
    return app.run('STRAFEN.at(-1).key');
  }
  return {...app,el,buttons,sync,add};
}
const counts=(state,key)=>state.persons.map(p=>p.strafen[key]||0);

test('custom shortcuts keep legacy settings and bookings, distribute once per initiator and never count throws',async()=>{
  const db=club(),a=await load(db),before=await a.sync();
  const fixed=a.buttons().map(b=>b.textContent);
  assert.equal(fixed.length,12);
  assert.equal(a.el('straf-fast-old'),null);
  const key=a.add('Handy <A> & B','others',true);
  assert.equal(a.el('new-strafe-fast').checked,false);
  assert.equal(a.el('new-strafe-target').value,'self');
  a.c.renderAll();
  assert.deepEqual(a.buttons().map(b=>b.textContent),[...fixed,'Handy <A> & B']);
  const saved=await a.sync();
  assert.deepEqual(saved.STRAFEN.slice(0,-1),before.STRAFEN);
  assert.deepEqual(saved.strafPrices,{...before.strafPrices,[key]:0.35});
  assert.equal(saved.persons[0].strafen.old,2);
  assert.deepEqual(saved.STRAFEN.at(-1),{key,label:'Handy <A> & B',bookingTarget:'others',fastButton:true});
  const b=await load(db);
  assert.equal(b.el('straf-fast-'+key).checked,true);
  b.buttons().at(-1).onclick();
  assert.match(b.el('quick-penalty-hint').textContent,/alle anderen.*0,35/);
  const grid=b.el('quick-penalty-person-grid');
  assert.deepEqual([...grid.querySelectorAll('button')].map(e=>e.dataset.personName),['A','B','Gast']);
  grid.querySelector('[data-person-name="A"]').onclick();
  grid.querySelector('[data-person-name="B"]').onclick();
  await Promise.all([b.c.confirmQuickPenalty(),b.c.confirmQuickPenalty()]);
  const booked=await b.sync();
  assert.deepEqual(counts(booked,key),[1,1,2,0,0,0,0]);
  assert.deepEqual(booked.persons.slice(0,3).map(p=>p.strafTotal),[1.35,0.35,0.70]);
  assert.deepEqual(booked.eveningCounters,before.eveningCounters);
  assert.deepEqual(booked.penaltyStatsLog,before.penaltyStatsLog);
  b.c.deleteStrafe(key);
  assert.equal(b.buttons().length,13);
  assert.deepEqual(counts(await b.sync(),key),[1,1,2,0,0,0,0]);
});

test('manual plus respects target, minus corrects one payer, changing target and shortcut preserves charges',async()=>{
  const db=club(),a=await load(db);
  const key=a.add('Zu laut','others');
  assert.equal(a.buttons().length,12);
  assert(a.document.querySelector('#strafen-body .manual-penalty-column button.plus[onclick*="'+key+'"]'));
  assert(await a.c.changeStrafe('A',key,1));
  assert.deepEqual(counts(await a.sync(),key),[0,1,1,0,0,0,0]);
  assert(await a.c.changeStrafe('Gast',key,-1));
  assert.deepEqual(counts(await a.sync(),key),[0,1,0,0,0,0,0]);
  for (const option of a.el('straf-target-'+key).querySelectorAll('option')) option.selected=option.value==='self';
  a.el('straf-fast-'+key).checked=true;
  a.c.saveStrafPrices();
  const saved=await a.sync();
  assert.equal(saved.STRAFEN.at(-1).bookingTarget,'self');
  assert.deepEqual(counts(saved,key),[0,1,0,0,0,0,0]);
  assert.equal(a.buttons().length,13);
  a.buttons().at(-1).onclick();
  a.c.toggleQuickPenaltyPerson('Gast');
  await a.c.confirmQuickPenalty();
  assert.deepEqual(counts(await a.sync(),key),[0,1,1,0,0,0,0]);
  a.el('straf-fast-'+key).checked=false;
  a.c.saveStrafPrices();
  assert.equal(a.buttons().length,12);
  assert(await a.c.changeStrafe('A',key,1));
  assert.deepEqual(counts(await a.sync(),key),[1,1,1,0,0,0,0]);
  assert.equal(db.root().persons[0].strafen.old,2);
});

test('invalid input, cancellation, stale dialogs, deletion and re-creation cannot cause charges',async()=>{
  const db=club(),a=await load(db),before=await a.sync();
  a.add('  ');a.add('verhungern');a.add('Test','others',true,'-1');
  assert.deepEqual((await a.sync()).STRAFEN,before.STRAFEN);
  const key=a.add('Test','others',true);
  a.buttons().at(-1).onclick();
  a.c.toggleQuickPenaltyPerson('A');
  a.c.closeQuickPenaltyModal();
  a.buttons().at(-1).onclick();
  a.c.toggleQuickPenaltyPerson('A');
  a.c.deleteStrafe(key);
  assert.equal(a.buttons().length,12);
  await a.c.confirmQuickPenalty();
  const deleted=await a.sync();
  assert.deepEqual(deleted.STRAFEN,before.STRAFEN);
  assert.deepEqual(deleted.strafPrices,before.strafPrices);
  assert(!deleted.persons.some(p=>p.strafen[key]));
  const replacement=a.add('Test','others',true);
  assert.notEqual(key,replacement);
  a.buttons().at(-1).onclick();
  a.c.toggleQuickPenaltyPerson('A');
  a.run('persons[0].left=true');
  await a.c.confirmQuickPenalty();
  assert(!a.run('persons.some(p=>p.strafen[STRAFEN.at(-1).key])'));
  a.c.closeQuickPenaltyModal();
  a.run('persons[2].left=true');
  assert.equal(await a.c.changeStrafe('B',replacement,1),false);
  assert(!a.run('persons.some(p=>p.strafen[STRAFEN.at(-1).key])'));
});

const chrome=process.env.CHROMIUM_PATH||'/usr/bin/google-chrome';
test('the editor, fast button and player selection fit tablet and phone widths',{
  skip:!fs.existsSync(chrome)&&'Chrome required', timeout:120000
},async()=>{
  const a=await load(club());
  a.add('Handy am Tisch','others',true);
  a.buttons().at(-1).onclick();
  const html=require('./helpers/app-display-fixture.cjs').isolated(a.document.toString());
  const browser=await require('playwright').chromium.launch({executablePath:chrome,args:['--no-sandbox','--disable-dev-shm-usage']});
  try {
    const page=await browser.newPage();
    await page.route('**/*',route=>route.abort());
    await page.setContent(html);
    for(const [width,height] of [[1033,690],[390,780]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>{
        displaySample('settings');
        document.getElementById('tab-einstellungen').classList.add('hidden');
        document.getElementById('tab-strafpreise').classList.remove('hidden');
      });
      for(const selector of ['.new-penalty-settings','.custom-penalty-settings','.quick-penalty-bar [data-penalty-key]','#quick-penalty-modal .modal']){
        if(selector.startsWith('#quick'))await page.evaluate(()=>document.getElementById('quick-penalty-modal').classList.remove('hidden'));
        const box=await page.locator(selector).evaluate(el=>{
          const rect=el.getBoundingClientRect();
          return {left:rect.left,right:rect.right,height:rect.height,overflow:el.scrollWidth-el.clientWidth};
        });
        assert(box.height>=48&&box.left>=-1&&box.right<=width+1&&box.overflow<=1,selector+' '+width+' '+JSON.stringify(box));
      }
    }
  } finally { await browser.close(); }
});

test('similar names are independent of game rules, automatic charges and statistics',async()=>{
  const db=club(),a=await load(db);
  const gosse=a.add('Doppelgosse','self',true);
  const kranz=a.add('Kranz verpasst','others');
  const early=a.add('Frühstart','self');
  assert.equal(a.c.getPenaltyKeyByType('gosse'),'gosse');
  assert.equal(a.c.getPenaltyKeyByType('kranz'),'nine');
  assert.equal(a.c.getEarlyLeaveStrafeKey(),null);
  const custom=a.run('STRAFEN.filter(s=>s.bookingTarget)');
  assert.equal(custom.length,3);
  assert.equal(a.c.KCThrows.key(custom,'kranz'),null);
  assert.equal(a.c.KCThrows.key(custom,'gosse'),null);
  assert.equal(a.c.KCPenaltyCategories.key(custom,'kranz'),null);
  assert.equal(a.c.KCPenaltyCategories.type(custom[0]),'');
  assert(await a.c.changeStrafe('A',gosse,1));
  assert(await a.c.changeStrafe('A',kranz,1));
  assert(await a.c.changeStrafe('B',early,1));
  const saved=await a.sync();
  assert.deepEqual(saved.persons.slice(0,3).map(p=>p.strafTotal),[1.35,0.70,0.35]);
  assert.equal(a.c.getGosseKings().length,0);
  assert.equal(saved.penaltyStatsLog.length,0);
  const stats=a.c.KCPenaltyStats.build({people:saved.persons,catalog:saved.STRAFEN,eveningStartedAt:evening});
  assert.equal(stats.sessions.find(s=>s.key===stats.currentKey).people.find(p=>p.name==='A').gosse,0);
  // A club that needs to add a missing standard penalty can still do so.
  a.add('Klingel');
  assert.deepEqual((await a.sync()).STRAFEN.at(-1),{key:'klingel',label:'Klingel'});
  assert.equal(a.c.getPenaltyKeyByType('klingel'),'klingel');
});

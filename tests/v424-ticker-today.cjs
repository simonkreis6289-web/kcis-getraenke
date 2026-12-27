const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{parseHTML}=require('linkedom');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),copy=x=>JSON.parse(JSON.stringify(x));
function ui(){
 const {document}=parseHTML(read('dashboard.html')),c={document,Intl,Date,console,requestAnimationFrame:()=>1,setInterval:()=>1,setTimeout:()=>1,clearTimeout(){},addEventListener(){}};
 c.window=c;vm.createContext(c);for(const file of ['birthdays','dashboard-layout','dashboard-layout-tv','dashboard-link'])vm.runInContext(read('js/'+file+'.js'),c);return c;
}
const c=ui(),M=c.KCDashboardLayout,calendar=[{type:'kegeln',date:'2026-12-27',time:'19:00'},{type:'kegeln',date:'2027-01-03',time:'20:00'},{type:'tour',date:'2026-12-29',endDate:'2026-12-30'}],root={clubCalendarData:{clubTermine:calendar}},before=new Date('2026-12-26T22:59:59Z'),midnight=new Date('2026-12-26T23:00:00Z'),during=new Date('2026-12-27T21:00:00Z'),tomorrow=new Date('2026-12-27T23:00:00Z');
test('Berlin calendar day, regardless of planned start time, shows today plus the following date until closed',()=>{
 assert.equal(M.upcoming(root,before).todayBowling,false);
 assert.equal(M.upcoming(root,before).kegeln.date,'2026-12-27');
 for(const now of [midnight,during]){
  const data=M.upcoming(root,now);assert.equal(data.todayBowling,true);assert.equal(data.kegeln.date,'2027-01-03');
  const closed=M.upcoming({...root,bowlingTickerClosedOn:'2026-12-27'},now);assert.equal(closed.todayBowling,false);assert.equal(closed.kegeln.date,'2027-01-03');
 }
 assert.equal(M.upcoming(root,tomorrow).todayBowling,false);
 assert.equal(M.upcoming({...root,bowlingTickerClosedOn:'2026-12-27'},new Date('2027-01-03T11:00:00Z')).todayBowling,true);
 assert.equal(M.upcoming({},during).todayBowling,false);
 assert.equal(M.upcoming({clubTermine:[calendar[0]]},during).kegeln,null);
});
test('ticker has independent safe text and color, next date and tour stay visible, bookings do not restart animation',()=>{
 const f=ui(),tv=f.KCDashboardLayoutTV,doc=f.document,settings={tickerTodayText:'🎳 🍻 Kegeln – HEUTE <img>',tickerColors:{kegelnHeute:'#123456',kegeln:'#654321'}},data={...root,dashboardSettings:settings};
 tv.ticker(data,before);assert.equal(doc.getElementById('kc-kegeln-heute'),null);
 tv.ticker(data,during);const today=doc.getElementById('kc-kegeln-heute'),track=doc.getElementById('dashboard-ticker-track'),first=track.firstElementChild;
 assert.equal(today.textContent,settings.tickerTodayText);assert.equal(today.style.backgroundColor,'#123456');assert.equal(today.style.color,'#ffffff');assert(!today.querySelector('img'));
 const next=doc.getElementById('kc-next-kegeln');assert.match(next.textContent,/03.01.2027/);assert.equal(next.style.backgroundColor,'#654321');assert.match(doc.getElementById('kc-next-tour').textContent,/Kegeltour/);
 tv.ticker({...data,persons:[{name:'A',drinks:{beer:3}}]},during);assert.equal(track.firstElementChild,first);
 const closed={...data,bowlingTickerClosedOn:'2026-12-27'};tv.ticker(closed,during);assert.equal(doc.getElementById('kc-kegeln-heute'),null);assert.match(doc.getElementById('kc-next-kegeln').textContent,/03.01.2027/);
 const projected=f.KCDashboardLink.project(closed);assert.equal(projected.bowlingTickerClosedOn,'2026-12-27');assert.deepEqual(copy(projected.dashboardSettings),settings);
 assert.equal(M.normalize({}).tickerTodayText,'Kegeln - HEUTE');assert.equal(M.normalize({tickerTodayText:'  ',tickerColors:{kegelnHeute:'bad'}}).tickerColors.kegelnHeute,'#ffd36a');
});
const source=read('tests/v230-player-rows.cjs'),{app,fullApp}=new Function('require','__dirname',source.slice(0,source.indexOf('const keys='))+';return {app,fullApp};')(require,__dirname);
test('real tablet saves editable settings and the closure marker in the existing archive batch; reload and repeat preserve it',{timeout:60000},async()=>{
 const a=await app();a.run('persistState()');assert(await a.c.KCSharedSync.waitForUpload());
 const doc=a.document,text=doc.getElementById('dashboard-ticker-today-text'),color=doc.getElementById('dashboard-ticker-color-kegelnHeute');
 assert(text&&color);text.value='🎳 HEUTE KEGELN 🍻';text.oninput();color.value='#123456';color.oninput();
 assert(await a.c.KCDashboardSettingsApp.save());assert(await a.c.KCSharedSync.waitForUpload());
 assert.equal(a.db.root().dashboardSettings.tickerTodayText,text.value);assert.equal(a.db.root().dashboardSettings.tickerColors.kegelnHeute,'#123456');
 const before=a.db.commits(),evening=a.db.root().currentEveningStartedAt,archive='strafen_abend_v424',payload={category:'strafen',laneCostCents:0,eveningStartedAt:evening,closedAt:'2026-12-27T21:00:00Z',date:'2026-12-27T21:00:00Z'};
 assert.equal(await a.c.firestoreApi.saveStrafenClosure('club',archive,payload,null),1);
 assert(await a.c.KCSharedSync.waitForUpload());
 assert.equal(a.db.root().bowlingTickerClosedOn,'2026-12-27');assert.equal(a.db.commits()-before,1,'marker is part of the existing archive commit');
 assert.equal(a.db.data.get('clubs/club/archive/'+archive).ledgerRevision,1);
 const b=fullApp(a.db);await b.select();assert.equal(b.document.getElementById('dashboard-ticker-today-text').value,'🎳 HEUTE KEGELN 🍻');
 assert.equal(await b.c.firestoreApi.saveStrafenClosure('club',archive,{...payload,closedAt:'2027-01-03T21:00:00Z'},1),2);assert(await b.c.KCSharedSync.waitForUpload());
 assert.equal(a.db.root().bowlingTickerClosedOn,'2026-12-27','editing old archive does not suppress a future bowling date');
 assert.equal(a.db.root().dashboardSettings.tickerColors.kegelnHeute,'#123456');
});

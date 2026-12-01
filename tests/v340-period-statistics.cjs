const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c={Intl,KCPenaltyStats:{date:x=>String(x||'').slice(0,10),key:(x,d)=>x||d}};c.window=c;vm.createContext(c);vm.runInContext(fs.readFileSync('js/period-statistics.js','utf8'),c);const M=c.KCPeriodStats;
const people=[{name:'Simon',statisticsId:'s'},{name:'Marco',statisticsId:'m'}],date='2026-11-30',draft={archiveId:'one',archiveStartedAt:date};
function data(partial=false){return {date,members:[{name:'Simon',status:'present',actualPenaltyTotal:30,strafen:{nine:4}},{name:'Marco',status:'present',actualPenaltyTotal:32,strafen:{nine:1}}],strafen:[{key:'nine',label:'9er'}],personalThrows:{schema:1,partial,rows:[{name:'Simon',nines:1,gutters:0,wreaths:0,throws:3,pins:20}],throughs:{schema:1,counts:{Simon:1}}}};}
test('snapshot separates thrown and received nines, preserves cap and actual totals, does not fill unavailable values',()=>{
 const s=M.snapshot(data(true),people,draft);assert.equal(s.rows[0].id,'s');assert.equal(s.rows[0].values.nines,1);assert.equal(s.rows[0].values['fine:nine'],4);assert.equal(s.rows[0].values.penaltyCents,3000);assert.equal(s.rows[1].values.penaltyCents,3200);assert.equal(s.rows[1].values.nines,undefined);assert.equal(s.rows[0].values.throughs,1);
});
test('period model deduplicates archives and applies date, ID and category filters',()=>{
 const s=M.snapshot(data(),people,draft),entry={category:'strafen',date,statisticsSnapshot:s},m=M.model([entry,entry,{category:'strafen',date:'2026-11-01',kind:'cancelled',id:'cancel'}],people,{from:'2026-11-01',to:date,players:['s'],categories:['nines']});assert.equal(m.evenings,1);assert.equal(m.selected.length,1);assert.equal(m.cols.length,1);assert.equal(m.sums.get('s').nines,1);assert.doesNotMatch(M.markup(m),/ausgefallen|unvollständig|Teilwerte|Fehlende Statistikdaten/);
});

test('missing, partial and cancelled evenings do not contribute any values or notices',()=>{
 const complete=M.snapshot(data(),people,draft),partial=M.snapshot(data(true),people,{...draft,archiveId:'partial'}),entries=[{category:'strafen',date,statisticsSnapshot:complete},{category:'strafen',date,statisticsSnapshot:partial},{category:'strafen',date,id:'historic',members:data().members},{category:'strafen',date,id:'cancel',kind:'cancelled'}];
 const m=M.model(entries,people,{});assert.equal(m.evenings,1);assert.equal(m.sums.get('s')['fine:nine'],4);assert.equal(m.sums.get('s').penaltyCents,3000);assert.doesNotMatch(M.markup(m),/Teilwerte|Fehlende|unvollständig|ausgefallen/);
 const empty=M.model(entries.slice(1),people,{});assert.equal(empty.evenings,0);assert.equal(empty.sums.size,0);
});
test('menu has five sibling panels and displays only the chosen table',()=>{
 const {parseHTML}=require('linkedom'),{document}=parseHTML(fs.readFileSync('getraenke-abrechnung.html','utf8')),ctx={document,ACTIVE_CLUB:null};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(fs.readFileSync('js/period-statistics-app.js','utf8'),ctx);
 const names=['current','period','penalties','throws','games'];for(const selected of names){ctx.KCPeriodApp.tab(selected);for(const n of names)assert.equal(document.getElementById(n+'-statistics-panel').hidden,n!==selected);assert.equal(document.querySelector('[data-stats-tab="'+selected+'"]').getAttribute('aria-pressed'),'true');assert.equal(document.getElementById('legacy-statistics-controls').hidden,!['penalties','throws','games'].includes(selected));}
});
test('new snapshots use Firestore-compatible column objects and still read old column pairs',()=>{
 const s=M.snapshot(data(),people,draft);assert.deepEqual(JSON.parse(JSON.stringify(s.columns)),[{key:'fine:nine',label:'Strafe: 9er'}]);
 for(const columns of [s.columns,[['fine:nine','Strafe: 9er']]]){const m=M.model([{category:'strafen',date,statisticsSnapshot:{...s,columns}}],people,{});assert(m.columns.some(c=>c[0]==='fine:nine'));assert.equal(m.evenings,1);}
});
test('period selectors are styled accessible inputs and dashboard open status is reflected',()=>{
 const {parseHTML}=require('linkedom'),{document}=parseHTML(fs.readFileSync('getraenke-abrechnung.html','utf8')),ctx={document,ACTIVE_CLUB:'Club',cashHistoryClub:'club',getClubFirestoreId:()=> 'club',cashHistoryEntries:[],persons:people,KCBirthdays:{today:()=>date},KCPeriodStats:M,KCSharedSync:{server:{dashboardCashView:{open:true,mode:'period'}}},getFirestoreState:()=>({})};ctx.window=ctx;
 vm.createContext(ctx);vm.runInContext(fs.readFileSync('js/period-statistics-app.js','utf8'),ctx);ctx.KCPeriodApp.tab('period');assert.equal(document.getElementById('period-dashboard-button').getAttribute('aria-pressed'),'true');assert.equal(document.querySelectorAll('#period-players .stats-choice').length,2);assert(document.querySelector('#period-players .stats-choice-avatar'));assert(document.querySelector('#period-categories .stats-choice-icon'));assert(document.querySelector('#period-players input').checked);
});

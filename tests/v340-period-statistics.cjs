const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c={Intl,KCPenaltyStats:{date:x=>String(x||'').slice(0,10),key:(x,d)=>x||d}};c.window=c;vm.createContext(c);vm.runInContext(fs.readFileSync('js/period-statistics.js','utf8'),c);const M=c.KCPeriodStats;
const people=[{name:'Simon',statisticsId:'s'},{name:'Marco',statisticsId:'m'}],date='2026-11-30',draft={archiveId:'one',archiveStartedAt:date};
function data(partial=false){return {date,members:[{name:'Simon',status:'present',actualPenaltyTotal:30,strafen:{nine:4}},{name:'Marco',status:'present',actualPenaltyTotal:32,strafen:{nine:1}}],strafen:[{key:'nine',label:'9er'}],personalThrows:{schema:1,partial,rows:[{name:'Simon',nines:1,gutters:0,wreaths:0,throws:3,pins:20}],throughs:{schema:1,counts:{Simon:1}}}};}
test('snapshot separates thrown and received nines, preserves cap and actual totals, does not fill unavailable values',()=>{
 const s=M.snapshot(data(true),people,draft);assert.equal(s.rows[0].id,'s');assert.equal(s.rows[0].values.nines,1);assert.equal(s.rows[0].values['fine:nine'],4);assert.equal(s.rows[0].values.penaltyCents,3000);assert.equal(s.rows[1].values.penaltyCents,3200);assert.equal(s.rows[1].values.nines,undefined);assert.equal(s.rows[0].values.throughs,1);
});
test('period model deduplicates archives and applies date, ID and category filters',()=>{
 const s=M.snapshot(data(),people,draft),entry={category:'strafen',date,statisticsSnapshot:s},m=M.model([entry,entry,{category:'strafen',date:'2026-11-01',kind:'cancelled',id:'cancel'}],people,{from:'2026-11-01',to:date,players:['s'],categories:['nines']});assert.equal(m.evenings,1);assert.equal(m.selected.length,1);assert.equal(m.cols.length,1);assert.equal(m.sums.get('s').nines,1);assert.equal(m.missing.length,1);assert.match(M.markup(m),/Kegelabend ausgefallen/);
});

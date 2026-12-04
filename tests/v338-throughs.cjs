const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{parseHTML}=require('linkedom');
const read=p=>fs.readFileSync(p,'utf8'),copy=v=>JSON.parse(JSON.stringify(v));
function fixture(){const {document}=parseHTML('<html><body><div id="dashboard-personal-throws"></div></body></html>'),c={document,Intl,Date};c.window=c;vm.createContext(c);for(const p of ['js/evening-counters.js','js/evening-counter-view.js','js/shared-sync-core.js'])vm.runInContext(read(p),c);return c;}
const root=()=>({currentEveningStartedAt:'2026-11-30T19:00:00Z',persons:[{name:'A',present:true},{name:'B',present:true,isGuest:true}],personalThrows:{schema:1,partial:false,rows:[],excluded:[]},haustiefState:{id:'game',active:true,rows:{A:[],B:[]}}});
test('personal throughs distinguish a zero from a low-house gutter valued at nine, survive replacement and reverse corrections/undo',()=>{
 const c=fixture(),M=c.KCEveningCounters;let a=root();const change=fn=>{const b=copy(a);fn(b);b.eveningCounters=M.transition(a,b,['haustief']);a=b;};
 change(b=>{b.haustiefState.rows.A=[{value:0,gameValue:0,physicalThrow:{kind:'durchgeworfen',pins:0}}];b.haustiefState.rows.B=[{value:0,isGosse:true,gameValue:9,physicalThrow:{kind:'gosse',pins:0}}];});
 assert.equal(a.personalThrows.throughs.counts.A,1);assert.equal(a.personalThrows.throughs.counts.B||0,0);assert.equal(a.personalThrows.rows.find(r=>r.name==='B').gutters,1);
 const saved=copy(a);change(()=>{});assert.deepEqual(copy(a.personalThrows),saved.personalThrows);
 change(b=>b.haustiefState.rows.A[0]={value:9,gameValue:9,physicalThrow:{kind:'9er',pins:9}});assert.equal(a.personalThrows.throughs.counts.A,0);
 change(b=>b.haustiefState.rows.A[0]={value:0,gameValue:0,physicalThrow:{kind:'durchgeworfen',pins:0}});assert.equal(a.personalThrows.throughs.counts.A,1);
 change(b=>b.haustiefState={id:'next',active:true,rows:{A:[{value:0,gameValue:0,physicalThrow:{kind:'durchgeworfen',pins:0}}]}});assert.equal(a.personalThrows.throughs.counts.A,2);
 change(b=>b.haustiefState.rows.A=[]);assert.equal(a.personalThrows.throughs.counts.A,1);
 const archived=M.personalArchive(a.personalThrows);assert.equal(archived.throughs.counts.A,1);assert(!('excluded' in archived.throughs));
 change(b=>b.currentEveningStartedAt='2026-12-28T19:00:00Z');assert.deepEqual(copy(a.personalThrows.throughs.counts),{});assert.equal(archived.throughs.counts.A,1);
});
test('existing physical histories are never backfilled into the new metric, and an unassigned team throw never invents a player',()=>{
 const c=fixture(),M=c.KCEveningCounters,a=root();a.haustiefState.rows.A=[{value:0,gameValue:0,physicalThrow:{kind:'durchgeworfen',pins:0}}];a.personalThrows.rows=[{name:'A',gutters:0,nines:0,wreaths:0,throws:1,pins:0}];const snapshot=copy(a),b=copy(a);b.haustiefState.rows.A.push({value:0,gameValue:0,physicalThrow:{kind:'durchgeworfen',pins:0}});M.transition(a,b,['haustief']);assert.deepEqual(a,snapshot);assert.equal(b.personalThrows.throughs.counts.A,1);
 const next=copy(b);next.tannenbaumState={id:'team',active:true,history:[{id:'throw',number:0,specialType:'durchgeworfen',physicalThrow:{kind:'durchgeworfen',pins:0}}]};M.transition(b,next,['haustief','tannenbaum']);
 const {total:beforeTotal,...beforePlayers}=b.personalThrows.throughs;
 const {total:afterTotal,...afterPlayers}=next.personalThrows.throughs;
 assert.deepEqual(afterPlayers,beforePlayers);
 assert.equal(beforeTotal,1);
 assert.equal(afterTotal,2);
});
test('TV personal table adds the through column and total while legacy values remain explicitly unrecorded',()=>{
 const c=fixture(),a=root();a.personalThrows.rows=[{name:'A',gutters:1,nines:1,wreaths:1,throws:5,pins:21}];a.personalThrows.throughs={schema:1,counts:{A:2,B:1}};c.KCPersonalThrowsView.tv(a.personalThrows,a.persons);
 const doc=c.document,heads=[...doc.querySelectorAll('thead th')].map(x=>x.textContent);assert.deepEqual(heads,['Spieler','9er','Kränze','Durchgeworfen','Pins']);assert.equal(doc.querySelector('tbody tr').children[3].textContent,'2');assert.equal(doc.querySelector('tfoot tr').children[3].textContent,'3');
 delete a.personalThrows.throughs;c.KCPersonalThrowsView.tv(a.personalThrows,a.persons);assert.equal(doc.querySelector('tbody tr').children[3].textContent,'—');assert.equal(doc.querySelector('tfoot tr').children[3].textContent,'—');assert.match(doc.querySelector('[data-personal-metric="throughs"]').getAttribute('title'),/V338/);
});

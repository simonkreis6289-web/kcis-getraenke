const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {parseHTML}=require('linkedom');
const read=f=>fs.readFileSync(f,'utf8');
const copy=x=>JSON.parse(JSON.stringify(x));
const c={};c.window=c;vm.createContext(c);
const modules=['js/game-player-rows.js','js/evening-counters.js','js/games/club-games-core.js','js/games/additional-core.js','js/games/expansion-core.js','js/games/extra-core.js','js/games/additional-view.js','js/games/expansion-view.js','js/game-results.js','js/game-fine-policy.js','js/shared-sync-core.js'];
for(const f of modules)vm.runInContext(read(f),c);
const core=c.KCExtraGames,exp=c.KCExpansionGames;
const people=['A','B','C','D','E','F'].map((name,i)=>({name,present:i!==4,tisch:i%2?'T1':'T2'}));
const eveningStartedAt='2026-12-04T18:00:00Z';
const catalog=['Gosse','9er','Kranz','Durchgeworfen','1. Verlierer','2. Verlierer','3. Verlierer'].map((label,i)=>({label,key:'s'+i}));
function fixture(key,config={},players=['A','B'],fields={}){
 const ctx={people,eveningStartedAt,now:'2026-12-04T19:00:00Z',seatingOrder:['B','D','E','','','','','','A','C','F'],catalog,club:'Test'};
 let state=core.empty(key),seq=0,request;
 function send(action,fields={}){
  request={action,gameKey:key,gameId:'indgame_v356',opId:'ind_v356_'+(++seq),expectedRevision:state.revision,...fields};
  const before=state;state=core.command(before,request,ctx).state;
  return core.effects(before,state,request,ctx);
 }
 send('start',{players,config:{...exp.defaults(key),...config},...fields});
 return {get s(){return state;},ctx,send,throw:(kind,pins)=>send('throw',{kind,pins}),pins:pins=>send('throw',{kind:'pins',pins}),choose:(value,cow)=>send('choose',{value,cow}),undo:()=>send('undo'),announce:target=>send('announce',{target}),reload:()=>{state=copy(state);},repeat:()=>core.command(state,request,ctx)};
}
const physical=g=>copy(c.KCEveningCounters.throws(g.s.gameKey,g.s));
const rankings=g=>copy(g.s.rankingGroups).map(x=>x.names);
function firestoreSafe(value,parentArray=false){
 if(Array.isArray(value)){assert(!parentArray);value.forEach(item=>firestoreSafe(item,true));}
 else if(value&&typeof value==='object')Object.values(value).forEach(item=>firestoreSafe(item));
 else assert.notEqual(value,undefined);
}
test('fixed sides derive from actual seats, ignore the old manual payload and survive seat changes and undo',()=>{
 for(const key of ['viergewinnt','kuhstall']){
  const g=fixture(key,{},['A','B','C','D'],{teams:[{names:['A','B']},{names:['C','D']}]});
  assert.deepEqual(copy(g.s.participantTeams),{T1:['A','C'],T2:['B','D']});
  assert(!Object.values(g.s.participantTeams).flat().includes('E')); // absent but seated
  assert(!Object.values(g.s.participantTeams).flat().includes('F')); // present but not playing
  assert.throws(()=>fixture(key,{},['A','E']),/aktive Kegler/);
  g.throw('miss');g.ctx.seatingOrder.reverse();g.reload();g.undo();
  assert.deepEqual(copy(g.s.participantTeams),{T1:['A','C'],T2:['B','D']});
 }
 const free=fixture('tresor',{},['A','B','C','D'],{pairs:[{names:['A','D']},{names:['B','C']}]});
 assert.deepEqual(copy(free.s.teams.map(t=>t.players)),[['A','D'],['B','C']]);
});
test('stock stakes accept decimal points, all-in includes cents, and undo keeps the selected stake',()=>{
 const g=fixture('boerse',{startCapital:118.5,rounds:2});
 for(const invalid of [-2,0,1,118.501,118.51,'24'])assert.throws(()=>g.send('stake',{stake:invalid}),/Einsatz/);
 assert.equal(exp.parseStake('118,5'),118.5);
 assert.equal(exp.quickStake(g.s,25),29.63);
 assert.equal(exp.quickStake(g.s,100),118.5);
 vm.runInContext(read('js/wurf-core.js'),c);
 const turn={key:'boerse',state:g.s,name:'A'};
 assert.equal(c.KCWurf.actionFields(turn,{action:'stake',fields:{stake:118.5}}).stake,118.5);
 assert.throws(()=>c.KCWurf.actionFields(turn,{action:'stake',fields:{stake:118.501}}),/ungültig/);
 g.send('stake',{stake:117.5});const effect=g.throw('gosse');
 assert.equal(effect.added[0].type,'gosse');assert.equal(g.s.scores.A,1);
 g.send('stake',{stake:25.13});g.pins(4);assert.equal(core.current(g.s),'A');
 assert.equal(g.s.round,2);assert.equal(physical(g).length,2);
 assert(exp.stakeValid(g.s,1));
 const fraction=fixture('boerse',{startCapital:1.99});assert(exp.stakeValid(fraction.s,1.99));
 g.undo();assert.equal(g.s.stake,25.13);
});
test('custom stock rates remain in the app, the TV uses its compact table and only the recorded event animates once',()=>{
 const rates={...exp.defaults('boerse').rates,1:-30,8:77.5,kranz:0};
 const g=fixture('boerse',{rates});
 for(const dashboard of [false,true]){
  const render=()=>parseHTML(c.renderExpansionGameBoard(g.s,{dashboard})).document;
  const before=render();
  if(dashboard){assert.equal(before.querySelector('[data-exp-rate]'),null);assert.equal(before.querySelectorAll('.exp-stock-table thead th').length,2);}
  else{
   assert.equal(before.querySelector('[data-exp-rate="1"]').textContent,'1−30 %');
   assert.equal(before.querySelector('[data-exp-rate="8"]').textContent,'8+77,5 %');
   assert(before.querySelector('[data-exp-rate="kranz"]').classList.contains('exp-neutral'));
  }
  assert(!before.querySelector('.exp-person.is-current'));
 }
 const stake={stake:20};g.send('stake',stake);
 const first=parseHTML(c.renderExpansionGameBoard(g.s)).document;c.animateExpansionBoard(first,g.s);
 g.pins(8);
 const next=parseHTML(c.renderExpansionGameBoard(g.s)).document;c.animateExpansionBoard(next,g.s);
 assert(next.querySelector('[data-exp-rate="8"]').classList.contains('exp-impact'));
 const hydration=parseHTML(c.renderExpansionGameBoard(g.s)).document;c.animateExpansionBoard(hydration,g.s);
 assert(!hydration.querySelector('[data-exp-rate="8"]').classList.contains('exp-impact'));
});
test('Plate adds one missing number on Gosse and skips blank plates until the current round ends',()=>{
 const g=fixture('platteputzen',{startNumbers:[5]});g.pins(4);g.throw('miss');g.pins(4);const gut=g.throw('gosse');
 assert.equal(gut.added[0].type,'gosse');assert.deepEqual(copy(g.s.plates.A.numbers),[5]);
 assert.deepEqual(copy(g.s.pending.options).map(option=>option.value),[1,2,3,4,6,7,8,9]);
 assert.throws(()=>g.choose(5),/verfügbare/);
 assert.throws(()=>g.pins(6),/ausstehende Auswahl/);
 const app=parseHTML(c.renderExpansionGameBoard(g.s)).document;
 const tv=parseHTML(c.renderExpansionGameBoard(g.s,{dashboard:true})).document;
 assert.deepEqual([...app.querySelectorAll('.exp-plate-choice button')].map(button=>Number(button.textContent)),[1,2,3,4,6,7,8,9]);
 assert.equal(tv.querySelector('.exp-plate-choice'),null);
 vm.runInContext(read('js/wurf-core.js'),c);
 const follow=c.KCWurf.followUp({key:'platteputzen',state:g.s});
 assert.equal(follow.label,'Gosse: Fehlende Zahl hinzufügen');
 assert.deepEqual(copy(follow.options).map(option=>option.fields.value),[1,2,3,4,6,7,8,9]);
 g.reload();assert.equal(g.choose(7).added.length,0);assert.deepEqual(copy(g.s.plates.B.numbers),[5,7]);
 const wreath=g.throw('kranz');assert.equal(wreath.added[0].type,'kranz');assert(g.s.pending);
 assert.throws(()=>g.choose(6),/verfügbare/);g.reload();assert.equal(g.choose(5).added.length,0);
 assert(!g.s.finished);assert.equal(g.s.plateCutoff,4);
 g.pins(5);assert(!g.s.finished);assert.equal(core.current(g.s),'B');assert.equal(g.s.plates.A.throws,3);
 g.pins(7);assert(g.s.finished);assert.deepEqual(rankings(g),[['A','B']]);assert.equal(physical(g).length,7);
 g.undo();assert(!g.s.finished);assert.equal(g.s.plates.B.throws,3);
 g.undo();g.undo();assert(g.s.pending);
 assert.equal(g.undo().removed.length,1);assert.equal(physical(g).length,4);
});

test('Plate allows another missing number if all ordinary throw numbers are open',()=>{
 const g=fixture('platteputzen',{startNumbers:[1,2,3,4,5,6,7,8,9]});
 g.throw('gosse');
 assert.deepEqual(copy(g.s.pending.options),[{value:10}]);
 assert.equal(g.choose(10).added.length,0);
 assert.equal(g.s.plates.A.numbers.at(-1),10);
});

test('Plate supports a round limit, selectable loser charges, custom pairs and shared ranks',()=>{
 const rank=fixture('platteputzen',{rounds:1,throwsPerRound:1,startNumbers:[5,6]});rank.pins(5);const end=rank.pins(8);
 assert(rank.s.finished);assert.deepEqual(copy(end.changes),[{personName:'B',key:'s4',delta:1}]);
 const pairs=fixture('platteputzen',{mode:'pairs',rounds:1,valuation:'unit',unitCents:20},['A','B','C'],{pairs:[{names:['A','C']},{names:['B']}]});
 assert.equal(core.current(pairs.s),'A');pairs.pins(5);pairs.pins(4);assert.equal(core.current(pairs.s),'C');pairs.pins(6);
 const paid=pairs.pins(8);assert.equal(paid.changes.length,0);assert.deepEqual(copy(paid.moneyAdded.map(b=>[b.personName,b.amountCents])),[['A',20],['C',20],['B',100]]);
 const tie=fixture('platteputzen',{rounds:1,throwsPerRound:1,startNumbers:[5],tiebreak:true},['A','B','C']);
 tie.pins(5);tie.pins(5);tie.pins(1);assert(tie.s.finished);assert(!tie.s.tie);assert.deepEqual(rankings(tie),[['A','B'],['C']]);firestoreSafe(tie.s);

});
test('Cows share 123 regular points, consume duplicate fives individually and book one physical joker throw',()=>{
 const g=fixture('kuhstall',{nineJoker:true,wreathJoker:true},['A','B','C','D']);
 assert.deepEqual(copy(g.s.cows.map(cow=>cow.numbers.reduce((a,b)=>a+b))),[41,41,41]);
 assert.equal(g.s.totalMilk,123);assert.equal(g.pins(5).added.length,0);assert.equal(g.s.pending.options.length,3);
 g.choose(5,1);assert.equal(g.s.cows[1].numbers.filter(n=>n===5).length,1);assert.equal(g.s.scores.T1,5);
 const nine=g.pins(9);assert.equal(nine.added[0].type,'9er');assert.equal(g.s.pending.options.length,24);
 assert.throws(()=>g.choose(9,1),/verfügbare/);g.choose(5,1);assert.equal(g.s.cows[1].numbers.filter(n=>n===5).length,0);
 assert.equal(core.current(g.s),'C');const kranz=g.throw('kranz');assert.equal(kranz.added[0].type,'kranz');g.reload();g.choose(8,0);
 assert.equal(physical(g).length,3);assert.equal(g.s.scores.T1,13);assert(g.repeat().repeat);
 g.undo();assert(g.s.pending);assert.equal(g.s.scores.T1,5);assert.equal(physical(g).length,3);
 g.undo();assert(!g.s.pending);assert.equal(physical(g).length,2);
});
test('Milk bonus, automatic exact cow, unavailable numbers, throw limit and money split are consistent',()=>{
 const bonus=fixture('kuhstall',{cowCount:1,cowNumbers:[5,8],bonus:10});
 bonus.pins(9);bonus.pins(5);bonus.pins(5);assert.equal(bonus.s.scores.T1,0);assert(!bonus.s.pending);bonus.throw('kranz');assert(bonus.s.finished);assert.equal(bonus.s.scores.T2,23);
 assert.equal(bonus.s.history.at(-1).milkChange.bonus,10);
 const cash=fixture('kuhstall',{cowCount:1,cowNumbers:[1,5,5],maxThrows:1,valuation:'unit',unitCents:13},['A','B','C','D']);
 cash.pins(5);const paid=cash.throw('miss');assert(cash.s.finished);assert.deepEqual(copy(paid.moneyAdded.map(x=>[x.personName,x.amountCents])),[['B',39],['D',39]]);
 assert.equal(paid.changes.filter(x=>x.key==='s4').length,0);
 const drinks=fixture('kuhstall',{cowCount:1,cowNumbers:[1],valuation:'drinks'});drinks.pins(1);
 assert.deepEqual(copy(drinks.s.drinkLoserTeams),['T2']);assert.deepEqual(copy(drinks.s.finishPenalties),[]);
});
test('Forecast locks after the first throw, grades both directions and records only the chosen valuation',()=>{
 for(const valuation of ['rank','unit']){
  const g=fixture('ansagen',{rounds:1,valuation,unitCents:11},['A','B','C']);
  assert.throws(()=>g.pins(5),/Ansage/);g.announce(18);g.pins(5);assert.throws(()=>g.announce(15),/ersten Wurf/);g.pins(6);g.pins(7);
  g.announce(18);g.pins(5);g.pins(5);g.pins(6);
  g.announce(18);g.pins(7);g.pins(7);const finished=g.pins(8);
  assert.deepEqual(copy(g.s.scores),{A:0,B:2,C:4});assert.equal(physical(g).length,9);
  assert.deepEqual(copy(finished.moneyAdded.map(x=>x.amountCents)),valuation==='unit'?[22,44]:[]);
  assert.equal(finished.changes.length,valuation==='rank'?2:0);
  assert.deepEqual(copy(c.KCGameResults.build('ansagen',g.s,{catalog}).counterCharges).length,valuation==='rank'?2:0);
  assert(c.renderExpansionGameBoard(g.s,{dashboard:true}).includes('exp-forecast-marks'));
  g.undo();assert(g.s.active);assert.equal(g.s.forecasts.C.target,18);assert.equal(g.s.forecasts.C.total,14);
 }
});
test('Forecast gutter 0/9/pending and configurable wreath remain separate from physical statistics',()=>{
 for(const gutter of ['0','9','choose']){
  const g=fixture('ansagen',{rounds:2,gutter,kranzValue:12});g.announce(21);
  const penalty=g.throw('gosse');assert.equal(penalty.added[0].type,'gosse');
  if(gutter==='choose'){assert(g.s.pending);g.reload();assert.equal(g.choose(9).added.length,0);g.undo();assert(g.s.pending);g.choose(9);}
  g.throw('kranz');g.throw('miss');
  assert.equal(g.s.rows.A[0].total,gutter==='0'?12:21);assert.equal(physical(g).reduce((n,r)=>n+r.nines,0),0);
  assert.equal(physical(g).reduce((n,r)=>n+r.pins,0),8);assert.equal(physical(g).length,3);
  assert.equal(g.s.round,1);g.announce(0);for(let i=0;i<3;i++)g.throw('miss');assert.equal(g.s.round,2);
 }
});
test('the plate table marks the next member of a pair after a complete turn rotation',()=>{
 const g=fixture('platteputzen',{mode:'pairs',rounds:2,throwsPerRound:2},['A','B','C','D','F']);
 g.throw('miss');g.throw('miss');g.throw('miss');
 const board=parseHTML(c.renderExpansionGameBoard(g.s)).document;
 const row=board.querySelector('.exp-plate-table tbody tr:first-child');
 assert.deepEqual([...row.querySelectorAll('[data-dashboard-player]')].map(el=>el.textContent),['A','B']);
 assert.equal(row.querySelector('[aria-current=true] [data-dashboard-player]').textContent,'B');
});
test('Kuhstall breaks classic ties with equally many throws even when the last cow is empty',()=>{
 const g=fixture('kuhstall',{cowCount:1,cowNumbers:[5,5],maxThrows:1,bonus:0,loserRanks:[2,3],tiebreak:false});
 g.pins(5);g.pins(5);
 assert.equal(g.s.phase,'tiebreak');assert.equal(g.s.cows[0].numbers.length,0);
 g.pins(6);assert(!g.s.finished);g.pins(6);assert.equal(g.s.tie.round,2);
 g.pins(4);const finish=g.pins(7);
 assert.deepEqual(copy(g.s.scores),{T1:5,T2:5});
 assert.deepEqual(copy(finish.changes),[{personName:'A',key:'s4',delta:1}]);
 assert.equal(physical(g).length,6);
 g.undo();assert(!g.s.finished);assert.deepEqual(copy(g.s.tie.points),[4]);
});
test('Kuhstall cash charges the remaining total once across the losing team and carries no ranking fine',()=>{
 const g=fixture('kuhstall',{cowCount:1,cowNumbers:[1,5,5],maxThrows:1,valuation:'unit',unitCents:13},['A','B','C','D']);
 g.pins(1);const paid=g.pins(2);
 assert.equal(paid.moneyAdded.reduce((total,x)=>total+x.amountCents,0),130);
 assert.deepEqual(copy(paid.moneyAdded.map(x=>x.personName)),['B','D']);
 assert.deepEqual(copy(paid.changes),[]);
 const tie=fixture('kuhstall',{maxThrows:1,valuation:'unit',tiebreak:true});tie.pins(9);tie.pins(9);
 assert(tie.s.draw);assert.equal(tie.s.bookings.length,0);
});
test('Milk targets spread across the card, keep their positions and use the live group colors',()=>{
 const g=fixture('kuhstall',{colors:['#ffffff','#ffffff']});
 const render=()=>parseHTML(c.renderExpansionGameBoard(g.s,{dashboard:true,teamColor:id=>id==='T1'?'#2563eb':'#2a9d8f'})).document;
 const before=render(),positions=[...before.querySelectorAll('[data-exp-cow="0"] [data-chip]')].map(el=>[el.dataset.chip,el.getAttribute('style')]);
 assert.equal(positions.length,9);assert.equal(new Set(positions.map(([,pos])=>pos)).size,9);
 assert(!before.querySelector('.exp-person.is-current'));
 assert.match(before.querySelector('[data-exp-milk="T1"]').getAttribute('style'),/#2563eb/);
 g.pins(5);g.choose(5,0);
 for(const el of render().querySelectorAll('[data-exp-cow="0"] [data-chip]'))assert.equal(el.getAttribute('style'),new Map(positions).get(el.dataset.chip));
});
test('Platte zeigt in App und TV den nächsten Werfer oben und rotiert die Wurfreihenfolge',()=>{
 const g=fixture('platteputzen',{},['A','B','C','D']);
 const rows=dashboard=>[...parseHTML(c.renderExpansionGameBoard(g.s,{dashboard})).document.querySelectorAll('.exp-plate-table tbody tr')].map(tr=>tr.dataset.expRow);
 assert.deepEqual(rows(false),['A','B','C','D']);
 g.pins(5);g.pins(2);
 assert.deepEqual(rows(false),['C','D','A','B']);
 assert.deepEqual(rows(true),rows(false));
 const view=parseHTML(c.renderExpansionGameBoard(g.s,{dashboard:true})).document;
 assert.equal(view.querySelector('.exp-plate-table tbody tr.is-current').dataset.expRow,'C');
 assert.deepEqual([...view.querySelectorAll('.exp-plate-throws')].map(cell=>cell.textContent),['0','0','1','1']);
 assert.equal(view.querySelector('.exp-plate-throws small'),null);
 g.undo();assert.deepEqual(rows(true),['B','C','D','A']);
});
test('Platte can charge the face value of standing numbers instead of their count',()=>{
 for(const [standing,fee] of [[[3],30],[[5],50],[[3,5],80]]){
  const g=fixture('platteputzen',{startNumbers:standing,rounds:1,throwsPerRound:1,valuation:'value',unitCents:10});
  g.throw('miss');const end=g.throw('miss');
  assert(g.s.finished);
  assert.deepEqual(copy(end.moneyAdded.map(({amountCents})=>amountCents)),[fee,fee]);
  assert(!end.changes.some(x=>x.key==='s4'));
  assert(g.repeat().repeat);
  assert.equal(g.undo().moneyRemoved.length,2);
 }
 const count=fixture('platteputzen',{startNumbers:[3,5],rounds:1,throwsPerRound:1,valuation:'unit',unitCents:10});
 count.throw('miss');assert.equal(count.throw('miss').moneyAdded[0].amountCents,20);
});
test('Ansagen marks the current row without giving the player name a separate frame',()=>{
 const g=fixture('ansagen');
 for(const dashboard of [false,true]){
  const board=parseHTML(c.renderExpansionGameBoard(g.s,{dashboard})).document;
  const row=board.querySelector('.exp-forecast-table tbody tr.is-current');
  assert.equal(row.dataset.expRow,'A');
  assert.equal(row.querySelector('.exp-person[aria-current=true] [data-dashboard-player]').textContent,'A');
  assert(!board.querySelector('.exp-person.is-current'));
 }
});
test('Ansagen follows throwing order and uses the shared animation hooks in app and dashboard',()=>{
 const g=fixture('ansagen',{rounds:2,throwsPerRound:1},['A','B','C','D']);
 g.announce(1);g.pins(1);g.announce(5);g.pins(3);
 for(const dashboard of [false,true]){
  const board=parseHTML(c.renderExpansionGameBoard(g.s,{dashboard})).document;
  const rows=board.querySelector('tbody[data-player-rows=ansagen]');
  assert.equal(rows.dataset.playerTurn,'4');
  assert.deepEqual([...rows.children].map(r=>r.dataset.playerRow),['C','D','A','B']);
  assert(rows.firstElementChild.classList.contains('is-current'));
 }
 g.undo();
 const board=parseHTML(c.renderExpansionGameBoard(g.s)).document;
 assert.equal(board.querySelector('tbody[data-player-rows=ansagen] tr:first-child').dataset.playerRow,'B');
});
test('Ansagen ends with shared losing ranks or settles strokes directly when players tie',()=>{
 for(const valuation of ['rank','unit']){
  const g=fixture('ansagen',{rounds:1,throwsPerRound:1,tiebreak:true,valuation},['A','B','C','D','F']);
  let end;
  for(const amount of [0,2,4,7,7]){
   g.announce(amount);end=g.pins(1);
  }
  assert(g.s.finished);
  assert(!g.s.tie);
  assert.deepEqual(copy(g.s.scores),{A:1,B:1,C:3,D:6,F:6});
  assert.deepEqual(copy(g.s.loserGroups),valuation==='rank'?[{rank:1,names:['D','F']},{rank:2,names:['C']}]:[]);
  assert.deepEqual(copy(end.moneyAdded.map(b=>b.amountCents)),valuation==='unit'?[10,10,30,60,60]:[]);
 }
 const tied=fixture('ansagen',{rounds:1,throwsPerRound:1,tiebreak:true});
 tied.announce(1);tied.pins(1);tied.announce(1);tied.pins(1);
 assert(tied.s.finished);assert.deepEqual(copy(tied.s.winners),['A','B']);
});

test('individual player labels use the stored accent, an avatar and one starter flag',()=>{
 const context={window:null};context.window=context;vm.createContext(context);
 for(const file of ['js/player-colors.js','js/game-overview.js','js/game-player-rows.js'])vm.runInContext(read(file),context);
 const {document}=parseHTML('<table><tbody'+context.KCPlayerRows.group('boerse',{players:['A','B'],startPlayers:['B','A']})+'>'+
  '<tr data-player-row="A"><th><span class="kc-avatar-image" aria-hidden="true"></span>A</th><td>118,5</td></tr><tr data-player-row="B"><th>B</th><td>3</td></tr></tbody></table>');
 context.document=document;
 const table=document.querySelector('table');
 context.KCPlayerRows.styleSoloRows(table,[{name:'B',playerColor:'#123456'}]);
 context.KCPlayerRows.styleSoloRows(table,[{name:'B',playerColor:'#123456'}]);
 assert.equal(table.querySelectorAll('.solo-player-label').length,2);
 assert.equal(table.querySelectorAll('.solo-player-avatar').length,1);
 assert.equal(table.querySelectorAll('.kc-avatar-image').length,1);
 assert.equal(table.querySelectorAll('.player-start-marker').length,1);
 assert.equal(table.querySelector('[data-player-row="B"] th').style.getPropertyValue('--solo-player-color'),'#123456');
 assert(table.querySelector('[data-player-row="B"] th .player-start-marker'));
 assert.equal(table.querySelector('[data-player-row="A"] td').textContent,'118,5');
});

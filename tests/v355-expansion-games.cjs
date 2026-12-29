const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(f,'utf8'),plain=x=>JSON.parse(JSON.stringify(x));
const c={};c.window=c;vm.createContext(c);
for(const file of ['js/evening-counters.js','js/kranz-policy.js','js/games/club-games-core.js','js/games/expansion-core.js','js/games/extra-core.js','js/games/expansion-view.js','js/games/extra-view.js','js/game-results.js','js/game-fine-policy.js','js/game-overview.js','js/team-drink-games.js','js/shared-sync-core.js'])vm.runInContext(read(file),c);
const M=c.KCExtraGames,G=c.KCExpansionGames;
const people=['A','B','C','D','E','F','G'].map((name,i)=>({name,present:true,tisch:i%2?'T2':'T1'})),catalog=['Gosse','9er','Kranz','Durchgeworfen','1. Verlierer','2. Verlierer','3. Verlierer'].map((label,i)=>({label,key:'s'+i}));
const ctx={people,catalog,seatingOrder:['B','D','F','','','','','','A','C','E','G'],now:'2026-12-03T19:00:00Z',eveningStartedAt:'2026-12-03T18:00:00Z',club:'fixture',groups:{T1:{name:'Wand'},T2:{name:'TV'}}};
function game(key,opts={},names=['A','B','C','D'],start={}){
 let s=M.empty(key),seq=0,lastRequest,old,lastEffect;
 const api={get s(){return s;},get request(){return lastRequest;},setState(value){s=plain(value);},run(action,fields={}){lastRequest={action,gameKey:key,gameId:'indgame_expansion',opId:'ind_e'+(++seq),expectedRevision:s.revision,...fields};old=s;const result=M.command(s,lastRequest,ctx);s=result.state;lastEffect=M.effects(old,s,lastRequest,ctx);return lastEffect;},roll(kind,pins){return api.run('throw',{kind,pins});},stake(n){return api.run('stake',{stake:n});},place(column){return api.run('place',{column});},repeat(){const result=M.command(s,lastRequest,ctx);assert(result.repeat);assert.deepEqual(plain(result.state),plain(s));return result;}};
 api.run('start',{players:names,config:{...G.defaults(key),...opts},...start});return api;
}
function physical(s){return c.KCEveningCounters.entries(s.gameKey,s).map(x=>plain(x[1]));}
function noNestedArrays(x,parentArray=false){if(Array.isArray(x)){assert(!parentArray,'Firestore cannot persist nested arrays');x.forEach(v=>noNestedArrays(v,true));}else if(x&&typeof x==='object')Object.values(x).forEach(v=>noNestedArrays(v,false));}
for(const [kind,pins,delta] of [['gosse',0,-20],['miss',0,-20],...[[1,-10],[2,-10],[3,-10],[4,0],[5,0],[6,5],[7,10],[8,20],[9,40]].map(([p,d])=>['pins',p,d]),['kranz',8,60]])test('Börse physical result '+kind+' '+pins,()=>{
 const g=game('boerse');assert.throws(()=>g.roll(kind,pins),/Einsatz/);g.stake(20);const e=g.roll(kind,pins);assert.equal(g.s.scores.A,100+delta);assert.equal(g.s.rows.A[0].delta,delta);assert.equal(M.current(g.s),'B');assert.equal(g.s.bookings.length,0);assert.equal(physical(g.s).length,1);assert.equal(physical(g.s)[0].pins,kind==='kranz'?8:pins);assert.equal(e.added.length,['gosse','miss','kranz'].includes(kind)||pins===9?1:0);g.repeat();const undone=g.run('undo');assert.equal(g.s.scores.A,100);assert.equal(g.s.stake,20);assert.equal(physical(g.s).length,0);assert.equal(undone.removed.length,e.added.length);noNestedArrays(g.s);
});
test('Börse stake boundaries, bankrupt seats, final round, ties and selected losers',()=>{
 const g=game('boerse',{rounds:2,maxStake:40,minStake:10},['A','B','C']);assert.throws(()=>g.stake(41),/Einsatz/);assert.throws(()=>g.stake(.1),/Einsatz/);g.stake(40);g.roll('miss');g.stake(40);g.roll('pins',1);g.stake(40);g.roll('pins',9);g.stake(40);g.roll('pins',4);g.stake(40);g.roll('pins',4);g.stake(40);const end=g.roll('pins',4);assert(g.s.finished);assert.deepEqual(plain(g.s.winners),['C']);assert.deepEqual(plain(g.s.loserGroups),[{rank:1,names:['A']},{rank:2,names:['B']}]);assert.equal(end.changes.length,2);g.run('undo');assert(g.s.active);assert.equal(g.s.finishPenalties.length,0);
 const bankrupt=game('boerse',{rounds:2},['A','B','C']);for(let i=0;i<3;i++){bankrupt.stake(100);bankrupt.roll(i===1?'pins':'miss',4);}assert.equal(bankrupt.s.round,2);assert.equal(M.current(bankrupt.s),'B');bankrupt.stake(100);bankrupt.roll('pins',5);assert(bankrupt.s.finished);assert.deepEqual(plain(bankrupt.s.loserGroups),[{rank:1,names:['A','C']}]);
 const tied=game('boerse',{rounds:1},['A','B']);for(let i=0;i<2;i++){tied.stake(10);tied.roll('pins',4);}assert.deepEqual(plain(tied.s.winners),['A','B']);assert.equal(tied.s.loserGroups.length,0);
 const selected=game('boerse',{rounds:1,loserRanks:[2]},['A','B','C']);for(const pins of [1,4,9]){selected.stake(20);selected.roll('pins',pins);}assert.deepEqual(plain(selected.s.loserGroups),[{rank:2,names:['B']}]);
 const remainder=game('boerse',{startCapital:1.75},['A','B']);
 assert(remainder.s.active);
 assert.throws(()=>remainder.stake(1.74),/Einsatz/);
 for(const name of ['A','B']){
  assert.equal(M.current(remainder.s),name);
  remainder.stake(1.75);remainder.roll('miss');
 }
 assert(remainder.s.finished);
 assert.equal(physical(remainder.s).length,2);
});
test('Börse rates and decimal gains have deterministic rounding',()=>{const g=game('boerse',{rates:{...G.defaults('boerse').rates,6:33.33}});g.stake(10);g.roll('pins',6);assert.equal(g.s.scores.A,103.33);g.run('undo');g.roll('pins',6);assert.equal(g.s.scores.A,103.33);assert(!G.validSettings('boerse',{...G.defaults('boerse'),rates:{miss:-101}}));});
test('Börse draft shortcuts and prediction use the actual rule, and round history reflects undo without writing',()=>{
 const {parseHTML}=require('linkedom'),{document}=parseHTML('<html><body><input id="exp-stake"><div id="boerse-board"></div></body></html>');
 const g=game('boerse',{startCapital:150.25,minStake:2,maxStake:100,rates:{...G.defaults('boerse').rates,6:33.33}},['A','B']);
 const writes=[],u={document,KCExpansionGames:G,indGet:()=>g.s,indBusy:{},indPending:{},indAction:(...args)=>writes.push(args)};
 vm.createContext(u);vm.runInContext(read('js/games/expansion-ui.js'),u);
 function paint(){const board=document.getElementById('boerse-board');board.innerHTML=c.renderExtraGameBoard(g.s,{dashboard:false});return board;}
 let board=paint(),input=document.getElementById('exp-stake');input.value='2';
 u.expansionSelectStake(25);assert.equal(input.value,'25');u.expansionStepStake(50);assert.equal(input.value,'75');u.expansionStepStake(50);assert.equal(input.value,'100');u.expansionStepStake(-50);assert.equal(input.value,'50');u.expansionStepStake(-50);assert.equal(input.value,'2');u.expansionSelectStake(1000);assert.equal(input.value,'2');
 u.expansionSelectStake(25);assert.match(board.querySelector('.stock-preview-status').textContent,/noch nicht bestätigt/);
 assert.equal(board.querySelector('[data-exp-rate="6"] .stock-rate-preview').textContent,'+8,33 → 158,58');
 assert.equal(writes.length,0);assert.equal(g.s.stake,null);
 u.expansionStake();assert.equal(writes.length,1);assert.equal(writes[0][2].stake,25);
 for(const [kind,pins] of [['gosse',0],['miss',0],...Array.from({length:9},(_,i)=>['pins',i+1]),['kranz',8]]){
  const scenario=game('boerse',{startCapital:150.25,rates:{...G.defaults('boerse').rates,6:33.33}},['A','B']);scenario.stake(25.15);
  const rate=scenario.s.config.rates[kind==='pins'?pins:kind],prediction=u.expansionStockOutcome(scenario.s.scores.A,scenario.s.stake,rate);scenario.roll(kind,pins);assert.equal(prediction.total,scenario.s.scores.A);assert.equal(prediction.delta,scenario.s.rows.A[0].delta);
 }
 g.stake(25);g.roll('pins',6);g.stake(10);g.roll('pins',7);g.stake(50);g.roll('pins',1);board=paint();
 let a=board.querySelector('[data-exp-row="A"]');assert.deepEqual([...a.querySelectorAll('.stock-value-cell')].map(n=>n.textContent),['150,25','158,58','133,58']);assert.deepEqual([...a.querySelectorAll('.stock-throw-stake')].map(n=>n.textContent),['25','50']);assert.deepEqual([...a.querySelectorAll('.stock-throw-pins')].map(n=>n.textContent),['6','1']);
 let tv=parseHTML(c.renderExtraGameBoard(g.s,{dashboard:true})).document;let last=tv.querySelector('[data-exp-row="A"]');assert.equal(last.querySelector('.stock-before').textContent,'158,58');assert.equal(last.querySelector('.stock-after').textContent,'133,58');assert.equal(last.querySelector('.stock-throw-stake').textContent,'50');assert.equal(last.querySelector('.stock-throw-pins').textContent,'1');assert.equal(last.querySelectorAll('.stock-throw-cell').length,1);
 g.run('undo');board=paint();a=board.querySelector('[data-exp-row="A"]');assert.deepEqual([...a.querySelectorAll('.stock-value-cell')].map(n=>n.textContent),['150,25','158,58','—']);assert.equal(board.querySelectorAll('.stock-history-heading').length,2);
 tv=parseHTML(c.renderExtraGameBoard(g.s,{dashboard:true})).document;last=tv.querySelector('[data-exp-row="A"]');assert.equal(last.querySelector('.stock-before').textContent,'158,58');assert.equal(last.querySelector('.stock-after').textContent,'—');assert.equal(last.querySelector('.stock-throw-stake').textContent,'50');assert.equal(last.querySelector('.stock-throw-pins').textContent,'—');
 input.value='999';u.expansionPreviewStock(g.s,input,board);assert.match(board.querySelector('.stock-preview-status').textContent,/gültigen Einsatz/);
});
for(const [kind,pins] of [['miss',0],['gosse',0],...Array.from({length:9},(_,i)=>['pins',i+1]),['kranz',8]])test('Vier gewinnt physical result '+kind+' '+pins,()=>{
 const g=game('viergewinnt'),e=g.roll(kind,pins);assert.equal(physical(g.s).length,1);assert.equal(physical(g.s)[0].pins,pins);const count=g.s.grid.flatMap(r=>r.cells).filter(Boolean).length;
 if(kind==='pins'&&pins<=7){assert.equal(count,1);assert.equal(g.s.grid[5].cells[pins-1],'T1');assert.equal(M.current(g.s),'B');}
 else if(['miss','gosse'].includes(kind)){assert.equal(count,0);assert.equal(M.current(g.s),'B');}
 else {assert.equal(count,0);assert.equal(g.s.pending.remaining,kind==='kranz'?2:1);assert.throws(()=>g.roll('pins',1),/ausstehenden/);g.place(0);if(kind==='kranz'){assert.equal(g.s.pending.remaining,1);g.place(1);}assert.equal(physical(g.s).length,1);assert.equal(M.current(g.s),pins===9?'A':'B');if(pins===9){g.roll('pins',2);assert.equal(physical(g.s).length,2);assert.equal(M.current(g.s),'B');}}
 assert.equal(e.added.length,['miss','gosse','kranz'].includes(kind)||pins===9?1:0);g.repeat();noNestedArrays(g.s);
});
test('Vier gewinnt rotates members, supports full-column policies and undoes pending placement separately',()=>{
 const g=game('viergewinnt');for(let i=0;i<6;i++)g.roll('pins',1);assert.equal(M.current(g.s),'C');g.roll('pins',1);assert.equal(g.s.grid.flatMap(r=>r.cells).filter(Boolean).length,6);assert.equal(M.current(g.s),'D');g.run('undo');assert.equal(M.current(g.s),'C');
 const free=game('viergewinnt',{fullColumn:'free'});for(let i=0;i<6;i++)free.roll('pins',1);free.roll('pins',1);assert(free.s.pending);assert.throws(()=>free.place(0),/freie Spalte/);free.place(1);assert(!free.s.pending);free.run('undo');assert(free.s.pending);assert.equal(physical(free.s).length,7);free.run('undo');assert(!free.s.pending);assert.equal(physical(free.s).length,6);
 const wreath=game('viergewinnt');const effects=wreath.roll('kranz');wreath.place(0);wreath.place(1);assert.equal(physical(wreath.s).length,1);wreath.run('undo');assert.equal(wreath.s.pending.remaining,1);wreath.run('undo');assert.equal(wreath.s.pending.remaining,2);const undo=wreath.run('undo');assert.equal(undo.removed.length,effects.added.length);assert.equal(physical(wreath.s).length,0);
});
test('Vier gewinnt ends immediately after first Kranz stone; amount/rank/drink bookings and undo are exact',()=>{
 for(const valuation of ['rank','amount','drinks']){
  const g=game('viergewinnt',{valuation,penaltyCents:125});for(let i=1;i<=3;i++){g.roll('pins',i);g.roll('gosse');}g.roll('kranz');const finish=g.place(3);assert(g.s.finished);assert.equal(g.s.pending,null);assert.equal(g.s.winCells.length,4);assert.deepEqual(plain(g.s.winners),['T1']);assert.equal(finish.changes.length,valuation==='rank'?2:0);assert.equal(finish.moneyAdded.length,valuation==='amount'?2:0);if(valuation==='amount')assert.equal(finish.moneyAdded[0].amountCents,125);g.repeat();noNestedArrays(g.s);
  const report=c.KCGameResults.build('viergewinnt',g.s,{catalog,server:true});assert.deepEqual(plain(report.winnerNames),['A','C']);assert(report.results.every(x=>!x.result.includes('undefined')));assert.equal(c.KCGameFinePolicy.counterRows(report,catalog).length,valuation==='rank'?2:0);
  if(valuation==='drinks'){const teams=c.KCTeamDrinkGames.teams({key:'viergewinnt',category:'sides'},g.s,people,x=>x);assert.equal(teams.length,1);assert.deepEqual(plain(teams[0].members.map(p=>p.name)),['B','D']);}
  const undo=g.run('undo');assert(g.s.active);assert.equal(g.s.pending.remaining,2);assert.equal(g.s.winCells.length,0);assert.equal(undo.moneyRemoved.length,valuation==='amount'?2:0);assert.equal(undo.changes.length,valuation==='rank'?2:0);
 }
});
test('Vier gewinnt detects all four directions and draws without losing team charges',()=>{
 for(const [dy,dx] of [[1,0],[0,1],[1,1],[1,-1]]){const grid=Array.from({length:6},()=>({cells:Array(7).fill('')}));for(let i=0;i<4;i++)grid[i*dy].cells[dx<0?6+i*dx:i*dx]='T1';assert.equal(G.win(grid,dy*3,dx<0?6+dx*3:dx*3).length,4);}
 const g=game('viergewinnt');g.s.grid=Array.from({length:6},(_,r)=>({cells:Array.from({length:7},(_,col)=>((r+Math.floor(col/2))%2?'T2':'T1'))}));g.s.grid[0].cells[6]='';g.s.index=1;g.roll('pins',7);assert(g.s.finished);assert(g.s.draw);assert.equal(g.s.loserGroups.length,0);assert.equal(g.s.bookings.length,0);assert.equal(g.s.finishPenalties.length,0);
});
test('Vier gewinnt configurable specials and unequal seated teams survive restore/undo',()=>{
 const g=game('viergewinnt',{eight:'none',nine:'none',extraNine:false,wreathStones:1},['A','B','C','D','E'],{teams:[{names:['B','C','D','E']},{names:['A']}]});g.roll('pins',8);assert(!g.s.pending);assert.equal(M.current(g.s),'B');g.roll('pins',9);assert.equal(M.current(g.s),'C');g.roll('kranz');assert.equal(g.s.pending.remaining,1);g.setState(JSON.parse(JSON.stringify(g.s)));g.place(6);assert.equal(M.current(g.s),'D');g.run('undo');assert.equal(g.s.teams[0].players.length,3);assert.equal(g.s.pending.remaining,1);noNestedArrays(g.s);
});
for(const [kind,pins,hit] of [['miss',0,false],['gosse',0,false],...Array.from({length:9},(_,i)=>['pins',i+1,i+1===3||i+1===9]),['kranz',8,true]])test('Tresor physical result '+kind+' '+pins,()=>{
 const g=game('tresor',{digits:2},['A','B','C'],{codes:[{digits:[3,7]},{digits:[3,7]}]}),effect=g.roll(kind,pins);assert.equal(g.s.teams[0].progress,hit?1:0);assert.equal(g.s.teams[0].throws,1);assert.equal(M.current(g.s),'C');assert.equal(physical(g.s).length,1);assert.equal(physical(g.s)[0].pins,pins);assert.equal(effect.added.length,['miss','gosse','kranz'].includes(kind)||pins===9?1:0);const codes=plain(g.s.startCodes);g.run('undo');assert.deepEqual(plain(g.s.startCodes),codes);assert.equal(g.s.teams[0].progress,0);assert.equal(physical(g.s).length,0);noNestedArrays(g.s);
});
test('Tresor joker toggles, odd teams, finish ordering, selected loser teams and consistent undo',()=>{
 const g=game('tresor',{digits:1,nineJoker:false,wreathJoker:false},['A','B','C','D','E','F','G'],{codes:Array.from({length:4},()=>({digits:[9]}))});g.roll('kranz');assert.equal(g.s.teams[0].progress,0);g.roll('pins',9);assert.equal(g.s.teams[1].place,1);g.roll('pins',9);assert.equal(g.s.teams[2].place,2);g.roll('miss');assert.equal(M.current(g.s),'B');const end=g.roll('pins',9);assert(g.s.finished);assert.deepEqual(plain(g.s.winners),['safe2']);assert.deepEqual(plain(g.s.teamLoserGroups),[{rank:1,teamIds:['safe4']},{rank:2,teamIds:['safe1']},{rank:3,teamIds:['safe3']}]);assert.equal(end.changes.filter(x=>['s4','s5','s6'].includes(x.key)).length,5);const before=plain(g.s.startCodes);g.run('undo');assert(g.s.active);assert.deepEqual(plain(g.s.startCodes),before);assert.equal(M.current(g.s),'B');assert.equal(g.s.finishPenalties.length,0);
});
test('Tresor winner-only progress ties, exact code replay, individual codes and amounts/drinks',()=>{
 const pairs=[{names:['A','B']},{names:['C','D']},{names:['E','F']}];
 const g=game('tresor',{digits:1,end:'winner'},['A','B','C','D','E','F'],{pairs,codes:pairs.map(()=>({digits:[3]}))});g.roll('pins',3);assert(g.s.finished);assert.deepEqual(plain(g.s.teamLoserGroups),[{rank:1,teamIds:['safe2','safe3']}]);
 const different=game('tresor',{commonCode:false});assert.notDeepEqual(plain(different.s.teams[0].code),plain(different.s.teams[1].code));const codes=plain(different.s.startCodes);different.roll('gosse');different.run('undo');assert.deepEqual(plain(different.s.startCodes),codes);
 for(const valuation of ['amount','drinks']){const f=game('tresor',{valuation,digits:1},['A','B','C']);const e=f.roll('kranz');assert(f.s.finished);assert.equal(e.moneyAdded.length,valuation==='amount'?1:0);if(valuation==='drinks'){const teams=c.KCTeamDrinkGames.teams({key:'tresor',category:'pairs'},f.s,people,x=>x);assert.equal(teams.length,1);assert.deepEqual(plain(teams[0].members.map(p=>p.name)),['C']);}f.run('undo');assert(f.s.active);assert.equal(f.s.bookings.length,0);}
 assert.throws(()=>game('tresor',{},['A','B']),/Mindestens zwei/);
});
test('all new states use central managed sync, safe persistence, conflict checks and complete view markup',()=>{
 const {parseHTML}=require('linkedom');
 for(const key of G.keys){const g=game(key);if(key==='boerse')g.stake(24);g.roll('kranz');const snapshot=plain(g.s);g.setState(snapshot);noNestedArrays(c.KCSharedCore.normalizeGameData(g.s));assert(c.KCSharedCore.games.includes(key));
  assert.throws(()=>M.command(g.s,{...g.request,opId:'ind_other',expectedRevision:0},ctx),/inzwischen/);
  for(const dashboard of [false,true]){const html=c.renderExtraGameBoard(g.s,{dashboard}),d=parseHTML(html).document;assert(d.querySelector('.exp-board'));assert(!html.includes('undefined'));if(key==='viergewinnt'){assert.equal(d.querySelectorAll('.exp-slot').length,42);assert.equal(d.querySelectorAll('.exp-columns button:not(:disabled)').length,dashboard?0:7);}if(key==='boerse'){assert.equal(d.querySelectorAll('.exp-stock-table thead th').length,dashboard?4:2+Math.min(g.s.round,g.s.config.rounds));assert.equal(!!d.querySelector('.exp-stock-chart'),dashboard);assert(!d.querySelector('.exp-capital-bar'));}if(key==='tresor')assert.equal(d.querySelectorAll('.exp-safe').length,2);}
 }
});
function appFixture(){
 const {parseHTML}=require('linkedom'),path=require('node:path'),read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),copy=x=>x===undefined?undefined:plain(x);
 const source=read('tests/v215-shared-sync.cjs'),factory=source.slice(source.indexOf('function database('),source.indexOf("test('two devices increment"))+source.slice(source.indexOf('function fullApp('),source.indexOf("test('the complete app boots")).replace('KC_TABLET_MODE:false','KC_TABLET_MODE:true');
 const evening=ctx.eveningStartedAt,rootPath='clubs/club/state/current',personPath=name=>'clubs/club/livePersons/'+name.toLowerCase();
 const {database,initial,fullApp}=new Function('read','copy','assert','vm','parseHTML','require','evening','rootPath','personPath',factory+';return {database,initial,fullApp};')(read,copy,assert,vm,parseHTML,require,evening,rootPath,personPath);
 const seed=initial(),template=plain(seed.persons[0]);seed.persons=people.slice(0,5).map(p=>({...template,...p,strafen:Object.fromEntries(catalog.map(x=>[x.key,0]))}));seed.STRAFEN=catalog;seed.strafPrices=Object.fromEntries(catalog.map(x=>[x.key,1]));seed.seatingOrder=['A','C','E','','','','','','B','D'];seed.historySentinel={id:'old-evening',value:42};
 const db=database({[rootPath]:seed});return {db,fullApp,rootPath};
}
test('real tablet app: all games start, keypad and Fast Buttons survive, pending placement restores after reload, undo updates central throws and receipts',{timeout:120000},async()=>{
 const {db,fullApp}=appFixture();let a=fullApp(db);await a.select();
 for(const key of G.keys){
  a.c.showSideTab('spiele',key);assert(!a.document.getElementById('tab-'+key).classList.contains('hidden'));assert(a.document.getElementById('game-property-'+key));await a.c.indStart(key);assert(a.c.indGet(key).active,key);
  assert(a.document.querySelector('#tab-'+key+' .game-input-panel .game-pinpad'),key+' central keypad');
  if(key==='boerse')await a.c.indAction(key,'stake',{stake:24});
  await a.c.indAction(key,'throw',{kind:'kranz'});assert(await a.c.KCSharedSync.waitForUpload(),key+' '+JSON.stringify(a.c.KCTabletSync.diagnostics()));const state=db.root()[key+'State'];assert.equal(state.history.filter(e=>e.action==='throw').length,1);assert.equal(state.history.at(-1).physicalThrow.pins,8);assert.equal(db.root().eveningCounters.wreaths,key==='boerse'?1:2);
  if(key==='viergewinnt'){
   assert.equal(state.pending.remaining,2);const b=fullApp(db);await b.select();assert.equal(b.c.indGet(key).pending.remaining,2);b.c.showSideTab('spiele',key);assert.equal(b.document.querySelectorAll('#viergewinnt-board .exp-columns button:not(:disabled)').length,7);
   await b.c.indAction(key,'place',{column:0});await b.c.indAction(key,'place',{column:1});assert(await b.c.KCSharedSync.waitForUpload());assert.equal(db.root().eveningCounters.wreaths,2);assert.equal(db.root()[key+'State'].history.filter(e=>e.action==='throw').length,1);
   await b.c.indAction(key,'undo');assert.equal(b.c.indGet(key).pending.remaining,1);await b.c.indAction(key,'undo');assert.equal(b.c.indGet(key).pending.remaining,2);await b.c.indAction(key,'undo');assert(await b.c.KCSharedSync.waitForUpload());assert.equal(db.root().eveningCounters.wreaths,1);a=b;
  }
  assert.deepEqual(db.root().historySentinel,{id:'old-evening',value:42});noNestedArrays(db.root());
 }
 assert.equal(db.root().eveningCounters.throws,2);assert.equal(db.root().personalThrows.rows.find(p=>p.name==='A').wreaths,2);
 const lines=[...db.data.values()].filter(d=>d.kind==='evening-log-page').flatMap(d=>d.entries).flatMap(e=>e.lines);assert(lines.some(l=>l.game==='boerse'));assert(lines.some(l=>l.game==='viergewinnt'&&l.kind==='correction'));assert(lines.some(l=>l.game==='tresor'));
});
test('real tablet transactions: completed game, retry, PDF input, cap and undo stay consistent',{timeout:120000},async()=>{
 const {db,fullApp}=appFixture(),a=fullApp(db);await a.select();a.run("extraGameSettings.boerse={...KCExtraGames.defaults('boerse'),rounds:1}");await a.c.indStart('boerse');
 const request=a.run("({action:'throw',gameKey:'boerse',gameId:indGet('boerse').id,expectedRevision:0,opId:'ind_invalid',kind:'pins',pins:9,eveningStartedAt:currentEveningStartedAt})");assert.equal(a.c.indGet('boerse').config.rounds,1);
 for(const pins of [1,4,6,8,9]){await a.c.indAction('boerse','stake',{stake:20});await a.c.indAction('boerse','throw',{kind:'pins',pins});}
 assert(await a.c.KCSharedSync.waitForUpload());assert(a.c.indGet('boerse').finished);const root=db.root(),result=root.strafenHistory.find(e=>e.gameKey==='boerse');assert(result);assert(result.configSnapshot);assert.equal(result.counterCharges.length,3);assert.equal(root.individualGameLedger.length,0);assert(root.persons.every(p=>p.strafTotal<=30));
 const state=plain(root.boerseState),last=state.history.at(-1),repeat={...request,action:'throw',gameId:state.id,expectedRevision:state.revision-1,opId:last.id,kind:'pins',pins:9};
 // The request is already confirmed; retrying it must not write a second result or physical throw.
 const again=await a.c.firestoreApi.transactIndividualGame('club',repeat);assert(again.repeat);assert(await a.c.KCSharedSync.waitForUpload());assert.equal(db.root().strafenHistory.filter(e=>e.gameKey==='boerse').length,1);assert.equal(db.root().eveningCounters.throws,5);
 const b=fullApp(db);await b.select();assert(b.c.indGet('boerse').finished);await b.c.indAction('boerse','undo');assert(await b.c.KCSharedSync.waitForUpload());assert.equal(db.root().strafenHistory.filter(e=>e.gameKey==='boerse').length,0);assert.equal(db.root().eveningCounters.throws,4);assert.equal(db.root().persons.reduce((n,p)=>n+(p.strafen.s4||0)+(p.strafen.s5||0)+(p.strafen.s6||0),0),0);
});

test('new rules, live dashboard renderer, avatars and manual selector work for each extension',()=>{
 const {parseHTML}=require('linkedom'),source=read('tests/v185-regression.cjs'),a=source.indexOf('function context(html){'),b=source.indexOf('async function settle(',a),dashboard=new Function('read','vm','parseHTML','assert','require','let sequence=0;'+source.slice(a,b)+';return dashboard;')(read,vm,parseHTML,assert,require);
 for(const key of G.keys){const g=game(key),root={currentEveningStartedAt:ctx.eveningStartedAt,persons:people,dashboardActiveGame:key,[key+'State']:plain(g.s)},d=dashboard({root:()=>root,subscribe:(_,cb)=>{cb(root);return ()=>{};}});
  for(const file of ['js/evening-counters.js','js/games/club-games-core.js','js/games/expansion-core.js','js/games/expansion-view.js','js/games/extra-core.js','js/games/extra-view.js','js/game-overview.js']){vm.runInContext(read(file),d.c);Object.assign(d.c,d.c.window);}
  Object.defineProperty(d.document.getElementById('game-select'),'value',{value:key,writable:true});d.c.window.dashboardTest.connect('club','Fixture');const body=d.document.getElementById('game-body');assert(body.querySelector('.exp-board'),key);assert(body.querySelector('.seat-avatar'),key);assert(!body.textContent.includes('[object'));assert(d.document.querySelector('#game-select option[value="'+key+'"]'));
  const rules=d.c.window.KCGameRules.content(key,g.s.config);assert(!/undefined|NaN|Latten/.test(rules));assert(rules.length>400);
 }
});
test('new fixed team penalties respect 30 euro cap and frozen default-off / explicit OnTop without duplicate PDF counter amounts',()=>{
 for(const onTop of [false,true]){const g=game('viergewinnt',{valuation:'amount',penaltyCents:4000},['A','B','C','D'],{onTop});for(let i=1;i<=3;i++){g.roll('pins',i);g.roll('pins',7);}g.roll('pins',4);assert(g.s.finished);const report=c.KCGameResults.build('viergewinnt',g.s,{catalog});assert.deepEqual(plain(report.counterCharges),[]);const ledger=g.s.bookings.map(b=>({...b,gameFineFrozen:true})),root={currentEveningStartedAt:ctx.eveningStartedAt,individualGameLedger:ledger,STRAFEN:catalog,strafPrices:{},STRAFEN_LIMIT:30,strafenHistory:[report]};const p={name:'B',present:true,strafen:{},freeStrafen:[],gameFineBase:{otherNormalCents:0,otherTopCents:0,kingCents:0}};assert.equal(c.KCGameFinePolicy.applyTotals([p],root)[0].strafTotal,onTop?40:30);assert.equal(c.KCGameFinePolicy.charges(p,root).length,1);}
});

test('new placement/stake log receipts name actions and reverse placement without inventing a throw',()=>{
 vm.runInContext(read('js/evening-logbook.js'),c);const g=game('viergewinnt');const root=s=>({currentEveningStartedAt:ctx.eveningStartedAt,viergewinntState:plain(s),persons:people});g.roll('kranz');const before=root(g.s);g.place(3);const after=root(g.s),lines=c.KCEveningLogbook.lines(before,after);assert(lines.some(l=>l.text.includes('Spalte 4 gesetzt')));assert(!lines.some(l=>l.kind==='throw'));g.run('undo');const undo=c.KCEveningLogbook.lines(after,root(g.s));assert(undo.some(l=>l.text.includes('Aktion zurückgenommen')));assert(!undo.some(l=>l.kind==='throw'));
});
test('tablet outbox retains pending Kranz placements offline, reload uploads exactly one actual throw',{timeout:120000},async()=>{
 const {db,fullApp}=appFixture(),a=fullApp(db);await a.select();await a.c.indStart('viergewinnt');assert(await a.c.KCSharedSync.waitForUpload());db.fail(true);await a.c.indAction('viergewinnt','throw',{kind:'kranz'});await a.c.indAction('viergewinnt','place',{column:2});assert.equal(await a.c.KCSharedSync.waitForUpload(),false);assert.equal(a.c.indGet('viergewinnt').pending.remaining,1);const local=plain(a.c.indGet('viergewinnt'));db.fail(false);const b=fullApp(db);for(const [k,v] of a.storage)b.storage.set(k,v);await b.select();assert(await b.c.KCSharedSync.waitForUpload());assert.equal(b.c.indGet('viergewinnt').pending.remaining,1);assert.deepEqual(plain(b.c.indGet('viergewinnt').grid),local.grid);assert.equal(db.root().eveningCounters.throws,1);assert.equal(db.root().eveningCounters.wreaths,1);await b.c.indAction('viergewinnt','place',{column:3});assert(await b.c.KCSharedSync.waitForUpload());assert.equal(db.root().eveningCounters.throws,1);assert.equal(db.root().viergewinntState.pending,null);noNestedArrays(db.root());
});

test('V356 tablet actions propagate through shared state to a live dashboard and pending choices survive reload',{timeout:120000},async()=>{
 const {parseHTML}=require('linkedom'),src=read('tests/v185-regression.cjs');
 const dashboard=new Function('read','vm','parseHTML','assert','require','let sequence=0;'+src.slice(src.indexOf('function context(html){'),src.indexOf('async function settle('))+';return dashboard;')(read,vm,parseHTML,assert,require);
 const {db,fullApp}=appFixture(),app=fullApp(db);await app.select();
 let receive;
 const tv=dashboard({root:db.root,subscribe:(_,cb)=>{receive=cb;cb(db.root());return ()=>{};}});
 for(const file of ['js/evening-counters.js','js/games/club-games-core.js','js/games/additional-core.js','js/games/expansion-core.js','js/games/additional-view.js','js/games/expansion-view.js','js/games/extra-core.js','js/games/extra-view.js','js/game-overview.js']){
  vm.runInContext(read(file),tv.c);Object.assign(tv.c,tv.c.window);
 }
 const picker=tv.document.getElementById('game-select');
 Object.defineProperty(picker,'value',{value:'auto',writable:true});tv.c.window.dashboardTest.connect('club','Fixture');
 async function send(a,key,action,fields){
  await a.c.indAction(key,action,fields);assert(await a.c.KCSharedSync.waitForUpload());receive(db.root());
 }
 for(const key of ['platteputzen','kuhstall','ansagen']){
  app.c.showSideTab('spiele',key);
  assert(!app.document.getElementById('tab-'+key).classList.contains('hidden'));
  assert(app.document.getElementById('game-property-'+key));
  if(key==='kuhstall')assert(!app.document.querySelector('#kuhstall-setup select'));
  await app.c.indStart(key);assert(app.c.indGet(key).active,key);
  assert(await app.c.KCSharedSync.waitForUpload());picker.value=key;receive(db.root());
  assert(tv.document.querySelector('#game-body .exp-'+key),key);
  assert(app.document.querySelector('#tab-'+key+' .game-pinpad'),key);
  if(key==='ansagen'){
   assert([...app.document.querySelectorAll('#tab-ansagen .game-pinpad button')].every(b=>b.disabled));
   await send(app,key,'announce',{target:25});assert.match(tv.document.querySelector('.exp-forecast-hero').textContent,/Ansage 25/);
   await send(app,key,'throw',{kind:'kranz'});assert.match(tv.document.querySelector('.exp-forecast-hero').textContent,/8 Holz/);
  }else{
   await send(app,key,'throw',key==='platteputzen'?{kind:'kranz'}:{kind:'pins',pins:5});
   assert(tv.document.querySelector('.exp-'+key+' .is-choice'));
   const reopened=fullApp(db);await reopened.select();
   assert.deepEqual(plain(reopened.c.indGet(key).pending),plain(db.root()[key+'State'].pending));
   assert(reopened.document.querySelector('#'+key+'-board button.is-choice'));
   const count=db.root().eveningCounters.throws,option=app.c.indGet(key).pending.options[0];
   await send(app,key,'choose',option);
   assert.equal(db.root().eveningCounters.throws,count);
   assert(!tv.document.querySelector('.exp-'+key+' .is-choice'));
   await send(app,key,'undo');assert(tv.document.querySelector('.exp-'+key+' .is-choice'));
  }
  noNestedArrays(db.root());
 }
 assert.equal(db.root().eveningCounters.throws,3);
 assert.equal(db.root().eveningCounters.wreaths,2);
});

test('Börse TV overtake hint calculates strict rounded minimum, respects limits and disappears on confirmation',()=>{
 const {parseHTML}=require('linkedom'),g=game('boerse',{},['A','B','C']);
 const tv=()=>parseHTML(c.renderExtraGameBoard(g.s,{dashboard:true})).document;
 const snapshot=JSON.stringify(g.s);
 assert(tv().querySelector('.stock-overtake'));
 assert.equal(tv().querySelector('[data-stock-target="B"] [data-stock-overtake-rate="25"]').textContent,'2');
 assert.equal(JSON.stringify(g.s),snapshot,'hint is read-only');
 assert(!parseHTML(c.renderExtraGameBoard(g.s)).document.querySelector('.stock-overtake'));
 g.stake(50);assert(!tv().querySelector('.stock-overtake'));
 g.roll('pins',7);assert(tv().querySelector('.stock-overtake'));
 assert.equal(g.s.scores.A,125);assert.equal(M.current(g.s),'B');
 assert.equal(c.stockOvertakeMinimum(g.s,125,25),null);
 assert.equal(c.stockOvertakeMinimum(g.s,125,50),50.01);
 assert.equal(c.stockOvertakeMinimum(g.s,125,100),25.01);
 assert.equal(tv().querySelector('[data-stock-target="A"] [data-stock-overtake-rate="50"]').textContent,'50,01');
 g.stake(50.01);assert(!tv().querySelector('.stock-overtake'));g.roll('pins',7);assert.equal(g.s.scores.B,125.01);
 g.run('undo');assert(!tv().querySelector('.stock-overtake'));g.run('undo');assert(tv().querySelector('.stock-overtake'));
 const state=plain(g.s);state.config.maxStake=10;assert.equal(c.stockOvertakeMinimum(state,125,50),null);
 state.config.maxStake=0;state.scores.B=100;state.config.minStake=.01;assert.equal(c.stockOvertakeMinimum(state,100,.01),50);
 state.scores.B=125;state.scores.A=100;state.scores.C=90;g.setState(state);assert.match(tv().querySelector('.stock-overtake').textContent,/Du führst/);
});

test('V431 stock TV: retain the last result until the next stake is confirmed, then rotate after the throw',()=>{
 const {parseHTML}=require('linkedom'),g=game('boerse',{},['A','B','C']);
 const previous=c.KCPlayerRows;
 vm.runInContext(read('js/game-player-rows.js'),c);
 try{
  const tv=()=>parseHTML(c.renderExtraGameBoard(g.s,{dashboard:true})).document;
  const values=(doc,name)=>{const row=doc.querySelector('[data-exp-row="'+name+'"]');return ['.stock-before','.stock-throw-stake','.stock-throw-pins','.stock-after'].map(sel=>row.querySelector(sel)?.textContent||'—');};
  const order=doc=>[...doc.querySelectorAll('.stock-last-throw tbody tr')].map(row=>row.dataset.expRow);
  let d=tv();assert(d.querySelector('.stock-overtake'));assert.deepEqual(values(d,'A'),['—','—','—','100']);
  g.stake(20);d=tv();assert(!d.querySelector('.stock-overtake'));assert.deepEqual(values(d,'A'),['100','20','—','—']);
  g.roll('pins',7);d=tv();assert.deepEqual(order(d),['B','C','A']);assert.deepEqual(values(d,'A'),['100','20','7','110']);assert(d.querySelector('.stock-overtake'));
  g.stake(10);g.roll('pins',4);g.stake(10);g.roll('pins',4);d=tv();
  assert.deepEqual(order(d),['A','B','C']);assert(d.querySelector('.stock-overtake'));assert.deepEqual(values(d,'A'),['100','20','7','110']);
  g.stake(30);d=tv();assert(!d.querySelector('.stock-overtake'));assert.deepEqual(values(d,'A'),['110','30','—','—']);
  g.roll('pins',8);d=tv();assert.deepEqual(order(d),['B','C','A']);assert.deepEqual(values(d,'A'),['110','30','8','140']);
  g.run('undo');d=tv();assert.deepEqual(values(d,'A'),['110','30','—','—']);
  g.run('undo');d=tv();assert(d.querySelector('.stock-overtake'));assert.deepEqual(values(d,'A'),['100','20','7','110']);
 }finally{if(previous)c.KCPlayerRows=previous;else delete c.KCPlayerRows;}
});

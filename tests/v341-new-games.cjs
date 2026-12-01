const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c={};c.window=c;vm.createContext(c);for(const file of ['js/evening-counters.js','js/kranz-policy.js','js/games/club-games-core.js','js/games/extra-core.js'])vm.runInContext(fs.readFileSync(file,'utf8'),c);
const M=c.KCExtraGames,G=c.KCClubGames,plain=x=>JSON.parse(JSON.stringify(x)),people=['A','B','C','D'].map(name=>({name,present:true})),catalog=['Gosse','9er','Kranz','Durchgeworfen','1. Verlierer','2. Verlierer','3. Verlierer'].map((label,i)=>({label,key:'s'+i})),ctx={people,catalog,now:'2026-12-01T10:00:00Z',eveningStartedAt:'2026-12-01T09:00:00Z',club:'test'};
function game(key,opts={},names=['A','B'],pairs){let s=M.empty(key),seq=0;function run(action,fields={}){const prev=s,req={action,gameKey:key,gameId:'indgame_test',opId:'ind_'+(++seq),expectedRevision:s.revision,...fields};s=M.command(s,req,ctx).state;return M.effects(prev,s,req,ctx);}run('start',{players:names,config:{...G.defaults(key),...opts},...(pairs?{pairs}:{})});return {get s(){return s;},run,throw:(kind,pins)=>run('throw',{kind,pins}),knock:knocked=>run('throw',{kind:'pins',knocked})};}
test('Hektik penalties 4/3/2/1 and neutral miss, reset after cleared rack, undo',()=>{
 const g=game('hektik');
 for(let n=0;n<4;n++){for(let i=0;i<n;i++)g.knock([i+1]);const effect=g.throw('vorbei');assert.equal(effect.changes.length,0);assert.equal(g.s.hektikRounds.A[n],4-n);assert.equal(g.s.standing.length,9);if(n===0){g.run('undo');assert.equal(g.s.hektikThrows,0);g.throw('vorbei');}for(let i=0;i<4;i++)g.knock([i+1]);}
 assert(g.s.finished);assert.equal(g.s.scores.A,10);assert.equal(g.s.scores.B,0);
 const rack=game('hektik');rack.knock([1,2,3,4,5]);rack.knock([6,7,8,9]);assert.equal(rack.s.standing.length,9);assert.equal(rack.s.hektikThrows,2);assert.equal(rack.s.history.at(-1).physicalThrow.kind,'pins');
 assert.equal(rack.throw('kranz').added[0].type,'kranz');assert.equal(rack.s.standing.length,1);assert.throws(()=>rack.knock([1]),/markieren/);rack.knock([5]);assert.equal(rack.s.scores.A,0);
});
test('Hektik optional pin tiebreak; true 9er only for nine pins in one throw',()=>{
 const g=game('hektik',{rounds:1,pinTie:true});const e=g.knock([1,2,3,4,5,6,7,8,9]);assert.equal(e.added[0].type,'9er');g.throw('vorbei');g.knock([1]);g.throw('vorbei');assert.deepEqual(plain(g.s.winners),['B']);assert.deepEqual(plain(g.s.loserGroups),[{rank:1,names:['A']}]);
});
test('Böse Sieben paths, negative, complete round, tied winners and cents',()=>{
 for(const [x,path] of [[7,[7,-1]],[17,[17,9]],[35,[35,27,19]],[57,[57,49,41]],[70,[70]]])assert.deepEqual(plain(G.sevenPath(x)),path);
 const g=game('boesesieben',{valuation:'difference',pointCents:10});g.throw('pins',7);assert.equal(g.s.scores.A,-1);g.throw('pins',9);let safety=0;while(!g.s.finished&&safety++<100){g.throw('pins',9);}assert(g.s.finished);assert.equal(g.s.history.at(-1).name,'B');assert.equal(g.s.loserGroups.length,0);const max=Math.max(...Object.values(g.s.scores));for(const b of g.s.bookings)assert.equal(b.amountCents,(max-g.s.scores[b.personName])*10);
});
test('Las Vegas chronological values, required throws, halving, team sort, undo and physical attribution',()=>{
 const g=game('lasvegas',{rounds:2},['A','B','C','D'],[{names:['A','B']},{names:['C','D']}]);
 assert.throws(()=>g.run('secure'),/Pflicht/);g.throw('pins',6);assert.equal(M.current(g.s),'B');g.throw('pins',5);g.throw('pins',5);assert.equal(g.s.roundValue,55);g.run('secure');assert.equal(g.s.scores.A,55);g.throw('pins',9);g.throw('pins',9);g.run('secure');assert.equal(g.s.round,2);assert.equal(g.s.pairs[0].names[0],'C');g.throw('pins',1);g.throw('pins',8);assert.equal(g.s.scores.C,40);assert.equal(g.s.history.at(-1).physicalThrow.pins,8);g.run('undo');assert.equal(g.s.scores.C,81);assert.equal(g.s.series.length,1);
});
test('Las Vegas automatically secures after ten and ranks teams',()=>{
 const g=game('lasvegas',{rounds:1},['A','B','C','D']);for(let i=0;i<10;i++)g.throw('pins',2);assert.equal(g.s.scores.A,1024);g.throw('pins',1);g.throw('pins',1);g.run('secure');assert(g.s.finished);assert.deepEqual(plain(g.s.winners),['A','B']);assert.deepEqual(plain(g.s.loserGroups),[{rank:1,names:['C','D']}]);
});
test('dashboard renders new boards, strike marks, calculation and team member labels',()=>{
 for(const file of ['js/games/club-games-view.js','js/games/extra-view.js'])vm.runInContext(fs.readFileSync(file,'utf8'),c);
 const h=game('hektik');h.throw('vorbei');let html=c.renderExtraGameBoard(h.s,{dashboard:true});assert.match(html,/hektik-tally/);assert.match(html,/4 Strafstriche/);assert.match(html,/Kegel stehen/);
 const b=game('boesesieben');b.throw('pins',7);html=c.renderExtraGameBoard(b.s,{dashboard:true});assert.match(html,/7 → -1/);
 const l=game('lasvegas',{rounds:2},['A','B','C','D']);l.throw('pins',6);l.throw('pins',5);l.throw('pins',5);html=c.renderExtraGameBoard(l.s,{dashboard:true});assert.match(html,/11 × 5 = 55/);assert.match(html,/55 Punkte/);
});
test('new games are selectable in the real app and shared transactions persist played throws',{timeout:120000},async()=>{
 const {parseHTML}=require('linkedom'),path=require('node:path'),read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),copy=x=>x===undefined?undefined:plain(x);
 const source=read('tests/v215-shared-sync.cjs'),factory=source.slice(source.indexOf('function database('),source.indexOf("test('two devices increment"))+source.slice(source.indexOf('function fullApp('),source.indexOf("test('the complete app boots")).replace('KC_TABLET_MODE:false','KC_TABLET_MODE:true');
 const evening=ctx.eveningStartedAt,rootPath='clubs/club/state/current',personPath=name=>'clubs/club/livePersons/'+name.toLowerCase();
 const {database,initial,fullApp}=new Function('read','copy','assert','vm','parseHTML','require','evening','rootPath','personPath',factory+';return {database,initial,fullApp};')(read,copy,assert,vm,parseHTML,require,evening,rootPath,personPath);
 const seed=initial();seed.persons.push({...seed.persons[0],name:'C'},{...seed.persons[1],name:'D'});seed.STRAFEN=catalog;seed.strafPrices=Object.fromEntries(catalog.map(x=>[x.key,1]));seed.persons.forEach(p=>p.strafen=Object.fromEntries(catalog.map(x=>[x.key,0])));
 const db=database({[rootPath]:seed}),a=fullApp(db);await a.select();
 for(const key of ['hektik','boesesieben','lasvegas']){
  a.c.showSideTab('spiele',key);assert(!a.document.getElementById('tab-'+key).classList.contains('hidden'));
  await a.c.indStart(key);assert(a.c.indGet(key).active,key);assert(a.document.querySelector('#tab-'+key+' .game-input-panel'),key);
  await a.c.indAction(key,'throw',key==='hektik'?{kind:'pins',knocked:[1]}:{kind:'pins',pins:5});
  assert(await a.c.KCSharedSync.waitForUpload());assert.equal(db.root()[key+'State'].history.length,1,key);assert.equal(db.root()[key+'State'].history[0].physicalThrow.pins,key==='hektik'?1:5);
 }
});
test('Las Vegas starts with a single complete pair for testing, never a singleton',()=>{
 const g=game('lasvegas',{rounds:1},['A','B']);assert(g.s.active);assert.equal(g.s.pairs.length,1);g.throw('pins',5);g.throw('pins',5);g.run('secure');assert(g.s.finished);assert.equal(g.s.scores.A,25);assert.throws(()=>game('lasvegas',{},['A','B','C']),/Zweierteams/);
});
test('Las Vegas setup lets an odd roster select a full pair without changing attendance',()=>{
 const roster=['A','B','C'].map(name=>({name,present:true}));
 const x={ACTIVE_CLUB:'Club',currentEveningStartedAt:'today',getActivePlayersForSoloGame:()=>roster,indGet:()=>null,renderIndividualGame:()=>{}};x.window=x;vm.createContext(x);
 vm.runInContext(fs.readFileSync('js/games/start-setup.js','utf8'),x);
 assert.deepEqual(plain(x.gameSetupNames('lasvegas')),['A','B','C']);x.gameSetupVegasPlayer(2,false);
 assert.deepEqual(plain(x.gameSetupNames('lasvegas')),['A','B']);assert.deepEqual(plain(x.gameSetupTeams('lasvegas')),[['A','B']]);assert.equal(roster[2].present,true);
 x.gameSetupVegasPlayer(2,true);assert.equal(x.gameSetupNames('lasvegas').length,3);
});

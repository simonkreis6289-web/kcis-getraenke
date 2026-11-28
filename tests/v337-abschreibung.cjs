const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{parseHTML}=require('linkedom');
const read=p=>fs.readFileSync(p,'utf8'),copy=v=>JSON.parse(JSON.stringify(v));
const src=read('tests/v275-club-games.cjs'),fixture=new Function('require','__dirname',src.slice(0,src.indexOf("test('legacy Abschreibung"))+';return {game,c,g,core};');
function make(){return fixture(require,__dirname);}
test('new Abschreibung runs to one survivor, charges each eliminated player, skips zeros and undoes the final elimination completely',()=>{
 const {game,g}=make(),f=game('abschreibung',{startPoints:9,playToLast:true,lastPlace:4,selfPins:[9],placeCents:50},['A','B','C','D']);
 const a=f.roll('pins',9);assert.equal(a.moneyAdded[0].amountCents,200);assert.equal(a.moneyAdded[0].personName,'A');assert(f.s.active);assert(!f.s.finished);assert.equal(g.current(f.s),'B');
 const b=f.roll('pins',9);assert.equal(b.moneyAdded[0].amountCents,150);assert(f.s.active);assert.equal(g.current(f.s),'C');
 const last=f.roll('pins',9);assert.equal(last.moneyAdded[0].amountCents,100);assert(f.s.finished);assert.deepEqual(copy(f.s.winners),['D']);assert.deepEqual(copy(f.s.eliminated.map(e=>[e.name,e.place])),[['A',4],['B',3],['C',2]]);assert(!f.s.bookings.some(b=>b.personName==='D'));
 const undo=f.run('undo');assert.deepEqual(copy(undo.moneyRemoved),[last.moneyAdded[0].id]);assert(f.s.active);assert.equal(g.current(f.s),'C');assert.equal(f.s.scores.C,9);assert.equal(f.s.bookings.length,2);assert.equal(f.roll('pins',9).moneyAdded[0].id,last.moneyAdded[0].id);
});
test('pin valuation remains the configured highest remaining pins, price and divisor for every eliminated player',()=>{
 const {game}=make(),f=game('abschreibung',{startPoints:9,playToLast:true,lastPlace:4,selfPins:[9],valuation:'pins',pinCents:5,divisor:2},['A','B','C','D']);
 for(let i=0;i<3;i++){const effect=f.roll('pins',9);assert.equal(effect.moneyAdded.length,1);assert.equal(effect.moneyAdded[0].amountCents,23);if(i<2)assert(f.s.active);}
 assert(f.s.finished);assert.deepEqual(copy(f.s.winners),['D']);
});
test('old explicit early-finish games retain their replay rule while new app settings force the last-survivor rule',()=>{
 const {game}=make(),f=game('abschreibung',{startPoints:9,lastPlace:4,selfPins:[9]},['A','B','C','D']);f.roll('pins',9);assert(f.s.finished);const saved=copy(f.s);f.run('undo');assert(f.s.active);f.roll('pins',9);for(const key of ['scores','bookings','winners','eliminated','config','finished'])assert.deepEqual(copy(f.s[key]),saved[key]);
 const source=read('js/games/extra-ui.js'),body=source.slice(source.indexOf('function extraConfig('),source.indexOf('function extraDraft('));const c={KCExtraGames:{settings:()=>({startPoints:100,lastPlace:4})},extraGameSettings:{}};vm.createContext(c);vm.runInContext(body,c);assert.equal(c.extraConfig('abschreibung').lastPlace,2);assert.equal(c.extraConfig('abschreibung').playToLast,true);
});
test('completed Abschreibung retains an app button for undoing the final throw and its charge',()=>{
 const {document}=parseHTML('<div id="abschreibung-setup"></div><div id="abschreibung-board"></div>');
 const c={document,window:{addEventListener(){}},setInterval(){},ACTIVE_CLUB:'test',currentEveningStartedAt:'evening',KCExtraGames:{keys:['abschreibung'],settings:()=>({})},indGet:()=>({id:'finished',finished:true,history:[{}]}),indBusy:{},indPending:{},indEscape:v=>v,renderExtraGameBoard:(_s,{controls})=>controls};
 vm.createContext(c);vm.runInContext(read('js/games/extra-ui.js'),c);c.renderExtraGame('abschreibung');
 const undo=document.querySelector('#abschreibung-board [onclick*="undo"]');assert(undo);assert.match(undo.textContent,/Wurf und Abrechnung/);assert(!undo.disabled);
});
test('app subtracts points before releasing the turn order and uses the existing player-row timing',()=>{
 const {game,c}=make(),f=game('abschreibung',{startPoints:10,playToLast:true},['A','B','C']),timers=new Map();let id=0,repaints=0;
 const playback=c.createAbschreibungTvPlayback((fn,ms)=>{timers.set(++id,{fn,ms});return id;},key=>timers.delete(key));const before=copy(f.s);assert.equal(playback(before,()=>{},false,1500,true),null);f.roll('pins',9);
 let frame=playback(f.s,()=>repaints++,false,1500,true);assert(frame.points&&frame.holding);assert.equal(timers.values().next().value.ms,1650);
 let html=parseHTML(c.renderClubGameBoard(f.s,{abschreibungFrame:frame})).document;assert.equal(html.querySelector('.is-thrower strong').textContent,'A');assert(html.querySelector('.abschreibung-app-meter-drop'));
 const first=timers.values().next().value;timers.clear();first.fn();frame=playback(f.s,()=>repaints++,false,1500,true);assert(!frame.points&&frame.holding);assert.equal(timers.values().next().value.ms,1500);
 const second=timers.values().next().value;timers.clear();second.fn();assert.equal(playback(f.s,()=>{},false,1500,true),null);assert.equal(repaints,2);html=parseHTML(c.renderClubGameBoard(f.s)).document;assert.equal(html.querySelector('.is-thrower strong').textContent,'B');
});

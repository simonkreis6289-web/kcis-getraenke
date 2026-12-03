const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{parseHTML}=require('linkedom');
const read=f=>fs.readFileSync(f,'utf8'),plain=x=>JSON.parse(JSON.stringify(x));
function context(document){const c={document};c.window=c;vm.createContext(c);for(const file of ['js/kranz-policy.js','js/game-player-rows.js','js/games/club-games-core.js','js/games/club-games-view.js'])vm.runInContext(read(file),c);return c;}
const state=()=>({gameKey:'boesesieben',id:'game',active:true,finished:false,players:['A','B','C'],index:0,round:1,scores:{A:12,B:5,C:0},config:{kranzMode:'fixed',kranzValue:8,valuation:'rank'},winners:[],loserGroups:[],history:[]});
test('hazards derive from scoring, highlight only reachable next throws, support frozen Kranz values and zero',()=>{
 const c=context(),s=state(),targets=()=>plain(c.boeseSiebenHazards(s,s.players[s.index]));
 assert.deepEqual(targets().map(t=>t.target),[7,14,17,21,27,28,35,37,42,47,49,56,57,63,67]);
 assert.deepEqual(targets().filter(t=>t.reachable).map(t=>t.delta),[2,5,9]);
 s.index=1;s.kranzRule={mode:'fixed',value:12};assert(targets().some(t=>t.target===17&&t.delta===12&&t.reachable));
 s.kranzRule={mode:'fixed',value:8};assert(!targets().find(t=>t.target===17).reachable);
 s.kranzRule={mode:'choose'};assert(targets().find(t=>t.target===17).reachable);
 s.index=2;assert(targets().find(t=>t.target===0).reachable);
 s.scores.C=-1;assert(targets().find(t=>t.target===0).reachable);
 s.scores.C=70;assert(!targets().some(t=>t.reachable));
});
test('app and dashboard rotate to current thrower without altering game state, then sort by score at finish',()=>{
 const c=context(),s=state();s.index=1;const saved=JSON.stringify(s);
 for(const dashboard of [false,true]){const d=parseHTML(c.renderNewClubBoard(s,{dashboard})).document;assert.deepEqual([...d.querySelectorAll('tbody tr')].map(r=>r.dataset.playerRow),['B','C','A']);assert.equal(d.querySelector('tbody tr.club-game-active-row').dataset.playerRow,'B');assert.equal(!!d.querySelector('.boese-hazards'),dashboard);assert.equal(d.querySelectorAll('thead th').length,3);}
 assert.equal(JSON.stringify(s),saved);s.active=false;s.finished=true;s.winners=['A'];const d=parseHTML(c.renderNewClubBoard(s,{dashboard:true})).document;assert.deepEqual([...d.querySelectorAll('tbody tr')].map(r=>r.dataset.playerRow),['A','B','C']);assert(!d.querySelector('.boese-hazards'));assert.equal(d.querySelectorAll('thead th').length,4);
});
test('Böse Sieben uses shared delayed row motion with the new booking showing before rotation',()=>{
 const {document}=parseHTML('<html><body><main></main></body></html>'),c=context(document),s=state(),clock=new Map(),animations=[];let serial=0;
 const update=c.KCPlayerRows.createMotion({now:()=>0,schedule(fn,ms){clock.set(++serial,{fn,ms});return serial;},cancel:id=>clock.delete(id),timing:()=>({holdSeconds:1.5,moveSeconds:.8})});
 function render(){document.querySelector('main').innerHTML=c.renderNewClubBoard(s);const b=document.querySelector('tbody');b.getClientRects=()=>[{}];for(const row of b.children){row.getBoundingClientRect=()=>({left:0,top:[...b.children].indexOf(row)*40});row.animate=(frames,options)=>{animations.push(options);return {};};}update(b);return b;}
 render();s.scores.A=18;s.index=1;s.history.push({name:'A',kind:'pins',pins:6,beforePoints:12,path:[18]});const b=render();assert.deepEqual([...b.children].map(r=>r.dataset.playerRow),['A','B','C']);assert.equal(b.querySelector('.new-game-score').textContent,'18');const timer=[...clock.values()][0];assert.equal(timer.ms,1500);timer.fn();assert.deepEqual([...b.children].map(r=>r.dataset.playerRow),['B','C','A']);assert(animations.some(a=>a.duration===800));
});

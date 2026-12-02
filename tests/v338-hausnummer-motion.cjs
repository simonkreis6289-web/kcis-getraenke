const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{parseHTML}=require('linkedom');
const read=p=>fs.readFileSync(p,'utf8'),copy=v=>JSON.parse(JSON.stringify(v));
function fixture(mode){
 const key='haus'+mode,{document}=parseHTML('<html><body><div id="'+key+'-board"></div><main id="tv"></main></body></html>');
 const s={active:true,finished:false,startedAt:'game',playerOrder:['A','B','C'],currentPlayerIndex:0,rows:{A:[null,null,null],B:[null,null,null],C:[null,null,null]},undoStack:[],history:[]};
 const c={document,state:{},haushochState:s,haustiefState:s,safe:String,dashboardPlayerAttr:()=>''};c.window=c;vm.createContext(c);
 vm.runInContext(read('js/game-player-rows.js'),c);vm.runInContext(read('js/games/hausnummer-core.js'),c);
 const html=read('dashboard.html');vm.runInContext(html.slice(html.indexOf('function renderHausBoard('),html.indexOf('function houseOrigins(')),c);
 let time=0,id=0,reduced=false;const timers=new Map(),animations=[];
 const motion=()=>c.KCPlayerRows.createMotion({now:()=>time,reduced:()=>reduced,schedule(fn,ms){timers.set(++id,{fn,ms});return id;},cancel:key=>timers.delete(key),timing:()=>({holdSeconds:1.8,moveSeconds:.9})});
 const updates=[motion(),motion()],names=body=>[...body.children].map(row=>row.dataset.playerRow);
 function render(){
  const before=copy(s);c.renderHausGame(mode);document.getElementById('tv').innerHTML=c.renderHausBoard(s,mode);
  const parents=[document.querySelector('tbody'),document.querySelector('.haus-score-list')];
  parents.forEach((parent,index)=>{
   parent.getClientRects=()=>[{}];
   for(const row of parent.children){row.getBoundingClientRect=()=>({left:0,top:[...parent.children].indexOf(row)*50});row.animate=(frames,options)=>{animations.push({name:row.dataset.playerRow,frames,options});return {};};}
   if(parent.hasAttribute('data-player-rows'))updates[index](parent);
  });
  assert.deepEqual(copy(s),before,'render and animation leave every persisted value untouched');return parents;
 }
 function roll(name,pins,place=0){s.rows[name][place]={value:pins,physicalThrow:{kind:pins?'pins':'durchgeworfen',pins},gameValue:pins};s.undoStack.push({name,place,index:s.playerOrder.indexOf(name)});s.currentPlayerIndex=(s.currentPlayerIndex+1)%s.playerOrder.length;}
 return {s,c,document,render,roll,names,timers,animations,time:value=>time=value,reduced:value=>reduced=value,reset:()=>{timers.clear();updates.splice(0,2,motion(),motion());},release(){for(const [key,timer] of [...timers]){timers.delete(key);timer.fn();}}};
}
for(const mode of ['hoch','tief']){
 test(mode+': real app and TV markup hold the newly entered throw, then animate the thrower to the end using configured timings',()=>{
  const f=fixture(mode);f.render();f.roll('A',4);let parents=f.render();
  for(const body of parents){assert.deepEqual(f.names(body),['A','B','C']);assert(body.firstElementChild.textContent.includes('4'));}
  assert.equal(f.timers.size,2);assert([...f.timers.values()].every(timer=>timer.ms===1800));assert.equal(f.animations.length,0);
  f.time(600);parents=f.render();assert([...f.timers.values()].every(timer=>timer.ms===1200));
  f.time(1800);f.release();for(const body of parents)assert.deepEqual(f.names(body),['B','C','A']);
  assert(f.animations.some(a=>a.name==='A'&&a.frames[0].transform==='translate(0px,-100px)'));assert(f.animations.every(a=>a.options.duration===900));
  const button=parents[0].firstElementChild.querySelector('.haus-slot:not([disabled])');assert.match(button.getAttribute('onclick'),new RegExp(mode+"',1,0"));
  assert.deepEqual(f.s.playerOrder,['A','B','C']);
 });
 test(mode+': undo cancels an outstanding turn animation; reload and reduced motion immediately show the authoritative next thrower',()=>{
  const f=fixture(mode);f.render();f.roll('A',0);f.render();assert.equal(f.timers.size,2);
  f.s.rows.A[0]=null;f.s.undoStack=[];f.s.currentPlayerIndex=0;let parents=f.render();assert.equal(f.timers.size,0);for(const body of parents)assert.deepEqual(f.names(body),['A','B','C']);
  f.roll('A',4);f.render();f.reset();parents=f.render();assert.equal(f.timers.size,0);for(const body of parents)assert.deepEqual(f.names(body),['B','C','A']);
  f.reduced(true);f.roll('B',5);parents=f.render();assert.equal(f.timers.size,0);for(const body of parents)assert.deepEqual(f.names(body),['C','A','B']);
 });
 test(mode+': completed players stay behind pending players and the TV finish keeps its existing rank animation path',()=>{
  const f=fixture(mode);f.s.rows.B=[1,2,3].map(value=>({value,gameValue:value}));f.s.currentPlayerIndex=2;
  let parents=f.render();for(const body of parents)assert.deepEqual(f.names(body),['C','A','B']);
  f.s.rows.A=[3,2,1].map(value=>({value,gameValue:value}));f.s.rows.C=[2,2,2].map(value=>({value,gameValue:value}));f.s.finished=true;f.s.active=false;
  parents=f.render();assert(parents[1].hasAttribute('data-player-static'),'existing houseDecorate owns the finish ranking; generic rows only supply the Schnapszahl pulse');
  assert.deepEqual(f.names(parents[1]),mode==='hoch'?['A','C','B']:['B','C','A']);
  assert.equal(f.document.querySelector('.is-winner').dataset.hausName,mode==='hoch'?'A':'B');
 });
 test(mode+': a fresh Schnapszahl pulses once, survives redraw, finishes before the turn moves and does not replay on reload',()=>{
  const f=fixture(mode);f.s.rows.A=[{value:2,gameValue:2},{value:2,gameValue:2},null];f.s.undoStack=[{},{}];f.render();f.roll('A',2,2);let parents=f.render();
  for(const body of parents){assert.deepEqual(f.names(body),['A','B','C']);assert(body.querySelector('[data-player-row="A"]').classList.contains('player-row-pulse'));}
  f.time(600);parents=f.render();for(const body of parents)assert.equal(body.querySelector('.player-row-pulse').style.getPropertyValue('--player-pulse-delay'),'-600ms');
  f.time(1800);f.release();for(const body of parents){assert.deepEqual(f.names(body),['B','C','A']);assert(!body.querySelector('.player-row-pulse'));}
  f.reset();parents=f.render();assert.equal(f.timers.size,0);for(const body of parents)assert(!body.querySelector('.player-row-pulse'));
  f.s.rows.A[2]=null;f.s.undoStack.pop();f.s.currentPlayerIndex=0;f.render();f.reduced(true);f.roll('A',2,2);parents=f.render();for(const body of parents)assert(!body.querySelector('.player-row-pulse'));
 });
}

test('mixed physical throws are Schnapszahlen by game value in app and TV, including after finish and reload',()=>{
 for(const mode of ['hoch','tief']){
  const f=fixture(mode),value=mode==='hoch'?0:9;
  const gosse={value:0,isGosse:true,physicalThrow:{kind:'gosse',pins:0},gameValue:value};
  const normal={value,isGosse:false,physicalThrow:{kind:mode==='hoch'?'durchgeworfen':'9er',pins:value},gameValue:value};
  f.s.rows.A=[gosse,normal,gosse];f.s.rows.B=[normal,normal,{value:3,gameValue:3}];f.s.rows.C=[normal,normal,null];
  assert(f.c.hausIsSchnapszahl(mode,f.s.rows.A));assert(!f.c.hausIsSchnapszahl(mode,f.s.rows.B));assert(!f.c.hausIsSchnapszahl(mode,f.s.rows.C));
  function check(){for(const body of f.render()){assert.equal(body.querySelectorAll('.haus-schnaps-row').length,1);assert.equal(body.querySelector('.haus-schnaps-row').dataset.playerRow,'A');assert.equal(body.querySelector('[data-player-row="A"]').dataset.playerPulse,[value,value,value].join(':'));}}
  check();f.s.finished=true;f.s.active=false;check();f.reset();check();
  f.s.rows.A[2]=null;f.s.finished=false;f.s.active=true;for(const body of f.render())assert(!body.querySelector('.haus-schnaps-row'));
  f.s.rows.A=[null,null,null];for(const body of f.render())assert(!body.querySelector('.haus-schnaps-row'));
 }
 const css=read('css/extra-games.css');assert.match(css,/animation:haus-schnaps-row-blink 1.5s ease-in-out infinite/);
});

test('each house-number game saves its own color and both renderers use one animation for all marked rows',()=>{
 for(const mode of ['hoch','tief']){
  const f=fixture(mode),other=mode==='hoch'?'tief':'hoch';
  for(const kind of ['hoch','tief']){
   for(const [field,type,value] of [['kranz','number','8'],['schnaps-color','color','#2468ac']]){
    const input=f.document.createElement('input');input.id='haus-'+kind+'-'+field;input.type=type;input.value=value;f.document.body.append(input);
   }
  }
  f.c.hausnummerSettings={hoch:{schnapsColor:'#a82fc1',kranz:12},tief:{schnapsColor:'#a82fc1',kranz:0}};
  let saves=0;f.c.persistState=()=>saves++;f.c.showToast=()=>{};
  f.c.saveHausSettings(mode);
  assert.equal(saves,1);
  assert.equal(f.c.hausnummerSettings[mode].schnapsColor,'#2468ac');
  assert.equal(f.c.hausnummerSettings[other].schnapsColor,'#a82fc1');
  f.c.state.hausnummerSettings=f.c.hausnummerSettings;
  for(const player of ['A','B'])f.s.rows[player]=[3,3,3].map(gameValue=>({gameValue}));
  for(const parent of f.render()){
   assert(parent.classList.contains('haus-schnaps-group'));
   assert.equal(parent.style.getPropertyValue('--haus-schnaps-peak'),'#2468ac66');
   assert.equal(parent.querySelectorAll('.haus-schnaps-row').length,2);
  }
 }
});

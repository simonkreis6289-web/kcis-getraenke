const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{parseHTML}=require('linkedom');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),source=read('tests/v185-regression.cjs'),start=source.indexOf('function context(html){'),end=source.indexOf('async function settle(',start),factory=new Function('read','vm','parseHTML','assert','require','let sequence=0;'+source.slice(start,end)+';return dashboard;')(read,vm,parseHTML,assert,require),model=new Function('window',read('js/game-overview.js')+';return window.KCGameOverview;')({});
function dashboard(initial){let state=initial,receive;const f=factory({root:()=>state,subscribe:(_,fn)=>{receive=fn;fn(state);return ()=>{};}});f.c.window.KCGameOverview=model;Object.defineProperty(f.document.getElementById('game-select'),'value',{value:'auto',writable:true});f.c.window.dashboardTest.connect('club','Test');return {...f,update(next){state=next;receive(state);},count:()=>f.document.querySelectorAll('#game-body [data-overview-game]').length};}
const closed={open:false,revision:9};
test('the screenshot case shows all forty-one games with a previously closed overview and no selected game',()=>{const f=dashboard({syncProtocol:1,syncRevision:7,dashboardActiveGame:null,dashboardGameOverview:closed,persons:[]});assert.equal(f.count(),41);assert(f.document.getElementById('game-body').classList.contains('has-game-overview'));assert(!f.document.querySelector('#game-body .placeholder'));assert.equal(f.document.getElementById('game-title').textContent,'🎮 Spielübersicht');});
test('empty reset game states and stale dropdown choices cannot restore the placeholder',()=>{const state={syncProtocol:1,syncRevision:8,dashboardActiveGame:'tannenbaum',dashboardGameOverview:closed,tannenbaumState:{active:false,finished:false,history:[],id:'',startedAt:''}},f=dashboard(state);assert.equal(f.count(),41);f.document.getElementById('game-select').value='lotterie';f.c.window.dashboardTest.paint();assert.equal(f.count(),41);});
test('a running game takes over from the idle overview and the explicit games toggle can still override it',()=>{const f=dashboard({syncProtocol:1,syncRevision:9,dashboardGameOverview:closed});const playing={syncProtocol:1,syncRevision:10,dashboardActiveGame:'darts',dashboardGameOverview:closed,dartsState:{active:true,id:'running',scores:{T1:100,T2:100},roundThrows:{T1:[],T2:[]}}};f.update(playing);assert.equal(f.count(),0);assert(!f.document.getElementById('game-body').classList.contains('has-game-overview'));assert(f.document.getElementById('game-title').textContent.includes('Darts'));f.update({...playing,syncRevision:11,dashboardGameOverview:{open:true,revision:10}});assert.equal(f.count(),41);f.update({...playing,syncRevision:12,dashboardGameOverview:{open:false,revision:11}});assert.equal(f.count(),0);});

test('a finished game remains on screen until an explicit overview selection or a new game',()=>{
 const playing={syncProtocol:1,syncRevision:23,dashboardActiveGame:'darts',dashboardGameOverview:closed,
  dartsState:{active:true,id:'test-result',scores:{T1:100,T2:100},roundThrows:{T1:[],T2:[]}}};
 const f=dashboard(playing),before=f.timers.size;
 const finished={...playing,syncRevision:24,dartsState:{...playing.dartsState,active:false,finished:true}};
 f.update(finished);assert.equal(f.count(),0);assert.equal(f.timers.size,before,'no result-expiry timer');
 for(let i=0;i<100;i++)f.c.window.dashboardTest.paint();assert.equal(f.count(),0);
 f.update({...finished,syncRevision:25,dashboardGameOverview:{open:true,revision:10}});assert.equal(f.count(),41);
 f.update({...finished,syncRevision:26,dashboardGameOverview:{open:false,revision:11}});assert.equal(f.count(),0);
 f.update({...playing,syncRevision:27,dartsState:{...playing.dartsState,id:'next-game'}});assert.equal(f.count(),0);assert(f.document.getElementById('game-title').textContent.includes('Darts'));
});
test('a finished game with no previous overview preference is retained; an old evening does not suppress idle overview',()=>{
 const state={syncProtocol:1,syncRevision:30,dashboardActiveGame:'darts',currentEveningStartedAt:'today',dartsState:{active:false,finished:true,id:'result',eveningStartedAt:'today',scores:{T1:0,T2:20},roundThrows:{T1:[],T2:[]}}};
 const f=dashboard(state);assert.equal(f.count(),0);assert.equal(model.visible({...state,dartsState:{...state.dartsState,eveningStartedAt:'old'}}),true);
});

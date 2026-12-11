const fs=require('node:fs'),vm=require('node:vm');
const read=file=>fs.readFileSync(file,'utf8');
function create(count=8){
 const source=read('tests/v372-presentation.cjs');
 const {fixture,game}=new Function('require',source.slice(0,source.indexOf('for(const count'))+';return {fixture,game};')(require);
 const f=fixture();f.people=f.people.slice(0,count).map((p,i)=>({...p,name:['Julian','Marcel','Marco','David','Daniel','Simon','Alex','Marius'][i]||p.name,tisch:i%2?'T2':'T1',playerColor:['#c25e12','#087d91','#004d9d','#98641a','#bf374d','#d5b500','#a43c77','#567b25'][i%8]}));
 for(const file of ['js/games/club-games-view.js','js/games/individual-view.js','js/games/additional-view.js'])vm.runInContext(read(file),f.c);
 const dashboard=read('dashboard.html');
 f.c.activeNames=names=>names;f.c.safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 f.c.menschThrowCount=s=>Object.values(s.throws||{}).reduce((n,rows)=>n+rows.length,0);
 vm.runInContext(dashboard.slice(dashboard.indexOf('function renderMenschBoard('),dashboard.indexOf('function renderDartsBoard(')),f.c);
 const state=key=>{if(key==='mensch')return {playerOrder:f.people.map(p=>p.name),currentIndex:2,active:true,finished:false,startedAt:'fixture',scores:Object.fromEntries(f.people.map((p,i)=>[p.name,i*3])),throws:{}};
  const g=game(f,key,count);if(['hektik','boesesieben','abschreibung'].includes(key))g.s.index=2;return g.s;};
 const markup=(key,s,dashboard=true)=>key==='mensch'?f.c.renderMenschBoard(s,name=>f.c.KCPlayerColors.forPerson(f.people.find(p=>p.name===name))):'<div class="tv-board">'+f.c.renderExtraGameBoard(s,{dashboard,playerColor:name=>f.c.KCPlayerColors.forPerson(f.people.find(p=>p.name===name))})+'</div>';
 return {...f,state,markup};
}
function browserHTML(count=8,partyFinished=false){
 const f=create(count),head=read('dashboard.html'),css=[...head.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n')+'\n'+[...head.matchAll(/<link[^>]+href="(css\/[^"?]+)[^"]*"/g)].map(m=>read(m[1])).join('\n');
 const samples=['hektik','mensch','abschreibung','poker','boerse','ansagen','parteienspiel'].map(key=>{
  const root=f.document.createElement('section');root.className='stage-body';root.dataset.sample=key;const state=f.state(key);if(key==='parteienspiel'){state.roundTotals={T1:32,T2:18};state.scores={T1:14,T2:0};if(partyFinished){state.active=false;state.finished=true;state.round=6;state.roundResults=Array.from({length:5},(_,i)=>({round:i+1,totals:{T1:32,T2:18},winner:'T1',points:14}));}}root.innerHTML=f.markup(key,state);f.c.KCPlayerRows.styleSoloRows(root,f.people);return root.outerHTML;
 });
 const fit=head.slice(head.indexOf('function fitPartyBoard('),head.indexOf('function fitVegasBoard('));
 const fitHektik=head.slice(head.indexOf('function fitHektikBoard('),head.indexOf('function fitAbschreibungBoard('));
 return '<!doctype html><meta charset="utf-8"><style>'+css+'\nbody{display:block;width:1300px;height:auto;overflow:auto}.stage-body{width:1240px;height:820px;display:block;padding:10px;overflow:hidden}.tv-board{max-width:none}</style><main id="game-body">'+samples.join('')+'</main><script>'+fit+fitHektik+';for(const area of document.querySelectorAll("[data-sample]")){const board=area.querySelector(".tv-board");if(area.dataset.sample==="parteienspiel")fitPartyBoard(area,board);if(area.dataset.sample==="abschreibung")fitAbschreibungBoard(area,board);if(area.dataset.sample==="hektik")fitHektikBoard(area,board);}</script>';
}
module.exports={create,browserHTML};
if(require.main===module)fs.writeFileSync(process.argv[2],browserHTML());

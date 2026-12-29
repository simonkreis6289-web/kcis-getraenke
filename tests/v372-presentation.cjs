const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{parseHTML}=require('linkedom');
const read=file=>fs.readFileSync(file,'utf8'),plain=x=>JSON.parse(JSON.stringify(x));
function fixture(){
 const {document}=parseHTML('<html><body></body></html>'),c={document,console};c.window=c;vm.createContext(c);
 for(const name of ['evening-counters','kranz-policy','games/club-games-core','games/additional-core','games/expansion-core','games/extra-core','game-overview','player-colors','game-player-rows','games/expansion-view','games/extra-view','stock-chart','game-headings'])vm.runInContext(read('js/'+name+'.js'),c);
 const people=Array.from({length:16},(_,i)=>({name:'Kegler '+(i+1),present:true,playerColor:i<3?'#237b74':'#405ab0'}));
 return {c,document,people};
}
function game(f,key='boerse',count=3,config={}){
 const M=f.c.KCExtraGames,players=f.people.slice(0,count).map(p=>p.name),ctx={people:f.people,now:'2026-12-10T12:00:00Z',eveningStartedAt:'today',catalog:[]};let state=M.empty(key),seq=0;
 const g={get s(){return state;},run(action,fields={}){state=M.command(state,{action,gameKey:key,gameId:'indgame_presentation',opId:'ind_presentation_'+(++seq),expectedRevision:state.revision,...fields},ctx).state;return state;},shot(pins=9,stake=20){g.run('stake',{stake});return g.run('throw',{kind:'pins',pins});}};
 g.run('start',{players,config:{...M.defaults(key),...config}});return g;
}

for(const count of [2,7,16])test('stock table uses the established cyclic row motion at '+count+' players, including the app',()=>{
 const f=fixture(),g=game(f,'boerse',count),initial=plain(g.s.players);
 for(let i=0;i<count;i++){
  for(const dashboard of [false,true]){
   const section=parseHTML(f.c.renderExtraGameBoard(g.s,{dashboard})).document;
   const rows=[...section.querySelectorAll('tbody tr')].map(row=>row.dataset.playerRow);
   assert.deepEqual(rows,[...initial.slice(i),...initial.slice(0,i)]);
   assert.equal(section.querySelectorAll('thead th').length,dashboard?4:3);assert([...section.querySelectorAll('tbody tr')].every(row=>row.children.length===4));
   assert(!section.querySelector('[data-player-static]'));
   assert.equal(section.querySelector('tbody').dataset.playerTurn,String(i));
   assert.equal(!!section.querySelector('.exp-stock-chart'),dashboard);
   assert(!section.querySelector('.exp-capital-bar'));
  }
  g.shot(i%2?1:9,10);
  assert.deepEqual(plain(g.s.players),initial,'presentation never reorders the stored seats');
 }
});

test('capital history uses the saved ledger, carries every other capital forward and is idempotent on sync',()=>{
 const f=fixture(),g=game(f),chart=f.c.KCStockChart;
 let model=chart.series(g.s);assert.equal(model.steps,0);
 g.shot(9,12.5);model=chart.series(g.s,model);const first=model;
 assert.deepEqual(plain(model.lines[0].values),[100,125]);
 assert.deepEqual(plain(model.lines[1].values),[100,100]);
 g.shot(1,10.5);model=chart.series(g.s,model);
 assert.equal(model,first,'append extends the existing model');
 assert.deepEqual(plain(model.lines[1].values),[100,100,94.75]);
 const saved=JSON.stringify(g.s),same=chart.series(JSON.parse(saved),model);
 assert.equal(same.steps,2);assert.deepEqual(plain(same.lines[0].values),[100,125,125]);
 assert.deepEqual(plain(chart.series(JSON.parse(saved)).lines),plain(same.lines),'reload reconstructs the complete timeline');
 assert.equal(JSON.stringify(g.s),saved,'chart projection creates no game/statistic mutations');
 g.run('undo');const undo=chart.series(g.s,model);assert.equal(undo.steps,1);assert.equal(undo.lines[1].values.at(-1),100);
 const restarted={...plain(g.s),id:'new_game',history:[],rows:{},scores:{}};assert.equal(chart.series(restarted,undo).steps,0);
});

test('zero, large and decimal capitals yield finite axes; identical avatar values stay separated',()=>{
 const f=fixture(),chart=f.c.KCStockChart,g=game(f);
 for(const capital of [0,.01,1.25,1e12,90071992547400]){
  const state={...plain(g.s),history:[{id:'one',action:'throw',name:g.s.players[0],capital}]},model=chart.series(state),scale=chart.scale(model);
  assert(Number.isFinite(scale.min)&&Number.isFinite(scale.max)&&scale.max>scale.min);
  assert(scale.min<=capital&&scale.max>=capital);
 }
 const y=chart.endpoints(Array(16).fill(200),20,480,42);
 assert.equal(new Set(y).size,16);assert(Math.min(...y)>=20);assert(Math.max(...y)<=480);
});

test('chart nodes survive updates and duplicate sync; undo and reset do not replay new-throw animation',()=>{
 const f=fixture(),g=game(f),chart=f.c.KCStockChart,box=f.document.createElement('aside');box.className='exp-stock-chart';f.document.body.append(box);
 const options={colors:Object.fromEntries(g.s.players.map(n=>[n,'#237b74']))};chart.update(box,g.s,options);
 const svg=box.firstChild,curve=box.querySelector('polyline'),avatar=box.querySelector('[data-stock-player]');let animations=0;avatar.animate=()=>{animations++;};
 assert.equal(box.querySelectorAll('polyline').length,3);assert.equal(new Set([...box.querySelectorAll('polyline')].map(n=>n.getAttribute('stroke-dasharray'))).size,3);
 g.shot();chart.update(box,g.s,options);assert.equal(box.firstChild,svg);assert.equal(box.querySelector('polyline'),curve);assert.equal(box.querySelector('[data-stock-player]'),avatar);
 const after=animations;chart.update(box,plain(g.s),options);assert.equal(animations,after);assert.equal(box.dataset.stockSteps,'1');
 const root=f.document.createElement('div');root.innerHTML='<aside class="exp-stock-chart"></aside>';f.document.body.append(root);chart.preserve(box,root,g.s,options);assert.equal(root.firstChild,box);
 chart.update(box,{...plain(g.s),id:'new_game',history:[]},options);assert.notEqual(box.firstChild,svg);
});

for(const mode of ['free','forward','reverse'])test('1000 in 9 shows '+mode+' direction and all actual live digits without altering rules',()=>{
 const f=fixture(),g=game(f,'tausend',3,{roundModes:[mode],rounds:3});
 for(const pins of [1,2])g.run('throw',{kind:'pins',pins});
 let doc=parseHTML(f.c.renderExtraGameBoard(g.s,{dashboard:true})).document;
 assert.equal(doc.querySelectorAll('.thousand-digit').length,3);assert.equal(doc.querySelector('.thousand-digit strong').textContent,'1');
 assert.match(doc.querySelector('.thousand-mode').textContent,{free:/Frei wählbar/,forward:/Links nach rechts/,reverse:/Rechts nach links/}[mode]);
 g.run('throw',{kind:'pins',pins:3});doc=parseHTML(f.c.renderExtraGameBoard(g.s,{dashboard:true})).document;
 if(mode==='free')assert.deepEqual([...doc.querySelectorAll('.thousand-choices strong')].map(n=>n.textContent),['123','132','213','231','312','321']);
 else {assert(!doc.querySelector('.thousand-choices'));assert.match(doc.querySelector('.thousand-previous').textContent,mode==='forward'?/123/:/321/);}
 const row=doc.querySelector('tbody tr');assert.equal(row.dataset.playerRow,f.c.KCExtraGames.current(g.s));assert(row.classList.contains('is-current'));
 assert(doc.querySelector('.solo-tv-score-table'));
 if(mode!=='free'){
  g.run('throw',{kind:'pins',pins:7});
  doc=parseHTML(f.c.renderExtraGameBoard(g.s,{dashboard:true})).document;
  assert.equal(doc.querySelector('.thousand-digit strong').textContent,'7');assert(!doc.querySelector('.thousand-previous'),'partial turns never show an older result as the latest turn');
 }
});

test('free arrangement choices are unique and preserve leading zeros and Gosse semantics',()=>{
 const f=fixture(),g=game(f,'tausend',2,{roundModes:['free'],gutterValue:9});
 g.run('throw',{kind:'miss'});g.run('throw',{kind:'gosse'});g.run('throw',{kind:'pins',pins:9});
 const d=parseHTML(f.c.renderThousandLive(g.s)).document;
 assert.deepEqual([...d.querySelectorAll('.thousand-choices strong')].map(n=>n.textContent),['099','909','990']);
 assert.equal(d.querySelectorAll('.thousand-digit strong')[1].textContent,'9');assert.match(d.querySelectorAll('.thousand-digit')[1].textContent,/Gosse/);
});

test('all duplicate board titles are removed, while the top header, results and necessary sections stay',()=>{
 const f=fixture(),titles={...f.c.KCExtraGames.titles,tannenbaum:'Tannenbaum',darts:'Darts',lotterie:'Lotterie',tiberius:'Tiberius',mensch:'Mensch ärgere dich nicht',plusminus:'+ − × ÷',haushoch:'Hohe Hausnummer',haustief:'Tiefe Hausnummer',fuchsjagd:'Fuchsjagd',sichern:'Sichern',tor:'Tor',sechstage:'Sechs-Tage-Rennen',blackjack:'17 + 4 / Blackjack',gluecksspirale:'Glücksspirale',siebener:'7er-Spiel',hindernis:'Hindernislauf'};
 for(const [key,title] of Object.entries(titles)){
  const panel=f.document.createElement('section');panel.innerHTML='<div class="game-title-with-actions"><h2>'+title+'</h2><time>00:05</time></div><div class="board"><h2>'+title+'</h2><h3>'+title+' · Runde 2</h3><h3>Punktestand</h3><h3>🏆 Sieger: Simon</h3><aside class="exp-side"><h3>'+title+'</h3></aside></div>';
  f.c.KCGameHeadings.clean(panel,key);
  assert.equal(panel.querySelector('.game-title-with-actions h2').textContent,title,key);
  assert(!panel.querySelector('.board>h2'),key);assert.equal(panel.querySelector('.board>h3').textContent,'Runde 2',key);
  assert.match(panel.textContent,/Punktestand/);assert.match(panel.textContent,/Sieger: Simon/);assert(panel.querySelector('.exp-side h3'));
 }
 for(const [key,title] of [['haushoch','HOHE HAUSNUMMER'],['haustief','TIEFE HAUSNUMMER'],['plusminus','+ − × ÷']]){
  const panel=f.document.createElement('section');panel.innerHTML='<div class="haus-score-heading"><strong>'+title+'</strong><span>Am Wurf: Simon</span></div>';
  f.c.KCGameHeadings.clean(panel,key);assert(!panel.querySelector('strong'));assert.equal(panel.textContent,'Am Wurf: Simon');
 }
});

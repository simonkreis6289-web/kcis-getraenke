const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),copy=x=>JSON.parse(JSON.stringify(x));
const w={};new Function('window',read('js/game-fine-policy.js'))(w);
const M=w.KCGameFinePolicy,names=['A','B','C','D'];
test('lottery only assigns completed columns, including zero and ties; calculations are pure',()=>{
 const s={columns:[1,2],throws:{A:[2,0],B:[3,0],C:[4,4],D:[null,5]}};
 const totals=()=>names.map(n=>M.lotteryPenalty(s,names,n));
 assert.deepEqual(totals(),[2,2,0,0]);
 for(const missing of [null,undefined,'',' ',NaN,false]){s.throws.D[0]=missing;assert.deepEqual(M.lotteryColumn(s,names,0),{complete:false,losers:[]});assert.deepEqual(totals(),[2,2,0,0]);}
 s.throws.D[0]=4;assert.deepEqual(totals(),[3,2,0,0]);
 s.throws.A[0]=5;assert.deepEqual(totals(),[2,3,0,0]);
 s.throws.D[0]='0';assert.deepEqual(totals(),[2,2,0,1]);
 s.throws.A[0]=0;assert.deepEqual(totals(),[3,2,0,1]);
 const before=copy(s);totals();assert.deepEqual(s,before);
 assert.deepEqual(M.lotteryColumn(s,[],0),{complete:false,losers:[]});
 s.finished=true;s.history=[{assignedTo:[{name:'C',amount:3.5}]}];s.throws.D=[];
 assert.deepEqual(totals(),[0,0,3.5,0],'existing completed receipts must not be revalued');
});
const source=read('tests/v230-player-rows.cjs'),{app,tv}=new Function('require','__dirname',source.slice(0,source.indexOf('const keys='))+';return {app,tv};')(require,__dirname);
test('real app and dashboard agree after throws, corrections, undo and final bookings',{timeout:60000},async()=>{
 const a=await app();a.run('lotterieState.columnCount=2;lotterieState.columns=[1,2]');
 Object.defineProperty(a.document.getElementById('lotterie-column-count'),'value',{value:'2',writable:true});
 await a.c.startLotterieGameFinal('A');assert(await a.c.KCSharedSync.waitForUpload());const d=tv(a.db);
 const money=v=>new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'}).format(v).replace(/\s/g,'');
 const check=async(values,losers)=>{
  assert(await a.c.KCSharedSync.waitForUpload());d.update();
  assert.deepEqual(names.map(n=>a.c.getLotterieLivePenalty(n)),values);
  assert.equal(d.document.querySelectorAll('.tv-lottery-board thead th').length,3);
  assert.equal(d.document.querySelectorAll('.tv-lottery-board .tv-cell.miss').length,losers);
  assert.equal(a.document.querySelectorAll('#lotterie-board .game-cell-btn.loser').length,losers);
  for(const [i,n] of names.entries()){
   const row=[...d.document.querySelectorAll('.tv-lottery-board tbody tr')].find(r=>r.querySelector('.tv-lottery-name')?.textContent===n);
   assert(row);assert.equal(row.querySelector('.tv-lottery-penalty').textContent.replace(/\s/g,''),money(values[i]));
   assert.equal(row.querySelectorAll('td').length,3);
   const nameCell=[...a.document.querySelectorAll('#lotterie-board .sticky-name')].find(r=>r.querySelector('strong')?.textContent===n);
   assert(nameCell);assert.equal(nameCell.querySelector('.game-name-amount').textContent.replace(/\s/g,''),money(values[i]));
  }
 };
 const roll=async(n,i,v)=>{a.run('lotterieEdit='+JSON.stringify({person:n,colIndex:i}));await a.c.confirmLotterieThrow(v);};
 await check([0,0,0,0],0);
 await roll('A',0,2);await roll('B',0,3);await roll('C',0,4);await check([0,0,0,0],0);
 await roll('D',0,4);await check([1,0,0,0],1);
 await roll('A',0,5);await check([0,1,0,0],1);
 await a.c.undoLotterieThrow();await check([1,0,0,0],1);
 await a.c.undoLotterieThrow();await check([0,0,0,0],0);
 await roll('D',0,0);await check([0,0,0,1],1);
 await roll('A',0,0);await check([1,0,0,1],2);
 await roll('A',1,1);await check([1,0,0,1],2);
 const charges=()=>a.db.root().persons.flatMap(p=>(p.freeStrafen||[]).filter(f=>f.reason==='Lotterie').map(f=>[p.name,f.amount]));
 assert.deepEqual(charges(),[]);
 await a.c.finishLotterieGame();assert(await a.c.KCSharedSync.waitForUpload());
 assert.deepEqual(charges(),[['A',1],['D',1]]);
 const history=copy(a.db.root().strafenHistory);
 await a.c.finishLotterieGame();assert(await a.c.KCSharedSync.waitForUpload());
 assert.deepEqual(charges(),[['A',1],['D',1]]);assert.deepEqual(a.db.root().strafenHistory,history);
});
test('Chromium lottery name and amount are stacked in one widened column',{skip:!process.env.CHROMIUM_PATH&&'Working Chromium required',timeout:60000},async()=>{
 const {isolated}=require('./helpers/seven-dashboard-fixture.cjs');
 const browser=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage();await page.route('**/*',r=>r.abort());
  const html=read('dashboard.html');await page.setContent(isolated(html));
  await page.addScriptTag({content:read('js/game-fine-policy.js')+'\n'+read('js/game-player-rows.js')+'\nvar state;const fmt=new Intl.NumberFormat("de-DE",{style:"currency",currency:"EUR"});let fitInProgress=false;\n'+html.slice(html.indexOf('function safe('),html.indexOf('function renderTree('))+html.slice(html.indexOf('function renderLottery('),html.indexOf('function tiberiusFunnyName('))+html.slice(html.indexOf('function fitTvBoard('),html.indexOf("if(typeof ResizeObserver",html.indexOf('function fitTvBoard(')))+'\nfunction dashboardPlayerAttr(name){return ""}'});
  for(const [width,height] of [[1280,720],[1920,1080]]){
   await page.setViewportSize({width,height});
   for(const count of [1,4,8,16])for(const cols of [2,8,16]){
    const results=await page.evaluate(({count,cols})=>{
     const names=Array.from({length:count},(_,i)=>'Spieler '+(i+1));
     state={persons:names.map(name=>({name,present:true}))};
     const area=document.getElementById('game-body');area.innerHTML=renderLottery({columns:Array(cols).fill(1),playerOrder:names,throws:Object.fromEntries(names.map((n,i)=>[n,Array(cols).fill(i%9)]))});
     KCPlayerRows.styleSoloRows(area,state.persons);fitTvBoard();
     const table=area.querySelector('table'),headers=Array.from(table.querySelectorAll('thead th')).slice(1),cell=table.querySelector('tbody td'),name=cell.querySelector('strong'),fine=cell.querySelector('small'),r=cell.getBoundingClientRect(),a=name.getBoundingClientRect(),b=fine.getBoundingClientRect();
     return {headers:table.querySelectorAll('th').length,rows:table.querySelectorAll('tbody tr').length,fraction:r.width/table.getBoundingClientRect().width,stacked:a.bottom<=b.top+.5&&b.bottom<=r.bottom+.5,amount:b.width>0&&b.height>0,headerFont:parseFloat(getComputedStyle(headers[0]).fontSize),headerFits:headers.every(th=>th.scrollWidth<=th.clientWidth+2)};
    },{count,cols});
    assert.equal(results.headers,cols+1);assert.equal(results.rows,count);assert(results.fraction>=.20&&results.stacked&&results.amount&&results.headerFits&&(cols!==2||results.headerFont>=28),JSON.stringify({width,height,count,cols,results}));
   }
  }
 }finally{await browser.close();}
});

const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{parseHTML}=require('linkedom');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),copy=v=>JSON.parse(JSON.stringify(v));
const w={};new Function('window',read('js/dashboard-layout.js'))(w);const M=w.KCDashboardLayout;
function root(n=16){
 const people=Array.from({length:n},(_,i)=>({name:'Spieler '+(i+1),present:true,tisch:i<8?'T2':'T1',drinks:{beer:i+1},strafen:{gosse:i%3},strafTotal:i%3+2,paid:i===0?5:0}));
 return {syncProtocol:1,currentEveningStartedAt:'now',persons:people,seatingOrder:Array.from({length:16},(_,i)=>people[i]?.name||''),DRINKS:[{key:'beer',label:'Bier'}],prices:{beer:2},STRAFEN:[{key:'gosse',label:'Gosse'}],strafPrices:{gosse:1},personalThrows:{schema:1,partial:false,rows:people.map(p=>({name:p.name,throws:10,pins:65}))},dashboardSettings:{expandedSeating:{mode:'expanded',drinks:true,fines:true,gutters:true,throws:true,wide:true,hideDuplicates:true}}};
}
test('classic defaults and custom positions survive every expanded option combination',()=>{
 const classic=M.normalize({panels:{seating:{enabled:false},drinks:{position:'right-bottom'},personal:{enabled:true,position:'left-top'},counters:{enabled:true,position:'left-bottom'}}});
 assert.equal(classic.expandedSeating.mode,'classic');
 assert.deepEqual(copy(M.resolveDisplay(classic)),copy(M.resolve(classic)));
 for(let mask=0;mask<64;mask++){
  const options=Object.fromEntries(['drinks','fines','gutters','throws','wide','hideDuplicates'].map((k,i)=>[k,!!(mask&(1<<i))]));
  const input={...classic,expandedSeating:{mode:'expanded',...options}},before=copy(input),r=M.resolveDisplay(input);
  assert(r.groups['left-top'].includes('seating'));assert.equal(r.left.filter(key=>key==='seating').length,1);
  assert.equal(new Set([...r.left,...r.right]).size,r.count);
  assert(r.groups['left-bottom'].includes('counters'),'independent evening counters remain in their configured slot');
  for(const [key,option] of Object.entries({drinks:'drinks',fines:'fines',gutters:'gutters',personal:'throws'}))assert.equal(r.groups[classic.panels[key].position].includes(key),classic.panels[key].enabled&&!(options.hideDuplicates&&options[option]));
  assert(r.settings.tableWidth.left+r.settings.tableWidth.right<=75,'game area keeps at least 25%');
  assert.deepEqual(copy(input),before);
  assert.deepEqual(copy(M.resolveDisplay({...input,expandedSeating:{...options,mode:'classic'}}).groups),copy(M.resolve(classic).groups));
 }
});
test('expanded seating can occupy any slot and widths/heights can be adjusted without mutating settings',()=>{
 for(const slot of M.slots){
  const settings={slotsPerSide:3,expandedSeating:{mode:'expanded',position:slot,width:55,hideDuplicates:false},tableWidth:{left:35,right:35},tableHeight:{left:25,right:40},tableMiddleHeight:{left:55,right:35}};
  const before=copy(settings),r=M.resolveDisplay(settings);
  assert(r.groups[slot].includes('seating'));assert.equal(r.settings.tableWidth[slot.split('-')[0]],55);
  assert.equal(r.settings.tableWidth.left+r.settings.tableWidth.right,75);
  assert.deepEqual(copy(settings),before);
  assert.deepEqual(copy(M.rowWeights(r.settings,'left',3)),[25,55,20]);
  assert.deepEqual(copy(M.rowWeights(r.settings,'right',2)),[40,60]);
  assert.deepEqual(copy(M.rowWeights(r.settings,'right',1)),[100]);
 }
 const s={slotsPerSide:2,expandedSeating:{mode:'expanded',position:'right-middle',width:60},tableHeight:{right:90},tableMiddleHeight:{right:80}};
 const r=M.resolveDisplay(s);assert(r.groups['right-bottom'].includes('seating'));assert.equal(r.settings.expandedSeating.position,'right-middle');
 assert.deepEqual(copy(M.rowWeights(r.settings,'right',3)),[80,10,10]);
 assert(M.resolveDisplay({...s,slotsPerSide:3}).groups['right-middle'].includes('seating'));
 const classic=M.defaults();classic.slotsPerSide=3;for(const key of M.keys)classic.panels[key].enabled=false;
 Object.assign(classic.panels.seating,{enabled:true,position:'right-middle'});Object.assign(classic.panels.drinks,{enabled:true,position:'left-top'});
 const flexible=M.resolveDisplay(classic);assert.deepEqual(copy(flexible.groups['right-middle']),['seating']);assert.deepEqual(copy(flexible.groups['left-top']),['drinks']);
});
test('existing monetary totals and payments are reused; physical data remains explicitly incomplete when necessary',()=>{
 const s=root(1),p=s.persons[0],drink={name:p.name,amount:19.75,paid:5},fine={name:p.name,amount:33.5},gutter={name:p.name,count:9},before=copy(s);
 let m=M.seatMetrics(s,p,drink,fine,gutter);
 assert.deepEqual(copy(m.drinks),{count:1,amount:19.75});assert.deepEqual(copy(m.fines),{count:0,amount:33.5});
 assert.equal(m.paid,5);assert.equal(m.gutters,9);assert.deepEqual(copy(m.throws),{count:10,pins:65,average:6.5,partial:false});assert.deepEqual(s,before);
 s.personalThrows.partial=true;assert.equal(M.seatMetrics(s,p,drink,fine,gutter).throws.partial,true);
 s.personalThrows.rows=[];assert.equal(M.seatMetrics(s,p,drink,fine,gutter).throws,null);
 s.personalThrows.partial=false;assert.equal(M.seatMetrics(s,p,drink,fine,gutter).throws.count,0);
 s.personalThrows=null;assert.equal(M.seatMetrics(s,p,drink,fine,gutter).throws,null);
 assert.equal(M.seatMetrics(s,null,null,null,null).drinks,null);
});
const src=read('tests/v185-regression.cjs'),start=src.indexOf('function context(html){'),end=src.indexOf('async function settle(',start);
const dashboard=new Function('read','vm','parseHTML','assert','require','let sequence=0;const plain=x=>JSON.parse(JSON.stringify(x));'+src.slice(start,end)+';return dashboard;')(read,vm,parseHTML,assert,require);
test('real dashboard paint updates 1–16 participants, payments, corrections and throws in place; restores classic during play',()=>{
 let data=root(),receive,subscriptions=0;
 const d=dashboard({root:()=>data,subscribe:(_,cb)=>{subscriptions++;receive=cb;cb(data);return()=>{};}});
 for(const f of ['dashboard-layout','dashboard-layout-tv']){vm.runInContext(read('js/'+f+'.js'),d.c);Object.assign(d.c,d.c.window);}
 Object.defineProperty(d.document.getElementById('game-select'),'value',{value:'auto',writable:true});
 d.c.window.dashboardTest.connect('club','Test');const baseSubscriptions=subscriptions;
 const seats=()=>[...d.document.querySelectorAll('#dashboard-seating .tv-seat')],byName=name=>seats().find(el=>el.dataset.seatName===name);
 for(let n=1;n<=16;n++){
  data=root(n);receive(data);
  assert.equal(seats().length,n);
  assert.deepEqual(seats().map(x=>Number(x.querySelector('.tv-seat-number').textContent)),[...Array.from({length:Math.min(8,n)},(_,i)=>Math.min(8,n)-i),...Array.from({length:Math.max(0,n-8)},(_,i)=>i+9)]);
  assert(d.document.querySelector('.side.left #dashboard-panel-seating'));assert(byName('Spieler 1').querySelector('.seat-metric-paid').textContent.includes('5,00'));
 }
 data.persons[0].drinks.beer=3;data.persons[0].strafTotal=11.2;data.persons[0].strafen.gosse=2;data.personalThrows.rows[0].throws=11;data.personalThrows.rows[0].pins=70;receive(data);
 let cell=byName('Spieler 1');assert.deepEqual([...cell.querySelector('.seat-metrics').children].map(el=>el.className.split(' ')[1]),['seat-metric-drinks','seat-metric-fines','seat-metric-throws','seat-metric-gutters']);assert.deepEqual([...cell.querySelectorAll('.seat-metric-icon')].map(el=>el.textContent),['🍺','💶','🎳','🕳️']);assert.equal(cell.querySelector('.seat-metric-drinks strong').textContent,'6,00€');assert.equal(cell.querySelector('.seat-metric-fines strong').textContent,'11,20€');assert.equal(cell.querySelector('.seat-metric-gutters strong').textContent,'2');assert.match(cell.querySelector('.seat-metric-throws').textContent,/11 \/ 70/);
 d.c.KCDashboardLayoutTV.highlight(data,'mensch',{active:true,players:['Spieler 1','Spieler 2'],currentIndex:0});assert(byName('Spieler 1').classList.contains('is-current-thrower'));
 d.c.KCDashboardLayoutTV.highlight(data,'darts',{active:true,currentTeam:'T2'});assert(byName('Spieler 1').classList.contains('is-current-team'));
 for(const key of ['drinks','fines','gutters','throws']){data.dashboardSettings.expandedSeating[key]=false;receive(data);assert(!byName('Spieler 1').querySelector('.seat-metric-'+key));}
 data.dashboardSettings.expandedSeating.mode='classic';receive(data);assert(d.document.querySelector('.side.right #dashboard-panel-seating'));assert(!d.document.querySelector('.seat-metrics'));assert.equal(subscriptions,baseSubscriptions);
 data.dashboardSettings.expandedSeating.mode='expanded';data.dashboardSettings.expandedSeating.position='right-middle';data.dashboardSettings.expandedSeating.width=53;data.dashboardSettings.slotsPerSide=3;data.dashboardSettings.panels={counters:{enabled:true,position:'right-top'},personal:{enabled:true,position:'right-bottom'}};data.persons[0].left=true;receive(data);assert.equal(seats().length,15);assert(d.document.querySelector('#dashboard-slot-right-middle #dashboard-panel-seating'));assert(d.document.querySelector('#dashboard-slot-right-top #dashboard-panel-counters'));assert(d.document.querySelector('#dashboard-slot-right-bottom #dashboard-panel-personal'));assert.equal(subscriptions,baseSubscriptions);
});
test('direct frames and canonical settings retain expanded mode without a new data source',()=>{
 new Function('window',read('js/dashboard-link.js'))(w);
 const s=root(),before=copy(s),project=w.KCDashboardLink.project(s);
 assert.deepEqual(copy(project.dashboardSettings),s.dashboardSettings);assert.deepEqual(copy(project.personalThrows),s.personalThrows);assert.deepEqual(s,before);
});
test('settings expose mode and individual options on the existing save path',()=>{
 const src=read('js/dashboard-layout-app.js');
 assert.match(src,/dashboard-seating-mode/);assert.match(src,/dashboard-expanded-/);assert.match(src,/dashboardSettings=M.resolve\(draft\).settings/);assert.match(src,/persistState\(\);if\(!\(await saveToFirestore\(false\)\)\)/);
});
test('app persists the selected expanded options through the existing club save and restores the original arrangement', {timeout:60000},async()=>{
 const source=read('tests/v230-player-rows.cjs'),{app}=new Function('require','__dirname',source.slice(0,source.indexOf('const keys='))+';return {app};')(require,__dirname);
 const a=await app(),d=a.document; a.run('persistState()');assert(await a.c.KCSharedSync.waitForUpload());const before=copy(a.db.root().persons);
 const select=d.getElementById('dashboard-seating-mode');
 for(const opt of select.querySelectorAll('option'))if(opt.value==='expanded')opt.setAttribute('selected','');else opt.removeAttribute('selected');
 select.onchange();
 for(const key of ['gutters','throws']){const check=d.getElementById('dashboard-expanded-'+key);assert(check);check.checked=true;check.onchange();}
 const width=d.getElementById('dashboard-expanded-width');width.value='46';width.oninput();
 const third=d.getElementById('dashboard-three-rows');third.checked=true;third.onchange();
 const position=d.getElementById('dashboard-position-seating');for(const opt of position.querySelectorAll('option'))if(opt.value==='right-middle')opt.setAttribute('selected','');else opt.removeAttribute('selected');position.onchange();
 const middle=d.getElementById('dashboard-table-middle-height-right');middle.value='30';middle.oninput();
 assert(await a.c.KCDashboardSettingsApp.save());assert(await a.c.KCSharedSync.waitForUpload());
 const settings=copy(a.db.root().dashboardSettings);assert.deepEqual(settings.expandedSeating,{mode:'expanded',drinks:true,fines:true,gutters:true,throws:true,wide:false,width:46,position:'right-middle',hideDuplicates:true});
 assert.deepEqual(copy(a.db.root().persons),before);assert.equal(settings.slotsPerSide,3);assert.equal(settings.tableMiddleHeight.right,30);
 const mode=d.getElementById('dashboard-seating-mode');
 for(const opt of mode.querySelectorAll('option'))if(opt.value==='classic')opt.setAttribute('selected','');else opt.removeAttribute('selected');
 mode.onchange();assert(await a.c.KCDashboardSettingsApp.save());assert(await a.c.KCSharedSync.waitForUpload());
 assert.equal(a.db.root().dashboardSettings.expandedSeating.mode,'classic');assert.deepEqual(copy(a.db.root().dashboardSettings.panels),settings.panels);
});
test('Chromium: full seating and stage stay separate at laptop and TV resolutions', {skip:!process.env.CHROMIUM_PATH&&'Working Chromium required',timeout:120000},async()=>{
 const {isolated}=require('./helpers/seven-dashboard-fixture.cjs');
 const browser=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage();await page.route('**/*',r=>r.abort());await page.setContent(isolated(read('dashboard.html')));
  const html=read('dashboard.html'),from=html.indexOf('function dashboardTeamKey'),end=html.indexOf('let seenAnnouncementId',from);
  await page.addScriptTag({content:read('js/dashboard-layout.js')+'\n'+read('js/dashboard-layout-tv.js')+'\n'+
   'var state,seatingLive=null;const $=id=>document.getElementById(id),fmt=new Intl.NumberFormat("de-DE",{style:"currency",currency:"EUR"});\n'+html.slice(from,end)});
  for(const [width,height] of [[1280,720],[1366,768],[1920,1080]]){
   await page.setViewportSize({width,height});
   for(const count of [1,4,8,12,16])for(const wide of [false,true]){
    const data=root(count);data.dashboardSettings.expandedSeating.wide=wide;
    await page.evaluate(input=>{state=input;KCDashboardLayoutTV.apply(input.dashboardSettings);
     renderDashboardSeating(input.persons,input.persons.map(p=>({name:p.name,amount:p.drinks.beer*2,paid:p.paid})),input.persons.map(p=>({name:p.name,amount:p.strafTotal})),input.persons.map(p=>({name:p.name,count:p.strafen.gosse})));
     KCDashboardLayoutTV.highlight(input,'mensch',{active:true,players:input.persons.map(p=>p.name),currentIndex:0});KCDashboardLayoutTV.resizeSeating();
    },data);
    const sizes=await page.evaluate(()=>{
     const panel=document.querySelector('#dashboard-seating'),stage=document.querySelector('.stage'),left=document.querySelector('.side.left'),rect=left.getBoundingClientRect(),game=stage.getBoundingClientRect(),cells=[...panel.querySelectorAll('.tv-seat')];
     return {stacked:cells.every(c=>{const rows=[c.querySelector('.seat-stat-header'),...c.querySelector('.seat-metrics').children];return rows.length===5&&rows.every((row,i)=>i===0||rows[i-1].getBoundingClientRect().bottom<=row.getBoundingClientRect().top+.5);}),count:cells.length,active:cells.filter(c=>c.classList.contains('is-current-thrower')).length,overlap:rect.right-game.left,gameWidth:game.width,clipped:cells.filter(c=>c.scrollHeight>c.clientHeight+3||[...c.querySelectorAll('.seat-metric')].some(m=>m.scrollWidth>m.clientWidth+2)).map(c=>({name:c.dataset.seatName,height:c.clientHeight,scrollHeight:c.scrollHeight,metrics:[...c.querySelectorAll('.seat-metric')].map(m=>({text:m.textContent,width:m.clientWidth,scrollWidth:m.scrollWidth,font:getComputedStyle(m).fontSize}))}))};
    });
    assert.equal(sizes.count,count);assert(sizes.stacked,'five separate lines per seat');assert.equal(sizes.active,1);assert(sizes.overlap<=0&&sizes.gameWidth>width*.40,JSON.stringify({width,height,wide,count,sizes}));assert.deepEqual(sizes.clipped,[],JSON.stringify({width,height,wide,count,sizes}));
    if(count===16&&process.env.TABLET_SCREENSHOT_DIR){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.TABLET_SCREENSHOT_DIR,'v422-seating-'+width+'-'+(wide?'wide':'normal')+'.png')});}
   }
   await page.evaluate(()=>{state.dashboardSettings.expandedSeating.mode='classic';KCDashboardLayoutTV.apply(state.dashboardSettings);renderDashboardSeating(state.persons);});
   assert.equal(await page.locator('.side.right #dashboard-seating .tv-seat').count(),16);assert.equal(await page.locator('.seat-metrics').count(),0);
   const compact=root(4);Object.assign(compact.dashboardSettings,{slotsPerSide:3,tableHeight:{right:20},tableMiddleHeight:{right:60},panels:{drinks:{enabled:false},fines:{enabled:false},gutters:{enabled:false},counters:{enabled:true,position:'right-top'},personal:{enabled:true,position:'right-bottom'}}});
   Object.assign(compact.dashboardSettings.expandedSeating,{position:'right-middle',width:50,hideDuplicates:false});
   await page.evaluate(input=>{state=input;KCDashboardLayoutTV.apply(input.dashboardSettings);renderDashboardSeating(input.persons,input.persons.map(p=>({name:p.name,amount:p.drinks.beer*2,paid:p.paid})),input.persons.map(p=>({name:p.name,amount:p.strafTotal})),input.persons.map(p=>({name:p.name,count:p.strafen.gosse})));KCDashboardLayoutTV.resizeSeating();},compact);
   const positions=await page.evaluate(()=>{const boxes=[...document.querySelectorAll('.side.right .dashboard-panel-slot')],rects=boxes.map(box=>box.getBoundingClientRect()),sum=rects.reduce((n,r)=>n+r.height,0);return {ids:boxes.map(b=>b.id),fractions:rects.map(r=>r.height/sum),overlap:rects.slice(1).some((r,i)=>r.top<rects[i].bottom-.5),seat:!!document.querySelector('#dashboard-slot-right-middle #dashboard-seating'),stage:document.querySelector('.stage').getBoundingClientRect().right<=rects[0].left+.5};});
   assert.deepEqual(positions.ids,['dashboard-slot-right-top','dashboard-slot-right-middle','dashboard-slot-right-bottom']);
   assert(positions.seat&&positions.stage&&!positions.overlap);assert(Math.abs(positions.fractions[1]-.6)<.04,JSON.stringify(positions));
  }
 }finally{await browser.close();}
});

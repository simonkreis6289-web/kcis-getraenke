const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{parseHTML}=require('linkedom'),{parse}=require('cssom');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),plain=x=>JSON.parse(JSON.stringify(x));
const previous=read('tests/v187-regression.cjs'),fixture=new Function('require','__dirname',previous.slice(0,previous.indexOf("test('every start"))+';return fixture;')(require,__dirname);
const coreSource=read('tests/v186-regression.cjs'),core=new Function('require','__dirname',coreSource.slice(0,coreSource.indexOf('\ntest('))+';return {g,ctx,start,step,roll};')(require,__dirname);
function ui(){const f=fixture();vm.runInContext(read('js/game-throw-keypad.js'),f.c);vm.runInContext(read('js/game-inputs.js'),f.c);return f;}
function extract(source,name){const a=source.indexOf('function '+name+'('),b=source.indexOf('\n}\n',a)+2;assert(a>=0&&b>a,name);return source.slice(a,b);}
const starts=async(c,key)=>{if(key==='tannenbaum')c.startTannenbaumSetup();else if(key==='darts')c.startDartsGame();else if(key==='lotterie'){await c.startLotterieGameFinal('C');c.lotterieState.columns=[1];}else if(key==='tiberius')c.startTiberiusGameFinal('C');else if(key==='mensch')c.startMenschGameFinal('C');else if(key==='plusminus')c.startPlusminusGame();else if(key.startsWith('haus'))c.startHausGame(key==='haushoch'?'hoch':'tief');else if(key==='sichern')c.startSichernGame();else if(key==='fuchsjagd')c.startFuchsjagdGame();else if(key==='tor')c.startTorGame();else if(key==='sechstage')await c.startSechsGame();else if(['blackjack','gluecksspirale'].includes(key))await c.startTableGame(key);else await c.indStart(key,key==='hindernis'?c.gameSetupNames(key)[0]:null);};
function render(c,key){if(key.startsWith('haus'))c.renderHausGame(key==='haushoch'?'hoch':'tief');else if(['blackjack','gluecksspirale'].includes(key))c.renderTableGame(key);else if(['siebener','hindernis'].includes(key))c.renderIndividualGame(key);else c[({tannenbaum:'renderTannenbaum',darts:'renderDarts',lotterie:'renderLotterie',tiberius:'renderTiberius',mensch:'renderMenschGame',plusminus:'renderPlusminusGame',sichern:'renderSichernGame',fuchsjagd:'renderFuchsjagdGame',tor:'renderTorGame',sechstage:'renderSechsGame'})[key]]();}
test('hurdle prices use the proportion of missing pins, rounding only the final amount up to a cent',()=>{
 for(const [baseCents,target,score,cents] of [[500,100,77,115],[500,90,87,17],[100,90,89,2],[1,500,499,1],[500,100,100,0],[500,100,112,0],[0,90,1,0],[333,90,0,333],[500,100,0,500],[100,20,19,5]])assert.equal(core.g.hurdleEndCents({baseCents,target},score),cents,[baseCents,target,score].join('/'));
});
test('real finish books the new cent amount once, preserving obstacle fees and freeing winners',()=>{
 const config={target:100,baseCents:500,rules:[]};let s=core.start('hindernis',config);s.scores={A:100,B:77};s.readyToFinish=true;s.bookings=[{id:'old_obstacle',personName:'B',amountCents:20,reason:'Hindernis'}];const out=core.step(s,'finish');assert.equal(out.state.settlementVersion,2);assert.deepEqual(plain(out.effect.moneyAdded.map(x=>[x.personName,x.amountCents])),[['B',115]]);assert.equal(out.state.bookings[0].amountCents,20);const repeat=core.g.command(out.state,out.request,core.ctx);assert.deepEqual(plain(repeat.state.bookings),plain(out.state.bookings));assert.equal(core.g.settlementCents(out.state,'A'),0);assert.equal(core.g.settlementCents(out.state,'B'),115);
});
test('existing completed settlements retain the amount actually booked; unfinished games use the new formula',()=>{
 let s=core.start('hindernis',{target:100,baseCents:500,rules:[]});s.scores={A:100,B:77};s.winners=['A'];assert.equal(core.g.settlementCents(s,'B'),115);s.finished=true;s.bookings=[{personName:'B',amountCents:423,reason:'Hindernislauf · Endabrechnung'}];assert.equal(core.g.settlementCents(s,'B'),423);const view=new Function('KCIndividual',read('js/games/individual-view.js')+';return renderIndividualBoard;')(core.g),{document}=parseHTML(view(s));assert(document.documentElement.textContent.includes('4,23 €'));assert(document.documentElement.textContent.includes('bisheriger Wertung'));
});
test('settings, app, dashboard and shared rule text describe the same new calculation',()=>{
 const s=core.start('hindernis',{target:90,baseCents:500,rules:[]}),view=new Function('KCIndividual',read('js/games/individual-view.js')+';return renderIndividualBoard;')(core.g);assert(view(s).includes('fehlende Punkte / 90'));for(const p of ['getraenke-abrechnung.html','js/game-rules.js']){assert(read(p).includes('fehlende Punkte'));assert(!read(p).includes('abzüglich eines Cents'));}assert(!read('js/games/individual-view.js').includes('minus 1 Cent'));
});
test('active games share a top input except lottery, which keeps its board-cell entry',async()=>{
 for(const key of ['tannenbaum','darts','lotterie','tiberius','mensch','plusminus','sichern','fuchsjagd','tor','sechstage','blackjack','gluecksspirale','siebener','hindernis']){
  const {c,document}=ui();await starts(c,key);
  const board=document.getElementById(key==='sechstage'?'sechs-board':key==='fuchsjagd'?'fuchs-board':key==='darts'?'darts-game-area':key+'-board');
  // Die alten Renderer sind in diesem Fixture durch die echten Klassenstrukturen ihrer Eingaben vertreten.
  if(['mensch','plusminus'].includes(key))board.innerHTML='<div class="game-throw-toolbar"><strong>Am Wurf</strong><button class="pinpad-btn" onclick="x()">1</button><button class="pinpad-btn" onclick="x()">Gosse</button></div><table></table>';
  if(key==='sichern')board.innerHTML='<div class="sichern-grid"></div><div class="sichern-controls"><div class="sichern-buttons"><button onclick="sichernThrow(1)">1</button><button onclick="sichernSave()">Sichern</button></div></div>';
  if(key==='fuchsjagd')board.innerHTML='<div class="fox-top"></div><div class="fox-turn">Am Wurf</div><div class="fox-actions"><button onclick="applyFuchsjagdThrow(1)">1</button></div><table></table>';
  if(key==='tor')board.innerHTML='<div class="tor-scoreboard"></div><div class="tor-turn">Am Zug</div><div class="tor-pins"><button onclick="torTogglePin(1)">1</button></div><div class="tor-actions"><button onclick="torThrow()">Treffer</button></div>';
  render(c,key);const panel=document.getElementById('tab-'+key),card=panel.querySelector(':scope>.game-input-panel');if(key==='lotterie'){assert(!card);continue;}assert(card,key);assert.equal(panel.querySelectorAll(':scope>.game-input-panel').length,1,key);assert(card.compareDocumentPosition(board)&4,key);
  if(key!=='tor')assert.equal(card.querySelectorAll('.game-pinpad-numbers button').length,10,key);
  c.gameSetupState(key).active=false;c.applyGameInputLayout(key);assert(!panel.querySelector(':scope>.game-input-panel'),key+' reset');
 }
});
test('real six-day rendering keeps the throwing controls above the tracks and day table, including reduced pin sets',async()=>{
 const {c,document}=ui();await c.startSechsGame();c.sechstageState.turn.standing=4;c.renderSechsGame();const card=document.querySelector('#tab-sechstage>.game-input-panel');assert(card.querySelector('.six-player-turn'));assert(card.querySelector('.six-turnline'));assert(card.querySelector('.game-pinpad'));assert(!document.querySelector('#sechs-board .six-pinpad'));assert(document.querySelector('#sechs-board .six-tracks'));assert(document.querySelector('#sechs-board .six-score-table'));assert(card.querySelector('[data-pin="5"]').disabled);assert(!card.querySelector('[data-pin="4"]').disabled);c.renderSechsGame();assert.equal(document.querySelectorAll('#tab-sechstage>.game-input-panel').length,1);
});
test('real Blackjack cards and individual-game choices remain reachable in the top area across phase changes',async()=>{
 const {c,document}=ui();await c.startTableGame('blackjack');assert(document.querySelector('#tab-blackjack>.game-input-panel .tg-private-score'));c.blackjackState.stopped=c.blackjackState.players.slice();c.blackjackState.currentIndex=0;c.renderTableGame('blackjack');assert(document.querySelector('#tab-blackjack>.game-input-panel .bj-card-picker'));
 await c.indStart('siebener');c.siebenerState.turn=[4,5];c.renderIndividualGame('siebener');assert(document.querySelector('#tab-siebener>.game-input-panel .ind-place'));assert(document.querySelector('#tab-siebener>.game-input-panel button[onclick="indPlace(14)"]'));
});
test('new input buttons keep existing handlers and disabled state instead of duplicating bookkeeping',async()=>{
 const {c,document}=ui();await c.startSechsGame();const button=document.querySelector('#tab-sechstage>.game-input-panel button[data-pin="2"]');assert.equal(button.getAttribute('onclick'),"sechsThrow('pins',2)");vm.runInContext('sechsBusy=true',c);c.renderSechsGame();assert(document.querySelector('#tab-sechstage>.game-input-panel button[data-pin="2"]').disabled);vm.runInContext('sechsBusy=false',c);c.renderSechsGame();assert(!document.querySelector('#tab-sechstage>.game-input-panel button[data-pin="2"]').disabled);
});
test('legacy handlers retain selected house position and lottery target with a duplicate-click guard',async()=>{
 const {c,document}=ui();c.startHausGame('hoch');c.gameInputPlace('hoch',2);let args; c.hausThrow=async(...a)=>args=a;await c.gameInputThrow('haushoch',7,false);assert.deepEqual(args,['hoch',7,false,2]);
 await c.startLotterieGameFinal('C');c.lotterieState.columns=[1];let release,calls=0;c.confirmLotterieThrow=async pins=>{calls++;assert.equal(pins,8);assert.equal(c.lotterieEdit.person,'C');assert.equal(c.lotterieEdit.colIndex,0);await new Promise(resolve=>release=resolve);};const pending=c.gameInputThrow('lotterie',8);assert(!document.querySelector('#tab-lotterie>.game-input-panel'));await c.gameInputThrow('lotterie',8);assert.equal(calls,1);release();await pending;assert(!document.querySelector('#tab-lotterie>.game-input-panel'));
});
test('Tannenbaum and Darts route special throws through the existing player/penalty dialogs',async()=>{
 const {c}=ui();c.startTannenbaumSetup();c.startDartsGame();let route;c.openTannenbaumPenaltyPlayerModal=(...a)=>route=a;c.gameInputTeam('tannenbaum','T2');await c.gameInputThrow('tannenbaum',9);assert.deepEqual(route,['9er','T2',9]);await c.gameInputThrow('tannenbaum',0,true);assert.deepEqual(route,['gosse','T2',null]);c.openDartsPenaltyPlayerModal=(...a)=>route=a;c.dartsState.valueMap.kranz=70;c.gameInputTeam('darts','T2');await c.gameInputThrow('darts',12);assert.deepEqual(route,['kranz','T2',70]);
});
test('TV bought-throw indicators use bordered DOM circles for both colors and retain safe player text',()=>{
 const {document}=parseHTML('<div id="gutters"></div>'),html=read('dashboard.html'),listLine=html.split('\n').find(l=>l.startsWith('function list(')),env={document,state:{wurfSettings:{maxBuys:3}},$:id=>document.getElementById(id)};const f=new Function('env','with(env){'+extract(html,'buyThrowIndicators')+'\n'+listLine+';return {buyThrowIndicators,list};}')(env),p={boughtThrows:1},box=f.buyThrowIndicators(p);assert.equal(box.querySelectorAll('.tv-buy-free').length,2);assert.equal(box.querySelectorAll('.tv-buy-used').length,1);assert.equal(box.getAttribute('aria-label'),'1 von 3 Würfen gekauft');assert(!box.textContent.includes('🟢'));f.list('gutters',[{name:'<img onerror=x>',person:p}],()=> '1 ×','Leer');assert(!document.querySelector('img'));assert(document.getElementById('gutters').textContent.includes('<img onerror=x>'));env.state.wurfSettings.maxBuys=0;assert.equal(f.buyThrowIndicators(p).children.length,0);
});
test('TV gutter tally retains the exact count, limits marks to 15 and highlights tied leaders',()=>{
 const {document}=parseHTML('<div id="gutters"></div>'),html=read('dashboard.html');
 const listLine=html.split('\n').find(line=>line.startsWith('function list('));
 const env={document,$:id=>document.getElementById(id)};
 const {list,decorateGutterRows}=new Function('env','with(env){'+listLine+'\n'+extract(html,'fitGutterText')+'\n'+extract(html,'decorateGutterRows')+';return {list,decorateGutterRows};}')(env);
 const scores=[{name:'A',count:19},{name:'B',count:19},{name:'C',count:5},{name:'D',count:0},{name:'E',count:-1}];
 list('gutters',scores,row=>row.count+' ×','Leer');
 decorateGutterRows(scores,['A','B']);
 const lines=[...document.querySelectorAll('.listrow')];
 assert.deepEqual(lines.map(line=>line.querySelector('.gutter-tally').children.length),[15,15,5,0,0]);
 assert.deepEqual(lines.map(line=>line.querySelector('.value').textContent),['19 ×','19 ×','5 ×','0 ×','-1 ×']);
 assert.deepEqual(lines.filter(line=>line.classList.contains('gutter-leader')).map(line=>line.querySelector('.name').textContent),['A','B']);
});
test('TV Blackjack active styling covers every cell and overrides the white TV table cells',()=>{
 const css=read('css/table-games.css'),rule=[...parse(css).cssRules].find(r=>r.selectorText?.includes('.tg-tv-board .tg-board .tg-current>th'));assert(rule);assert.equal(rule.style.getPropertyValue('background'),'#f6b900');const {document}=parseHTML('<div class="tg-tv-board"><div class="tg-board"><table><tbody><tr class="tg-current"><th>A</th><td>2</td><td>3</td><td>5</td><td>Am Wurf</td></tr><tr><th>B</th><td>0</td></tr></tbody></table></div></div>');assert.equal(document.querySelectorAll(rule.selectorText).length,5);assert(!document.querySelector('tr:not(.tg-current)>td').matches(rule.selectorText));
});
test('lottery target order stays frozen after a starter draw',async()=>{
 const {c}=ui();await c.startLotterieGameFinal('B');c.lotterieState.columns=[1];assert.equal(c.getLotteriePlayers()[0].name,'B');assert.equal(c.gameInputTarget().name,'B');c.seatingOrder.reverse();assert.equal(c.gameInputTarget().name,'B');
});

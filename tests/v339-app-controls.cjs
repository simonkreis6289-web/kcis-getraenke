const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{parseHTML}=require('linkedom');
const read=p=>fs.readFileSync(p,'utf8'),copy=x=>JSON.parse(JSON.stringify(x));
const source=read('tests/v230-player-rows.cjs');
const {app}=new Function('require','__dirname',source.slice(0,source.indexOf('const keys='))+';return {app};')(require,__dirname);
test('Abschreibung animation redraws retain exactly one normalized upper keypad and the header undo without duplicate board buttons',async()=>{
 const a=await app();await a.c.indStart('abschreibung');
 const panel=a.document.getElementById('tab-abschreibung'),board=a.document.getElementById('abschreibung-board');
 function check(){
  assert.equal(panel.querySelectorAll(':scope > .game-input-panel').length,1);
  assert.equal(panel.querySelectorAll('.game-pinpad').length,1);
  assert.equal(panel.querySelectorAll('.game-pinpad [data-pin]').length,10);
  assert.equal(panel.querySelectorAll('.game-pinpad [data-throw-kind]').length,2);
  assert.equal(board.querySelectorAll('.ind-pinpad,.extra-controls,button[onclick*="undo"]').length,0,'no raw controls after a direct animation redraw');
  assert(panel.querySelector('[data-game-undo="abschreibung"]'));
 }
 check();
 await a.c.indAction('abschreibung','throw',{kind:'pins',pins:4});assert(await a.c.KCSharedSync.waitForUpload());check();
 const saved=copy(a.run('getFirestoreState()'));
 for(let i=0;i<3;i++){a.c.renderExtraGame('abschreibung');check();}
 assert.deepEqual(copy(a.run('getFirestoreState()')),saved,'animation repaints do not change game, bookings or statistics');
 const undo=panel.querySelector('[data-game-undo="abschreibung"]');assert(!undo.disabled);await a.c.undoGameAction('abschreibung',undo);assert(await a.c.KCSharedSync.waitForUpload());check();assert.equal(a.c.indGet('abschreibung').history.length,0);
});

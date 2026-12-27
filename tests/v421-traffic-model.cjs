const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
// Isolated deterministic scheduling model, not Firebase billing or a real full-game engine test.
function simulate({clockEvery,presenceEvery,pollEvery,rootDirectReads}){
 const seconds=5*3600,actions=1000+300+150+20*2,clock=Math.floor(seconds/clockEvery),presence=presenceEvery?Math.floor(seconds/presenceEvery):0,poll=pollEvery?Math.floor(seconds/pollEvery):0;
 const batches=actions+clock,tabletReads=batches*2,tabletWrites=batches*2,rootReads=rootDirectReads?batches:0;
 return {actions,clock,presence,poll,rootReads,reads:tabletReads+rootReads+presence+poll,writes:tabletWrites+presence,deletes:0};
}
test('isolated five-hour traffic model compares baseline with V421 stable direct state',()=>{
 const old=simulate({clockEvery:10,presenceEvery:45,pollEvery:0,rootDirectReads:true});
 const next=simulate({clockEvery:60,presenceEvery:0,pollEvery:0,rootDirectReads:false});
 assert.equal(old.actions,1490);assert.equal(next.clock,300);assert(next.reads<old.reads);assert(next.writes<old.writes);
 const tablet=fs.readFileSync('js/tablet-sync.js','utf8'),dashboard=fs.readFileSync('dashboard.html','utf8');assert.match(tablet,/stage\(\{\.\.\.state,tabletClock:[\s\S]*?\},60000\)/);assert.match(dashboard,/if\(tvDirect\|\|rootPaused\|\|firstSnapshot\)return/);
 console.log('SCHEDULING MODEL only',JSON.stringify({old,next}));
});

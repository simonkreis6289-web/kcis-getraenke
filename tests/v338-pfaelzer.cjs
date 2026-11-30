const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{parseHTML}=require('linkedom');
test('Pfälzerspiel renders real five-bar tally groups beside a separate count and preserves the configured amount',()=>{
 const c={};c.window=c;vm.createContext(c);for(const p of ['js/game-player-rows.js','js/games/extra-view.js'])vm.runInContext(fs.readFileSync(p,'utf8'),c);
 for(const count of [0,1,4,5,7,12]){
  const s={id:'game',gameKey:'pfaelzer',active:true,players:['A'],scores:{A:count},ownNumbers:{A:2},rows:{A:[]},config:{strichCents:20}},saved=JSON.stringify(s),doc=parseHTML(c.pfaelzerTable(s,['A'],'A',cents=>(cents/100).toFixed(2)+' €')).document;
  assert.deepEqual([...doc.querySelectorAll('thead th')].map(th=>th.textContent),['Kegler','Eigene Zahl','Striche','Anzahl','Betrag','Würfe']);assert.equal(doc.querySelectorAll('.pfaelzer-marks svg').length,Math.ceil(count/5));assert.equal(doc.querySelectorAll('.pfaelzer-marks path').length,count);assert.equal(doc.querySelectorAll('.pfaelzer-marks [d="M2 19L23 2"]').length,Math.floor(count/5));assert.equal(doc.querySelector('.pfaelzer-count').textContent,String(count));assert.equal(doc.querySelector('tbody tr').children[4].textContent,(count*.2).toFixed(2)+' €');assert.equal(JSON.stringify(s),saved);
 }
});

const fs=require('node:fs'),path=require('node:path'),read=p=>fs.readFileSync(p,'utf8');
async function populated(count=8,prepare){
 const source=read('tests/v230-player-rows.cjs'),{app}=new Function('require','__dirname',source.slice(0,source.indexOf('const keys='))+';return {app};')(require,path.join(__dirname,'..')),a=await app();
 a.run(`
 const sampleNames=['Julian','Marcel','Marco','David','Daniel','Simon','Alex','Marius','Alexander Mustermann','Spieler mit langem Namen','Nico','Peter','Jörg','André','Gastkegler','Sauftourist'];
 persons=Array.from({length:${count}},(_,i)=>({...JSON.parse(JSON.stringify(persons[0])),name:sampleNames[i],tisch:i%2?'T2':'T1',arrivalTime:'20:28',isGuest:i===14,isDrinksOnly:i===15}));
 seatingOrder=Array(16).fill('');persons.filter(p=>!p.isDrinksOnly).forEach((p,i)=>{seatingOrder[(i%2?8:0)+Math.floor(i/2)]=p.name;});
 const samplePenalties=['Gosse','9er','Kranz','Durchgeworfen','Klingel','1. Verlierer','2. Verlierer','3. Verlierer','Kugel bringen','Lustwurf','Schnapszahl','Kugel fällt','Verhungern','Anschreiben'];
 STRAFEN=samplePenalties.map((label,i)=>({key:'s'+i,label}));strafPrices=Object.fromEntries(STRAFEN.map(s=>[s.key,.5]));
 persons.forEach(p=>{p.strafen=Object.fromEntries(STRAFEN.map((s,i)=>[s.key,i%3]));});
 DRINKS=Array.from({length:10},(_,i)=>({key:'d'+i,label:'Getränk '+(i+1),price:2.5}));
 renderAll();persistState();
 `);
 for(const key of ['boerse','tausend','poker','ansagen'])await a.c.indStart(key);
 a.c.startHausGame('hoch');a.c.startHausGame('tief');
 a.run('lotterieState.columnCount=8;lotterieState.columns=[.5,1,1.5,2,2.5,3,4,5];');await a.c.startLotterieGameFinal('Julian');
 a.c.openLotterieThrowModal('Julian',0);
 const lottery=a.document.getElementById('lotterie-throw-modal');lottery.classList.add('hidden');
 a.c.openRoundModal();a.document.getElementById('round-person-select').value='Julian';a.c.handleRoundPersonChange();a.document.getElementById('round-modal').classList.add('hidden');
 if(prepare)await prepare(a);
 return a.document.toString();
}
module.exports={populated};
if(require.main===module)populated(Number(process.argv[3])||8).then(html=>{fs.writeFileSync(process.argv[2],require('./app-display-fixture.cjs').isolated(html));process.exit(0);}).catch(e=>{console.error(e);process.exit(1);});

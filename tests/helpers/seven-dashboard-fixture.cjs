const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
async function populated(){
 const source=read('tests/v230-player-rows.cjs'),{app,tv}=new Function('require','__dirname',source.slice(0,source.indexOf('const keys='))+';return {app,tv};')(require,path.join(root,'tests'));
 const a=await app();
 a.run(`persons=Array.from({length:16},(_,i)=>({...JSON.parse(JSON.stringify(persons[0])),name:['Julian','Marcel','Marco','David','Daniel','Simon','Alex','Marius','Alexander Mustermann','Peter','Nico','Jörg','André','Kai','Gastkegler','Dominik'][i],present:true,tisch:i<8?'T2':'T1'}));seatingOrder=persons.map(p=>p.name);persistState();`);
 await a.c.indStart('siebener');await a.c.KCSharedSync.waitForUpload();
 await a.c.indAction('siebener','throw',{kind:'pins',pins:3});await a.c.indAction('siebener','throw',{kind:'pins',pins:5});await a.c.KCSharedSync.waitForUpload();
 const d=tv(a.db);d.c.window.dashboardTest.paint();
 const shell=d.document.getElementById('game-body').innerHTML;
 a.run(`persons.forEach((p,i)=>p.present=[0,1,2,3,8,9,10,11].includes(i));persistState();`);await a.c.KCSharedSync.waitForUpload();d.update();
 const seats=d.document.getElementById('dashboard-seating').innerHTML;
 return {html:d.document.toString(),shell,seats,state:JSON.parse(JSON.stringify(a.c.indGet('siebener')))};
}
function isolated(html){return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link[^>]+rel="stylesheet"[^>]*>/gi,tag=>{const f=tag.match(/href="([^"?]+)/)?.[1];return f?.startsWith('css/')?'<style>'+read(f)+'</style>':'';});}
module.exports={populated,isolated};
if(require.main===module)populated().then(f=>{fs.writeFileSync(process.argv[2],JSON.stringify(f));process.exit(0);}).catch(e=>{console.error(e);process.exit(1);});

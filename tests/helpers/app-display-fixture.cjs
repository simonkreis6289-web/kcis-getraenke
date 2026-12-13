const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'../..'),read=file=>fs.readFileSync(path.join(root,file),'utf8');
async function populated(){
 const source=read('tests/v230-player-rows.cjs');
 const {app}=new Function('require','__dirname',source.slice(0,source.indexOf('const keys='))+';return {app};')(require,path.join(root,'tests'));
 const a=await app();
 a.run("persons[0].name='Alexander Mustermann'; persons[1].name='Spieler mit langem Namen'; DRINKS=Array.from({length:10},(_,i)=>({key:'d'+i,label:'Getränk '+(i+1),price:2.5})); renderAll();");
 for(const key of ['boerse','tausend','poker','ansagen']) { await a.c.indStart(key); }
 a.c.startHausGame('hoch');a.c.startHausGame('tief');
 return a.document.toString();
}
function isolated(html,options={}){
 const raw=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link[^>]+rel="stylesheet"[^>]*>/gi,tag=>{
  if(options.omitWorkspace&&tag.includes('css/tablet-workspace.css'))return '';
  if(options.linkedStyles)return tag;
  const file=tag.match(/href="([^"?]+)/)?.[1];return file?.startsWith('css/')?'<style>'+read(file)+'</style>':'';
 });
 return raw.replace(/<\/head>/i,(options.linkedStyles?'<script src="js/app-layout.js"></script></head>':`<script>${read('js/app-layout.js')}</script></head>`)).replace(/<\/body>(?![\s\S]*<\/body>)/i,`<script>${options.omitWorkspace?'':read('js/tablet-workspace.js')}</script><script>${read('js/table-headers.js')}</script><script>
 document.getElementById('loading-screen')?.remove();
 document.getElementById('club-start-screen')?.remove();
 window.displaySample=function(view){
   for(const node of document.querySelectorAll('.main-panel'))node.classList.add('hidden');
   for(const node of document.querySelectorAll('.main-panel > [id^="tab-"]'))node.classList.add('hidden');
   for(const node of document.querySelectorAll('.modal-overlay'))node.classList.add('hidden');
   const main=['attendance','seating'].includes(view)?'organisation':view==='settings'?'verwaltung':view==='drinks'?'getraenke':view==='penalties'?'strafen':'spiele';
   document.getElementById('main-'+main).classList.remove('hidden');
   document.getElementById('tab-'+(view==='attendance'?'anwesenheit':view==='seating'?'sitzordnung':view==='settings'?'einstellungen':view==='drinks'?'getraenke-uebersicht':view==='penalties'?'strafen-uebersicht':view)).classList.remove('hidden');
 };
 window.displaySample('settings');
 </script></body>`);
}
module.exports={populated,isolated};
if(require.main===module)populated().then(html=>{fs.writeFileSync(process.argv[2],isolated(html));process.exit(0);}).catch(error=>{console.error(error);process.exit(1);});

const fs=require('node:fs');
async function populated(extra){
 return require('./all-games-tablet-fixture.cjs').populated(16,async a=>{
  const locked=a.c.gameSetupLocked;
  a.c.gameSetupLocked=()=>false;
  const host=a.document.createElement('div');host.id='workspace-setup-samples';host.className='hidden';
  for(const game of a.c.KCGameOverview.catalog){
   a.c.gameSetupDraft(game.key).editing=true;
   const sample=a.document.createElement('section');sample.id='workspace-setup-'+game.key;sample.dataset.workspaceSetup=game.key;sample.className='hidden';
   sample.innerHTML=a.c.gameSetupMarkup(game.key);
   const start=a.document.querySelector('[data-game-start-panel="'+game.key+'"]');
   if(start){const clone=start.cloneNode(true);clone.hidden=false;clone.classList.remove('hidden');for(const el of clone.querySelectorAll('[id]'))el.id='workspace-copy-'+el.id;sample.append(clone);}
   host.append(sample);
  }
  a.document.getElementById('main-spiele').append(host);a.c.gameSetupLocked=locked;
 },async a=>{
  a.run("dashboardSettings=KCDashboardLayout.defaults();for(const panel of Object.values(dashboardSettings.panels))panel.enabled=true;KCDashboardSettingsApp.render();KCGameOverview.renderHub();");
  const notes=[{id:'one',text:'Sommerfest vorbereiten: Angebote vergleichen, Fahrgemeinschaften abstimmen und den Termin gemeinsam festlegen. Diese längere Notiz muss auf dem Tablet vollständig lesbar bleiben.',priority:'high',createdAt:'2026-12-10T12:00:00Z',targetDate:'2026-12-20',done:false},{id:'two',text:'Getränkebestand für den nächsten Kegelabend prüfen.',priority:'normal',createdAt:'2026-12-11T12:00:00Z',done:true}];
  a.document.querySelector('#club-notes-reader [data-content-body]').innerHTML=notes.map(n=>a.c.KCClubContent.noteMarkup(n,n.text,false,true)).join('');
  a.document.querySelector('#club-statutes-reader [data-content-body]').innerHTML=a.c.KCClubContent.statutesMarkup('§ 1 – KC Invaliden Schwadron\nDer Club trifft sich regelmäßig zum Kegeln. Termine, Beiträge und Absprachen werden gemeinsam festgelegt.\n\n§ 2 – Organisation\n• Mitglieder informieren die Spielleitung rechtzeitig.\n• Gäste sind herzlich willkommen.');
  if(extra)await extra(a);
 });
}
module.exports={populated};
if(require.main===module)populated().then(html=>{fs.writeFileSync(process.argv[2],html);process.exit(0);}).catch(e=>{console.error(e);process.exit(1);});

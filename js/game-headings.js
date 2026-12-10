/* Only redundant board titles are removed; the page heading and game information stay. */
(()=>{
 const titles={tannenbaum:['Tannenbaum'],darts:['Darts'],lotterie:['Lotterie'],tiberius:['Tiberius'],mensch:['Mensch ärgere dich nicht'],plusminus:['+ − × ÷'],haushoch:['Hohe Hausnummer'],haustief:['Tiefe Hausnummer'],fuchsjagd:['Fuchsjagd'],sichern:['Sichern'],tor:['Tor'],sechstage:['Sechs-Tage-Rennen'],blackjack:['17 + 4 / Blackjack','17 + 4','Blackjack'],gluecksspirale:['Glücksspirale'],siebener:['7er-Spiel'],hindernis:['Hindernislauf'],tausend:['1000 in 9 Würfen']};
 const normalized=value=>String(value||'').toLocaleLowerCase('de').replace(/[^a-z0-9äöüß+−×÷]/g,'');
 function clean(root,key){
  if(!root)return;
  const names=[...(titles[key]||[]),window.KCExtraGames?.titles?.[key],window.KCRoundGames?.titles?.[key],window.KCClubGames?.titles?.[key],window.KCExpansionGames?.titles?.[key]].filter(Boolean).map(normalized);
  for(const heading of root.querySelectorAll('h2,h3,.haus-game-header>strong,.haus-score-heading>strong')){
   if(heading.closest('.stage-title,.game-title-with-actions,.tg-page-title,.six-page-title,.game-start-card,.game-input-panel,.exp-side,.exp-safe,[data-player-row],[role="dialog"]')||heading.classList.contains('section-title'))continue;
   const parts=heading.textContent.trim().split(/\s+[·–—|]\s+/);
   if(!names.includes(normalized(parts[0])))continue;
   if(parts.length>1)heading.textContent=parts.slice(1).join(' · ');
   else heading.remove();
  }
 }
 window.KCGameHeadings=Object.freeze({clean});
})();

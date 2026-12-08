function gameSideColor(id,teamColor){
 const resolve=teamColor||(typeof getGroupColor==='function'?getGroupColor:null),color=resolve?.(id);
 return /^#[0-9a-f]{6}$/i.test(color||'')?color:id==='T1'?'#222222':'#d62828';
}
function renderStockRates(config){
 const rates=config.rates,fmt=value=>Math.abs(value).toLocaleString('de-DE',{maximumFractionDigits:2});
 const groups=[['gosse'],['miss'],...[['1','2','3'],['4','5']].flatMap(group=>group.every(key=>rates[key]===rates[group[0]])?[group]:group.map(key=>[key])),['6'],['7'],['8'],['9'],['kranz']];
 const names={gosse:'Gosse',miss:'Durchgeworfen',kranz:'Kranz'};
 return '<div class="exp-stock-rates" aria-label="Wurfauswirkungen">'+groups.map(group=>{
  const [key]=group,value=rates[key],label=group.length>1?key+'–'+group.at(-1):names[key]||key;
  return '<div data-exp-rate="'+group.join(' ')+'" class="'+(value<0?'exp-loss':value>0?'exp-gain':'exp-neutral')+'"><span>'+label+'</span><strong>'+(value<0?'−':value>0?'+':'±')+fmt(value)+' %</strong></div>';
 }).join('')+'</div>';
}
/* Gemeinsame helle Spieltafeln für Tablet und TV. Keine Buchungslogik. */
function renderExpansionGameBoard(s,{controls='',dashboard=false,busy=false,avatar,teamColor}={}){
 if(!s?.id)return '';
 const g=window.KCExpansionGames,key=s.gameKey,esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),num=x=>Number(x).toLocaleString('de-DE',{maximumFractionDigits:2});
 const current=g.current(s),face=n=>{const provided=avatar?.(n);if(provided?.querySelectorAll)for(const img of provided.querySelectorAll('img'))img.setAttribute('onerror','this.remove()');return typeof provided==='string'?provided:provided?.outerHTML||(typeof gameSetupAvatar==='function'?gameSetupAvatar(n):'<span class="exp-avatar">'+esc(n.slice(0,2))+'</span>');};
 const loser=id=>(s.allLoserGroups||[]).find(x=>x.names.includes(id)&&(g.isSide(key)?x.rank===1:s.config.loserRanks.includes(x.rank)))?.rank||0;
 const sideColor=id=>gameSideColor(id,teamColor);
 const status=id=>s.finished?(s.winners.includes(id)?'<span class="exp-winner">🏆 Sieger</span>':loser(id)?'<span class="exp-loser">'+loser(id)+'. Verlierer</span>':''):'';
 const starter=window.KCPlayerRows?.starter(s);
 const person=(n,mark=false)=>'<span class="exp-person'+(mark&&starter?' player-start-slot':'')+'"'+(s.active&&n===current?' aria-current="true"':'')+'>'+(mark?window.KCPlayerRows?.marker(n===starter)||'':'')+face(n)+'<strong data-dashboard-player="'+esc(n)+'">'+esc(n)+'</strong></span>';
 const member=n=>person(n,true);
 const additional=window.KCAdditionalGames?.keys.includes(key);
 const team=s.teams&&(additional?window.KCAdditionalGames.currentEntry(s):s.teams[s.index]),last=s.history.filter(e=>e.action==='throw').at(-1);
 let body='';
 if(additional){
  body=renderAdditionalGame(s,{dashboard,busy,person,member,status,esc,sideColor});
 }else if(key==='boerse'){
  const names=s.players.slice().sort((a,b)=>s.scores[b]-s.scores[a]),max=Math.max(s.config.startCapital,...names.map(n=>s.scores[n]));
  body='<div class="exp-stock-summary"><div><small>'+(s.finished?'Höchstes Kapital':'Am Wurf')+'</small>'+person(s.finished?names[0]:current)+'</div><div><small>Virtuelle Punkte</small><strong class="exp-capital">'+num(s.scores[s.finished?names[0]:current])+'</strong></div><div><small>Einsatz</small><strong>'+(s.stake===null?'Ausstehend':num(s.stake))+'</strong></div><div><small>Runde</small><strong>'+Math.min(s.round,s.config.rounds)+' / '+s.config.rounds+'</strong></div></div>'+
   '<div class="exp-stock-table"><table><thead><tr><th>Platz / Kegler</th><th>Kapital</th><th class="exp-spark">Entwicklung</th><th>Einsatz</th><th>Wurf</th><th>Gewinn / Verlust</th></tr></thead><tbody'+(window.KCPlayerRows?.group(key,s)||'')+' data-player-static>'+names.map(n=>{
    const rows=s.rows[n],r=rows.at(-1),values=[s.config.startCapital,...rows.map(x=>x.capital)],hi=Math.max(1,...values),points=values.map((v,i)=>(values.length===1?0:i/(values.length-1)*100)+','+(28-v/hi*26)).join(' '),rank=1+names.filter(x=>s.scores[x]>s.scores[n]).length,bankrupt=g.range(s,n).max<.01;
    return '<tr'+(window.KCPlayerRows?.row(n)||'')+' data-exp-row="'+esc(n)+'" class="'+(s.active&&current===n?'is-current ':'')+(bankrupt?'is-bankrupt':'')+'"><th>'+person(n)+'<span class="exp-rank">'+rank+'.</span>'+status(n)+(bankrupt?'<small>Ausgeschieden</small>':'')+'</th><td><strong class="exp-number">'+num(s.scores[n])+'</strong><span class="exp-capital-bar" style="width:'+100*s.scores[n]/max+'%"></span></td><td class="exp-spark"><svg viewBox="0 0 100 30" preserveAspectRatio="none" role="img" aria-label="Kapitalentwicklung '+esc(n)+'"><polyline points="'+points+'"/></svg></td><td>'+ (s.active&&current===n&&g.stakeValid(s,s.stake)?num(s.stake):r?num(r.stake):'—')+'</td><td>'+(r?esc(r.kind==='pins'?r.pins:r.kind==='kranz'?'Kranz':r.kind==='gosse'?'Gosse':'0'):'—')+'</td><td class="'+(r?.delta>0?'exp-gain':r?.delta<0?'exp-loss':'')+'" data-exp-impact="'+esc(n)+'">'+(r?(r.delta>0?'+':'')+num(r.delta):'—')+'</td></tr>';
   }).join('')+'</tbody></table></div>';
 }else if(key==='viergewinnt'){
  const teamCard=t=>'<aside class="exp-side '+(s.active&&team.id===t.id?'is-current':'')+'" style="--exp-team:'+sideColor(t.id)+'"><h3>'+esc(t.name)+'</h3>'+status(t.id)+'<div>'+t.players.map(member).join('')+'</div><small>'+t.throws+' Würfe</small></aside>';
  const free=!!s.active&&!!s.pending;
  const grid='<div class="exp-connect-center"><div class="exp-connect-status" aria-live="polite">'+(s.draw?'🤝 Unentschieden':s.finished?'🏆 '+esc(s.teamNames[s.winners[0]]):free?s.pending.remaining+' Spielstein'+(s.pending.remaining===1?'':'e')+' setzen · '+esc(team.name):esc(current)+' · '+esc(team.name)+' am Wurf')+'<small>Letzter Wurf: '+(s.lastThrow?esc(s.lastThrow.name)+' · '+(s.lastThrow.kind==='pins'?s.lastThrow.pins:s.lastThrow.kind==='kranz'?'Kranz':s.lastThrow.kind==='gosse'?'Gosse':'0 · Durchgeworfen'):'—')+'</small></div><div class="exp-columns">'+Array.from({length:7},(_,i)=>'<button type="button" '+(!free||s.grid[0].cells[i]||dashboard?'disabled':'')+' aria-label="Spielstein in Spalte '+(i+1)+' setzen" onclick="indAction(\'viergewinnt\',\'place\',{column:'+i+'})">'+(i+1)+' '+(free&&!s.grid[0].cells[i]?'↓':'')+'</button>').join('')+'</div><div class="exp-connect-grid" role="img" aria-label="Vier-gewinnt-Spielfeld">'+s.grid.map((row,y)=>row.cells.map((id,x)=>{
   const winning=s.winCells.some(c=>c.row===y&&c.column===x),color=id?sideColor(id):'transparent';
   return '<div class="exp-slot"><span data-exp-cell="'+y+'-'+x+'" class="exp-stone'+(id?' is-filled':'')+(winning?' is-winning':'')+'" data-team="'+id+'" style="--exp-stone:'+color+';--exp-fall:'+(y+1)+'"></span></div>';
  }).join('')).join('')+'</div></div>';
  body='<div class="exp-connect-stage">'+teamCard(s.teams[1])+grid+teamCard(s.teams[0])+'</div>';
 }else{
  const teams=s.teams.slice().sort((a,b)=>(a.place||999)-(b.place||999)||b.progress-a.progress||s.teams.indexOf(a)-s.teams.indexOf(b));
  const cols=teams.length<=2?teams.length:teams.length<=4?2:teams.length<=6?3:4;
  body='<div class="exp-safe-grid" style="--exp-safe-cols:'+cols+'">'+teams.map(t=>{
   const hit=last?.team===t.id&&last.hit,done=t.progress===t.code.length;
   return '<article data-exp-row="'+t.id+'" class="exp-safe'+(s.active&&team.id===t.id?' is-current':'')+(done?' is-open':'')+'"><header><h3>'+esc(t.name)+(t.players.length===1?' · Einzelteam':'')+'</h3>'+status(t.id)+'</header><div class="exp-safe-members">'+t.players.map(member).join('')+'</div><div class="exp-safe-door"><span class="exp-safe-handle">'+(done?'🔓':'🔒')+'</span><div class="exp-code'+(s.config.digits>6?' exp-code-many':'')+'" style="--exp-digits:'+s.config.digits+'">'+t.code.map((n,i)=>'<div data-exp-digit="'+t.id+'-'+i+'" class="'+(i<t.progress?'is-unlocked':i===t.progress?'is-target':'')+'"><small>'+(i<t.progress?'🔓':i===t.progress?'🎯':'🔒')+'</small><strong>'+n+'</strong></div>').join('')+'</div></div><footer><strong>'+t.progress+' / '+t.code.length+'</strong><span>'+t.throws+' Würfe</span><span class="exp-safe-hit">'+(hit?(last.joker?'✨ Joker':'✓ Treffer'):done?'Geöffnet':t.place?'Platz '+t.place:'')+'</span></footer><progress max="'+t.code.length+'" value="'+t.progress+'" aria-label="Codefortschritt"></progress></article>';
  }).join('')+'</div>';
 }
 const heading=s.finished?(s.draw?'🤝 Unentschieden':s.winners.length?'🏆 '+(s.teams?s.winners.map(id=>s.teamNames[id]).join(' · '):s.winners.join(' · ')):'Spiel beendet'):g.icons[key]+' '+g.titles[key];
 const turn=s.active&&key!=='platteputzen'?'<div class="extra-turn exp-turn is-current">'+person(current)+(team?'<span>'+esc(team.name)+'</span>':'')+(key==='boerse'?'<span>Einsatz '+(s.stake===null?'noch wählen':num(s.stake))+'</span>':'')+'</div>':'';
 return '<section class="ind-board extra-board exp-board exp-'+key+(dashboard?' exp-tv':'')+'" data-extra-game="'+key+'"><h2>'+esc(heading)+'</h2>'+(key==='boerse'?renderStockRates(s.config):'')+turn+controls+body+'<p class="ind-help exp-rules-summary">'+esc(g.summary(key,s.config))+'</p>'+(s.finished?'<p class="extra-result">'+(s.draw?'Keine Verliererbuchung.':s.config.valuation==='drinks'?'Getränkestrafe: Verliererteam unter „Teamspiel verloren“ auswählen.':'Abschluss nach gewählter Verliererwertung gespeichert.')+'</p>':'')+'</section>';
}
/* Only animate new events, never repeated sync paints or first hydration. */
const expansionPaints=new Map();
function animateExpansionBoard(box,s,settings={}){
 if(!box||!s?.id)return;
 const key=s.gameKey,prior=expansionPaints.get(key),nodes=[...box.querySelectorAll(key==='boerse'?'[data-exp-row]':'[data-exp-row]:not([data-player-row])')],positions=Object.fromEntries(nodes.map(el=>[el.dataset.expRow,el.getBoundingClientRect?.().top||0]));
 expansionPaints.set(key,{id:s.id,revision:s.revision,history:s.history.length,positions});
 if(!prior||prior.id!==s.id||s.revision<=prior.revision||s.history.length<=prior.history||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return;
 const duration=(window.KCPlayerRows?.timings?.(settings)?.moveSeconds??.8)*1000;
 for(const el of nodes){const from=prior.positions[el.dataset.expRow];if(from!==undefined&&duration&&el.animate)el.animate([{transform:'translateY('+(from-positions[el.dataset.expRow])+'px)'},{transform:'translateY(0)'}],{duration,easing:'ease-in-out'});}
 const last=s.history.at(-1),stone=s.lastStone;
 if(key==='viergewinnt'&&stone?.id===last.id){const el=box.querySelector('[data-exp-cell="'+stone.row+'-'+stone.column+'"]');el?.classList.add('exp-fall');}
 if(key==='boerse'&&last.action==='throw'){
  const rate=String(last.kind==='pins'?last.pins:last.kind);
  [...box.querySelectorAll('[data-exp-impact]')].find(el=>el.dataset.expImpact===last.name)?.classList.add('exp-impact');
  [...box.querySelectorAll('[data-exp-rate]')].find(el=>el.dataset.expRate.split(' ').includes(rate))?.classList.add('exp-impact');
 }
 if(window.KCAdditionalGames?.keys.includes(key))animateAdditionalGame(box,last,duration);
 if(key==='tresor'&&last.hit){const t=s.teams.find(t=>t.id===last.team);box.querySelector('[data-exp-digit="'+t.id+'-'+(t.progress-1)+'"]')?.classList.add(last.joker?'exp-joker':'exp-unlock');if(t.progress===t.code.length)box.querySelector('[data-exp-row="'+t.id+'"]')?.classList.add('exp-opening');}
}

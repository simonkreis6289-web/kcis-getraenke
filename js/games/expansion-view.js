// Each entry comes from the existing per-player throw ledger; no scoring or persistence occurs here.
function stockThrowArrow(result,stake,num,esc){
 const used=result?.stake??stake,kind=result?.kind;
 const label=kind==='pins'?String(result.pins):kind==='gosse'?'Gosse':kind==='miss'?'0':kind==='kranz'?'Kranz':'—';
 const tone=result?.delta>0?'exp-gain':result?.delta<0?'exp-loss':'exp-neutral';
 return '<td class="stock-throw-cell '+tone+'">'+(used==null&&!result?'—':'<span class="stock-throw-detail"><small class="stock-throw-stake">'+(used==null?'—':num(used))+'</small><span class="stock-throw-arrow" aria-hidden="true">⟶</span><small class="stock-throw-pins">'+esc(label)+'</small></span>')+'</td>';
}
function stockValueCell(value,num,extra=''){
 return '<td class="stock-value-cell '+extra+'"><strong class="exp-number">'+(value==null?'—':num(value))+'</strong></td>';
}
// Read-only minimum stake in hundredths of a point. Use the same two
// roundings as the throw ledger, including the strict (not tied) comparison.
function stockOvertakeMinimum(s,target,rate){
 const g=window.KCExpansionGames,capital=s.scores[g.current(s)],range=g.range(s);
 if(!Number.isFinite(capital)||!Number.isFinite(target)||!(rate>0))return null;
 const round=n=>Math.round((n+Number.EPSILON)*100)/100;
 const score=cents=>round(capital+round((cents/100)*rate/100));
 let low=Math.max(1,Math.round(range.min*100)),high=Math.round(range.max*100);
 if(!Number.isSafeInteger(high)||low>high||score(high)<=target)return null;
 while(low<high){const mid=low+Math.floor((high-low)/2);if(score(mid)>target)high=mid;else low=mid+1;}
 const stake=low/100,total=score(low);
 return g.stakeValid(s,stake)&&Number.isFinite(total)&&total<=Number.MAX_SAFE_INTEGER/100&&total>target?stake:null;
}
function renderStockOvertake(s,current,esc,num){
 const g=window.KCExpansionGames;
 if(!s.active||s.finished||s.paused||!current||g.stakeValid(s,s.stake))return '';
 const capital=s.scores[current],{min,max}=g.range(s);
 const targets=s.players.filter(n=>n!==current&&s.scores[n]>=capital).sort((a,b)=>s.scores[a]-s.scores[b]).slice(0,3);
 const labels={gosse:'Gosse',miss:'0',kranz:'Kranz'},rates=[];
 for(const key of ['gosse','miss',...Array.from({length:9},(_,i)=>String(i+1)),'kranz']){
  const rate=s.config.rates[key];if(!(rate>0))continue;
  const group=rates.find(r=>r.rate===rate);if(group)group.keys.push(labels[key]||key);else rates.push({rate,keys:[labels[key]||key]});
 }
 const table=targets.length&&rates.length&&max>=.01?'<div role="table" class="stock-overtake-table" style="--stock-overtake-cols:'+rates.length+'"><div role="row" class="stock-overtake-row"><b role="columnheader">Vorbei an</b>'+rates.map(({keys,rate})=>'<b role="columnheader">'+esc(keys.join('/'))+'<small>+'+num(rate)+' %</small></b>').join('')+'</div>'+targets.map(n=>'<div role="row" class="stock-overtake-row stock-overtake-target" data-stock-target="'+esc(n)+'"><b role="rowheader">'+esc(n)+'<small>'+num(s.scores[n])+'</small></b>'+rates.map(({rate})=>{const stake=stockOvertakeMinimum(s,s.scores[n],rate);return '<span role="cell" data-stock-overtake-rate="'+rate+'">'+(stake===null?'—':num(stake))+'</span>';}).join('')+'</div>').join('')+'</div>':'<p class="stock-overtake-note">'+(max<.01?'Kein Einsatz möglich.':!targets.length?'Du führst!':'Mit der aktuellen Wurfwertung nicht möglich.')+'</p>';
 return '<aside class="stock-overtake" aria-label="Überholhilfe"><header><strong>Überholhilfe · '+esc(current)+'</strong><span>Kapital '+num(capital)+' · Einsatz '+num(Math.max(.01,min))+'–'+num(max)+'</span></header>'+table+(targets.length&&rates.length&&max>=.01?'<footer>Mindesteinsatz in Punkten · — nicht erreichbar</footer>':'')+'</aside>';
}
function renderStockScoreBoard(s,{dashboard,person,esc,num,playerColor}){
 const g=window.KCExpansionGames,current=g.current(s),names=window.KCPlayerRows?.order(s.players,current,{running:!!s.active&&!!current})||s.players;
 const turns=s.history.filter(event=>event.action==='throw').length,group=window.KCPlayerRows?.group('boerse',s,{turn:turns})||'';
 const header='<div class="exp-stock-stake"><div><small>'+(s.finished?'Spiel beendet':'Aktueller Einsatz')+'</small><strong class="stock-stake-value">'+(s.stake===null?'—':num(s.stake)+' <span>Punkte</span>')+'</strong></div><div class="stock-turn-meta">'+(!s.finished?person(current):'<strong>🏆 '+s.winners.map(esc).join(' · ')+'</strong>')+'<span>Runde '+Math.min(s.round,s.config.rounds)+' / '+s.config.rounds+'</span></div></div>';
 const rounds=Math.max(1,Math.min(s.config.rounds,Math.max(s.round,...names.map(n=>(s.rows?.[n]||[]).length))));
 const columns=dashboard?'<th>Name</th><th>Vorher</th><th>Einsatz / Wurf</th><th>Aktuell</th>':'<th class="stock-name-heading">Name</th><th class="stock-start-heading">Start</th>'+Array.from({length:rounds},(_,i)=>'<th colspan="2" class="stock-history-heading">Runde '+(i+1)+'</th>').join('');
 const colgroup=dashboard?'<colgroup><col class="stock-name-col"><col class="stock-value-col"><col class="stock-arrow-col"><col class="stock-value-col"></colgroup>':'<colgroup><col class="stock-name-col"><col class="stock-start-col">'+Array.from({length:rounds},()=>'<col class="stock-arrow-col"><col class="stock-value-col">').join('')+'</colgroup>';
 const table='<div class="exp-stock-table stock-score-table '+(dashboard?'stock-last-throw':'stock-round-table')+'"><table style="--stock-round-min:'+(190+rounds*120)+'px">'+colgroup+'<thead><tr>'+columns+'</tr></thead><tbody'+group+(group.includes('data-solo-player-rows')?'':' data-solo-player-rows')+'>'+names.map(n=>{
  const capital=s.scores[n],rows=s.rows?.[n]||[],active=s.active&&n===current,color=playerColor?.(n)||window.KCPlayerColors?.defaultColor(n)||'#405ab0';
  let cells;
  if(dashboard){
   // Keep the last transition visible while the next player's overtake hint is open.
   // Confirming the stake closes that hint and starts the next transition.
   const last=rows.at(-1),ready=active&&g.stakeValid(s,s.stake);
   const before=ready?capital:last?(rows.length>1?rows.at(-2).capital:s.config.startCapital):null;
   cells=stockValueCell(before,num,'stock-before')+stockThrowArrow(ready?null:last,ready?s.stake:null,num,esc)+stockValueCell(ready?null:capital,num,'stock-after');
  }else{
   cells=stockValueCell(s.config.startCapital,num,'stock-round-start')+Array.from({length:rounds},(_,i)=>{
    const result=rows[i],pending=active&&i===rows.length&&g.stakeValid(s,s.stake)?s.stake:null;
    return stockThrowArrow(result,pending,num,esc)+stockValueCell(result?.capital,num,'stock-round-value'+(result&&i===rows.length-1?' stock-latest-value':''));
   }).join('');
  }
  return '<tr'+(window.KCPlayerRows?.row(n)||'')+' data-exp-row="'+esc(n)+'" class="'+(active?'is-current':'')+'"><th class="player-start-slot stock-name-cell" style="--solo-player-color:'+color+'">'+(window.KCPlayerRows?.marker(n===window.KCPlayerRows?.starter(s))||'')+person(n)+'</th>'+cells+'</tr>';
 }).join('')+'</tbody></table></div>';
 return header+'<div class="exp-stock-layout">'+table+(dashboard?'<aside class="exp-stock-chart" aria-label="Kapitalentwicklung"></aside>'+renderStockOvertake(s,current,esc,num):'')+'</div>';
}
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
function vaultDigit(state,team,index){
 const slot=(state.config.unknownDigits||[]).find(item=>item.position===index+1);
 return slot&&index>=team.progress?slot.min+' – '+slot.max:String(team.code[index]);
}
/* Dashboard presentation only. Team order and code state are never modified. */
function renderTresorDashboard(s,{esc,member,status,playerColor,tresorFrame,showWrongGuesses}){
 const effect=tresorFrame?.shot,running=effect?s.teams.find(t=>t.id===effect.team):s.active?s.teams[s.index]:null,last=s.history.filter(e=>e.action==='throw').at(-1);
 const ranked=s.teams.slice().sort((a,b)=>(a.place||999)-(b.place||999)||b.progress-a.progress||s.teams.indexOf(a)-s.teams.indexOf(b));
 const lead=running||ranked[0],others=(running?s.teams:ranked).filter(t=>t.id!==lead.id);
 const color=t=>{const value=playerColor?.(t.players[0])||window.KCPlayerColors?.defaultColor(t.players[0]);return /^#[0-9a-f]{6}$/i.test(value||'')?value:'#527a9a';};
 const card=(t,hero)=>{
  const done=t.progress>=t.code.length,position=hero&&effect?t.progress-(effect.hit?1:0):t.progress;
  const next=done?'✓':vaultDigit(s,t,position),hit=last;
  const wrong=new Map();
  if(showWrongGuesses??s.config.showWrongGuesses){
   let progress=0;
   for(const event of s.history){
    if(event.team!==t.id)continue;
    if(event.hit){progress++;continue;}
    if(!['pins','miss','gosse'].includes(event.kind))continue;
    const slot=event.position??progress;
    if(!wrong.has(slot))wrong.set(slot,new Set());
    wrong.get(slot).add(event.pins);
   }
  }
  const result=hero&&effect?(effect.hit?(effect.joker?'✨ Joker · Zahl entriegelt':'✓ Treffer · Zahl entriegelt'):'✕ Kein Treffer · Gesucht: '+next):hit?.team===t.id&&hit.hit?(hit.joker?'✨ Joker · Zahl geöffnet':'✓ Treffer · Zahl geöffnet'):done?'Tresor geöffnet':hero&&s.active?'Nächste Zahl knacken':'Wartet auf den nächsten Wurf';
  const code='<div class="exp-code vault-code" style="--exp-digits:'+t.code.length+'" aria-label="Tresorcode">'+t.code.map((_,i)=>{
   const label=vaultDigit(s,t,i),open=i<t.progress,failed=wrong.get(i);
   const attempts=failed?.size?'<div class="vault-guess-list" aria-label="Fehlversuche">'+Array.from(failed).sort((a,b)=>a-b).map(n=>'<s>'+n+'</s>').join('')+'</div>':'';
   return '<div data-exp-digit="'+esc(t.id)+'-'+i+'" class="'+(open?'is-unlocked':i===t.progress?'is-target':'')+(hero&&effect&&i===position?(effect.hit?' vault-digit-hit':' vault-digit-miss'):'')+'" aria-label="Zahl '+(i+1)+': '+label+(open?', geöffnet':i===t.progress?', als Nächstes':', gesperrt')+'"><small aria-hidden="true">'+(open?'✓':i===t.progress?'◆':'·')+'</small><strong>'+label+'</strong>'+attempts+'</div>';
  }).join('')+'</div>';
  const graphic=hero?'<div class="vault-art" aria-hidden="true"><div class="vault-cavity"><div class="vault-rays">'+Array.from({length:12},(_,i)=>'<i style="transform:rotate('+(i*30)+'deg)"></i>').join('')+'</div><div class="vault-gold"></div></div><div class="exp-safe-door vault-steel-door"><i class="vault-bolt bolt-a"></i><i class="vault-bolt bolt-b"></i><i class="vault-bolt bolt-c"></i><i class="vault-bolt bolt-d"></i><div class="vault-dial"><span>'+(done?'Geöffnet':effect?(effect.hit?'Entriegelt':'Gesucht'):'Nächste Zahl')+'</span><strong>'+next+'</strong></div><div class="vault-wheel"><div class="vault-wheel-rotor"><span class="vault-wheel-rim"></span>'+Array.from({length:6},(_,i)=>'<i class="vault-wheel-spoke" style="transform:rotate('+(i*60)+'deg)"></i>').join('')+'<b class="vault-wheel-hub"></b></div></div></div></div>':'';
  return '<article data-exp-row="'+esc(t.id)+'" class="exp-safe vault-card '+(hero?'vault-hero':'vault-other')+(running?.id===t.id?' is-current':'')+(done?' is-open':'')+(hero&&effect?(effect.hit?' vault-result-hit':' vault-result-miss'):'')+'" style="--vault-team:'+color(t)+(hero&&effect?';--vault-effect-duration:'+tresorFrame.animationMs+'ms;--vault-effect-delay:-'+Math.max(0,Date.now()-tresorFrame.startedAt)+'ms':'')+'"'+(running?.id===t.id?' aria-current="true"':'')+'>'+graphic+'<div class="vault-card-content"><header><div><small class="vault-eyebrow">'+(hero?(effect?(effect.hit?'Treffer':'Kein Treffer'):s.finished?'Ergebnis':s.paused?'Spiel pausiert':'Am Wurf'):'Tresor '+(s.teams.indexOf(t)+1))+'</small><h3>'+esc(t.name)+(t.players.length===1?' · Einzelteam':'')+'</h3></div>'+status(t.id)+'</header><div class="exp-safe-members">'+t.players.map(member).join('')+'</div>'+code+'<footer><strong>'+t.progress+' / '+t.code.length+' <span>Zahlen geöffnet</span></strong><span>'+t.throws+' '+(t.throws===1?'Wurf':'Würfe')+(t.place?' · Platz '+t.place:'')+'</span></footer><progress max="'+t.code.length+'" value="'+t.progress+'" aria-label="Codefortschritt '+esc(t.name)+'"></progress>'+(hero?'<div class="exp-safe-hit vault-hit">'+result+'</div>':'')+'</div></article>';
 };
 return '<div class="vault-tv-layout">'+card(lead,true)+'<div class="vault-others" aria-label="Weitere Teams">'+others.map(t=>card(t,false)).join('')+'</div></div>';
}
/* Gemeinsame helle Spieltafeln für Tablet und TV. Keine Buchungslogik. */
function renderExpansionGameBoard(s,{controls='',dashboard=false,busy=false,avatar,teamColor,playerColor,tresorFrame=null,showWrongGuesses}={}){
 if(!s?.id)return '';
 if(dashboard&&s.gameKey==='tresor'&&tresorFrame)s=tresorFrame.state;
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
 }else if(key==='tresor'&&dashboard){
  body=renderTresorDashboard(s,{esc,member,status,playerColor,tresorFrame,showWrongGuesses});
 }else if(key==='boerse'){
  body=renderStockScoreBoard(s,{dashboard,person,esc,num,playerColor});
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
   return '<article data-exp-row="'+t.id+'" class="exp-safe'+(s.active&&team.id===t.id?' is-current':'')+(done?' is-open':'')+'"><header><h3>'+esc(t.name)+(t.players.length===1?' · Einzelteam':'')+'</h3>'+status(t.id)+'</header><div class="exp-safe-members">'+t.players.map(member).join('')+'</div><div class="exp-safe-door"><span class="exp-safe-handle">'+(done?'🔓':'🔒')+'</span><div class="exp-code'+(s.config.digits>6?' exp-code-many':'')+'" style="--exp-digits:'+s.config.digits+'">'+t.code.map((n,i)=>'<div data-exp-digit="'+t.id+'-'+i+'" class="'+(i<t.progress?'is-unlocked':i===t.progress?'is-target':'')+'"><small>'+(i<t.progress?'🔓':i===t.progress?'🎯':'🔒')+'</small><strong>'+vaultDigit(s,t,i)+'</strong></div>').join('')+'</div></div><footer><strong>'+t.progress+' / '+t.code.length+'</strong><span>'+t.throws+' Würfe</span><span class="exp-safe-hit">'+(hit?(last.joker?'✨ Joker':'✓ Treffer'):done?'Geöffnet':t.place?'Platz '+t.place:'')+'</span></footer><progress max="'+t.code.length+'" value="'+t.progress+'" aria-label="Codefortschritt"></progress></article>';
  }).join('')+'</div>';
 }
 if(key==='tresor'&&dashboard)return '<section class="ind-board extra-board exp-board exp-tresor exp-tv" data-extra-game="tresor" data-game-id="'+esc(s.id)+'" data-game-revision="'+s.revision+'">'+body+'</section>';
 const heading=s.finished?(s.draw?'🤝 Unentschieden':s.winners.length?'🏆 '+(s.teams?s.winners.map(id=>s.teamNames[id]).join(' · '):s.winners.join(' · ')):'Spiel beendet'):g.icons[key]+' '+g.titles[key];
 const turn=s.active&&key!=='platteputzen'?'<div class="extra-turn exp-turn is-current">'+person(current)+(team?'<span>'+esc(team.name)+'</span>':'')+(key==='boerse'?'<span>Einsatz '+(s.stake===null?'noch wählen':num(s.stake))+'</span>':'')+'</div>':'';
 return '<section class="ind-board extra-board exp-board exp-'+key+(dashboard?' exp-tv':'')+'" data-extra-game="'+key+'" data-game-id="'+esc(s.id)+'" data-game-revision="'+s.revision+'">'+(key==='boerse'?'':'<h2>'+esc(heading)+'</h2>')+(key==='boerse'&&!dashboard?renderStockRates(s.config):'')+(key==='boerse'?'':turn)+controls+body+(key==='kuhstall'?'':'<p class="ind-help exp-rules-summary">'+esc(g.summary(key,s.config))+'</p>')+(s.finished?'<p class="extra-result">'+(s.draw?'Keine Verliererbuchung.':s.config.valuation==='drinks'?'Getränkestrafe: Verliererteam unter „Teamspiel verloren“ auswählen.':'Abschluss nach gewählter Verliererwertung gespeichert.')+'</p>':'')+'</section>';
}
/* Only animate new events, never repeated sync paints or first hydration. */
const expansionPaints=new Map();
function animateExpansionBoard(box,s,settings={}){
 if(!box||!s?.id)return;
 if(s.gameKey==='tresor'&&box.querySelector('.vault-tv-layout'))return;
 const key=s.gameKey,prior=expansionPaints.get(key),nodes=key==='boerse'?[]:[...box.querySelectorAll('[data-exp-row]:not([data-player-row])')],positions=Object.fromEntries(nodes.map(el=>[el.dataset.expRow,el.getBoundingClientRect?.().top||0]));
 expansionPaints.set(key,{id:s.id,revision:s.revision,history:s.history.length,positions,milkTargets:key==='kuhstall'?milkTargetSnapshot(box):null});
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
 if(window.KCAdditionalGames?.keys.includes(key))animateAdditionalGame(box,last,duration,key==='kuhstall'?milkFlightOrigin(box,s,prior.milkTargets):null);
 if(key==='tresor'&&last.hit){const t=s.teams.find(t=>t.id===last.team);box.querySelector('[data-exp-digit="'+t.id+'-'+(t.progress-1)+'"]')?.classList.add(last.joker?'exp-joker':'exp-unlock');if(t.progress===t.code.length)box.querySelector('[data-exp-row="'+t.id+'"]')?.classList.add('exp-opening');}
}

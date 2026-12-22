/* Shared scoreboards for the app and the TV. */
function clubGameEscape(value){
 return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function clubGameMoney(cents){return (cents/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});}
function clubGameRack({standing=window.KCClubGames.pins,selected=[],prices,buttons=false,disabled=false}={}){
 const order=[9,8,7,4,5,6,2,3,1],tag=buttons?'button':'span';
 return '<div class="club-game-rack" aria-label="Kegelbild">'+order.map(n=>{
  const up=standing.includes(n),marked=selected.includes(n),label='Kegel '+n+(prices?' · '+clubGameMoney(prices[n-1]):'')+(up?'':' · gefallen');
  return '<'+tag+' data-rack-pin="'+n+'" class="club-game-pin'+(up?'':' is-down')+(marked?' is-selected':'')+'" aria-label="'+clubGameEscape(label)+'"'+
   (buttons?' type="button" aria-pressed="'+marked+'" data-club-pin="'+n+'" onclick="clubGameTogglePin('+n+',this)"'+(!up||disabled?' disabled':''):'')+
   '><strong>'+n+'</strong>'+(prices?'<small>'+clubGameMoney(prices[n-1])+'</small>':'')+'</'+tag+'>';
 }).join('')+'</div>';
}
function clubGameTable(s,headers,row){
 const games=window.KCClubGames,current=games.current(s);
 const unavailable=n=>s.gameKey==='abschreibung'&&!s.scores[n]||
  s.gameKey==='lottokoenig'&&s.config.lottoEarlyStop&&s.phase==='throw'&&games.lottoDone(s,n);
 const names=window.KCPlayerRows?.order(s.players,current,{running:s.active&&!!current,unavailable})||s.players;
 return '<div class="ind-table-scroll"><table class="ind-table"><thead><tr><th>Kegler</th>'+headers.map(x=>'<th>'+x+'</th>').join('')+
  '</tr></thead><tbody'+(globalThis.window?.KCPlayerRows?.group?.(s.gameKey,s)||'')+'>'+names.map(n=>'<tr'+(globalThis.window?.KCPlayerRows?.row?.(n)||'')+(s.active&&current===n?' class="club-game-active-row"':'')+'><th>'+clubGameEscape(n)+'</th>'+row(n)+'</tr>').join('')+'</tbody></table></div>';
}
function clubGameImpact(roll,name,before,after,detail){
 const result=roll.kind==='gosse'?'Gosse':roll.kind==='kranz'?'Kranz ('+roll.pins+')':roll.pins+' Holz';
 return '<aside class="club-game-impact" aria-label="Letzter Wurf"><strong>Letzter Wurf · '+clubGameEscape(roll.name)+' · '+result+
  '</strong><span>'+name+': <b>'+before+' → '+after+' Punkte</b></span><small>'+detail+'</small></aside>';
}
function abschreibungEliminated(s,target,badge){
 return s.eliminated.length?'<div class="abschreibung-eliminated"><h3>Ausgeschieden</h3>'+
  s.eliminated.map(({name,place})=>'<span'+(name===target?' class="is-deducted"':'')+'><b>'+clubGameEscape(name)+'</b> · Platz '+place+' · '+
   clubGameMoney(s.bookings.find(b=>b.personName===name)?.amountCents||0)+(name===target?badge:'')+'</span>').join('')+'</div>':'';
}
function abschreibungDisplayOrder(active,current,last){
 const first=last&&last.name!==current&&active.includes(last.name)?last.name:active.at(-1);
 return [...new Set([first,current,...active].filter(Boolean))];
}
function abschreibungRule(config){
 const numbers=window.KCClubGames.selfPins(config);
 const own=numbers.length?'Gegen dich zählen: '+numbers.join(', ')+'. ':'';
 return own+(config.woodRequired?'Bei einer Gosse wiederholst du den Wurf.':'Eine Gosse kostet dich 9 Punkte.');
}
function abschreibungBoard(s,active,last,impact,frame=null){
 const escape=clubGameEscape;
 const shown=frame?.holding?frame.before:s;
 const current=window.KCClubGames.current(shown),target=active.at(-1);
 const rows=abschreibungDisplayOrder(active,current,last).map(name=>{
  const role=name===current?'thrower':name===target?'target':'';
  const label=role==='thrower'?'Am Wurf':role==='target'?'Punktabzug bei normalem Wurf':'';
  const points=s.scores[name],percent=Math.round(100*points/s.config.startPoints);
  const changing=frame?.points&&frame.shot?.target===name,beforePercent=Math.round(100*(frame?.before.scores[name]??points)/s.config.startPoints),delay=frame?Math.min(0,frame.startedAt-Date.now()):0;
  return '<li'+(globalThis.window?.KCPlayerRows?.row?.(name)||'')+' class="abschreibung-row'+(role?' is-'+role:'')+'"><span class="abschreibung-name"><strong>'+escape(name)+'</strong>'+
   (label?'<small>'+label+'</small>':'')+'</span><span class="abschreibung-meter" aria-hidden="true"><span'+(changing?' class="abschreibung-app-meter-drop"':'')+' style="width:'+percent+'%;--abschreibung-app-after:'+percent+'%;--abschreibung-app-before:'+beforePercent+'%;--abschreibung-app-delay:'+delay+'ms"></span></span>'+
   '<span class="abschreibung-points"><b'+(globalThis.window?.KCPlayerRows?.score?.(name,'stand')||'')+'>'+points+'</b> Pkt.</span></li>';
 }).join('');
 const rule=abschreibungRule(s.config);
 return '<div class="abschreibung-layout"><div><ol class="abschreibung-order" aria-label="Punktestand"'+(globalThis.window?.KCPlayerRows?.group?.('abschreibung',shown,{motionOnly:true})||'')+' data-player-allow-removal>'+rows+'</ol>'+abschreibungEliminated(frame?.holding?frame.before:s)+
  '</div><aside class="abschreibung-details">'+(impact||'')+'<p>'+rule+'</p></aside></div>';
}
// Keep the booked results separate from the turn order held on the TV.
const ABSCHREIBUNG_POINTS_MS=1650,ABSCHREIBUNG_SHRINK_MS=700,ABSCHREIBUNG_RANK_MS=720;
function abschreibungRanking(s){
 return s.players.map((name,index)=>({name,index,points:s.scores[name]}))
  .sort((a,b)=>b.points-a.points||a.index-b.index);
}
function abschreibungRankChanges(before,after){
 const previous=new Map(abschreibungRanking(before).map(({name},index)=>[name,index]));
 if(previous.size!==after.players.length||after.players.some(name=>!previous.has(name)))return new Map();
 return new Map(abschreibungRanking(after).flatMap(({name},index)=>{
  const shift=previous.get(name)-index;
  return shift?[[name,shift]]:[];
 }));
}
function createAbschreibungTvPlayback(schedule=setTimeout,cancel=clearTimeout){
 let previous=null,frame=null,timer=null;
 return function update(state,repaint,reducedMotion=false,pauseMs=2500,afterPoints=false){
  const old=previous;
  previous=state;
  if(!state||state.id!==old?.id||state.revision<old.revision||reducedMotion){
   cancel(timer);timer=null;frame=null;return null;
  }
  if(state.revision!==old.revision){
   cancel(timer);timer=null;frame=null;
   const shot=state.history.at(-1),ranks=abschreibungRankChanges(old,state);
   const finish=()=>{frame=null;timer=null;repaint();};
   if(old.active&&state.history.length===old.history.length+1&&shot?.action==='throw'&&
      (old.history.at(-1)?.id??null)===(state.history.at(-2)?.id??null)){
    const deducted=old.scores[shot.target]>state.scores[shot.target];
    const pointsMs=deducted?ABSCHREIBUNG_POINTS_MS:0;
    const turnChanged=state.finished||window.KCClubGames.current(old)!==window.KCClubGames.current(state);
    const holdMs=turnChanged?(afterPoints?pointsMs+pauseMs:pauseMs+(deducted?ABSCHREIBUNG_SHRINK_MS:0)):0;
    frame={before:old,shot,ranks,startedAt:Date.now(),holding:holdMs>0,points:pointsMs>0};
    const first=Math.min(holdMs||Infinity,pointsMs||Infinity);
    const last=Math.max(holdMs,pointsMs);
    if(!last)frame=null;
    else if(first===last)timer=schedule(finish,first);
    else timer=schedule(()=>{
     frame={...frame,holding:holdMs>first,points:pointsMs>first};
     timer=schedule(finish,last-first);
     repaint();
    },first);
   }else if(state.active&&ranks.size){
    frame={before:old,ranks,startedAt:Date.now(),holding:false,points:false};
    timer=schedule(finish,ABSCHREIBUNG_RANK_MS);
   }
  }
  return frame;
 };
}
function abschreibungTvScore(name,shown,s,shot){
 const current=s.scores[name],before=shown.scores[name],percentage=points=>Math.round(100*points/s.config.startPoints);
 const changed=shot?.target===name&&before>current;
 const value='<b'+(globalThis.window?.KCPlayerRows?.score?.(name,'stand')||'')+'>'+current+'</b>';
 const meter='<span class="abschreibung-meter" aria-hidden="true"><span'+(changed?' class="abschreibung-meter-drop"':'')+
  ' style="width:'+percentage(current)+'%;--abschreibung-before:'+percentage(before)+'%"></span></span>';
 return {value,meter,changed};
}
const ABSCHREIBUNG_COLOR_MS=460;
const abschreibungColorFades=new WeakMap();
const abschreibungColorParts=[
 ['.abschreibung-chart-value',['color']],
 ['.abschreibung-chart-track',['background-color','border-bottom-color','box-shadow']],
 ['.abschreibung-chart-fill',['background-color']],
 ['.abschreibung-chart-name',['background-color']]
];
function fadeAbschreibungColumns(previous,next,now=Date.now()){
 if(!previous||!next)return;
 for(const column of next.querySelectorAll('[data-abschreibung-column]')){
  const old=previous.get(column.dataset.abschreibungColumn);
  if(!old)continue;
  const changed=old.role!==column.dataset.abschreibungRole;
  const fade=changed?{started:now,colors:old.colors}:old.fade;
  if(!fade||now-fade.started>=ABSCHREIBUNG_COLOR_MS)continue;
  abschreibungColorFades.set(column,fade);
  column.classList.add('abschreibung-chart-fade');
  column.style.setProperty('--abschreibung-color-duration',ABSCHREIBUNG_COLOR_MS+'ms');
  column.style.setProperty('--abschreibung-color-delay',Math.min(0,fade.started-now)+'ms');
  abschreibungColorParts.forEach(([selector,properties],index)=>{
   const part=column.querySelector(selector);
   properties.forEach((property,i)=>part.style.setProperty('--abschreibung-from-'+property,fade.colors[index][i]));
  });
 }
}
function captureAbschreibungColumns(board){
 if(typeof window.getComputedStyle!=='function'||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return null;
 return new Map([...board.querySelectorAll('[data-abschreibung-column]')].map(column=>[
  column.dataset.abschreibungColumn,{
   role:column.dataset.abschreibungRole,fade:abschreibungColorFades.get(column),
   colors:abschreibungColorParts.map(([selector,properties])=>{
    const style=window.getComputedStyle(column.querySelector(selector));
    return properties.map(property=>style.getPropertyValue(property));
   })
  }
 ]));
}
function abschreibungTvBoard(s,frame,impact,playerColor){
 const shown=frame?.holding?frame.before:s,shot=frame?.points?frame.shot:null;
 const scoredBefore=frame?.before||s;
 const last=shown.history.findLast(e=>e.action==='throw');
 const current=window.KCClubGames.current(shown);
 const active=window.KCClubGames.abschreibungOrder(shown);
 const order=abschreibungDisplayOrder(active,current,last);
 const escape=clubGameEscape;
 const target=shot?.target;
 const deduction=target?scoredBefore.scores[target]-s.scores[target]:0;
 const badge=deduction>0?'<b aria-hidden="true" class="abschreibung-flying-points">−'+deduction+'</b>':'';
 const rows=order.map(name=>{
  const score=abschreibungTvScore(name,scoredBefore,s,shot);
  return '<li'+(globalThis.window?.KCPlayerRows?.row?.(name)||'')+' class="abschreibung-row'+(name===current?' is-thrower':'')+(score.changed?' is-deducted':'')+'"><span class="abschreibung-name"><strong>'+
   escape(name)+'</strong>'+(name===current?'<small>Am Wurf</small>':'')+'</span>'+score.meter+
   '<span class="abschreibung-points">'+score.value+' Pkt.'+(score.changed?badge:'')+'</span></li>';
 }).join('');
 const thrower=shown.active&&!shown.finished?current:'';
 const throwTarget=thrower?active.at(-1):'';
 const ranked=abschreibungRanking(s);
 const rankDelay=frame?.shot&&scoredBefore.scores[frame.shot.target]>s.scores[frame.shot.target]?ABSCHREIBUNG_SHRINK_MS:0;
 const percent=points=>100*points/s.config.startPoints+'%';
 const columns=ranked.map(({name,points})=>{
  const isCurrent=name===thrower,isTarget=name===throwTarget&&!isCurrent,shrinking=name===target&&deduction>0;
  const shift=frame?.ranks?.get(name)||0;
  const role=isCurrent?'is-current':isTarget?'is-target':'';
  const label=isCurrent?' · Am Wurf':isTarget?' · Wurfziel':'';
  const chartStyle=window.KCPlayerColors?.chartStyle(playerColor?.(name)||window.KCPlayerColors.defaultColor(name))||'';
  const from=shrinking?';--abschreibung-before:'+percent(scoredBefore.scores[name]):'';
  const value='<b'+(globalThis.window?.KCPlayerRows?.score?.(name,'column')||'')+'>'+points+'</b>';
  return '<li data-abschreibung-column="'+escape(name)+'" data-abschreibung-role="'+role+'" class="'+role+(shift?' abschreibung-chart-move':'')+'"'+
   (isCurrent?' aria-current="true"':'')+ (shift?' style="--abschreibung-shift:'+(shift*100)+'%"':'')+'>'+
   '<span class="abschreibung-chart-value">'+value+'</span>'+
   '<span class="abschreibung-chart-track"><span class="abschreibung-chart-fill kc-player-column'+(shrinking?' abschreibung-chart-drop':'')+
    '" aria-hidden="true" style="height:'+percent(points)+';'+chartStyle+from+'"></span>'+
   '<span class="abschreibung-chart-name kc-player-column-name" title="'+escape(name+label)+'">'+escape(name)+'</span></span></li>';
 }).join('');
 const rule=abschreibungRule(s.config);
 return '<div class="abschreibung-layout abschreibung-tv-layout" style="--abschreibung-elapsed:'+Math.max(0,Date.now()-(frame?.startedAt??Date.now()))+'ms;--abschreibung-points-duration:'+ABSCHREIBUNG_POINTS_MS+'ms;--abschreibung-shrink-duration:'+ABSCHREIBUNG_SHRINK_MS+
  'ms;--abschreibung-rank-duration:'+ABSCHREIBUNG_RANK_MS+'ms;--abschreibung-rank-delay:'+rankDelay+'ms"><div class="abschreibung-tv-stand"><ol class="abschreibung-order" aria-label="Punktestand"'+(globalThis.window?.KCPlayerRows?.group?.('abschreibung',shown,{motionOnly:true})||'')+'>'+rows+'</ol>'+abschreibungEliminated(shown,order.includes(target)?undefined:target,badge)+
  '</div><aside class="abschreibung-details"><div class="abschreibung-tv-last">'+(impact||'<p>Noch kein Wurf</p>')+'</div><p>'+rule+'</p>'+
  '<section class="abschreibung-chart" aria-label="Restpunkte je Kegler"><h3>Restpunkte</h3>'+
  '<ul style="--abschreibung-columns:'+s.players.length+'">'+columns+'</ul></section></aside></div>';
}
function clubLottoBalls(ticket,score,next=null,showGaps=false){
 if(!ticket)return '—';
 return ticket.numbers.map(number=>{
  const hit=ticket.hits.includes(number),missed=!hit&&number<score;
  const status=hit?'is-hit':missed?'is-missed':number===next?'is-next':'';
  const label=hit?' getroffen':missed?' übersprungen':number===next?' · nächste Glückszahl':'';
  const ball='<span data-lotto-target="'+number+'" class="'+status+'" aria-label="'+number+label+'">'+number+'</span>';
  if(!showGaps)return ball;
  const gap=number-score,display=gap>0?'+'+gap:gap<0?'−'+Math.abs(gap):'0';
  const direction=gap>0?'Noch '+gap+' Holz':gap<0?Math.abs(gap)+' Holz zurück':'Genau erreicht';
  return '<div class="club-lotto-slot">'+ball+'<small class="club-lotto-gap" data-lotto-gap="'+number+'" data-gap-status="'+status+'" aria-label="'+direction+'">'+display+'</small></div>';
 }).join('');
}
function clubLottoTurn(s,current,phase){
 const ticket=s.tickets[current],score=s.scores[current];
 const next=ticket.numbers.find(number=>number>score);
 // The number below every ball is relative to the current score. Only show
 // the extra 49-wood goal/finished hint when there are no open ticket targets.
 const goal=next===undefined?(s.config.lottoEarlyStop&&score<49?'Noch <b>'+(49-score)+'</b> Holz bis 49':
  'Keine Glückszahl mehr offen'):'';
 return '<section class="club-lotto-turn" data-lotto-player="'+clubGameEscape(current)+'" aria-label="Glückszahlen des aktiven Werfers"><header><strong>🎳 '+clubGameEscape(current)+
  '</strong><small>'+phase+'</small></header><div class="club-lotto-turn-body"><div class="club-lotto-turn-stats"><div class="club-lotto-score"><b'+
  (globalThis.window?.KCPlayerRows?.score?.(current,'lotto-turn')||'')+'>'+score+'</b><span>Holz gesamt</span></div></div>'+
  '<div class="club-lotto-ticket"><div class="club-lotto-balls">'+clubLottoBalls(ticket,score,next,true)+'</div><p class="club-lotto-gap-caption">Abstand zum Punktestand (Holz)</p>'+
  (goal?'<p class="club-lotto-goal">'+goal+'</p>':'')+'</div></div></section>';
}
function renderClubGameBoard(s,{controls='',dashboard=false,abschreibungFrame=null,playerColor,avatar,teamColor}={}){
 const g=window.KCClubGames,key=s.gameKey,current=g.current(key==='abschreibung'&&abschreibungFrame?.holding?abschreibungFrame.before:s),escape=clubGameEscape,money=clubGameMoney;
 const last=s.history.findLast(e=>e.action==='throw');
 let phase='',body='',visual='',impact='',turnDetail='',showTurn=true;
 if(dashboard&&key==='swingerclub')return renderSwingerTvBoard(s,{playerColor,avatar});
 if(['hektik','boesesieben','lasvegas','duell'].includes(key))return renderNewClubBoard(s,{controls,dashboard,playerColor,avatar,teamColor});
 if(key==='abschreibung'){
  phase='Runde '+s.round;
  if(last){
   const previous=last.beforePoints??Math.max(0,s.config.startPoints-s.history.slice(0,s.history.lastIndexOf(last))
    .filter(e=>e.action==='throw'&&e.target===last.target).reduce((sum,e)=>sum+e.amount,0));
   const points=s.scores[last.target],change=points-previous;
   const detail=last.kind==='gosse'&&!last.amount?'Gosse · Wurf wiederholen':change+' Punkte';
   impact=clubGameImpact(last,escape(last.target),previous,points,detail);
  }
  if(dashboard&&(s.active||abschreibungFrame)){
   phase='Runde '+(abschreibungFrame?.holding?abschreibungFrame.before.round:s.round);
   body=abschreibungTvBoard(s,abschreibungFrame,impact,playerColor);
   impact='';
  }else if(s.active||abschreibungFrame?.holding){
   const shown=abschreibungFrame?.holding?abschreibungFrame.before:s;
   const order=g.abschreibungOrder(shown);
   turnDetail='<span class="abschreibung-target-label">Wurfziel · '+escape(order.at(-1))+'</span>';
   body=abschreibungBoard(s,order,last,impact,abschreibungFrame);
   impact='';
  }else body=clubGameTable(s,['Punkte','Platz','Strafe'],n=>{
   const place=s.eliminated.find(e=>e.name===n)?.place;
   return '<td><strong>'+s.scores[n]+'</strong></td><td>'+(place??'—')+'</td><td>'+money(s.bookings.find(e=>e.personName===n)?.amountCents||0)+'</td>';
  });
 }else if(key==='lottokoenig'){
  phase=s.phase==='numbers'?'Glückszahlen eingeben':'Wurf '+((s.rows[current]?.length||0)+1)+' / 13';
  if(s.active&&s.phase==='throw'&&s.tickets[current]){
   visual=clubLottoTurn(s,current,phase);
   showTurn=false;
  }
  if(last){
   const points=s.scores[last.name],row=s.rows[last.name].at(-1);
   impact=clubGameImpact(last,escape(last.name),points-last.pins,points,row.hit?'Glückszahl '+points+' getroffen':'Keine neue Glückszahl');
  }
  body=clubGameTable(s,['Glückszahlen','Treffer','Holz','Würfe'],n=>{
   const ticket=s.tickets[n],score=s.scores[n];
   return '<td><div class="club-lotto-balls" data-lotto-player="'+escape(n)+'">'+clubLottoBalls(ticket,score)+
    '</div></td><td>'+(ticket?.hits.length||0)+' / 6</td><td><span'+(globalThis.window?.KCPlayerRows?.score?.(n)||'')+'>'+score+'</span>'+(g.lottoQualified(s,n)?' <span title="Ziel erreicht">✓</span>':'')+'</td><td>'+s.rows[n].length+' / 13'+
    (s.config.lottoEarlyStop&&g.lottoDone(s,n)?' <small class="club-lotto-done">Fertig</small>':'')+'</td>';
  });
 }else if(key==='tageskurs'){
  const rounds=s.config.rounds??1;
  phase='Runde '+s.round+' / '+rounds;
  const standing=g.pins.filter(n=>!last?.knocked.includes(n));
  visual='<aside class="club-game-visual"><strong>'+(last?'Letzter Wurf · '+escape(last.name):'Tageskurs je Kegel')+'</strong>'+
   clubGameRack({standing,prices:s.config.pinCents})+(last?'<b>'+money(s.rows[last.name].at(-1).cents)+' für diesen Wurf</b>':'')+'</aside>';
  body=clubGameTable(s,[...(rounds>1?['Würfe']:[]),'Gefallene Kegel','Strafe gesamt'],n=>{
   const row=s.rows[n].at(-1);
   return (rounds>1?'<td>'+s.rows[n].length+' / '+rounds+'</td>':'')+
    (row?'<td>'+row.knocked.length+' / 9</td><td'+(globalThis.window?.KCPlayerRows?.score?.(n)||'')+'>'+money(s.scores[n])+'</td>':'<td>—</td><td>—</td>');
  });
  body='<div class="club-game-score-layout">'+visual+body+'</div>';visual='';
 }else{
  phase=s.phase==='pairs'?'Runde '+s.round+' · Neue Paare bilden':'Runde '+s.round+' / '+s.config.rounds+' · Wurf '+(s.pairThrows+1)+' / '+s.config.throws;
  const shown=s.active?s.pairs:s.pairRounds.at(-1)?.teams||s.pairs;
  visual=!dashboard&&typeof swingerAppTeams==='function'?swingerAppTeams(s):'<div class="extra-team-grid">'+shown.map((pair,i)=>'<article class="extra-team-card'+(s.active&&s.phase!=='pairs'&&s.index===i?' extra-current':'')+
   '"><small>Team '+(i+1)+(pair.names.length===1?' · Einzelteam':'')+'</small><strong'+(globalThis.window?.KCPlayerRows?.score?.(pair.names.join(' / '),'team')||'')+'>'+pair.points+' Holz</strong><span>'+pair.names.map(escape).join(' + ')+'</span></article>').join('')+'</div>';
  if(s.active&&s.phase==='pairs'&&!controls)visual+='<p class="club-game-highlight">Neue Partner für '+s.splitPairs.map(t=>t.names.map(escape).join(' + ')).join(' sowie ')+'</p>';
  body=clubGameTable(s,[...s.pairRounds.map(r=>'R'+r.round),'Gesamt'],n=>
   s.pairRounds.map(r=>'<td>'+r.teams.find(t=>t.names.includes(n)).points+'</td>').join('')+'<td><strong'+(globalThis.window?.KCPlayerRows?.score?.(n)||'')+'>'+s.scores[n]+'</strong></td>');
 }
 const animatedTv=dashboard&&key==='abschreibung'&&(s.active||abschreibungFrame);
 return '<section class="ind-board extra-board club-game-board" data-extra-game="'+key+'">'+(animatedTv?'<div class="abschreibung-tv-round">'+phase+'</div>':(s.active||key==='abschreibung'&&abschreibungFrame?.holding)?
  !showTurn||key==='swingerclub'&&controls?'':'<div class="ind-turn extra-turn">'+(current?'🎳 '+escape(current)+' · ':'')+phase+turnDetail+'</div>':
  '<p class="club-game-highlight">Spiel beendet'+(key==='swingerclub'&&s.winners.length?' · 🏆 '+s.winners.map(escape).join(' · '):'')+'</p>')+
  controls+visual+body+impact+'<p class="ind-help">'+escape(g.summary(key,s.config))+'</p></section>';
}


/* The hazard strip is a projection of the same penalty predicate as scoring. */
function boeseSiebenHazards(s,current){
 const game=window.KCClubGames,score=s.scores[current];
 if(!Number.isInteger(score))return [];
 const rule=s.kranzRule||{mode:s.config.kranzMode,value:s.config.kranzValue};
 const allowed=new Set(Array.from({length:10},(_,i)=>i));
 if(rule.mode==='choose')for(const v of window.KCKranzPolicy?.values?.('boesesieben')||[1,2,3,4,5,6,7,8,9,12])allowed.add(v);
 else if(Number.isInteger(rule.value))allowed.add(rule.value);
 const targets=[];
 // Always show the standard positive danger numbers. Zero and negative numbers
 // are included only when relevant to the currently negative/zero score.
 for(let n=Math.min(1,score);n<Math.min(1,score+Math.max(...allowed)+1);n++)if(game.sevenForbidden(n))targets.push(n);
 if(score<=0&&score+Math.max(...allowed)>=0&&!targets.includes(0))targets.push(0);
 for(let n=1;n<70;n++)if(game.sevenForbidden(n))targets.push(n);
 return targets.map(n=>({target:n,delta:n-score,reachable:allowed.has(n-score),past:n<score}));
}
function boeseSiebenHazardBoard(s,current){
 const targets=boeseSiebenHazards(s,current);if(!targets.length)return '';
 return '<section class="boese-hazards" aria-label="Gefährliche Punktestände"><header><strong>⚠ Böse Zahlen</strong><span>'+clubGameEscape(current)+' · '+s.scores[current]+' Punkte · Rot = mit dem nächsten Wurf erreichbar</span></header><div class="boese-hazard-grid" style="--boese-targets:'+targets.length+'">'+targets.map(t=>'<div class="boese-hazard'+(t.reachable?' is-reachable':t.past?' is-past':'')+'" aria-label="'+t.target+' Punkte, '+(t.past?'bereits überschritten':t.delta===0?'kein Holz':'Abstand '+t.delta)+'"><span class="pfaelzer-ball">'+t.target+'</span><strong>'+(t.past?'–':'+'+t.delta)+'</strong></div>').join('')+'</div><small>Oben: gefährlicher Punktestand · unten: Abstand zum eigenen Stand</small></section>';
}
function renderNewClubBoard(s,{controls='',dashboard=false,playerColor,avatar,teamColor}={}){
 const g=window.KCClubGames,key=s.gameKey,current=g.current(s),esc=clubGameEscape,last=s.history.at(-1),rank=n=>s.winners.includes(n)?'🏆':s.loserGroups.find(x=>x.names.includes(n))?.rank?String(s.loserGroups.find(x=>x.names.includes(n)).rank)+'. V':'';
 const color=n=>{const c=playerColor?.(n);return /^#[0-9a-f]{6}$/i.test(c||'')?c:'#4674a4';};
 const person=n=>'<span class="new-game-person'+(s.active&&current===n?' is-thrower':'')+'" style="border-left:4px solid '+color(n)+'">'+(dashboard&&avatar?avatar(n).outerHTML+' <span>'+esc(n)+'</span>':typeof sixAvatar==='function'&&!dashboard?sixAvatar(n):esc(n))+'</span>';
 const rowData=n=>window.KCPlayerRows?.row?.(n)||'';
 const group=window.KCPlayerRows?.group?.(key,s)||'';
 const tally=n=>'<span class="hektik-tally" aria-label="'+n+' Strafstriche">'+Array.from({length:n},()=>'<i></i>').join('')+'</span>';
 const rowClass=n=>s.active&&current===n?'club-game-active-row':'';
 let board='',phase='';
 if(key==='duell'){
  const round=s.duelRounds[s.round-1],duel=g.duelTurn(s),side=s.duelSide,card=(d,side)=>'<span class="duel-card '+side+'">'+(side==='red'?'♥':'♠')+esc(d.card)+'</span>';
  const marks=n=>'<span class="hektik-tally duel-marks">'+Array.from({length:Math.ceil(n/5)},(_,i)=>'<span class="duel-five">'+Array.from({length:Math.min(5,n-i*5)},(_,j)=>'<i'+(j===4?' class="cross"':'')+'></i>').join('')+'</span>').join('')+'</span>';
  phase='Durchgang '+s.round+'/'+s.config.rounds+' · Duell '+Math.min(s.index+1,round.duels.length)+'/'+round.duels.length+(duel?' · '+duel.card+' · '+(side==='red'?'Rot ♥':'Schwarz ♠'):'')+(s.duelLast?' · Letzter Wurf':'');
  const color=id=>typeof gameSideColor==='function'?gameSideColor(id,teamColor):'currentColor';
  const top='<div class="duel-scorebar"><div class="duel-side red" style="border-top:5px solid '+color('T2')+'"><span>♥ Rot</span><strong>'+s.duelTotals.red+'</strong></div><div class="duel-active">'+(s.active&&duel?card(duel,side)+person(current)+(s.duelLast?'<b>Letzter Wurf</b>':''):'<strong>'+ (s.duelTotals.red===s.duelTotals.black?'Gleichstand':(s.duelTotals.red<s.duelTotals.black?'Rot':'Schwarz')+' mit weniger Strichen')+'</strong>')+'</div><div class="duel-side black" style="border-top:5px solid '+color('T1')+'"><span>♠ Schwarz</span><strong>'+s.duelTotals.black+'</strong></div></div>';
  const ordered=s.active?[...round.duels.slice(s.index),...round.duels.slice(0,s.index)]:round.duels;
  board=top+'<div class="hektik-layout duel-layout '+(dashboard?'club-game-score-layout':'hektik-app-score')+'">'+(dashboard?'<aside class="club-game-visual hektik-rack-panel"><strong>'+esc(current||'Kegelbild')+'</strong>'+clubGameRack({standing:s.standing})+'<b>'+s.standing.length+' Kegel stehen</b></aside>':'')+'<div class="ind-table-scroll"><table class="ind-table hektik-table duel-table"><thead><tr><th>Rot</th><th>Striche</th><th>Σ</th><th>Schwarz</th><th>Striche</th><th>Σ</th></tr></thead><tbody'+group+'>'+ordered.map(d=>'<tr'+rowData(d.id)+' class="'+(s.active&&d.id===duel?.id?'club-game-active-row':'')+'"><th>'+card(d,'red')+person(d.red)+'</th><td>'+marks(d.strikes.red)+'</td><td>'+d.strikes.red+'</td><th>'+card(d,'black')+person(d.black)+'</th><td>'+marks(d.strikes.black)+'</td><td>'+d.strikes.black+'</td></tr>').join('')+'</tbody></table></div></div>';
  if(s.duelRounds.length>1)board+='<div class="duel-round-history">'+s.duelRounds.map(r=>'<span>Runde '+r.round+': ♥ '+r.totals.red+' · ♠ '+r.totals.black+'</span>').join('')+'</div>';
  if(s.finished&&s.config.valuation==='drinks'&&s.duelDrinkLosers.length)board+='<p class="club-game-highlight">Getränkestrafe: '+s.duelDrinkLosers.map(t=>esc((t.side==='red'?'Rot':'Schwarz')+' · '+t.names.join(', '))).join(' / ')+' · über Teamspiel verloren buchen.</p>';
 }else if(key==='hektik'){
  phase='Runde '+s.round+' / '+s.config.rounds+' · Wurf '+(s.hektikThrows+1)+' / 4';
  const names=s.finished?s.players.slice().sort((a,b)=>s.scores[a]-s.scores[b]||(s.config.pinTie?s.pinTotals[a]-s.pinTotals[b]:0)):window.KCPlayerRows?.order(s.players,current,{running:s.active})||s.players;
  const byStrikes=s.config.valuation==='strikes',money=clubGameMoney;
  board='<div class="hektik-layout '+(dashboard||!s.active?'club-game-score-layout':'hektik-app-score')+'">'+(dashboard||!s.active?'<aside class="club-game-visual hektik-rack-panel"><strong>'+esc(s.active?current:'Kegelbild')+'</strong>'+clubGameRack({standing:s.standing})+'<b>'+s.standing.length+' Kegel stehen</b></aside>':'')+'<div class="ind-table-scroll"><table class="ind-table hektik-table"><thead><tr><th>Spieler</th>'+Array.from({length:s.config.rounds},(_,i)=>'<th>R'+(i+1)+'</th>').join('')+'<th>Σ</th>'+(s.config.pinTie?'<th>Pins</th>':'')+(byStrikes?'<th>Betrag</th>':'<th>Rang</th>')+'</tr></thead><tbody'+group+'>'+names.map(n=>'<tr'+rowData(n)+' class="'+rowClass(n)+'"><th>'+person(n)+'</th>'+Array.from({length:s.config.rounds},(_,i)=>'<td>'+(s.hektikRounds[n][i]===undefined?'—':s.hektikRounds[n][i]===0?'✓':tally(s.hektikRounds[n][i]))+'</td>').join('')+'<td><b>'+s.scores[n]+'</b></td>'+(s.config.pinTie?'<td>'+s.pinTotals[n]+'</td>':'')+'<td>'+(byStrikes?money(s.scores[n]*s.config.strichCents):rank(n))+'</td></tr>').join('')+'</tbody></table></div></div>';
 }else if(key==='boesesieben'){
  phase='Runde '+s.round+' · Ziel 70 Punkte';
  const names=s.finished?s.players.slice().sort((a,b)=>s.scores[b]-s.scores[a]):window.KCPlayerRows?.order(s.players,current,{running:s.active})||[...s.players.slice(s.index),...s.players.slice(0,s.index)];
  board=(dashboard&&s.active?boeseSiebenHazardBoard(s,current):'')+'<div class="ind-table-scroll"><table class="ind-table boese-table"><thead><tr><th>Spieler</th><th>Fortschritt</th><th>Punkte</th>'+(s.finished?'<th>Rang</th>':'')+'</tr></thead><tbody'+group+'>'+names.map(n=>'<tr'+rowData(n)+' class="'+rowClass(n)+'"><th>'+person(n)+'</th><td><progress max="70" value="'+Math.max(0,Math.min(70,s.scores[n]))+'"></progress></td><td><strong class="new-game-score"'+(window.KCPlayerRows?.score?.(n)||'')+'>'+s.scores[n]+'</strong></td>'+(s.finished?'<td>'+rank(n)+'</td>':'')+'</tr>').join('')+'</tbody></table></div>';
  if(last?.path)board+=clubGameImpact(last,esc(last.name),last.beforePoints,last.path.at(-1),last.path.length>1?'Böse Sieben · '+last.path.join(' → '):'Punkte addiert');
 }else{
  phase='Runde '+s.round+' / '+s.config.rounds+' · '+s.series.length+' / 10 Würfe';
  const activeTeam=s.active?s.pairs[s.index]?.id:'',starter=window.KCPlayerRows?.starter?.(s);
  const teams=s.finished?s.pairs.slice().sort((a,b)=>b.points-a.points):window.KCPlayerRows?.order(s.pairs,activeTeam,{running:s.active,name:team=>team.id})||(s.active?[...s.pairs.slice(s.index),...s.pairs.slice(0,s.index)]:s.pairs);
  const number=(value,half=false)=>'<span class="vegas-number" style="--vegas-digits:'+String(value).length+'">'+(half?'<span class="vegas-half">½ → </span>':'')+value+'</span>';
  board='<div class="ind-table-scroll"><table class="ind-table vegas-table"><thead><tr><th>Team</th>'+Array.from({length:s.config.rounds},(_,i)=>'<th>R'+(i+1)+'</th>').join('')+'<th>Gesamt</th><th>Rang</th></tr></thead><tbody'+group+' data-player-inline-starter>'+teams.map(t=>'<tr'+rowData(t.id)+' class="'+(s.active&&s.pairs[s.index]===t?'club-game-active-row':'')+'"><th class="vegas-team-cell player-start-slot">'+(window.KCPlayerRows?.marker?.(t.id===starter,'Startteam')||'')+'<div class="vegas-team-members">'+t.names.map(person).join('')+(t.names.length===1?'<small>Einzelteam</small>':'')+'</div>'+'</th>'+Array.from({length:s.config.rounds},(_,i)=>{const r=t.rounds[i];return '<td>'+(r?number(r.failed?r.total:r.value,r.failed):'—')+'</td>';}).join('')+'<td><strong class="new-game-score vegas-number" style="--vegas-digits:'+String(t.points).length+'"'+(window.KCPlayerRows?.score?.(t.id)||'')+'>'+t.points+'</strong></td><td>'+rank(t.names[0])+'</td></tr>').join('')+'</tbody></table></div>';
  if(s.active){const live='<aside class="club-game-impact vegas-live"><div class="vegas-live-score"><small>Aktuell erspielt</small><strong>'+s.roundValue+'</strong><span>Punkte</span></div><div class="vegas-live-calculation"><small>'+esc(current)+' · '+s.series.join(' · ')+'</small><strong>'+esc(s.calculation.at(-1)||'Noch kein Wurf')+'</strong><span>'+s.calculation.slice(0,-1).map(esc).join(' · ')+'</span><small>'+(10-s.series.length)+' Würfe verbleiben · '+(s.series.length<2?'Pflichtwürfe':'Sichern oder Risiko eingehen')+'</small></div></aside>';board=live+board;}
  if(last?.roundOutcome){const r=last.roundOutcome;board+='<aside class="club-game-impact"><strong>'+(r.failed?'Runde verloren · Halbierung':'Runde gesichert')+'</strong><b>'+r.before+' → '+r.after+'</b><small>'+r.calculation.map(esc).join(' · ')+'</small></aside>';}
 }
 return '<section class="ind-board extra-board club-game-board new-club-game" data-extra-game="'+key+'"><div class="ind-turn extra-turn">'+(s.active?'🎳 '+esc(current)+' · '+phase:'Spiel beendet')+'</div>'+controls+board+'<p class="ind-help">'+esc(g.summary(key,s.config))+'</p></section>';
}

/* A TV-only view: lane, pair standings and the actual individual game totals. */
function renderSwingerTvBoard(s,{playerColor,avatar}={}){
 const g=window.KCClubGames,esc=clubGameEscape,current=g.current(s),last=s.history.findLast(e=>e.action==='throw');
 const active=s.active&&s.phase!=='pairs',teams=s.pairs||[],activeTeam=active?teams[s.index]:null,standing=s.standing||g.pins;
 const person=(n,withAvatar=true)=>'<span class="swinger-tv-person'+(current===n?' is-thrower':'')+'" style="--swinger-person:'+(/^#[0-9a-f]{6}$/i.test(playerColor?.(n)||'')?playerColor(n):'#7395b4')+'">'+(withAvatar&&avatar?avatar(n).outerHTML:'')+'<span data-dashboard-player="'+esc(n)+'">'+esc(n)+'</span></span>';
 const shown=active?[...teams.slice(s.index),...teams.slice(0,s.index)]:teams;
 const lastText=last?(last.kind==='vorbei'?'Vorbeigeworfen':last.kind==='gosse'?'Gosse':last.kind==='miss'?'Durchgeworfen':last.kind==='kranz'?'Kranz · '+last.pins+' Holz':last.pins+' Holz'):'';
 const rack='<div class="swinger-tv-rack" aria-label="'+standing.length+' stehende Kegel">'+[9,8,7,4,5,6,2,3,1].map(n=>'<span class="swinger-tv-pin'+(standing.includes(n)?'':' is-down')+'" data-pin="'+n+'" aria-label="Kegel '+n+(standing.includes(n)?' steht':' gefallen')+'"><b>'+n+'</b></span>').join('')+'</div>';
 const stateTitle=s.finished?'Spiel beendet':s.phase==='pairs'?'Partnerwechsel · Runde '+s.round:'Runde '+s.round+' / '+s.config.rounds;
 const currentMarkup=activeTeam?'<div class="swinger-tv-current"><small>Team '+(s.index+1)+' · Wurf '+(s.pairThrows+1)+' / '+s.config.throws+'</small><div>'+person(current)+'</div><strong>'+activeTeam.points+' <small>Holz</small></strong></div>':s.finished?'<div class="swinger-tv-current"><small>Sieger</small><strong>'+s.winners.map(esc).join(' · ')+'</strong></div>':'<div class="swinger-tv-current"><small>Neue Paare bilden</small><strong>'+s.splitPairs.map(t=>t.names.map(esc).join(' + ')).join(' / ')+'</strong></div>';
 const pairRows=shown.map(pair=>{const index=teams.indexOf(pair),isActive=pair===activeTeam,used=s.finished||s.phase==='pairs'||index<s.index?s.config.throws:isActive?s.pairThrows:0;
  return '<article class="swinger-tv-pair'+(isActive?' is-current':'')+'"><div><small>Team '+(index+1)+(pair.names.length===1?' · Einzelteam':'')+'</small><b>'+pair.points+' <small>Holz</small></b></div><div class="swinger-tv-pair-names">'+pair.names.map(n=>person(n)).join('')+'</div><div class="swinger-tv-progress" aria-label="'+used+' von '+s.config.throws+' Würfen"><i style="width:'+(used/s.config.throws*100)+'%"></i></div></article>';
 }).join('');
 const names=s.players.slice().sort((a,b)=>(s.scores[b]||0)-(s.scores[a]||0));
 const ranking=names.map(n=>{const points=s.scores[n]||0,rank=s.loserGroups.find(x=>x.names.includes(n))?.rank,win=s.finished&&s.winners.includes(n);return '<li'+(n===current?' class="is-current"':'')+'>'+person(n,false)+'<b>'+points+'</b>'+(s.finished&&(win||rank)?'<small>'+(win?'🏆':rank+'. V')+'</small>':'')+'</li>';}).join('');
 const lastMarkup=last?'<div class="swinger-tv-last"><small>Letzter Wurf · '+esc(last.name)+'</small><b>'+esc(lastText)+'</b>'+(last.kind==='vorbei'?'<span>Keine Wurfstrafe</span>':'')+'</div>':'';
 const detail=s.pairRounds.length?'<details class="swinger-tv-rounds"><summary>Rundendetails · '+s.pairRounds.length+'</summary>'+clubGameTable(s,[...s.pairRounds.map(r=>'R'+r.round),'Gesamt'],n=>s.pairRounds.map(r=>'<td>'+r.teams.find(t=>t.names.includes(n)).points+'</td>').join('')+'<td><strong>'+s.scores[n]+'</strong></td>')+'</details>':'';
 return '<section class="ind-board extra-board club-game-board swinger-tv-board'+(teams.length>=6?' is-dense':'')+'" data-extra-game="swingerclub" data-shot="'+esc(last?.id||'')+'" data-shot-kind="'+esc(last?.kind||'')+'" style="--swinger-teams:'+Math.max(1,teams.length)+';--swinger-players:'+Math.max(1,s.players.length)+'"><div class="swinger-tv-head"><h3>'+esc(stateTitle)+'</h3>'+lastMarkup+'</div><div class="swinger-tv-arena"><div class="swinger-tv-lane-card">'+currentMarkup+'<div class="swinger-tv-lane">'+rack+'<span class="swinger-tv-ball" aria-hidden="true"></span><span class="swinger-tv-standing">'+standing.length+' / 9 stehen noch</span></div></div><section class="swinger-tv-pairs"><h4>Teams · '+(s.phase==='pairs'?'letzte Runde':'diese Runde')+'</h4><div>'+pairRows+'</div></section><section class="swinger-tv-ranking"><h4>Gesamt · Holz</h4><ol>'+ranking+'</ol></section></div>'+detail+'</section>';
}

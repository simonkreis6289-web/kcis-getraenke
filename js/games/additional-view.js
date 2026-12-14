// Fixed positions keep the same targets on both screens and across reloads.
function cowChipPositions(initial,remaining,cow){
 const cols=Math.ceil(Math.sqrt(initial.length)),rows=Math.ceil(initial.length/cols);
 const random=(i,salt)=>{const bits=Math.imul(i+1,0x45d9f3b)^Math.imul(cow+1,0x27d4eb2d)^salt;return (Math.imul(bits^(bits>>>16),0x45d9f3b)>>>0)/4294967296;};
 const slots=Array.from({length:cols*rows},(_,i)=>i).sort((a,b)=>random(a,4)-random(b,4));
 const counts=new Map();
 for(const n of remaining)counts.set(n,(counts.get(n)||0)+1);
 return initial.flatMap((n,i)=>{
  if(!counts.get(n))return [];
  counts.set(n,counts.get(n)-1);
  const position=slots[i],x=100*(position%cols+.32+.36*random(i,17))/cols,y=100*(Math.floor(position/cols)+.32+.36*random(i,83))/rows;
  return [{n,i,x,y}];
 });
}
/* Shared rendering for the tablet and the dashboard. */
function renderAdditionalGame(s,{dashboard,busy,person,member=person,status,esc,sideColor}){
 const g=window.KCAdditionalGames,c=s.config,turn=g.currentEntry(s),rowMotion=window.KCPlayerRows;
 const disabled=busy||!s.active?' disabled':'',key=s.gameKey;
 const money=cents=>(cents/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
 const option=(value,cow)=>s.pending?.options.some(o=>o.value===value&&o.cow===cow);
 const chip=(value,i,cow,position)=>{
  const available=!dashboard&&option(value,cow),command="indAction('"+key+"','choose',{value:"+value+(cow===undefined?'':',cow:'+cow)+'})';
  const attrs=' class="exp-game-chip'+(option(value,cow)?' is-choice':'')+'" data-chip="'+i+'"'+(position?' style="left:'+position.x+'%;top:'+position.y+'%"':'');
  return available?'<button type="button"'+attrs+disabled+' onclick="'+command+'">'+value+'</button>':'<span'+attrs+'>'+value+'</span>';
 };
 if(key==='platteputzen'){
  const participants=s.teams||s.players.map(id=>({id,players:[id]}));
  const byId=new Map(participants.map(t=>[t.id,t]));
  const order=s.tie?.ids||participants.map(t=>t.id);
  const turnOrder=[...order.slice(s.index),...order.slice(0,s.index)];
  const upcoming=turnOrder.filter(id=>g.plateEligible(s,id));
  const displayed=s.finished?(s.rankingGroups?.flatMap(group=>group.names)||order):[...upcoming,...participants.map(t=>t.id).filter(id=>!upcoming.includes(id))];
  const gosse=s.pending?.kind==='plate-gosse';
  const heading=s.finished?'Runde '+s.round:(s.phase==='tiebreak'?'Stechen · ':'')+'Runde '+s.round+
   (s.plateCutoff?(c.gutter==='add'?' · Letzte Runde':' · Gleich viele Würfe bis zum Abschluss'):'')+
   (gosse?' · Gosse: Fehlende Zahl hinzufügen':s.pending?' · Jokerzahl wählen':'');
  const chooseGosse=gosse&&!dashboard?'<div class="exp-plate-choice" role="group" aria-label="Fehlende Zahl hinzufügen">'+
   s.pending.options.map(({value},i)=>chip(value,i)).join('')+'</div>':'';
  return '<div class="exp-round-banner">'+heading+'</div>'+chooseGosse+'<div class="exp-stock-table exp-plate-table"><table class="solo-tv-score-table"><thead><tr><th scope="col">'+(s.teams?'Team':'Werfer')+'</th><th scope="col">Platte</th><th scope="col">Übrig</th><th scope="col">Würfe</th></tr></thead><tbody'+(rowMotion?.group(key,s)||'')+' data-player-inline-starter>'+displayed.map(id=>{
   const t=byId.get(id),p=s.plates[id],active=s.active&&turn.id===id;
   const values=p.numbers.slice().sort((a,b)=>a-b).map((value,i)=>active?chip(value,i):'<span class="exp-game-chip">'+value+'</span>').join('');
   const value=c.valuation==='value'?'<small>'+p.numbers.reduce((total,n)=>total+n,0)+' Punkte</small>':'';
   return '<tr'+(rowMotion?.row(id)||'')+' data-exp-row="'+esc(id)+'" class="'+(active?'is-current':'')+'"><th scope="row"><div class="exp-card-title">'+t.players.map(member).join('')+status(id)+'</div></th><td><div class="exp-plate-disc" data-plate="'+esc(id)+'">'+(values||'<strong>✓ Blank</strong>')+'</div></td><td>'+p.numbers.length+value+'</td><td class="exp-plate-throws">'+p.throws+'</td></tr>';
  }).join('')+'</tbody></table></div>';

 }
 if(key==='kuhstall'){
  const throws=s.tie?.maxThrows||c.maxThrows,max=s.totalMilk+c.bonus*s.cows.length,shootout=s.tie?.shootout;
  const slots=Math.ceil(Math.sqrt(c.cowNumbers.length));
  const banner=shootout?'Stechen · Durchgang '+s.tie.round+' · '+s.tie.ids.map((id,i)=>esc(s.teamNames[id])+': '+(s.tie.points[i]??'–')).join(' · '):g.remaining(s)+' Milchpunkte übrig · '+s.cows.filter(cow=>!cow.numbers.length).length+' / '+s.cows.length+' Kühe gemolken';
  const fine=s.finished&&c.valuation==='unit'&&s.bookings.length?'<div class="exp-round-banner">'+esc(s.teamNames[s.teamLoserGroups[0].teamIds[0]])+' · '+g.remaining(s)+' offene Milchpunkte × '+money(c.unitCents)+' = '+money(s.bookings.reduce((n,b)=>n+b.amountCents,0))+'</div>':'';
  const milkedNotice=i=>{const e=s.history.slice().reverse().find(e=>e.milkChange?.cow===i&&e.milkChange.milked),m=e?.milkChange,t=m&&s.teams.find(t=>t.id===m.team);return '<div class="exp-cow-cleared"><strong>✓ Gemolken</strong>'+(t?'<span>'+esc(t.name)+'<b>+'+m.bonus+' Punkte</b></span>':'')+'</div>';};
  return '<div class="exp-round-banner">'+banner+(s.pending?' · Euter und Zahl wählen':'')+'</div><div class="exp-cows" style="--exp-cow-cols:'+s.cows.length+';--exp-cow-rows:'+Math.ceil(c.cowNumbers.length/slots)+';--exp-cow-slots:'+slots+'">'+s.cows.map(({numbers},i)=>'<article class="exp-cow'+(!numbers.length?' is-cleared':'')+'" data-exp-cow="'+i+'"><div class="exp-cow-heading"><span aria-hidden="true">🐄</span><strong>Kuh '+(i+1)+'</strong></div><div class="exp-udder">'+(numbers.length?cowChipPositions(c.cowNumbers,numbers,i).map(p=>chip(p.n,p.i,i,p)).join(''):milkedNotice(i))+'</div></article>').join('')+'</div><div class="exp-milk-teams">'+s.teams.slice().reverse().map(t=>'<article data-exp-milk="'+t.id+'" class="exp-milk-team'+(s.active&&turn.id===t.id?' is-current':'')+'" style="--exp-team:'+sideColor(t.id)+'"><div class="exp-milk-can" aria-hidden="true"><div style="height:'+100*s.scores[t.id]/max+'%"></div><span>🥛</span></div><div class="exp-milk-score"><strong>'+esc(t.name)+'</strong>'+status(t.id)+'<b>'+s.scores[t.id]+'</b><small>Milchpunkte · '+(shootout?'Stechen':Math.max(0,throws-t.throws)+' Würfe übrig')+'</small><div class="exp-milk-members">'+t.players.map(member).join('')+'</div></div></article>').join('')+'</div>'+fine;
 }
 const current=turn?.id||s.players[0],f=s.forecasts[current],last=s.history.at(-1),lastResult=s.rows[last?.name]?.at(-1);
 const feedback=last?.forecastResult?'<p class="exp-forecast-feedback">'+esc(last.name)+' · '+(last.forecastResult.difference===0?'✓ Genau getroffen':'Abweichung '+last.forecastResult.difference)+'</p>':'';
 const result=s.finished?lastResult:null,target=result?.target??f.target,total=result?.total??f.total,values=result?.values??f.values;
 const max=Math.max(9,c.kranzValue)*c.throwsPerRound;
 const lastScore=name=>s.rows[name].at(-1);
 const displayed=s.finished?(s.rankingGroups?.flatMap(group=>group.names)||s.players):
  rowMotion?.order(s.players,current,{running:s.active,unavailable:name=>!!s.tie&&!s.tie.ids.includes(name)})||s.players;
 const marks=n=>'<span class="exp-forecast-marks" aria-hidden="true">'+Array.from({length:Math.min(4,Math.floor(n/5))},()=>'<span class="exp-five">ıııı</span>').join('')+(n>=25?'…':'ı'.repeat(n%5))+'</span> <strong>'+n+'</strong>';
 const choice=s.pending?'<div class="exp-forecast-choice">Gosse im Spiel werten '+s.pending.options.map(({value},i)=>chip(value,i)).join('')+'</div>':'';
 return '<div class="exp-forecast-hero"><div><small>'+((s.tie&&s.active)?'Stechen':'Runde '+s.round+' / '+c.rounds)+'</small><strong>Ansage '+(target??'—')+'</strong></div><div><small>'+values.join(' · ')+'</small><strong>'+total+' Holz</strong></div><div><small>'+(s.finished?'Letzte Runde':c.throwsPerRound-values.length+' Würfe übrig')+'</small><strong>'+(target===null?'—':Math.abs(target-total))+' Abstand</strong></div><div class="exp-target" aria-label="Geworfen '+total+', Ansage '+(target??'offen')+'"><div style="width:'+100*total/max+'%"></div>'+(target===null?'':'<span style="left:'+100*target/max+'%"></span>')+'</div></div>'+feedback+choice+
  '<div class="exp-stock-table exp-forecast-table"><table class="solo-tv-score-table"><thead><tr><th>Spieler</th><th>Ansage</th><th>Holz</th><th>Abstand</th><th class="exp-forecast-strikes">Striche</th>'+(c.valuation==='unit'?'<th>Betrag</th>':'')+'</tr></thead><tbody'+(rowMotion?.group(key,s)||'')+'>'+displayed.map(name=>{
   const live=s.forecasts[name],r=lastScore(name),target=live.target??r?.target,total=live.target===null?r?.total:live.total;
   return '<tr'+(rowMotion?.row(name)||'')+' data-exp-row="'+esc(name)+'" class="'+(s.active&&current===name?'is-current':'')+'"><th>'+person(name)+status(name)+'</th><td>'+(target??'—')+'</td><td>'+(total??'—')+'</td><td>'+(target===undefined?'—':Math.abs(target-total))+'</td><td class="exp-forecast-strikes" data-exp-impact="'+esc(name)+'">'+marks(s.scores[name])+'</td>'+(c.valuation==='unit'?'<td>'+money(s.scores[name]*c.unitCents)+'</td>':'')+'</tr>';
  }).join('')+'</tbody></table></div>';
}
/* Transient screen coordinates only; never part of game or synchronization state. */
let clickedMilkTarget=null;
if(typeof document!=='undefined')document.addEventListener('click',event=>{
 const chip=event.target.closest?.('[data-extra-game="kuhstall"] .exp-cow button.exp-game-chip');
 if(!chip||chip.disabled)return;
 const game=chip.closest('.exp-board'),r=chip.getBoundingClientRect?.();if(!r?.width)return;
 clickedMilkTarget={id:game.dataset.gameId,revision:Number(game.dataset.gameRevision),cow:Number(chip.closest('[data-exp-cow]').dataset.expCow),value:Number(chip.textContent),x:r.left+r.width/2,y:r.top+r.height/2,size:r.width,font:parseFloat(window.getComputedStyle?.(chip)?.fontSize)||r.width*.55};
},true);
function milkTargetSnapshot(box){
 return [...box.querySelectorAll('[data-exp-cow] .exp-game-chip')].map(chip=>{
  const r=chip.getBoundingClientRect?.();return {cow:Number(chip.closest('[data-exp-cow]').dataset.expCow),slot:chip.dataset.chip,value:Number(chip.textContent),x:r?r.left+r.width/2:0,y:r?r.top+r.height/2:0,size:r?.width||0,font:parseFloat(window.getComputedStyle?.(chip)?.fontSize)||(r?.width||0)*.55};
 });
}
function milkFlightOrigin(box,s,previous=[]){
 const change=s.history.at(-1)?.milkChange;if(!change)return null;
 const click=clickedMilkTarget;
 if(click&&click.id===s.id&&click.revision+1===s.revision&&click.cow===change.cow&&click.value===change.value){clickedMilkTarget=null;return click;}
 const current=new Set(milkTargetSnapshot(box).map(p=>p.cow+':'+p.slot));
 return (previous||[]).find(p=>p.cow===change.cow&&p.value===change.value&&!current.has(p.cow+':'+p.slot))||null;
}
function animateAdditionalGame(box,event,duration,milkOrigin){
 const pulse=(el,frames)=>{if(el?.animate&&duration>0)el.animate(frames,{duration,easing:'ease-out'});};
 if(event.plateChange){
  const {id,value,removed}=event.plateChange,disc=[...box.querySelectorAll('[data-plate]')].find(el=>el.dataset.plate===id);
  if(!disc)return;
  if(removed){
   const ghost=document.createElement('span');ghost.className='exp-motion-chip';ghost.textContent=value;disc.append(ghost);
   const animation=ghost.animate?.([{opacity:1,transform:'translateX(0)'},{opacity:0,transform:'translateX(60px) rotate(25deg)'}],{duration,easing:'ease-out'});
   if(animation&&duration>0)animation.onfinish=()=>ghost.remove();else ghost.remove();
  }else pulse([...disc.querySelectorAll('.exp-game-chip')].find(el=>Number(el.textContent)===value),[{opacity:0,transform:'scale(.55)'},{opacity:1,transform:'scale(1)'}]);
 }
 if(event.milkChange){
  const {team,cow,value,milked,bonus}=event.milkChange,origin=box.querySelector('[data-exp-cow="'+cow+'"]'),can=box.querySelector('[data-exp-milk="'+team+'"] .exp-milk-can');
  if(origin&&can){
   if(milkOrigin?.size&&duration>0){
    const badge=document.createElement('span'),b=can.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2;
    badge.className='exp-milk-flight';badge.textContent=value;badge.setAttribute('aria-hidden','true');
    Object.assign(badge.style,{left:milkOrigin.x+'px',top:milkOrigin.y+'px',width:milkOrigin.size+'px',height:milkOrigin.size+'px',fontSize:milkOrigin.font+'px'});
    (box.ownerDocument?.body||document.body).append(badge);
    const centered='translate(-50%,-50%)',arc=Math.min(100,Math.abs(x-milkOrigin.x)*.18+35);
    const animation=badge.animate?.([
     {left:milkOrigin.x+'px',top:milkOrigin.y+'px',transform:centered+' scale(1)',opacity:1},
     {left:(milkOrigin.x+(x-milkOrigin.x)*.55)+'px',top:(milkOrigin.y+(y-milkOrigin.y)*.55-arc)+'px',transform:centered+' scale(.8)',opacity:1,offset:.55},
     {left:x+'px',top:y+'px',transform:centered+' scale(.15)',opacity:0}
    ],{duration,easing:'cubic-bezier(.3,.1,.6,1)'});
    if(animation){animation.onfinish=animation.oncancel=()=>badge.remove();}else badge.remove();
   }
   if(milked)pulse(origin,[{backgroundColor:'#b9f4d0'},{backgroundColor:'#fff7ed'}]);
   pulse(can.querySelector('div'),[{transform:'scaleY(.75)'},{transform:'scaleY(1)'}]);
  }
 }
 if(event.forecastResult){
  const exact=event.forecastResult.difference===0;
  pulse(box.querySelector('.exp-forecast-hero'),[{backgroundColor:exact?'#9eeac0':'#ffddac'},{backgroundColor:'#edf6ff'}]);
  pulse([...box.querySelectorAll('[data-exp-impact]')].find(el=>el.dataset.expImpact===event.name),[{opacity:.4,transform:'scale(.8)'},{opacity:1,transform:'scale(1)'}]);
 }
}

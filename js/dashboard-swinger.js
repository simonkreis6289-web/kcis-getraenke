/* Play a single confirmed Swingerclub throw, preserving its progress across TV repaints. */
(() => {
 let scope='',shot='',length=0,started=0,kind='',playing=false;
 let current=null,overlay=null,timeout;
 function clear(){clearTimeout(timeout);overlay?.remove();overlay=null;}
 function show(teams,animate,waiting){
  clear();
  const {board,state:s,avatar}=current;
  const layer=document.createElement('section');
  layer.className='sw-draw stadium'+(animate&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?' mixing':'');
  layer.style.setProperty('--rows',Math.ceil(teams.length/2));
  const person=(n,i,j)=>'<div style="--dx:'+((i%2?-1:1)*(j?55:175))+'%;--dy:'+((i%3-1)*100+(j?80:-80))+'%">'+avatar(n)+'<span>'+clubGameEscape(n)+'</span></div>';
  layer.dataset.started=String(performance.now());
  layer.innerHTML='<div class="sw-title">Teamauslosung – Runde '+s.round+'</div><div class="sw-results">'+teams.map((team,i)=>
   '<article style="--delay:'+(i*.19)+'s"><b>Team '+(i+1)+(team.names.length===1?' · Einzelteam':'')+'</b><section>'+
   team.names.map((n,j)=>person(n,i,j)).join('')+'</section></article>').join('')+'</div><div class="sw-caption">'+
   (waiting?'Bestätigung am Tablet ausstehend':'Team 1 beginnt · '+clubGameEscape(teams[0].names[0]))+'</div>';
  board.append(layer);overlay=layer;
  if(!waiting)timeout=setTimeout(clear,4200);
 }
 function preview(data){
  if(!current||!data)return;
  const {state:s}=current;
  if(s.id!==data.id||s.revision!==data.revision||s.phase!=='pairs'||!current.board.isConnected)return;
  if(!data.teams||!data.drawn&&!data.animate){clear();current.preview=false;return;}
  let teams;
  try{teams=KCClubGames.pairs(s,data.teams.map(t=>({names:t.map(i=>Number.isInteger(i)?s.players[i]:null)})));}catch{return;}
  current.preview=true;show(teams,data.animate,true);
 }
 function drawUpdate(board,state,same,avatar){
  const prev=current;
  if(!same)clear();
  current={board,state,avatar,preview:same&&prev?.preview&&state.phase==='pairs'};
  if(!same)return;
  const draw=state.history.slice(length).findLast(e=>e.nextPairs||e.drawn);
  if(state.history.length<length||state.finished||state.round!==prev.state.round)clear();
  if(state.phase!=='pairs'&&prev.state.phase==='pairs')clear();
  if(overlay){
   const elapsed=performance.now()-Number(overlay.dataset.started);
   overlay.style.setProperty('--elapsed',elapsed+'ms');
   if(elapsed>2600)overlay.classList.remove('mixing');
   board.append(overlay);
  }
  if(draw&&(draw.nextPairs||!prev.preview)&&state.phase!=='pairs'&&!state.finished)
   show(state.pairs,true,false);
 }
 const duration=1050;
 function reset(){clear();current=null;scope='';shot='';length=0;started=0;kind='';playing=false;}
 function update(host,state,gameScope,detailsOpen=false,avatar=()=>''){
  const board=host?.querySelector('.swinger-tv-board');if(!board||!state){reset();return;}
  const id=board.dataset.shot||'',count=state.history?.length||0,now=performance.now(),same=scope===gameScope;
  drawUpdate(board,state,same,avatar);
  if(same){
   const details=board.querySelector('.swinger-tv-rounds');if(details)details.open=detailsOpen;
   if(id!==shot){playing=!!id&&count>length&&!document.hidden&&!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;started=now;kind=board.dataset.shotKind;}
  }else playing=false;
  scope=gameScope;shot=id;length=count;
  const lane=board.querySelector('.swinger-tv-lane'),ball=lane?.querySelector('.swinger-tv-ball');
  if(playing&&now-started<duration&&lane&&ball){
   ball.style.animationDelay='-'+Math.max(0,now-started)+'ms';
   lane.classList.add(kind==='gosse'?'shot-gutter':['miss','vorbei'].includes(kind)?'shot-miss':'shot');
  }else playing=false;
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)playing=false;});
 window.KCSwingerTV=Object.freeze({update,preview});
})();

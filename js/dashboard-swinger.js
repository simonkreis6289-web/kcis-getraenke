/* Play a single confirmed Swingerclub throw, preserving its progress across TV repaints. */
(() => {
 let scope='',shot='',length=0,started=0,kind='',playing=false;
 const duration=1050;
 function reset(){scope='';shot='';length=0;started=0;kind='';playing=false;}
 function update(host,state,gameScope,detailsOpen=false){
  const board=host?.querySelector('.swinger-tv-board');if(!board||!state){reset();return;}
  const id=board.dataset.shot||'',count=state.history?.length||0,now=performance.now(),same=scope===gameScope;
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
 window.KCSwingerTV=Object.freeze({update});
})();

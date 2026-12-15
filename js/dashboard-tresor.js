/* Read-only playback: no game commands, bookings or synchronization writes. */
(() => {
 const clone=value=>JSON.parse(JSON.stringify(value));
 function frames(before,after){
  const result=[];
  for(let i=before.history.length;i<after.history.length;i++){
   const shot=after.history[i];
   if(shot.action!=='throw'||!after.teams.some(team=>team.id===shot.team))continue;
   const view=clone(after);
   // Remove only later, already recorded visual effects. Never recalculate hits.
   for(const later of after.history.slice(i+1)){
    if(later.action!=='throw')continue;
    const team=view.teams.find(team=>team.id===later.team);
    if(team){team.throws--;team.turn--;if(later.hit)team.progress--;}
   }
   for(const team of view.teams){if(team.progress<team.code.length)team.place=0;view.scores[team.id]=team.progress;}
   view.history=view.history.slice(0,i+1);
   view.index=view.teams.findIndex(team=>team.id===shot.team);
   view.teams[view.index].turn=view.teams[view.index].players.indexOf(shot.name);
   view.active=true;view.finished=false;
   result.push({state:view,shot:clone(shot)});
  }
  return result;
 }
 function create({schedule=setTimeout,cancel=clearTimeout,now=()=>Date.now()}={}){
  let previous=null,scope='',frame=null,timer=null,queue=[],repaint=()=>{};
  const clear=()=>{if(timer!==null)cancel(timer);timer=null;frame=null;queue=[];};
  const next=()=>{
   const pending=queue.shift();
   if(!pending){frame=null;timer=null;return;}
   frame={...pending,startedAt:now()};
   timer=schedule(()=>{timer=null;next();repaint();},frame.animationMs+frame.pauseMs);
  };
  return function update(state,paint=()=>{},options={}){
   const old=previous,oldScope=scope;
   previous=state?clone(state):null;scope=options.scope||'';repaint=paint;
   if(!state?.id||!old?.id||!Array.isArray(state.history)||!Array.isArray(old.history)||state.id!==old.id||scope!==oldScope||state.revision<old.revision||options.hidden||
      state.history.length<old.history.length||old.history.some((event,i)=>event.id!==state.history[i]?.id)){
    clear();return null;
   }
   if(state.history.length>old.history.length){
    // Undo or control events replace the view immediately and cancel stale feedback.
    const added=state.history.slice(old.history.length);
    if(added.some(event=>event.action!=='throw')){clear();return null;}
    const {holdSeconds=1.5,moveSeconds=.8}=options.timings||{};
    const animationMs=options.reduced?0:Math.max(0,moveSeconds*1500);
    const pauseMs=Math.max(700,holdSeconds*1000);
    queue.push(...frames(old,state).map(effect=>({...effect,animationMs,pauseMs,reduced:!!options.reduced})));
    if(!frame)next();
   }
   if(frame&&options.reduced&&!frame.reduced){clear();return null;}
   return frame;
  };
 }
 window.KCTresorPlayback=Object.freeze({create,frames});
})();

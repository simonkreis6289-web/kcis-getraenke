/* Dashboard coverflow. Keep animation state independent of live game snapshots. */
(() => {
 const baseStep=8000,edge=2.5;
 let host=null,tracks=[],animations=[],frame=null,lastTime=null,milliseconds=baseStep;
 const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
 const mod=(value,length)=>(value%length+length)%length;

 function styleAt(distance){
  const depth=Math.abs(distance);
  return {
   transform:'translate3d('+distance*94+'%,0,0) scale('+(1-.16*depth)+')',
   opacity:depth>=edge?0:Math.min(1-.22*depth,(edge-depth)*2)
  };
 }

 function paint(track){
  const {cards,phase}=track,position=motion?.matches?Math.floor(phase):phase;
  cards.forEach((card,index)=>{
   const distance=mod(index-position+cards.length/2,cards.length)-cards.length/2;
   if(Math.abs(distance)>=edge){
    if(card.style.visibility==='visible')card.style.visibility='hidden';
    return;
   }
   card.style.visibility='visible';
   const style=styleAt(distance);
   card.style.transform=style.transform;
   card.style.opacity=String(style.opacity);
  });
 }

 function startNative(){
  const moving=tracks.filter(track=>track.cards.length>1);
  if(!moving.length||motion?.matches||moving.some(track=>typeof track.cards[0].animate!=='function'))return false;
  const fade=(edge*2-1)/(2-.22);
  for(const {cards,phase} of moving){
   const count=cards.length;
   const frames=[edge,fade,0,-fade,-edge].map(distance=>({
    ...styleAt(distance),offset:(edge-distance)/count
   }));
   // The card travels back to the entrance while fully transparent.
   if(count>edge*2)frames.push({...styleAt(edge),offset:1});
   cards.forEach((card,index)=>{
    card.style.visibility='visible';
    const animation=card.animate(frames,{duration:count*baseStep,iterations:Infinity,easing:'linear'});
    animation.currentTime=mod(edge+phase-index,count)*baseStep;
    animation.playbackRate=baseStep/milliseconds;
    animations.push(animation);
   });
  }
  return true;
 }

 function updateSpeed(){
  for(const animation of animations){
   const rate=baseStep/milliseconds;
   if(typeof animation.updatePlaybackRate==='function')animation.updatePlaybackRate(rate);
   else{
    const time=animation.currentTime;
    animation.playbackRate=rate;
    if(time!==null)animation.currentTime=time;
   }
  }
 }

 function animate(time){
  const elapsed=lastTime===null?0:Math.min(100,time-lastTime);
  lastTime=time;
  for(const track of tracks){
   if(track.cards.length<=1)continue;
   track.phase=mod(track.phase+elapsed/milliseconds,track.cards.length);
   if(motion?.matches&&track.shown===Math.floor(track.phase))continue;
   track.shown=Math.floor(track.phase);
   paint(track);
  }
  frame=window.requestAnimationFrame(animate);
 }

 function stop(){
  if(frame!==null)window.cancelAnimationFrame(frame);
  for(const animation of animations)animation.cancel();
  host=null;tracks=[];animations=[];frame=null;lastTime=null;
 }

 function show(body,speed){
  const next=(window.KCDashboardLayout?.carouselSeconds(speed)||8)*1000;
  const changed=next!==milliseconds;
  milliseconds=next;
  const overview=body.querySelector('.tv-game-overview');
  if(host===overview){
   if(changed)updateSpeed();
   return;
  }
  stop();
  if(!overview)return;
  host=overview;
  tracks=Array.from(overview.querySelectorAll('.tv-game-carousel'),(rail,index)=>{
   const cards=Array.from(rail.children),size=cards.length;
   // Short lists need extra copies so both ends can leave the viewport together.
   if(size>1&&size<5){
    for(let i=size;i<Math.ceil(5/size)*size;i++){
     const copy=cards[i%size].cloneNode(true);
     copy.removeAttribute('data-overview-game');
     copy.setAttribute('aria-hidden','true');
     rail.append(copy);cards.push(copy);
    }
   }
   const track={cards,phase:size>1?index*.27:0};
   paint(track);
   return track;
  });
  if(!startNative()&&tracks.some(track=>track.cards.length>1))frame=window.requestAnimationFrame(animate);
 }

 window.KCDashboardCarousel=Object.freeze({show,stop});
})();

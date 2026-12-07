/* Dashboard coverflow. Keep animation state independent of live game snapshots. */
(() => {
 let host=null,tracks=[],frame=null,lastTime=null,milliseconds=8000;
 const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
 const mod=(value,length)=>(value%length+length)%length;

 function paint(track){
  const {cards,phase}=track,position=motion?.matches?Math.floor(phase):phase;
  cards.forEach((card,index)=>{
   const distance=mod(index-position+cards.length/2,cards.length)-cards.length/2;
   const depth=Math.abs(distance);
   const visible=depth<2.5;
   if(!visible){
    if(card.style.visibility==='visible')card.style.visibility='hidden';
    return;
   }
   card.style.visibility='visible';
   card.style.transform='translate3d('+distance*88+'%,0,0) scale('+(1-.16*depth)+')';
   card.style.opacity=String(Math.min(1-.22*depth,(2.5-depth)*2));
   card.style.zIndex=String(100-Math.round(depth*30));
  });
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
  host=null;tracks=[];frame=null;lastTime=null;
 }

 function show(body,speed){
  milliseconds=(window.KCDashboardLayout?.carouselSeconds(speed)||8)*1000;
  const overview=body.querySelector('.tv-game-overview');
  if(host===overview)return;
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
  if(tracks.some(track=>track.cards.length>1))frame=window.requestAnimationFrame(animate);
 }

 window.KCDashboardCarousel=Object.freeze({show,stop});
})();

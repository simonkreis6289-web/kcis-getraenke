/* Local playback only. Draws are taken verbatim from the tablet's throw log. */
(()=>{
 let previous=null,queue=[],active=null,timer=null;
 function stop(){
  clearTimeout(timer);clearTimeout(active?.swap);
  active?.board.remove();
  active=null;
  queue=[];
 }
 function reset(){stop();previous=null;}

 // A sync frame can contain more than one throw. Keep only the snapshots
 // needed for draws. Later throws appear with their actual values on repaint.
 function collect(before,s){
  const scores={...before.scores};
  let players=before.players.slice(),round=before.round,index=before.index;
  for(const e of s.history.slice(before.history.length)){
   if(e.action==='next'){
    [players[index],players[index+1]]=[players[index+1],players[index]];
    continue;
   }
   if(e.slatPerson)scores[e.slatPerson]+=e.slatDelta;
   index++;
   if(!e.nextOrder)continue;
   queue.push({shot:e,old:players,round:++round,scores:{...scores}});
   players=e.nextOrder.slice();index=0;
  }
 }

 function update(body,s,people,avatar,slatColor,fit,repaint){
  const before=previous;
  if(before?.id===s.id&&s.revision<before.revision)return !!active;
  previous=s;
  if(!before||before.id!==s.id||document.hidden||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches||
     !body.animate||!body.clientHeight){
   stop();return false;
  }
  if(s.revision!==before.revision){
   const count=before.history.length;
   if(s.history.length<=count||(count&&s.history[count-1]?.id!==before.history[count-1].id)){
    stop();return false;
   }
   collect(before,s);
  }
  if(active)return true;
  if(!queue.length)return false;
  const frame=queue.shift(),e=frame.shot;
  const display={...s,players:e.nextOrder,index:0,round:frame.round,scores:frame.scores,
   previous:{name:e.name,pins:e.pins},active:true,finished:false,readyToFinish:false,fenceLoser:null,winners:[]};
  const playerColor=name=>KCPlayerColors.forPerson(people.find(p=>p.name===name)||{name});
  body.innerHTML='<div class="tv-board">'+renderExtraGameBoard(display,{dashboard:true,playerColor,slatColor})+'</div>';
  KCPlayerRows.styleSoloRows(body,people,avatar);
  window.KCPlayerNames?.apply(body,people);
  fit();
  const board=body.querySelector('.extra-board');
  active={board};
  const done=()=>{clearTimeout(active?.swap);active=null;repaint();};
  try{
   animate(board,frame);
   timer=setTimeout(done,4850);
   return true;
  }catch(error){
   // Older engines with partial Web Animations support still show the draw.
   console.warn('Lattenzaun',error);stop();return false;
  }
 }

 function animate(board,{old,round,shot,scores}){
  const table=board.querySelector('.extra-fences'),rows=Array.from(table.children);
  const title=board.querySelector('.fence-round'),next=board.querySelector('.extra-fence-next');
  const end=document.createElement('span');
  end.className='fence-round';end.textContent='Durchgang '+(round-1)+' beendet';
  title.parentNode.append(end);
  title.textContent+=' beginnt';
  const lite=!!document.querySelector('script[src*="tv-compat/"]')||navigator.hardwareConcurrency<=2;
  const fade=(el,frames)=>el.animate(frames,{duration:4850,fill:'both'});
  end.style.position='absolute';
  fade(end,[{opacity:1,offset:0},{opacity:1,offset:.62},{opacity:0,offset:.66},{opacity:0}]);
  for(const part of [title,next])fade(part,[{opacity:0},{opacity:0,offset:.65},{opacity:1,offset:.78},{opacity:1}]);
  const sky=document.createElement('div');
  sky.className='fence-sky';
  sky.innerHTML='<div class="fence-draw-title">NEUE WURFREIHENFOLGE<span>DURCHGANG '+round+'</span></div>';
  board.classList.add('fence-drawing');
  // One layout read phase, then only compositor transforms and opacity.
  const w=table.clientWidth,h=table.clientHeight,top=table.offsetTop,left=table.offsetLeft;
  const n=rows.length,columns=n<4?n:n<=9?3:4,lines=Math.ceil(n/columns);
  const font=Math.min(w/40,h/22),width=Math.min(w/columns*.88,font*10),height=font*2.35;
  const boxes=rows.map(row=>({top:row.offsetTop-top,h:row.offsetHeight,w:row.firstElementChild.offsetWidth}));
  Object.assign(sky.style,{top:top+'px',left:left+'px',height:h+'px',width:w+'px',fontSize:font+'px'});
  board.append(sky);
  const first=rows[0],last=rows.find(row=>row.dataset.playerRow===shot.name);
  // Keep the old turn and flag until the rows dissolve.
  const flag=first.querySelector('.player-start-marker');
  const starter=rows.find(row=>row.dataset.playerRow===old[0]);
  first.classList.remove('extra-fence-next-thrower');
  last.classList.add('extra-fence-next-thrower');
  if(flag)starter.firstElementChild.prepend(flag);
  const lift=Math.max(700,Math.min(1300,(shot.slatDelta||0)*105+180));
  const disappear=lift/4850;
  active.swap=setTimeout(()=>{
   last.classList.remove('extra-fence-next-thrower');
   first.classList.add('extra-fence-next-thrower');
   if(flag)first.firstElementChild.prepend(flag);
  },lift+330);
  fade(sky,[{opacity:0},{opacity:0,offset:disappear},{opacity:1,offset:disappear+.06},{opacity:1,offset:.59},{opacity:0,offset:.72},{opacity:0}]);
  const orbit=(slot,phase)=>{
   const line=Math.floor(slot/columns),size=Math.min(columns,n-line*columns);
   const cx=((slot%columns)+.5+(columns-size)/2)/columns;
   return [cx*w,h*(.21+.75*(line+.5)/lines)+Math.sin(phase+slot*3)*h*.021];
  };
  rows.forEach((row,i)=>{
   const name=row.dataset.playerRow,start=old.indexOf(name);
   const box=boxes[i],source=boxes[start],land=3290+i/(n-1)*800;
   const tile=row.firstElementChild.cloneNode(true);
   tile.querySelector('.player-start-marker')?.remove();
   tile.className='fence-tile solo-player-label';
   Object.assign(tile.style,{width:width+'px',height:height+'px',fontSize:font+'px'});
   // The sky fades away before the players dock, so fly on a separate layer.
   board.append(tile);
   tile.style.left=left+'px';tile.style.top=top+'px';
   if(name===shot.slatPerson&&shot.slatDelta){
    const from=scores[name]-shot.slatDelta;
    Array.from(row.querySelectorAll('i.filled')).slice(from).forEach((el,k)=>{
     el.classList.add('fence-slat-enter');el.style.setProperty('--fence-slat-delay',k*90+'ms');
    });
   }
   // The tile replaces the name, so it never appears twice on landing.
   fade(row.firstElementChild,[{opacity:1},{opacity:1,offset:disappear},{opacity:0,offset:disappear+.02},
    {opacity:0,offset:land/4850},{opacity:1,offset:(land+85)/4850},{opacity:1}]);
   const y=source.top-box.top;
   fade(row,[
    {transform:'translateY('+y+'px)',opacity:1,offset:0},
    {transform:'translateY('+y+'px)',opacity:1,offset:disappear},
    {transform:'translateY('+y+'px)',opacity:.08,offset:disappear+.05},
    {transform:'translateY(0)',opacity:.08,offset:(land-120)/4850},
    {transform:'translateY(0)',opacity:1,offset:land/4850},{opacity:1}
   ]);
   const point=(ms,[x,y],angle,scale,opacity=1)=>({
    offset:ms/4850,opacity,easing:'ease-in-out',
    transform:'translate3d('+(x-width/2)+'px,'+(y-height/2)+'px,0) rotate('+angle+'deg) scale('+scale+')'
   });
   const from=[source.w/2,source.top+source.h/2],to=[box.w/2,box.top+box.h/2];
   const sign=i%2?1:-1,scale=Math.min(.94,box.h/height,box.w/width);
   const path=[point(lift-15,from,0,scale,0),point(lift+75,from,0,scale)];
   if(!lite)path.push(point(1680+(i%4)*55,orbit((start+Math.ceil(n/2))%n,round),sign*10,.79+.09*(i%4)));
   const slot=(i+round)%n;
   path.push(point(2230,orbit(slot,round+1),sign*(3+i%3),1),
    point(2480,orbit(slot,round+2),sign*2,1));
   if(!lite)path.push(point(2760+i*19,orbit(n-1-slot,round+3),-sign*7,.86+.08*(i%3)));
   path.push(point(land-55,[to[0]+5,to[1]],0,scale*1.04),point(land+80,to,0,scale,0));
   fade(tile,path);
  });
 }
 window.KCFenceTV={update,reset};
})();

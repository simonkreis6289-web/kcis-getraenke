/* A read-only, event-driven TV stage for Glücksspirale. Scores always come from the game state. */
(() => {
 const colors=['#1976b8','#cc3b3b','#25834c','#9058bd','#a66b10','#168b93','#c04380','#526675'];
 const tau=Math.PI*2,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 let stage=null;
 function point(value,target,cx,cy,d){
  const t=clamp(value/Math.max(1,target),0,1),a=Math.PI*.76+t*tau*2.35,r=d*(.405-.272*t);
  return {x:cx+Math.cos(a)*r,y:cy+Math.sin(a)*r,a,r};
 }
 function makeStage(){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext?.('2d');if(!ctx)return null;
  canvas.className='spiral-tv-canvas';canvas.setAttribute('aria-hidden','true');
  let board=null,state=null,scope='',from={},to={},positions={},start=0,frame=null,observer=null,animation=false,lastThrow='',pulseTeam='',duration=1150;
  const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  function stop(){if(frame!==null)cancelAnimationFrame(frame);frame=null;}
  function request(){if(frame===null&&!document.hidden&&board?.isConnected)frame=requestAnimationFrame(paint);}
  function label(text,x,y,size,color,weight='700'){
   ctx.font=weight+' '+size+'px Arial, sans-serif';ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,x,y);
  }
  function circle(x,y,r,fill,stroke,width=1){ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}}
  function path(target,cx,cy,d){ctx.beginPath();for(let i=0;i<=220;i++){const p=point(target*i/220,target,cx,cy,d);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);}}
  function paint(now){
   frame=null;if(document.hidden||!state||!board?.isConnected)return;
   const w=board.clientWidth,h=board.clientHeight;if(!w||!h)return;
   const ratio=Math.min(1.5,window.devicePixelRatio||1),cw=Math.round(w*ratio),ch=Math.round(h*ratio);
   if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
   ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
   const d=Math.min(w,h),cx=w*.5,cy=h*.5,target=Number(state.target)||50,marker=Math.max(9,Math.min(22,d*.038));
   const t=animation?clamp((now-start)/duration,0,1):1,ease=1-Math.pow(1-t,3);
   positions=Object.fromEntries(state.teams.map(team=>[team.id,(from[team.id]??to[team.id])+(to[team.id]-(from[team.id]??to[team.id]))*ease]));
   // The lit brass spiral is a continuous path from zero to the target, with four distance marks.
   ctx.lineJoin='round';ctx.lineCap='round';path(target,cx,cy,d);ctx.strokeStyle='#0a1221';ctx.lineWidth=d*.043;ctx.stroke();
   path(target,cx,cy,d);ctx.strokeStyle='#6b542d';ctx.lineWidth=d*.035;ctx.stroke();
   path(target,cx,cy,d);const gold=ctx.createLinearGradient(0,0,w,h);gold.addColorStop(0,'#ffe9b0');gold.addColorStop(.55,'#c99848');gold.addColorStop(1,'#ffdea0');ctx.strokeStyle=gold;ctx.lineWidth=d*.014;ctx.stroke();
   for(const fraction of [0,.25,.5,.75,1]){
    const p=point(target*fraction,target,cx,cy,d);circle(p.x,p.y,Math.max(3,d*.009),'#fff2c8','#72532b',1.5);
    if(fraction===0){label('START',p.x+Math.cos(p.a)*d*.055,p.y+Math.sin(p.a)*d*.055,Math.max(10,d*.025),'#fff2c8');}
    else if(fraction<1){const size=Math.max(9,d*.018);label(String(Math.round(target*fraction)),p.x+Math.cos(p.a)*d*.032,p.y+Math.sin(p.a)*d*.032,size,'#ffe4a3');}
   }
   circle(cx,cy,d*.094,'#142d42','#d8b15c',Math.max(1,d*.004));
   label('ZIEL',cx,cy-d*.027,Math.max(10,d*.026),'#e6c980');label(String(target),cx,cy+d*.019,Math.max(17,d*.065),'#fff3c5','900');
   const active=state.active&&!state.readyToFinish?state.teams[state.currentIndex]?.id:'';
   const placed=[];
   // Place overlapping tokens near their exact position, with a small connector back to the track.
   const teams=state.teams.map((team,i)=>({team,i,p:point(positions[team.id],target,cx,cy,d)}));
   for(const {team,i,p} of teams){
    let x=p.x,y=p.y;const offsets=[[0,0]];
    for(let ring=1;ring<=3;ring++)for(let j=0;j<12;j++){const a=p.a+tau*j/12;offsets.push([Math.cos(a)*marker*2.25*ring,Math.sin(a)*marker*2.25*ring]);}
    for(const [dx,dy] of offsets){const nx=clamp(p.x+dx,marker+3,w-marker-3),ny=clamp(p.y+dy,marker+3,h-marker-3);if(Math.hypot(nx-cx,ny-cy)<d*.094+marker&&i>0)continue;if(placed.every(q=>Math.hypot(nx-q.x,ny-q.y)>marker*2.12)){x=nx;y=ny;break;}}
    placed.push({x,y});if(Math.hypot(x-p.x,y-p.y)>2){ctx.strokeStyle='#d5e0dc';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(x,y);ctx.stroke();}
    const won=state.finished&&state.winners?.includes(team.id),hot=team.id===active,flash=team.id===pulseTeam&&t<1;
    if(hot||won||flash){const grow=flash?1.2+Math.sin(t*Math.PI)*.65:1.28;ctx.globalAlpha=flash?.8*(1-t)+.3:.85;circle(x,y,marker*grow,'#fbdc8566','#ffe8a0',2);ctx.globalAlpha=1;}
    circle(x,y,marker,colors[i%colors.length],won||hot?'#ffe9ac':'#f6fbff',hot||won?3:2);
    label(String(i+1),x,y,Math.max(10,marker*1.03),'#ffffff','900');
   }
   if(animation&&t<1)request();else{animation=false;from={...to};positions={...to};pulseTeam='';}
  }
  function update(host,next,nextScope){
   const mount=host.querySelector('.spiral-tv-track');if(!mount){reset();return;}
   const changedScope=scope!==nextScope,score=Object.fromEntries(next.teams.map(t=>[t.id,Number(next.scores?.[t.id])||0]));
   const throwEntry=(next.history||[]).filter(e=>e.action==='throw').slice(-1)[0],throwId=throwEntry?.id||'';
   if(changedScope){stop();scope=nextScope;from={...score};to={...score};positions={...score};animation=false;pulseTeam='';}
   else if(next.teams.some(team=>score[team.id]!==to[team.id])||throwId!==lastThrow){
    from={...positions};to=score;start=performance.now();animation=!motion?.matches&&!document.hidden;
    pulseTeam=throwId!==lastThrow&&throwEntry?.teamId||'';
   }
   lastThrow=throwId;state=next;
   if(board!==mount){observer?.disconnect();board=mount;mount.appendChild(canvas);if(typeof ResizeObserver!=='undefined'){observer=new ResizeObserver(request);observer.observe(mount);}}
   request();
  }
  function reset(){stop();observer?.disconnect();observer=null;canvas.remove();board=null;state=null;scope='';from={};to={};positions={};animation=false;pulseTeam='';lastThrow='';}
  function resume(){if(document.hidden){stop();animation=false;positions={...to};from={...to};}else request();}
  return {update,reset,resume,request,inspect:()=>({scope,positions:{...positions},animation,frame:frame!==null})};
 }
 function update(host,state,scope){if(!host||!state?.teams?.length){stage?.reset();stage=null;return;}stage||=makeStage();stage?.update(host,state,scope);}
 document.addEventListener('visibilitychange',()=>stage?.resume());
 window.KCSpiralTV=Object.freeze({update,resize:()=>stage?.request(),inspect:()=>stage?.inspect()||null,point});
})();

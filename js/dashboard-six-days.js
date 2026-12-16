/* The velodrome is a view of team scores. It never advances the game. */
(() => {
 const pointsPerLap=48,lapAngle=Math.PI*2;
 let track=null;
 const teamPoints=(state,id)=>Number(state.scores?.[id])||0;
 const completedLaps=points=>Math.floor(points/pointsPerLap);
 const order=state=>state.teams.slice().sort((a,b)=>teamPoints(state,b.id)-teamPoints(state,a.id));
 const teamColor=(team,state,resolve)=>resolve?.(team.players[0])||SIX_COLORS[state.teams.indexOf(team)%SIX_COLORS.length];
 function markup(state){
  const ranked=order(state),current=state.active&&!state.readyToFinish?KCSixDays.team(state):null;
  const winners=ranked.filter(team=>state.winners?.includes(team.id));
  const day=state.roundIndex+1;
  const status=state.finished?'Sieg · '+winners.map(team=>team.name).join(' / '):'Zieleinlauf · alle sechs Tage gespielt';
  const dayCard=state.finished||state.readyToFinish?'<strong>'+sixEscape(status)+'</strong>':
   '<strong>Tag <span>'+day+' / 6</span></strong><small>Multiplikator ×'+day+'</small>';
  const last=state.history?.at(-1);
  return '<section class="six-velodrome"><header class="six-race-top"><div class="six-race-day">'+dayCard+'</div>'+
   (last?'<div class="six-race-last"><small>Letzter Wurf</small><span>'+sixEscape(last.name+' · '+sixThrowLabel(last))+'</span></div>':'')+
   (current?'<div class="six-race-turn" style="--six-color:'+teamColor(current,state)+'"><small>Am Wurf</small><strong data-dashboard-player="'+
    sixEscape(KCSixDays.thrower(state))+'">'+sixEscape(KCSixDays.thrower(state))+'</strong><span>'+sixEscape(current.name)+'</span></div>':'')+
   '</header><figure class="six-track-picture" aria-label="Radrennbahn · eine Runde je '+pointsPerLap+' Punkte"></figure>'+
   '<ol class="six-race-ranking" style="--six-cols:'+Math.min(4,Math.max(2,Math.ceil(ranked.length/2)))+'">'+ranked.map(team=>{
    const points=teamPoints(state,team.id),rank=ranked.findIndex(other=>teamPoints(state,other.id)===points)+1;
    const laps=completedLaps(points);
    return '<li style="--six-color:'+teamColor(team,state)+'"'+(team.id===current?.id?' aria-current="true"':'')+
     (state.winners?.includes(team.id)?' class="six-winner"':'')+'><div class="six-team-score"><span class="six-team-rank">'+rank+'.</span><strong>'+
     sixEscape(team.name)+'</strong><b>'+points+' P.</b></div><div class="six-team-details"><p title="'+sixEscape(team.players.join(' · '))+'">'+
     team.players.map(name=>'<span data-dashboard-player="'+sixEscape(name)+'">'+sixEscape(name)+'</span>').join(' · ')+'</p><span>'+
     laps+(laps===1?' Runde':' Runden')+'</span></div>';
   }).join('')+'</ol></section>';
 }
 function line(ctx,points,color,width){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
  points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();
 }
 function ellipse(ctx,x,y,rx,ry,fill){
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,lapAngle);ctx.fillStyle=fill;ctx.fill();
 }
 function rider(ctx,x,y,angle,scale,color,phase,active){
  ctx.save();ctx.translate(x,y);
  const backwards=Math.cos(angle)<0;ctx.scale(backwards?-scale:scale,scale);
  if(active)ellipse(ctx,0,-13,36,26,'#ffe7a859');
  ellipse(ctx,0,5,28,5,'#13222c77');
  for(const wheel of [-17,17]){
   ellipse(ctx,wheel,-4,10,10,'#11212b');ellipse(ctx,wheel,-4,7,7,'#c7dee5');
   for(let i=0;i<3;i++){const a=phase+i*Math.PI/3,dx=6*Math.cos(a),dy=6*Math.sin(a);line(ctx,[[wheel-dx,-4-dy],[wheel+dx,-4+dy]],'#607885',1);}
  }
  ctx.lineCap='round';ctx.lineJoin='round';
  line(ctx,[[-17,-4],[-9,-18],[-2,-4],[-17,-4]],color,2.7);
  line(ctx,[[-9,-18],[11,-17],[-2,-4],[17,-4],[11,-17],[13,-22],[18,-22]],color,2.7);
  const pedal=[-2+4*Math.cos(phase),-4+4*Math.sin(phase)];
  line(ctx,[[-9,-20],[0,-15+4*Math.sin(phase)],pedal],'#243849',4);
  line(ctx,[[-9,-20],[4,-29]],color,8);
  line(ctx,[[4,-27],[8,-20],[14,-22]],'#f1b58b',3);
  ellipse(ctx,8,-33,6,6,'#f1b58b');ellipse(ctx,7,-36,7,4,color);
  ctx.restore();
 }
 function riderLabels(ctx,riders,state,scale,width,height,resolve){
  const occupied=[];
  const font=Math.max(11,Math.floor(13*scale)),badgeHeight=font+8;
  ctx.font='bold '+font+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  for(const {team,index,x,y} of riders){
   const points=teamPoints(state,team.id);
   const label='T'+(index+1)+' · '+completedLaps(points)+' Rd. · '+points+' P.';
   const badgeWidth=ctx.measureText(label).width+14;
   const clampX=left=>Math.max(2,Math.min(width-badgeWidth-2,left));
   const clampY=top=>Math.max(2,Math.min(height-badgeHeight-2,top));
   const preferred=clampX(x-badgeWidth/2),top=clampY(y-54*scale-badgeHeight);
   let badge=null;
   for(const dy of [0,1,-1,2,-2,3]){
    for(const dx of [0,-1,1,-2,2]){
     const left=clampX(preferred+dx*(badgeWidth+5)),upper=clampY(top+dy*(badgeHeight+5));
     if(occupied.some(b=>left<b.right+4&&left+badgeWidth>b.left-4&&upper<b.bottom+4&&upper+badgeHeight>b.top-4))continue;
     badge={left,top:upper,right:left+badgeWidth,bottom:upper+badgeHeight};
     break;
    }
    if(badge)break;
   }
   if(!badge)continue;
   occupied.push(badge);
   const center=badge.left+badgeWidth/2;
   line(ctx,[[x,y-33*scale],[center,badge.bottom]],'#b1d1d6',1);
   ctx.fillStyle='#192e40';ctx.fillRect(badge.left,badge.top,badgeWidth,badgeHeight);
   ctx.fillStyle=teamColor(team,state,resolve);ctx.fillRect(badge.left,badge.top,4,badgeHeight);
   ctx.fillStyle='#fff';ctx.fillText(label,center+2,badge.top+badgeHeight/2);
  }
 }
 function makeTrack(){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)return null;
  let board=null,state=null,resolve,positions={},origins={},target={},started=0,frame=null,finishAt=0,scope='',observer=null;
  const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  function stop(){if(frame!==null)cancelAnimationFrame(frame);frame=null;}
  function paint(now){
   frame=null;if(document.hidden||!board?.isConnected||!state)return;
   const width=board.clientWidth,height=board.clientHeight;
   if(!width||!height)return;
   const ratio=Math.min(1.5,window.devicePixelRatio||1);
   if(canvas.width!==Math.round(width*ratio)||canvas.height!==Math.round(height*ratio)){
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
   }
   ctx.setTransform(ratio,0,0,ratio,0,0);
   const cx=width/2,cy=height*.55,rx=width*.43,ry=height*.32;
   const blend=Math.min(1,(now-started)/1000),ease=1-Math.pow(1-Math.max(0,blend),3);
   const sky=ctx.createLinearGradient(0,0,0,height);sky.addColorStop(0,'#1c344b');sky.addColorStop(.55,'#325a6a');sky.addColorStop(1,'#142933');
   ctx.fillStyle=sky;ctx.fillRect(0,0,width,height);
   for(let y=9;y<height*.22;y+=8)for(let x=9;x<width;x+=9){
    ctx.fillStyle=['#7b9bad','#3e6378','#abbbc2','#243f52'][(Math.floor(x/9)+Math.floor(y/8)*3+(x%5))%4];
    ctx.fillRect(x,y,4,3);
   }
   ellipse(ctx,cx,cy,rx,ry,'#583b33');
   for(let i=1;i<=5;i++)ellipse(ctx,cx,cy,rx*(1-i*.047),ry*(1-i*.091),i%2?'#b47754':'#ba815e');
   ellipse(ctx,cx,cy,rx*.74,ry*.51,'#346754');
   for(let i=0;i<6;i++)line(ctx,[[cx-rx*.57,cy+(i-3)*ry*.11],[cx+rx*.57,cy+(i-3)*ry*.11]],'#51917a',1);
   const finish=state.readyToFinish||state.finished;
   const leader=order(state)[0],finishAngle=(finish?target[leader.id]/pointsPerLap:0)*lapAngle-Math.PI/2;
   for(let row=0;row<4;row++)for(let col=0;col<2;col++){
    const radial=.765+row*.055,angle=finishAngle+(col-.5)*.043;
    ctx.fillStyle=(row+col)%2?'#15222d':'#fff4e8';
    ctx.fillRect(cx+rx*radial*Math.cos(angle)-3,cy+ry*radial*Math.sin(angle)-3,6,6);
   }
   const current=state.active&&!state.readyToFinish?KCSixDays.team(state)?.id:null;
   const riders=state.teams.map((team,index)=>{
    const from=origins[team.id]??target[team.id],to=target[team.id];
    positions[team.id]=motion?.matches?to:from+(to-from)*ease;
    const angle=positions[team.id]/pointsPerLap*lapAngle-Math.PI/2;
    const lane=.80+index*.024;
    return {team,index,angle,moving:blend<1&&from!==to,x:cx+rx*lane*Math.cos(angle),y:cy+ry*lane*Math.sin(angle)};
   }).sort((a,b)=>a.y-b.y);
   const scale=Math.max(.5,Math.min(1.75,width/560,height/175,5/state.teams.length+.3));
   for(const {team,angle,moving,x,y} of riders){
    const color=teamColor(team,state,resolve);
    rider(ctx,x,y,-angle-Math.PI/2,scale,color,moving?now*.035:positions[team.id],team.id===current);
   }
   riderLabels(ctx,riders,state,scale,width,height,resolve);
   if(state.finished){
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+Math.min(42,width/14,height/5)+'px sans-serif';ctx.fillStyle='#ffe199';
    ctx.fillText('ZIEL',cx,cy);
    const age=(now-finishAt)/2200;
    if(!motion?.matches&&age>=0&&age<1)for(let i=0;i<38;i++){
     const x=cx+Math.cos(i*2.4)*width*.46*age,y=cy+Math.sin(i*2.4)*height*.52*age+height*.18*age*age;
     ctx.fillStyle=['#f8cb59','#eff6fa','#69daaa'][i%3];ctx.fillRect(x,y,4,5);
    }
   }
   if(!motion?.matches&&(blend<1&&riders.some(r=>r.moving)||state.finished&&now-finishAt<2200))frame=requestAnimationFrame(paint);
  }
  function update(container,next,nextScope,color){
   const now=performance.now(),same=scope===nextScope&&!!state;
   if(!same){positions={};origins={};target={};finishAt=0;}
   const points=Object.fromEntries(next.teams.map(team=>[team.id,teamPoints(next,team.id)]));
   if(!same||next.teams.some(team=>points[team.id]!==target[team.id])){
    origins={...positions};target=points;started=now;
   }
   if(next.finished&&same&&!state.finished)finishAt=now;
   scope=nextScope;state=next;resolve=color;
   if(container!==board){
    observer?.disconnect();board=container;board.appendChild(canvas);
    if(window.ResizeObserver){observer=new ResizeObserver(redraw);observer.observe(board);}
   }
   redraw();
  }
  function redraw(){stop();if(!document.hidden)frame=requestAnimationFrame(paint);}
  const onResize=()=>redraw();
  window.addEventListener('resize',onResize);document.addEventListener('visibilitychange',onResize);
  return {update,close(){stop();observer?.disconnect();window.removeEventListener('resize',onResize);document.removeEventListener('visibilitychange',onResize);}};
 }
 function update(body,state,scope,color){
  const picture=body?.querySelector('.six-track-picture');
  if(!picture||!state){track?.close();track=null;return;}
  if(!track)track=makeTrack();
  for(const row of body.querySelectorAll('.six-race-ranking li')){
   const name=row.querySelector('[data-dashboard-player]')?.dataset.dashboardPlayer;
   const resolved=name&&color?.(name);
   if(resolved)row.style.setProperty('--six-color',resolved);
  }
  const turn=body.querySelector('.six-race-turn');
  if(turn)turn.style.setProperty('--six-color',teamColor(KCSixDays.team(state),state,color));
  track?.update(picture,state,scope,color);
 }
 window.KCSixDaysTV=Object.freeze({markup,update});
})();

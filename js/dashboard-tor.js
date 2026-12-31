/* Playback is local to the game panel. The ledger, including a coalesced
   sequence of throws, is the only clock shared with the tablet. */
(()=>{
 const sides=['T2','T1'],esc=value=>clubGameEscape(value);
 const result=e=>({gosse:'Gosse',miss:'Vorbeigeworfen',kranz:'Kranz'}[e.kind]||e.pins+' Holz');
 const motion=()=>!document.hidden&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 function board(s,{label,color,avatar},shot){
  const last=shot||s.history?.at(-1),up=s.standing||[],totals=s.scores;
  const person=name=>'<span class="goal-player">'+avatar(name)+'<span data-dashboard-player="'+esc(name)+'">'+esc(name)+'</span></span>';
  const team=(k,i)=>{
   const match=!s.finished&&totals[k]>=4&&totals[k]>totals[sides[1-i]];
   const active=s.active&&!s.coinPending&&s.current===k;
   return `<section class="tor-tv-team ${active?'tor-tv-active':''}" style="--side:${color(k)}">
    <span>${label(k)}</span><strong>${Number(totals[k])||0}</strong>
    <div class="goal-status">${s.winner===k?'★ SIEGER':match?'MATCHBALL':active?'AM WURF':''}</div>
    <div class="goal-roster">${(s.teams?.[k]||[]).map(person).join('')}</div></section>`;
  };
  return `<div class="tv-board tor-tv goal-board"><div class="swinger-tv-lane">
    ${clubTvRack(up)}<span class="swinger-tv-ball"></span><span class="swinger-tv-standing">${up.length} / 9 stehen noch</span></div>
    <div class="goal-panel stadium"><div class="goal-teams">${sides.map(team).join('')}</div>
    <div class="goal-last">${last?'<small>Letzter Wurf</small>'+person(last.thrower||label(last.team))+'<b>'+esc(result(last))+'</b>':s.coinPending?'Münzwurf läuft':'5 Tore · 2 Tore Vorsprung'}</div></div></div>`;
 }
 let scope='',seen=[],pending=[],timer,raf,active=false;
 function reset(){
  clearTimeout(timer);cancelAnimationFrame(raf);scope='';seen=[];pending=[];active=false;
 }
 function update(host,s,key,view,finish){
  if(!s||!key){if(scope)reset();return false;}
  const rows=s.history||[],ids=rows.map(e=>[e.at,e.team,e.kind,e.thrower,e.hit].join('|'));
  if(scope!==key||!motion()||seen.some((id,i)=>ids[i]!==id)){
   reset();scope=key;seen=ids;return false;
  }
  pending.push(...rows.slice(seen.length).filter(e=>e.before&&Array.isArray(e.hit)));
  seen=ids;
  if(active||!pending.length)return active;
  const e=pending.shift(),before=e.before,team=e.team,other=team==='T1'?'T2':'T1';
  const up=before.standing.filter(n=>!e.hit.includes(n)),goal=!up.length||e.kind==='kranz';
  const scores={...before.scores};if(goal)scores[team]++;
  const win=goal&&scores[team]>=5&&scores[team]-scores[other]>=2;
  active=true;
  host.innerHTML=board({...s,...before,active:true,finished:false,winner:'',current:team},view,e);
  const el=host.firstElementChild,lane=el.querySelector('.swinger-tv-lane');
  lane.classList.add(e.kind==='gosse'?'shot-gutter':e.kind==='miss'?'shot-miss':'shot');
  if(e.hit.length){
   // Lead the ball to the frontmost struck pin, retaining the actual rack.
   const order=[1,2,3,4,5,6,7,8,9],lead=order.find(n=>e.hit.includes(n));
   lane.style.setProperty('--aim',([50,50,32,68,14,50,86,68,32,50][lead])+'%');
  }
  timer=setTimeout(()=>{
   for(const n of e.hit){
    const pin=lane.querySelector('[data-pin="'+n+'"]');
    if(pin){pin.classList.add('is-down');pin.setAttribute('aria-label','Kegel '+n+' gefallen');}
   }
   lane.querySelector('.swinger-tv-standing').textContent=up.length+' / 9 stehen noch';
   timer=setTimeout(()=>{
    const next=()=>{active=false;cancelAnimationFrame(raf);finish();};
    if(!goal){next();return;}
    timer=setTimeout(next,win?5800:5000);
    celebrate(el,e,view,s.teams[team],scores,win);
   },540);
  },630);
  return true;
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&scope){reset();if(typeof paintGame==='function')paintGame();}});
 const trophy=`<svg viewBox="0 0 120 122" class="goal-cup" aria-label="Pokal">
  <defs><linearGradient id="cup-metal"><stop stop-color="#b76505"/><stop offset=".32" stop-color="#fffab4"/><stop offset=".6" stop-color="#ffce39"/><stop offset=".82" stop-color="#b86503"/><stop offset="1" stop-color="#ffe665"/></linearGradient></defs>
  <g stroke="#ffd14d" stroke-width="7" fill="none"><path d="M32 20H7Q7 60 43 57M88 20H113Q113 60 77 57"/></g>
  <path fill="url(#cup-metal)" d="M24 7H96Q95 62 68 70V86L87 94V101H33V94L52 86V70Q25 62 24 7"/>
  <path fill="#fff5a0" d="M20 3H100V10H20Z"/><path fill="#a66411" d="M60 18l5 11 13 1-10 9 3 12-11-6-11 6 3-12-10-9 13-1Z"/>
  <rect x="25" y="101" width="70" height="17" rx="4" fill="#36201a" stroke="#fcdc8f"/><path fill="#ffd753" d="M40 104H80V114H40Z"/></svg>`;
 function celebrate(el,e,view,players,scores,win){
  const side=view.color(e.team),length=win?5800:5000;
  const scene=document.createElement('div');scene.className='goal-film stadium'+(win?' winning':'');
  scene.style.setProperty('--side',side);
  scene.innerHTML=`<canvas width="960" height="600"></canvas><div class="goal-reveal">
   <div class="goal-call">TOOOOOOR!</div>
   <div class="goal-scorer">${view.avatar(e.thrower)}<div>${view.label(e.team)}<br><b>${esc(e.thrower)}</b></div></div>
   <div class="goal-total">${scores.T2} : ${scores.T1}</div></div>
   ${win?`<div class="goal-win">${trophy}<b>SIEGER</b><div>${view.label(e.team)} · ${scores[e.team]} : ${scores[e.team==='T1'?'T2':'T1']}</div>
   <div class="goal-lineup">${players.map(n=>'<span>'+view.avatar(n)+esc(n)+'</span>').join('')}</div></div>`:''}`;
  el.append(scene);
  const ctx=scene.firstElementChild.getContext('2d'),start=performance.now();
  if(!ctx)return;
  // The target varies locally, without adding anything to a game event.
  const index=(scores.T1+scores.T2)%4;
  const [tx,ty]=[[236,189],[718,195],[326,331],[535,252]][index];
  let prev=-50;
  function tick(now){
   const t=now-start;
   if(!scene.isConnected||t>=length)return;
   raf=requestAnimationFrame(tick);
   if(t-prev<32)return;
   prev=t;scene.style.opacity=String(Math.min(1,t/310,(length-t)/410));
   ctx.clearRect(0,0,960,600);
   const elapsed=(t-1420)/1000;
   if(t<3500){
    net(ctx,elapsed,tx,ty);
    kick(ctx,elapsed,tx,ty,index);
   }
   if(elapsed>0){
    if(elapsed<.23){ctx.fillStyle='rgba(237,251,255,'+(.78*(1-elapsed/.23))+')';ctx.fillRect(0,0,960,600);}
    particles(ctx,elapsed,side,win);
   }
  }
  raf=requestAnimationFrame(tick);
 }
 function net(c,time,tx,ty){
  // Back plane, roof and side meshes project towards a common vanishing point.
  const wave=time<0?0:Math.sin(time*16)*Math.exp(-time*4.3);
  const point=(i,j)=>{
   const x=188+i*584/30,y=161+j*206/12;
   const d=((x-tx)**2+(y-ty)**2)/15000;
   const z=wave*Math.exp(-d);
   c.lineTo(x+(480-x)*z*.41,y+(218-y)*z*.6);
  };
  c.beginPath();
  for(let i=0;i<=30;i++){
   c.moveTo(132+i*696/30,105);
   for(let j=0;j<=12;j++)point(i,j);
   c.lineTo(132+i*696/30,407);
  }
  for(let j=0;j<=12;j++){
   c.moveTo(132,105+j*302/12);
   for(let i=0;i<=30;i++)point(i,j);
   c.lineTo(828,105+j*302/12);
  }
  c.strokeStyle='rgba(217,243,255,.77)';c.lineWidth=1.6;c.stroke();
  c.beginPath();c.moveTo(0,407);c.lineTo(960,407);c.strokeStyle='#ffffffb0';c.lineWidth=4;c.stroke();
  c.beginPath();c.moveTo(132,411);c.lineTo(132,105);c.lineTo(828,105);c.lineTo(828,411);
  c.lineJoin='round';c.lineWidth=20;c.strokeStyle='#53738c';c.stroke();c.lineWidth=14;c.strokeStyle='#fff';c.stroke();
 }
 const circle=(c,x,y,r)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();};
 function kick(c,t,tx,ty,index){
  const u=Math.max(0,Math.min(1,(t+1.12)/1.12)),p=u*(1.55-.55*u);
  const bounce=Math.max(0,t-.11),flight=Math.sqrt((345-ty)/450);
  let y=ty;
  if(t<0)y=514+(ty-514)*p-(index===2?16:93)*Math.sin(Math.PI*p);
  else if(bounce<flight)y=ty+450*bounce*bounce;
  else{
   const a=bounce-flight,d=flight*.68;
   y=345-(a<d?450*a*(d-a):a<1.38*d?450*(a-d)*(1.38*d-a):0);
  }
  const flex=t>0?Math.sin(16*t)*Math.exp(-4.3*t):0;
  const x=480+(tx-480)*p+(480-tx)*(.41*flex+.24*Math.min(bounce,1))+(index%2?54:-54)*Math.sin(Math.PI*p);
  const r=93-71*p-7*flex+3*Math.min(bounce,1);
  c.save();c.translate(x,607-237*p);c.scale(1,.24);c.fillStyle='#06172788';circle(c,0,0,r*1.15);c.restore();
  c.save();c.translate(x,y);c.scale(r,r);
  c.fillStyle='#fff';circle(c,0,0,1);c.clip();
  // Pentagons on a rotating sphere, clipped at the visible hemisphere.
  c.rotate((index%2?1:-1)*t*2.7);
  const spin=t*8,co=Math.cos(spin),si=Math.sin(spin);
  for(let i=0;i<12;i++){
   const a=i*Math.PI*.4+(i>=5?Math.PI/5:0),b=i>=10?(i===10?1:-1):i<5?.4472:-.4472;
   const h=Math.sqrt(1-b*b),cx=h*Math.cos(a),cz=h*Math.sin(a);
   if(cz*co-cx*si<-.1)continue;
   c.beginPath();
   for(let j=0;j<5;j++){
    const m=j*Math.PI*.4,dx=.32*Math.cos(m),dy=.32*Math.sin(m);
    const X=cx*.947-dx*Math.sin(a)-dy*b*Math.cos(a),Z=cz*.947+dx*Math.cos(a)-dy*b*Math.sin(a);
    c.lineTo(X*co+Z*si,b*.947+dy*h);
   }
   c.closePath();c.fillStyle='#101e32';c.fill();c.strokeStyle='#7d8590';c.lineWidth=.014;c.stroke();
  }
  const light=c.createRadialGradient(-.36,-.45,.04,0,0,1);
  light.addColorStop(0,'#ffffff77');light.addColorStop(.52,'#ffffff00');light.addColorStop(1,'#041026ad');
  c.fillStyle=light;circle(c,0,0,1);c.restore();
 }
 function particles(c,t,side,win){
  const colors=[side,side,'#fff',win?'#ffd054':side];
  for(let i=0;i<(win?155:70);i++){
   const y=(t*(136+i%9*17)+i*319)%870-240;
   c.fillStyle=colors[i%4];c.fillRect((i*273.7+Math.sin(i+t*4)*42)%960,y,4+Math.sin(t*7+i)*4,9);
  }
  if(!win)return;
  for(let k=0;k<4;k++){
   const u=(t+k*.41)%1.6;c.fillStyle=k%2?'#ffde72':side;
   for(let i=0;i<46;i++){
    const d=(1-Math.exp(-u*2))*(90+i%7*9);
    circle(c,[130,789,190,846][k]+Math.cos(i*2.4)*d,120+k*36+Math.sin(i*2.4)*d+50*u*u,3*(1-u/1.6));
   }
  }
 }
 window.KCTorTV=Object.freeze({board,update,reset});
})();

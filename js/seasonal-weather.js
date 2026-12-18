/* Local, bounded weather simulation. No timers, DOM particles or network writes. */
(() => {
 const TAU=Math.PI*2,rand=(a,b)=>a+Math.random()*(b-a),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const colors=['#dcb22e','#ed8b26','#b73c25','#9b5729','#c77832','#e2a342','#8f3b26'];
 const isWeather=item=>item.kind==='animation'&&['winter','autumn'].includes(item.theme);
 function sprite(winter,index){
  const c=document.createElement('canvas');c.width=c.height=64;
  const g=c.getContext('2d');g.translate(32,32);
  if(winter){
   g.lineCap='round';g.lineJoin='round';
   for(const [color,width] of [['#34566f',7],['#ffffff',4.1]]){
    g.strokeStyle=color;g.lineWidth=width;g.beginPath();
    for(let i=0;i<6;i++){
     g.save();g.rotate(i*TAU/6);g.moveTo(0,0);g.lineTo(0,-25);
     for(const y of index%3===0?[-12,-20]:[-17]){
      g.moveTo(-7,y+6);g.lineTo(0,y);g.lineTo(7,y+6);
     }
     if(index%3===2){g.moveTo(-4,-7);g.lineTo(0,-11);g.lineTo(4,-7);}
     g.restore();
    }
    g.stroke();
   }
  }else{
   const palette=colors[index%colors.length],shape=Math.floor(index/colors.length)%3;
   g.rotate(-.35);g.beginPath();g.moveTo(0,25);
   if(shape===0){g.bezierCurveTo(-31,5,-27,-12,0,-29);g.bezierCurveTo(27,-12,31,5,0,25);}
   if(shape===1){g.lineTo(-14,17);g.lineTo(-26,0);g.lineTo(-13,-3);g.lineTo(-22,-17);g.lineTo(-6,-12);g.lineTo(0,-29);g.lineTo(8,-12);g.lineTo(22,-17);g.lineTo(15,-3);g.lineTo(27,0);g.lineTo(13,17);g.closePath();}
   if(shape===2){g.bezierCurveTo(-22,20,-28,-7,-13,-22);g.lineTo(-4,-19);g.lineTo(0,-29);g.lineTo(5,-19);g.bezierCurveTo(25,-26,32,12,0,25);}
   const gradient=g.createLinearGradient(-24,-15,24,16);gradient.addColorStop(0,palette);gradient.addColorStop(1,'#74401d');
   g.fillStyle=gradient;g.fill();g.strokeStyle='#69401d';g.lineWidth=1.6;g.stroke();
   g.strokeStyle='#ffdc8a';g.globalAlpha=.6;g.beginPath();g.moveTo(0,30);g.lineTo(0,-24);
   for(let y=-12;y<=12;y+=8){g.moveTo(-12,y-7);g.lineTo(0,y);g.lineTo(12,y-7);}g.stroke();
  }
  return c;
 }
 function create(theme,device,quota=device.particleCount){
  const winter=theme==='winter',count=Math.min(quota,device.particleCount);
  const flakes=Array.from({length:count},()=>({alive:false}));
  const leaves=[],pool=[],banks=new Map(),sprites=[];
  let phase='fall',phaseTime=0,elapsed=0,gust=0,gustSign=1,cycle=0,initialized=false,previous=null;
  function reset(p,box,area,initial){
   const variation=device.sizeVariation/100,sv=device.speedVariation/100;
   p.area=area;p.size=(winter?21:31)*device.size/100*rand(1-variation*.85,1+variation);
   p.x=rand(0,box.w);p.y=initial?rand(0,box.h):-p.size;
   p.vy=(winter?52:80)*device.speed/100*rand(1-sv*.85,1+sv);
   p.angle=rand(0,TAU);p.spin=rand(-1.5,1.5);p.phase=rand(0,TAU);
   p.wave=rand(.4,2.4);p.drift=rand(-1,1)*device.wind*.75;p.alpha=rand(winter ? .84 : .72,1)*device.opacity/100;
   p.variant=Math.floor(rand(0,winter?6:21));p.alive=true;p.age=0;p.wait=0;
   if(!initial&&Math.random()<device.wind/350){
    p.x=p.drift<0?box.w+p.size:-p.size;p.y=rand(0,box.h*.65);p.drift=(p.x<0?1:-1)*Math.max(15,Math.abs(p.drift));
   }
  }
  function bank(area){
   if(!banks.has(area))banks.set(area,new Float32Array(40));
   return banks.get(area);
  }
  function heightAt(area,x,w){
   const a=bank(area),i=clamp(x/w*(a.length-1),0,a.length-1),j=Math.floor(i);
   return a[j]+((a[j+1]||a[j])-a[j])*(i-j);
  }
  function pileLeaf(p,box){
   if(leaves.length>=device.leafMax)return;
   const leaf=pool.pop()||{};
   Object.assign(leaf,p,{x:clamp(p.x,0,box.w),y:box.h-rand(3,Math.min(25,4+leaves.length*.13)),angle:rand(0,TAU),vx:0,vy:0,air:false,delay:rand(0,.8)});
   leaves.push(leaf);
  }
  function land(p,box){
   if(winter&&device.snowCover&&phase==='fall'&&p.area!=='top'){
    const a=bank(p.area),i=clamp(Math.round(p.x/box.w*(a.length-1)),0,a.length-1);
    const add=(.65+p.size*.055)*device.snowBuild/100;
    for(let d=-2;d<=2;d++)if(i+d>=0&&i+d<a.length)a[i+d]=Math.min(device.snowHeight,a[i+d]+add*(1-Math.abs(d)*.24));
   }else if(!winter&&device.leafPile&&gust===0&&p.area!=='top')pileLeaf(p,box);
  }
  function beginGust(){
   gust=.001;elapsed=0;gustSign=device.gustDirection==='left'?-1:device.gustDirection==='right'?1:Math.random()<.5?-1:1;
   for(const l of leaves){l.delay=rand(0,Math.min(1,device.gustDuration*.18));l.air=false;}
  }
  function step(dt,rects,reduced=false){
   const areas=(device.areas.includes('screen')?['screen']:device.areas).filter(a=>rects[a]?.[0]?.w>0&&rects[a][0].h>0);
   if(!areas.length)return;
   if(!initialized){
    for(const p of flakes){const a=areas[Math.floor(rand(0,areas.length))];reset(p,rects[a][0],a,true);}
    initialized=true;
   }
   if(reduced)return;
   const boxFor=p=>rects[p.area]?.[0];
   // Resize relative coordinates rather than repopulating the simulation.
   if(previous)for(const p of flakes.concat(leaves)){
    const b=boxFor(p),old=previous[p.area];if(b&&old&&(old.w!==b.w||old.h!==b.h)){p.x*=b.w/old.w;p.y*=b.h/old.h;}
   }
   previous={};for(const a of areas)previous[a]=rects[a][0];
   phaseTime+=dt;elapsed+=dt;
   if(winter&&device.snowCover){
    if(phase==='fall'&&Array.from(banks.values()).some(a=>Math.max(...a)>=device.snowHeight*.97)){phase='drain';phaseTime=0;}
    if(phase==='drain'&&!flakes.some(p=>p.alive)){phase='hold';phaseTime=0;}
    if(phase==='hold'&&phaseTime>=device.snowHold){phase='melt';phaseTime=0;}
    if(phase==='melt'&&phaseTime>=device.snowMelt){banks.clear();phase='pause';phaseTime=0;}
    if(phase==='pause'&&phaseTime>=device.snowPause){phase='fall';phaseTime=0;cycle++;for(const p of flakes)p.wait=rand(0,2.2);}
   }
   if(!winter&&device.leafPile&&device.gusts&&!gust&&(elapsed>=device.gustInterval||leaves.length>=device.leafMax))beginGust();
   if(gust)gust+=dt;
   const strength=gust?Math.sin(Math.PI*Math.min(1,gust/device.gustDuration))*device.gustStrength/100:0;
   for(const p of flakes){
    const box=boxFor(p);
    if(!box){p.alive=false;continue;}
    if(!p.alive){
     if(phase==='fall'){p.wait=(p.wait||0)-dt;if(p.wait<=0){const a=areas[Math.floor(rand(0,areas.length))];reset(p,rects[a][0],a,false);}}
     continue;
    }
    p.age+=dt;p.phase+=dt*p.wave;
    p.x+=(p.drift+Math.sin(p.phase)*(winter?12:28)+gustSign*strength*180)*dt;
    p.y+=p.vy*(winter?1:.8+.28*Math.sin(p.phase))*dt;p.angle+=p.spin*dt;
    const floor=box.h-(winter&&device.snowCover?heightAt(p.area,p.x,box.w):0);
    if(p.y+p.size*.24>=floor||p.x<-p.size*2||p.x>box.w+p.size*2){
     if(p.y+p.size*.24>=floor&&p.x>=0&&p.x<=box.w)land(p,box);
     if(phase==='fall'){const a=areas[Math.floor(rand(0,areas.length))];reset(p,rects[a][0],a,false);}
     else p.alive=false;
    }
   }
   if(gust){
    for(let i=leaves.length-1;i>=0;i--){
     const l=leaves[i],b=boxFor(l);if(!b)continue;
     if(!l.air&&gust>=l.delay){l.air=true;l.vx=gustSign*rand(45,100);l.vy=-rand(50,150);}
     if(!l.air)continue;
     // Sustain horizontal travel even as the gust tapers, until the leaf exits.
     l.vx+=gustSign*(110+360*strength)*dt;l.vy+=(45-110*strength)*dt;
     l.x+=l.vx*dt;l.y=clamp(l.y+l.vy*dt,-l.size,b.h-l.size*.18);l.angle+=l.spin*dt*3;
     if(l.x<-l.size||l.x>b.w+l.size){pool.push(l);leaves.splice(i,1);}
    }
    if(gust>=device.gustDuration&&leaves.length===0){gust=0;elapsed=0;}
   }
  }
  function paint(ctx,rects){
   const melt=phase==='melt'?Math.max(0,1-phaseTime/device.snowMelt):1;
   for(const area of device.areas){
    const b=rects[area]?.[0];if(!b||b.w<=0||b.h<=0)continue;
    ctx.save();ctx.translate(b.x,b.y);ctx.beginPath();ctx.rect(0,0,b.w,b.h);ctx.clip();
    const a=banks.get(area);
    if(a&&melt>0&&device.snowCoverOpacity>0&&a.some(v=>v>0)){
     const point=i=>[i*b.w/(a.length-1),b.h-a[i]*melt];
     ctx.beginPath();ctx.moveTo(0,b.h);ctx.lineTo(...point(0));
     for(let i=0;i<a.length-1;i++){
      const [x,y]=point(i),[nx,ny]=point(i+1);ctx.quadraticCurveTo(x,y,(x+nx)/2,(y+ny)/2);
     }
     ctx.lineTo(...point(a.length-1));ctx.lineTo(b.w,b.h);ctx.closePath();
     const g=ctx.createLinearGradient(0,b.h-device.snowHeight,0,b.h);g.addColorStop(0,'#fff');g.addColorStop(1,'#d7e8f4');
     ctx.fillStyle=g;ctx.globalAlpha=device.snowCoverOpacity/100;ctx.fill();ctx.globalAlpha=Math.min(1,device.snowCoverOpacity/100*(65/48));ctx.strokeStyle='#9fb7cb';ctx.lineWidth=1;ctx.stroke();
    }
    for(const p of flakes.concat(leaves)){
     if(!p.alive||p.area!==area)continue;
     const img=sprites[p.variant]||(sprites[p.variant]=sprite(winter,p.variant));
     ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);
     if(!winter)ctx.scale(.65+.35*Math.abs(Math.cos(p.phase)),1);
     ctx.globalAlpha=p.alpha;ctx.drawImage(img,-p.size/2,-p.size/2,p.size,p.size);ctx.restore();
    }
    ctx.restore();
   }
  }
  return {step,paint,inspect:()=>({phase,cycle,air:flakes.filter(p=>p.alive).length,ground:leaves.length,gust,allocated:flakes.length+leaves.length+pool.length,positions:flakes.map(p=>[p.x,p.y,p.size]),height:Math.max(0,...Array.from(banks.values(),a=>Math.max(...a)))})};
 }
 window.KCSeasonalWeather=Object.freeze({create,isWeather});
})();

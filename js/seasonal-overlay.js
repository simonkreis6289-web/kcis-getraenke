/* Each surface renders its own effects. Only settings and manual start times are shared. */
(() => {
 const M=window.KCSeasonalSchedule,A=window.KCSeasonalArt,W=window.KCSeasonalWeather;
 const limits={app:72,tv:90},tau=Math.PI*2;
 const themes={
  winter:['snow'],christmas:['sleigh','santa','snow'],newyear:['rocket'],easter:['rabbit'],marksmen:['walker'],
  carnival:['confetti','streamer'],halloween:['ghost','bat'],autumn:['leaf'],birthday:['balloon','confetti'],
  anniversary:['mug','crest','confetti']
 };
 const floorKinds=['rabbit','santa','walker'];
 function measureHeaderGlyphs(ctx){
  const glyphs=[];
  const labels=document.querySelectorAll('.dashboard-header #dashboard-club-title,.dashboard-header #clock,.dashboard-header #tv-countdown-time,.dashboard-header #dashboard-lane');
  for(const label of labels){
   const bounds=label.getBoundingClientRect();if(!bounds.width||!bounds.height)continue;
   const style=getComputedStyle(label),size=parseFloat(style.fontSize);if(!size)continue;
   ctx.save();
   ctx.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
   const range=document.createRange();
   let index=0;
   for(const node of label.childNodes){
    if(node.nodeType!==3)continue;
    const value=node.textContent;
    for(let i=0;i<value.length;i++){
     if(!/[\dA-Za-zÄÖÜäöüß]/.test(value[i]))continue;
     range.setStart(node,i);range.setEnd(node,i+1);
     const box=range.getBoundingClientRect();if(!box.width||!box.height)continue;
     const metrics=ctx.measureText(value[i]),baseline=box.top+(metrics.fontBoundingBoxAscent||box.height*.79);
     const top=baseline-(metrics.actualBoundingBoxAscent||size*.66);
     glyphs.push({x:box.left+box.width*.5,y:top,width:box.width,size,index:index++});
    }
   }
   ctx.restore();
  }
  return glyphs;
 }
 function drawHeaderMotif(ctx,glyphs,theme,opacity,exactOpacity=false){
  ctx.save();ctx.globalAlpha=exactOpacity?opacity/100:Math.max(.65,opacity/100);
  for(const glyph of glyphs){
   ctx.save();ctx.translate(glyph.x,glyph.y);
   A.headerGlyph(ctx,theme,glyph.width,glyph.size,glyph.index);
   ctx.restore();
  }
  ctx.restore();
 }
 function mount(surface,host=document.body,preview=false){
  if(typeof host?.addEventListener!=='function'||typeof window.addEventListener!=='function')return {update(){},show(){},dispose(){},unlock(){}};
  let settings=M.normalize(),calendar=[],signature='',scope='',timer=null,frame=null,canvas=null,ctx=null,observer=null,rects=null,headerObserver=null,headerGlyphs=[];
  let manual=null,weather=new Map(),weatherAt=0,active=[],emitters=new Map(),particles=[],decorations=[],drawnAt=0,measureAt=0,scheduleAt=Infinity,audio=null,audioUntil=0,oscillators=new Set(),stopped=false,dirty=true;
  const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const clock=()=>!preview?(window.KCSharedClock?.now?.()??Date.now()):Date.now();
  function clearTimer(){if(timer!==null)clearTimeout(timer);timer=null;}
  function stopFrame(){if(frame!==null)cancelAnimationFrame(frame);frame=null;}
  function removeCanvas(){stopFrame();observer?.disconnect();observer=null;headerObserver?.disconnect();headerObserver=null;canvas?.remove();canvas=null;ctx=null;rects=null;}
  function makeCanvas(){
   if(canvas)return true;
   canvas=document.createElement('canvas');canvas.className='kc-seasonal-layer'+(preview?' kc-seasonal-preview-layer':'');
   canvas.setAttribute('aria-hidden','true');ctx=canvas.getContext('2d');
   if(!ctx){canvas=null;return false;}
   host.appendChild(canvas);
   if(window.ResizeObserver){observer=new ResizeObserver(invalidate);observer.observe(host);}
   const header=surface==='tv'&&!preview?document.querySelector('.dashboard-header'):null;
   if(header&&window.MutationObserver){
    headerObserver=new MutationObserver(invalidate);
    headerObserver.observe(header,{subtree:true,characterData:true,childList:true,attributes:true,attributeFilter:['hidden','style']});
   }
   return true;
  }
  function invalidate(){measureAt=0;dirty=true;if(canvas&&frame===null&&!document.hidden)frame=requestAnimationFrame(draw);}
  function rect(el,width,height){
   const b=el.getBoundingClientRect(),x=Math.max(0,b.left),y=Math.max(0,b.top);
   return {x,y,w:Math.min(width,b.right)-x,h:Math.min(height,b.bottom)-y};
  }
  function layout(w,h){
   if(preview)return {screen:[{x:0,y:0,w,h}],top:[{x:0,y:0,w,h:h*.33}],bottom:[{x:0,y:h*.59,w,h:h*.36}],
    left:[{x:0,y:0,w:w*.24,h}],right:[{x:w*.76,y:0,w:w*.24,h}],panels:[{x:w*.12,y:h*.18,w:w*.76,h:h*.61}],ticker:[{x:0,y:h*.9,w,h:h*.1}]};
   const header=document.querySelector(surface==='tv'?'.dashboard-header':'.app-header');
   const ticker=document.querySelector(surface==='tv'?'.dashboard-footer':'.status-bar');
   const top=header?rect(header,w,h):{x:0,y:0,w,h:h*.16};
   const bottom=ticker?Math.min(h,Math.max(h*.7,ticker.getBoundingClientRect().top)):h;
   const panelSelector=surface==='tv'?'.side .panel, #game-body':'#main-kegelabend .panel, #main-kegelabend .table-wrap, .app-header';
   const panels=Array.from(document.querySelectorAll(panelSelector),el=>rect(el,w,h)).filter(b=>b.w>60&&b.h>35).slice(0,8);
   return {screen:[{x:0,y:0,w,h}],top:[{x:0,y:top.y,w,h:Math.max(52,top.h)}],
    bottom:[{x:0,y:bottom-Math.min(95,h*.19),w,h:Math.min(95,h*.19)}],left:[{x:0,y:0,w:w*.18,h:bottom}],
    right:[{x:w*.82,y:0,w:w*.18,h:bottom}],panels:panels.length?panels:[top],ticker:ticker?[rect(ticker,w,h)]:[{x:0,y:h-25,w,h:25}]};
  }
  function playSound(theme){
   if(!audio||audio.state!=='running'||audio.currentTime<audioUntil)return;
   const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
   audioUntil=now+.65;oscillators.add(osc);osc.onended=()=>{oscillators.delete(osc);osc.disconnect();gain.disconnect();};
   osc.type=theme==='newyear'?'triangle':'sine';
   osc.frequency.setValueAtTime(theme==='newyear'?210:740,now);osc.frequency.exponentialRampToValueAtTime(theme==='newyear'?75:510,now+.24);
   gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.038,now+.05);gain.gain.exponentialRampToValueAtTime(.0001,now+.32);
   osc.connect(gain);gain.connect(audio.destination);osc.start(now);osc.stop(now+.35);
  }
  function unlock(force=false){
   if(force!==true&&!active.some(item=>item.device.sound)&&!(manual?.device.sound)&&!settings.entries.some(item=>item.enabled&&item[surface]?.enabled&&item[surface].sound&&settings[surface][item.kind]))return;
   const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
   try{audio=audio||new Audio();audio.resume()?.catch(()=>{});}catch{}
  }
  function silence(){for(const osc of oscillators)try{osc.stop();}catch{}}
  function refresh(){
   clearTimer();
   if(stopped||document.hidden){active=[];decorations=[];emitters.clear();particles=[];weatherAt=0;removeCanvas();silence();return;}
   const now=clock();
   let change=manual?.until>now?manual.until:Infinity;
   if(manual?.until<=now)manual=null;
   const tvTest=surface==='tv'?[...settings.entries,settings.tvPreview].reduce((latest,item)=>item?.tvPreviewUntil>now&&(!latest||item.tvPreviewUntil>latest.tvPreviewUntil)?item:latest,null):null;
   if(tvTest)change=Math.min(change,tvTest.tvPreviewUntil);
   active=[];
   for(const item of settings.entries){
    const device=item[surface];
    if(!item.enabled||!device.enabled||!settings[surface][item.kind])continue;
    const time=M.status(item,now,calendar);change=Math.min(change,time.change);
    if(time.active&&item.id!==tvTest?.id&&item.id!==manual?.originalId)active.push({item,device});
   }
   if(tvTest)active.push({
    item:{...tvTest,id:tvTest.id+'-tv-test'},
    device:{...tvTest.tv,interval:Math.min(5,tvTest.tv.interval),random:false,sound:false}
   });
   if(manual)active.push(manual);
   // Preserve the simulation when unrelated data, time rules or the other device changes.
   let quota=400;
   const weatherIds=new Set();
   for(const {item,device} of active){
    if(!W?.isWeather(item)||quota<=0)continue;
    const count=Math.min(quota,device.particleCount);quota-=count;
    const key=JSON.stringify([item.theme,device,count]);
    weatherIds.add(item.id);
    if(weather.get(item.id)?.key!==key)weather.set(item.id,{key,engine:W.create(item.theme,device,count)});
   }
   for(const id of weather.keys())if(!weatherIds.has(id))weather.delete(id);
   if(!weather.size)weatherAt=0;
   const ids=new Set(active.map(({item})=>item.id));
   for(const id of emitters.keys())if(!ids.has(id))emitters.delete(id);
   particles=particles.filter(part=>ids.has(part.item.id));
   decorations=active.filter(({item})=>item.kind==='decoration');
   if(active.length&&makeCanvas())invalidate();else{removeCanvas();silence();}
   scheduleAt=change;
   if(Number.isFinite(change))timer=setTimeout(refresh,Math.min(43200000,Math.max(15,change-now+10)));
  }
  function put(item,device,area,now,type=null,parent=null,procession=null,ageRatio=0){
   if(particles.length>=limits[surface]||particles.filter(p=>p.item.id===item.id).length>=device.limit)return;
   const choices=themes[item.theme].filter(kind=>kind!=='snow'||item.theme==='winter'||device.extra);
   type=type||choices[Math.floor(Math.random()*choices.length)];
   const seconds=device.duration/(device.speed/100);
   const x=procession?.x??Math.random(),y=Math.random(),palette=Math.floor(Math.random()*30);
   const move=motion?.matches===true;
   const lifespan=move?Math.min(4000,seconds*1000):type==='rocket'?Math.min(4800,seconds*650):type==='egg'?2400:seconds*(.65+x*.55)*1000;
   particles.push({item,device,area,type,x,y,palette,started:now+(procession?.delay||0)-ageRatio*lifespan,lifespan,
    direction:device.direction==='both'?(x>.5?1:-1):device.direction==='left'?-1:1,eggAt:now,anchor:parent});
  }
  function emit(now){
   for(const {item,device} of active){
    if(item.kind==='decoration'||W?.isWeather(item))continue;
    if(device.continuous){
     const existing=particles.filter(part=>part.item.id===item.id).length;
     const count=Math.min(device.count,device.limit);
     if(existing>=count)continue;
     const rotation=Math.floor(Math.random()*device.areas.length);
     for(let i=existing;i<count&&particles.length<limits[surface];i++){
      const ageRatio=existing===0?(.5+i)/(count+1):0;
      put(item,device,device.areas[(i+rotation)%device.areas.length],now,'snow',null,null,ageRatio);
     }
     continue;
    }
    if(now<(emitters.get(item.id)||0))continue;
    const delay=device.random?device.minInterval+Math.random()*(device.maxInterval-device.minInterval):device.interval;
    emitters.set(item.id,now+delay*1000);
    const rotation=Math.floor(Math.random()*device.areas.length);
    const parade=item.theme==='marksmen'&&device.extra,pace=Math.random();
    for(let i=0;i<device.count;i++){
     const area=device.areas[(i+rotation)%device.areas.length];
     const procession=parade?{x:pace,delay:Math.floor(i/device.areas.length)*650}:null;
     put(item,device,area,now,item.theme==='christmas'&&i===0?'sleigh':item.theme==='christmas'&&i===1?'santa':null,null,procession);
     if(particles.length>=limits[surface])break;
    }
    if(device.sound)playSound(item.theme);
   }
  }
  function point(part,box,progress){
   const {x,y,type,direction}=part;
   if(part.anchor)return part.anchor;
   if(type==='rocket'){
    const height=box.y+box.h*(.15+y*.28),flight=Math.min(1,progress/.48);
    return [box.x+box.w*(.14+x*.72),box.y+box.h-(box.y+box.h-height)*flight];
   }
   if(floorKinds.includes(type)||['sleigh','ghost','bat','mug','crest'].includes(type)){
    const ground=floorKinds.includes(type)?.72: type==='sleigh'?.16:.22+y*.55;
    const position=direction>0?progress:1-progress;
    return [box.x+(box.w+120)*position-60,box.y+box.h*ground+Math.sin(progress*13+x*4)*box.h*.06];
   }
   const rise=type==='balloon'?1-progress:progress;
   return [box.x+box.w*(.05+x*.9)+Math.sin(progress*10+x*10)*Math.min(box.w*.1,40),box.y+(box.h+64)*rise-32];
  }
  function draw(now){
   frame=null;if(!canvas||!ctx||document.hidden)return;
   if(preview&&!host.isConnected){dispose();return;}
   if(!dirty&&now-drawnAt<31){frame=requestAnimationFrame(draw);return;}
   dirty=false;drawnAt=now;
   const w=preview?host.clientWidth:window.innerWidth,h=preview?host.clientHeight:window.innerHeight;
   if(!w||!h)return;
   const ratio=Math.min(1.35,window.devicePixelRatio||1,Math.sqrt(2350000/(w*h)));
   const cw=Math.round(w*ratio),ch=Math.round(h*ratio);
   if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;measureAt=0;}
   if(!rects||now>=measureAt){
    rects=layout(w,h);measureAt=now+650;
    if(surface==='tv'&&!preview&&active.some(({item})=>!W?.isWeather(item)))headerGlyphs=measureHeaderGlyphs(ctx);
   }
   ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
   if(surface==='tv'&&!preview){
    const motif=active.find(({item})=>item.id.endsWith('-tv-test'))||decorations[0]||active[0];
    if(motif&&!W?.isWeather(motif.item))drawHeaderMotif(ctx,headerGlyphs,motif.item.theme,motif.device.opacity,motif.item.theme==='newyear'&&motif.item.kind==='animation');
   }
   const crest=document.querySelector('#app-club-crest img')?.getAttribute('src')||'clubbilder/invaliden-schwadron.jpg';
   let budget=180;
   for(const {item,device} of decorations){
    for(const area of device.areas){
     for(const box of rects[area]||[]){
      const size=Math.max(12,31*device.size/100),step=Math.max(size*.7,size*(2.5-device.intensity/58));
      const n=Math.min(budget,Math.floor(box.w/step));budget-=n;
      ctx.save();ctx.globalAlpha=device.opacity/100;
      if(['christmas','marksmen','anniversary','newyear','carnival','birthday'].includes(item.theme)&&n>1){
       ctx.strokeStyle=item.theme==='marksmen'?'#31784f':'#a78e56';ctx.lineWidth=2;ctx.beginPath();
       ctx.moveTo(box.x,box.y+4);ctx.quadraticCurveTo(box.x+box.w/2,box.y+size*.7,box.x+box.w,box.y+4);ctx.stroke();
      }
      for(let i=0;i<n;i++){
       const t=(i+.5)/n;
       ctx.save();ctx.translate(box.x+box.w*t,box.y+5+size*.7*t*(1-t));ctx.scale(size/45,size/45);
       A.ornament(ctx,item.theme,i,device.twinkle&&!motion?.matches?(.5+.5*Math.sin(now/530*device.speed/100+i)):1,crest,surface==='tv');ctx.restore();
      }
      ctx.restore();
     }
    }
   }
   const dt=weatherAt?Math.min(.1,Math.max(0,(now-weatherAt)/1000)):0;
   weatherAt=now;
   for(const {engine} of weather.values()){engine.step(dt,rects,motion?.matches===true);engine.paint(ctx,rects);}
   particles=particles.filter(part=>now-part.started<part.lifespan);
   emit(now);
   for(const part of particles.slice()){
    const box=rects[part.area]?.[0];if(!box)continue;
    const age=now-part.started;if(age<0)continue;
    const p=Math.min(1,age/part.lifespan);
    const {type,device,palette,direction}=part;
    let relative=p;
    if(motion?.matches){
     relative=type==='rocket'?.75:.5;
     if(type==='snow'&&device.continuous)relative=.1+part.y*.8;
    }
    const [x,y]=point(part,box,relative),scale=device.size/100*({snow:.10+part.x*.24,egg:.41,confetti:.28,leaf:.34,streamer:.55,sleigh:1.55,rocket:.9}[type]||.87);
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
    if(floorKinds.includes(type)||type==='sleigh')ctx.scale(direction,1);
    if(['leaf','confetti','snow'].includes(type))ctx.rotate(relative*tau+part.x*4);
    ctx.globalAlpha=device.opacity/100*Math.min(1,(1-p)/.12)*(type==='rocket'?1:.45+.55*device.intensity/100);
    A.particle(ctx,type,relative,motion?.matches?0:age/125,palette,crest,device.extra,surface==='tv',device.intensity);ctx.restore();
    if(type==='rabbit'&&device.extra&&!motion?.matches&&age>900&&now-part.eggAt>1700&&x>box.x&&x<box.x+box.w){
     part.eggAt=now;put(part.item,device,part.area,now,'egg',[x-direction*20,y+26]);
    }
   }
   const animatedDecoration=decorations.some(({device})=>device.twinkle&&!motion?.matches);
   if((weather.size&&!motion?.matches)||particles.length||animatedDecoration)frame=requestAnimationFrame(draw);
   else if(active.some(({item})=>item.kind==='animation'&&!W?.isWeather(item))){
    const next=Math.min(...emitters.values());
    clearTimer();const delay=Math.min(scheduleAt-clock(),next-now);
    timer=setTimeout(refresh,Math.max(15,delay+10));
   }
  }
  function update(value,events=[],nextScope=''){
   const next=M.normalize(value),nextStamp=JSON.stringify([next,events,nextScope]);
   if(nextStamp===signature)return;
   if(scope!==nextScope){manual=null;particles=[];emitters.clear();weather.clear();weatherAt=0;scope=nextScope;silence();}
   else {
    const changed=new Set();
    for(const item of next.entries){
     if(JSON.stringify(item)===JSON.stringify(settings.entries.find(old=>old.id===item.id)))continue;
     changed.add(item.id);changed.add(item.id+'-tv-test');
    }
    particles=particles.filter(part=>!changed.has(part.item.id));for(const id of changed)emitters.delete(id);
   }
   if(JSON.stringify(settings.tvPreview)!==JSON.stringify(next.tvPreview)){
    const id=settings.tvPreview?.id+'-tv-test';
    emitters.delete(id);particles=particles.filter(part=>part.item.id!==id);
   }
   signature=nextStamp;settings=next;calendar=Array.isArray(events)?events:[];refresh();
  }
  function show(item,device){
   manual={item:{...item,id:'seasonal-preview',schedules:[],runUntil:0},device,until:Date.now()+15000};
   emitters.delete('seasonal-preview');particles=particles.filter(p=>p.item.id!=='seasonal-preview');refresh();unlock();
  }
  function test(item,device){
   manual=item?{item:{...item,id:item.id+'-app-test'},originalId:item.id,device:M.device(device,item),until:clock()+60000}:null;
   refresh();
  }
  function dispose(){
   stopped=true;clearTimer();stopFrame();removeCanvas();particles=[];decorations=[];emitters.clear();weather.clear();weatherAt=0;silence();
   window.removeEventListener('resize',invalidate);document.removeEventListener('visibilitychange',refresh);host.removeEventListener('pointerdown',unlock);
   window.removeEventListener('pagehide',onHide);window.removeEventListener('pageshow',refresh);motion?.removeListener?.(invalidate);
   if(audio)audio.close()?.catch(()=>{});
  }
  function onHide(){clearTimer();removeCanvas();particles=[];emitters.clear();weatherAt=0;silence();}
  window.addEventListener('resize',invalidate);document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pagehide',onHide);window.addEventListener('pageshow',refresh);motion?.addListener?.(invalidate);host.addEventListener('pointerdown',unlock);
  return {update,show,dispose,unlock,test};
 }
 let runtime=null;
 function feed(surface,value,events,scope){
  if(!runtime)runtime=mount(surface);
  runtime.update(value,events,scope);
 }
 window.KCSeasonalOverlay=Object.freeze({mount,feed,testApp:(item,device)=>runtime?.test?.(item,device),unlock:force=>runtime?.unlock(force)});
})();

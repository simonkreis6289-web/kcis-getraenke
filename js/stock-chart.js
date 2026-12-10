/* Read-only chart projection of the existing persisted throw ledger. No bookings. */
(()=>{
 const ns='http://www.w3.org/2000/svg',views=new WeakMap();
 const number=value=>Number(value).toLocaleString('de-DE',{maximumFractionDigits:2});
 function series(state,previous){
  const history=state.history||[],players=state.players||[],start=state.config.startCapital;
  const signature=JSON.stringify([state.id,start,players]);
  const ids=history.map(event=>JSON.stringify([event.id,event.action,event.name,event.capital,event.stake,event.pins]));
  const append=previous?.signature===signature&&previous.ids.length<=ids.length&&previous.ids.every((id,i)=>id===ids[i]);
  const model=append?previous:{signature,rebuild:(previous?.rebuild||0)+1,ids:[],steps:0,start,seen:new Set(),counts:{},capital:Object.fromEntries(players.map(name=>[name,start])),lines:players.map(name=>({name,values:[start]})),min:start,max:start};
  for(let i=model.ids.length;i<history.length;i++){
   const event=history[i];
   const eventId=event.id||ids[i];
   if(event.action!=='throw'||model.seen.has(eventId)||!Object.hasOwn(model.capital,event.name))continue;
   const capital=Number.isFinite(event.capital)?event.capital:state.rows?.[event.name]?.[model.counts[event.name]||0]?.capital;
   if(!Number.isFinite(capital))continue;
   model.seen.add(eventId);model.steps++;model.capital[event.name]=capital;model.counts[event.name]=(model.counts[event.name]||0)+1;
   for(const line of model.lines)line.values.push(model.capital[line.name]);
   model.min=Math.min(model.min,capital);model.max=Math.max(model.max,capital);
  }
  model.ids=ids;return model;
 }
 function scale(model){
  const spread=Math.max(model.max-model.min,Math.abs(model.start)*.2,1),lo=Math.max(0,model.min-spread*.12),hi=model.max+spread*.12;
  const raw=(hi-lo)/4,base=10**Math.floor(Math.log10(raw)),step=([1,2,2.5,5,10].find(n=>n*base>=raw)||10)*base;
  const min=Math.floor(lo/step)*step,max=Math.ceil(hi/step)*step;
  return {min,max:max>min?max:min+step,step};
 }
 function endpoints(values,top,bottom,gap){
  const rows=values.map((y,index)=>({y,index})).sort((a,b)=>a.y-b.y||a.index-b.index),distance=Math.min(gap,(bottom-top)/Math.max(1,rows.length-1));
  for(let i=0;i<rows.length;i++)rows[i].shown=Math.max(rows[i].y,i?rows[i-1].shown+distance:top);
  for(let i=rows.length-1;i>=0;i--)rows[i].shown=Math.min(rows[i].shown,i<rows.length-1?rows[i+1].shown-distance:bottom);
  return values.map((_,index)=>Math.max(top,Math.min(bottom,rows.find(row=>row.index===index).shown)));
 }
 function svg(tag,attributes={},text){const node=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attributes))node.setAttribute(key,String(value));if(text!==undefined)node.textContent=text;return node;}
 function update(box,state,options={}){
  if(!box||!state?.id)return;
  let view=views.get(box);
  const identity=JSON.stringify([state.id,state.config.startCapital,state.players]);
  if(!view||view.identity!==identity){
   box.replaceChildren();
   const picture=svg('svg',{role:'img','aria-label':'Kapitalentwicklung aller Spieler'}),grid=svg('g'),lines=svg('g'),labels=document.createElement('div');
   labels.className='stock-chart-avatars';picture.append(grid,lines);box.append(picture,labels);
   view={identity,picture,grid,lines,labels,nodes:new Map(),options,state};views.set(box,view);
   if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(()=>{if(box.isConnected)draw(box,view,true);else observer.disconnect();});observer.observe(box);}
  }
  view.model=series(state,view.model);view.state=state;view.options=options;
  draw(box,view);
 }
 function draw(box,view,resized=false){
  if(!view.model)return;
  const {model,options}=view,w=box.clientWidth||800,h=box.clientHeight||500;
  const signature=JSON.stringify([model.signature,model.rebuild,model.steps,model.lines.map(line=>line.values.at(-1)),w,h,options.colors]);
  if(!resized&&view.signature===signature)return;
  const animate=!!view.signature&&!resized&&view.lastSteps!==model.steps&&!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  view.signature=signature;view.lastSteps=model.steps;
  const left=Math.max(42,Math.min(78,w*.14)),right=Math.max(left+20,w-Math.min(95,w*.22)),top=30,bottom=Math.max(top+20,h-36),domain=scale(model);
  const x=index=>left+(right-left)*index/Math.max(1,model.steps),y=value=>bottom-(value-domain.min)/(domain.max-domain.min)*(bottom-top);
  view.picture.setAttribute('viewBox','0 0 '+w+' '+h);view.grid.replaceChildren();
  view.grid.append(svg('text',{x:left,y:16,class:'stock-axis-title'},'Kapital · Punkte'));
  for(let value=domain.min,count=0;value<=domain.max+domain.step*.001&&count<10;value+=domain.step,count++){
   const at=y(value),label=Math.abs(value)>=1e9?number(value/1e9)+' Mrd.':Math.abs(value)>=1e6?number(value/1e6)+' Mio.':number(value);
   view.grid.append(svg('line',{x1:left,x2:right,y1:at,y2:at,class:'stock-grid-line'}),svg('text',{x:left-8,y:at+4,'text-anchor':'end',class:'stock-axis-label'},label));
  }
  view.grid.append(svg('line',{x1:left,x2:right,y1:y(model.start),y2:y(model.start),class:'stock-start-line'}));
  view.grid.append(svg('text',{x:left+5,y:y(model.start)-6,class:'stock-axis-label'},'Start '+number(model.start)));
  const stride=Math.max(1,Math.ceil(model.steps/5));
  for(let step=0;step<=model.steps;step+=stride)if(x(step)<right-60)view.grid.append(svg('text',{x:x(step),y:h-12,'text-anchor':'middle',class:'stock-axis-label'},String(step)));
  view.grid.append(svg('text',{x:right,y:h-12,'text-anchor':'end',class:'stock-axis-title'},'Wurf '+model.steps));
  const ideals=model.lines.map(line=>y(line.values.at(-1))),positions=endpoints(ideals,top+8,bottom-8,43);
  box.style.setProperty('--stock-avatar-size',Math.max(14,Math.min(36,(bottom-top)/Math.max(1,model.lines.length)*.85))+'px');
  model.lines.forEach((line,index)=>{
   const color=options.colors?.[line.name]||window.KCPlayerColors?.defaultColor(line.name)||'#405ab0';
   let node=view.nodes.get(line.name);
   if(!node){
    const curve=svg('polyline',{class:'stock-player-line',stroke:color,'stroke-dasharray':index?String(3+index*2)+' 4':'none'}),connector=svg('line',{class:'stock-avatar-connector',stroke:color});
    const label=document.createElement('div');label.className='stock-chart-avatar';label.dataset.stockPlayer=line.name;label.style.setProperty('--stock-color',color);
    const face=options.avatar?.(line.name);if(typeof face==='string')label.innerHTML=face;else if(face)label.append(face);
    if(!label.firstChild){const fallback=document.createElement('span');fallback.className='exp-avatar';fallback.textContent=line.name.slice(0,2);label.append(fallback);}
    const caption=document.createElement('span');caption.className='stock-chart-name';caption.textContent=line.name;label.append(caption);
    view.lines.append(curve,connector);view.labels.append(label);node={curve,connector,label};view.nodes.set(line.name,node);
   }
   node.curve.setAttribute('stroke',color);node.connector.setAttribute('stroke',color);node.label.style.setProperty('--stock-color',color);
   node.curve.setAttribute('points',model.steps?line.values.map((value,i)=>x(i).toFixed(2)+','+y(value).toFixed(2)).join(' '):left+','+y(model.start)+' '+right+','+y(model.start));
   node.curve.setAttribute('aria-label',line.name+': '+number(line.values.at(-1))+' Punkte');
   const endpoint=right,at=positions[index];
   for(const [key,value] of Object.entries({x1:endpoint,y1:ideals[index],x2:right+10,y2:at}))node.connector.setAttribute(key,value);
   const transform='translate('+(right+10)+'px,'+at+'px)';
   if(animate&&node.position&&node.position!==transform&&node.label.animate)node.label.animate([{transform:node.position},{transform}],{duration:Math.min(1200,(options.moveSeconds??.8)*1000),easing:'ease-in-out'});
   node.label.style.transform=transform;node.position=transform;node.label.title=line.name+' · '+number(line.values.at(-1))+' Punkte';
  });
  box.dataset.stockSteps=String(model.steps);
 }
 function preserve(previous,root,state,options){
  const next=root.querySelector('.exp-stock-chart');if(!next)return;
  if(previous&&views.get(previous)?.identity===JSON.stringify([state.id,state.config.startCapital,state.players]))next.replaceWith(previous);
  update(root.querySelector('.exp-stock-chart'),state,options);
 }
 function resize(box){const view=views.get(box);if(view)draw(box,view);}
 window.KCStockChart=Object.freeze({series,scale,endpoints,update,preserve,resize});
})();

/* Canonical physical throws. Numeric zero is a through throw; legacy readers
 * below deliberately retain their old zero interpretation for untyped records. */
(()=>{
 function physical(raw,kind){
  kind=String(kind||'').toLowerCase();
  if(kind==='miss')kind='durchgeworfen';
  if(kind==='nine')kind='9er';
  const n=Number(raw);
  if(kind==='gosse'||kind==='durchgeworfen'||kind==='vorbei')return {kind,pins:0};
  if(kind==='kranz'||!kind&&n===12)return {kind:'kranz',pins:8};
  if(kind==='9er'||n===9)return {kind:'9er',pins:9};
  if(!Number.isInteger(n)||n<0||n>8)throw Error('Ungültiger tatsächlicher Wurf');
  return {kind:n===0?'durchgeworfen':'pins',pins:n};
 }
 function penalty(roll){return ['gosse','9er','kranz','durchgeworfen'].includes(roll.kind)?roll.kind:null;}
 function key(catalog,type){
  // Free-form penalties can contain throw names without becoming game rules.
  catalog=catalog.filter(item=>!item.bookingTarget);
  const match=x=>{const l=String(x.label||'').toLowerCase();return type==='gosse'?/gosse|pudel/.test(l)&&!/könig|koenig/.test(l):type==='9er'?/9er|neuner/.test(l):type==='kranz'?/kranz/.test(l):/durchgeworfen|durchwurf/.test(l);};
  return catalog.find(match)?.key||(type!=='gosse'?catalog.find(x=>/9er|kranz|durchgeworfen/i.test(x.label))?.key:null)||null;
 }
 function stats(roll){return {gutters:+(roll.kind==='gosse'),nines:+(roll.kind==='9er'),wreaths:+(roll.kind==='kranz'),throws:1,pins:roll.pins,...(roll.kind==='vorbei'?{notThrough:true}:{})};}
 window.KCThrows=Object.freeze({physical,penalty,key,stats});
})();
/* Physical bowling statistics, independent of game scores and financial penalties. */
(()=>{
 const keys=['gutters','nines','wreaths','throws','pins'];
 const labels={gutters:'Gossen',nines:'9er',wreaths:'Kränze',throws:'Würfe',pins:'Pins'};
 const empty=()=>Object.fromEntries(keys.map(k=>[k,0]));
 const count=(value,k)=>Number.isSafeInteger(value?.[k])?Math.max(0,value[k]):0;
 const normalize=value=>Object.fromEntries(keys.map(k=>[k,count(value,k)]));
 function roll(raw,kind){
  kind=String(kind||'').toLowerCase();
  if(raw==null&&!kind)return empty();
  const n=Number(raw),wreath=kind==='kranz'||(!kind&&n===12),gutter=kind==='gosse'||(!kind&&n===0),nine=!wreath&&!gutter&&!['miss','durchgeworfen'].includes(kind)&&(kind==='9er'||n===9);
  return {gutters:+gutter,nines:+nine,wreaths:+wreath,throws:1,pins:wreath?8:gutter||kind==='miss'||kind==='durchgeworfen'?0:nine?9:Number.isInteger(n)&&n>=0&&n<=9?n:0,...(kind==='vorbei'?{notThrough:true}:{})};
 }
 function session(key,s){const v=key==='tannenbaum'&&s?.closedRound?.state?s.closedRound.state:s;return v?.id||v?.startedAt||'';}
 const teamThrowGames=new Set(['tannenbaum','darts','tor']);
 function hasUnassignedTeamThrows(key,game,evening){
  return teamThrowGames.has(key)&&(!game?.eveningStartedAt||!evening||game.eveningStartedAt===evening)
   &&entries(key,game).some(([,stats,name])=>stats.throws&&!name);
 }
 // IDs are stable under correction and undo, independent of scoring and penalty receipts.
 function entries(key,s,legacy=false){
  if(!s)return [];
  const prefix=JSON.stringify([key,session(key,s)])+'|',out=[];
  const push=(id,raw,kind,name,physical)=>out.push([prefix+id,physical?KCThrows.stats(physical):roll(raw,kind),name||'']);
  const cells=(rows,convert)=>{for(const [name,row] of Object.entries(rows||{}))for(const [i,x] of row.entries())if(x!=null){const [raw,kind]=convert(x,name,i);push(JSON.stringify([name,i]),raw,kind,name);}};
  const list=(rows,convert)=>{for(const [i,x] of (rows||[]).entries()){const v=convert(x);if(v)push(x.id||String(i),v[0],v[1],x.thrower||x.name,x.physicalThrow);}};
  if(key==='lotterie')cells(s.throws,(x,name,i)=>{const meta=legacy?null:s.throwMeta?.[name]?.[i];return [meta?.physicalThrow?.pins??meta?.rawValue??x,meta?.physicalThrow?.kind??meta?.penaltyType];});
  else if(['haushoch','haustief','plusminus'].includes(key))cells(s.rows,x=>x.physicalThrow?[x.physicalThrow.pins,x.physicalThrow.kind]:[x.rawPins??x.value,x.isGosse?'gosse':undefined]);
  else if(key==='mensch')cells(s.throws,x=>[x.physicalThrow?.pins??x.rawPins??x.pins,x.physicalThrow?.kind]);
  else if(key==='tiberius')list(s.throws,x=>[x.rawValue??x.value,x.rawValue==='durchgeworfen'?'durchgeworfen':undefined]);
  else if(key==='fuchsjagd')list(s.throws,x=>!legacy&&x.skipped?null:[x.rawPins??x.pins]);
  else if(key==='sichern')list(s.throwHistory,x=>x.saved?null:[x.rawPins??x.pins]);
  else if(key==='tor')list(s.history,x=>[x.pins,x.kind]);
  else if(key==='tannenbaum')list(((s.closedRound?.state||s).history||[]).slice().reverse(),x=>x.type==='manual-restore'?null:[x.number,x.specialType||(x.type==='penalty-gosse'?'gosse':undefined)]);
  else if(key==='darts'){
   // Finished rounds contain snapshots of exactly their own throws. Reopening
   // a round moves it back into roundThrows without creating any new rolls.
   const rounds=[...(s.history||[]).slice().reverse().map(x=>x.undoSnapshot?.roundThrows),s.roundThrows];
   for(const [r,round] of rounds.entries())for(const [team,rows] of Object.entries(round||{}))for(const [i,x] of rows.entries())push(JSON.stringify([r,team,x.createdAt||'',x.order??i]),Number(x.hit),['kranz','gosse','9er','miss'].includes(x.hit)?x.hit:undefined,x.thrower,x.physicalThrow);
  }else list(s.history,x=>(key==='sechstage'?!!x.kind:x.action==='throw')?[x.pins,x.kind]:null);
  return out;
 }
 const throws=(key,s)=>entries(key,s).map(x=>x[1]);
 function manual(root){
  return (root.penaltyStatsLog||[]).filter(x=>x.eveningCounterManual&&x.id&&(!x.eveningStartedAt||x.eveningStartedAt===root.currentEveningStartedAt)).map(x=>['manual|'+x.id,roll(null,x.type),x.thrower||'']);
 }
 function allEntries(root,gameKeys){return [...gameKeys.flatMap(key=>entries(key,root[key+'State'])),...manual(root)];}
 function exclude(root,gameKeys,selected=keys){
  const ids=allEntries(root,gameKeys).map(x=>x[0]),out={...root.eveningCounterExcluded};
  for(const key of selected)out[key]=ids.slice();
  return out;
 }
 const categories={pins:'Pins',gutters:'Gossen',nines:'9er',wreaths:'Kränze',throughs:'Durchgeworfen',throws:'Würfe insgesamt'};
 const directions={linear:{'to right':'Nach rechts','to left':'Nach links','to bottom':'Nach unten','to top':'Nach oben','to bottom right':'Nach rechts unten','to bottom left':'Nach links unten','to top right':'Nach rechts oben','to top left':'Nach links oben'},radial:{center:'Mitte','top left':'Oben links','top right':'Oben rechts','bottom left':'Unten links','bottom right':'Unten rechts'}};
 const color=(value,fallback='#f4c66a')=>/^#[0-9a-f]{6}$/i.test(value||'')?value:fallback;
 const crownTemplates={first:'👑 {spieler} übernimmt die Gossenkrone!',shared:'👑 {spieler} teilen sich die Gossenkrone!',change:'👑 {spieler} übernimmt die Gossenkrone von {vorher}!',sole:'👑 {spieler} übernimmt alleine die Gossenkrone!'};
 function gradient(value){
  const mode=Object.prototype.hasOwnProperty.call(directions,value?.mode)?value.mode:'solid';
  return mode==='solid'?null:{mode,direction:Object.prototype.hasOwnProperty.call(directions[mode],value.direction)?value.direction:Object.keys(directions[mode])[0],second:color(value.second,'#ffffff'),third:value.third?color(value.third):null};
 }
 function toastStyle(primary,settings){
  const first=color(primary),g=gradient(settings);
  const colors=g?[first,g.second,...(g.third?[g.third]:[])]:[first];
  const luminance=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
  const values=colors.map(luminance),light=values.every(n=>n>=.179),mixed=!light&&values.some(n=>n>=.179);
  const background=g?(g.mode==='linear'?'linear-gradient('+g.direction+',':'radial-gradient(at '+g.direction+',')+colors.join(',')+')':first;
  return {background:mixed?'linear-gradient(#000a,#000a),'+background:background,foreground:light?'#000':'#fff'};
 }
 function milestoneSettings(value){
  const common=(v,defaultText)=>({enabled:v?.enabled===true,text:String(v?.text??defaultText).slice(0,200),color:color(v?.color),gradient:gradient(v?.gradient),seconds:Math.max(1,Math.min(30,Math.round(Number(v?.seconds)||4)))});
  const ids=new Set(),crown=value?.crown;
  return {items:(Array.isArray(value?.items)?value.items:[]).map((v,i)=>{
   let id=String(v?.id||'milestone-'+i);while(ids.has(id))id+='-';ids.add(id);
   const category=Object.prototype.hasOwnProperty.call(categories,v?.category)?v.category:'pins';
   const target=Math.max(1,Math.min(Number.MAX_SAFE_INTEGER,Math.floor(Number(v?.target??v?.pins)||1)));
   return {...common(v,'Meilenstein erreicht!'),id,category,target,pins:target,mode:v?.mode==='exact'?'exact':'cross'};
  }),repeated:common(value?.repeated,'🥃 Schnapszahl!'),
  crown:{...common(crown,''),templates:Object.fromEntries(Object.entries(crownTemplates).map(([k,v])=>[k,String(crown?.templates?.[k]??v).slice(0,200)]))}};
 }
 function milestoneHits(config,seen,before,after){
  const migrated=new Set([...seen].map(id=>id.replace(/^(custom:.*):[0-9]+$/,'$1')));
  const hits=config.items.filter(v=>{
   const prior=count(before,v.category),next=count(after,v.category);
   return v.enabled&&prior<v.target&&(v.mode==='exact'?next===v.target:next>=v.target)&&!migrated.has('custom:'+v.id);
  }).map(v=>[v,'custom:'+v.id]);
  if(config.repeated.enabled&&after.pins>before.pins&&/^([1-9])\1+$/.test(String(after.pins)))hits.push([config.repeated,'repeated:'+after.pins]);
  return hits.filter(([,id])=>!seen.has(id));
 }
 function needsThrower(root,pins){
  const total=normalize(root.eveningCounters);
  return pins>0&&milestoneHits(milestoneSettings(root.dashboardSettings?.milestoneToasts),new Set(root.eveningMilestones?.seen||[]),total,{...total,pins:total.pins+pins}).length>0;
 }
 function crownLeaders(value){
  const rows=value?.rows||[];
  const max=Math.max(0,...rows.map(row=>count(row,'gutters')));
  return max?rows.filter(row=>row.gutters===max).map(row=>row.name).sort():[];
 }
 function crownEvent(previous,next,config){
  if(!config.enabled||!next.length||JSON.stringify(previous)===JSON.stringify(next))return;
  const list=names=>names.length>1?names.slice(0,-1).join(', ')+' und '+names.at(-1):names[0]||'';
  const kind=next.length>1?'shared':previous.length>1?'sole':previous.length?'change':'first';
  return {...config,text:config.templates[kind].replace(/\{(spieler|vorher)\}/g,(_,key)=>list(key==='spieler'?next:previous))};
 }
 function houseValue(mode,row,settings){
  if(!row||row.length!==3||!row.every(Boolean))return null;
  const values=row.map(t=>{
   if(Number.isFinite(t.gameValue))return t.gameValue;
   if(t.physicalThrow?.kind==='durchgeworfen')return 0;
   if(t.isGosse||!t.physicalThrow&&Number(t.value)===0)return mode==='hoch'?0:9;
   if(t.physicalThrow?.kind==='9er')return 9;
   if(Number(t.value)===12)return Number(t.kranzValue??settings?.kranz??(mode==='hoch'?12:0));
   if(Number(t.value)===9)return Number(settings?.neun??(mode==='hoch'?9:0));
   return Number(t.value);
  });
  return Number.isFinite(values[0])&&values.every(v=>v===values[0])?values.join(''):null;
 }
 function eveningTotals(root){
  const personal=root.personalThrows?.throughs;
  const throughs=personal?.total??root.eveningCounters?.throughs??Object.values(personal?.counts||{}).reduce((sum,n)=>sum+n,0);
  return {...normalize(root.eveningCounters),throughs};
 }
 function milestones(before,after,gameKeys,result){
  const old=before.eveningMilestones||{},same=before.currentEveningStartedAt===after.currentEveningStartedAt;
  const journal={seen:same?(old.seen||[]).slice():[],events:same?(old.events||[]).slice():[],serial:same?old.serial||0:0};
  if(before.eveningMilestones||after.dashboardSettings?.milestoneToasts)after.eveningMilestones=journal;
  if(!same||!after.currentEveningStartedAt)return;
  const prior=eveningTotals(before),input=eveningTotals({...before,eveningCounters:after.eveningCounters??before.eveningCounters});
  const config=milestoneSettings(after.dashboardSettings?.milestoneToasts),seen=new Set(journal.seen);
  const existing=new Set(allEntries(before,gameKeys).map(x=>x[0]));
  const fresh=allEntries(after,gameKeys).filter(([id])=>!existing.has(id));
  if(!fresh.length)return;
  const append=(settings,id,name,extra={})=>{
   if(seen.has(id))return;
   seen.add(id);
   journal.events.push({id,name,text:settings.text,color:settings.color,gradient:settings.gradient,seconds:settings.seconds,at:Date.now(),...extra});
  };
  const metrics=[...keys,'throughs'],relevant=Object.fromEntries(metrics.map(k=>[k,
   prior[k]===input[k]&&result[k]===prior[k]+fresh.reduce((n,[,stats])=>n+(k==='throughs'?+isThrough(stats):stats[k]),0)]));
  let total=prior;
  for(const [,stats,name] of fresh){
   const next=Object.fromEntries(metrics.map(k=>[k,total[k]+(relevant[k]?(k==='throughs'?+isThrough(stats):stats[k]):0)]));
   for(const [settings,id] of milestoneHits(config,seen,total,next)){
    const category=settings.category||'pins';
    append(settings,id,name,{category,value:next[category],pins:next.pins});
   }
   total=next;
  }
  const corrected=after.personalThrows?.correctionId!==before.personalThrows?.correctionId;
  if(!corrected&&fresh.some(([,stats,name])=>stats.gutters&&name)){
   const previous=crownLeaders(before.personalThrows),next=crownLeaders(after.personalThrows);
   const event=crownEvent(previous,next,config.crown);
   if(event)append(event,'crown:'+(++journal.serial),next.length===1?next[0]:'');
  }
  const freshIds=new Set(fresh.map(([id])=>id));
  for(const mode of ['hoch','tief']){
   const key='haus'+mode,s=after[key+'State'],old=before[key+'State'],settings=after.hausnummerSettings?.[mode];
   if(!s||session(key,s)!==session(key,old))continue;
   for(const [id,,name] of entries(key,s)){
    if(!freshIds.has(id))continue;
    const value=houseValue(mode,s.rows[name],settings);
    if(value===null||houseValue(mode,old?.rows?.[name],settings)!==null)continue;
    append({...config.repeated,text:'🥃 Schnapszahl!',color:settings?.schnapsColor||'#a82fc1',gradient:settings?.schnapsGradient??config.repeated.gradient},
     'house:'+JSON.stringify([key,session(key,s),name]),name,{detail:(mode==='hoch'?'Hohe':'Tiefe')+' Hausnummer · '+value});
   }
  }
  journal.seen=[...seen];journal.events=journal.events.slice(-100);
  if(journal.seen.length)after.eveningMilestones=journal;
 }
 // Personal counters use the same physical entries, never penalty recipients.
 const isThrough=stats=>!stats.notThrough&&stats.throws===1&&stats.pins===0&&stats.gutters===0&&stats.nines===0&&stats.wreaths===0;
 function personalTransition(before,after,gameKeys){
  if((before.currentEveningStartedAt&&before.currentEveningStartedAt!==after.currentEveningStartedAt)||(before.eveningResetOp!==after.eveningResetOp&&after.eveningResetOp)){
   after.personalThrows={schema:1,partial:false,rows:[],excluded:[],throughs:{schema:1,counts:{},excluded:[],since:'V338'}};return;
  }
  const corrected=after.personalThrows?.correctionId&&after.personalThrows.correctionId!==before.personalThrows?.correctionId;
  const previous=corrected?after.personalThrows:before.personalThrows, totals=new Map((previous?.rows||[]).map(r=>[r.name,normalize(r)]));
  const excluded=new Set(previous?.excluded||(!previous?allEntries(before,gameKeys).map(r=>r[0]):[]));
  // The added metric starts with future actions; existing evenings are never reconstructed.
  const throughs=previous?.throughs,throughCounts={...throughs?.counts},throughExcluded=new Set(throughs?.excluded??allEntries(before,gameKeys).filter(([,s])=>isThrough(s)).map(([id])=>id));
  const roster=new Set([...(before.persons||[]),...(after.persons||[])].filter(p=>!p.isDrinksOnly).map(p=>p.name));
  const remaining=new Set();
  function add(rows,sign){
   for(const [id,stats,name] of rows){
    if(!name||!roster.has(name)||excluded.has(id))continue;
    const row=totals.get(name)||empty();
    for(const k of keys)row[k]+=sign*stats[k];
    if(!throughExcluded.has(id)&&isThrough(stats))throughCounts[name]=(throughCounts[name]||0)+sign;
    totals.set(name,row);
   }
  }
  for(const key of gameKeys){
   const a=before[key+'State'],b=after[key+'State'],old=session(key,a),next=session(key,b),rows=entries(key,b);
   for(const [id] of rows)remaining.add(id);
   if(!b||old&&!next||!next&&!b.active&&!b.finished&&!b.closedRound&&!rows.length)continue;
   if(old===next)add(entries(key,a),-1);
   add(rows,1);
  }
  const m=manual(after);add(manual(before),-1);add(m,1);for(const [id] of m)remaining.add(id);
  const unassigned=new Set(previous?.unassigned||[]);
  for(const key of teamThrowGames){
   const a=before[key+'State'],b=after[key+'State'];
   for(const [id,,name] of entries(key,b))if(!name)unassigned.add(id);
   if(session(key,a)===session(key,b)){
    const present=new Set(entries(key,b).map(([id])=>id));
    for(const [id,,name] of entries(key,a))if(!name&&!present.has(id))unassigned.delete(id);
   }
  }
  after.personalThrows={...previous,schema:1,partial:previous?.partial??true,unassigned:[...unassigned],rows:[...totals].filter(([,r])=>r.throws>0).map(([name,r])=>({name,...normalize(r)})),excluded:[...excluded].filter(id=>remaining.has(id)),throughs:{schema:1,since:throughs?.since||'V338',counts:Object.fromEntries(Object.entries(throughCounts).map(([name,n])=>[name,Math.max(0,n)])),excluded:[...throughExcluded].filter(id=>remaining.has(id))}};
 }
 function personalArchive(value){return value?.schema===1?{schema:1,partial:!!value.partial,...(value.unassigned?.length?{unassignedCount:value.unassigned.length}:{}),rows:value.rows||[],...(value.throughs?{throughs:{schema:1,since:value.throughs.since,counts:{...value.throughs.counts}}}:{})}:null;}
 function transition(before,after,gameKeys){
  personalTransition(before,after,gameKeys);
  if(before.eveningResetOp!==after.eveningResetOp&&after.eveningResetOp){after.eveningCounterExcluded={};after.eveningMilestones={seen:before.currentEveningStartedAt===after.currentEveningStartedAt?before.eveningMilestones?.seen||[]:[],events:[],serial:before.eveningMilestones?.serial||0};return empty();}
  const out=normalize(after.eveningCounters??before.eveningCounters);
  const excluded=after.eveningCounterExcluded??before.eveningCounterExcluded??(!before.eveningCounters?exclude(before,gameKeys):{}),skip=Object.fromEntries(keys.map(k=>[k,new Set(excluded[k]||[])])),remaining=new Set();
  const throughEntries=new Map();
  const add=(rows,sign)=>{for(const [id,stats] of rows){
   for(const k of keys)if(!skip[k].has(id))out[k]+=sign*stats[k];
   if(isThrough(stats))throughEntries.set(id,(throughEntries.get(id)||0)+sign);
  }};
  for(const key of gameKeys){
   const a=before[key+'State'],b=after[key+'State'];
   const old=session(key,a),next=session(key,b),newRows=entries(key,b);
   for(const [id] of newRows)remaining.add(id);
   if(!b||old&&!next||!next&&!b.active&&!b.finished&&!b.closedRound&&!newRows.length)continue;
   // A reset or new game never erases throws already made that evening.
   // Only corrections/undo inside the same game reverse contributions.
   if(old===next)add(entries(key,a),-1);
   add(newRows,1);
  }
  const newManual=manual(after);
  add(manual(before),-1);add(newManual,1);
  for(const [id] of newManual)remaining.add(id);
  after.eveningCounterExcluded=Object.fromEntries(keys.filter(k=>skip[k].size).map(k=>[k,[...skip[k]].filter(id=>remaining.has(id))]).filter(([,ids])=>ids.length));
  const previous=before.currentEveningStartedAt===after.currentEveningStartedAt?eveningTotals(before).throughs:0;
  const throughs=Math.max(0,previous+[...throughEntries.values()].reduce((sum,n)=>sum+n,0));
  const result=normalize(out);
  // Keep the five original scoreboard counters compatible with prior readers.
  if(throughs||before.personalThrows?.throughs?.total!=null||before.eveningCounters?.throughs!=null)after.personalThrows.throughs.total=throughs;
  milestones(before,after,gameKeys,{...result,throughs});
  return result;
 }
 window.KCEveningCounters=Object.freeze({keys,labels,empty,normalize,roll,throws,entries,exclude,transition,milestoneSettings,categories,directions,toastStyle,crownLeaders,houseValue,needsThrower,personalArchive,isThrough,hasUnassignedTeamThrows});
})();

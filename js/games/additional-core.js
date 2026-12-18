/* V356 rules. Physical throws, replay, and booking are owned by KCExtraGames. */
(()=>{
 const keys=['platteputzen','kuhstall','ansagen'];
 const titles={platteputzen:'Platte putzen',kuhstall:'Kühe melken',ansagen:'Ansagen'};
 const icons={platteputzen:'🍽️',kuhstall:'🐄',ansagen:'🎯'};
 const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
 const sum=numbers=>numbers.reduce((a,b)=>a+b,0);
 const groupsBy=(ids,score,descending=false)=>[...new Set(ids.map(score))].sort((a,b)=>descending?b-a:a-b).map(n=>ids.filter(id=>score(id)===n));
 function defaults(key){
  const base={kranzMode:'fixed',kranzValue:8,loserRanks:[1,2,3],valuation:'rank',unitCents:10,tiebreak:false};
  if(key==='platteputzen')return {...base,mode:'solo',startNumbers:[5,6,7],throwsPerRound:2,rounds:10,limited:true,wreathJoker:true,gutter:'add'};
  if(key==='kuhstall')return {...base,cowCount:3,cowNumbers:[1,2,3,4,5,5,6,7,8],maxThrows:30,bonus:10,nineJoker:false,wreathJoker:false,loserRanks:[1]};
  return {...base,rounds:3,throwsPerRound:3,gutter:'0'};
 }
 const numberList=(list,min,max,count)=>Array.isArray(list)&&list.length>0&&list.length<=count&&list.every(n=>int(n,min,max));
 function validSettings(key,c){
  if(!(key==='ansagen'?['fixed','choose']:['fixed']).includes(c.kranzMode)||!int(c.kranzValue,key==='ansagen'?0:1,99)||!int(c.unitCents,0,10000)||key!=='kuhstall'&&typeof c.tiebreak!=='boolean')return false;
  if(!(key==='kuhstall'?['rank','drinks','unit']:key==='platteputzen'?['rank','unit','value']:['rank','unit']).includes(c.valuation))return false;
  if(key==='kuhstall')return int(c.cowCount,1,6)&&numberList(c.cowNumbers,1,9,24)&&int(c.maxThrows,1,100)&&int(c.bonus,0,1000)&&typeof c.wreathJoker==='boolean'&&typeof c.nineJoker==='boolean';
  if(!int(c.rounds,1,20)||!int(c.throwsPerRound,1,6))return false;
  if(key==='platteputzen')return ['solo','pairs'].includes(c.mode)&&numberList(c.startNumbers,1,99,16)&&new Set(c.startNumbers).size===c.startNumbers.length&&typeof c.limited==='boolean'&&typeof c.wreathJoker==='boolean'&&['none','9','add'].includes(c.gutter);
  return ['0','9','choose'].includes(c.gutter);
 }
 const entries=s=>s.teams||s.players.map(id=>({id,players:[id]}));
 const activeIds=s=>s.tie?.ids||entries(s).map(t=>t.id);
 const currentEntry=s=>entries(s).find(t=>t.id===activeIds(s)[s.index]);
 function current(s){
  const t=currentEntry(s);return t?.players[(s.gameKey==='platteputzen'?s.plates[t.id].throws:t.turn||0)%t.players.length]||'';
 }
 const remaining=s=>sum(s.cows.map(c=>sum(c.numbers)));
 function setup(s,req,ctx,teamRoster){
  s.pending=null;
  if(!ctx.replay&&s.gameKey!=='kuhstall')s.config.tiebreak=false;
  if(s.gameKey==='kuhstall'){
   teamRoster(s,req,ctx);s.cows=Array.from({length:s.config.cowCount},()=>({numbers:s.config.cowNumbers.slice()}));s.totalMilk=remaining(s);
  }else if(s.gameKey==='platteputzen'){
   if(!ctx.replay)s.config.gutter='add';
   if(s.config.mode==='pairs')teamRoster(s,req,ctx);
   s.plates=Object.fromEntries(entries(s).map(({id})=>[id,{numbers:s.config.startNumbers.slice(),throws:0}]));
   for(const {id} of entries(s))s.scores[id]=s.config.startNumbers.length;
  }else s.forecasts=Object.fromEntries(s.players.map(n=>[n,{target:null,values:[],total:0}]));
 }
 const forecastLimit=c=>Math.max(9,c.kranzMode==='choose'?12:c.kranzValue)*c.throwsPerRound;
 function fields(s,req){
  if(req.action==='choose'){
   const choice=s.pending?.options.find(o=>o.value===req.value&&(o.cow??null)===(req.cow??null));
   if(!choice)throw Error('Eine verfügbare Auswahl treffen.');
   return {...choice,...(s.gameKey==='kuhstall'?{milkShootout:true}:{})};
  }
  if(req.action==='announce'&&s.gameKey==='ansagen'){
   const forecast=s.forecasts[current(s)],limit=forecastLimit(s.config);
   if(forecast.values.length||!int(req.target,0,limit))throw Error('Vor dem ersten Wurf eine gültige Ansage bestätigen.');
   return {target:req.target};
  }
  if(req.action!=='throw'||s.pending)throw Error('Zuerst die ausstehende Auswahl abschließen.');
  if(s.gameKey==='ansagen'&&s.forecasts[current(s)].target===null)throw Error('Vor dem Wurf die Ansage bestätigen.');
  if(!['pins','gosse','miss','kranz'].includes(req.kind)||req.kind==='pins'&&!int(req.pins,1,9))throw Error('Ungültiger tatsächlicher Wurf.');
  const kranzValue=s.gameKey==='ansagen'&&req.kind==='kranz'?
   (s.config.kranzMode==='choose'?window.KCKranzPolicy.resolve({mode:'choose'},req.kranzValue,undefined,'ansagen'):s.config.kranzValue):undefined;
  return {kind:req.kind,pins:req.kind==='pins'?req.pins:req.kind==='kranz'?8:0,...(kranzValue===undefined?{}:{kranzValue}),...(s.gameKey==='kuhstall'?{milkShootout:true}:{})};
 }
 function booking(s,name,cents,reason){
  return {id:'indcharge_'+s.id+'_finish_'+s.players.indexOf(name),personName:name,amountCents:cents,reason:titles[s.gameKey]+' · '+reason,gameKey:s.gameKey,gameId:s.id,eveningStartedAt:s.eveningStartedAt,onTop:s.onTop};
 }
 function finish(s,groups,ranked){
  ranked(s,groups);
  if(!['unit','value'].includes(s.config.valuation))return;
  s.loserGroups=[];
  if(s.gameKey==='kuhstall'){
   const points=remaining(s),team=s.teams.find(t=>t.id===groups[1]?.[0]),total=points*s.config.unitCents;
   if(!team||!total)return;
   s.bookings=team.players.map((n,i)=>booking(s,n,Math.floor(total/team.players.length)+(i<total%team.players.length?1:0),points+' offene Milchpunkte × '+s.config.unitCents+' Cent je Punkt')).filter(b=>b.amountCents>0);
  }else{
   const isPlate=s.gameKey==='platteputzen';
   const byValue=s.config.valuation==='value';
   s.bookings=entries(s).flatMap(t=>{
    const units=byValue?sum(s.plates[t.id].numbers):(s.regularScores||s.scores)[t.id];
    const reason=byValue?units+' Punkte auf der Platte':isPlate?'verbliebene Zahlen':'Striche';
    return t.players.map(n=>booking(s,n,units*s.config.unitCents,reason));
   }).filter(b=>b.amountCents>0);
  }
 }
 function tieOrFinish(s,ranked,milkShootout=false){
  const ids=activeIds(s),milk=s.gameKey==='kuhstall';
  const score=id=>s.tie&&s.gameKey==='ansagen'?s.forecasts[id].tieScore:s.scores[id];
  const groups=groupsBy(ids,score,milk);
  if(s.tie){finish(s,[...groups,...s.tie.trailing.map(g=>g.names)],ranked);return;}
  if(milk&&milkShootout&&s.config.valuation==='rank'&&groups.length===1){
   s.tie={ids:groups[0],shootout:true,points:[],round:1};s.phase='tiebreak';s.index=0;
   return;
  }
  if((!milk||!milkShootout)&&s.config.tiebreak&&groups[0].length>1&&(!milk||remaining(s)>0)){
   s.regularScores={...s.scores};s.tie={ids:groups[0],trailing:groups.slice(1).map(names=>({names}))};s.index=0;s.phase='tiebreak';s.round=1;
   if(s.gameKey==='platteputzen')for(const id of s.tie.ids){s.plates[id]={numbers:s.config.startNumbers.slice(),throws:0};s.scores[id]=s.config.startNumbers.length;}
   if(milk)s.tie.maxThrows=s.config.maxThrows+1;
   return;
  }
  if(milk&&groups.length===1){s.draw=true;finish(s,groups,ranked);s.winners=[];return;}
  finish(s,groups,ranked);
 }
 function plateEligible(s,id){
  const c=s.config,p=s.plates[id],limit=s.plateCutoff||((c.limited||s.tie)?c.rounds*c.throwsPerRound:Infinity);
  return p.throws<limit&&(c.gutter!=='add'||p.numbers.length>0);
 }
 function plateGosseOptions(c,numbers){
  const candidates=[...new Set([1,2,3,4,5,6,7,8,9,...c.startNumbers,...(!c.wreathJoker?[c.kranzValue]:[])])];
  const missing=candidates.filter(n=>!numbers.includes(n)).sort((a,b)=>a-b);
  if(missing.length)return missing.map(value=>({value}));
  for(let value=10;value<=99;value++)if(!numbers.includes(value))return [{value}];
  return [];
 }
 function plate(s,e,ranked){
  const id=currentEntry(s).id,p=s.plates[id],c=s.config;
  let value=e.value;
  if(e.action==='throw'){
   if(e.kind==='kranz'&&c.wreathJoker){
    if(p.numbers.length){s.pending={options:p.numbers.map(value=>({value}))};return;}
   }else if(e.kind==='gosse'&&c.gutter==='add'){
    const options=plateGosseOptions(c,p.numbers);
    if(options.length){s.pending={kind:'plate-gosse',options};return;}
   }else value=e.kind==='pins'?e.pins:e.kind==='kranz'?c.kranzValue:e.kind==='gosse'&&c.gutter==='9'?9:undefined;
  }
  s.pending=null;
  if(value!==undefined){
   const index=p.numbers.indexOf(value);
   if(index>=0)p.numbers.splice(index,1);else p.numbers.push(value);
   e.plateChange={id,value,removed:index>=0};
  }
  p.throws++;s.scores[id]=p.numbers.length;
  if(!p.numbers.length&&!s.plateCutoff){
   s.plateCutoff=c.gutter==='add'?Math.ceil(p.throws/c.throwsPerRound)*c.throwsPerRound:p.throws;
  }
  const ids=activeIds(s);
  for(let offset=1;offset<=ids.length;offset++){
   const index=(s.index+offset)%ids.length,next=s.plates[ids[index]];
   if(plateEligible(s,ids[index])){s.index=index;s.round=1+Math.floor(next.throws/c.throwsPerRound);return;}
  }
  s.plateCutoff=null;tieOrFinish(s,ranked);
 }
 function milk(s,e,ranked){
  const t=currentEntry(s),c=s.config;
  if(s.tie?.shootout){
   const points=e.kind==='kranz'?c.kranzValue:e.pins;
   s.tie.points.push(points);t.turn++;t.throws++;
   if(s.tie.points.length===1){s.index=1;return;}
   if(s.tie.points[0]!==s.tie.points[1]){
    const groups=groupsBy(s.tie.ids,id=>s.tie.points[s.tie.ids.indexOf(id)],true);
    finish(s,groups,ranked);
   }else{s.tie.points=[];s.tie.round++;s.index=0;}
   return;
  }
  let choice=e.action==='choose'?e:null;
  if(e.action==='throw'){
   const joker=e.kind==='kranz'&&c.wreathJoker||e.kind==='pins'&&e.pins===9&&c.nineJoker;
   const value=e.kind==='pins'?e.pins:e.kind==='kranz'?c.kranzValue:0;
   const options=s.cows.flatMap(({numbers},cow)=>[...new Set(numbers)].filter(n=>joker||n===value).map(value=>({cow,value})));
   if(options.length>1){s.pending={options};return;}
   choice=options[0];
  }
  s.pending=null;
  if(choice){
   const cow=s.cows[choice.cow];cow.numbers.splice(cow.numbers.indexOf(choice.value),1);
   const milked=!cow.numbers.length,bonus=milked?c.bonus:0;s.scores[t.id]+=choice.value+bonus;
   e.milkChange={team:t.id,cow:choice.cow,value:choice.value,milked,bonus};
  }
  t.turn++;t.throws++;
  const limit=s.tie?.maxThrows||c.maxThrows,ids=activeIds(s);
  const next=ids.map((_,i)=>(s.index+i+1)%ids.length).find(i=>s.teams.find(t=>t.id===ids[i]).throws<limit);
  if(next===undefined||remaining(s)===0)tieOrFinish(s,ranked,e.milkShootout===true);
  else{s.index=next;s.round=1+Math.min(...s.teams.map(t=>t.throws));}
 }
 function forecast(s,e,ranked){
  const f=s.forecasts[e.name],c=s.config;
  if(e.action==='announce'){f.target=e.target;return;}
  if(e.action==='throw'&&e.kind==='gosse'&&c.gutter==='choose'){s.pending={options:[{value:0},{value:9}]};return;}
  s.pending=null;
  const value=e.action==='choose'?e.value:e.kind==='pins'?e.pins:e.kind==='kranz'?(e.kranzValue??c.kranzValue):e.kind==='gosse'?Number(c.gutter):0;
  f.values.push(value);f.total+=value;
  if(f.values.length<c.throwsPerRound)return;
  const difference=Math.abs(f.target-f.total);
  s.rows[e.name].push({round:s.round,target:f.target,total:f.total,difference,values:f.values.slice(),tiebreak:!!s.tie});
  if(s.tie)f.tieScore=difference;else s.scores[e.name]+=difference;
  e.forecastResult={difference};
  f.target=null;f.values=[];f.total=0;s.index++;
  if(s.index>=activeIds(s).length){s.index=0;if(s.tie||s.round>=c.rounds)tieOrFinish(s,ranked);else s.round++;}
 }
 function play(s,e,ranked){
  s.history.push(e);
  if(s.gameKey==='platteputzen')plate(s,e,ranked);
  else if(s.gameKey==='kuhstall')milk(s,e,ranked);
  else forecast(s,e,ranked);
 }
 function summary(key,c){
  if(key==='platteputzen')return c.throwsPerRound+' Würfe je Runde · Startzahlen '+c.startNumbers.join(', ')+' · '+(c.limited?'höchstens '+c.rounds+' Runden':'ohne Rundenbegrenzung');
  if(key==='kuhstall')return c.cowCount+' Kühe · '+c.maxThrows+' Würfe pro Mannschaft · '+c.bonus+' Bonuspunkte je leerer Kuh';
  return c.rounds+' Runden · '+c.throwsPerRound+' Würfe je Ansage · Kranz '+(c.kranzMode==='choose'?'frei wählbar':c.kranzValue)+' · kleinste Abweichung gewinnt';
 }
 window.KCAdditionalGames=Object.freeze({keys,titles,icons,defaults,validSettings,setup,fields,play,summary,current,currentEntry,plateEligible,remaining,forecastLimit});
})();

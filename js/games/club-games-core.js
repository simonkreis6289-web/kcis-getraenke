/* Game rules and replayable events for Abschreibung, Lottokönig, Tageskurs and Swinger Club. */
(() => {
 const titles={abschreibung:'Abschreibung',lottokoenig:'Lottokönig',tageskurs:'Tageskurs',swingerclub:'Swinger Club',hektik:'Nur keine Hektik',boesesieben:'Böse Sieben',lasvegas:'Las Vegas',duell:'Mannschafts-Duell'};
 const icons={abschreibung:'📉',lottokoenig:'🍀',tageskurs:'💶',swingerclub:'🤝',hektik:'🎳',boesesieben:'7️⃣',lasvegas:'🎰',duell:'🃏'};
 const keys=Object.keys(titles),pins=Array.from({length:9},(_,i)=>i+1);
 const physical=key=>key==='tageskurs'||key==='swingerclub'||key==='hektik'||key==='duell';
 const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
 const selfPins=c=>c.selfPins??[6];
 const defaults=key=>{
  if(key==='duell')return {rounds:1,redraw:false,clearStrikes:3,valuation:'rank',strichCents:10,bothTeams:false,roundUp:false};
  if(key==='hektik')return {rounds:4,pinTie:false,valuation:'rank',strichCents:10};
  if(key==='boesesieben')return {kranzMode:'fixed',kranzValue:8,valuation:'rank',pointCents:10};
  if(key==='lasvegas')return {rounds:6,kranzMode:'fixed',kranzValue:8};
  if(key==='abschreibung')return {startPoints:100,lastPlace:4,valuation:'place',placeCents:50,pinCents:10,divisor:1,woodRequired:false,selfPins:[6],kranzMode:'choose',kranzValue:8};
  if(key==='lottokoenig')return {kranzMode:'fixed',kranzValue:8,lottoEarlyStop:true,lottoGoal:'highestOr49'};
  if(key==='tageskurs')return {pinCents:[10,20,30,40,50,60,70,80,90],divisor:2,rounds:1};
  return {rounds:4,throws:4,autoPairs:false};
 };
 function validSettings(key,c){
  if(!c)return false;
  const kranz=['choose','fixed'].includes(c.kranzMode)&&int(c.kranzValue,1,12);
  if(key==='duell')return int(c.rounds,1,12)&&typeof c.redraw==='boolean'&&int(c.clearStrikes,0,20)&&['rank','drinks','strikes'].includes(c.valuation)&&int(c.strichCents,0,10000)&&typeof c.bothTeams==='boolean'&&typeof c.roundUp==='boolean';
  if(key==='hektik')return int(c.rounds,1,12)&&typeof c.pinTie==='boolean'&&(c.valuation===undefined||['rank','strikes'].includes(c.valuation))&&(c.strichCents===undefined?c.valuation!=='strikes':int(c.strichCents,0,10000));
  if(key==='boesesieben')return kranz&&['rank','difference'].includes(c.valuation)&&int(c.pointCents,0,10000);
  if(key==='lasvegas')return kranz&&int(c.rounds,1,12);
  if(key==='abschreibung')return kranz&&int(c.startPoints,1,300)&&int(c.lastPlace,2,16)&&int(c.placeCents,0,10000)&&typeof c.woodRequired==='boolean'&&
   (c.valuation===undefined||['place','pins'].includes(c.valuation))&&
   (c.pinCents===undefined?c.valuation!=='pins':int(c.pinCents,0,10000))&&
   (c.divisor===undefined?c.valuation!=='pins':Number.isFinite(c.divisor)&&c.divisor>=1)&&
   (c.selfPins===undefined||Array.isArray(c.selfPins)&&c.selfPins.length<=pins.length&&
    new Set(c.selfPins).size===c.selfPins.length&&c.selfPins.every(n=>pins.includes(n)));
  if(key==='lottokoenig')return kranz&&(c.lottoEarlyStop===undefined||typeof c.lottoEarlyStop==='boolean')&&
   (c.lottoGoal===undefined||['highestOr49','49'].includes(c.lottoGoal));
  if(key==='tageskurs')return Array.isArray(c.pinCents)&&c.pinCents.length===9&&pins.every(n=>int(c.pinCents[n-1],0,10000))&&int(c.divisor,1,100)&&int(c.rounds===undefined?1:c.rounds,1,12);
  return int(c.rounds,1,12)&&int(c.throws,1,12)&&(c.autoPairs===undefined||typeof c.autoPairs==='boolean');
 }
 const allNames=(teams)=>teams.flatMap(t=>t.names);
 function pairs(s,teams){
  if(!Array.isArray(teams)||teams.length!==Math.ceil(s.players.length/2)||
     teams.some(t=>!Array.isArray(t?.names)||![1,2].includes(t.names.length))||
     teams.filter(t=>t.names.length===1).length!==s.players.length%2)
   throw Error('Bitte Zweierteams bilden. Bei ungerader Spielerzahl gibt es genau ein Einzelteam.');
  const names=allNames(teams);
  if(new Set(names).size!==s.players.length||s.players.some(n=>!names.includes(n)))throw Error('Jeden Kegler genau einmal zuordnen.');
  return teams.map(t=>({names:t.names.slice(),points:0}));
 }
 // Randomize the old teams and their orientation. Link consecutive teams in
 // a cycle, treating a bye like a player. Even three players need no retries.
 function drawPairs(s,random=Math.random){
  const pool=s.pairs.map(({names})=>{
   const team=[names[0],names[1]??null];
   return random()<.5?team.reverse():team;
  });
  for(let i=pool.length-1;i>0;i--){
   const j=Math.floor(random()*(i+1));
   [pool[i],pool[j]]=[pool[j],pool[i]];
  }
  return pool.map(([first],i)=>({names:[first,pool[(i+1)%pool.length][1]].filter(n=>n!==null)}));
 }
 const duelCards=['A','K','D','B','10','9','8','7'];
 function duelRandom(seed){let n=2166136261;for(const c of String(seed))n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
 function duelLineup(s,source,round){
  const random=duelRandom(s.id+'|'+round),names=s.players.slice();
  if(!source){for(let i=names.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[names[i],names[j]]=[names[j],names[i]];}source=Array.from({length:Math.ceil(names.length/2)},(_,i)=>({names:names.slice(i*2,i*2+2)}));}
  const lineup=pairs(s,source);
  const cards=source.map((t,i)=>t.card??duelCards[i]);
  if(cards.some(c=>!duelCards.includes(c))||new Set(cards).size!==cards.length)throw Error('Jeden Kartenwert nur einem Duell zuordnen.');
  lineup.forEach((t,i)=>t.card=cards[i]);
  // A singleton gets one extra duel against a randomly selected black player.
  const singleton=lineup.find(t=>t.names.length===1),full=lineup.filter(t=>t.names.length===2);
  const teams={red:full.map(t=>t.names[0]),black:full.map(t=>t.names[1])};
  if(singleton)teams.red.push(singleton.names[0]);
  const duels=full.map((t,i)=>({id:round+'-'+i,card:t.card,red:t.names[0],black:t.names[1],strikes:{red:0,black:0},done:false}));
  if(singleton){const opponent=teams.black[Math.floor(random()*teams.black.length)];duels.push({id:round+'-'+duels.length,card:singleton.card,red:singleton.names[0],black:opponent,strikes:{red:0,black:0},done:false,extra:true});}
  return {round,teams,duels,totals:{red:0,black:0}};
 }
 function duelTurn(s){return s.duelRounds?.[s.round-1]?.duels?.[s.index];}
 function duelReset(s){s.standing=pins.slice();s.duelSide=s.index%2?'red':'black';s.duelLast=false;}
 function setup(s,req){
  switch(s.gameKey){
   case 'duell':
    s.startPairs=req.pairs?req.pairs.map(t=>({names:t.names.slice(),...(t.card?{card:t.card}:{})})):null;
    s.duelRounds=[duelLineup(s,s.startPairs,1)];s.duelTotals={red:0,black:0};s.duelDrinkLosers=[];duelReset(s);break;
   case 'hektik':
    s.standing=pins.slice();s.hektikThrows=0;s.pinTotals=Object.fromEntries(s.players.map(n=>[n,0]));s.hektikRounds=Object.fromEntries(s.players.map(n=>[n,[]]));break;
   case 'boesesieben':break;
   case 'lasvegas':
    if(s.players.length<2)throw Error('Mindestens zwei Spieler erforderlich.');
    s.startPairs=pairs(s,req.pairs||Array.from({length:Math.ceil(s.players.length/2)},(_,i)=>({names:s.players.slice(i*2,i*2+2)}))).map(t=>({names:t.names}));
    s.pairs=s.startPairs.map((t,i)=>({names:t.names,points:0,id:'pair'+i,rounds:[],wurfOffset:0}));
    s.series=[];s.roundValue=0;s.calculation=[];break;
   case 'abschreibung':
    for(const name of s.players)s.scores[name]=s.config.startPoints;
    s.eliminated=[];
    s.lastPlace=s.config.playToLast===true?2:Math.min(s.players.length,s.config.lastPlace);
    break;
   case 'lottokoenig':s.phase='numbers';s.tickets={};break;
   case 'tageskurs':break;
   case 'swingerclub':
    if(s.players.length<3)throw Error('Mindestens drei Kegler sind nötig.');
    s.startPairs=pairs(s,req.pairs||Array.from({length:Math.ceil(s.players.length/2)},(_,i)=>({names:s.players.slice(i*2,i*2+2)}))).map(t=>({names:t.names}));
    s.pairs=pairs(s,s.startPairs);s.standing=pins.slice();s.pairThrows=0;s.throwerOffset=0;s.pairRounds=[];
    break;
  }
 }
 function current(s){
  if(s.gameKey==='duell')return duelTurn(s)?.[s.duelSide]||'';
  if(s.gameKey==='lasvegas'){const t=s.pairs?.[s.index];return t?.names[t.wurfOffset%t.names.length]||'';}
  if(s.gameKey==='swingerclub'){
   const names=s.pairs?.[s.index]?.names;
   return s.phase==='pairs'||!names?'':names[(s.pairThrows+s.throwerOffset)%names.length];
  }
  return s.players[s.index]||'';
 }
 function validTicket(numbers){
  return Array.isArray(numbers)&&numbers.length===6&&numbers.every(n=>int(n,1,49))&&new Set(numbers).size===6&&new Set(numbers.map(n=>Math.floor(n/10))).size===5;
 }
 function randomTicket(random=Math.random){
  const pools=Array.from({length:5},(_,block)=>Array.from({length:block?10:9},(_,i)=>block*10+i+(block?0:1)));
  const numbers=pools.map(pool=>pool[Math.floor(random()*pool.length)]);
  const block=Math.floor(random()*5),remaining=pools[block].filter(number=>number!==numbers[block]);
  numbers.push(remaining[Math.floor(random()*remaining.length)]);
  return numbers.sort((a,b)=>a-b);
 }
 function fields(s,req){
  if(req.action==='numbers'&&s.gameKey==='lottokoenig'&&s.phase==='numbers'){
   if(!validTicket(req.numbers))throw Error('Sechs verschiedene Zahlen von 1 bis 49 wählen, mindestens eine je Zehnerblock.');
   return {numbers:req.numbers.slice().sort((a,b)=>a-b)};
  }
  if(req.action==='randomNumbers'&&s.gameKey==='lottokoenig'&&s.phase==='numbers'){
   const tickets=req.tickets;
   if(!Array.isArray(tickets)||tickets.length!==s.players.length||!Array.from(tickets).every(ticket=>validTicket(ticket?.numbers)))
    throw Error('Für jeden Tippschein werden sechs gültige Zielzahlen benötigt.');
   return {tickets:tickets.map(({numbers})=>({numbers:numbers.slice().sort((a,b)=>a-b)}))};
  }
  if(req.action==='pairs'&&s.gameKey==='swingerclub'&&s.phase==='pairs'){
   const next=pairs(s,req.pairs);
   return {pairs:next.map(t=>({names:t.names})),drawn:req.drawn===true};
  }
  if(s.phase==='numbers'||s.phase==='pairs')throw Error('Zuerst die Vorbereitung abschließen.');
  if(s.gameKey==='lasvegas'&&req.action==='secure'){if(s.series.length<2)throw Error('Zwei Pflichtwürfe erforderlich.');return {};}
  if(req.action==='next'){if(['hektik','boesesieben','lasvegas','duell'].includes(s.gameKey))throw Error('Die Wurfreihenfolge wird automatisch geführt.');return {};}
  if(req.action!=='throw')throw Error('Ungültige Spielaktion.');
  if(!physical(s.gameKey))return null;
  const board=['swingerclub','hektik','duell'].includes(s.gameKey)?s.standing:pins;
  if(['hektik','duell','swingerclub'].includes(s.gameKey)&&req.kind==='vorbei')return {kind:'vorbei',pins:0,knocked:[]};
  if(req.kind==='miss')return {kind:'miss',pins:0,knocked:[]};
  if(req.kind==='gosse')return {kind:'gosse',pins:0,knocked:[]};
  if(['swingerclub','hektik','duell'].includes(s.gameKey)&&req.kind==='kranz'){if(board.length!==9)throw Error('Kranz ist nur ins volle Bild möglich.');return {kind:'kranz',pins:8,knocked:board.filter(n=>n!==5)};}
  if(s.gameKey==='tageskurs'&&req.kind==='kranz')return {kind:'kranz',pins:pins.length,knocked:pins.slice()};
  if(req.kind!=='pins'||!Array.isArray(req.knocked)||!req.knocked.length||
     new Set(req.knocked).size!==req.knocked.length||req.knocked.some(n=>!board.includes(n)))throw Error('Bitte die gefallenen Kegel markieren oder Gosse wählen.');
  return {kind:'pins',pins:req.knocked.length,knocked:board.filter(n=>req.knocked.includes(n))};
 }
 function charge(s,name,cents,detail,roundSuffix=''){
  if(cents===0)return;
  s.bookings.push({id:'indcharge_'+s.id+'_finish_'+s.players.indexOf(name)+roundSuffix,personName:name,amountCents:cents,
   reason:titles[s.gameKey]+' · '+detail,gameKey:s.gameKey,gameId:s.id,eveningStartedAt:s.eveningStartedAt,onTop:s.onTop===true});
 }
 function finish(s){s.active=false;s.finished=true;s.readyToFinish=true;}
 function advance(s,eligible){
  do{
   s.index=(s.index+1)%s.players.length;
   if(s.index===0)s.round++;
  }while(eligible&&!eligible(s.players[s.index]));
 }
 function next(s){
  if(s.gameKey==='abschreibung')advance(s,name=>s.scores[name]>0);
  else if(s.gameKey==='swingerclub'){
   if(s.pairs[s.index].names.length===1)throw Error('Das Einzelteam hat keinen zweiten Werfer.');
   s.throwerOffset=1-s.throwerOffset;
  }
  else{
   const nextIndex=s.players.findIndex((name,index)=>index>s.index&&
    (s.gameKey!=='lottokoenig'||!s.config.lottoEarlyStop||!lottoDone(s,name)));
   if(nextIndex<0)throw Error('Den letzten Pflichtwurf der Runde zuerst abschließen.');
   if(!s.originalPlayerOrder)s.originalPlayerOrder=s.players.slice();
   [s.players[s.index],s.players[nextIndex]]=[s.players[nextIndex],s.players[s.index]];
  }
 }
 function settleRanks(s,value,winner){
  const sorted=[...new Set(s.players.map(value))].sort((a,b)=>a-b);
  const best=sorted.at(-1);
  s.winners=s.players.filter(n=>value(n)===best&&winner(n));
  const groups=sorted.filter(v=>v!==best||!s.winners.length);
  s.loserGroups=groups.slice(0,3).map((v,i)=>({rank:i+1,names:s.players.filter(n=>value(n)===v)}));
  finish(s);
 }
 function abschreibungOrder(s){
  return [...s.players.slice(s.index),...s.players.slice(0,s.index)].filter(name=>s.scores[name]>0);
 }
 function abschreibung(s,e){
  const self=e.kind==='gosse'||e.kind==='pins'&&selfPins(s.config).includes(e.pins);
  const name=self?e.name:abschreibungOrder(s).at(-1),amount=e.kind==='gosse'?(s.config.woodRequired?0:9):e.pins;
  e.target=name;e.amount=amount;e.beforePoints=s.scores[name];
  s.rows[e.name].push({amount,target:name,kind:e.kind});
  if(e.kind==='gosse'&&s.config.woodRequired)return;
  s.scores[name]=Math.max(0,s.scores[name]-amount);
  if(!s.scores[name]){
   const place=s.players.length-s.eliminated.length;
   s.eliminated.push({name,place});
   const {valuation,placeCents,pinCents,divisor}=s.config;
   if(valuation==='pins'){
    const highest=Math.max(...s.players.map(player=>s.scores[player]));
    charge(s,name,Math.round(highest*pinCents/divisor),highest+' Restpunkte × '+pinCents+' Cent ÷ '+divisor);
   }else charge(s,name,placeCents*place,'Platz '+place+' × '+placeCents+' Cent');
   if(place===s.lastPlace){s.winners=s.players.filter(n=>s.scores[n]>0);finish(s);return;}
  }
  advance(s,n=>s.scores[n]>0);
 }
 function lottoQualified(s,name){
  const ticket=s.tickets[name];
  return s.scores[name]>=49||!!(s.config.lottoEarlyStop&&s.config.lottoGoal!=='49'&&ticket?.hits.includes(ticket.numbers.at(-1)));
 }
 function lottoDone(s,name){
  return s.rows[name].length>=13||lottoQualified(s,name);
 }
 function lottoRank(s,n){
  const hits=s.tickets[n].hits.length;
  if(s.config.lottoEarlyStop)return (lottoQualified(s,n)?1000:0)+hits*16+13-s.rows[n].length;
  return lottoQualified(s,n)?1000+hits:hits*50+s.scores[n];
 }
 function lottokoenig(s,e){
  if(e.action==='numbers'){
   s.tickets[e.name]={numbers:e.numbers,hits:[]};
   s.index=(s.index+1)%s.players.length;
   if(s.index===0)s.phase='throw';
   return;
  }
  if(e.action==='randomNumbers'){
   e.tickets.forEach(({numbers},offset)=>{
    s.tickets[s.players[offset]]={numbers,hits:[]};
   });
   s.index=0;
   s.phase='throw';
   return;
  }
  s.scores[e.name]+=e.pins;
  const ticket=s.tickets[e.name],score=s.scores[e.name],hit=ticket.numbers.includes(score)&&!ticket.hits.includes(score);
  if(hit)ticket.hits.push(score);
  s.rows[e.name].push({pins:e.pins,score,hit});
  if(s.config.lottoEarlyStop){
   if(s.players.every(name=>lottoDone(s,name)))settleRanks(s,n=>lottoRank(s,n),n=>lottoQualified(s,n));
   else advance(s,name=>!lottoDone(s,name));
  }else{
   advance(s);
   if(s.round>13){s.round=13;settleRanks(s,n=>lottoRank(s,n),n=>lottoQualified(s,n));}
  }
 }
 function tageskurs(s,e){
  const standing=pins.filter(n=>!e.knocked.includes(n));
  const sum=standing.reduce((total,n)=>total+s.config.pinCents[n-1],0),amount=Math.round(sum/s.config.divisor);
  const rounds=s.config.rounds??1;
  s.rows[e.name].push({knocked:e.knocked,cents:amount});
  s.scores[e.name]+=amount;
  const detail=(rounds>1?'Runde '+s.round+' · ':'')+'Stehen gebliebene Kegel · '+sum+' Cent ÷ '+s.config.divisor;
  // Keep round one's booking ID so undo can still find bookings saved by older versions.
  charge(s,e.name,amount,detail,s.round>1?'_r'+s.round:'');
  advance(s);
  if(s.round>rounds){s.round=rounds;finish(s);}
 }
 function swingerclub(s,e){
  if(e.action==='pairs'){
   s.pairs=pairs(s,e.pairs);s.phase='throw';s.index=0;
   return;
  }
  const team=s.pairs[s.index];
  team.points+=e.pins;s.pairThrows++;s.standing=s.standing.filter(n=>!e.knocked.includes(n));
  if(!s.standing.length)s.standing=pins.slice();
  s.rows[e.name].push({pins:e.pins,round:s.round});
  if(s.pairThrows<s.config.throws)return;
  for(const name of team.names)s.scores[name]+=team.points;
  s.pairThrows=0;s.throwerOffset=0;s.standing=pins.slice();
  if(++s.index<s.pairs.length)return;
  s.pairRounds.push({round:s.round,teams:s.pairs});
  s.index=0;
  if(s.round===s.config.rounds){settleRanks(s,n=>s.scores[n],()=>true);return;}
  s.round++;
  if(!s.config.autoPairs){s.phase='pairs';return;}
  // Store the draw in the throw event. The operation ID is stable across
  // command retries. Replay consumes the recorded pairs without any draw.
  if(!e.nextPairs)e.nextPairs=drawPairs(s,duelRandom(s.id+'|'+e.id));
  s.pairs=pairs(s,e.nextPairs);s.phase='throw';
 }
 function duelSettle(s){
  const groups=s.config.redraw?s.duelRounds:[{round:0,teams:s.duelRounds[0].teams,totals:s.duelTotals}];
  const winners=new Set();
  for(const entry of groups){
   const {red,black}=entry.totals,loser=red===black?'':red>black?'red':'black',winner=loser==='red'?'black':loser==='black'?'red':'';
   if(winner)entry.teams[winner].forEach(n=>winners.add(n));
   if(loser&&s.config.valuation==='rank')s.loserGroups.push({rank:1,names:entry.teams[loser].slice(),round:entry.round,team:loser});
   if(loser&&s.config.valuation==='drinks')s.duelDrinkLosers.push({round:entry.round,side:loser,names:entry.teams[loser].slice()});
   if(s.config.valuation==='strikes')for(const side of ['red','black'])if(s.config.bothTeams||side===loser){
    let amount=entry.totals[side]*s.config.strichCents;if(s.config.roundUp)amount=Math.ceil(amount/100)*100;
    for(const n of entry.teams[side])charge(s,n,amount,entry.totals[side]+' Striche · '+(side==='red'?'Rot':'Schwarz')+(entry.round?' · Durchgang '+entry.round:''),'_r'+entry.round);
   }
  }
  s.winners=[...winners];finish(s);
 }
 function duell(s,e){
  const round=s.duelRounds[s.round-1],duel=duelTurn(s),side=s.duelSide,other=side==='red'?'black':'red';
  const penalize=(target,count)=>{duel.strikes[target]+=count;round.totals[target]+=count;s.duelTotals[target]+=count;e.strikeSide=target;e.strikeCount=count;for(const name of round.teams[target])s.scores[name]+=count;};
  e.duelId=duel.id;e.side=side;e.lastThrow=s.duelLast;
  s.rows[e.name].push({round:s.round,duelId:duel.id,pins:e.pins,kind:e.kind});
  s.standing=s.standing.filter(n=>!e.knocked.includes(n));
  let done=false;
  if(!s.standing.length){penalize(other,s.config.clearStrikes);done=true;}
  else if(s.duelLast)done=true;
  else if(!e.pins){penalize(side,s.standing.length);s.duelLast=true;}
  if(!done){s.duelSide=other;return;}
  duel.done=true;
  if(++s.index<round.duels.length){duelReset(s);return;}
  if(s.round===s.config.rounds){duelSettle(s);return;}
  s.round++;s.index=0;
  if(s.config.redraw)s.duelRounds.push(duelLineup(s,null,s.round));
  else s.duelRounds.push({round:s.round,teams:JSON.parse(JSON.stringify(round.teams)),totals:{red:0,black:0},duels:round.duels.map((d,i)=>({...d,id:s.round+'-'+i,done:false,strikes:{red:0,black:0}}))});
  duelReset(s);
 }
 function hektik(s,e){
  s.hektikThrows++;s.pinTotals[e.name]+=e.pins;
  s.rows[e.name].push({round:s.round,pins:e.pins,kind:e.kind,knocked:e.knocked});
  s.standing=s.standing.filter(n=>!e.knocked.includes(n));
  if(!s.standing.length)s.standing=pins.slice();
  if(e.pins>0&&s.hektikThrows<4)return;
  const strikes=e.pins===0?5-s.hektikThrows:0;s.scores[e.name]+=strikes;
  s.hektikRounds[e.name].push(strikes);s.hektikThrows=0;s.standing=pins.slice();
  advance(s);if(s.round>s.config.rounds){s.round=s.config.rounds;settleRanks(s,n=>-s.scores[n]*1000-(s.config.pinTie?s.pinTotals[n]:0),()=>true);if(s.config.valuation==='strikes'){s.loserGroups=[];for(const n of s.players)charge(s,n,s.scores[n]*s.config.strichCents,s.scores[n]+' Striche × '+s.config.strichCents+' Cent');}}
 }
 const sevenForbidden=value=>Number.isInteger(value)&&value<70&&(String(value).includes('7')||value%7===0);
 function sevenPath(value){
  const path=[value];while(sevenForbidden(value)){value-=8;path.push(value);}return path;
 }
 function boesesieben(s,e){
  const original=s.scores[e.name],path=sevenPath(original+e.pins);e.beforePoints=original;e.path=path;s.scores[e.name]=path.at(-1);
  s.rows[e.name].push({pins:e.pins,path});if(s.scores[e.name]>=70)s.targetReached=true;
  advance(s);if(s.index===0&&s.targetReached){s.round--;
   settleRanks(s,n=>s.scores[n],()=>true);
   if(s.config.valuation==='difference'){s.loserGroups=[];const best=Math.max(...Object.values(s.scores));for(const n of s.players)charge(s,n,(best-s.scores[n])*s.config.pointCents,(best-s.scores[n])+' Differenzpunkte');}
  }
 }
 function closeVegas(s,e,failed){
  const team=s.pairs[s.index],before=team.points;
  team.points=failed?Math.floor(before/2):before+s.roundValue;
  team.rounds.push({round:s.round,failed,series:s.series.slice(),calculation:s.calculation.slice(),value:failed?0:s.roundValue,total:team.points});
  e.roundOutcome={failed,before,after:team.points,team:team.id,calculation:s.calculation.slice(),series:s.series.slice()};
  for(const name of team.names)s.scores[name]=team.points;
  s.series=[];s.roundValue=0;s.calculation=[];
  if(++s.index<s.pairs.length)return;
  s.index=0;if(s.round===s.config.rounds){settleRanks(s,n=>s.scores[n],()=>true);return;}
  s.round++;s.pairs.sort((a,b)=>b.points-a.points);
 }
 function lasvegas(s,e){
  if(e.action==='secure'){closeVegas(s,e,false);return;}
  const team=s.pairs[s.index],prev=s.series.at(-1),value=e.pins,old=s.roundValue;
  s.series.push(value);team.wurfOffset++;s.rows[e.name].push({round:s.round,pins:value,kind:e.kind});
  if(prev===undefined){s.roundValue=value;s.calculation.push(String(value));}
  else if(Math.abs(prev-value)>1){s.calculation.push(prev+' → '+value+' · Runde verloren');closeVegas(s,e,true);return;}
  else if(prev===value){s.roundValue*=value;s.calculation.push(old+' × '+value+' = '+s.roundValue);}
  else{s.roundValue+=value;s.calculation.push(old+' + '+value+' = '+s.roundValue);}
  if(s.series.length===10)closeVegas(s,e,false);
 }
 function play(s,e){
  if(e.action==='next')next(s);
  else ({abschreibung,lottokoenig,tageskurs,swingerclub,hektik,boesesieben,lasvegas,duell})[s.gameKey](s,e);
  s.history.push(e);
 }
 function summary(key,c){
  if(key==='duell')return c.rounds+' Durchgänge · Rot gegen Schwarz · '+c.clearStrikes+' Striche beim Abräumen · '+(c.valuation==='rank'?'Verliererwertung':c.valuation==='drinks'?'Getränkestrafe':(c.strichCents/100).toFixed(2)+' € pro Strich');
  if(key==='hektik')return c.rounds+' Runden auf Abräumen · maximal vier Würfe · '+(c.pinTie?'Pins bei Gleichstand':'nur Strafstriche')+' · '+(c.valuation==='strikes'?(c.strichCents/100).toFixed(2).replace('.',',')+' € je Strich':'klassische Verliererwertung');
  if(key==='boesesieben')return 'Ziel 70 · Zahlen mit 7 oder durch 7 teilbar: −8 · '+(c.valuation==='difference'?c.pointCents+' Cent je Differenzpunkt':'Verliererwertung');
  if(key==='lasvegas')return c.rounds+' Runden · Zweierteams (bei ungerader Anzahl ein Einzelteam) · zwei bis zehn Würfe · danach sichern';
  if(key==='abschreibung'){
   const valuation=c.valuation==='pins'?'Höchste Restpunkte × '+c.pinCents+' Cent ÷ '+c.divisor:c.placeCents+' Cent × Platz';
   return c.startPoints+' Startpunkte · '+valuation+' · '+(c.playToLast===true?'bis nur ein Kegler übrig ist':'bis Platz '+c.lastPlace)+' · '+(c.woodRequired?'mit Holzpflicht':'ohne Holzpflicht');
  }
  if(key==='lottokoenig')return 'Sechs Glückszahlen · '+(c.lottoEarlyStop?'bis zu ':'')+'13 Würfe · '+
   (c.lottoEarlyStop&&c.lottoGoal!=='49'?'höchste Glückszahl treffen oder mindestens 49 Holz':'mindestens 49 Holz');
  if(key==='tageskurs')return ((c.rounds??1)===1?'1 Runde':c.rounds+' Runden')+' · 1 Wurf pro Person und Runde · Summe der stehenden Kegel ÷ '+c.divisor;
  return c.rounds+' Runden · '+c.throws+' Würfe auf Abräumen je Team · '+(c.autoPairs?'Automatische Auslosung':'Freie Teamwahl');
 }
 window.KCClubGames=Object.freeze({titles,icons,keys,pins,physical,defaults,validSettings,selfPins,setup,current,fields,play,summary,validTicket,randomTicket,drawPairs,pairs,abschreibungOrder,lottoQualified,lottoDone,sevenPath,sevenForbidden,duelCards,duelTurn});
})();

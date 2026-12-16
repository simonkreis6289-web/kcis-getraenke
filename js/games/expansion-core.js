/* V355: reine Spielregeln; Würfe, Geld, Undo und Sync bleiben bei KCExtraGames. */
(()=>{
 const additions=window.KCAdditionalGames;
 const keys=['boerse','viergewinnt','tresor',...(additions?.keys||[])],titles={boerse:'Kegel-Börse',viergewinnt:'Vier gewinnt',tresor:'Der Tresor',...additions?.titles},icons={boerse:'📈',viergewinnt:'🔴',tresor:'🔐',...additions?.icons};
 const isSide=key=>['viergewinnt','kuhstall'].includes(key);
 const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b,number=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b&&Math.abs(n*100-Math.round(n*100))<.00001;
 const round=n=>Math.round((n+Number.EPSILON)*100)/100;
 function defaults(key){if(additions?.keys.includes(key))return additions.defaults(key);return {kranzMode:'fixed',kranzValue:8,loserRanks:[1,2,3],... (key==='boerse'?{startCapital:100,rounds:5,minStake:2,maxStake:0,rates:{miss:-100,gosse:-100,1:-50,2:-50,3:-50,4:0,5:0,6:25,7:50,8:100,9:200,kranz:300}}:key==='viergewinnt'?{valuation:'rank',penaltyCents:100,fullColumn:'skip',eight:'free',nine:'free',extraNine:true,wreathStones:2,loserRanks:[1]}:{valuation:'rank',penaltyCents:100,digits:4,unknownDigits:[],showWrongGuesses:false,commonCode:true,nineJoker:true,wreathJoker:true,end:'losers'})};}
 function validSettings(key,c){
  if(!c||!keys.includes(key)||!Array.isArray(c.loserRanks)||c.loserRanks.some(n=>!int(n,1,3))||new Set(c.loserRanks).size!==c.loserRanks.length)return false;
  if(additions?.keys.includes(key))return additions.validSettings(key,c);
  if(c.kranzMode!=='fixed'||c.kranzValue!==8)return false;
  if(key==='boerse')return number(c.startCapital,.01,1000000)&&int(c.rounds,1,50)&&number(c.minStake,.01,1000000)&&number(c.maxStake,0,1000000)&&(c.maxStake===0||c.maxStake>=c.minStake)&&Object.keys(defaults(key).rates).every(k=>number(c.rates?.[k],-100,1000));
  if(!['rank','amount','drinks'].includes(c.valuation)||!int(c.penaltyCents,0,100000))return false;
  if(key==='viergewinnt')return ['skip','free'].includes(c.fullColumn)&&['free','none'].includes(c.eight)&&['free','none'].includes(c.nine)&&typeof c.extraNine==='boolean'&&int(c.wreathStones,0,2);
  const unknown=c.unknownDigits??[];
  return Array.isArray(unknown)&&unknown.length<=c.digits&&new Set(unknown.map(slot=>slot?.position)).size===unknown.length&&
   unknown.every(slot=>slot&&int(slot.position,1,c.digits)&&int(slot.min,1,9)&&int(slot.max,slot.min,9))&&
   (c.showWrongGuesses===undefined||typeof c.showWrongGuesses==='boolean')&&int(c.digits,1,9)&&['commonCode','nineJoker','wreathJoker'].every(k=>typeof c[k]==='boolean')&&['winner','losers'].includes(c.end);
 }
 // The existing group IDs are T1 on the right and T2 on the left.
 function seatSides(seats,players){
  const firstSeat=name=>seats?.slice(0,16).indexOf(name)??-1;
  return [players.filter(n=>firstSeat(n)>=8),players.filter(n=>firstSeat(n)>=0&&firstSeat(n)<8)];
 }
 function teamRoster(s,req,ctx){
  const sides=isSide(s.gameKey);
  const groups=ctx.replay?.startTeams?.map(t=>t.names)||(sides?seatSides(ctx.seatingOrder,s.players):(req.pairs||Array.from({length:Math.ceil(s.players.length/2)},(_,i)=>({names:s.players.slice(i*2,i*2+2)}))).map(t=>t.names));
  const names=groups?.flat();
  if(!Array.isArray(groups)||groups.length<2||sides&&groups.length!==2||groups.some(t=>!Array.isArray(t)||!t.length||!sides&&t.length>2)||names.length!==s.players.length||new Set(names).size!==s.players.length||names.some(n=>!s.players.includes(n)))throw Error(sides?'Beide Seiten mit teilnehmenden Keglern auf Sitzplätzen 1–8 und 9–16 besetzen.':'Mindestens zwei vollständige Teams bilden. Zweierteams und Einzelteams sind möglich.');
  s.teams=groups.map((players,i)=>({id:sides?'T'+(i+1):'safe'+(i+1),name:sides?(ctx.groups?.['T'+(i+1)]?.name||['Wand','TV'][i]):'Team '+(i+1),players:players.slice(),turn:0,progress:0,throws:0,place:0}));
  s.startTeams=groups.map(names=>({names:names.slice()}));s.index=0;
  s.participantTeams=Object.fromEntries(s.teams.map(t=>[t.id,t.players]));s.teamNames=Object.fromEntries(s.teams.map(t=>[t.id,t.name]));s.scores=Object.fromEntries(s.teams.map(t=>[t.id,0]));
 }
 function generatedCodes(s){
  // UUID is generated once by the start request. Replays produce the same code.
  let seed=2166136261;for(const c of s.id)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
  const digit=(min=1,max=9)=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return min+(seed>>>0)%(max-min+1);};
  const common=Array.from({length:s.config.digits},()=>digit()),unknown=s.config.unknownDigits||[];
  for(const slot of unknown)common[slot.position-1]=digit(slot.min,slot.max);
  return s.teams.map(()=>s.config.commonCode?common.slice():Array.from({length:s.config.digits},(_,i)=>unknown.some(slot=>slot.position===i+1)?common[i]:digit()));
 }
 function setup(s,req,ctx){
  s.phase='play';s.startPlayers=s.players.slice();
  if(s.gameKey==='boerse'){
   s.scores=Object.fromEntries(s.players.map(n=>[n,s.config.startCapital]));s.stake=null;
   if(ctx.replay?.evenStakeStart){s.evenStakeStart=true;if(s.config.startCapital<2)stockFinish(s);}
   return;
  }
  if(additions?.keys.includes(s.gameKey)){additions.setup(s,req,ctx,teamRoster);return;}
  teamRoster(s,req,ctx);
  if(s.gameKey==='viergewinnt'){s.grid=Array.from({length:6},()=>({cells:Array(7).fill('')}));s.pending=null;s.winCells=[];}
  else{
   const codes=req.codes?.map(c=>c.digits)||generatedCodes(s);
   if(!Array.isArray(codes)||codes.length!==s.teams.length||codes.some(code=>!Array.isArray(code)||code.length!==s.config.digits||code.some(n=>!int(n,1,9)))||s.config.commonCode&&codes.some(code=>code.join('')!==codes[0].join('')))throw Error('Ungültiger Tresorcode.');
   if((s.config.unknownDigits||[]).some(({position,min,max})=>!int(codes[0][position-1],min,max)||codes.some(code=>code[position-1]!==codes[0][position-1])))throw Error('Ungültige unbekannte Codeziffer.');
   s.startCodes=codes.map(digits=>({digits:digits.slice()}));s.teams.forEach((t,i)=>t.code=codes[i].slice());s.finishOrder=[];
  }
 }
 function current(s){if(additions?.keys.includes(s.gameKey))return additions.current(s);if(s.gameKey==='boerse')return s.players[s.index]||'';const t=s.teams?.[s.index];return t?.players[t.turn%t.players.length]||'';}
 function range(s,name=current(s)){
  const capital=s.scores[name]||0,max=Math.min(capital,s.config.maxStake||capital);
  return {min:Math.min(max,s.config.minStake),max};
 }
 function stakeValid(s,stake){const {min,max}=range(s);return number(stake,Math.max(.01,min),max);}
 function quickStake(s,percent){
  const {max}=range(s);
  return Math.min(max,round((s.scores[current(s)]||0)*percent/100));
 }
 function parseStake(value){
  const text=String(value??'').trim();
  return /^\d+(?:[.,]\d{1,2})?$/.test(text)?Number(text.replace(',','.')):NaN;
 }
 function fields(s,req){
  if(additions?.keys.includes(s.gameKey))return additions.fields(s,req);
  if(req.action==='retire'&&s.gameKey==='boerse'&&range(s).max<.01)return {};
  if(req.action==='stake'&&s.gameKey==='boerse'){
   if(!stakeValid(s,req.stake))throw Error('Einen Einsatz im verfügbaren Bereich mit bis zu zwei Nachkommastellen wählen.');
   return {stake:req.stake};
  }
  if(req.action==='place'&&s.gameKey==='viergewinnt'){
   if(!s.pending||!int(req.column,0,6)||s.grid[0].cells[req.column])throw Error('Eine freie Spalte für den ausstehenden Stein wählen.');return {column:req.column};
  }
  if(req.action!=='throw')throw Error('Die Wurfreihenfolge wird automatisch geführt.');
  if(s.gameKey==='boerse'&&!stakeValid(s,s.stake))throw Error('Zuerst einen gültigen Einsatz bestätigen.');
  if(s.gameKey==='viergewinnt'&&s.pending)throw Error('Zuerst alle ausstehenden Spielsteine setzen.');
  if(!['pins','gosse','miss','kranz'].includes(req.kind)||req.kind==='pins'&&!int(req.pins,1,9))throw Error('Ungültiger tatsächlicher Wurf.');
  return {kind:req.kind,pins:req.kind==='pins'?req.pins:req.kind==='kranz'?8:0};
 }
 function ranked(s,groups){
  s.rankingGroups=groups.map(names=>({names:names.slice()}));s.winners=groups[0]||[];
  s.allLoserGroups=groups.slice(1).reverse().slice(0,3).map((names,i)=>({rank:i+1,names}));
  s.loserGroups=s.allLoserGroups.filter(g=>isSide(s.gameKey)?g.rank===1:s.config.loserRanks.includes(g.rank));
  if(s.teams){
   s.teamLoserGroups=s.loserGroups.map(g=>({rank:g.rank,teamIds:g.names.slice()}));
   s.loserGroups=s.loserGroups.map(g=>({rank:g.rank,names:g.names.flatMap(id=>s.teams.find(t=>t.id===id).players)}));
   if(['amount','drinks'].includes(s.config.valuation)){
    const losers=s.loserGroups.flatMap(g=>g.names);
    if(s.config.valuation==='amount')s.bookings=[...new Set(losers)].filter(()=>s.config.penaltyCents>0).map(n=>({id:'indcharge_'+s.id+'_finish_'+s.players.indexOf(n),personName:n,amountCents:s.config.penaltyCents,reason:titles[s.gameKey]+' · Mannschaftsstrafe',gameKey:s.gameKey,gameId:s.id,eveningStartedAt:s.eveningStartedAt,onTop:s.onTop===true}));
    s.drinkLoserTeams=s.config.valuation==='drinks'?s.teamLoserGroups.flatMap(g=>g.teamIds):[];
    s.loserGroups=[];
   }
  }
  s.active=false;s.finished=true;s.readyToFinish=true;s.phase='finished';
 }
 function stockFinish(s){
  const values=[...new Set(s.players.map(n=>s.scores[n]))].sort((a,b)=>b-a);
  ranked(s,values.map(v=>s.players.filter(n=>s.scores[n]===v)));
 }
 function stock(s,e){
  if(e.action==='stake'){s.stake=e.stake;s.history.push(e);return;}
  if(e.action==='throw'){
   const rate=s.config.rates[e.kind==='pins'?e.pins:e.kind],stake=s.stake,delta=round(stake*rate/100),capital=round(s.scores[e.name]+delta);
   if(!number(capital,0,Number.MAX_SAFE_INTEGER/100))throw Error('Maximale sichere Punktzahl erreicht. Einsatz verkleinern.');
   Object.assign(e,{stake,delta,capital,rate});s.scores[e.name]=capital;s.rows[e.name].push({stake,delta,capital,kind:e.kind,pins:e.pins});
  }
  s.stake=null;s.history.push(e);
  // Complete a round even if its final seat went bankrupt previously.
  const eligible=n=>e.evenStake?s.scores[n]>=2&&(s.config.maxStake===0||s.config.maxStake>=2):s.scores[n]>0;
  let next=s.index+1;while(next<s.players.length&&!eligible(s.players[next]))next++;
  if(next>=s.players.length){s.round++;next=s.players.findIndex(eligible);}
  if(next<0||s.round>s.config.rounds)stockFinish(s);
  else s.index=next;
 }
 function win(grid,row,col){
  const id=grid[row].cells[col];
  for(const [dy,dx] of [[1,0],[0,1],[1,1],[1,-1]]){
   const cells=[{row,column:col}];for(const sign of [-1,1]){let y=row+dy*sign,x=col+dx*sign;while(y>=0&&y<6&&x>=0&&x<7&&grid[y].cells[x]===id){cells.push({row:y,column:x});y+=dy*sign;x+=dx*sign;}}
   if(cells.length>=4)return cells;
  }return [];
 }
 function endConnectTurn(s){const t=s.teams[s.index],extra=s.pending.extra;s.pending=null;if(!extra){t.turn++;s.index=1-s.index;}s.round=1+Math.floor(s.history.filter(e=>e.action==='throw').length/2);}
 function drop(s,column,e){
  const t=s.teams[s.index];let row=5;while(row>=0&&s.grid[row].cells[column])row--;if(row<0)throw Error('Spalte ist voll.');
  s.grid[row].cells[column]=t.id;s.lastStone={row,column,id:e.id};s.pending.remaining--;s.winCells=win(s.grid,row,column);
  if(s.winCells.length){s.pending=null;ranked(s,[[t.id],[s.teams[1-s.index].id]]);return;}
  if(s.grid[0].cells.every(Boolean)){s.pending=null;s.draw=true;ranked(s,[s.teams.map(t=>t.id)]);s.winners=[];return;}
  if(!s.pending.remaining)endConnectTurn(s);
 }
 function connect(s,e){
  if(e.action==='place'){s.history.push(e);drop(s,e.column,e);return;}
  const t=s.teams[s.index];t.throws++;s.rows[e.name].push({pins:e.pins,kind:e.kind});s.lastThrow={name:e.name,kind:e.kind,pins:e.pins};s.history.push(e);
  let count=e.kind==='kranz'?s.config.wreathStones:e.kind==='pins'?(e.pins<=7?1:e.pins===8?s.config.eight==='free'?1:0:s.config.nine==='free'?1:0):0;
  s.pending={remaining:count,extra:e.kind==='pins'&&e.pins===9&&s.config.extraNine,throwId:e.id};
  if(!count){endConnectTurn(s);return;}
  if(e.kind==='pins'&&e.pins<=7){const col=e.pins-1;if(s.grid[0].cells[col]){if(s.config.fullColumn==='skip')endConnectTurn(s);}else drop(s,col,e);}
 }
 function nextSafe(s){for(let i=1;i<=s.teams.length;i++){const j=(s.index+i)%s.teams.length;if(!s.teams[j].place){s.index=j;return;}}}
 function safe(s,e){
  const t=s.teams[s.index],target=t.code[t.progress],hidden=(s.config.unknownDigits||[]).some(slot=>slot.position===t.progress+1),joker=!hidden&&(e.kind==='kranz'&&s.config.wreathJoker||e.kind==='pins'&&e.pins===9&&s.config.nineJoker);
  e.team=t.id;e.position=t.progress;e.target=target;e.joker=!!joker;e.hit=!!joker||e.kind==='pins'&&e.pins===target;t.throws++;t.turn++;if(e.hit)t.progress++;
  s.scores[t.id]=t.progress;s.rows[e.name].push({pins:e.pins,kind:e.kind,hit:e.hit,joker:e.joker});s.history.push(e);
  if(t.progress===t.code.length){t.place=s.finishOrder.length+1;s.finishOrder.push(t.id);}
  const remaining=s.teams.filter(x=>!x.place);
  if(s.finishOrder.length&&(s.config.end==='winner'||remaining.length<=1)){
   const groups=s.finishOrder.map(id=>[id]);
   if(s.config.end==='winner'){
    const values=[...new Set(remaining.map(t=>t.progress))].sort((a,b)=>b-a);groups.push(...values.map(v=>remaining.filter(t=>t.progress===v).map(t=>t.id)));
   }else if(remaining.length)groups.push(remaining.map(t=>t.id));
   ranked(s,groups);
  }else nextSafe(s);
  s.round=1+Math.floor(s.history.length/s.teams.length);
 }
 function play(s,e){if(additions?.keys.includes(s.gameKey))return additions.play(s,e,ranked);if(s.gameKey==='boerse')stock(s,e);else if(s.gameKey==='viergewinnt')connect(s,e);else safe(s,e);}
 function summary(key,c){if(additions?.keys.includes(key))return additions.summary(key,c);return key==='boerse'?c.rounds+' Runden · '+c.startCapital+' virtuelle Startpunkte · Verluste und Gewinne auf den Einsatz · Gleichstand teilt den Rang':key==='viergewinnt'?'7 × 6 · 1–7 feste Spalte · 8/9 freie Wahl nach Einstellung · Kranz bis zu zwei Steine · vier in einer Reihe gewinnen':c.digits+' Codeziffern (1–9) · '+(c.commonCode?'gleicher Code':'eigene Codes')+((c.unknownDigits||[]).length?' · '+c.unknownDigits.length+' unbekannt':'')+' · '+(c.end==='winner'?'Ende beim ersten Sieger, Rest nach Fortschritt':'Weiterspielen bis die Verlierer eindeutig sind');}
 window.KCExpansionGames=Object.freeze({keys,titles,icons,defaults,validSettings,setup,current,fields,play,summary,range,stakeValid,quickStake,parseStake,seatSides,isSide,win});
})();

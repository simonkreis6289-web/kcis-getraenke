/* Identical turn and payload validation for tablet and paired station. */
(() => {
 const teamGames=['tor','darts','tannenbaum'];
 const torPositions=[7,8,9,4,5,6,1,2,3];
 const rackGames=['tor','hektik','duell','swingerclub','abschreibung','tageskurs'];
 const legacy=['lotterie','haushoch','haustief','tiberius','mensch','plusminus','sichern','fuchsjagd'];
 const activePerson=p=>p.present&&!p.left&&!p.inactive&&!p.isDrinksOnly;
 const games=()=>window.KCSharedCore?.games||[];
 const supported=key=>[...teamGames,...legacy,'sechstage','blackjack','gluecksspirale','siebener','hindernis'].includes(key)||window.KCExtraGames?.keys.includes(key);
 const changed='Der Spielzug hat sich geändert. Bitte den aktuellen Wurf eingeben.';
 function active(root){
  const key=root?.dashboardGameOverview?.selectedGame||root?.dashboardActiveGame;
  return root?.[key+'State']?.active&&!root[key+'State'].finished?key:'';
 }
 function roster(root,s,key,team){
  const names=(key==='tor'?s.teams:s.participantTeams)?.[team];
  return (root.persons||[]).filter(p=>activePerson(p)&&(Array.isArray(names)?names.includes(p.name):p.tisch===team)).map(p=>p.name);
 }
 function lottery(root,s){
  const people=(root.persons||[]).filter(activePerson).sort((a,b)=>a.isGuest!==b.isGuest?(a.isGuest?1:-1):a.name.localeCompare(b.name,'de')).map(p=>p.name);
  const names=[...new Set([...(s.playerOrder?.length?s.playerOrder:(root.seatingOrder||[]).slice(0,16)),...people])].filter(name=>people.includes(name));
  const index=Math.max(0,names.indexOf(s.startPlayer)),order=names.slice(index).concat(names.slice(0,index));
  const open=[];
  for(let place=0;place<(s.columns||[]).length;place++)for(const name of order)if(s.throws?.[name]?.[place]==null)open.push({name,place});
  const next=open[(Math.max(0,Number(s.manualCursor)||0))%open.length];
  return {name:next?.name||'',places:open.filter(x=>x.name===next?.name).map(x=>x.place),defaultPlace:next?.place??null};
 }
 function context(root,key=active(root)){
  const s=root?.[key+'State'];
  if(s?.eveningStartedAt&&s.eveningStartedAt!==root?.currentEveningStartedAt)return null;
  if(!s?.active||s.finished||!supported(key)||s.coinPending||s.winner)return null;
  const team=teamGames.includes(key)?(key==='tor'?s.current:s.currentTeam)||'T1':'';
  const names=team?roster(root,s,key,team):[];
  let name='',places=[],defaultPlace=null;
  if(key==='lotterie')({name,places,defaultPlace}=lottery(root,s));
  else if(['haushoch','haustief'].includes(key)){
   name=s.playerOrder?.[s.currentPlayerIndex]||'';
   places=(s.rows?.[name]||[]).flatMap((value,i)=>value?[]:[i]);defaultPlace=places[0]??null;
  }else if(['tiberius','plusminus','mensch'].includes(key))name=s.playerOrder?.[key==='mensch'?s.currentIndex:s.currentPlayerIndex]||'';
  else if(key==='sichern'){
   const side=s.order?.[s.currentIndex],players=s.teams?.[side]||[];
   name=s.mode==='solo'?side:players[(Number(s.teamTurns?.[side])||0)%players.length];
  }else if(key==='fuchsjagd')name=s.phase==='hunt'?s.hunters?.[s.hunterIndex]:s.fox;
  else if(key==='sechstage')name=window.KCSixDays?.thrower(s)||'';
  else if(['blackjack','gluecksspirale'].includes(key))name=window.KCTableGames?.currentName(s)||'';
  else if(!team)name=(window.KCExtraGames?.keys.includes(key)?KCExtraGames.current(s):s.players?.[s.index])||'';
  const rack=rackGames.includes(key)?(s.standing||[1,2,3,4,5,6,7,8,9]):null;
  const maxPins=key==='sechstage'?s.turn?.standing:9;
  const rule=window.KCKranzPolicy?.keys.includes(key)?KCKranzPolicy.existing(key,s,root):null;
  return {key,evening:root.currentEveningStartedAt||'',turn:root.wurfTurns?.[key]||String(s.id||s.startedAt||'laufend'),
   active:active(root),focus:root.wurfFocus||active(root),team,names,name:name||'',places,defaultPlace,rack,maxPins,rule,phase:s.phase||'',state:s};
 }
 const orderings=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
 function followUp(turn){
  const {key,state:s,name}=turn;
  const choice=(label,action,options,extra={})=>({label,action,options,...extra});
  const option=(label,fields={})=>({label,fields});
  if(key==='tiberius'&&s.pendingHit){
   return choice('Offener Zieltreffer','resolveHit',[option('Zieltreffer übernehmen')]);
  }
  if(key==='siebener'&&s.turn?.length===2){
   const add=KCIndividual.sevenAddCount(s,name)<KCIndividual.sevenAddLimit(s);
   return choice('Freie Spalte für beide Würfe wählen','place',KCIndividual.sevenColumns(s).filter(n=>!Object.hasOwn(s.sheet[name],n)).flatMap(column=>[
    option(column+' · mal',{column,add:false}),...(add?[option(column+' · plus',{column,add:true})]:[])
   ]));
  }
  if(key==='hindernis'&&s.pendingChoice){
   const rule=s.config.rules.find(x=>x.id===s.pendingChoice.ruleId);
   return choice('Hindernisauswahl','choose',rule?.kind==='setPlayer'?
    s.players.map(playerName=>option(playerName,{playerName})):
    [option('Zurück auf 0',{choice:'reset'}),option('1 € buchen',{choice:'pay'})]);
  }
  if(key==='tausend'&&s.pendingArrange){
   const digits=new Set();
   return choice('Hunderter, Zehner und Einer wählen','arrange',orderings.flatMap(order=>{
    const value=order.map(i=>s.turn[i].pins).join('');
    if(digits.has(value))return [];
    digits.add(value);return [option(value,{order})];
   }));
  }
  if(key==='viergewinnt'&&s.pending){
   return choice('Freie Spalte für den Stein wählen','place',s.grid[0].cells.flatMap((cell,column)=>cell?[]:[option('Spalte '+(column+1),{column})]));
  }
  if(['platteputzen','kuhstall','ansagen'].includes(key)&&s.pending?.options){
   return choice(key==='platteputzen'&&s.pending.kind==='plate-gosse'?'Gosse: Fehlende Zahl hinzufügen':'Spielwertung wählen','choose',s.pending.options.map(({value,cow})=>
    option(cow===undefined?String(value):'Kuh '+(cow+1)+' · '+value,{value,...(cow===undefined?{}:{cow})})));
  }
  if(key==='boerse'&&!KCExpansionGames.stakeValid(s,s.stake)){
   const {min,max}=KCExpansionGames.range(s);
   return max<.01?choice('Kein Einsatz mehr möglich','retire',[option('Werfer ausscheiden lassen')]):
    choice('Einsatz in Punkten','stake',[],{number:{min,max,step:.01,field:'stake'}});
  }
  if(key==='ansagen'&&s.forecasts?.[name]?.target===null){
   return choice('Holz ansagen','announce',[],{number:{min:0,max:Math.max(9,s.config.kranzValue)*s.config.throwsPerRound,step:1,field:'target'}});
  }
  if(key==='blackjack'&&window.KCTableGames?.blackjackPhase(s)==='cards'){
   return choice('Karte aufdecken','card',['J','Q','K','A',7,8,9,10].map(value=>option(value,{value})));
  }
  if(key==='poker'&&s.phase==='select'){
   return choice('Positionen zum Tauschen markieren','exchange',[],{cards:s.hands[name],limit:s.config.maxExchange});
  }
  if(key==='sichern'&&s.turnThrows?.length)return choice('Offene Punkte','secure',[option('Punkte sichern')],{optional:true});
  if(key==='lasvegas'&&s.series?.length>=2)return choice('Offene Punkte','secure',[option('Punkte sichern')],{optional:true});
  if(key==='blackjack'&&!s.readyToFinish)return choice('Wurfrunde','stand',[option('Stopp')],{optional:true});
  if(key==='ballermann'&&!s.timer?.running)return choice('Zeitwurf','timerStart',[option('Zeit starten')]);
  if(s.readyToFinish)return choice('Alle Würfe erfasst','',[]);
  if(s.phase==='pairs'||s.phase==='numbers')return choice('Spielvorbereitung am Tablet abschließen','',[]);
  return null;
 }
 function actionFields(turn,payload){
  const next=followUp(turn);
  const fields={...payload.fields};
  if(!next?.action||next.action!==payload.action)throw Error('Diese Eingabe gehört nicht zum aktuellen Spielzug.');
  if(next.number){
   const {field,min,max,step}=next.number,value=fields[field];
   const valid=field==='stake'?KCExpansionGames.stakeValid(turn.state,value):Number.isInteger(value)&&value>=min&&value<=max&&(value-min)%step===0;
   if(Object.keys(fields).length===1&&valid)return fields;
  }else if(next.cards){
   const indices=fields.indices;
   if(Object.keys(fields).length===1&&Array.isArray(indices)&&indices.length<=next.limit&&
      new Set(indices).size===indices.length&&indices.every(i=>Number.isInteger(i)&&i>=0&&i<next.cards.length))return fields;
  }else if(next.options.some(option=>Object.keys(fields).length===Object.keys(option.fields).length&&
   Object.keys(fields).every(key=>JSON.stringify(option.fields[key])===JSON.stringify(fields[key]))))return fields;
  throw Error('Diese Auswahl ist für den Spielzug ungültig.');
 }
 function envelope(turn,payload){
  return {...payload,game:turn.key,turn:turn.turn,focus:turn.focus,team:turn.team,player:turn.name};
 }
 function checkTurn(root,evening,payload,remote=false){
  const turn=context(root,payload.game);
  if(!turn||!evening||turn.evening!==evening||turn.turn!==payload.turn||turn.focus!==payload.focus||
     remote&&turn.active!==turn.key||turn.team!==payload.team||turn.name!==payload.player)throw Error(changed);
  return turn;
 }
 function check(root,evening,payload,remote=false){
  const turn=checkTurn(root,evening,payload,remote);
  if(payload.action){actionFields(turn,payload);return turn;}
  const follow=followUp(turn);
  if(follow&&!follow.optional)throw Error('Zuerst die offene Spieleingabe abschließen.');
  if(turn.team&&!turn.names.includes(payload.thrower))throw Error('Dieser Name gehört nicht zum Team am Zug.');
  if((['lotterie','haushoch','haustief'].includes(turn.key))&&(!turn.name||!turn.places.includes(payload.place)))throw Error('Dieser Wurfplatz ist nicht mehr frei.');
  if(payload.kind==='pins'){
   if(turn.rack){
    if(!Array.isArray(payload.pins)||!payload.pins.length||new Set(payload.pins).size!==payload.pins.length||payload.pins.some(n=>!turn.rack.includes(n)))throw Error('Bitte gültige Kegel auswählen.');
   }else if(!Number.isInteger(payload.pins)||payload.pins<1||payload.pins>(turn.maxPins??9)||turn.team&&payload.pins===9)throw Error('Ungültige Holzzahl.');
  }else if(payload.kind==='kranz'){
   if(turn.rack&&turn.rack.length!==9||turn.maxPins<9)throw Error('Kranz ist nur in die Vollen möglich.');
   if(turn.rule?.mode==='choose')KCKranzPolicy.resolve(turn.rule,payload.kranzValue,undefined,turn.key);
  }else if(!['gosse','miss','9er','vorbei'].includes(payload.kind)||payload.kind==='9er'&&(!turn.team||turn.key==='tor')||payload.kind==='vorbei'&&!['hektik','duell','sechstage','swingerclub'].includes(turn.key))throw Error('Ungültige Wurfart.');
  return turn;
 }
 function stationView(root){
  const current=context(root);
  let turn=null,follow=null;
  if(current){
   const {state,...details}=current;
   turn=details;
   if(current.key==='tageskurs')turn.pinCents=state.config.pinCents;
   follow=followUp(current);
  }
  const persons=(root?.persons||[]).map(({name,isGuest,isDrinksOnly})=>({name,isGuest,isDrinksOnly}));
  return {turn,follow,persons,groupSettings:root?.groupSettings||{},sequence:Number(root?.tabletSequence)||0};
 }
 function track(before,after,operation,equal){
  if(active(before)!==active(after))after.wurfFocus=operation;
  const result={...before.wurfTurns};
  if(before.currentEveningStartedAt!==after.currentEveningStartedAt)for(const key of Object.keys(result))delete result[key];
  for(const key of games()){
   const a=before[key+'State'],b=after[key+'State'];
   const bookingState=s=>{if(!s)return s;const {busy,closing,finishing,selected,stopwatch,...rest}=s;return rest;};
   if(!equal(bookingState(a),bookingState(b)))result[key]=operation;
  }
  if(Object.keys(result).length)after.wurfTurns=result;
  else if(after.wurfTurns)delete after.wurfTurns;
 }
 window.KCWurf=Object.freeze({active,context,stationView,envelope,checkTurn,check,followUp,actionFields,track,torPositions,changed});
})();

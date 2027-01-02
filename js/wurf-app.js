/* Operator-side booking. Stations submit intents and never write club state. */
(() => {
 if(window.KC_TABLET_MODE===false)return;
 const sync=()=>window.KCTabletSync;
 const root=()=>sync()?.server;
 const teamActions={tor:applyTorThrow,darts:applyDartsThrow,tannenbaum:applyTannenbaumThrow};
 const operation=()=> 'sync_wurf_'+crypto.randomUUID();
 const clubId=()=>getClubFirestoreId(ACTIVE_CLUB);
 let picking=false;
 function chooseName(names,title){
  return new Promise(resolve=>{
   const focus=document.activeElement,backdrop=document.createElement('div'),dialog=document.createElement('section');
   backdrop.className='kc-kranz-backdrop';dialog.className='kc-kranz-dialog kc-thrower-dialog';
   dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',title);
   const heading=document.createElement('h3');heading.textContent=title;
   const help=document.createElement('p');help.className='kc-wurf-name-help';help.textContent='Auf einen Namen tippen, um den Wurf zu buchen.';
   const grid=document.createElement('div');grid.className='kc-wurf-names';
   const done=name=>{backdrop.remove();focus?.focus?.();resolve(name);};
   for(const name of names){
    const button=document.createElement('button');button.type='button';button.className='kc-wurf-name-button';button.dataset.thrower=name;button.setAttribute('aria-label',name);
    const avatar=document.createElement('span');avatar.className='kc-wurf-name-avatar';avatar.setAttribute('aria-hidden','true');
    if(typeof gameSetupAvatar==='function')avatar.innerHTML=gameSetupAvatar(name);
    else avatar.textContent=String(name).trim().split(/\s+/).map(part=>part[0]||'').join('').slice(0,2).toLocaleUpperCase('de');
    const label=document.createElement('span');label.className='kc-wurf-name-label';label.textContent=name;button.append(avatar,label);
    button.onclick=()=>done(name);grid.append(button);
   }
   const cancel=document.createElement('button');cancel.type='button';cancel.className='secondary-btn kc-wurf-name-cancel';cancel.textContent='Abbrechen';cancel.onclick=()=>done(null);
   dialog.append(heading,help,grid,cancel);backdrop.append(dialog);document.body.append(backdrop);
   backdrop.onclick=event=>{if(event.target===backdrop)done(null);};
   backdrop.onkeydown=event=>{
    if(event.key==='Escape'){event.preventDefault();done(null);}
    if(event.key==='Tab'){
     const first=grid.firstElementChild||cancel;
     if(event.shiftKey&&document.activeElement===first){event.preventDefault();cancel.focus();}
     if(!event.shiftKey&&document.activeElement===cancel){event.preventDefault();first.focus();}
    }
   };
   (grid.firstElementChild||cancel).focus();
  });
 }
 async function main(turn,fields,run,validated=true){
  const payload=KCWurf.envelope(turn,fields),evening=turn.evening,startClub=clubId(),id=operation();
  try{
   return await sync().booking({game:turn.key,local:true,admit(saved){
    if(clubId()!==startClub)throw Error('Der Club wurde gewechselt.');
    (validated?KCWurf.check:KCWurf.checkTurn)(saved,evening,payload);
    return {operation:id,guard:{evening,payload,validated},run:()=>run(payload)};
   }});
  }catch(error){showToast(error.code==='sync-conflict'?KCWurf.changed:error.message,'error');return false;}
 }
 const modalTurn=key=>KCWurf.context(root(),key);
 function modalChoice(key,team,fields,turn){
  if(key==='darts')closeDartsThrowModal();else closeTannenbaumThrowModal();
  return chooseTeam(key,team,fields,turn);
 }
 async function chooseTeam(key,team,fields,turn=modalTurn(key)){
  if(picking)return;
  const startClub=clubId();
  if(!turn||turn.team!==team){showToast(KCWurf.changed,'error');return;}
  try{KCWurf.checkTurn(root(),turn.evening,KCWurf.envelope(turn,{}));}
  catch(error){showToast(error.message,'error');return;}
  if(!turn.names.length){showToast('Keine anwesenden Spieler im Team am Zug.','error');return;}
  picking=true;
  try{
   const kranzValue=fields.kind==='kranz'?await KCKranzUI.select(key):undefined;
   if(kranzValue===null)return;
   const thrower=await chooseName(turn.names,getGroupLabel(team)+' · Wer hat geworfen?');
   if(!thrower&&key==='tor'&&startClub===clubId()){torState.selected=[];renderTorGame();}
   if(thrower&&startClub===clubId())return await main(turn,{...fields,thrower,...(kranzValue!==undefined?{kranzValue}:{})},teamActions[key]);
  }finally{picking=false;}
 }
 function mainLegacy(key,args,run,turn=KCWurf.context(root(),key)){
  if(!turn){showToast(KCWurf.changed,'error');return;}
  return main(turn,{},()=>run(...args),false);
 }
 function play(turn,payload){
  const {kind,pins,place}=payload,key=turn.key;
  if(payload.action){
   const fields=KCWurf.actionFields(turn,payload);
   if(key==='sichern')return sichernSave();
   if(key==='tiberius')return handleTiberiusThrow();
   if(key==='blackjack')return tableRun(key,payload.action,fields);
   return indRun(key,payload.action,fields);
  }
  const kranzValue=kind==='kranz'&&turn.rule?.mode!=='target'?
   (turn.rule?KCKranzPolicy.resolve(turn.rule,payload.kranzValue,undefined,key):undefined):undefined;
  const shot={...payload,...(kranzValue===undefined?{}:{kranzValue})};
  if(teamActions[key])return teamActions[key](shot);
  const number=kind==='kranz'?12:kind==='pins'?pins:0,gosse=kind==='gosse';
  switch(key){
   case 'lotterie':
    lotterieEdit={person:turn.name,colIndex:place};
    return confirmLotterieThrow(number,null,kind==='miss'?'miss':'',kranzValue);
   case 'haushoch':case 'haustief':
    return hausThrow(key==='haushoch'?'hoch':'tief',number,gosse,place,kranzValue);
   case 'tiberius':return handleTiberiusThrow(kind==='miss'?'durchgeworfen':number,kranzValue);
   case 'mensch':return applyMenschThrow(number,kind==='miss'?'miss':'',kranzValue);
   case 'plusminus':return applyPlusminusThrow(number,gosse,kranzValue);
   case 'sichern':return sichernThrow(number,kind==='miss'?'miss':'',kranzValue);
   case 'fuchsjagd':return applyFuchsjagdThrow(number,kind==='miss'?'miss':'',kranzValue);
   default:{
    const fields={kind,...(kind==='pins'?(Array.isArray(pins)?{knocked:pins}:{pins}):{}),...(kranzValue!==undefined?{kranzValue}:{})};
    if(key==='sechstage')return sechsRun('throw',fields);
    if(['blackjack','gluecksspirale'].includes(key))return tableRun(key,'throw',fields);
    return indRun(key,'throw',fields);
   }
  }
 }
 function panelBooking(saved,request,station,club,panelId){
  const p=request.payload,bar=KCWurfPanel.controls(saved,panelId);
  if(!panelId||!bar.evening||bar.evening!==request.evening||
     !Object.keys(bar.scope).every(k=>bar.scope[k]===p[k]))throw Error(KCWurf.changed);
  const admission={operation:'sync_'+request.id,station};
  if(p.panelAction==='buy'||p.panelAction==='undo'&&bar.undo?.buyer){
   const buy=p.panelAction==='buy';
   const name=buy?p.buyer:bar.undo.buyer;
   const player=bar.players.find(x=>x.name===name);
   if(!player||buy&&(p.used!==player.used||player.used>=bar.max))throw Error('Kein Wurf mehr verfügbar.');
   const delta=buy?1:-1;
   return {...admission,purchase:{name,value:player.used+delta},async run(){
    const result=await window.firestoreApi.changeLivePersonBoughtThrows(club,name,delta,Math.max(bar.max,player.used));
    if(!result?.changed||result.value!==player.used+delta)throw Error('Wurfkauf hat sich geändert.');
   }};
  }
  if(p.panelAction!=='undo'||!bar.undo)throw Error('Diese Eingabe kann nicht mehr zurückgenommen werden.');
  return {...admission,run(){
   const key=p.game;
   if(gameInputBusy[key]||!canUndoGameAction(key,gameSetupState(key)))throw Error(KCWurf.changed);
   const handler=GAME_UNDO_HANDLERS[key];
   if(handler)return handler();
   if(['blackjack','gluecksspirale'].includes(key))return tableAction(key,'undo');
   return indAction(key,'undo');
  }};
 }
 async function processLocal(club,request,authorized,panelId=''){
  if(club!==clubId()||!/^wurf_[a-f0-9-]{36}$/.test(request?.id||'')||!request.payload||JSON.stringify(request.payload).length>3000)throw Error('Ungültiger Wurfauftrag.');
  return sync().booking({game:request.payload.game,local:true,admit(saved){
   if(club!==clubId()||!authorized())throw Error('Die Direktverbindung wurde beendet.');
   const receipt=saved.wurfLocalReceipts?.find(row=>row.id===request.id&&row.evening===saved.currentEveningStartedAt);
   if(receipt){
    if(receipt.evening!==request.evening||!window.KCSharedCore.equal(receipt.payload,request.payload))throw Error('Diese Wurf-ID wurde bereits verwendet.');
    return {replay:true};
   }
   const station={id:request.id,evening:request.evening,payload:request.payload,...(panelId?{panelId}:{})};
   if(request.payload.panelAction)return panelBooking(saved,request,station,club,panelId);
   const turn=KCWurf.check(saved,request.evening,request.payload,true);
   return {operation:'sync_'+request.id,station,run:()=>play(turn,request.payload)};
  }});
 }
 async function process(club,entry,confirmedControl){
  if(club!==clubId())return false;
  const command={id:entry.id,uid:entry.uid,generation:entry.generation};
  const guard={evening:entry.evening,payload:entry.payload,validated:true};
  return sync().booking({game:entry.payload.game,remote:true,async admit(saved,attempt){
   const api=sync().originalApi;
   // The live queue and its control snapshot are confirmed by Firestore.
   // If the transaction detects a conflict, read both documents again before retrying.
   const [record,control]=attempt===0&&confirmedControl?.uid===entry.uid&&confirmedControl.generation===entry.generation?[entry,confirmedControl]:await Promise.all([
    api.readTabletDocument(club,'clubs/'+club+'/wurfCommands/'+entry.id),
    api.readTabletDocument(club,'clubs/'+club+'/wurfControl/current')
   ]);
   if(record?.status!=='queued')return null;
   let rejection,turn;
   try{
    if(control?.uid!==entry.uid||control?.generation!==entry.generation)throw Error('Die Wurffreigabe wurde geändert.');
    turn=KCWurf.check(saved,guard.evening,guard.payload,true);
   }catch(error){rejection=error.message;}
   return {operation:'sync_'+entry.id,command,guard,rejection,run:()=>play(turn,entry.payload)};
  }});
 }
 window.KCWurfApp=Object.freeze({chooseTeam,modalTurn,modalChoice,mainLegacy,process,processLocal});
})();

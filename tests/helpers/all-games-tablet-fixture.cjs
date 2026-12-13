const assert=require('node:assert/strict');
async function populated(count=8,prepare,finish){
 return require('./tablet-display-fixture.cjs').populated(count,async a=>{
  const keys=Array.from(a.c.KCGameOverview.catalog,g=>g.key);
  if(prepare)await prepare(a);
  const renderAll=a.c.renderAll,renderGames=a.c.renderIndividualGames;
  a.c.renderAll=()=>{};a.c.renderIndividualGames=()=>{};a.c.persistState=()=>{};
  const context=()=>({people:a.run('persons'),seatingOrder:a.run('seatingOrder'),now:new Date().toISOString(),eveningStartedAt:a.run('currentEveningStartedAt')});
  a.c.firestoreApi.transactIndividualGame=async(_,request)=>{
   const model=a.c.KCExtraGames.keys.includes(request.gameKey)?a.c.KCExtraGames:a.c.KCIndividual;
   return {state:model.command(a.c.indGet(request.gameKey),request,context()).state,eveningStartedAt:context().eveningStartedAt,counters:[],gameStats:[],ledger:[],individualGameRevision:Number(a.run('individualGameRevision'))+1};
  };
  a.c.firestoreApi.transactTableGame=async(_,request)=>({state:a.c.KCTableGames.command(a.c.tableGameGet(request.gameKey),request,context()).state,eveningStartedAt:context().eveningStartedAt,counters:[],gameStats:[]});
  a.c.firestoreApi.transactSechsGame=async(_,request)=>({state:a.c.KCSixDays.command(a.run('sechstageState'),request,context()).state,eveningStartedAt:context().eveningStartedAt,counters:[],gameStats:[]});
  for(const key of keys){
   if(process.env.KC_LAYOUT_TRACE)console.error('Starting '+key);
   if(a.c.gameSetupState(key)?.active)continue;
   if(key==='tannenbaum')await a.c.startTannenbaumSetup();
   else if(key==='darts')await a.c.startDartsGame();
   else if(key==='tiberius')await a.c.startTiberiusGameFinal('Julian');
   else if(key==='mensch')await a.c.startMenschGameFinal('Julian');
   else if(key==='plusminus')await a.c.startPlusminusGame();
   else if(key==='sichern')await a.c.startSichernGame();
   else if(key==='fuchsjagd')await a.c.startFuchsjagdGame();
   else if(key==='tor')await a.c.startTorGame();
   else if(key==='sechstage')await a.c.startSechsGame();
   else if(['blackjack','gluecksspirale'].includes(key))await a.c.startTableGame(key);
   else {if(key==='parteienspiel')a.c.extraDraft(key).startTeam='T1';await a.c.indStart(key,key==='hindernis'?a.c.gameSetupNames(key)[0]:null);}
   assert(a.c.gameSetupState(key)?.active,'synthetic game must actually start: '+key);
  }
  a.run("torState.coinPending=false;plusminusState.rows[plusminusState.playerOrder[0]][0]={value:6,isGosse:false};");
  a.c.renderAll=renderAll;a.c.renderIndividualGames=renderGames;renderAll();
  const snapshot=(key,id,open)=>{
   open();const el=a.document.getElementById(id);assert(el,'missing actual dialog '+key);
   const clone=el.cloneNode(true);clone.id='sample-popup-'+key;clone.classList.add('hidden','modal-overlay');clone.dataset.samplePopup=key;
   a.document.body.append(clone);el.classList.add('hidden');
  };
  snapshot('haushoch','haus-throw-modal',()=>a.c.hausOpenThrowModal('hoch',0,0));
  snapshot('haustief','haus-throw-modal',()=>a.c.hausOpenThrowModal('tief',0,0));
  snapshot('lotterie','lotterie-throw-modal',()=>a.c.openLotterieThrowModal('Julian',0));
  snapshot('tiberius','tiberius-throw-modal',()=>a.c.openTiberiusThrowModal());
  snapshot('darts','darts-throw-modal',()=>a.c.openDartsThrowModal('T1'));
  snapshot('tannenbaum','tannenbaum-throw-modal',()=>a.c.openTannenbaumThrowModal('T1'));
  const names=a.c.gameSetupState('plusminus').playerOrder||a.c.gameSetupState('plusminus').players;
  if(typeof a.c.openPlusminusSlotEdit==='function')snapshot('plusminus','plusminus-edit-modal',()=>a.c.openPlusminusSlotEdit(names?.[0]||'Julian',0));
  for(const key of keys)assert(a.c.gameSetupState(key)?.active,'final game must remain active: '+key);
  a.document.getElementById('toast').textContent='';
  a.document.body.dataset.tabletGames=JSON.stringify(keys);
  if(finish)await finish(a);
 });
}
module.exports={populated};
if(require.main===module)populated(Number(process.argv[3])||8).then(html=>{require('node:fs').writeFileSync(process.argv[2],html);process.exit(0)}).catch(e=>{console.error(e);process.exit(1)});

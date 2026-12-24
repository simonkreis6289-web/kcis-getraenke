import {stationClient} from './station-client.js';

const errorText=error=>error?.code==='permission-denied'?'Firebase hat den Zugriff verweigert. Prüfe die Spielleitungsfreigabe und die Firestore-Regeln.':error?.message||'Firebase antwortet nicht.';
let loggingOut=false;

function manage(kind){
const isWurf=kind==='wurf',device=isWurf?'Wurfstation':'Getränkehandy';
const $=id=>document.getElementById((isWurf?'kc-wurf-':'kc-station-')+id);
const client=stationClient(false,kind);
const storageKey=club=>'kc-'+(isWurf?'wurf':'station')+'-pairing-'+club;

let club='', operatorUid='', control=null, pairing=null, presence=null, code='', busy=false, draining=false;
let queue=[], stops=[], stopPairing=null, managementError='';
let link=null,linkGeneration='',direct=false;
const enabled=()=>isWurf&&!!club&&localStorage.getItem('kc-wurf-lan-'+club)==='true';
function stopLink(){
 const current=link;link=null;linkGeneration='';direct=false;current?.close();
}
function publish(target,root,conflict){
 if(!isWurf||target!==club||!link)return;
 if(conflict){stopLink();render();return;}
 if(root)link.publish(KCWurf.stationView(root),Number(root.tabletSequence)||0);
}
function connectLink(){
 if(loggingOut||!enabled()||!control?.uid||!window.KCTabletSync?.ready||window.KCTabletSync.localConflict){
  stopLink();return;
 }
 if(linkGeneration===control.generation)return;
 stopLink();
 const target=club,generation=control.generation;
 linkGeneration=generation;
 link=window.KCWurfLink?.create({
  role:'publisher',club:target,control,api:window.KCTabletSync.originalApi,
  onStatus(status){if(linkGeneration===generation){direct=status.direct;render();}},
  async onMessage(request,reply,isOpen){
   if(request?.type!=='throw')return;
   const authorized=()=>!loggingOut&&!!link&&isOpen()&&enabled()&&club===target&&selectedClub()===target&&control?.generation===generation&&
    !window.kcEveningResetBusy;
   if(!authorized())return;
   try{
    await window.KCWurfApp.processLocal(target,request,authorized);
    if(authorized())reply({type:'receipt',id:request.id,status:'applied',view:KCWurf.stationView(window.KCTabletSync.server)});
   }catch(error){
    if(authorized())reply({type:'receipt',id:request.id,status:'rejected',description:errorText(error),
     view:KCWurf.stationView(window.KCTabletSync.server)});
   }
  }
 });
 publish(target,window.KCTabletSync.server,false);
}
const time=value=>value?.toMillis?.()||0;
const date=value=>value?new Date(value).toLocaleString('de-DE'):'—';
function selectedClub(){return typeof ACTIVE_CLUB!=='undefined'&&ACTIVE_CLUB?getClubFirestoreId(ACTIVE_CLUB):'';}
function render(){
 const fresh=control?.uid&&presence?.uid===control.uid&&presence.generation===control.generation?time(presence.at):0;
 const signedIn=!!operatorUid;
 $('open-login').hidden=signedIn;
 $('management').hidden=!signedIn;
 $('status').textContent=managementError||(!signedIn?'Melde dich als Spielleitung an, um diese Station zu verwalten.':
  !club?'Bitte einen Club öffnen.':control?.uid?(control.label||device)+' · '+(Date.now()-fresh<85000?'Verbunden':'Kein aktueller Kontakt'):'Keine Gerätefreigabe vorhanden');
 if(isWurf){
  $('enabled').checked=enabled();
  if(signedIn&&club&&!managementError)$('status').textContent=!enabled()?'KC Wurf ausgeschaltet':
   direct?'Direkt im WLAN verbunden':control?.uid?'Warte auf die WLAN-Direktverbindung':'Kein Wurfgerät gekoppelt';
 }
 $('last').textContent=date(fresh);
 $('pair').disabled=busy||!signedIn||!club||!navigator.onLine||(isWurf&&!enabled());
 $('revoke').disabled=busy||!control?.uid||!navigator.onLine;
 $('reset').disabled=busy||!signedIn||!club;
 const valid=pairing&&time(pairing.expiresAt)>Date.now()&&['open','requested'].includes(pairing.status);
 $('challenge').hidden=!valid;
 $('approve').hidden=pairing?.status!=='requested';
 $('reject').hidden=pairing?.status!=='requested';
 $('approve').disabled=busy;$('reject').disabled=busy;
 $('request').textContent=pairing?.status==='requested'?'Anfrage von '+pairing.label+' · bitte am Tablet bestätigen.':
  'Mit dem Gerät scannen. Gültig bis '+date(time(pairing?.expiresAt))+'.';
}
function drawCode(){
 const url=new URL(isWurf?'wurfstation.html':'getraenkestation.html',location.href);
 url.hash=new URLSearchParams({club,code}).toString();
 const qr=window.qrcode(0,'M');
 qr.addData(url.href);qr.make();
 const canvas=$('qr'),cells=qr.getModuleCount(),scale=5,pad=4;
 canvas.width=canvas.height=(cells+pad*2)*scale;
 const context=canvas.getContext('2d');
 context.fillStyle='white';context.fillRect(0,0,canvas.width,canvas.height);
 context.fillStyle='#142747';
 for(let y=0;y<cells;y++)for(let x=0;x<cells;x++)if(qr.isDark(y,x))context.fillRect((x+pad)*scale,(y+pad)*scale,scale,scale);
 $('link').href=url.href;
}
function watchPairing(){
 stopPairing?.();stopPairing=null;pairing=null;
 if(!code)return;
 drawCode();
 stopPairing=client.watchPairing(club,code,value=>{
  pairing=value;
  if(['approved','rejected'].includes(value?.status))localStorage.removeItem(storageKey(club));
  render();
 },error=>{managementError=errorText(error);render();});
}
function connect(force=false){
 const next=operatorUid?selectedClub():'';
 if(next===club&&!force)return;
 stopLink();
 for(const stop of stops)stop();
 stops=[];stopPairing?.();stopPairing=null;pairing=null;control=null;presence=null;queue=[];code='';club=next;
 if(club){
  code=localStorage.getItem(storageKey(club))||'';
  watchPairing();
  const failed=error=>{managementError=errorText(error);render();};
  stops=[
   client.watchControl(club,value=>{control=value;managementError='';if(isWurf)connectLink();render();void drain();},failed),
   client.watchPresence(club,value=>{presence=value;render();},failed)
  ];
  if(!isWurf)stops.push(client.watchQueued(club,value=>{queue=value;void drain();},failed));
 }
 render();
}
async function flush(){
 if(!window.KCTabletSync?.ready||!(await window.KCTabletSync.waitForUpload()))throw Error('Offene Tablet-Buchungen müssen zuerst von Firebase bestätigt werden.');
}
async function drain(){
 if(loggingOut||isWurf||draining||busy||!club||club!==selectedClub()||!control||!queue.length||!navigator.onLine||
    !window.KCTabletSync?.ready||window.kcEveningResetBusy)return;
 const target=club,id=queue[0].id;
 draining=true;
 try{
  await flush();
  if(loggingOut||club!==target||selectedClub()!==target||busy||window.kcEveningResetBusy)return;
  await window.firestoreApi.processDrinkStationCommand(target,id);
  await flush();
  if(target===club&&selectedClub()===target)renderAll();
  queue=queue.filter(row=>row.id!==id||target!==club);
 }catch(error){if(target===club)managementError=errorText(error);}
 finally{draining=false;render();if(club===target&&queue.length&&queue[0].id!==id)void drain();}
}
async function action(fn){
 if(busy||loggingOut)return;
 busy=true;managementError='';render();
 try{await fn();}
 catch(error){managementError=errorText(error);}
 finally{busy=false;render();void drain();}
}
if(isWurf)$('enabled').onchange=()=>{
 if(!club)return;
 localStorage.setItem('kc-wurf-lan-'+club,String($('enabled').checked));
 connectLink();render();
};
$('pair').onclick=()=>action(async()=>{
 const target=club;
 const next=await client.createPairing(target);
 if(target!==club)return;
 code=next;localStorage.setItem(storageKey(club),code);watchPairing();
});
$('approve').onclick=()=>action(async()=>{await flush();await client.approve(club,code,true);});
$('reject').onclick=()=>action(()=>client.approve(club,code,false));
$('revoke').onclick=()=>{if(confirm('Buchungsrechte für dieses Gerät widerrufen?'))void action(async()=>{await flush();await client.revoke(club);});};
$('reset').onclick=()=>action(async()=>{
 if(control?.uid){await flush();await client.revoke(club);}
 if(pairing?.status==='requested'&&time(pairing.expiresAt)>Date.now())await client.approve(club,code,false);
 localStorage.removeItem(storageKey(club));code='';watchPairing();
});
const administration={
 get coupled(){return !loggingOut&&direct&&enabled()&&club===selectedClub();},
 setOperator(uid){
  if(operatorUid===uid)return;
  operatorUid=uid;managementError='';connect(true);
 },
 publish,
 show(){connect();render();},
 async beforeClose(){
  try{
   if(!operatorUid||!selectedClub())return true;
   const configured=await client.readControl(selectedClub());
   if(!configured)return true;
   busy=true;render();
   await flush();
   await window.firestoreApi.closeDrinkStationEvening(selectedClub());
   await flush();
   return true;
  }catch(error){showToast(errorText(error),'error');return false;}
  finally{busy=false;render();}
 }
};
render();
setInterval(()=>{connect();if(isWurf&&club)connectLink();if(club)render();void drain();},3000);
return administration;
}
function manageOperator(stations){
 const client=stationClient();
 const $=id=>document.getElementById('kc-operator-'+id);
 // The protected club directory also needs the existing login on a fresh tablet.
 const card=document.getElementById('kc-operator'),start=document.getElementById('club-start-screen');
 const slot=document.getElementById('kc-start-login');
 if(card&&slot&&start&&typeof MutationObserver==='function'){
  const parent=card.parentNode,next=card.nextSibling;
  const place=()=>{
   if(!start.classList.contains('hidden'))slot.append(card);
   else if(card.parentNode!==parent)parent.insertBefore(card,next);
  };
  new MutationObserver(place).observe(start,{attributes:true,attributeFilter:['class']});place();
 }
 let identity=null,loaded=false,busy=false,error='',authEvent=0;
 function render(){
  const state=identity?'signed-in':loaded?'signed-out':'loading';
  const label=identity?'Angemeldet':loaded?'Anmeldung erforderlich':'Anmeldung wird geprüft …';
  $('badge').dataset.state=state;
  $('badge-status').textContent=label;
  $('status').dataset.state=state;
  $('status').textContent=identity?'Als Spielleitung angemeldet':label;
  $('login').hidden=!loaded||!!identity;
  $('account').hidden=!identity;
  $('identity').textContent=identity?.email||'Spielleitungskonto';
  $('help').hidden=!!identity;
  $('submit').disabled=busy;
  $('signout').disabled=busy;
  $('error').textContent=error;
  $('error').hidden=!error;
 }
 function applyIdentity(user){
  const previous=identity?.uid;
  identity=user;loaded=true;
  window.KCDisplayAdmin?.operator(user?.uid||'');
  if(user?.uid&&user.uid!==previous&&typeof loadClubListFromFirestore==='function'&&window.firestoreApi?.displayStore)void loadClubListFromFirestore();
  const uid=identity?.uid||'';
  stations.forEach(station=>station.setOperator(uid));
  if(uid&&uid!==previous)void window.KCTabletSync?.reconnect().catch(()=>{});
  render();
 }
 client.onAuth(async user=>{
  const event=++authEvent;
  try{
   const token=user?await user.getIdTokenResult():null;
   if(event!==authEvent)return;
   if(user&&token.claims.kcOperator!==true)error='Dieses Konto hat keine Spielleitungsfreigabe.';
   else if(!busy)error='';
   applyIdentity(token?.claims.kcOperator===true?user:null);
  }catch{
   if(event!==authEvent)return;
   error='Die Spielleitungsfreigabe konnte nicht geprüft werden. Bitte erneut anmelden.';
   applyIdentity(null);
  }
 });
 async function action(run){
  if(busy)return;
  busy=true;error='';render();
  try{await run();}
  catch(failure){error=failure.message||'Die Anmeldung konnte nicht verarbeitet werden.';}
  finally{busy=false;render();}
 }
 $('login').addEventListener('submit',event=>{
  event.preventDefault();
  void action(async()=>{
   try{
    const {user}=await client.signIn($('email').value.trim(),$('password').value);
    const token=await user.getIdTokenResult(true);
    if(token.claims.kcOperator!==true){
     await client.signOut();
     throw Error('Dieses Konto hat keine Spielleitungsfreigabe.');
    }
   }catch(failure){
    if(['auth/invalid-credential','auth/invalid-email','auth/wrong-password','auth/user-not-found'].includes(failure.code)){
     throw Error('Anmeldung fehlgeschlagen. Prüfe E-Mail und Passwort.');
    }
    if(failure.code==='auth/network-request-failed')throw Error('Anmeldung derzeit nicht möglich. Prüfe die Internetverbindung.');
    throw failure;
   }finally{$('password').value='';}
  });
 });
 $('signout').onclick=()=>void action(async()=>{
  loggingOut=true;
  try{
   const sync=window.KCTabletSync,pending=sync?.diagnostics();
   if((pending?.uploading||pending?.inflightSequence||pending?.pendingSequence||sync?.inUnit)&&
      !(await sync.waitForUpload())){
    throw Error('Vor dem Abmelden müssen noch Buchungen mit Firebase synchronisiert werden.');
   }
   await client.signOut();
  }finally{loggingOut=false;}
 });
 render();
}

window.KCStationAdmin=manage('drink');
window.KCWurfAdmin=manage('wurf');
manageOperator([window.KCStationAdmin,window.KCWurfAdmin]);

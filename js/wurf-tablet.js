import {startWurfStation} from './wurf-station.js?v=20261231-v436';

const status=document.getElementById('wurf-status'),retry=document.getElementById('panel-retry');
const {random,read,valid,deviceKey,channel}=window.KCWurfPanel;
function notice(message,again=false){
 status.textContent=message;
 status.dataset.connection='waiting';
 retry.hidden=!again;
}
function register(token){
 return new Promise((resolve,reject)=>{
  const device={club:token.club,id:token.id,generation:random()};
  let sent=false,link,deadline;
  function finish(error){
   clearTimeout(deadline);
   link?.close();
   if(error)reject(error);else resolve(device);
  }
  notice('Tablet wird gekoppelt …');
  link=channel(token,'viewer',window.firestoreApi,{
   onStatus(state){
    if(!state.direct||sent)return;
    try{
     if(!link.sendMessage({type:'register',generation:device.generation}))return;
     sent=true;
     localStorage.setItem(deviceKey,JSON.stringify(device));
     clearTimeout(deadline);
     // A closing data channel may lose the last acknowledgement.
     deadline=setTimeout(()=>finish(),1300);
    }catch{finish(Error('Speicher nicht verfügbar. Bitte im normalen Browser öffnen.'));}
   },
   onMessage(message){if(sent&&message?.type==='registered')finish();}
  });
  if(!link)throw Error('Dieser Browser unterstützt keine WLAN-Direktverbindung.');
  deadline=setTimeout(()=>finish(Error('Kopplung fehlgeschlagen. WLAN prüfen und einen neuen QR-Code scannen.')),35000);
 });
}
async function boot(){
 const params=new URLSearchParams(location.hash.slice(1));
 if(location.hash)history.replaceState(null,'',location.pathname);
 let device=read(deviceKey);
 if(params.has('generation')){
  const token=Object.fromEntries(params);
  if(!valid(token)||!Number.isFinite(+token.until)||+token.until<=Date.now()){
   notice('QR-Code ungültig oder abgelaufen. An der Spielleitung einen neuen Code erstellen.',!!device);return;
  }
  if(device?.id!==token.id)device=await register(token);
 }
 if(!device){
  notice('An der Spielleitung unter Einstellungen → Stationäre Wurfstation den QR-Code scannen.');return;
 }
 await startWurfStation({
  device,layout,
  connect(handlers){
   let timeout,link,connected=false;
   function wait(){
    clearTimeout(timeout);
    timeout=setTimeout(()=>{
     link?.close();
     handlers.onStatus({direct:false});
     notice('Keine Verbindung. WLAN und Freigabe an der Spielleitung prüfen.',true);
    },35000);
   }
   wait();
   link=channel(device,'viewer',window.firestoreApi,{...handlers,onStatus(state){
    if(state.direct)clearTimeout(timeout);
    else if(connected)wait();
    connected=state.direct;
    handlers.onStatus(state);
   }});
   return link;
  }
 });
}
retry.onclick=()=>location.reload();
const full=document.getElementById('panel-full');
full.hidden=!document.fullscreenEnabled;
full.onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
 catch{full.hidden=true;}
};
document.addEventListener('fullscreenchange',()=>full.textContent=document.fullscreenElement?'Verkleinern':'Vollbild');
let wake;
async function awake(){
 if(document.visibilityState!=='visible'||!navigator.wakeLock||wake&&!wake.released)return;
 try{wake=await navigator.wakeLock.request('screen');}catch{}
}
document.addEventListener('visibilitychange',awake);void awake();
if(navigator.getBattery)navigator.getBattery().then(battery=>{
 const draw=()=>document.getElementById('panel-power').textContent=(battery.charging?'⚡ ':'')+Math.round(battery.level*100)+' %';
 battery.addEventListener('levelchange',draw);battery.addEventListener('chargingchange',draw);draw();
}).catch(()=>{});
boot().catch(err=>notice(err.message||'Verbindung fehlgeschlagen.',!!read(deviceKey)));

// Keep all booking and selection handlers shared with the mobile station.
function layout(board,turn){
 if(!turn||!board.children.length)return;
 const side=document.createElement('aside'),input=document.createElement('section');
 const nodes=[...board.children];
 const rack=board.querySelector('.wurf-lane'),places=board.querySelector('.panel-places');
 const keys=board.querySelector('.game-pinpad');
 const menu=board.querySelector('.wurf-buttons:not(.panel-places)');
 for(const child of nodes){
  const summary=child.matches('.wurf-turn,.wurf-game-title,.panel-info,.wurf-preview,.panel-places')||
   child===places?.previousElementSibling||child===rack?.previousElementSibling||
   (keys&&menu&&(child===menu||child===menu.previousElementSibling));
  (summary?side:input).append(child);
 }
 if(rack){
  input.classList.add('rack-input');
  const controls=document.createElement('div');
  controls.append(...[...input.children].filter(x=>x!==rack));
  input.append(controls);
 }
 if(places&&places.children.length>6)places.classList.add('many');
 board.replaceChildren(side,input);
}

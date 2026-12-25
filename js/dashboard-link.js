/* Anzeige direkt übertragen. Empfangene Ansichten werden niemals zurück in die Kasse geschrieben. */
(()=>{
 const games=['tannenbaum','darts','lotterie','tiberius','mensch','plusminus','haushoch','haustief','sichern','fuchsjagd','tor','sechstage','blackjack','gluecksspirale','siebener','hindernis','bergundtal','ballermann','lattenzaun','guterschnitt','parteienspiel','dreieuro','ebbeflut','hochsprung','poker','pfaelzer','tausend','abschreibung','lottokoenig','tageskurs','swingerclub','hektik','boesesieben','lasvegas','duell','boerse','viergewinnt','tresor','platteputzen','kuhstall','ansagen'];
 const fields=['stationEvents','personalThrows','eveningCounters','dashboardSettings','persons','DRINKS','prices','STRAFEN','strafPrices','STRAFEN_LIMIT','timePenaltySettings','wurfSettings','TANNENBAUM_BASE','hausnummerSettings','seatingOrder','groupSettings','clubCalendarData','clubTermine','clubKegelSerie','dashboardActiveGame','dashboardGameOverview','dashboardCashView','dashboardClubContent','dashboardRules','dashboardDraw','dashboardRandomDraw','dashboardAnnouncement','gameOptions','bahnTimerStart','bahnTimerRunning','bahnElapsedSeconds','bahnPreisProStunde','teamStopwatchActive','teamStopwatchRunning','teamStopwatchStart','teamCountdownDuration','teamCountdownRemainingBefore','currentEveningStartedAt','eveningResetRevision',...games.map(k=>k+'State')];
 const uid=()=>typeof crypto.randomUUID==='function'?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>('0'+n.toString(16)).slice(-2)).join(''),stamp=()=>window.KCSharedClock?.now()??Date.now();
 function lean(value){if(Array.isArray(value))return value.map(lean);if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([k])=>!['undoStack','commands','receipts'].includes(k)).map(([k,v])=>[k,lean(v)]));return value;}
 function project(state){
  const out={};
  for(const key of ['syncProtocol','extraGameSettings','cashBookSettings','cashStandingOrders','penaltyStatsSettings'])if(state[key]!==undefined)out[key]=lean(state[key]);
  for(const key of fields)if(state[key]!==undefined)out[key]=lean(state[key]);
  if(state.eveningMilestones)out.eveningMilestones={events:lean(state.eveningMilestones.events||[])};
  const log=Array.isArray(state.penaltyStatsLog)?state.penaltyStatsLog:[];
  // Quick bookings prepend entries, while some game transactions append them.
  const recent=log.map(event=>({event,at:Date.parse(event?.createdAt)||0})).sort((a,b)=>b.at-a.at).slice(0,64);
  out.penaltyStatsLog=lean(recent.map(({event})=>event));
  return out;
 }
 function valid(frame,club){return (frame?.operations===undefined||Array.isArray(frame.operations)&&frame.operations.length<=4)&&frame?.v===1&&frame.club===club&&typeof frame.source==='string'&&frame.source.length<100&&Number.isSafeInteger(frame.sequence)&&frame.sequence>=0&&frame.state&&typeof frame.state==='object'&&!Array.isArray(frame.state)&&typeof frame.baseEvening==='string';}
 function reconcile(base,frame,{preferDirect=false}={}){
  if(!frame||frame.conflict||!base&&(!preferDirect||frame.state?.syncProtocol!==1))return base;
  if(base&&(frame.sequence<Number(base.tabletSequence||0)||!preferDirect&&frame.sequence===Number(base.tabletSequence||0)))return base;
  if(base&&Number.isSafeInteger(frame.baseRevision)&&Number(base.syncRevision||0)>frame.baseRevision&&
     !frame.operations?.includes(base.syncOperation))return base;
  const evening=String(base?.currentEveningStartedAt||''),next=String(frame.state.currentEveningStartedAt||'');
  if(base&&evening!==next&&(evening!==frame.baseEvening||Number(frame.state.eveningResetRevision||0)<=Number(base.eveningResetRevision||0)))return base;
  const view={...base};for(const k of [...fields,'syncProtocol','extraGameSettings','cashBookSettings','cashStandingOrders','penaltyStatsSettings','penaltyStatsLog','eveningMilestones'])if(Object.hasOwn(frame.state,k))view[k]=frame.state[k];
  if(frame.useConfirmedAvatars&&Array.isArray(view.persons)){
   const avatars=new Map((base?.persons||[]).map(person=>[person.name,person.avatarData]));
   view.persons=view.persons.map(person=>avatars.get(person.name)?{...person,avatarData:avatars.get(person.name)}:person);
  }
  return {...view,directClubDocuments:frame.content||{},tabletClock:{...frame.clock,sequence:frame.sequence}};
 }
 // Host-only ICE: keep mDNS names and private/link-local addresses, including tablet hotspot interfaces.
 function localAddress(address){
  if(/^::ffff:\d/i.test(address))address=address.slice(7);
  if(/^[a-z0-9-]+\.local\.?$/i.test(address))return true;
  const octets=address.split('.').map(Number);
  if(/^\d+\.\d+\.\d+\.\d+$/.test(address)&&octets.every(n=>n>=0&&n<=255)){
   const [a,b]=octets;
   return a===10||a===172&&b>=16&&b<=31||a===192&&b===168||a===169&&b===254;
  }
  return address.includes(':')&&/^(?:f[cd][a-f0-9]{2}|fe[89ab][a-f0-9]):/i.test(address);
 }
 function lanDescription(description,preferV4=false){
  const lines=description?.sdp?.split(/\r?\n/);
  if(!lines)return null;
  // Retry with private IPv4 when both address families are advertised.
  // Never discard the only usable route (including mDNS-only browsers).
  const v4=preferV4&&lines.some(line=>{
   const parts=line.trim().split(/\s+/);
   return line.startsWith('a=candidate:')&&parts[6]==='typ'&&parts[7]==='host'&&
    parts[2].toLowerCase()==='udp'&&/^\d+\./.test(parts[4])&&localAddress(parts[4]);
  });
  let count=0;
  const sdp=lines.filter(line=>{
   if(!line.startsWith('a=candidate:'))return !line.startsWith('a=remote-candidates:');
   const candidate=line.trim().split(/\s+/);
   const allowed=candidate[6]==='typ'&&candidate[7]==='host'&&localAddress(candidate[4]||'')&&(!v4||/^\d+\./.test(candidate[4]));
   if(allowed)count++;
   return allowed;
  }).join('\r\n');
  return count?{type:description.type,sdp}:null;
 }
 // A peer-reflexive address may be hidden even though ICE has selected
 // a signalled mDNS endpoint. Only correlate the same UDP port on this PC.
 function matchesMdns(pc,candidate){
  const port=Number(candidate?.port);
  if(!Number.isInteger(port)||port<1||port>65535||candidate.protocol!=='udp')return false;
  return !!pc.remoteDescription?.sdp?.split(/\r?\n/).some(line=>{
   const f=line.trim().split(/\s+/);
   return line.startsWith('a=candidate:')&&f[1]==='1'&&f[2]?.toLowerCase()==='udp'&&
    /^[a-z0-9-]+\.local\.?$/i.test(f[4])&&Number(f[5])===port&&f[6]==='typ'&&f[7]==='host';
  });
 }
 async function route(pc,{allowPeerReflexive=false,secure=false,trace}={}){
  // Some engines expose the selected ICE pair before the stats report is populated.
  let native='unknown';
  const address=c=>c?.address||c?.ip||'';
  const masked=c=>secure&&['0.0.0.0','::'].includes(address(c));
  const nonLocal=c=>address(c)&&!masked(c)&&!localAddress(address(c));
  if(allowPeerReflexive)try{
   const pair=pc.sctp?.transport?.iceTransport?.getSelectedCandidatePair?.();
   if(pair?.local&&pair.remote){
    const ends=[pair.local,pair.remote];
    if(ends.some(c=>c.type==='relay'))return 'relay';
    if(ends.some(nonLocal))return 'public';
    if(secure&&ends.some(c=>c.type&&c.type!=='host'&&c.type!=='prflx'))return 'peer';
    if(ends.every(c=>(c.type==='host'||c.type==='prflx')&&localAddress(c.address||'')))native='local';
   }
  }catch{}
  if(typeof pc?.getStats!=='function')return native;
  try{
   const stats=await pc.getStats();let selected=null,nominated=null;const active=[];
   stats.forEach(row=>{
    if(row.type==='transport'&&row.selectedCandidatePairId)selected=stats.get(row.selectedCandidatePairId);
    if(secure&&row.type==='candidate-pair'&&row.state==='succeeded'&&row.bytesSent>0&&row.bytesReceived>0)active.push(row);
    if(row.type==='candidate-pair'&&(row.selected||row.nominated&&row.state==='succeeded'))nominated=row;
   });
   // A data-only transport may omit selectedCandidatePairId. Never guess between active pairs.
   const pair=selected||nominated||(active.length===1?active[0]:null);
   const a=stats.get(pair?.localCandidateId),b=stats.get(pair?.remoteCandidateId);
   const local=a?.candidateType,remote=b?.candidateType;
   if(trace&&pair){
    const kind=(t,c)=>{
     const label=['host','prflx','srflx','relay'].includes(t)?t:'?';
     const ip=address(c);
     const scope=!ip||masked(c)?'verborgen':nonLocal(c)?'öffentlich':/\.local\.?$/i.test(ip)?'mDNS':ip.includes(':')?'IPv6 lokal':'IPv4 lokal';
     return label+' ('+scope+')';
    };
    trace.pair=kind(local,a)+' → '+kind(remote,b);
   }
   if(local==='relay'||remote==='relay')return 'relay';
   if(secure&&[a,b].some(nonLocal))return 'public';
   if(secure&&local==='host'&&remote==='host'&&(masked(a)||masked(b))){
    if(native==='local')return native;
    return localAddress(address(a))&&matchesMdns(pc,b)?'mdns':'unknown';
   }
   if(local==='host'&&remote==='host')return [a,b].every(candidate=>{const ip=candidate.address||candidate.ip;return !ip||localAddress(ip);})?'local':'public';
   // Desktop browsers may report a resolved mDNS LAN peer as prflx.
   // Accept this only for the dashboard and only with two explicit LAN addresses.
   if(allowPeerReflexive&&[local,remote].every(type=>type==='host'||type==='prflx')&&
      [a,b].every(candidate=>localAddress(candidate.address||candidate.ip||'')))return 'local';
   if(secure&&native!=='local'&&local==='host'&&localAddress(address(a))&&
      remote==='prflx'&&(!address(b)||masked(b))&&matchesMdns(pc,b))return 'mdns';
   if([a,b].some(nonLocal))return 'public';
   if([local,remote].some(t=>t&&t!=='host'&&t!=='prflx'))return 'peer';
   return native;
  }catch{return native;}
 }
 // Only retain local, enumerated observations. No SDP, addresses, payloads or credentials.
 const reasons={
  'channel-closed':'Kanal geschlossen · Auslöser unbekannt','ice-failed':'Browser meldet Verbindungsabbruch',
  'attempt-timeout':'Zeitlimit erreicht','network-change':'Netzänderung ohne aktuellen Kontakt',
  'browser-start':'WebRTC konnte nicht starten','no-local-candidates':'Keine lokale Adresse angeboten',
  'firebase-read':'Signalisierung nicht lesbar','firebase-write':'Versand über Firebase nicht bestätigt',
  'answer-rejected':'Browser hat die Antwort abgelehnt','unusable-answer':'Antwort nicht verwertbar',
  'frame-too-large':'Anzeige zu groß','replaced':'Neuer Versuch vom Dashboard','revoked':'Kanal am Tablet beendet',
  'answer-error':'Tablet konnte die Antwort nicht erstellen oder senden','limit':'Gerätegrenze erreicht',
  'offer-error':'Angebot ohne lokale Adresse','route-public':'Öffentliche Route abgelehnt',
  'route-peer':'Nicht lokaler Weg','route-relay':'Vermittlungsserver abgelehnt',
  'route-unknown':'Lokaler Weg nicht mehr bestätigt','route-mdns':'Gegenbestätigung fehlt'
 };
 const routes={local:'lokal',unknown:'nicht feststellbar',public:'öffentlich',peer:'nicht lokal',relay:'Vermittlungsserver',mdns:'verdeckte Adresse (mDNS)'};
 function history(role){
  const logs=new Map(),viewer=role==='viewer';
  let panel,device,warning='';
  function begin(id){
   const rows=logs.get(id)||[],row={start:Date.now(),offer:!viewer};
   rows.unshift(row);rows.length=Math.min(10,rows.length);logs.set(id,rows);
   return row;
  }
  function finish(row,reason){
   if(!row||row.end)return;
   row.end=Date.now();row.reason=reason;
  }
  function report(id){
   const now=Date.now(),yes=v=>v?'ja':'–',duration=ms=>(Math.max(0,ms)/1000).toFixed(1)+' s';
   const version=String(window.KCRelease?.version||'').match(/-(\d+)$/)?.[1]||'417';
   const header='WLAN-Diagnose · V'+version+' · '+(viewer?'Dashboard':'Tablet')+' · '+new Date(now).toLocaleTimeString('de-DE');
   const entries=(logs.get(id)||[]).map(r=>{
    const stop=r.end||now;
    const result=r.end?(reasons[r.reason]||'Versuch beendet'):r.data?'Direkte Daten bestätigt':'Aufbau läuft';
    return [
     new Date(r.start).toLocaleTimeString('de-DE')+' · '+duration(stop-r.start)+' · '+result,
     (viewer?'Anfrage gesendet':'Anfrage empfangen')+' '+yes(r.offer)+' · Antwort '+(viewer?'empfangen ':'gesendet ')+yes(r.answer),
     'Kanal offen '+(r.open?duration(stop-r.open):'–')+' · ICE '+(r.ice||'–')+' · '+(r.pair||'Kein Paar gemeldet'),
     'Weg '+(routes[r.route]||'ungeprüft')+' · lokal bestätigt '+yes(r.local)+' · Gegenbestätigung '+yes(r.other),
     (viewer?'Spielstand empfangen ':'Empfang des Spielstands quittiert ')+yes(r.data)+(r.note?' · '+reasons[r.note]:'')
    ].join('\n');
   });
   return [header,!window.RTCPeerConnection&&!window.webkitRTCPeerConnection?'Dieser Browser unterstützt kein WebRTC.':'',warning,entries.join('\n\n')||'Noch keine Anfrage erfasst.'].filter(Boolean).join('\n\n');
  }
  function close(){panel?.remove();panel=null;}
  function show(id){
   close();device=id;
   const doc=window.document;
   const add=(parent,tag,text)=>{
    const el=doc.createElement(tag);if(text)el.textContent=text;parent.appendChild(el);return el;
   };
   panel=add(doc.body,'div');panel.className='kc-wlan';
   const box=add(panel,'section');box.setAttribute('role','dialog');box.setAttribute('aria-label','WLAN-Diagnose');
   add(box,'h2','WLAN-Diagnose');
   add(box,'p','Momentaufnahme der letzten 10 Versuche. Ein Strich bedeutet „nicht beobachtet“. Der Verlauf bleibt auf diesem Gerät und wird beim Neuladen oder Clubwechsel gelöscht.');
   const area=add(box,'textarea');area.readOnly=true;area.setAttribute('aria-label','Verbindungsverlauf');
   const actions=add(box,'div'),feedback=add(box,'p');feedback.setAttribute('role','status');
   function button(label,fn){const b=add(actions,'button',label);b.type='button';b.onclick=fn;return b;}
   const refresh=()=>{area.value=report(id);area.scrollTop=0;feedback.textContent='';};
   button('Diagnose kopieren',async()=>{
    try{await window.navigator.clipboard.writeText(area.value);feedback.textContent='Diagnose kopiert.';}
    catch{area.focus();area.select();feedback.textContent='Text markiert. Bitte über das Menü oder mit Strg + C kopieren.';}
   });
   button('Aktualisieren',refresh);
   const exit=button('Schließen',close);refresh();exit.focus();
   panel.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();close();}};
  }
  return {begin,finish,report,show,fail(){warning=reasons['firebase-read'];},forget(id){logs.delete(id);if(device===id)close();},close(){close();logs.clear();}};
 }
 function create({role,club,api,getBase=()=>null,onFrame=()=>{},onStatus=()=>{},wurf=false,onMessage,projectState=project,eager=false}){
  const secure=!wurf&&!!api?.secure;
  const log=secure?history(role):null;
  const BC=wurf||secure?null:window.BroadcastChannel,PC=window.RTCPeerConnection||window.webkitRTCPeerConnection;
  if(!BC&&!PC&&!api?.subscribeDashboardDiagnostic)return {checkDirect:async()=>'unsupported',publish(){},revoke(){},close(){log?.close();},showDiagnostics(id){log?.show(id);}};
  let closed=false,latest=null,bc=null,unsub=null,viewerUnsub=null,busy=false,nextOfferAt=0,viewerPeer=null,serial=0,version=0,attempts=0;
  let retryTimer=null;
  eager=eager&&!wurf;
  const created=Date.now(),monotonic=()=>window.performance?.now()??Date.now();
  const diagnosticOff=[];
  let lastViaPeer=false,presence=null,lastPresence=0,presenceBusy=false,lastProbe='',probe=null,directCheck=null;
  let viewerStep='club',viewerIssue=null;
  function notifyViewer(listener){
   try{listener?.({step:viewerStep,issue:viewerIssue});}catch{}
  }
  function viewerProgress(step,issue){
   if(role!=='viewer'||closed)return;
   viewerStep=step||viewerStep;
   if(issue)viewerIssue={code:issue,step:viewerStep};
   for(const listener of directCheck?.listeners||[])notifyViewer(listener);
  }
  const diagnosticAvailable=!wurf&&!!(api?.subscribeDashboardDiagnostic&&api?.sendDashboardDiagnostic);
  const source=uid(),peers=new Map(),acks=new Map(),assembling=new Map();let viewerId=(wurf?'wurf_':'')+uid();
  try{if(role==='viewer'&&window.sessionStorage){const key=(wurf?'kcis_wurf_peer_':'kcis_tv_peer_')+club,saved=window.sessionStorage.getItem(key);if(/^[a-zA-Z0-9_-]{1,80}$/.test(saved||''))viewerId=saved;else window.sessionStorage.setItem(key,viewerId);}}catch{}
  if(secure&&api.viewerId)viewerId=api.viewerId;
  function viewerDirect(now=Date.now()){
   return viewerPeer?.local===true&&viewerPeer.dc?.readyState==='open'&&
    viewerPeer.heard>0&&now-viewerPeer.heard<10000&&lastViaPeer;
  }
  function settleDirectCheck(result){
   if(!directCheck)return;
   const pending=directCheck;directCheck=null;
   clearTimeout(pending.timer);
   pending.resolve(result);
  }
  function report(){
   const now=Date.now();
   for(const [id,row] of acks)if(now-row.at>8000)acks.delete(id);
   const acknowledged=[...acks.values()].sort((a,b)=>Number(!!b.peer)-Number(!!a.peer))[0];
   const cloud=!!(presence?.expiresAt>stamp()&&window.navigator?.onLine!==false);
   const direct=acknowledged?.peer?.local===true||role==='viewer'&&viewerDirect(now);
   if(directCheck&&direct)settleDirectCheck('direct');
   const mode=direct?'direct':cloud?'firebase':now-created<12000?'connecting':'disconnected';
   const devices=Array.from(acks).filter(([,v])=>v.peer?.local&&v.peer.dc?.readyState==='open').map(([key])=>key);
   try{onStatus({mode,direct,...(secure?{devices}:{}),peers:acks.size,webrtc:typeof PC==='function',
    tvWebrtc:acknowledged?.webrtc??(cloud?presence.webrtc:undefined),
    route:acknowledged?(acknowledged.peer?acknowledged.peer.route||'unknown':'browser'):null});}catch{}
  }
  const post=msg=>{try{bc?.postMessage(msg);}catch{}};
  const channelSend=(peer,msg)=>{if(peer?.dc?.readyState!=='open')return;try{peer.dc.send(JSON.stringify(msg));}catch{}};
  function received(frame,via,peer){
   if(!valid(frame,club)||peer&&(!peer.local||frame.source!==peer.source))return;
   if(peer&&Array.isArray(frame.avatarRefs)){
    if(frame.avatarRefs.some(ref=>!peer.avatars?.has(ref.key))){peer.avatarCacheDisabled=true;hello(peer);return;}
    const refs=new Map(frame.avatarRefs.map(ref=>[ref.name,peer.avatars.get(ref.key)]));
    frame={...frame,state:{...frame.state,persons:(frame.state.persons||[]).map(person=>refs.has(person.name)?{...person,avatarData:refs.get(person.name)}:person)}};
   }
   if(peer&&Array.isArray(frame.avatarKeys)){
    peer.avatars ||= new Map();
    const persons=new Map((frame.state.persons||[]).map(person=>[person.name,person.avatarData]));
    for(const [name,key] of frame.avatarKeys)if(typeof persons.get(name)==='string')peer.avatars.set(key,persons.get(name));
    while(peer.avatars.size>64)peer.avatars.delete(peer.avatars.keys().next().value);
   }
   if(secure&&peer)peer.lastFrame=frame;
   lastViaPeer=!!peer;
   if(peer?.trace)peer.trace.data=true;
   onFrame(frame,via);
   const ack={kind:'ack',club,viewerId,source:frame.source,sequence:frame.sequence,version:frame.version,webrtc:typeof PC==='function'};
   if(peer){peer.heard=Date.now();peer.sequence=frame.sequence;peer.version=frame.version;attempts=0;nextOfferAt=0;channelSend(peer,ack);}else post(ack);
   report();
  }
  function settleProbe(id,result){
   if(probe?.id!==id)return;
   const pending=probe;probe=null;clearTimeout(pending.timer);
   pending.resolve(result?{...result,ms:Math.max(0,monotonic()-pending.started)}:null);
  }
  function peerMessage(msg,peer){
   if(msg?.club!==club)return false;
   if(peer&&!peer.local)return false;
   // Whichever end finishes route verification last wakes the other end immediately.
   if(eager&&role==='viewer'&&peer&&msg.kind==='ready'&&msg.source===peer.source&&msg.connectionId===peer.id){hello(peer);return true;}
   if(role==='publisher'&&peer&&msg.kind==='hello'&&msg.connectionId===peer.id&&msg.viewerId===peer.viewerId){
    peer.hello=true;peer.avatarCache=msg.avatarCache===true;peer.heard=Date.now();if(latest)send(peer,latest);return true;
   }
   if(role==='publisher'&&msg.kind==='ack'&&msg.source===source&&typeof msg.viewerId==='string'&&msg.viewerId.length<=80&&(!peer||peer.hello&&msg.viewerId===peer.viewerId)){
    if(peer){if(peer.trace&&msg.version===peer.sentVersion)peer.trace.data=true;peer.heard=Date.now();peer.sequence=msg.sequence;peer.version=msg.version;if(msg.version===peer.sentVersion)peer.avatars=peer.sentAvatars;}
    acks.set(msg.viewerId,{at:Date.now(),webrtc:msg.webrtc===true,peer});
    report();return true;
   }
   if(role==='viewer'&&msg.kind==='ping'&&typeof msg.id==='string'&&msg.id.length<=80){
    const pong={kind:'pong',club,id:msg.id,webrtc:typeof PC==='function'};
    if(peer){
     peer.heard=Date.now();channelSend(peer,pong);
     if(peer.sequence!==undefined)channelSend(peer,{kind:'ack',club,viewerId,source:peer.source,sequence:peer.sequence,version:peer.version,webrtc:true});
    }else post(pong);
    return true;
   }
   if(role==='publisher'&&msg.kind==='pong'&&probe?.via==='direct'&&probe.peer===peer){
    settleProbe(msg.id,{via:peer?'webrtc':'browser',route:peer?.route||'unknown'});return true;
   }
   return false;
  }
  function measure(via,peer,progress){
   return new Promise(resolve=>{
    const id=uid(),started=monotonic(),timer=setTimeout(()=>settleProbe(id,null),via==='direct'?2500:10000);
    probe={id,started,timer,resolve,via,peer};
    const msg={kind:'ping',club,id};
    progress(via==='direct'?'direct-wait':'firebase-send');
    if(via==='direct'){
     if(peer)channelSend(peer,msg);else post(msg);
    }else{
     const failed=()=>{if(probe?.id===id){progress('firebase-failed');settleProbe(id,null);}};
     void Promise.resolve().then(()=>api.sendDashboardDiagnostic(club,msg)).then(ok=>{
      if(!ok){failed();return;}
      if(probe?.id===id)progress('firebase-wait');
     },failed);
    }
   });
  }
  let testing=false;
  async function test(onProgress){
   if(closed||role!=='publisher'||testing)return null;
   testing=true;
   const progress=step=>{try{onProgress?.(step);}catch{}};
   try{
    const live=[...acks.values()].filter(row=>Date.now()-row.at<=8000);
    const peer=live.find(row=>row.peer?.local&&row.peer.dc?.readyState==='open')?.peer;
    if(peer||live.some(row=>!row.peer)){
     const result=await measure('direct',peer,progress);
     if(result||closed)return result;
    }
    if(window.navigator?.onLine===false){progress('offline');return null;}
    if(!diagnosticAvailable){progress('unavailable');return null;}
    return await measure('firebase',null,progress);
   }finally{testing=false;}
  }
  function sendPresence(){
   const now=Date.now();
   if(closed||!diagnosticAvailable||!getBase()?.syncProtocol||window.navigator?.onLine===false||
      presenceBusy||now-lastPresence<45000)return;
   presenceBusy=true;lastPresence=now;
   void Promise.resolve().then(()=>api.sendDashboardDiagnostic(club,{kind:'presence',id:viewerId,webrtc:typeof PC==='function'})).catch(()=>{}).finally(()=>presenceBusy=false);
  }
  function send(peer,frame){
   if(secure&&!api.allowed(peer.viewerId))return;
   if(!peer.local||!peer.hello||peer.dc?.readyState!=='open')return;
   if(peer.dc.bufferedAmount>262144){peer.pending=frame;return;}
   peer.pending=null;
   let outgoing=frame;
   if(eager&&peer.avatarCache&&Array.isArray(frame.state.persons)){
    const avatarRefs=[],avatarKeys=[];
    peer.imageIds ||= new Map();
    const persons=frame.state.persons.map(person=>{
     if(typeof person.avatarData!=='string')return person;
     let key=peer.imageIds.get(person.avatarData);
     if(key&&peer.avatars?.get(person.name)===person.avatarData){
      const {avatarData,...small}=person;avatarRefs.push({name:person.name,key});return small;
     }
     if(!key){key=String(peer.imageSerial=(peer.imageSerial||0)+1);peer.imageIds.set(person.avatarData,key);}
     avatarKeys.push([person.name,key]);return person;
    });
    while(peer.imageIds.size>64)peer.imageIds.delete(peer.imageIds.keys().next().value);
    outgoing={...frame,state:{...frame.state,persons},avatarRefs,avatarKeys};
   }
   let data=JSON.stringify(outgoing);
   if(!wurf&&data.length>2097152&&Array.isArray(frame.state.persons)){
    const persons=frame.state.persons.map(({avatarData,...person})=>person);
    data=JSON.stringify({...frame,state:{...frame.state,persons},useConfirmedAvatars:true});
    outgoing={...frame,state:{...frame.state,persons}};
   }
   if(data.length>2097152){if(secure)drop(peer,'frame-too-large');return;}const n=Math.ceil(data.length/8000),id=source+'_'+(++serial);
   peer.sentVersion=frame.version;
   const refs=new Set((outgoing.avatarRefs||[]).map(ref=>ref.name));
   peer.sentAvatars=new Map((outgoing.state.persons||[]).map(person=>[person.name,refs.has(person.name)?peer.avatars?.get(person.name):person.avatarData]).filter(([,data])=>typeof data==='string'));
   try{for(let i=0;i<n;i++)peer.dc.send(JSON.stringify({kind:'chunk',id,index:i,total:n,data:data.slice(i*8000,(i+1)*8000)}));}catch{peer.pending=frame;}
  }
  function input(raw,peer){
   if(typeof raw!=='string'||raw.length>50000)return;let msg;try{msg=JSON.parse(raw);}catch{return;}
   if(secure&&msg?.kind==='lan-verified'){
    // A masked pair requires independent positive verification on the other end.
    if(msg.connectionId===peer.id&&msg.club===club&&
       msg.role===(role==='viewer'?'publisher':'viewer')){
     if(peer.trace)peer.trace.other=true;
     peer.verifiedAt=Date.now();
     if(!peer.local&&!peer.checking)void verifyRoute(peer);
    }
    return;
   }
   if(peerMessage(msg,peer))return;
   if(secure&&role==='viewer'&&msg.kind==='confirmed'&&peer.lastFrame?.version===msg.previous){
    received({...peer.lastFrame,version:msg.version,confirmed:true,revision:msg.revision,
      operations:msg.operations,clock:msg.clock,baseRevision:msg.revision,content:{}},'peer',peer);
    return;
   }
   if(wurf&&peer.local&&msg.kind==='wurf'&&msg.club===club&&(role==='viewer'||peer.hello)){
    onMessage?.(msg.data,data=>channelSend(peer,{kind:'wurf',club,data}),()=>peer.local&&peer.dc?.readyState==='open');
    return;
   }
   if(!peer.local||role!=='viewer'||msg.kind!=='chunk'||typeof msg.id!=='string'||msg.id.length>160||!Number.isInteger(msg.total)||msg.total<1||msg.total>263||!Number.isInteger(msg.index)||msg.index<0||msg.index>=msg.total||typeof msg.data!=='string'||msg.data.length>8000)return;
   const now=Date.now();for(const [id,row] of assembling)if(now-row.at>10000)assembling.delete(id);if(!assembling.has(msg.id)){if(assembling.size>=3)assembling.delete(assembling.keys().next().value);assembling.set(msg.id,{at:now,total:msg.total,parts:new Map()});}const row=assembling.get(msg.id);if(row.total!==msg.total)return;row.parts.set(msg.index,msg.data);
   if(row.parts.size===row.total){assembling.delete(msg.id);try{received(JSON.parse(Array.from({length:row.total},(_,i)=>row.parts.get(i)).join('')),'peer',peer);}catch{}}
  }
  function hello(peer){channelSend(peer,{kind:'hello',club,connectionId:peer.id,viewerId,...(eager?{avatarCache:!peer.avatarCacheDisabled}:{})});}
  function drop(peer,issue){
   log?.finish(peer.trace,issue);
   const wasLocal=peer.local,wasViewer=peer===viewerPeer;
   if(secure&&wasViewer&&peer.answering&&!peer.local&&['attempt-timeout','ice-failed','channel-closed'].includes(issue)){
    if(viewerStep==='route')issue=peer.pendingRoute==='mdns'?'route-mdns':'route-unconfirmed';
    else if(peer.iceReady)issue='transport-closed';
    else issue=peer.mdns?'ice-mdns':'ice-unreachable';
   }
   if(peer===viewerPeer){
    if(issue)viewerProgress(null,issue);
    viewerPeer=null;lastViaPeer=false;
   }
   if(peers.get(peer.viewerId)===peer)peers.delete(peer.viewerId);
   for(const [id,row] of acks)if(row.peer===peer)acks.delete(id);
   closePeer(peer);report();
   if(eager&&wasViewer&&!closed){if(wasLocal){attempts=0;nextOfferAt=0;}scheduleOffer();}
  }
  function attach(peer,dc){
   peer.dc=dc;dc.bufferedAmountLowThreshold=65536;
   dc.onmessage=e=>input(e.data,peer);
   dc.onopen=()=>{void verifyRoute(peer);};
   dc.onclose=()=>drop(peer,'channel-closed');
   if(secure&&dc.readyState==='open')void verifyRoute(peer);
   dc.onbufferedamountlow=()=>{if(peer.pending){const next=peer.pending;peer.pending=null;send(peer,next);}};
  }
  async function verifyRoute(peer){
   if(peer.checking||!peer.localLan||!peer.remoteLan||peer.dc?.readyState!=='open')return;
   const dc=peer.dc;
   if(peer.trace&&!peer.trace.open)peer.trace.open=Date.now();
   if(peer===viewerPeer&&!peer.local&&viewerStep!=='route')viewerProgress('route');
   peer.checking=true;peer.checkedAt=Date.now();
   try{
    const selected=await route(peer.pc,{allowPeerReflexive:eager,secure,trace:peer.trace});
    if(closed||peer.dc!==dc||dc.readyState!=='open')return;
    if(peer.trace)peer.trace.route=selected;
    // Only the operator can write the answer. A viewer with missing stats may
    // rely on that tablet's fresh result, bound to this very data channel.
    // In the opposite direction require a matching selected mDNS port too.
    const corroborated=secure&&peer.verifiedAt&&Date.now()-peer.verifiedAt<12000&&
     (selected==='mdns'||role==='viewer'&&selected==='unknown');
    if((selected==='unknown'||selected==='mdns')&&!corroborated&&!peer.local){
     if(secure)peer.pendingRoute=selected;
     if(eager){clearTimeout(peer.routeTimer);peer.routeTimer=setTimeout(()=>void verifyRoute(peer),50);}
     return; // Older engines may report the pair after opening the channel.
    }
    if(selected!=='local'&&!corroborated){drop(peer,secure?'route-'+selected:'non-local-route');return;}
    if(secure&&selected==='local')channelSend(peer,{kind:'lan-verified',club,connectionId:peer.id,role});
    if(!peer.local){
     if(peer.trace)peer.trace.local=true;
     peer.local=true;peer.route='local';peer.heard=Date.now();
     if(role==='viewer'){viewerProgress('data');hello(peer);}
     else if(eager)channelSend(peer,{kind:'ready',club,source,connectionId:peer.id});
     report();
    }
   }finally{peer.checking=false;}
  }
  function makePeer(){
   const pc=new PC({iceServers:[]}),peer={pc,dc:null,pending:null,created:Date.now()};
   const check=()=>{
    if(peer.trace&&['new','checking','connected','completed','disconnected','failed','closed'].includes(pc.iceConnectionState))peer.trace.ice=pc.iceConnectionState;
    if(['connected','completed'].includes(pc.iceConnectionState)||pc.connectionState==='connected')peer.iceReady=true;
    const ended=eager?['failed','closed','disconnected']:['failed','closed'];
    if(ended.includes(pc.connectionState)||ended.includes(pc.iceConnectionState))drop(peer,'ice-failed');
    else if(eager)void verifyRoute(peer);
   };
   pc.onconnectionstatechange=check;pc.oniceconnectionstatechange=check;
   return peer;
  }
  function closePeer(peer){
   clearTimeout(peer.routeTimer);
   const dc=peer.dc;peer.dc=null;peer.local=false;
   peer.pc.onconnectionstatechange=null;peer.pc.oniceconnectionstatechange=null;peer.pc.ondatachannel=null;
   if(dc){dc.onopen=null;dc.onclose=null;dc.onmessage=null;dc.onbufferedamountlow=null;try{dc.close();}catch{}}
   try{peer.pc.close();}catch{}
  }
  async function gather(pc){if(pc.iceGatheringState==='complete')return;await new Promise(resolve=>{let timer;const done=()=>{if(pc.iceGatheringState!=='complete')return;clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',done);resolve();};pc.addEventListener('icegatheringstatechange',done);timer=setTimeout(()=>{pc.removeEventListener('icegatheringstatechange',done);resolve();},2500);done();});}
  async function signal(request){
   let timeout;
   try{return await Promise.race([api.sendDashboardSignal(club,request),new Promise(resolve=>{timeout=setTimeout(()=>resolve(false),8000);})]);}
   finally{clearTimeout(timeout);}
  }
  async function answer(row){
   if(closed||secure&&!api.allowed(row.viewerId)||typeof PC!=='function'||!/^[a-zA-Z0-9_-]{1,80}$/.test(row.viewerId||'')||!/^[a-zA-Z0-9_-]{1,80}$/.test(row.connectionId||'')||!Number.isFinite(row.expiresAt)||row.expiresAt<stamp()||row.offer?.type!=='offer'||row.viewerId.startsWith('wurf_')!==wurf||peers.get(row.viewerId)?.id===row.connectionId)return;
   const trace=log?.begin(row.viewerId);
   const remote=lanDescription(row.offer);
   if(!remote){log?.finish(trace,'offer-error');return;}
   const previous=peers.get(row.viewerId);if(previous)drop(previous,'replaced');
   if(peers.size>=(secure?12:4)){log?.finish(trace,'limit');return;}
   let peer;try{peer=makePeer();peer.trace=trace;}catch{log?.finish(trace,'browser-start');return;}
   Object.assign(peer,{id:row.connectionId,viewerId:row.viewerId,remoteLan:true});peers.set(row.viewerId,peer);
   peer.pc.ondatachannel=e=>{if(e.channel.label==='kcis-display'&&!peer.dc)attach(peer,e.channel);else e.channel.close();};
   try{
    await peer.pc.setRemoteDescription(remote);await peer.pc.setLocalDescription(await peer.pc.createAnswer());await gather(peer.pc);
    if(closed||peers.get(row.viewerId)!==peer)return;
    const description=lanDescription(peer.pc.localDescription,secure&&row.connectionId.startsWith('v4_'));if(!description){drop(peer,'no-local-candidates');return;}
    peer.localLan=true;
    if(eager)void verifyRoute(peer);
    const accepted=await signal({action:'answer',viewerId:row.viewerId,connectionId:row.connectionId,source,description});
    if(trace&&accepted)trace.answer=true;
    if(!accepted&&!(secure&&peer.hello&&api.allowed(row.viewerId)))drop(peer,'firebase-write');
    else if(secure&&!peer.local)peer.created=Date.now();
   }catch{drop(peer,'answer-error');}
  }
  async function offer(){
   const now=Date.now();
   if(closed||typeof PC!=='function'||busy||window.navigator?.onLine===false||viewerPeer||now<nextOfferAt)return;
   if(!eager&&!getBase()?.syncProtocol){if(viewerStep!=='club')viewerProgress('club');return;}
   busy=true;nextOfferAt=now+(eager?Math.min(4000,250*2**Math.min(attempts++,4)):Math.min(12000,2000*2**Math.min(attempts++,3)));let peer;const connectionId=(secure&&attempts%2===0?'v4_':'')+uid();
   const trace=log?.begin(viewerId);
   let sending=false;
   viewerProgress('network');
   try{
    peer=viewerPeer=makePeer();peer.trace=trace;peer.id=connectionId;
    attach(peer,peer.pc.createDataChannel('kcis-display',{ordered:true}));
    await peer.pc.setLocalDescription(await peer.pc.createOffer());await gather(peer.pc);
    if(closed||viewerPeer!==peer)return;
    const description=lanDescription(peer.pc.localDescription,connectionId.startsWith('v4_'));
    if(!description){drop(peer,'no-local-candidates');return;}
    peer.localLan=true;
    sending=true;viewerProgress('offer');
    if(!await signal({action:'offer',viewerId,connectionId,description})&&!(secure&&peer.answering))drop(peer,'firebase-write');
    else {if(trace)trace.offer=true;if(viewerPeer===peer&&!peer.answering)viewerProgress('answer');}
   }catch{
    if(peer)drop(peer,sending?'firebase-write':'browser-start');
    else {log?.finish(trace,'browser-start');viewerProgress(null,'browser-start');}
   }finally{busy=false;if(eager&&!viewerPeer)scheduleOffer();}
  }
  try{if(BC){bc=new BC('kcis_dashboard_'+club);bc.onmessage=e=>{const msg=e.data;if(msg?.club!==club)return;if(role==='publisher'&&msg.kind==='hello'&&latest)post({kind:'frame',club,frame:latest});else if(role==='viewer'&&msg.kind==='frame'&&!viewerPeer?.local)received(msg.frame,'local');else peerMessage(msg,undefined);};}}catch{}
  if(PC&&api?.sendDashboardSignal){try{
   if(role==='publisher')unsub=api.subscribeDashboardOffers(club,rows=>{for(const row of rows)void answer(row);},()=>{log?.fail();if(secure)for(const peer of [...peers.values()])drop(peer,'firebase-read');});
   else viewerUnsub=api.subscribeDashboardAnswer(club,viewerId,async row=>{
    const peer=viewerPeer;
    if(closed||!peer||row?.connectionId!==peer.id||!row.answer||peer.answering||peer.pc.remoteDescription)return;
    if(peer.trace)peer.trace.offer=peer.trace.answer=true;
    const description=lanDescription(row.answer);
    if(!description||typeof row.source!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(row.source)){
     if(peer.trace)peer.trace.note='unusable-answer';
     viewerProgress('answer','unusable-answer');return;
    }
    peer.source=row.source;peer.answering=true;peer.remoteLan=true;
    peer.mdns=/^a=candidate:.*\.local\s/im.test(description.sdp+'\n'+peer.pc.localDescription?.sdp);
    if(secure)peer.created=Date.now(); // Give ICE its own deadline after signalling.
    viewerProgress('channel');
    try{await peer.pc.setRemoteDescription(description);}catch{drop(peer,'answer-rejected');}
   },()=>{log?.fail();viewerProgress(null,'firebase-read');});
  }catch{log?.fail();viewerProgress(null,'firebase-read');}}
  if(diagnosticAvailable)try{
   if(role==='publisher')diagnosticOff.push(api.subscribeDashboardDiagnostic(club,'presence',row=>{presence=row;report();}));
   diagnosticOff.push(api.subscribeDashboardDiagnostic(club,'probe',row=>{
    if(closed||!row||!(row.expiresAt>stamp()))return;
    if(role==='publisher'&&row.kind==='pong'&&probe?.via==='firebase'){
     presence=row;report();settleProbe(row.id,{via:'firebase',route:null});
    }else if(role==='viewer'&&row.kind==='ping'&&row.id!==lastProbe){
     lastProbe=row.id;
     void Promise.resolve().then(()=>api.sendDashboardDiagnostic(club,{kind:'pong',id:row.id,webrtc:typeof PC==='function'})).catch(()=>{});
    }
   }));
  }catch{}
  if(role==='viewer')post({kind:'hello',club,viewerId});
  function refresh(){if(role==='viewer'&&api?.sendDashboardSignal)void offer();}
  function scheduleOffer(){
   clearTimeout(retryTimer);retryTimer=null;
   if(closed||role!=='viewer'||viewerPeer||window.navigator?.onLine===false)return;
   retryTimer=setTimeout(()=>{retryTimer=null;refresh();},Math.max(0,nextOfferAt-Date.now()));
  }
  async function checkDirect(onProgress){
   if(closed||role!=='viewer')return 'unavailable';
   if(viewerDirect())return 'direct';
   if(typeof PC!=='function'||typeof PC.prototype?.createDataChannel!=='function'||typeof PC.prototype?.getStats!=='function')return 'unsupported';
   if(window.navigator?.onLine===false)return 'offline';
   if(!api?.sendDashboardSignal||!api?.subscribeDashboardAnswer)return 'unavailable';
   if(directCheck){
    if(typeof onProgress==='function'){directCheck.listeners.add(onProgress);notifyViewer(onProgress);}
    return directCheck.result;
   }

   let resolve;
   const result=new Promise(done=>{resolve=done;});
   const timer=setTimeout(()=>{
    settleDirectCheck(window.navigator?.onLine===false?'offline':eager||getBase()?.syncProtocol?'timeout':'unavailable');
   },16000);
   if(viewerIssue?.code!=='firebase-read')viewerIssue=null;
   directCheck={result,resolve,timer,listeners:new Set(typeof onProgress==='function'?[onProgress]:[])};
   notifyViewer(onProgress);
   nextOfferAt=0;
   refresh();
   return result;
  }
  function resume(){
   if(eager&&viewerPeer&&Date.now()-(viewerPeer.heard||viewerPeer.created)>10000)drop(viewerPeer,'attempt-timeout');
   if(!viewerPeer){nextOfferAt=0;refresh();}
  }
  function visible(){if(window.document?.visibilityState==='visible')resume();}
  function networkChanged(){
   // Bandwidth changes alone need not interrupt a healthy local path.
   if(secure){
    for(const peer of [...peers.values(),...(viewerPeer?[viewerPeer]:[])]){
     if(Date.now()-(peer.heard||peer.created)>(peer.local?6500:12000))drop(peer,'network-change');
     else void verifyRoute(peer);
    }
   }
   if(!viewerPeer)resume();
  }
  const network=window.navigator?.connection;
  window.addEventListener?.('online',resume);network?.addEventListener?.('change',networkChanged);
  if(eager)window.document?.addEventListener?.('visibilitychange',visible);
  const interval=setInterval(()=>{
   if(closed)return;
   const now=Date.now();
   for(const peer of [...peers.values(),...(viewerPeer?[viewerPeer]:[])]){
    if(now-(peer.heard||peer.created)>(secure&&peer.local?6500:12000)){drop(peer,'attempt-timeout');continue;}
    if(peer.dc?.readyState==='open'&&now-(peer.checkedAt||0)>(peer.local?(secure?3500:10000):1000))void verifyRoute(peer);
    if(!peer.local)continue;
    if(role==='viewer'&&peer.sequence===undefined)hello(peer);
    if(role==='publisher'&&peer.hello&&latest){
     if(peer.version!==latest.version)send(peer,latest);
     else channelSend(peer,{kind:'ping',club,id:'heartbeat'});
    }
   }
   report();
   if(role==='viewer'){post({kind:'hello',club,viewerId});refresh();sendPresence();}
  },2000);
  refresh();
  return {
   test,refresh,checkDirect,
   diagnostics(id=viewerId){return log?.report(id);},
   showDiagnostics(id=viewerId){log?.show(id);},
   revoke(id){const peer=peers.get(id);if(peer)drop(peer,'revoked');if(secure&&!api.allowed(id))log.forget(id);},
   async testPeer(id){const peer=peers.get(id);if(probe||!peer?.local||peer.dc?.readyState!=='open')return null;return measure('direct',peer,()=>{});},
   sendMessage(data){
    if(!wurf||role!=='viewer'||!viewerDirect())return false;
    try{viewerPeer.dc.send(JSON.stringify({kind:'wurf',club,data}));return true;}catch{return false;}
   },
   publish(state,sequence,baseEvening='',content={},basis={}){
    if(closed||role!=='publisher'||!Number.isSafeInteger(sequence)||sequence<0)return;
    const previous=latest;
    latest={v:1,club,source,version:++version,sequence,baseEvening:String(baseEvening||''),...basis,
      clock:window.KCSharedClock?.captureTablet?.()||{time:stamp()},state:projectState(state),content:lean(content)};
    post({kind:'frame',club,frame:latest});
    const receipt=secure&&latest.confirmed&&previous?.sequence===sequence&&!previous.conflict&&
      !Object.keys(previous.content).length&&!Object.keys(latest.content).length&&JSON.stringify(previous.state)===JSON.stringify(latest.state);
    for(const peer of peers.values()){
     if(receipt&&api.allowed(peer.viewerId)&&peer.local&&peer.version===previous.version&&!peer.pending){
      channelSend(peer,{kind:'confirmed',previous:previous.version,version,revision:latest.revision,operations:latest.operations,clock:latest.clock});
     }else send(peer,latest);
    }
   },
   close(){if(closed)return;closed=true;log?.close();settleDirectCheck('unavailable');clearTimeout(retryTimer);clearInterval(interval);window.removeEventListener?.('online',resume);network?.removeEventListener?.('change',networkChanged);window.document?.removeEventListener?.('visibilitychange',visible);if(probe)settleProbe(probe.id,null);try{bc?.close();unsub?.();viewerUnsub?.();for(const off of diagnosticOff)off?.();}catch{}for(const peer of peers.values())closePeer(peer);if(viewerPeer)closePeer(viewerPeer);peers.clear();assembling.clear();acks.clear();}
  };
 }
 window.KCDashboardLink=Object.freeze({create,project,reconcile,valid,lanDescription});
})();

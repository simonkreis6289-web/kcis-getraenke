/* One independent local station per club. Only signalling goes through Firebase.
   The short-lived QR link never receives game data. Its first claimant supplies
   a fresh device key via the authenticated data channel for subsequent links. */
(()=>{
 const field=id=>document.getElementById('panel-'+id);
 const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
 const secret=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
 const valid=value=>value&&/^[a-zA-Z0-9_-]{1,120}$/.test(value.club||'')&&
   /^wurf_panel_[a-f0-9]{32}$/.test(value.id||'')&&secret(value.generation);
 const read=key=>{
  try{const item=JSON.parse(localStorage.getItem(key));return valid(item)?item:null;}catch{return null;}
 };
 const deviceKey='kc-panel-device-v1';
 const adminKey=club=>'kc-panel-approved-'+club;
 function channel(pair,role,api,handlers){
  // Subscribe only to this station's signalling document, even on a busy club.
  const signals={
   sendDashboardSignal:(club,row)=>api.sendDashboardSignal(club,row),
   subscribeDashboardAnswer:(...args)=>api.subscribeDashboardAnswer(...args),
   subscribeDashboardOffers:(club,next)=>api.subscribeDashboardAnswer(club,pair.id,row=>{
    if(row?.viewerId===pair.id&&row.offer&&!row.answer)next([row]);
   })
  };
  return window.KCWurfLink.create({role,club:pair.club,control:pair,api:signals,panelId:pair.id,...handlers});
 }
 // Scope every correction to the device, evening and last committed action.
 function controls(root,panelId){
  const evening=root.currentEveningStartedAt||'';
  const game=root.dashboardGameOverview?.selectedGame||root.dashboardActiveGame||'';
  const turn=root.wurfTurns?.[game]||'';
  const max=Math.max(0,parseInt(root.wurfSettings?.maxBuys||3,10)||3);
  const players=evening?(root.persons||[]).filter(p=>p.present&&!p.left&&!p.inactive&&!p.isDrinksOnly)
   .map(p=>({name:p.name,used:Math.max(0,parseInt(p.boughtThrows,10)||0)}))
   .sort((a,b)=>a.name.localeCompare(b.name,'de')):[];
  const last=root.wurfLocalReceipts?.at(-1);
  const scope={game,turn,focus:root.wurfFocus||'',last:last?.id||''};
  let undo=null;
  if(evening&&panelId&&last?.panelId===panelId&&last.evening===evening&&last.payload?.game===game){
   const p=last.payload;
   if(p.panelAction==='buy'){
    const member=players.find(x=>x.name===p.buyer);
    if(member&&member.used===p.used+1&&p.turn===turn&&p.focus===scope.focus)
     undo={id:last.id,buyer:p.buyer,label:'Wurfkauf · '+p.buyer};
   }else if(!p.panelAction&&!p.action&&turn==='sync_'+last.id&&
     typeof canUndoGameAction==='function'&&canUndoGameAction(game,root[game+'State'])){
    const pins=Array.isArray(p.pins)?p.pins.length:p.pins;
    const label=({kranz:'Kranz',gosse:'Gosse',miss:'Durchgeworfen',vorbei:'Vorbei','9er':'Alle Neune'})[p.kind]||pins+' Holz';
    undo={id:last.id,label:[p.thrower||p.player,label].filter(Boolean).join(' · ')};
   }
  }
  return {evening,scope,players,max,undo};
 }
 function view(root,panelId,theme='dark'){
  const data=KCWurf.stationView(root),t=data.turn;
  data.controls=controls(root,panelId);
  data.theme=theme;
  if(!t){data.persons=[];return data;}
  const s=root[t.key+'State'];
  if(t.key==='haushoch'||t.key==='haustief'){
   t.digits=(s.rows?.[t.name]||[]).map(x=>hausThrowValue(t.key==='haushoch'?'hoch':'tief',x));
  }
  if(t.key==='lattenzaun'&&s.previous)t.info=s.previous.name+' · '+s.previous.pins+' Holz vorgelegt';
  if(t.key==='tor')t.info='Spielstand '+s.scores.T1+' : '+s.scores.T2;
  if(t.key==='swingerclub'&&s.phase!=='pairs'){
   const team=s.pairs?.[s.index];
   if(team)t.info='Runde '+s.round+' · '+team.names.join(' & ')+' · '+team.points+' Holz';
  }
  if(t.key==='sechstage'&&Number.isInteger(t.maxPins))t.info=t.maxPins+' Kegel stehen';
  data.persons=data.persons.filter(p=>p.name===t.name||t.names.includes(p.name));
  return data;
 }
 function admin({selectedClub,allowed}){
  let club='',saved=null,invite=null,live=null,setup=null,direct=false,last='',error='',expiry;
  const themeKey=()=> 'kc-panel-theme-'+club;
  const theme=field('theme');
  const frame=root=>view(root,saved?.id,theme.value);
  theme.onchange=()=>{
   if(!allowed()||!club||club!==selectedClub())return;
   try{localStorage.setItem(themeKey(),theme.value);error='';}
   catch{error='Design konnte nicht dauerhaft gespeichert werden.';}
   if(live)publish(club,KCTabletSync.server,false);
   paint();
  };
  const ready=()=>allowed()&&club&&club===selectedClub()&&window.KCTabletSync?.ready&&
   !window.KCTabletSync.localConflict;
  // Before publishing the initial frame, also check the loaded club during a switch.
  const loaded=()=>!KCTabletSync.clubContentView||KCTabletSync.clubContentView(club)!==undefined;
  const supported=()=>!!(window.RTCPeerConnection&&window.crypto?.subtle&&window.crypto.randomUUID);
  function paint(){
   const status=error||(!allowed()?'Als Spielleitung anmelden.':!club?'Club öffnen.':
    !supported()?'Dieser Browser unterstützt keine sichere Direktverbindung.':
    !ready()?'Warte auf die Spielleitung …':invite?'QR-Code nur mit dem vorgesehenen Tablet scannen.':
    direct?'Station im WLAN verbunden':saved?'Gekoppelt · warte auf Station':'Noch kein Tablet gekoppelt');
   if(field('status').textContent!==status)field('status').textContent=status;
   field('status').dataset.live=String(direct);
   theme.disabled=!club||!allowed();
   field('pair').hidden=!!saved||!!invite;
   field('pair').disabled=!ready()||!supported()||!navigator.onLine;
   field('revoke').hidden=!saved;
   field('challenge').hidden=!invite;
  }
  function cancel(){
   clearTimeout(expiry);invite=null;setup?.close();setup=null;
   field('qr').width=0;
  }
  function stop(){
   direct=false;last='';live?.close();live=null;
  }
  function publish(target,root,conflict){
   if(target!==club)return;
   if(conflict||!ready()){stop();cancel();paint();return;}
   if(!live||!root)return;
   const data=frame(root);
   const stamp=JSON.stringify({...data,sequence:0});
   if(stamp!==last){live.publish(data,data.sequence);last=stamp;}
  }
  function start(){
   const active=saved;
   const current=()=>ready()&&saved===active&&!!live&&live===connection;
   const connection=channel(active,'publisher',KCTabletSync.originalApi,{
    onStatus(status){if(current()&&direct!==status.direct){direct=status.direct;paint();}},
    async onMessage(request,reply,isOpen){
     if(request?.type!=='throw')return;
     const authorized=()=>current()&&isOpen()&&!window.kcEveningResetBusy;
     if(!authorized())return;
     const receipt={type:'receipt',id:request.id,status:'applied'};
     try{await KCWurfApp.processLocal(active.club,request,authorized,active.id);}
     catch(err){receipt.status='rejected';receipt.description=err.message||'Wurf abgelehnt';}
     if(authorized())reply({...receipt,view:frame(KCTabletSync.server)});
    }
   });
   live=connection;
   publish(club,KCTabletSync.server,false);
  }
  function refresh(){
   const next=allowed()?selectedClub():'';
   if(club!==next){
    cancel();stop();club=next;error='';
    const value=club&&localStorage.getItem(themeKey())==='light'?'light':'dark';
    for(const option of theme.options)option.selected=option.value===value;
    saved=club?read(adminKey(club)):null;
    if(saved?.club!==club)saved=null;
   }
   if(!ready()){if(invite)cancel();if(live)stop();}
   else if(saved&&!live&&supported()&&loaded())start();
   paint();
  }
  function pair(){
   refresh();
   if(!ready()||saved||invite||!navigator.onLine||!loaded())return;
   error='';
   const token={club,id:'wurf_panel_'+random().slice(0,32),generation:random(),until:Date.now()+120000};
   invite=token;
   try{
    const url=new URL('wurf-tablet.html',location.href);
    url.hash=new URLSearchParams(token).toString();
    const qr=window.qrcode(0,'M');
    qr.addData(url.href);qr.make();
    const canvas=field('qr'),size=qr.getModuleCount(),scale=6;
    canvas.width=canvas.height=(size+8)*scale;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#102239';
    for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(qr.isDark(y,x))ctx.fillRect((x+4)*scale,(y+4)*scale,scale,scale);
    field('expiry').textContent='Gültig bis '+new Date(token.until).toLocaleTimeString('de-DE')+' Uhr';
    expiry=setTimeout(()=>{if(invite===token){cancel();error='QR-Code abgelaufen. Bitte neu erstellen.';paint();}},120000);
    setup=channel(token,'publisher',KCTabletSync.originalApi,{
     onMessage(message,reply,isOpen){
      if(invite!==token||Date.now()>=token.until||!ready()||!isOpen()||message?.type!=='register'||
         !secret(message.generation)||message.generation===token.generation)return;
      const next={club,id:token.id,generation:message.generation};
      try{localStorage.setItem(adminKey(club),JSON.stringify(next));}
      catch{error='Kopplung konnte nicht gespeichert werden.';cancel();paint();return;}
      saved=next;reply({type:'registered'});cancel();refresh();
     }
    });
    setup.publish({register:true},0);
   }catch{cancel();error='QR-Code konnte nicht erstellt werden. Bitte neu laden.';}
   paint();
  }
  field('pair').onclick=pair;
  field('cancel').onclick=()=>{cancel();paint();};
  field('revoke').onclick=()=>{
   if(!saved||!confirm('Nur die stationäre Wurfstation trennen?'))return;
   localStorage.removeItem(adminKey(club));stop();saved=null;error='';paint();
  };
  addEventListener('storage',e=>{if(e.key===adminKey(club)||e.key===null){stop();club='';refresh();}});
  refresh();
  return {refresh,publish,get coupled(){return !!(direct&&ready());}};
 }
 window.KCWurfPanel={admin,view,controls,channel,random,read,valid,deviceKey};
})();

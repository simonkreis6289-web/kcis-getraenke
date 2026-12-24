/* V413. Separate Firebase app names keep screen, guest and operator identities apart. */
(()=>{
 const now=()=>Math.floor(window.KCSharedClock?.now()??Date.now());
 const random=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('');
 const lifetime=12*3600000;
 const validClub=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,120}$/.test(id);
 const pick=(obj,keys)=>Object.fromEntries(keys.filter(k=>obj?.[k]!==undefined).map(k=>[k,obj[k]]));
 function closure(before,state,changes){
  const evening=state.currentEveningStartedAt;
  if(!evening)return state;
  const flags=before.dashboardClosures?.evening===evening?{...before.dashboardClosures}:{evening};
  for(const row of changes){
   if(row.deleted||!row.path.includes('/archive/')||row.value?.status!=='closed')continue;
   if(row.value.eveningStartedAt!==evening)continue;
   if(['getraenke','strafen'].includes(row.value.category))flags[row.value.category]=true;
  }
  if(flags.getraenke||flags.strafen)state.dashboardClosures=flags;
  if(flags.getraenke&&flags.strafen)state.dashboardClosed=evening;
  return state;
 }
 // Only the active board and participants. No profile, cash book, member list, documents or booking journal.
 // Only the presentation model crosses the spectator boundary. Never send the club root.
 const rows=v=>Array.isArray(v)?v:[];
 const recent=e=>{const t=Date.parse(e?.createdAt||e?.at||e?.date);return Number.isFinite(t)&&Math.abs(now()-t)<60000;};
 const counts=(values,catalog)=>Object.fromEntries(catalog.filter(x=>Number.isFinite(Number(values?.[x.key]))).map(x=>[x.key,Number(values[x.key])]));
 function presentation(root,result){
  const settings=window.KCDashboardLayout?.normalize?.(root.dashboardSettings)||root.dashboardSettings||{};
  result.dashboardSettings=pick(settings,['panels','tableWidth','tableHeight','transitionSeconds','carouselSeconds','playerRows','playerRowTint','abschreibungPause','lottoAnimations','menschPopup','tickerMessages','tickerEnabled','tickerColors','tickerFontSize','tickerStreams','football','popupSeconds','eventToasts','penaltyBookings','seasonal']);
  result.dashboardSettings.tickerMessages=rows(settings.tickerMessages).filter(x=>x.enabled!==false).map(x=>pick(x,['id','text','enabled','color']));
  const upcoming=window.KCDashboardLayout?.upcoming?.(root);
  if(upcoming&&settings.tickerEnabled!==false&&settings.tickerStreams?.club?.enabled!==false){
   const event=e=>e?pick(e,['type','date','endDate','time','note']):null;
   result.displayTicker={kegeln:event(upcoming.kegeln),tour:event(upcoming.tour),birthdays:rows(upcoming.birthdays).map(e=>pick(e,['date','note','personName']))};
  }
  result.clubTermine=rows(root.clubCalendarData?.clubTermine||root.clubTermine).filter(e=>e.type==='kegeln').map(e=>pick(e,['type','date','time']));
  for(const field of ['DRINKS','STRAFEN'])result[field]=rows(root[field]).map(x=>pick(x,['key','label','icon','emoji']));
  result.prices=counts(root.prices,result.DRINKS);
  result.strafPrices=counts(root.strafPrices,result.STRAFEN);
  result.persons=rows(root.persons).filter(p=>(p.present||p.left)&&!p.inactive).map(p=>{
   const person=pick(p,['name','gameAlias','playerColor','present','left','isGuest','isDrinksOnly','tisch','team','boughtThrows','roundExtra','teamExtra','strafTotal']);
   if(Number.isFinite(p.paid))person.paid=p.paid;
   if(typeof p.avatarData==='string'&&/^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(p.avatarData))person.avatarData=p.avatarData;
   person.drinks=counts(p.drinks,result.DRINKS);person.strafen=counts(p.strafen,result.STRAFEN);
   if(Array.isArray(p.rounds))person.rounds=p.rounds.map(r=>pick(r,['id','createdAt','reason','total']));
   return person;
  });
  Object.assign(result,pick(root,['seatingOrder','groupSettings','eveningCounters','dashboardRules','dashboardDraw','dashboardRandomDraw','bahnPreisProStunde','TANNENBAUM_BASE','STRAFEN_LIMIT','hausnummerSettings','gameOptions','extraGameSettings']));
  const stats=root.personalThrows;
  if(stats){
   const metrics=['name','throws','pins','nines','wreaths','gutters','throughs'];
   result.personalThrows={...pick(stats,['schema','partial']),rows:rows(stats.rows).map(row=>pick(row,metrics)),unassigned:stats.unassigned?.length?[true]:[]};
   if(stats.throughs)result.personalThrows.throughs=pick(stats.throughs,['schema','counts','total']);
  }
  for(const name of ['dashboardRules','dashboardDraw','dashboardRandomDraw','groupSettings','gameOptions','extraGameSettings']){
   if(result[name])result[name]=JSON.parse(JSON.stringify(result[name],(k,v)=>['commands','receipts','undoStack','privateNotes','email','phone','iban','bankAccount','birthDate','birthday'].includes(k)?undefined:v));
  }
  result.wurfSettings=pick(root.wurfSettings,['maxBuys']);
  result.dashboardAnnouncement=pick(root.dashboardAnnouncement,['id','at','text']);
  result.penaltyStatsLog=rows(root.penaltyStatsLog).filter(recent).map(e=>pick(e,['id','createdAt','eveningStartedAt','type','thrower','name','personName']));
  result.eveningMilestones={events:rows(root.eveningMilestones?.events).filter(e=>Math.abs(now()-e.at)<60000).map(e=>pick(e,['id','at','value','pins','category','detail','name','text','color','gradient','seconds']))};
  result.stationEvents=rows(root.stationEvents).filter(e=>e.evening===root.currentEveningStartedAt&&recent(e)).map(e=>({
   ...pick(e,['id','evening','at','kind','detail','description']),items:rows(e.items).map(i=>pick(i,['name','quantity','drink','cents']))
  }));
  result.strafenHistory=rows(root.strafenHistory).filter(recent).map(e=>({
   ...pick(e,['id','date','createdAt','type','teamName','loser','spieltyp','members']),assigned:rows(e.assigned).map(i=>pick(i,['name','rank']))
  }));
 }
 function publicView(root){
  const result=pick(root,['syncProtocol','syncRevision','tabletSequence','tabletClock','currentEveningStartedAt',
   'dashboardActiveGame','dashboardGameOverview','teamStopwatchActive','teamStopwatchRunning','teamStopwatchStart',
   'teamCountdownDuration','teamCountdownRemainingBefore','bahnTimerStart','bahnTimerRunning','bahnElapsedSeconds']);
  if(root.dashboardGameOverview)result.dashboardGameOverview=pick(root.dashboardGameOverview,['revision','open','selectedGame','selectedAt']);
  if(root.tabletClock)result.tabletClock=pick(root.tabletClock,['time','sequence','serverAt','serverTime']);
  presentation(root,result);
  const keys=(window.KCGameOverview?.catalog||[]).map(g=>g.key);
  const current=s=>s&&(!s.eveningStartedAt||s.eveningStartedAt===root.currentEveningStartedAt);
  const activity=k=>{
   const s=root[k+'State'],last=s?.history?.at(-1);
   return Date.parse(s?.lastActionAt||last?.at||last?.createdAt||'')||0;
  };
  const running=keys.filter(k=>{
   const s=root[k+'State'];
   return current(s)&&!s.finished&&(s.active||k==='tannenbaum'&&s.history?.length);
  }).sort((a,b)=>activity(b)-activity(a)||(Date.parse(root[b+'State'].startedAt)||0)-(Date.parse(root[a+'State'].startedAt)||0));
  let key=root.dashboardActiveGame;
  if((keys.length&&!keys.includes(key))||!current(root[key+'State']))key=running[0];
  if(running.length&&root.dashboardGameOverview?.selectedGame!==key&&activity(key)&&activity(running[0])>activity(key))key=running[0];
  result.dashboardActiveGame=key||null;
  const game=root[key+'State'];
  if(typeof key==='string'&&/^[a-z]+$/.test(key)&&game&&!root.dashboardGameOverview?.open){
   // Exclude undo snapshots, private draws, future combinations and financial records recursively.
   result[key+'State']=JSON.parse(JSON.stringify(game,function(field,value){
    if(['undoStack','undo','commands','receipts','snapshot','before','after','previous','backup','ledger','charges','penalties','fines','fine','gameFine','fineSettings','finishPenalties','finishFees','bookingId','penaltyStatsLog','personalThrows','memberSince','memberRole','stationEvents','individualGameLedger','cashStandingOrders','avatarData','birthday','birthDate','paid','drinks','strafen','bankAccount','iban','privateNotes','email','phone','address','notes','payments','deck','secret','solution','targetCode'].includes(field))return undefined;
    if(key==='tresor'&&['target','startCodes','codes'].includes(field))return undefined;
    if(key==='tresor'&&field==='id'&&value===game.id)return 'tresor-'+root.currentEveningStartedAt+'-'+(game.startedAt||'');
    if(field==='code'&&key==='tresor'&&Array.isArray(value)){
     const slots=game.config?.unknownDigits;
     return value.map((digit,i)=>i<Number(this.progress||0)||Array.isArray(slots)&&!slots.some(slot=>slot.position===i+1)?digit:null);
    }
    return value;
   }));
  }
  return result;
 }
 function create({auth,db,doc,collection,onSnapshot,runTransaction,setDoc,getDocFromServer,serverTimestamp,signInAnonymously}){
  const ref=(club,...path)=>doc(db,'clubs',club,...path);
  const read=s=>s.exists()?s.data():null;
  const get=async r=>read(await getDocFromServer(r));
  const watch=(r,next,error)=>onSnapshot(r,{includeMetadataChanges:true},s=>{
   if(!s.metadata.fromCache&&!s.metadata.hasPendingWrites)next(s.docs?s.docs.map(d=>({...d.data(),uid:d.id})):read(s));
  },error);
  const root=c=>ref(c,'state','current'),screen=(c,u)=>ref(c,'screens',u),codeRef=k=>doc(db,'screenCodes',k);
  const gate=c=>ref(c,'audience','current'),invite=(c,k)=>ref(c,'invites',k);
  const request=(c,k,u)=>ref(c,'invites',k,'requests',u),feed=(c,k)=>ref(c,'invites',k,'display','current');
  const signal=(c,u)=>ref(c,'screenSignals',u),presence=(c,u)=>ref(c,'screenStatus',u);
  const transaction=fn=>runTransaction(db,fn);
  const list=(c,...parts)=>collection(db,'clubs',c,...parts);
  async function identity(){
   await auth.authStateReady();
   if(!auth.currentUser)await signInAnonymously(auth);
   if(!auth.currentUser?.isAnonymous)throw Error('Keine technische Geräteidentität.');
   return auth.currentUser.uid;
  }
  async function scopes(){
   await auth.authStateReady();
   const user=auth.currentUser;
   if(!user||!(await user.getIdTokenResult()).claims.kcOperator)return [];
   return (await get(doc(db,'screenOperators',user.uid)))?.clubs||[];
  }
  function audit(tx,c,evening,text,id=random(16),at=now()){
   if(!evening)evening='Geräte vor dem ersten Abend';
   const safe=text.replace(/https?:\/\/\S+|[a-f0-9]{4}[ -]?[a-f0-9]{4}[ -]?[a-f0-9]{4,}/gi,'…');
   const entry={id:'screen_'+id,schema:1,occurredAt:new Date(at).toISOString(),source:'Dashboard',eveningStartedAt:evening,
    operation:'dashboard',sequence:0,lines:[{kind:'dashboard',text:safe.slice(0,200)}]};
   tx.set(ref(c,'documents','screenlog_'+id),{kind:'evening-log-page',schema:1,logbookEvening:evening,entries:[entry]});
  }
  async function pair(c,clubName,evening,code,name,replace){
   code=code.replace(/[ -]/g,'').toUpperCase();
   if(!/^[A-F0-9]{12}$/.test(code)||!name.trim()||name.length>60)throw Error('Code und Gerätenamen prüfen.');
   return transaction(async tx=>{
    const row=read(await tx.get(codeRef(code)));
    if(!row||row.club||row.issued.toMillis()+300000<=now())throw Error('Code ungültig oder abgelaufen.');
    const previous=read(await tx.get(screen(c,row.uid)));
    if(previous?.active||row.uid===replace)throw Error('Gerät ist bereits gekoppelt.');
    const old=replace?read(await tx.get(screen(c,replace))):null;
    if(replace&&!old?.active)throw Error('Das bisherige Gerät wurde bereits entfernt.');
    tx.update(codeRef(code),{club:c});
    tx.set(screen(c,row.uid),{active:true,name:name.trim(),type:row.type,clubName,paired:serverTimestamp(),probe:''});
    tx.delete(signal(c,row.uid));
    if(old){tx.update(screen(c,replace),{active:false});tx.delete(signal(c,replace));}
    audit(tx,c,evening,old?'Vereinsdashboard ausgetauscht · '+old.name+' → '+name:'Vereinsdashboard gekoppelt · '+name);
   });
  }
  function change(c,e,u,action,name){
   return transaction(async tx=>{
    const previous=read(await tx.get(screen(c,u)));
    if(!previous?.active)throw Error('Freigabe nicht mehr gültig.');
    if(action==='probe'){tx.update(screen(c,u),{probe:name});return;}
    if(action==='rename'&&name.trim()&&name.length<=60){
     tx.update(screen(c,u),{name:name.trim()});audit(tx,c,e,'Vereinsdashboard umbenannt · '+previous.name+' → '+name);
    }else if(action==='revoke'){
     tx.update(screen(c,u),{active:false});tx.delete(signal(c,u));audit(tx,c,e,'Gerätefreigabe entzogen · '+previous.name);
    }else throw Error('Gerätename fehlt.');
   });
  }
  function control(c,clubName,evening,action='sync',expected){
   return transaction(async tx=>{
    const old=read(await tx.get(gate(c))),state=read(await tx.get(root(c)));
    if(!evening||state?.currentEveningStartedAt!==evening||!Number.isFinite(Date.parse(evening)))throw Error('Abend noch nicht bestätigt.');
    if(expected&&expected!==old?.key)throw Error('Der Link wurde inzwischen geändert.');
    const fresh=old?.evening!==evening;
    const endsAt=fresh?Date.parse(evening)+lifetime:old.endsAt;
    const closed=state.dashboardClosed===evening||now()>=endsAt||(!fresh&&old.closed);
    if(!fresh&&action==='sync'&&old.closed===closed)return old;
    if(closed&&action!=='sync')throw Error('Der Kegelabend ist beendet.');
    const enabled=!closed&&(action==='enable'||(action!=='disable'&&!!old?.enabled));
    const key=fresh||closed||['rotate','clear','disable'].includes(action)?random(32):old.key;
    if(old&&old.key!==key){
     tx.set(invite(c,old.key),{status:closed||fresh?'ended':'revoked'});
     if(fresh&&!old.closed)audit(tx,c,old.evening,'Externe Zugänge automatisch beendet');
    }
    const value={key,endsAt,evening,enabled,closed};
    tx.set(gate(c),value);
    tx.set(invite(c,key),{clubName,endsAt,status:closed?'ended':enabled?'active':'disabled'});
    audit(tx,c,evening,closed?'Externe Zugänge automatisch beendet':fresh?'Zuschauerlink erzeugt':
      ({enable:'Externer Zugriff aktiviert',clear:'Alle Zuschauer entfernt',rotate:'Zuschauerlink erneuert',disable:'Externer Zugriff deaktiviert'})[action]);
    return value;
   });
  }
  function decide(c,g,u,status){
   return transaction(async tx=>{
    const row=read(await tx.get(request(c,g.key,u)));
    if(!row||row.status!==(status==='removed'?'approved':'waiting'))throw Error('Anfrage bereits bearbeitet.');
    tx.update(request(c,g.key,u),{status,decided:serverTimestamp()});
    audit(tx,c,g.evening,'Zuschauer '+({approved:'zugelassen',denied:'abgelehnt',removed:'entfernt'})[status]+' · '+row.name);
   });
  }
  function logRequest(c,g,row){
   const id=row.asked.toMillis()+'_'+row.uid;
   return transaction(async tx=>{
    const r=ref(c,'documents','screenlog_'+id);
    if(!(await tx.get(r)).exists())audit(tx,c,g.evening,'Zuschaueranfrage · '+row.name,id,row.asked.toMillis());
   });
  }
  function signalling(uid,allowed=()=>true){
   return {
    secure:true,viewerId:uid,allowed,
    async sendDashboardSignal(c,msg){
     const u=msg.viewerId;
     if(!allowed(u)||uid&&uid!==u)return false;
     const target=signal(c,u);
     if(msg.action==='offer'){
      await setDoc(target,{kind:'dashboardLink',viewerId:u,connectionId:msg.connectionId,
        offer:msg.description,answer:null,expiresAt:now()+120000});return true;
     }
     return transaction(async tx=>{
      const row=read(await tx.get(target));
      if(!allowed(u)||!row||row.answer||row.expiresAt<=now()||row.connectionId!==msg.connectionId)return false;
      tx.update(target,{answer:msg.description,source:msg.source});return true;
     });
    },
    subscribeDashboardOffers:(c,next,error)=>watch(list(c,'screenSignals'),rows=>next(rows.filter(row=>row.uid===row.viewerId&&!row.answer&&row.expiresAt>now())),error),
    subscribeDashboardAnswer:(c,u,next,error)=>watch(signal(c,u),next,error)
   };
  }
  return {identity,scopes,pair,change,control,decide,logRequest,signalling,
   token:()=>auth.currentUser?.getIdToken(),
   async clubs(){const ids=await scopes();return (await Promise.all(ids.map(async id=>{const data=await get(ref(id));return data?{...data,id}:null;}))).filter(Boolean);},
   async code(uid,type){
    const code=random(6).toUpperCase();await setDoc(codeRef(code),{uid,type,issued:serverTimestamp()});return code;
   },
   watchCode:(code,...args)=>watch(codeRef(code),...args),
   watchScreen:(c,u,...args)=>watch(screen(c,u),...args),
   watchScreens:(c,...args)=>watch(list(c,'screens'),...args),
   watchStatus:(c,...args)=>watch(list(c,'screenStatus'),...args),
   heartbeat:(c,u,mode,since,probe)=>setDoc(presence(c,u),{at:serverTimestamp(),since:since||serverTimestamp(),mode,probe:probe||'',webrtc:!!window.RTCPeerConnection}),
   watchGate:(c,...args)=>watch(gate(c),...args),
   watchInvite:(c,k,...args)=>watch(invite(c,k),...args),
   watchRequests:(c,k,...args)=>watch(list(c,'invites',k,'requests'),...args),
   watchRequest:(c,k,u,...args)=>watch(request(c,k,u),...args),
   ask:(c,k,u,name)=>setDoc(request(c,k,u),{name,status:'waiting',asked:serverTimestamp()}),
   touch:(c,k,u)=>setDoc(request(c,k,u),{at:serverTimestamp()},{merge:true}),
   async publish(c,g,data,extra={}){
    const view=publicView(data);
    const v=data.dashboardClubContent;
    if(v?.open&&['notes','statutes','penalties'].includes(v.kind)){
     const content=extra.content;
     if(content){
      view.dashboardClubContent=pick(v,['open','kind','session','turn','delta']);
      const doc=window.KCClubContent.value(v.kind,content);
      if(v.kind==='notes')doc.items=doc.items.map(item=>pick(item,['id','text','priority','createdAt','completedAt','done','dueDate']));
      view.directClubDocuments={[v.kind]:doc};
     }
    }
    if(!extra.failed&&data.dashboardCashView?.open&&window.KCCashDashboard?.report){
     const entries=extra.entries||[];
     view.dashboardReport=window.KCCashDashboard.report(data,entries);
    }
    view.displayRevision=extra.revision||'414';
    let json=JSON.stringify(view);
    if(new Blob([json]).size>1000000){
     for(const person of view.persons)delete person.avatarData;
     json=JSON.stringify(view);
    }
    return setDoc(feed(c,g.key),{revision:data.syncRevision,json});
   },
   watchFeed:(c,k,next,error)=>watch(feed(c,k),row=>{if(row)next(JSON.parse(row.json));},error),
   loadFeed:async(c,k)=>{const row=await get(feed(c,k));return row?JSON.parse(row.json):null;}
  };
 }
 window.KCDisplayStore=Object.freeze({create,validClub,closure,publicView,now,random,lifetime});
})();

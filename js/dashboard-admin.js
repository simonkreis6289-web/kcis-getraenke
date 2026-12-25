/* Verwaltung durch die vorhandene Spielleitung. Kein zweiter Buchungs- oder Übertragungskanal. */
(()=>{
 let active=null,operatorId='',devicesPanel,guestsPanel,dialog;
 const $=id=>document.getElementById(id);
 const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const stamp=v=>v?.toMillis?.()||0;
 const display=v=>stamp(v)?new Date(stamp(v)).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'medium'}):'–';
 const {now,random,lifetime}=window.KCDisplayStore;
 const message=(text,kind='error')=>{if(typeof showToast==='function')showToast(text,kind);};
 const problem=e=>message(e?.code?'Dashboard-Zugriff nicht bestätigt. Verbindung und Freigabe prüfen.':e.message);
 function button(label,fn,cls=''){
  const b=node('button',label,cls);b.type='button';
  b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn();}catch(e){problem(e);}finally{b.disabled=false;}};
  return b;
 }
 function closeDialog(){dialog?.remove();dialog=null;}
 function modal(title){
  closeDialog();dialog=node('div',null,'kc-access kc-access-modal');
  const box=node('section');box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',title);
  box.append(node('h2',title));dialog.append(box);document.body.append(dialog);return box;
 }
 function edit(a,row,rename=false){
  const box=modal(rename?'Gerät umbenennen':row?'Vereinsdashboard austauschen':'Neues Vereinsdashboard hinzufügen');
  const code=node('input'),name=node('input');
  if(!rename){
   code.placeholder='ABCD E123 4567';code.maxLength=14;code.autocomplete='off';
   const label=node('label','Kopplungscode auf dem Bildschirm');label.append(code);box.append(label);
  }
  name.value=row?.name||'';name.placeholder='z. B. Vereinslaptop';name.maxLength=60;
  const label=node('label','Gerätename');label.append(name);box.append(label);
  if(row&&!rename)box.append(node('p','Erst mit der neuen Kopplung endet die Freigabe von '+row.name+'.'));
  box.append(button('Abbrechen',closeDialog),button(rename?'Speichern':'Dauerhaft koppeln',async()=>{
   if(a!==active)return;
   if(rename)await a.store.change(a.club,a.evening,row.uid,'rename',name.value);
   else await a.store.pair(a.club,a.clubName,a.evening,code.value,name.value,row?.uid);
   if(a===active)closeDialog();
  },'yes'));
  (rename?name:code).focus();
 }
 function occupied(){
  if(dialog||document.hidden||window.KCTabletSync?.inUnit||document.activeElement?.matches?.('input,textarea,select,[contenteditable=true]'))return true;
  return Array.from(document.querySelectorAll('dialog[open],[aria-modal=true],[role=dialog],.modal,.modal-overlay,[id$="-modal"],[id$="-popup"],.popup-overlay,.overlay.show'))
   .some(n=>!n.hidden&&n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden');
 }
 function decisions(a,r){
  const g=a.gate;
  const action=status=>async()=>{
   if(a!==active||a.gate?.key!==g.key)return;
   await a.store.decide(a.club,g,r.uid,status);
   if(dialog?.dataset.request===r.uid)closeDialog();
  };
  return [button('Zulassen',action('approved'),'yes'),button('Ablehnen',action('denied'),'no')];
 }
 function askNext(a){
  const row=a.waiting[0];
  if(dialog?.dataset.request&&dialog.dataset.request!==row?.uid)closeDialog();
  if(!row||occupied()||a!==active||!a.ready)return;
  const box=modal('👀 Neue Zuschaueranfrage');dialog.dataset.request=row.uid;
  box.append(node('strong',row.name),node('p','möchte den aktuellen Kegelabend live verfolgen.'),node('p','Angefragt am '+display(row.asked)),...decisions(a,row));
 }
 function linkFor(a){
  const url=new URL('dashboard.html',location.href);
  url.hash='club='+encodeURIComponent(a.club)+'&watch='+a.gate.key;
  return url.href;
 }
 async function copy(text){
  try{await navigator.clipboard.writeText(text);}catch{
   const temp=node('textarea');temp.value=text;document.body.append(temp);temp.select();
   try{if(!document.execCommand('copy'))throw Error('Bitte den angezeigten Link markieren und kopieren.');}finally{temp.remove();}
  }
  message('Zuschauerlink kopiert','success');
 }
 function draw(){
  if(!devicesPanel||!guestsPanel)return;
  const a=active;
  for(const panel of [devicesPanel,guestsPanel]){
   panel.classList.add('kc-access');panel.replaceChildren();
   if(!a?.ready)panel.append(node('p',a?.error||'Bitte als Spielleitung anmelden und den Club verbinden.'));
  }
  if(!a?.ready)return;
  devicesPanel.append(button('＋ Neues Vereinsdashboard hinzufügen',()=>edit(a),'primary'));
  const grid=node('div',null,'kc-access-grid');devicesPanel.append(grid);
  for(const d of a.screens){
   const contact=a.contacts.find(x=>x.uid===d.uid),mode=a.modeFor(d.uid);
   const item=node('article');item.append(node('h3',d.name+' · '+d.type),node('strong',mode==='direct'?'Direkt verbunden':mode==='firebase'?'Über Firebase':'Nicht verbunden',mode),
    node('p','Freigabe aktiv · Gekoppelt am '+display(d.paired)),node('p','Letzte Verbindung '+display(contact?.since)+' · Letzter Kontakt '+display(contact?.at)),
    button('Prüfen',async()=>{const r=await a.test(()=>{},d.uid);message(r?Math.round(r.ms)+' ms · '+r.via:'Keine Antwort',r?'success':'error');}),
    button('WLAN-Diagnose',()=>a.diagnose(d.uid)),
    button('Umbenennen',()=>edit(a,d,true)),button('Austauschen',()=>edit(a,d)),
    button('Widerrufen',async()=>{if(confirm('Freigabe für '+d.name+' wirklich entziehen?'))await a.store.change(a.club,a.evening,d.uid,'revoke');},'no'));
   grid.append(item);
  }
  if(!a.screens.length)grid.append(node('p','Dashboard-Adresse auf Laptop oder TV öffnen und dort einen Kopplungscode anfordern.'));
  const g=a.gate,box=guestsPanel;
  box.append(node('p','Freigegebene Zuschauer sehen das Vereinsdashboard einschließlich Beträgen, Zahlungen und eingeblendeten Clubunterlagen.'));
  if(a.error&&g)box.append(node('p',a.error,'revoked'));
  if(!g||g.evening!==a.evening||g.closed||g.endsAt<=now()){
   box.append(node('p',a.error||(!a.evening?'Noch kein Abend gestartet.':g?.closed||g?.endsAt<=now()?'Der Kegelabend ist beendet.':'Warte auf den bestätigten Abend …')));return;
  }
  const action=key=>()=>a.store.control(a.club,a.clubName,a.evening,key,g.key);
  const remaining=Math.ceil((g.endsAt-now())/60000);
  box.append(node('h3',a.online.length+' aktiv · '+a.waiting.length+' offen · noch '+Math.floor(remaining/60)+' h '+remaining%60+' min'),
    button(g.enabled?'Externen Zugriff ausschalten':'Externen Zugriff einschalten',action(g.enabled?'disable':'enable'),g.enabled?'no':'yes'));
  if(!g.enabled)return;
  const link=linkFor(a),field=node('input');field.value=link;field.readOnly=true;field.setAttribute('aria-label','Zuschauerlink');field.onclick=()=>field.select();
  const text='🎳 '+a.clubName+'\n\nUnser Kegelabend läuft!\nVerfolge das Dashboard live. Gib deinen Namen ein und warte auf die Freigabe durch die Spielleitung.\n\n'+link;
  box.append(field,button('Link kopieren',()=>copy(link),'primary'),button('Über WhatsApp teilen',()=>{
   const share=document.createElement('a');share.href='https://wa.me/?text='+encodeURIComponent(text);
   share.target='_blank';share.rel='noopener noreferrer';share.click();
  },'yes'),button('Neuen Link erzeugen',()=>{if(confirm('Bisherigen Link, Anfragen und Freigaben beenden?'))return action('rotate')();}),
   button('Alle entfernen',()=>{if(confirm('Alle Zuschauer und Anfragen entfernen und Link wechseln?'))return action('clear')();},'no'));
  const groups=node('div',null,'kc-access-grid');box.append(groups);
  for(const [title,rows,cls] of [['Offene Anfragen',a.waiting,'waiting'],['Aktive Zuschauer',a.online,'direct'],['Unterbrochene Verbindungen',a.away,'away'],['Beendete Zugänge',a.ended,'revoked']]){
   const section=node('article');section.append(node('h3',title+' · '+rows.length,cls));groups.append(section);
   for(const r of rows){
    const summary=node('div',null,'kc-access-row');
    summary.append(node('strong',r.name),node('p','Anfrage '+display(r.asked)+(r.status==='approved'?' · Freigabe '+display(r.decided)+' · Kontakt '+display(r.at):r.status==='removed'?' · Zugriff entzogen':r.status==='denied'?' · Abgelehnt':'')));
    if(r.status==='waiting')summary.append(...decisions(a,r));
    if(r.status==='approved')summary.append(button('Entfernen',()=>a.store.decide(a.club,g,r.uid,'removed'),'no'));
    section.append(summary);
   }
  }
 }
 function start(store,s,status,publish){
  active?.close();
  const c=s.club,clubName=typeof ACTIVE_CLUB==='string'&&ACTIVE_CLUB||c;
  let closed=false,offs=[],requestsOff,confirmed=null,inProgress=false,lastSent='',lastCheck='',lastDraw='',busy=false,epoch=0;
  let seen=new Set(),pendingProbe=null,retryAfter=0,sendAfter=0;
  const a=active={store,club:c,clubName,ready:false,screens:[],contacts:[],rows:[],gate:null,waiting:[],online:[],ended:[],away:[],
   label:'Kein Dashboard verbunden',mode:'disconnected',evening:'',close,confirm,authorize,test,
   diagnose(uid){s.link?.showDiagnostics?.(uid);},
   modeFor(uid){
    if(!s.directConflict&&s.linkStatus?.devices?.includes(uid))return 'direct';
    const contact=a.contacts.find(x=>x.uid===uid);
    return contact?.mode==='firebase'&&stamp(contact.at)>=stamp(a.screens.find(d=>d.uid===uid)?.paired)&&now()-stamp(contact.at)<65000?'firebase':'disconnected';
   }};
  // Share one tablet subscription while an explicitly opened overlay has an audience.
  let extraKey='',extraOff=null,extra={},extraGeneration=0;
  function watchExtra(data){
   const v=data?.dashboardClubContent,report=data?.dashboardCashView;
   const kind=v?.open&&['notes','statutes','penalties'].includes(v.kind)?v.kind:
    report?.open&&report.mode!=='summary'?'report':'';
   if(kind===extraKey)return;
   extraGeneration++;extraOff?.();extraOff=null;extraKey=kind;extra={};
   if(!kind)return;
   const generation=extraGeneration;
   extra.loading=true;
   const update=value=>{
    if(closed||generation!==extraGeneration)return;
    extra={revision:random(8),[kind==='report'?'entries':'content']:value};
    refresh();
   };
   const fail=()=>{
    if(closed||generation!==extraGeneration)return;
    extra={revision:random(8),failed:true};
    a.error='Zuschaueransicht der Unterlage nicht verfügbar';draw();refresh();
   };
   try{
    extraOff=kind==='report'?window.firestoreApi.subscribeCashBookEntries(c,update,fail):
     window.firestoreApi.subscribeClubContent(c,kind,update,fail);
   }catch{fail();}
  }
  function close(){
   if(closed)return;
   closed=true;clearInterval(timer);stop();
   if(active===a){active=null;draw();}
  }
  function stop(){
   watchExtra(null);epoch++;a.ready=false;for(const off of offs)off();offs=[];requestsOff?.();requestsOff=null;
   s.link?.close();s.link=null;s.linkStatus=null;
   a.screens=[];a.contacts=[];a.gate=null;a.rows=[];lastSent=lastCheck='';seen.clear();
   if(active===a)closeDialog();
   refresh(true);
  }
  function fault(err){
   if(closed)return;
   a.error='Geräteverwaltung nicht freigegeben. Spielleitungsanmeldung und Firebase-Regeln prüfen.';
   stop();
  }
  function refresh(force=false){
   if(closed)return;
   const valid=a.gate?.enabled&&a.gate.evening===a.evening&&a.gate.endsAt>now();
   const rows=valid?a.rows:[];
   a.waiting=rows.filter(r=>r.status==='waiting').sort((x,y)=>stamp(x.asked)-stamp(y.asked));
   const approved=rows.filter(r=>r.status==='approved');
   a.online=approved.filter(r=>now()-stamp(r.at||r.decided)<65000);
   a.away=approved.filter(r=>!a.online.includes(r));
   a.ended=rows.filter(r=>['removed','denied'].includes(r.status));
   const direct=a.screens.filter(d=>a.modeFor(d.uid)==='direct'),cloud=a.screens.filter(d=>a.modeFor(d.uid)==='firebase');
   a.mode=direct.length?'direct':cloud.length?'firebase':'disconnected';
   const count=direct.length+cloud.length;
   a.transport=(count>1?direct.length+' direkt · '+cloud.length+' Firebase':direct.length?direct[0].name+' direkt verbunden':cloud.length?cloud[0].name+' über Firebase':'Kein Dashboard verbunden');
   a.counts=(a.online.length?' · 👀 '+a.online.length:'')+(a.waiting.length?' · 🔔 '+a.waiting.length:'');
   a.label=a.transport+a.counts;
   const key=a.label+'|'+a.evening+'|'+Math.floor(now()/60000)+'|'+a.away.length+'|'+!!valid;
   if(force||lastDraw!==key){lastDraw=key;status();draw();}
   watchExtra(valid&&approved.length?confirmed:null);
   if(valid&&approved.length&&!extra.loading)void send();
   askNext(a);
  }
  async function send(){
   const g=a.gate,data=confirmed;
   if(closed||!a.ready||!g||!data||g.evening!==data.currentEveningStartedAt||!data.syncRevision||data.dashboardClosed===g.evening||inProgress||now()<sendAfter)return;
   const id=g.key+':'+data.syncRevision+':'+(extra.revision||'');
   if(lastSent===id)return;
   inProgress=true;
   try{await store.publish(c,g,data,extra);lastSent=id;if(a.error&&!extra.failed){a.error='';draw();}}
   catch(e){if(!closed&&data===confirmed&&a.gate===g){sendAfter=now()+15000;a.error='Zuschaueransicht ausstehend';draw();}}
   finally{inProgress=false;if(data!==confirmed&&!closed)refresh();}
  }
  function confirm(data){
   if(closed)return;
   confirmed=data;a.evening=data.currentEveningStartedAt||'';
   sync();refresh();
  }
  async function sync(){
   if(!a.ready||closed||busy||!a.evening||!confirmed||!navigator.onLine)return;
   const key=a.evening+'|'+(confirmed.dashboardClosed===a.evening||now()>=Date.parse(a.evening)+lifetime);
   if(key===lastCheck||now()<retryAfter)return;
   busy=true;
   try{await store.control(c,clubName,a.evening);lastCheck=key;}
   catch{retryAfter=now()+30000;a.error='Abendfreigabe konnte nicht bestätigt werden.';draw();}
   finally{busy=false;}
  }
  async function test(progress,uid){
   uid=uid||a.screens.find(d=>a.modeFor(d.uid)==='direct')?.uid||a.screens.find(d=>a.modeFor(d.uid)==='firebase')?.uid;
   if(!uid||pendingProbe)return null;
   if(a.modeFor(uid)==='direct'){progress('direct-wait');const result=await s.link?.testPeer?.(uid);if(result)return result;}
   if(!navigator.onLine)return null;
   progress('firebase-send');
   const probe=random(12),started=Date.now();
   return new Promise(resolve=>{
    const timeout=setTimeout(()=>done(null),10000);
    function done(value){clearTimeout(timeout);pendingProbe=null;resolve(value);}
    pendingProbe=rows=>{if(rows.some(r=>r.uid===uid&&r.probe===probe))done({via:'firebase',ms:Date.now()-started});};
    store.change(c,a.evening,uid,'probe',probe).then(()=>progress('firebase-wait'),()=>done(null));
   });
  }
  function authorize(){
   stop();
   if(!operatorId||closed)return;
   const token=epoch,guard=fn=>v=>{if(token===epoch&&!closed)fn(v);},error=guard(fault);
   const allowed=uid=>token===epoch&&!closed&&a.screens.some(d=>d.uid===uid);
   offs.push(store.watchScreens(c,guard(rows=>{
    a.ready=true;a.error='';
    const old=a.screens;a.screens=rows.filter(r=>r.active);
    for(const d of old)if(!allowed(d.uid))s.link?.revoke?.(d.uid);
    if(!s.link){
     s.link=window.KCDashboardLink.create({role:'publisher',club:c,api:store.signalling('',allowed),eager:true,getBase:()=>s.root,
      onStatus:guard(v=>{s.linkStatus=v;refresh();})});publish();
    }
    sync();refresh(true);
   }),error));
   offs.push(store.watchStatus(c,guard(rows=>{a.contacts=rows;pendingProbe?.(rows);refresh(true);}),error));
   offs.push(store.watchGate(c,guard(g=>{
    if(a.gate?.key===g?.key&&a.gate?.enabled===g?.enabled)return;
    requestsOff?.();a.gate=g;a.rows=[];seen.clear();
    if(g?.enabled&&g.endsAt>now())requestsOff=store.watchRequests(c,g.key,guard(rows=>{
     if(g.key!==a.gate?.key)return;
     a.rows=rows;
     for(const r of rows)if(r.status==='waiting'&&!seen.has(r.uid)){
      seen.add(r.uid);store.logRequest(c,g,r).catch(()=>seen.delete(r.uid));
     }
     refresh(true);
    }),error);
    refresh(true);
   }),error));
  }
  const timer=setInterval(()=>{if(!closed){refresh();sync();}},1000);
  authorize();return a;
 }
 window.KCDisplayAdmin=Object.freeze({start,
  mount(d,g){devicesPanel=d;guestsPanel=g;draw();},
  operator(uid){if(operatorId!==uid){operatorId=uid;active?.authorize();}},
  open(){const el=$('shared-sync-status');if(el)el.open=false;showSideTab('verwaltung','dashboard');$('dashboard-settings-tab-devices')?.click();}
 });
})();

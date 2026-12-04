/* Readable, append-only action receipts. No balances or game values are changed here. */
(()=>{
 const clone=v=>v==null?v:JSON.parse(JSON.stringify(v)),same=(a,b)=>window.KCSharedCore?.equal?.(a??null,b??null)??JSON.stringify(a??null)===JSON.stringify(b??null),num=v=>Number(v)||0;
 const personName=p=>String(p?.name||''),amount=v=>Math.round(num(v)*100),short=v=>String(v??'').slice(0,300);
 const names=rows=>new Map((rows||[]).filter(r=>r&&typeof r==='object').map((r,i)=>[String(r.id||r.name||'position_'+i),r]));
 const gameName=key=>window.KCGameFinePolicy?.titles?.[key]||window.KCExtraGames?.titles?.[key]||key;
 const physical=stats=>stats.notThrough?'Vorbeigeworfen':stats.gutters?'Gosse':stats.wreaths?'Kranz':stats.nines?'9er':stats.pins?stats.pins+' Pins':'Durchgeworfen (0)';
 const catalog=(state,key)=>new Map((state[key]||[]).map(r=>[r.key,r.label]));
 function lines(before,after,documents=[]){
  const out=[],add=(kind,text,details={})=>out.push({kind,text:short(text),...details});
  const priorPeople=new Map((before.persons||[]).map(p=>[p.name,p]));
  for(const p of after.persons||[]){
   const old=priorPeople.get(p.name),name=personName(p);
   if(!old){add('person',name+' hinzugefügt'+(p.isGuest?' (Gastkegler)':''),{person:name});continue;}
   for(const [field,list,prices,kind] of [['drinks','DRINKS','prices','drink'],['strafen','STRAFEN','strafPrices','penalty']]){
    const labels=new Map([...catalog(before,list),...catalog(after,list)]);
    for(const key of new Set([...Object.keys(old[field]||{}),...Object.keys(p[field]||{})])){
     const a=num(old[field]?.[key]),b=num(p[field]?.[key]);if(a===b)continue;
     const delta=b-a,label=labels.get(key)||key;
     add(kind,name+' · '+label+(delta<0?' zurückgenommen':' gebucht'),{person:name,label,before:a,after:b,delta,amountCents:Math.round(delta*num(after[prices]?.[key]??before[prices]?.[key])*100)});
    }
   }
   if(old.present!==p.present||old.left!==p.left||old.attendanceStatus!==p.attendanceStatus)add('attendance',name+' · '+(p.left?'gegangen':p.present?'anwesend':'abwesend'),{person:name});
   for(const [key,label] of [['paid','Zahlung'],['boughtThrows','Würfe gekauft']])if(num(old[key])!==num(p[key]))add(key==='paid'?'finance':'penalty',name+' · '+label,{person:name,before:num(old[key]),after:num(p[key]),delta:num(p[key])-num(old[key]),...(key==='paid'?{amountCents:amount(p[key])-amount(old[key])}:{})});
   for(const [key,label] of [['teamExtra','Teamspiel-Betrag'],['roundExtra','Rundenbetrag']])if(num(old[key])!==num(p[key]))add('drink',name+' · '+label+' geändert',{person:name,amountCents:amount(p[key])-amount(old[key])});
   if(old.tisch!==p.tisch)add('person',name+' · Gruppe geändert',{person:name,before:short(old.tisch),after:short(p.tisch)});
   for(const key of ['freeStrafen','tannenbaumCharges']){
    const a=names(old[key]),b=names(p[key]);
    for(const id of new Set([...a.keys(),...b.keys()]))if(!same(a.get(id),b.get(id))){const x=a.get(id),y=b.get(id);add('penalty',name+' · '+(y?.reason||x?.reason||(key==='freeStrafen'?'Freier Betrag':'Tannenbaum'))+(x&&!y?' zurückgenommen':x?' korrigiert':' gebucht'),{person:name,amountCents:amount(y?.amount)-amount(x?.amount),reference:short(id)});}
   }
   const rounds=(p.rounds||[]).filter(r=>!(old.rounds||[]).some(x=>x.id===r.id));
   for(const r of rounds)add('drink',name+' gibt eine Runde'+(r.reason?' · '+r.reason:''),{person:name});
  }
  for(const p of before.persons||[])if(!(after.persons||[]).some(x=>x.name===p.name))add('person',p.name+' entfernt',{person:p.name});
  const M=window.KCEveningCounters,C=window.KCSharedCore;
  if(M&&C)for(const key of C.games){
   const a=before[key+'State'],b=after[key+'State'];if(same(a,b))continue;
   const session=s=>s?.id||s?.startedAt||'',changed=session(a)!==session(b),label=gameName(key);
   const started=!!b?.active&&(!session(a)||changed),finished=!!b?.finished&&(!a?.finished||changed);
   if(started)add('game',label+' gestartet',{game:key});
   for(const e of b?.eliminated||[])if(!(a?.eliminated||[]).some(x=>x.name===e.name))add('game',e.name+' · '+label+' ausgeschieden · Platz '+e.place,{person:e.name,game:key});
   if(finished)for(const group of b.loserGroups||[])if(group.names?.length)add('penalty',group.rank+'. Verlierer · '+group.names.join(', '),{game:key});
   if(finished)add('game',label+' abgeschlossen'+((b.winners||[]).length?' · Sieger: '+(window.KCExpansionGames?.keys.includes(key)?b.winners.map(id=>b.teamNames?.[id]||id):b.winners).join(', '):''),{game:key});
   if(a?.finished&&b?.active&&!changed)add('correction',label+' wieder geöffnet',{game:key});
   if(session(a)&&!session(b))add('game',label+' zurückgesetzt',{game:key});
   const old=new Map((changed?[]:M.entries(key,a)).map(x=>[x[0],x])),next=new Map(M.entries(key,b).map(x=>[x[0],x]));let throws=0;
   for(const id of new Set([...old.keys(),...next.keys()])){
    const x=old.get(id),y=next.get(id);if(same(x,y)||changed&&!y)continue;throws++;
    const stats=y?.[1]||x?.[1],name=y?.[2]||x?.[2]||'';
    add(x?'correction':'throw',(name?name+' · ':'Teamwurf · ')+label+': '+physical(stats)+(x&&!y?' zurückgenommen':x?' korrigiert':''),{game:key,person:name,before:x?.[1]||null,after:y?.[1]||null,reference:short(id)});
   }
   if(!throws&&!started&&!finished&&b&&(num(a?.history?.length)!==num(b.history?.length)||['index','currentIndex','currentPlayerIndex','currentTeam','current','phase','round','turn'].some(k=>!same(a?.[k],b[k]))||!!a?.timer?.running!==!!b.timer?.running)){
    const event=b.history?.at(-1),action=num(a?.history?.length)!==num(b.history?.length)?event?.action||event?.type||'Spielstand angepasst':'Werfer / Spielstand angepasst';
    const captions={save:'Punkte gesichert',undo:'Aktion zurückgenommen',randomNumbers:'Zahlen ausgelost',setTicket:'Glückszahlen eingetragen',exchange:'Karten getauscht',finish:'Spiel abgeschlossen',start:'Spiel gestartet',timerStart:'Spielzeit gestartet',timerPause:'Spielzeit pausiert'};
    const expansion=window.KCExpansionGames?.keys.includes(key),reversed=expansion&&num(b.history?.length)<num(a?.history?.length);
    const special=window.KCAdditionalGames?.keys.includes(key)&&(action==='announce'?'Ansage '+event.target+' bestätigt':action==='choose'?(key==='kuhstall'?'Kuh '+(event.cow+1)+' · '+event.value+' gemolken':key==='platteputzen'?'Zahl '+event.value+' von der Platte gestrichen':'Gosse im Spiel als '+event.value+' gewertet'):'');
    const caption=reversed?'Aktion zurückgenommen':expansion&&action==='stake'?'Einsatz '+event.stake+' Punkte bestätigt':expansion&&action==='place'?'Spielstein in Spalte '+(event.column+1)+' gesetzt':special||captions[action]||short(action);
    add('game',label+' · '+caption,{game:key});
   }
  }
  const manualA=names((before.penaltyStatsLog||[]).filter(x=>x.eveningCounterManual)),manualB=names((after.penaltyStatsLog||[]).filter(x=>x.eveningCounterManual));
  for(const id of new Set([...manualA.keys(),...manualB.keys()]))if(!same(manualA.get(id),manualB.get(id))){const x=manualA.get(id),y=manualB.get(id),v=y||x;add(y?'throw':'correction',(v.thrower||'Teamwurf')+' · '+(v.type==='durchgeworfen'?'Durchgeworfen (0)':v.type)+(y?' erfasst':' zurückgenommen'),{person:v.thrower||'',reference:short(id)});}
  if(after.personalThrows?.correctionId&&after.personalThrows.correctionId!==before.personalThrows?.correctionId){const c=after.personalThrows.corrections?.at(-1);add('correction','Persönliche Wurfstatistik korrigiert'+(c?.name?' · '+c.name:''),{person:c?.name||'',before:c?.before||null,after:c?.after||null});}
  if(!out.some(x=>['throw','correction'].includes(x.kind))&&!same(before.eveningCounters,after.eveningCounters)&&before.eveningCounters&&after.eveningCounters)add('correction','Kegelabend-Zähler angepasst',{before:before.eveningCounters,after:after.eveningCounters});
  for(const [field,label] of [['strafPrices','Strafpreise'],['prices','Getränkepreise'],['STRAFEN','Strafkatalog'],['DRINKS','Getränkekatalog'],['STRAFEN_LIMIT','Strafendeckel'],['wurfSettings','Würfe-kaufen-Einstellungen'],['groupSettings','Gruppeneinstellungen'],['seatingOrder','Sitzordnung']])if(!same(before[field],after[field]))add('settings',label+' geändert');
  for(const [key,label] of [['bahnTimerRunning','Bahnzeit'],['teamStopwatchRunning','Team-Stoppuhr']])if(!!before[key]!==!!after[key])add('game',label+(after[key]?' gestartet':' angehalten'));
  const chargesA=names(before.individualGameLedger),chargesB=names(after.individualGameLedger);
  for(const id of new Set([...chargesA.keys(),...chargesB.keys()]))if(!same(chargesA.get(id),chargesB.get(id))){const x=chargesA.get(id),y=chargesB.get(id),v=y||x;add('penalty',(v.personName||'')+' · '+(v.reason||gameName(v.gameKey))+(y?' gebucht':' zurückgenommen'),{person:v.personName||'',amountCents:num(y?.amountCents)-num(x?.amountCents),reference:short(id)});}
  const paymentsA=names(before.cashStandingOrders?.payments),paymentsB=names(after.cashStandingOrders?.payments);
  for(const id of new Set([...paymentsA.keys(),...paymentsB.keys()]))if(!same(paymentsA.get(id),paymentsB.get(id))){const x=paymentsA.get(id),y=paymentsB.get(id),v=y||x;add('finance','Einnahme '+(y?(x?'geändert':'gebucht'):'entfernt')+' · '+(v.personName||v.description||'Allgemein'),{person:v.personName||'',amountCents:num(y?.amountCents)-num(x?.amountCents),reference:short(id)});}
  for(const d of documents){
   if(d.path.includes('/archive/'))add('finance',(d.deleted?'Archivbuchung entfernt':'Abrechnung gespeichert')+' · '+short(d.value?.category||d.path.split('/').at(-1)));
   else if(d.path.includes('/stationCommands/')&&d.value?.status==='rejected')add('system','Getränkestation: Buchung abgelehnt · '+short(d.value.result?.description));
   else if(d.path.endsWith('/documents/notes'))add('person','Clubnotizen geändert');
  }
  return out;
 }
 function entries(before,after,meta={}){
  const prior=String(before.currentEveningStartedAt||''),evening=String(after.currentEveningStartedAt||prior),at=meta.at||new Date().toISOString();
  if(!evening)return [];
  const base={schema:1,occurredAt:at,source:meta.source||'Hauptapp',sequence:num(meta.sequence),operation:meta.method||'Buchung'};
  if(prior!==evening)return [...(prior?[{...base,id:meta.opId+'_close',eveningStartedAt:prior,lines:[{kind:'evening',text:'Kegelabend beendet · neuer Abend gestartet'}]}]:[]),{...base,id:meta.opId+'_start',eveningStartedAt:evening,lines:[{kind:'evening',text:'Neuer Kegelabend gestartet'}]}];
  const changes=lines(before,after,meta.documents);return changes.length?[{...base,id:meta.opId,eveningStartedAt:evening,lines:changes}]:[];
 }
 function documents(before,after,meta={},existing=[]){
  const rows=new Map(existing.map(d=>[d.path,clone(d)]));
  for(const entry of entries(before,after,meta)){
   if([...rows.values()].some(d=>d.value?.kind==='evening-log-page'&&d.value.entries.some(e=>e.id===entry.id)))continue;
   const prefix='clubs/'+meta.club+'/documents/abendlog_'+encodeURIComponent(entry.eveningStartedAt)+'_';
   rows.set(prefix+'meta',{path:prefix+'meta',value:{schema:1,kind:'evening-logbook',eveningStartedAt:entry.eveningStartedAt}});
   let page=[...rows.values()].reverse().find(d=>d.path.startsWith(prefix)&&d.value?.kind==='evening-log-page'&&d.value.entries.length<50&&JSON.stringify(d.value).length+JSON.stringify(entry).length<180000);
   if(!page){page={path:prefix+entry.id,value:{schema:1,kind:'evening-log-page',logbookEvening:entry.eveningStartedAt,entries:[]}};rows.set(page.path,page);}
   if(!page.value.entries.some(x=>x.id===entry.id))page.value.entries.push(entry);
  }
  return [...rows.values()];
 }
 function flatten(pages){const all=new Map();for(const page of pages||[])for(const e of page.entries||[])if(e.id)all.set(e.id,e);return [...all.values()].sort((a,b)=>String(b.occurredAt).localeCompare(String(a.occurredAt))||num(b.sequence)-num(a.sequence)||b.id.localeCompare(a.id));}
 window.KCEveningLogbook=Object.freeze({lines,entries,documents,flatten,gameName});
})();

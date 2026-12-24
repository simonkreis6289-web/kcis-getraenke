/* Vollflächige Dashboard-Jahresübersicht, unabhängig von den seitlichen Spieltabellen. */
(() => {
 let periodPage=0,periodKey='',periodPages=1;
 let currentClub='',unsubscribe=null,entries=null,error='',currentState=null,signature='',generation=0,frame=0;
 const box=()=>document.getElementById('cash-dashboard-overlay');
 function fit(){
  frame=0;const overlay=box(),area=document.getElementById('cash-dashboard-scroll'),table=area?.querySelector('table');if(!overlay||overlay.hidden||!table||!area.clientWidth||!area.clientHeight)return;
  const style=getComputedStyle(area),roomW=area.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)-4,roomH=area.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom)-4-(area.querySelector('.cash-average-note')?.offsetHeight||0)-(area.querySelector('.cash-average-note')?12:0);
  // Die Tabelle behält immer die volle Breite. Bei vielen Zeilen wird nur
  // die Höhe reduziert; eine Zoom-Skalierung würde rechts Leerraum erzeugen.
  table.style.zoom='1';table.style.width='100%';
  const rows=table.querySelectorAll('tr').length,rowHeight=Math.max(16,Math.min(48,(roomH-32)/Math.max(1,rows)));
  table.style.setProperty('--report-row-height',rowHeight+'px');
  table.style.fontSize=Math.max(10,Math.min(20,rowHeight*.46,roomW/Math.max(1,table.querySelector('tr')?.children.length||1)/7))+'px';
 }

 function schedule(){if(!frame)frame=requestAnimationFrame(fit);}
 function reset(){periodPage=0;periodKey='';generation++;unsubscribe?.();unsubscribe=null;entries=null;currentClub='';currentState=null;signature='';error='';render();}
 function build(currentState,entries,area,sharing=false){
  const mode=currentState.dashboardCashView?.mode||'cash',view=currentState.dashboardCashView||{},range={custom:view.custom===true,from:view.from||'',to:view.to||''};
  const labels={cash:'📊 Jahresübersicht & Kasse',summary:'🎳 Abendzusammenfassung',penalties:'📊 Anwesenheit & Verlierer',throws:'🎳 Persönliche Wurfstatistik',drinks:'🍻 Getränkestatistik',games:'🎮 Spielstatistik',period:'📊 Zeitraumstatistik'};
  const title=labels[mode]||labels.cash;
  let html='',summary='',period='';
  try{
   if(mode==='cash'){
    const m=window.KCCashOverview.model(entries.filter(e=>e.category==='strafen'),currentState.cashBookSettings,entries.filter(e=>e.category==='expense'),currentState.persons||[],currentState.cashStandingOrders);
    html=window.KCCashOverview.table(m);summary=window.KCCashOverview.summary(m);period=m.period;
   }else if(mode==='summary'){
    const value=window.KCActivityReports.evening(currentState);html=value.html;summary=value.summary;period='Aktueller Abend · laufender Stand';
   }else if(mode==='period'){
    const model=window.KCPeriodStats.model(entries,currentState.persons||[],view),key=JSON.stringify(view);
    if(key!==periodKey){periodKey=key;periodPage=0;}
    const width=area.clientWidth||1200,height=area.clientHeight||720,maxCols=Math.max(2,Math.floor(width/115)-1),maxRows=Math.max(3,Math.floor((height-115)/30));
    const colPages=Math.max(1,Math.ceil(model.cols.length/maxCols)),rowPages=Math.max(1,Math.ceil(model.selected.length/maxRows));
    periodPages=colPages*rowPages;periodPage%=periodPages;
    const col=periodPage%colPages,row=Math.floor(periodPage/colPages);
    html=window.KCPeriodStats.markup({...model,selected:model.selected.slice(row*maxRows,(row+1)*maxRows),cols:model.cols.slice(col*maxCols,(col+1)*maxCols)});
    period=(view.from||'Anfang')+' bis '+(view.to||'heute')+(periodPages>1?' · Seite '+(periodPage+1)+'/'+periodPages:'');
   }else if(mode==='drinks'){
    const data=window.KCActivityReports.drinkData(entries),rows=window.KCActivityReports.drinkSummary(data,{...range,settings:currentState.penaltyStatsSettings?.drinks,people:currentState.persons||[]});
    html=window.KCActivityReports.table(rows,[...data.catalog.map(d=>({...d,drink:true})),{key:'units',label:'Getränke gesamt'},{key:'cents',label:'Betrag inkl. Runden / Teams',money:true}],'Nur archivierte Getränkeabschlüsse');
   }else if(mode==='throws'){
    html=window.KCPersonalThrowsView.yearMarkup(entries,currentState.penaltyStatsSettings,range.custom,range.from,range.to,currentState.persons||[]);
   }else{
    const rows=mode==='games'?window.KCActivityReports.games(currentState,entries,range):window.KCActivityReports.penaltyRows(currentState,entries,range);
    html=window.KCActivityReports.table(rows,mode==='games'?[{key:'played',label:'Spiele'},{key:'won',label:'Siege'},...window.KCActivityReports.penaltyColumns.filter(c=>!['gosse','nine','kranz'].includes(c.key))]:window.KCActivityReports.penaltyColumns.filter(c=>!['gosse','nine','kranz'].includes(c.key)),'Nur PDF-Abschlüsse und nachgetragene Abende');
   }
   if(!period){const settings=mode==='drinks'?currentState.penaltyStatsSettings?.drinks:currentState.penaltyStatsSettings;period=range.custom?'Zeitraum: '+(range.from||'Anfang')+' bis '+(range.to||'heute'):settings?.mode==='now'?'Zählbeginn: '+new Date(settings.startAt).toLocaleString('de-DE'):settings?.startDate?'Seit '+settings.startDate.split('-').reverse().join('.'):'Gesamte gespeicherte Historie';}
  }catch(e){if(sharing)throw e;html='<p>'+window.KCActivityReports.esc(e.message)+'</p>';}
  return {mode,title,html,summary,period};
 }
 // Send only the visible report. The tablet retains all source records.
 function report(state,records){
  const area={clientWidth:1200,clientHeight:720};
  periodKey='';periodPage=0;periodPages=1;
  const pages=[build(state,records,area,true)];
  while(pages.length<periodPages){
   periodPage=pages.length;
   pages.push(build(state,records,area,true));
  }
  return pages;
 }
 function clean(text){
  const t=document.createElement('template');t.innerHTML=text;
  for(const el of t.content.querySelectorAll('*')){
   if(!/^(TABLE|THEAD|TBODY|TFOOT|TR|TD|TH|CAPTION|COLGROUP|COL|DIV|SPAN|B|I|P|EM|SMALL|STRONG|BR|WBR|H[1-6]|UL|LI|SECTION|ARTICLE)$/.test(el.tagName)){el.remove();continue;}
   for(const a of Array.from(el.attributes))if(!['class','colspan','rowspan','scope','title'].includes(a.name))el.removeAttribute(a.name);
  }
  return t.innerHTML;
 }
 function showReport(rows){
  if(!Array.isArray(rows)||!rows.length){if(currentState)reset();return;}
  if(rows===currentState?.sourcePages)return;
  const pages=rows.map(r=>({...r,html:clean(r.html),summary:clean(r.summary)}));
  periodPages=pages.length;periodPage=0;
  currentState={dashboardCashView:{open:true,mode:pages[0].mode},guestPages:pages,sourcePages:rows};entries=[];
  render();
 }
 function render(){
  const overlay=box();if(!overlay)return;const visible=!!currentState?.dashboardCashView?.open;overlay.hidden=!visible;
  const main=document.querySelector('main.dashboard'),rules=!!document.getElementById('dashboard-rules-overlay')&&!document.getElementById('dashboard-rules-overlay').hidden;
  if(main){main.toggleAttribute('inert',visible||rules);if(visible||rules)main.setAttribute('aria-hidden','true');else main.removeAttribute('aria-hidden');}
  if(!visible){signature='';return;}
  const area=document.getElementById('cash-dashboard-scroll');
  if(entries===null||error){area.textContent=error||'Jahresübersicht wird geladen …';document.getElementById('cash-dashboard-summary').replaceChildren();document.getElementById('cash-dashboard-period').textContent='';signature='';return;}
  const {mode,title,html,summary,period}=currentState.guestPages?.[periodPage]||build(currentState,entries,area);
  document.getElementById('cash-dashboard-title').textContent=title;
  const stamp=JSON.stringify({html,summary,period});if(signature===stamp)return;signature=stamp;
  document.getElementById('cash-dashboard-summary').innerHTML=summary;area.innerHTML=html;area.style.overflow=mode==='period'?'hidden':'';document.getElementById('cash-dashboard-period').textContent=period;
  const note=overlay.querySelector('.cash-dashboard-note');if(note)note.textContent=mode==='cash'?'Bisher bezahlt = gebuchte Eingänge. Rotes Minus = offen, positiver Saldo = Guthaben. Daueraufträge werden automatisch zum Monatsersten gebucht.':mode==='summary'?'Vorschau des laufenden Kegelabends. Diese Anzeige löst keinen Abschluss und keine Buchung aus.':['period','throws'].includes(mode)?'Grundlage: erfasste und abgeschlossene Kegelabende.':'Die Statistik berücksichtigt ausschließlich abgerechnete und nachgetragene Abende. Testabende zählen nicht.';
  schedule();
 }
 function update(state,club){
  if(!state?.dashboardCashView?.open){if(currentClub||currentState)reset();else render();return;}
  if(currentClub!==club){reset();currentClub=club;currentState=state;const epoch=generation;
   if(!window.firestoreApi?.subscribeCashBookEntries){error='Archivzugriff nicht verfügbar. Dashboard bitte aktualisieren.';render();return;}
   try{unsubscribe=window.firestoreApi.subscribeCashBookEntries(club,values=>{if(epoch!==generation||club!==currentClub)return;entries=values;error='';render();},()=>{if(epoch!==generation)return;error='Archiv konnte nicht geladen werden. Ansicht in der App schließen und erneut öffnen.';render();});}catch(e){error='Archiv konnte nicht geladen werden. Ansicht in der App schließen und erneut öffnen.';}
  }
  currentState=state;render();
 }
 window.KCCashDashboard=Object.freeze({update,reset,fit,report,showReport});if(document.getElementById("shared-sync-status"))return;window.addEventListener('resize',schedule);document.addEventListener('fullscreenchange',schedule);document.fonts?.ready?.then(schedule);document.fonts?.addEventListener('loadingdone',schedule);
 if(typeof ResizeObserver==='function'){const area=document.getElementById('cash-dashboard-scroll');if(area)new ResizeObserver(schedule).observe(area);}
 setInterval(()=>{if(currentState?.dashboardCashView?.open){if(currentState.dashboardCashView.mode==='period')periodPage=(periodPage+1)%periodPages;render();}},10000);
})();

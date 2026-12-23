/* Read-only evening journal. Confirmed pages and the tablet's durable pending pages share IDs. */
(()=>{
 const M=window.KCEveningLogbook,esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const money=n=>(n/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'}),icons={dashboard:'📺',drink:'🍺',penalty:'🚨',throw:'🎳',game:'🏁',correction:'↩',finance:'💶',attendance:'👥',evening:'📒',settings:'⚙',person:'👤',system:'ℹ'};
 let open=false,club='',currentEvening='',selected='',pages=[],books=[],offPages=null,offBooks=null,epoch=0,visible=100,error='';
 const $=id=>document.getElementById(id),active=()=>typeof ACTIVE_CLUB==='undefined'?'':ACTIVE_CLUB;
 function pending(){return window.KCTabletSync?.logbookDocuments?.()||[];}
 function label(evening){const d=new Date(evening);return Number.isNaN(d.getTime())?evening:d.toLocaleString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Berlin'});}
 function time(value){const d=new Date(value);return Number.isNaN(d.getTime())?'—':d.toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:'Europe/Berlin'});}
 const isEvent=l=>['throw','game','evening','correction'].includes(l.kind);
 function renderLines(lines){
  return [...lines.filter(isEvent),...lines.filter(l=>!isEvent(l))].map(l=>{
   const details=[l.delta!==undefined?'Zähler '+l.before+' → '+l.after+' ('+(l.delta>0?'+':'')+l.delta+')':'',l.amountCents!==undefined?'Tarif/Betrag '+(l.amountCents>0?'+':'')+money(l.amountCents):''].filter(Boolean);
   return '<li data-logbook-kind="'+esc(l.kind)+'"'+(isEvent(l)?' class="logbook-event"':'')+'><span class="logbook-icon" aria-hidden="true">'+(icons[l.kind]||'•')+'</span><div class="logbook-line"><strong>'+esc(l.text)+'</strong>'+(details.length?' <small>· '+details.map(esc).join(' · ')+'</small>':'')+'</div></li>';
  }).join('');
 }
 function render(){
  if(!open||!$('logbook-entries'))return;
  const local=pending(),catalog=new Set([currentEvening,...(window.KCDisplayAdmin?['Geräte vor dem ersten Abend']:[]),...books.map(b=>b.eveningStartedAt),...local.filter(d=>d.value.kind==='evening-logbook').map(d=>d.value.eveningStartedAt)].filter(Boolean));
  const select=$('logbook-evening');select.innerHTML=[...catalog].sort().reverse().map(s=>'<option value="'+esc(s)+'">'+esc(label(s))+(s===currentEvening?' · aktuell':'')+'</option>').join('');select.value=selected;
  const confirmed=M.flatten(pages),known=new Set(confirmed.map(e=>e.id)),waiting=M.flatten(local.filter(d=>d.value.kind==='evening-log-page'&&d.value.logbookEvening===selected).map(d=>d.value)).filter(e=>!known.has(e.id)).map(e=>({...e,pending:true}));
  const all=M.flatten([{entries:[...confirmed,...waiting]}]),kind=$('logbook-kind').value,term=$('logbook-search').value.trim().toLocaleLowerCase('de');
  const filtered=all.filter(e=>(!kind||e.lines.some(l=>l.kind===kind))&&(!term||JSON.stringify(e.lines).toLocaleLowerCase('de').includes(term)));
  $('logbook-status').textContent=error?error+(waiting.length?' · '+waiting.length+' lokale Einträge gesichert':''):filtered.length+' Einträge'+(waiting.length?' · '+waiting.length+' noch im Cloud-Abgleich':'');
  $('logbook-entries').innerHTML=filtered.slice(0,visible).map(e=>'<article class="logbook-entry"><header><time datetime="'+esc(e.occurredAt)+'">'+esc(time(e.occurredAt))+'</time><span>'+esc(e.source)+(e.pending?' · lokal gesichert':'')+'</span></header><ul>'+renderLines(e.lines)+'</ul></article>').join('')||'<div class="logbook-empty"><span>📒</span><h3>Noch keine Einträge</h3><p>'+(all.length?'Für diese Suche gibt es keine passenden Einträge.':'Neue Buchungen und Spielaktionen erscheinen hier. Frühere Aktionen werden nicht nachträglich rekonstruiert.')+'</p></div>';
  $('logbook-more').hidden=filtered.length<=visible;
 }
 function listen(){
  offPages?.();offPages=null;pages=[];error='';visible=100;const token=++epoch;
  if(selected&&window.firestoreApi?.subscribeEveningLogbook)offPages=firestoreApi.subscribeEveningLogbook(club,selected,value=>{if(token===epoch){pages=value;error='';render();}},()=>{if(token===epoch){error='Cloud-Logbuch zurzeit nicht erreichbar';render();}});
  render();
 }
 function refresh(){
  if(!open)return;
  const target=active()?getClubFirestoreId(active()):'',evening=typeof currentEveningStartedAt==='undefined'?'':currentEveningStartedAt||'';
  if(target!==club){offBooks?.();offPages?.();club=target;books=[];pages=[];currentEvening=evening;selected=evening||(window.KCDisplayAdmin?'Geräte vor dem ersten Abend':'');error='';
   if(target&&window.firestoreApi?.subscribeEveningLogbooks){const watch=target;offBooks=firestoreApi.subscribeEveningLogbooks(target,value=>{if(open&&club===watch){books=value;render();}},()=>{});}listen();
  }else if(currentEvening!==evening){currentEvening=evening;selected=evening||(window.KCDisplayAdmin?'Geräte vor dem ersten Abend':'');listen();}else render();
 }
 function show(){open=true;refresh();}
 function hide(){open=false;epoch++;offPages?.();offBooks?.();offPages=null;offBooks=null;club='';pages=[];books=[];}
 function select(value){selected=value;listen();}
 window.KCLogbookApp=Object.freeze({show,hide,refresh,select,filter(){visible=100;render();},more(){visible+=100;render();}});
})();

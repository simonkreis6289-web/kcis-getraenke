(()=>{
 const $=id=>document.getElementById(id);
 let club='',players=null,categories=null,model=null;
 function query(){
  const mode=$('period-mode').value,year=Number(KCBirthdays.today().slice(0,4)),y=mode==='last'?year-1:year;
  return {players,categories,from:mode==='all'?'':mode==='custom'?$('period-from').value:y+'-01-01',to:mode==='all'?'':mode==='custom'?$('period-to').value:y+'-12-31'};
 }
 const icon=(key,label)=>{const k=(key+' '+label).toLowerCase();return /gosse/.test(k)?'💀':/9er|nines/.test(k)?'🎯':/kranz|wreath/.test(k)?'👑':/durch|through/.test(k)?'↪':/anwesen|present/.test(k)?'👥':/pins|würfe|throws/.test(k)?'🎳':/verlierer/.test(k)?'🏅':/betrag|strafe|cents/.test(k)?'💶':'📊';};
 function paintDashboard(value){const button=$('period-dashboard-button');if(!button)return;const state=value||window.KCSharedSync?.server?.dashboardCashView||(typeof cashAccountingView==='undefined'?null:cashAccountingView),active=!!(state?.open&&state.mode==='period');button.setAttribute('aria-pressed',String(active));button.textContent=active?'📺 Dashboard schließen':'📺 Auf Dashboard anzeigen';}
 function render(){
  if(!$('period-output')||!ACTIVE_CLUB)return;paintDashboard();
  if(club!==ACTIVE_CLUB){club=ACTIVE_CLUB;players=null;categories=null;}
  const live=$('current-statistics-summary');if(live&&!$('current-statistics-panel').hidden&&window.KCActivityReports){const report=KCActivityReports.evening({...getFirestoreState()});live.innerHTML='<div class="cash-dashboard-summary">'+report.summary+'</div>'; }
  const q=query();
  $('period-from').disabled=$('period-to').disabled=$('period-mode').value!=='custom';
  if(q.from&&q.to&&q.from>q.to){$('period-output').textContent='Bitte einen gültigen Zeitraum wählen.';return;}
  if(typeof cashHistoryClub==='undefined'||cashHistoryClub!==getClubFirestoreId(ACTIVE_CLUB)){$('period-output').textContent='Archiv wird geladen …';return;}
  model=KCPeriodStats.model(cashHistoryEntries,persons,q);
  for(const [kind,items,selection] of [['players',model.roster.map(r=>[r.id,r.name]),players],['categories',model.columns,categories]]){
   const host=$('period-'+kind);host.replaceChildren();
   for(const [key,label] of items){const l=document.createElement('label'),i=document.createElement('input');i.type='checkbox';i.checked=selection===null||selection.includes(key);i.value=key;i.onchange=()=>{const selected=[...host.querySelectorAll('input:checked')].map(e=>e.value);if(kind==='players')players=selected;else categories=selected;change();};l.className='stats-choice';i.setAttribute('aria-label',label);const content=document.createElement('span');content.className='stats-choice-content';
    if(kind==='players'){const avatar=document.createElement('span');avatar.className='stats-choice-avatar';if(typeof getAvatarHtml==='function')avatar.innerHTML=getAvatarHtml(label,'stats-person-avatar');else avatar.textContent=label.trim().split(/\s+/).map(n=>n[0]).join('').slice(0,2);content.append(avatar);}else{const emoji=document.createElement('span');emoji.className='stats-choice-icon';emoji.textContent=icon(key,label);emoji.setAttribute('aria-hidden','true');content.append(emoji);}
    const name=document.createElement('span');name.textContent=label;content.append(name);l.append(i,content);host.append(l);}
  }
  $('period-output').innerHTML=KCPeriodStats.markup(model);
 }
 let busy=false,dirty=false;
 async function sync(toggle=false){
  if(busy){dirty=true;return;}const current=KCSharedSync?.server?.dashboardCashView||cashAccountingView||{};
  if(!toggle&&!(current.open&&current.mode==='period'))return;
  busy=true;try{const value=await firestoreApi.setCashDashboardView(getClubFirestoreId(ACTIVE_CLUB),{...query(),open:toggle?!(current.open&&current.mode==='period'):true,mode:'period',custom:true,expectedRevision:Number(current.revision)||0,opId:'cash_'+crypto.randomUUID()});cashAccountingView=value;paintDashboard(value);}catch(e){showToast(e.message,'error');}finally{busy=false;if(dirty){dirty=false;sync();}}
 }
 function change(){render();sync();}
 function select(kind,all){if(kind==='players')players=all?null:[];else categories=all?null:[];change();}
 function tab(selected){const key=selected===true?'period':selected===false?'current':selected;if(!['current','period','penalties','throws','games'].includes(key))return;for(const name of ['current','period','penalties','throws','games'])$(name+'-statistics-panel').hidden=name!==key;$('legacy-statistics-controls').hidden=!['penalties','throws','games'].includes(key);for(const b of document.querySelectorAll('[data-stats-tab]'))b.setAttribute('aria-pressed',String(b.dataset.statsTab===key));render();}
 window.KCPeriodApp=Object.freeze({render,change,select,tab,show:()=>sync(true)});
})();

/* App: successful local mutations. TV: confirmed Firebase changes after its initial baseline. */
(()=>{
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const money=c=>(c/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
 let avatarForTV=null;
 let timer=0,frame=0,host=null,scope='',pending=[],seen=new Set(),surface='app',currentRoot=null,observed=null,observedClub='';
 const duration=()=>{const settings=window.KCDashboardLayout?.penaltyBookings(currentRoot?.dashboardSettings?.penaltyBookings)||{appSeconds:5,tvSeconds:5};return settings[surface==='dashboard'?'tvSeconds':'appSeconds']*1000;};
 function dismiss(){clearTimeout(timer);cancelAnimationFrame(frame);if(host){window.KCToastStack?.release(host);host.remove();}}
 function reset(){dismiss();active=false;pending.length=0;seen.clear();scope='';observed=null;observedClub='';currentRoot=null;}
 function row(root,p){
  const amounts=window.KCGameFinePolicy?.tableAmounts(p,root)||{freeCents:0,extrasCents:0};
  return [...(window.KCPenaltyCategories?.ordered(root.STRAFEN||[])||root.STRAFEN||[]).map(s=>({key:s.key,label:s.label,value:Number(p.strafen?.[s.key])||0,cents:(Number(p.strafen?.[s.key])||0)*Math.round((Number(root.strafPrices?.[s.key])||0)*100),count:true})),
   {key:'free',label:'Freie Beträge',value:amounts.freeCents},
   {key:'extras',label:'Extras',value:amounts.extrasCents},
   {key:'total',label:'Gesamt',value:Math.round((Number(p.strafTotal)||0)*100)}];
 }
 function diff(before,after){
  if(!before||!after||before.currentEveningStartedAt!==after.currentEveningStartedAt||before.eveningResetOp!==after.eveningResetOp)return [];
  const changes=[];
  for(const p of after.persons||[]){const old=(before.persons||[]).find(x=>x.name===p.name);if(!old)continue;
   const a=row(before,old),b=row(after,p),columns=b.map((x,i)=>({...x,before:a.find(y=>y.key===x.key)?.value??x.value}));
   if(!columns.some(x=>x.key!=='total'&&x.before!==x.value))continue;
   changes.push({name:p.name,person:p,columns,delta:Math.round(((Number(p.strafTotal)||0)-(Number(old.strafTotal)||0))*100),categories:columns.filter(x=>x.key!=='total'&&x.before!==x.value).map(x=>x.label)});
  }return changes;
 }
 let active=false;
 function showNext(){if(active||!pending.length)return;active=true;show();}
 function show(){
  if(!pending.length)return;clearTimeout(timer);cancelAnimationFrame(frame);const batch=pending.shift(),total=batch.duration;if(!total){dismiss();active=false;showNext();return;}
  host ||= Object.assign(document.createElement('div'),{id:'penalty-booking-toasts',className:'penalty-booking-toasts'});
  host.hidden=false;host.classList.toggle('penalty-booking-tv',surface==='dashboard');
  host.setAttribute('role','status');host.setAttribute('aria-live','polite');host.style.pointerEvents='none';if(!host.isConnected)document.body.append(host);
  const rows=batch.changes,columns=[...new Map(rows.flatMap(r=>r.columns.map(c=>[c.key,c]))).values()];
  host.innerHTML='<article class="penalty-booking-card"><div class="penalty-booking-table-wrap"><table class="penalty-booking-table" aria-label="Gebuchte Strafen" style="--booking-mobile-rows:'+Math.ceil((columns.length+1)/3)+'"><thead><tr><th scope="col" class="penalty-booking-name">Spieler</th>'+columns.map(c=>'<th scope="col"'+(!c.count?' class="is-money"':'')+'>'+esc(c.label)+'</th>').join('')+'<th scope="col" class="penalty-booking-change">Änderung</th></tr></thead><tbody>'+rows.map(r=>{
   const color=window.KCPlayerColors?.forPerson?.(r.person)||r.person.playerColor||'#4e77a8',safeColor=/^#[0-9a-f]{6}$/i.test(color)?color:'#4e77a8';
   const avatar=typeof getAvatarHtml==='function'?getAvatarHtml(r.name):avatarForTV?.(r.person,r.name)?.outerHTML||'';
   return '<tr data-booking-person="'+esc(r.name)+'" style="--booking-color:'+safeColor+'"><th scope="row" class="penalty-booking-name"><div class="penalty-booking-person">'+avatar+'<strong>'+esc(r.name)+'</strong></div></th>'+columns.map(header=>{
    const c=r.columns.find(x=>x.key===header.key)||{...header,before:0,value:0};
    return '<td data-booking-label="'+esc(c.label)+'" class="'+(c.count?'':'is-money ')+(c.key==='total'?'is-total ':'')+(c.before!==c.value?'is-changed':'')+'"><b data-booking-from="'+c.before+'" data-booking-to="'+c.value+'" data-booking-count="'+!!c.count+'">'+esc(c.count?c.before:money(c.before))+'</b></td>';
   }).join('')+'<td class="penalty-booking-change" data-booking-label="Änderung"><b>'+(r.delta>0?'+':'')+money(r.delta)+'</b><small>'+esc(r.categories.join(', '))+'</small></td></tr>';
  }).join('')+'</tbody></table></div></article>';
  const start=()=>{const started=performance.now(),reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches,card=host.firstElementChild;
  const tick=now=>{const progress=Math.min(1,(now-started)/total),t=Math.max(0,Math.min(1,(progress-.29)/.17)),ease=1-Math.pow(1-t,3);
  const visibility=Math.max(0,Math.min(1,progress/.12,(1-progress)/.12));
  if(card){card.style.opacity=String(visibility);card.style.transform=reduce?'none':'translateY('+((1-visibility)*100)+'%)';}
  for(const el of host.querySelectorAll('[data-booking-to]')){const n=Number(el.dataset.bookingFrom)+(Number(el.dataset.bookingTo)-Number(el.dataset.bookingFrom))*ease;el.textContent=el.dataset.bookingCount==='true'?String(Math.round(n)):money(Math.round(n));}if(progress<1)frame=requestAnimationFrame(tick);};
  if(card){card.style.opacity='0';card.style.transform='translateY(100%)';}
  frame=requestAnimationFrame(tick);timer=setTimeout(()=>{dismiss();active=false;showNext();},total);};
  if(window.KCToastStack)window.KCToastStack.present(host,start,{atBottom:true});else start();
 }
 function committed(before,after){
  try{
  currentRoot=after;
  const nextScope=String(surface==='dashboard'?observedClub:typeof ACTIVE_CLUB==='undefined'?'':ACTIVE_CLUB)+'|'+(after?.currentEveningStartedAt||'');
  if(scope!==nextScope){dismiss();active=false;pending.length=0;seen.clear();scope=nextScope;}
  const token=after?.tabletSequence!==before?.tabletSequence?'tablet:'+after?.tabletSequence:after?.syncOperation?'sync:'+after.syncOperation:'';if(token&&seen.has(token))return;
  const changes=diff(before,after);if(!changes.length)return;
  if(token){seen.add(token);if(seen.size>128)seen.delete(seen.values().next().value);}
  pending.push({changes,duration:duration()});
  showNext();
  }catch(error){console.warn('Buchungsanzeige konnte nicht gezeichnet werden',error);}
 }
 function configure(options={}){surface=options.surface==='dashboard'?'dashboard':'app';avatarForTV=options.avatar||null;}
 function observeDirect(root,club){
  if(!root||surface!=='dashboard')return;
  if(club!==observedClub){reset();observedClub=club;}
  const previous=observed;
  if(previous&&Number(root.tabletSequence||0)<Number(previous.tabletSequence||0))return;
  observed=root;currentRoot=root;
  if(previous)committed(previous,root);
 }
 function observe(root,club){
  if(!root)return;
  if(club!==observedClub){reset();observedClub=club;}
  const previous=observed;
  if(previous&&root.syncProtocol&&Number(root.syncRevision||0)<=Number(previous.syncRevision||0))return;
  observed=root;currentRoot=root;
  if(previous)committed(previous,root);
 }
 window.KCPenaltyBookingToasts=Object.freeze({row,diff,committed,configure,observe,observeDirect,reset});
})();

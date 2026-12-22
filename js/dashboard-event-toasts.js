/* V247: Avatare und neue Dashboard-Meldungen aus bestaetigten Clubdaten. */
(()=>{
 const $=id=>document.getElementById(id);
 const norm=name=>String(name||'').normalize('NFKC').trim().toLocaleLowerCase('de');
 const initial=name=>String(name||'').trim().split(/\s+/).filter(Boolean).map(word=>word[0]).join('').slice(0,2).toUpperCase()||'?';
 const safeImage=value=>/^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(String(value||''))?value:'';
 const people=root=>Array.isArray(root?.persons)?root.persons:[];
 function avatar(root,name){
  const person=people(root).find(p=>norm(p.name)===norm(name)),container=document.createElement('div');
  container.className='kc-toast-avatar';const fallback=document.createElement('span');fallback.className='kc-toast-avatar-initials';fallback.textContent=initial(name);
  container.append(fallback);
  const uploaded=safeImage(person?.avatarData);
  let candidates=[];
  if(uploaded)candidates=[uploaded];
  else if(person&&!person.isGuest&&!person.isDrinksOnly){
   const slug=norm(name).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
   if(slug)candidates=['jpg','jpeg','png','webp'].map(ext=>'bilder/'+slug+'.'+ext);
  }
  if(candidates.length){
   const img=document.createElement('img');img.alt='';img.decoding='async';let index=0;
   img.onload=()=>{fallback.hidden=true;};img.onerror=()=>{if(++index<candidates.length)img.src=candidates[index];else{img.remove();fallback.hidden=false;}};
   img.src=candidates[0];container.insertBefore(img,fallback);
  }
  return container;
 }
 function decorate(box,root,title,detail,person){
  const row=document.createElement('div'),copy=document.createElement('div'),headline=document.createElement('strong'),subtitle=document.createElement('span');
  row.className='kc-toast-person-layout';copy.className='kc-toast-person-text';headline.textContent=title;subtitle.textContent=detail||'';
  copy.append(headline,subtitle);if(person)row.append(avatar(root,person));row.append(copy);box.replaceChildren(row);
 }
 let scope='',initialized=false,snapshot=new Map(),historySeen=new Set(),stationSeen=new Set(),milestoneSeen=new Set(),queue=[],showing=false,activeTimer=null,exitTimer=null;
 const clear=()=>{queue=[];showing=false;if(activeTimer!==null)clearTimeout(activeTimer);if(exitTimer!==null)clearTimeout(exitTimer);activeTimer=null;exitTimer=null;const box=$('dashboard-club-event-toast')||$('app-milestone-toast');if(box){box.hidden=true;box.classList.remove('toast-visible','toast-leaving');window.KCToastStack?.release(box);}};
 function toast(entry){queue.push(entry);if(!showing)next();}
 const defaults={arrival:'#40cf88',departure:'#7ba3ed',round:'#f9ba3e',loser:'#df83e7',teamLoss:'#fc977d',station:'#76d5c2'};
 const colorFor=(kind,root)=>{
  const key=kind==='team-loss'?'teamLoss':kind;
  const supplied=root?.dashboardSettings?.eventToasts?.colors?.[key];
  return /^#[0-9a-f]{6}$/i.test(String(supplied||''))?String(supplied):defaults[key]||'#ffffff';
 };
 const contrast=(hex)=>{
  const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  const y=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
  return y>.179?'#13243d':'#ffffff';
 };
 function next(){
  if(!queue.length){showing=false;return;}showing=true;
  const event=queue.shift(),id=event.app?'app-milestone-toast':'dashboard-club-event-toast';
  const box=$(id)||document.createElement('div');
  const grouped=Array.isArray(event.ranks)&&event.ranks.length>1;
  box.id=id;box.className=(event.app?'app-milestone-toast':'dashboard-throw-popup kc-club-event-toast')+' is-'+event.kind+(grouped?' kc-loser-toast-row':'');box.setAttribute('role','status');box.setAttribute('aria-live','polite');
  const bg=event.color||colorFor(event.kind,event.root);
  const style=event.gradient&&window.KCEveningCounters?.toastStyle(bg,event.gradient);
  box.style.background=style?.background||bg;box.style.borderColor=bg;box.style.color=style?.foreground||contrast(bg);
  if(!box.parentNode)document.body.append(box);
  box.style.left='50%';box.style.width='';box.style.removeProperty('grid-template-columns');
  const stage=document.querySelector('main.dashboard .stage'),bounds=stage?.getBoundingClientRect();
  if(bounds){box.style.left=(bounds.left+bounds.width/2)+'px';box.style.width=Math.max(200,Math.min(bounds.width-24,760))+'px';}
  if(grouped){
   box.style.left='50%';box.style.width='calc(100vw - 32px)';box.style.background='transparent';
   box.style.gridTemplateColumns='repeat('+event.ranks.length+',minmax(0,1fr))';
   box.replaceChildren();
   for(const rank of event.ranks){
    const card=document.createElement('article');card.className='kc-loser-toast-card';card.dataset.loserRank=String(rank.rank);
    card.style.background=bg;card.style.borderColor=bg;
    decorate(card,event.root,rank.title,rank.detail,rank.name);box.append(card);
   }
  }else decorate(box,event.root,event.title,event.detail,event.name);
  box.hidden=true;box.classList.remove('toast-visible','toast-leaving');
  const show=()=>{const total=Math.max(0,Number(event.seconds)||0)*1000,transition=total*.12;box.style.setProperty('--toast-phase-duration',transition+'ms');box.hidden=false;void box.offsetHeight;
  requestAnimationFrame(()=>box.classList.add('toast-visible'));
  activeTimer=setTimeout(()=>{box.classList.remove('toast-visible');box.classList.add('toast-leaving');exitTimer=setTimeout(()=>{box.hidden=true;window.KCToastStack?.release(box);exitTimer=null;next();},transition);},total*.88);
  };
  if(window.KCToastStack)window.KCToastStack.present(box,show);else show();
 }
 const euro=new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'});
 const stationQueue=[];
 let stationActive=null,stationTimer=null,stationBox=null;
 const stationMotionMs=360;
 function positionStation(){
  const active=stationActive;
  if(!active||!stationBox)return;
  const screenWidth=window.innerWidth||document.documentElement.clientWidth||800;
  const screenHeight=window.innerHeight||document.documentElement.clientHeight||600;
  const footer=active.app?null:document.querySelector('main.dashboard .dashboard-footer');
  const footerTop=footer?.getBoundingClientRect().top;
  const bottom=footerTop>24?Math.min(screenHeight,footerTop):screenHeight;
  const preferred=active.app?Math.min(500,Math.max(320,screenWidth*.42)):
   Math.max(screenWidth*.15,active.lines.length>=9?320:180);
  const width=Math.min(screenWidth-16,preferred),height=bottom-16;
  Object.assign(stationBox.style,{left:(screenWidth-width-8)+'px',top:'8px',width:width+'px',height:height+'px'});
  const bounds=width+'|'+height;
  if(active.bounds===bounds||active.leaving)return;
  active.bounds=bounds;
  const firstLine=active.pages?.[active.page]?.[0];
  active.pages=stationPages(active);
  active.page=Math.max(0,active.pages.findIndex(page=>page.includes(firstLine)));
  showStationPage(active);
 }
 function stationPages({list,lines,pageLabel}){
  if(!list)return [[]];
  list.replaceChildren(...lines);
  pageLabel.hidden=true;
  const overflows=()=>list.scrollHeight>list.clientHeight+1;
  if(!overflows())return [lines];

  // Reserve the page counter while measuring, so the final layout fits as well.
  pageLabel.hidden=false;
  pageLabel.textContent='1 / '+lines.length;
  list.replaceChildren();
  const pages=[];
  let page=[];
  for(const line of lines){
   list.append(line);
   if(page.length&&overflows()){
    pages.push(page);
    list.replaceChildren(line);
    page=[];
   }
   page.push(line);
  }
  pages.push(page);
  return pages;
 }
 function showStationPage(active){
  const {list,pageLabel,pages,page,seconds}=active;
  if(list){
   list.replaceChildren(...pages[page]);
   pageLabel.hidden=pages.length===1;
   pageLabel.textContent=(page+1)+' / '+pages.length;
  }
  clearTimeout(stationTimer);
  const displayMs=pages.length===1?seconds*1000:Math.max(2000,seconds*1000/pages.length);
  stationTimer=setTimeout(()=>{
   if(page+1<pages.length){
    active.page++;
    showStationPage(active);
    return;
   }
   active.leaving=true;
   stationBox.classList.remove('station-booking-visible');
   stationTimer=setTimeout(()=>{
    stationBox.remove();
    stationBox=null;
    stationActive=null;
    stationTimer=null;
    showStation();
   },active.motion);
  },displayMs+active.entryMotion);
  active.entryMotion=0;
 }
 function resetStation(){
  stationQueue.length=0;stationActive=null;
  clearTimeout(stationTimer);stationTimer=null;
  stationBox?.remove();stationBox=null;
 }
 function showStation(){
  if(stationActive||!stationQueue.length)return;
  const active=stationQueue.shift();
  const {row,root,app}=active;
  const viewport=document.createElement('div'),card=document.createElement('article'),title=document.createElement('h2');
  stationActive=active;
  stationBox=viewport;
  viewport.id=app?'app-station-booking':'dashboard-station-booking';
  viewport.className='station-booking-viewport'+(app?' station-booking-app':'');
  card.className='station-booking-card';
  card.setAttribute('role','status');
  const start=colorFor('station',root);
  const endValue=root?.dashboardSettings?.eventToasts?.stationGradientEnd;
  const end=/^#[0-9a-f]{6}$/i.test(endValue||'')?endValue:start;
  const mixedContrast=contrast(start)!==contrast(end);
  card.style.background=start;
  if(start!==end){
   const gradient='linear-gradient(135deg, '+start+', '+end+')';
   card.style.backgroundImage=mixedContrast?'linear-gradient(#0009, #0009), '+gradient:gradient;
  }
  card.style.color=mixedContrast?'#ffffff':contrast(start);
  title.textContent=row.kind==='undo'?'KC Theke · Storno':row.kind==='adjust'?'KC Theke · Korrektur':'KC Theke · Gebucht';
  card.append(title);
  if(row.detail){const detail=document.createElement('p');detail.className='station-booking-detail';detail.textContent=row.detail;card.append(detail);}
  active.lines=[];
  if(Array.isArray(row.items)&&row.items.length){
   const list=document.createElement('ul');
   list.className='station-booking-list';
   list.setAttribute('aria-label','Buchungspositionen');
   let total=0,previousName;
   for(const item of row.items){
    const line=document.createElement('li'),details=document.createElement('div'),drink=document.createElement('span'),price=document.createElement('strong');
    const name=document.createElement('b');
    name.textContent=item.name;
    if(item.name===previousName)line.classList.add('station-booking-same-name');
    details.append(name);
    previousName=item.name;
    drink.textContent=item.quantity+' × '+item.drink;details.append(drink);
    price.textContent=euro.format(item.cents/100);total+=item.cents;
    line.append(details,price);
    active.lines.push(line);
   }
   const sum=document.createElement('div'),label=document.createElement('span'),amount=document.createElement('strong');
   const pageLabel=document.createElement('span');
   sum.className='station-booking-total';label.textContent='Gesamt';amount.textContent=euro.format(total/100);
   pageLabel.className='station-booking-page';pageLabel.hidden=true;
   sum.append(label,pageLabel,amount);card.append(list,sum);
   Object.assign(active,{list,pageLabel});
  }else{
   const detail=document.createElement('p');detail.textContent=row.description;card.append(detail);
  }
  active.motion=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches?0:stationMotionMs;
  active.entryMotion=active.motion;
  viewport.append(card);document.body.append(viewport);
  positionStation();
  void card.offsetWidth;
  viewport.classList.add('station-booking-visible');
 }
 function feedStation(root,now,app,firstSnapshot){
  const settings=root.dashboardSettings?.eventToasts||{};
  const stationSeconds=Math.max(0,Math.min(30,Number(app?(settings.stationAppSeconds??5):(settings.stationSeconds??settings.seconds??4))||0));
  const stationEnabled=app?settings.stationApp!==false:settings.station!==false;
  for(const row of Array.isArray(root.stationEvents)?root.stationEvents:[]){
   if(!row.id||row.evening!==root.currentEveningStartedAt||stationSeen.has(row.id))continue;
   stationSeen.add(row.id);
   const at=Date.parse(row.at||'');
   if(!firstSnapshot&&stationEnabled&&stationSeconds>0&&!document.hidden&&row.description&&Number.isFinite(at)&&now-at<=45000&&now-at>=-5000)
    stationQueue.push({row,root,app,seconds:stationSeconds});
  }
  showStation();
 }
 function rankLabel(label){const hit=String(label||'').match(/^\s*([123])\.?\s*verlierer/i);return hit?Number(hit[1]):/erster\s+verlierer/i.test(String(label||''))?1:0;}
 function currentFineRanks(person,root){
  const values=new Map();for(const item of Array.isArray(root?.STRAFEN)?root.STRAFEN:[]){
   const rank=rankLabel(item.label),count=Number(person.strafen?.[item.key]);if(rank&&Number.isFinite(count))values.set(rank,(values.get(rank)||0)+count);
  }return values;
 }
 function identity(entry){return String(entry?.id||entry?.date||entry?.createdAt||'')+'|'+String(entry?.type||'')+'|'+String(entry?.spieltyp||'')+'|'+String(entry?.teamName||'');}
 function makeSnapshot(root){
  const result=new Map();for(const person of people(root))if(person?.name){
   const rounds=new Set((Array.isArray(person.rounds)?person.rounds:[]).map(r=>String(r?.id||r?.createdAt||'')).filter(Boolean));
   result.set(norm(person.name),{name:String(person.name),present:!!person.present,left:!!person.left,rounds,fines:currentFineRanks(person,root)});
  }return result;
 }
 function feed(root,club,now=Date.now(),app=false){
  const nextScope=String(club||'')+'|'+String(root?.currentEveningStartedAt||'');
  if(nextScope!==scope){scope=nextScope;initialized=false;snapshot.clear();historySeen.clear();stationSeen.clear();milestoneSeen.clear();clear();resetStation();}
  if(!root)return;
  const milestones=root.eveningMilestones?.events||[];
  const firstSnapshot=!initialized;
  if(firstSnapshot){
   milestoneSeen=new Set(milestones.map(row=>row.id));
   initialized=true;
  }
  for(const row of milestones){
   if(milestoneSeen.has(row.id))continue;
   milestoneSeen.add(row.id);
   if(!document.hidden&&now-row.at<(Number(row.seconds)||4)*1000&&now-row.at>=-5000){
    const value=row.value??row.pins;
    const metric=window.KCEveningCounters?.categories[row.category]||'Pins';
    const detail=row.detail??(value==null?'':Number(value).toLocaleString('de-DE')+' '+metric);
    toast({kind:'milestone',app,root,title:row.text,detail:[row.name,detail].filter(Boolean).join(' · '),name:row.name,color:row.color,gradient:row.gradient,seconds:row.seconds});
   }
  }
  feedStation(root,now,app,firstSnapshot);
  if(app)return;
  const nextSnapshot=makeSnapshot(root),history=Array.isArray(root.strafenHistory)?root.strafenHistory:[];
  if(firstSnapshot){
   snapshot=nextSnapshot;
   historySeen=new Set(history.map(identity));
   return;
  }
  const settings=root.dashboardSettings?.eventToasts||{};
  const seconds=Math.max(0,Math.min(30,Number(settings.seconds??4)||0));
  const enabled=key=>settings[key]!==false&&seconds>0&&!document.hidden;
  const events=[],ranks=new Map();
  for(const person of people(root)){
   if(!person?.name)continue;
   const prev=snapshot.get(norm(person.name)),cur=nextSnapshot.get(norm(person.name));if(!prev||!cur)continue;
   if(enabled('arrival')&&!prev.present&&cur.present&&!cur.left)events.push({kind:'arrival',title:'👋 Willkommen!',detail:person.name+' ist da!',name:person.name});
   if(enabled('departure')&&((prev.present&&!cur.present)||(prev.present&&!prev.left&&cur.left)))events.push({kind:'departure',title:'👋 Bis bald!',detail:person.name+' ist weg!',name:person.name});
   if(enabled('round')){
    for(const round of Array.isArray(person.rounds)?person.rounds:[]){
     const id=String(round?.id||round?.createdAt||'');if(!id||id.startsWith('station_')||prev.rounds.has(id))continue;
     const created=Date.parse(round.createdAt||'');
     if(!Number.isFinite(created)||now-created>45000||now-created< -5000)continue;
     events.push({kind:'round',title:'🍻 Prost!',detail:person.name+' gibt eine Runde'+(round.reason?' · '+round.reason:''),name:person.name});
    }
   }
   if(enabled('loser'))for(const [rank,count] of cur.fines){
    const increase=count-(prev.fines.get(rank)||0);if(increase>0){
     if(!ranks.has(rank))ranks.set(rank,new Set());ranks.get(rank).add(person.name);
    }
   }
  }
  for(const entry of history){
   const id=identity(entry);if(historySeen.has(id))continue;historySeen.add(id);
   const at=Date.parse(entry.createdAt||entry.date||'');if(!Number.isFinite(at)||now-at>45000||now-at< -5000)continue;
   if(entry.type==='teamspiel_strafe'&&enabled('teamLoss')){
    events.push({kind:'team-loss',title:'🏆 Verliererteam!',detail:(entry.teamName||entry.loser||'Team')+(entry.spieltyp?' · '+entry.spieltyp:''),name:''});
    for(const name of entry.members||[])ranks.get(1)?.delete(name);
   }
   if(enabled('loser')&&Array.isArray(entry.assigned)){
    for(const assigned of entry.assigned){const rank=Number(assigned.rank);if(rank>=1&&rank<=3&&assigned.name){
     if(!ranks.has(rank))ranks.set(rank,new Set());ranks.get(rank).add(assigned.name);
    }}
   }
  }
  const losers=[];
  if(enabled('loser'))for(const rank of [1,2,3]){
   const names=[...(ranks.get(rank)||[])];if(!names.length)continue;
   losers.push({kind:'loser',rank,title:'🏅 '+rank+'. Verlierer!',detail:names.join(' · '),name:names.length===1?names[0]:''});
  }
  if(losers.length>1)events.push({kind:'loser',ranks:losers});else events.push(...losers);
  snapshot=nextSnapshot;
  for(const entry of events)toast({...entry,root,seconds});
 }
 window.addEventListener?.('resize',positionStation);
 window.KCClubToasts=Object.freeze({avatar,decorate,feed,feedApp:(root,club,now)=>feed(root,club,now,true),positionStation,resetStation});
})();

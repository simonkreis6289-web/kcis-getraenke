/* Setup, numbered pin input and house settings for the four club games. */
const clubGameDrafts=new Map();
let swingerIntro=null;
function swingerIntroMarkup(s){
 if(!swingerIntro||swingerIntro.event!==s.history.at(-1)?.id)return '';
 // Rendering a slow tablet or committing a remote throw can take longer
 // than the presentation itself. Start when the browser can paint the cards.
 const intro=swingerIntro;
 if(intro.time===null&&!intro.scheduled){
  intro.scheduled=true;
  requestAnimationFrame(()=>{intro.time=Date.now();});
 }
 const elapsed=intro.time===null?0:Date.now()-intro.time;
 if(elapsed>=3400)return '';
 return '<div class="sw-auto" style="animation-delay:-'+Math.max(0,elapsed)+'ms">Teamauslosung – Runde '+s.round+
  '<div class="sw-grid">'+s.pairs.map((t,i)=>'<article><b>Team '+(i+1)+(t.names.length===1?' · Einzelteam':'')+'</b><div>'+swingerMembers(t.names)+'</div></article>').join('')+'</div></div>';
}
function clubGameDraft(s){
 const key=ACTIVE_CLUB+'|'+s.gameKey,draft=clubGameDrafts.get(key);
 if(draft?.id===s.id&&draft.revision===s.revision)return draft;
 const next={id:s.id,revision:s.revision,selected:[],pairs:[],partner:''};
 if(s.gameKey==='swingerclub'&&s.phase==='pairs')swingerRestore(s,next);
 clubGameDrafts.set(key,next);return next;
}
function swingerAvatar(n){
 const person=persons.find(p=>p.name===n);
 if(!/^data:image\/(png|jpeg|webp);base64,/.test(person?.avatarData||''))return sixAvatar(n);
 return '<span class="kc-avatar-image"><img alt="" src="'+clubGameEscape(person.avatarData)+'"></span><span>'+clubGameEscape(n)+'</span>';
}
function swingerMembers(names,current=''){
 return names.map(n=>'<span class="swinger-member'+(n===current?' is-thrower':'')+'">'+swingerAvatar(n)+'</span>').join('');
}
function swingerAppTeams(s){
 const throwing=s.active&&s.phase!=='pairs',current=window.KCClubGames.current(s);
 return '<section class="swinger-team-board" aria-label="Teams der Runde"><h3>Teams · Runde '+(s.phase==='pairs'?s.round-1:s.round)+'</h3>'+
  '<div class="swinger-team-grid">'+s.pairs.map((team,i)=>{
   const active=throwing&&i===s.index,done=!throwing||i<s.index,used=done?s.config.throws:active?s.pairThrows:0;
   return '<article class="swinger-team'+(active?' is-current':'')+'" data-swinger-team="'+i+'"><div class="swinger-team-top">'+
    '<strong>Team '+(i+1)+(team.names.length===1?' <span class="swinger-solo">1er-Team</span>':'')+
    '</strong><small>'+(active?'Am Wurf':done?'Fertig':i===s.index+1?'Als Nächstes':'Wartet')+'</small></div>'+
    '<div class="swinger-members">'+swingerMembers(team.names,active?current:'')+'</div>'+
    '<div class="swinger-team-foot"><progress aria-label="Würfe erledigt" max="'+s.config.throws+'" value="'+used+'"></progress>'+
    '<b>'+team.points+' Holz</b></div></article>';
  }).join('')+'</div></section>';
}
function swingerAppTurn(s,d,disabled){
 const current=window.KCClubGames.current(s),team=s.pairs[s.index];
 return '<div class="swinger-turn">'+swingerIntroMarkup(s)+'<header><div><small>Team '+(s.index+1)+(team.names.length===1?' · 1er-Team':'')+'</small>'+
  '<strong>'+clubGameEscape(current)+' am Wurf</strong></div><div class="swinger-progress"><span>Runde <b>'+s.round+' / '+s.config.rounds+'</b></span>'+
  '<span>Wurf <b>'+(s.pairThrows+1)+' / '+s.config.throws+'</b></span></div></header>'+
  '<div class="swinger-lane-layout"><div class="swinger-lane"><strong>Gefallene Kegel antippen</strong>'+
  clubGameRack({standing:s.standing,selected:d.selected,buttons:true,disabled:!!disabled})+
  '<span class="swinger-lane-caption">'+s.standing.length+' stehen noch</span></div>'+
  '<div class="swinger-booking"><div class="swinger-member-line">'+swingerMembers(team.names,current)+'</div>'+
  '<p><b>'+team.points+'</b> Holz für das Team</p><div class="swinger-throw-count" aria-live="polite"><strong data-swinger-picked>'+d.selected.length+'</strong> ausgewählt</div>'+
  '<div class="ind-actions"><button type="button" data-club-book-pins class="primary-btn" '+(disabled||!d.selected.length?'disabled':'')+' onclick="clubGameBookPins(\'swingerclub\')">Wurf buchen</button>'+
  '<button type="button" '+disabled+' onclick="indAction(\'swingerclub\',\'throw\',{kind:\'vorbei\'})">Vorbeigeworfen</button><button type="button" '+disabled+' onclick="indAction(\'swingerclub\',\'throw\',{kind:\'miss\'})">0 · Durchgeworfen</button><button type="button" '+disabled+' onclick="indAction(\'swingerclub\',\'throw\',{kind:\'gosse\'})">Gosse</button><button type="button" '+(disabled||s.standing.length!==9?'disabled':'')+' onclick="indRun(\'swingerclub\',\'throw\',{kind:\'kranz\'})">Kranz (8)</button></div></div></div></div>';
}
function swingerAppPairs(s,d,disabled){
 const remaining=s.players.filter(n=>!d.pairs.some(t=>t.names.includes(n)));
 const valid=swingerValid(s,d);
 const button=(action,text,off=false)=>'<button type="button" '+(disabled||off?'disabled':'')+' onclick="'+action+'">'+text+'</button>';
 const pick=n=>'<button type="button" class="sw-pick" aria-pressed="'+(d.partner===n)+'" '+disabled+' onclick="clubGamePairPick('+s.players.indexOf(n)+')">'+swingerAvatar(n)+'</button>';
 const cards=d.pairs.map((t,i)=>'<article><b>Team '+(i+1)+(t.names.length===1&&valid?' · Einzelteam':'')+'</b><div>'+
  t.names.map(n=>'<div>'+pick(n)+(d.edit?button('swingerRemove('+s.players.indexOf(n)+')','Entfernen'):'')+'</div>').join('')+
  (t.names.length<2&&d.edit?button('swingerPlace('+i+')','＋ Platz',!d.partner):'')+'</div></article>').join('');
 return '<section class="swinger-pairing"><header class="swinger-first-choice"><strong>Teams für Runde '+s.round+' / '+s.config.rounds+'</strong><b>'+remaining.length+' nicht zugeordnet</b></header>'+
  '<div class="sw-tools">'+button("swingerChoose('keep')",'🔄 Gleiche Teams behalten')+button("swingerChoose('draw')",'🎲 Teams zufällig auslosen')+
  button("swingerChoose('edit')",'👥 Teams manuell zusammenstellen')+button('clubGameCommitPairs()','▶ Nächste Runde starten',!valid)+'</div>'+
  (d.edit?'<p>Zwei Spieler zum Tauschen antippen oder einen Spieler wählen und auf „＋ Platz“ tippen.</p>':'')+
  (remaining.length?'<div class="sw-free">'+remaining.map(pick).join('')+'</div>':'')+
  '<div class="sw-grid">'+cards+'</div></section>';
}
function clubGameControls(key,s,disabled){
 const g=window.KCClubGames,d=clubGameDraft(s),esc=clubGameEscape;
 if(s.phase==='numbers'){
  const n=g.current(s),ready=g.validTicket(d.selected);
  return '<div class="club-game-choices"><strong>Sechs Glückszahlen für '+esc(n)+'</strong><p>Mindestens eine Zahl je Zehnerblock wählen.</p>'+
   Array.from({length:5},(_,block)=>'<div class="club-lotto-choices" aria-label="'+Math.max(1,block*10)+' bis '+(block*10+9)+'">'+
    Array.from({length:10},(_,i)=>block*10+i).filter(v=>v>0).map(v=>'<button type="button" '+disabled+' aria-pressed="'+d.selected.includes(v)+'" data-lotto-number="'+v+'" onclick="clubGameLottoPick('+v+',this)">'+v+'</button>').join('')+'</div>').join('')+
    '<div class="ind-actions club-lotto-action"><button class="primary-btn" type="button" data-club-ticket-submit '+(disabled||!ready?'disabled':'')+' onclick="clubGameCommitTicket()">Zahlen übernehmen</button>'+
   '<button class="secondary-btn" type="button" data-club-ticket-random '+disabled+' onclick="clubGameRandomTicket()">Zufallszahlen</button>'+
   '<span data-club-ticket-status aria-live="polite">'+clubGameTicketStatus(d.selected)+'</span></div></div>';
 }
 if(['hektik','duell'].includes(key))return '<div class="club-game-choices"><strong>Gefallene Kegel markieren</strong>'+clubGameRack({standing:s.standing,selected:d.selected,buttons:true,disabled:!!disabled})+
 '<div class="ind-actions"><button data-club-book-pins class="primary-btn" '+(disabled||!d.selected.length?'disabled':'')+' onclick="clubGameBookPins(\''+key+'\')">Wurf buchen</button>'+
 '<button '+disabled+' onclick="indRun(\''+key+'\',\'throw\',{kind:\'vorbei\'})">Vorbeigeworfen</button>'+
 '<button '+disabled+' onclick="indRun(\''+key+'\',\'throw\',{kind:\'miss\'})">0 · Durchgeworfen</button>'+
 '<button '+disabled+' onclick="indRun(\''+key+'\',\'throw\',{kind:\'gosse\'})">Gosse</button>'+
 '<button '+(disabled||s.standing.length!==9?'disabled':'')+' onclick="indRun(\''+key+'\',\'throw\',{kind:\'kranz\'})">👑 Kranz (8)</button></div></div>';
 if(key==='swingerclub')return s.phase==='pairs'?swingerAppPairs(s,d,disabled):swingerAppTurn(s,d,disabled);
 if(g.physical(key)){
  const prices=s.config.pinCents;
  return '<div class="club-game-choices"><strong>Gefallene Kegel antippen</strong>'+
   clubGameRack({selected:d.selected,prices,buttons:true,disabled:!!disabled})+
   '<div class="ind-actions"><button type="button" data-club-book-pins class="primary-btn" '+(disabled||!d.selected.length?'disabled':'')+' onclick="clubGameBookPins(\''+key+'\')">Wurf buchen</button>'+
   '<button type="button" '+disabled+' onclick="indAction(\''+key+'\',\'throw\',{kind:\'miss\'})">0 · Durchgeworfen</button><button type="button" '+disabled+' onclick="indAction(\''+key+'\',\'throw\',{kind:\'gosse\'})">Gosse</button>'+
   (key==='tageskurs'?'<button type="button" '+disabled+' onclick="clubGameBookPins(\'tageskurs\',true)">Alle Neune</button><button type="button" '+disabled+' onclick="indRun(\'tageskurs\',\'throw\',{kind:\'kranz\'})">👑 Kranz</button>':'')+'</div></div>';
 }
 return '';
}
function clubGameTicketStatus(selected){
 const missing=selected.length===6&&!window.KCClubGames.validTicket(selected);
 return selected.length+' / 6 ausgewählt'+(missing?' · In jedem Zehnerblock muss mindestens eine Zahl markiert sein.':'');
}
function clubGameLottoPick(n,button){
 const s=indGet('lottokoenig');
 if(!s?.active||s.phase!=='numbers'||indBusy.lottokoenig||indPending.lottokoenig)return;
 const d=clubGameDraft(s),i=d.selected.indexOf(n);
 if(i>=0)d.selected.splice(i,1);
 else if(d.selected.length<6)d.selected.push(n);
 button.setAttribute('aria-pressed',String(d.selected.includes(n)));
 const panel=document.getElementById('tab-lottokoenig');
 panel.querySelector('[data-club-ticket-submit]').disabled=!window.KCClubGames.validTicket(d.selected);
 panel.querySelector('[data-club-ticket-status]').textContent=clubGameTicketStatus(d.selected);
}
function clubGameRandomTicket(){
 const s=indGet('lottokoenig');
 if(!s?.active||s.phase!=='numbers'||indBusy.lottokoenig||indPending.lottokoenig)return;
 const selected=clubGameDraft(s).selected=window.KCClubGames.randomTicket();
 const panel=document.getElementById('tab-lottokoenig');
 for(const button of panel.querySelectorAll('[data-lotto-number]')){
  button.setAttribute('aria-pressed',String(selected.includes(Number(button.dataset.lottoNumber))));
 }
 panel.querySelector('[data-club-ticket-submit]').disabled=false;
 panel.querySelector('[data-club-ticket-status]').textContent=clubGameTicketStatus(selected);
}
function clubGameRandomTickets(){
 const s=indGet('lottokoenig');
 if(!s?.active||s.phase!=='numbers'||indBusy.lottokoenig||indPending.lottokoenig)return;
 const tickets=s.players.map(()=>({numbers:window.KCClubGames.randomTicket()}));
 return indAction('lottokoenig','randomNumbers',{tickets});
}
function clubGameCommitTicket(){
 const s=indGet('lottokoenig');
 if(!s?.active||s.phase!=='numbers')return;
 const numbers=clubGameDraft(s).selected.slice();
 if(!window.KCClubGames.validTicket(numbers))return;
 return indAction('lottokoenig','numbers',{numbers});
}
function swingerValid(s,d){
 try{window.KCClubGames.pairs(s,d.pairs);return true;}catch{return false;}
}
function swingerRestore(s,d){
 d.pairs=s.pairs.map(t=>({names:t.names.slice()}));
 d.storage='kc-swinger-draft:'+ACTIVE_CLUB;
 try{
  const saved=JSON.parse(localStorage.getItem(d.storage));
  if(saved?.id!==s.id||saved.revision!==s.revision)return;
  const names=saved.pairs.flatMap(t=>t.names);
  if(saved.pairs.length===s.pairs.length&&saved.pairs.every(t=>Array.isArray(t.names)&&t.names.length<=2)&&
     names.every(n=>s.players.includes(n))&&names.length===new Set(names).size)
   Object.assign(d,{pairs:saved.pairs,edit:!!saved.edit,drawn:!!saved.drawn});
 }catch{}
}
function swingerRefresh(s,d,animate=false){
 const {id,revision,pairs,edit,drawn}=d;
 try{localStorage.setItem(d.storage,JSON.stringify({id,revision,pairs,edit,drawn}));}catch{}
 // Only indices travel to the local TV. Never put a draft in the outbox.
 window.KCTabletSync?.previewPairs?.({id,revision,animate,drawn:!!drawn,
  teams:swingerValid(s,d)?pairs.map(t=>t.names.map(n=>s.players.indexOf(n))):null});
 renderIndividualGame('swingerclub');
}
function swingerChoose(mode){
 const s=indGet('swingerclub'),d=clubGameDraft(s);
 if(s.phase!=='pairs')return;
 d.partner='';d.edit=mode==='edit';
 if(!d.edit){
  d.drawn=mode==='draw';
  d.pairs=d.drawn?window.KCClubGames.drawPairs(s):s.pairs.map(t=>({names:t.names.slice()}));
 }
 swingerRefresh(s,d,mode==='draw');
}
function clubGamePairPick(index){
 const s=indGet('swingerclub'),d=clubGameDraft(s),name=s.players[index];
 if(!name||s.phase!=='pairs')return;
 d.edit=true;
 if(!d.partner||d.partner===name){
  d.partner=d.partner?'':name;renderIndividualGame('swingerclub');return;
 }
 for(const t of d.pairs)t.names=t.names.map(n=>n===name?d.partner:n===d.partner?name:n);
 d.partner='';swingerRefresh(s,d);
}
function swingerRemove(index){
 const s=indGet('swingerclub'),d=clubGameDraft(s);
 for(const t of d.pairs)t.names=t.names.filter(n=>n!==s.players[index]);
 d.partner=s.players[index];swingerRefresh(s,d);
}
function swingerPlace(index){
 const s=indGet('swingerclub'),d=clubGameDraft(s),team=d.pairs[index];
 if(!d.partner||!team||team.names.length>=2)return;
 for(const t of d.pairs)t.names=t.names.filter(n=>n!==d.partner);
 team.names.push(d.partner);d.partner='';swingerRefresh(s,d);
}
function clubGameCommitPairs(){
 const s=indGet('swingerclub'),d=clubGameDraft(s);
 if(s.phase==='pairs'&&swingerValid(s,d))return indAction('swingerclub','pairs',{pairs:d.pairs,drawn:!!d.drawn});
}
function clubGameTogglePin(n,button){
 const panel=button.closest('[data-game-input]')||button.closest('[data-extra-game]'),key=panel.dataset.gameInput||panel.dataset.extraGame,d=clubGameDraft(indGet(key));
 const i=d.selected.indexOf(n);if(i<0)d.selected.push(n);else d.selected.splice(i,1);
 button.setAttribute('aria-pressed',String(d.selected.includes(n)));button.classList.toggle('is-selected',d.selected.includes(n));
 panel.querySelector('[data-club-book-pins]').disabled=!d.selected.length;
 const counter=panel.querySelector('[data-swinger-picked]');
 if(counter)counter.textContent=String(d.selected.length);
}
function clubGameBookPins(key,all=false){
 return indAction(key,'throw',{kind:'pins',knocked:all?window.KCClubGames.pins.slice():clubGameDraft(indGet(key)).selected.slice()});
}
function updateAbschreibungValuation(select){
 for(const field of select.closest('#game-property-abschreibung').querySelectorAll('[data-abschreibung-valuation]'))
  field.hidden=field.dataset.abschreibungValuation!==select.value;
}
function renderClubGameSettings(){
 const g=window.KCClubGames,rack=document.querySelector('[data-tageskurs-settings-rack]');
 if(rack&&!rack.firstElementChild)rack.innerHTML=clubGameRack();
 for(const key of g.keys){
  const panel=document.getElementById('game-property-'+key);if(!panel||panel.contains(document.activeElement))continue;
  const config=extraConfig(key);
  for(const el of panel.querySelectorAll('[data-abschreibung-self-pin]'))el.checked=g.selfPins(config).includes(Number(el.dataset.abschreibungSelfPin));
  for(const el of panel.querySelectorAll('[data-club-setting]')){
   const field=el.dataset.clubSetting,value=el.dataset.pinIndex===undefined?config[field]:config[field][Number(el.dataset.pinIndex)];
   if(el.type==='checkbox')el.checked=value;else el.value=el.hasAttribute('data-club-cents')?(Number(value)/100).toFixed(2):value;
  }
  if(key==='abschreibung'){
   const select=panel.querySelector('[data-club-setting="valuation"]');
   if(select)updateAbschreibungValuation(select);
  }
 }
}
async function saveClubGameSettings(key){
 if(extraSettingsBusy||!ACTIVE_CLUB)return false;
 const g=window.KCClubGames,panel=document.getElementById('game-property-'+key),config=extraConfig(key);
 for(const el of panel.querySelectorAll('[data-club-setting]')){
  const valuation=el.closest('[data-abschreibung-valuation]')?.dataset.abschreibungValuation;
  if(valuation&&valuation!==config.valuation)continue;
  const field=el.dataset.clubSetting,value=el.type==='checkbox'?el.checked:el.type==='number'?(el.value===''?NaN:el.hasAttribute('data-club-cents')?Math.round(Number(el.value)*100):Number(el.value)):el.value;
  if(el.dataset.pinIndex===undefined)config[field]=value;else config[field][Number(el.dataset.pinIndex)]=value;
 }
 if(key==='abschreibung')config.selfPins=[...panel.querySelectorAll('[data-abschreibung-self-pin]')]
  .filter(el=>el.checked).map(el=>Number(el.dataset.abschreibungSelfPin));
 if(!g.validSettings(key,config)){showToast('Bitte die Werte und Grenzen prüfen.','error');return false;}
 if(key==='swingerclub')delete extraDraft(key).autoPairs;
 const club=ACTIVE_CLUB;extraGameSettings={...extraGameSettings,[key]:config};extraSettingsBusy=true;persistState();
 try{
  const saved=await saveToFirestore(false);
  if(ACTIVE_CLUB===club)showToast(saved?'Für neue Spiele gespeichert.':'Lokal gespeichert. Cloud-Abgleich ausstehend.',saved?'success':'error');
  return saved;
 }catch(error){if(ACTIVE_CLUB===club)showToast('Cloud-Abgleich fehlgeschlagen: '+error.message,'error');return false;}
 finally{extraSettingsBusy=false;}
}

/* Gemeinsame kompakte Startansicht: alle aktiven Kegler, optionales Umordnen, Teams pro Spiel. */
const GAME_SETUP_KEYS=['tannenbaum','darts','lotterie','tiberius','mensch','plusminus','haushoch','haustief','sichern','fuchsjagd','tor','sechstage','blackjack','gluecksspirale','siebener','hindernis','bergundtal','ballermann','lattenzaun','guterschnitt','parteienspiel','dreieuro','ebbeflut','hochsprung','poker','pfaelzer','tausend','abschreibung','lottokoenig','tageskurs','swingerclub','hektik','boesesieben','lasvegas','duell','boerse','viergewinnt','tresor','platteputzen','kuhstall','ansagen'];
const gameSetupDrafts=new Map();
function gsEscape(x){return String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function gameSetupPeople(){return getActivePlayersForSoloGame().filter(p=>p.present&&!p.left&&!p.inactive&&!p.isDrinksOnly);}
function gameSetupBaseOrder(){const active=gameSetupPeople().map(p=>p.name),seats=typeof getGlobalSeatOrder==='function'?getGlobalSeatOrder():active;return [...new Set([...seats.filter(n=>active.includes(n)),...active])];}
function gameSetupSideGame(key){return window.KCExpansionGames?.isSide(key)===true;}
function gameSetupDraft(key){
 const stamp=String(ACTIVE_CLUB)+'|'+String(typeof currentEveningStartedAt==='undefined'?'':currentEveningStartedAt)+'|'+key,names=gameSetupBaseOrder();
 if(!gameSetupDrafts.has(stamp))gameSetupDrafts.set(stamp,{names,editing:false,teams:null,roster:names.slice().sort().join('\u0000'),fox:''});
 const d=gameSetupDrafts.get(stamp),roster=names.slice().sort().join('\u0000');
 if(d.roster!==roster){d.teams=null;d.roster=roster;}
 const available=gameSetupSideGame(key)?names.filter(n=>seatingOrder?.slice(0,16).includes(n)):key==='lasvegas'?names.filter(n=>!(d.excluded||[]).includes(n)):names;
 d.names=d.editing?[...d.names.filter(n=>available.includes(n)),...available.filter(n=>!d.names.includes(n))]:available;
 return d;
}
function gameSetupNames(key){return gameSetupDraft(key).names.slice();}
function gameSetupState(key){
 if(typeof tableGameGet==='function'&&['blackjack','gluecksspirale'].includes(key))return tableGameGet(key);
 if(typeof indGet==='function'&&['bergundtal','ballermann','lattenzaun','guterschnitt','parteienspiel','dreieuro','ebbeflut','hochsprung','poker','pfaelzer','tausend','abschreibung','lottokoenig','tageskurs','swingerclub','hektik','boesesieben','lasvegas','duell','boerse','viergewinnt','tresor','platteputzen','kuhstall','ansagen'].includes(key))return indGet(key);
 if(typeof indGet==='function'&&['siebener','hindernis'].includes(key))return indGet(key);
 const state={tannenbaum:typeof tannenbaumState==='undefined'?null:tannenbaumState,darts:typeof dartsState==='undefined'?null:dartsState,lotterie:typeof lotterieState==='undefined'?null:lotterieState,tiberius:typeof tiberiusState==='undefined'?null:tiberiusState,mensch:typeof menschState==='undefined'?null:menschState,plusminus:typeof plusminusState==='undefined'?null:plusminusState,haushoch:typeof haushochState==='undefined'?null:haushochState,haustief:typeof haustiefState==='undefined'?null:haustiefState,sichern:typeof sichernState==='undefined'?null:sichernState,fuchsjagd:typeof fuchsjagdState==='undefined'?null:fuchsjagdState,tor:typeof torState==='undefined'?null:torState,sechstage:typeof sechstageState==='undefined'?null:sechstageState};return state[key];
}
function gameSetupMode(key){if(gameSetupSideGame(key))return 'teams';if(key==='platteputzen')return gameSetupDraft(key).plateMode||(typeof extraConfig==='function'?extraConfig(key).mode:'solo');return ['sechstage','gluecksspirale','swingerclub','lasvegas','duell','tresor'].includes(key)?'pairs':['tannenbaum','darts','tor','ballermann','parteienspiel','viergewinnt'].includes(key)||key==='sichern'&&document.getElementById('sichern-mode')?.value==='team'?'teams':'solo';}
function gameSetupLocked(key){const s=gameSetupState(key);return !!(s?.active||s?.id||key==='tannenbaum'&&s?.history?.length);}
function gameSetupTeams(key){
 const d=gameSetupDraft(key),names=d.names,mode=gameSetupMode(key);
 if(mode!=='pairs'){
  if(gameSetupSideGame(key))return KCExpansionGames.seatSides(seatingOrder,names);
  const people=new Map(gameSetupPeople().map(p=>[p.name,p]));
  return ['T1','T2'].map(team=>names.filter(n=>people.get(n)?.tisch===team));
 }
 if(d.teams&&d.teams.flat().length===names.length&&d.teams.flat().every(n=>names.includes(n))&&new Set(d.teams.flat()).size===names.length)return d.teams.map(t=>t.slice());
 d.teams=Array.from({length:Math.ceil(names.length/2)},(_,i)=>names.slice(i*2,i*2+2));
 return d.teams.map(t=>t.slice());
}
/* Selecting an occupied slot swaps players, so no one can be lost or duplicated. */
function gameSetupSwapPlayer(key,team,slot,nameIndex){
 if(gameSetupLocked(key)||gameSetupMode(key)!=='pairs')return;
 const d=gameSetupDraft(key),teams=gameSetupTeams(key),name=d.names[nameIndex],old=teams[team]?.[slot];
 if(!name||!old||name===old)return;
 const other=teams.findIndex(t=>t.includes(name)),index=teams[other]?.indexOf(name);
 if(other<0||index<0)return;
 teams[team][slot]=name;teams[other][index]=old;d.teams=teams;gameSetupRefresh(key);
}
function gameSetupDuelCards(){
 const d=gameSetupDraft('duell'),cards=(window.KCClubGames?.duelCards||['A','K','D','B','10','9','8','7']);
 if(!d.cards||d.cards.length!==cards.length)d.cards=cards.slice();
 return d.cards.slice();
}
function gameSetupSwapCard(team,cardIndex){
 if(gameSetupLocked('duell'))return;
 const d=gameSetupDraft('duell'),cards=gameSetupDuelCards(),other=cards.indexOf((window.KCClubGames?.duelCards||['A','K','D','B','10','9','8','7'])[cardIndex]);
 if(team<0||team>=gameSetupTeams('duell').length||other<0)return;
 [cards[team],cards[other]]=[cards[other],cards[team]];d.cards=cards;gameSetupRefresh('duell');
}
function gameSetupPairPayload(key){
 const cards=key==='duell'?gameSetupDuelCards():null;
 return gameSetupTeams(key).map((names,i)=>cards?{names,card:cards[i]}:{names});
}
function gameSetupGroupError(key){
 const teams=gameSetupTeams(key),assigned=new Set(teams.flat()),missing=gameSetupNames(key).filter(n=>!assigned.has(n));
 if(missing.length)return 'Bitte zuerst unter „Gruppen“ zuordnen: '+missing.join(', ');
 if(teams.some(team=>!team.length))return gameSetupSideGame(key)?'Bitte beide Seiten der Sitzordnung mit anwesenden Keglern besetzen.':'Bitte unter „Gruppen“ beide Mannschaften besetzen.';
 return '';
}
function gameSetupCheckGroups(key){const error=gameSetupGroupError(key);if(error)showToast(error,'error');return !error;}
function gameSetupTeamMap(key){const teams=gameSetupTeams(key);return {T1:teams[0]||[],T2:teams[1]||[]};}
function gameTeamNames(key,team){const s=gameSetupState(key),frozen=s?.participantTeams;if(frozen&&gameSetupLocked(key)&&Array.isArray(frozen[team]))return frozen[team].slice();return gameSetupTeamMap(key)[team]||[];}
function gameSetupRefresh(key){
 if(key==='sechstage'&&typeof renderSechsGame==='function')renderSechsGame();
 else if(['blackjack','gluecksspirale'].includes(key)&&typeof renderTableGame==='function')renderTableGame(key);
 else if(['siebener','hindernis','bergundtal','ballermann','lattenzaun','guterschnitt','parteienspiel','dreieuro','ebbeflut','hochsprung','poker','pfaelzer','tausend','abschreibung','lottokoenig','tageskurs','swingerclub','hektik','boesesieben','lasvegas','duell','boerse','viergewinnt','tresor','platteputzen','kuhstall','ansagen'].includes(key)&&typeof renderIndividualGame==='function')renderIndividualGame(key);
 else{if(typeof renderAll==='function')renderAll();else renderCommonGameSetups();}
}
function gameSetupVegasPlayer(index,checked){if(gameSetupLocked('lasvegas'))return;const name=gameSetupBaseOrder()[index];if(!name)return;const d=gameSetupDraft('lasvegas'),excluded=new Set(d.excluded||[]);if(checked)excluded.delete(name);else excluded.add(name);d.excluded=[...excluded];d.teams=null;gameSetupRefresh('lasvegas');}
function gameSetupToggle(key,checked){if(gameSetupLocked(key))return;const d=gameSetupDraft(key);d.editing=!!checked;if(!checked){d.names=gameSetupBaseOrder();d.teams=null;}gameSetupRefresh(key);}
function gameSetupMove(key,index,delta){
 if(gameSetupLocked(key))return;const d=gameSetupDraft(key),next=index+delta;if(!d.editing||next<0||next>=d.names.length)return;
 [d.names[index],d.names[next]]=[d.names[next],d.names[index]];
 if(gameSetupMode(key)==='pairs')d.teams=Array.from({length:Math.ceil(d.names.length/2)},(_,i)=>d.names.slice(i*2,i*2+2));
 else if(d.teams)d.teams=d.teams.map(t=>d.names.filter(n=>t.includes(n)));
 gameSetupRefresh(key);
}
function gameSetupDrawTeams(key){
 if(gameSetupLocked(key)||gameSetupMode(key)!=='pairs')return;const d=gameSetupDraft(key),names=d.names.slice();for(let i=names.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[names[i],names[j]]=[names[j],names[i]];}
 d.teams=Array.from({length:Math.ceil(names.length/2)},(_,i)=>names.slice(i*2,i*2+2));if(key==='duell'){d.cards=(window.KCClubGames?.duelCards||['A','K','D','B','10','9','8','7']).slice();for(let i=d.cards.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[d.cards[i],d.cards[j]]=[d.cards[j],d.cards[i]];}}gameSetupRefresh(key);if(key==='duell'&&typeof document!=='undefined')for(const card of document.querySelectorAll('#tab-duell .duel-card'))card.classList.add('duel-drawn');
}
function gameSetupAvatar(name){const person=gameSetupPeople().find(p=>p.name===name),initials=name.trim().split(/\s+/).map(s=>s[0]||'').join('').slice(0,2).toUpperCase(),file=name.toLocaleLowerCase('de-DE').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9-]/g,'');return '<span class="gs-avatar" aria-hidden="true"><span>'+gsEscape(initials)+'</span>'+(!person?.isGuest?'<img alt="" src="'+gsEscape(person?.avatarData||'bilder/'+file+'.jpg')+'" onerror="this.remove()">':'')+'</span>';}
function gameSetupFox(index){if(gameSetupLocked('fuchsjagd'))return;gameSetupDraft('fuchsjagd').fox=gameSetupNames('fuchsjagd')[index]||'';gameSetupRefresh('fuchsjagd');}
function gameSetupMarkup(key,{busy=false}={}){
 if(gameSetupLocked(key))return '';
 const d=gameSetupDraft(key),names=d.names,locked=gameSetupLocked(key)||busy,mode=gameSetupMode(key),disabled=locked?'disabled':'';
 const chip=(n,i,controls=false)=>'<div class="gs-chip"><small class="gs-place">'+(i+1)+'</small>'+gameSetupAvatar(n)+'<span class="gs-name" title="'+gsEscape(n)+'">'+gsEscape(n)+'</span>'+(controls?'<span class="gs-moves"><button type="button" '+(locked||i===0?'disabled':'')+' aria-label="'+gsEscape(n)+' nach vorne" onclick="gameSetupMove(\''+key+'\','+i+',-1)">↑</button><button type="button" '+(locked||i===names.length-1?'disabled':'')+' aria-label="'+gsEscape(n)+' nach hinten" onclick="gameSetupMove(\''+key+'\','+i+',1)">↓</button></span>':'')+'</div>';
 let html='<section class="gs-setup" data-game-setup="'+key+'"><div class="gs-heading"><strong>🪑 Sitzreihenfolge</strong><small>'+(key==='lasvegas'||gameSetupSideGame(key)?'':'Alle ')+names.length+' '+(gameSetupSideGame(key)?'anwesende Kegler mit Sitzplatz spielen mit':key==='lasvegas'?'Kegler spielen mit':'aktiven Kegler spielen mit')+'</small></div><label class="gs-edit"><input type="checkbox" '+(d.editing?'checked ':'')+disabled+' onchange="gameSetupToggle(\''+key+'\',this.checked)"> Reihenfolge ändern</label><div class="gs-order">'+names.map((n,i)=>chip(n,i,d.editing&&!locked)).join('')+'</div>';
 if(key==='lasvegas'){html+='<div class="stats-filter-card gs-vegas-players"><strong>Teilnehmer für Las Vegas</strong><div>'+gameSetupBaseOrder().map((n,i)=>'<label><input type="checkbox" '+(names.includes(n)?'checked ':'')+disabled+' onchange="gameSetupVegasPlayer('+i+',this.checked)"> '+gsEscape(n)+'</label>').join('')+'</div>'+(names.length%2?'<p class="gs-group-warning">Bei ungerader Teilnehmerzahl spielt eine Person allein im Einzelteam.</p>':'')+'</div>';}
 if(mode!=='solo'){
  const s=gameSetupState(key),frozen=s?.participantTeams,teams=locked&&s?.teams&&['sechstage','gluecksspirale'].includes(key)?s.teams.map(t=>t.players):locked&&s?.teams&&['sichern','tor'].includes(key)?[s.teams.T1||[],s.teams.T2||[]]:locked&&frozen?[frozen.T1,frozen.T2]:gameSetupTeams(key);
  const cards=key==='duell'?gameSetupDuelCards():null;
  const member=(n,i,j)=>mode==='pairs'?'<label class="gs-pair-slot">'+(cards?'<span class="duel-card '+(j?'black':'red')+'">'+(j?'♠':'♥')+cards[i]+'</span>':'')+gameSetupAvatar(n)+'<select aria-label="'+gsEscape((cards?(j?'Schwarz':'Rot'):'Spieler '+(j+1))+' · Team '+(i+1))+'" '+disabled+' onchange="gameSetupSwapPlayer(\''+key+'\','+i+','+j+',Number(this.value))">'+names.map((name,k)=>'<option value="'+k+'" '+(n===name?'selected':'')+'>'+gsEscape(name)+'</option>').join('')+'</select></label>':chip(n,names.indexOf(n));
  const cardSelect=i=>'<label class="gs-card-select">Karte <select aria-label="Karte für Duell '+(i+1)+'" '+disabled+' onchange="gameSetupSwapCard('+i+',Number(this.value))">'+(window.KCClubGames?.duelCards||['A','K','D','B','10','9','8','7']).map((card,k)=>'<option value="'+k+'" '+(cards[i]===card?'selected':'')+'>'+card+'</option>').join('')+'</select></label>';
  html+='<div class="gs-team-actions"><strong>'+(mode==='pairs'?'Zweierteams':gameSetupSideGame(key)?'Seite gegen Seite':'Gruppe 1 gegen Gruppe 2')+'</strong>'+(mode==='pairs'?'<button type="button" class="secondary-btn" '+(locked||names.length<2?'disabled':'')+' onclick="gameSetupDrawTeams(\''+key+'\')">'+(key==='duell'?'🃏 Karten auslosen':'🎲 Teams auslosen')+'</button>':gameSetupSideGame(key)?'<small>Plätze 1–8 links · 9–16 rechts</small>':'<small>Einteilung aus „Gruppen“</small>')+'</div>'+(mode==='pairs'?'<p class="gs-pair-hint">Spieler direkt auswählen, um Partner zu tauschen. '+(cards?'Kartenwert und rote/schwarze Position sind frei zuordenbar.':'')+'</p>':'')+'<div class="gs-teams">'+teams.map((team,i)=>'<div class="gs-team"><strong>'+(mode==='pairs'?(cards?'Duell '+cards[i]:'Team '+(i+1))+(team.length===1?' · Einzelteam':''):(typeof getGroupLabel==='function'?gsEscape(getGroupLabel(i===0?'T1':'T2')):'Team '+(i+1)))+'</strong>'+(cards?cardSelect(i):'')+'<div class="gs-order">'+team.map((n,j)=>member(n,i,j)).join('')+'</div></div>').join('')+'</div>';
  if(mode==='teams'){const error=gameSetupGroupError(key);if(error)html+='<p class="gs-group-warning" role="status">'+gsEscape(error)+'</p>';}
 }
 if(key==='fuchsjagd')html+='<div class="gs-role"><strong>🦊 Alle werden nacheinander Fuchs</strong><p>Der erste Spieler der Wurfreihenfolge beginnt als Fuchs. Danach kommt der Zweite, Dritte usw. Die Reihenfolge kannst du oben ändern.</p></div>';
 return html+'</section>';
}
function renderCommonGameSetups(){
 if(renderCommonGameSetups.batchDepth)return;
 for(const key of GAME_SETUP_KEYS){
  const hidden=gameSetupLocked(key),box=document.getElementById('common-setup-'+key)||document.getElementById(key+'-order-editor');
  if(box){box.hidden=hidden;box.classList.toggle('hidden',hidden);box.innerHTML=hidden?'':gameSetupMarkup(key);}
  const panel=document.querySelector('[data-game-start-panel="'+key+'"]');if(panel){panel.hidden=hidden;panel.classList.toggle('hidden',hidden);}
 }
}
function startTannenbaumSetup(){if(!gameSetupCheckGroups('tannenbaum'))return;if(tannenbaumState?.history?.length&&!confirm('Neuen Tannenbaum starten? Bisherige Würfe werden zurückgesetzt.'))return;tannenbaumState=createTannenbaumState();tannenbaumState.participantTeams=gameSetupTeamMap('tannenbaum');tannenbaumState.active=true;tannenbaumState.startedAt=new Date().toISOString();dashboardActiveGame='tannenbaum';renderAll();persistState();}
let gamePropertySelected='hindernis';
function showGamePropertyCategory(kind){
 const model=window.KCGameOverview;if(kind==='general')return showGameProperty('general');const first=model?.gamesIn(kind).find(g=>document.querySelector('[data-game-property="'+g.key+'"]'));if(first)showGameProperty(first.key);
}
function renderGamePropertyTabs(){
 const tabs=document.getElementById('game-properties-tabs');if(!tabs)return;
 const panels=[...document.querySelectorAll('[data-game-property]')];if(!panels.some(p=>p.dataset.gameProperty===gamePropertySelected))gamePropertySelected=panels[0]?.dataset.gameProperty||'';
 const model=window.KCGameOverview,kind=gamePropertySelected==='general'?'general':model?.category(gamePropertySelected)||'solo';
 for(const panel of panels){
  const key=panel.dataset.gameProperty;
  panel.hidden=key!==gamePropertySelected;panel.setAttribute('tabindex','0');panel.setAttribute('aria-labelledby','game-property-select');
  if(!GAME_SETUP_KEYS.includes(key)||panel.querySelector('[data-game-settings-back]'))continue;
  const back=document.createElement('button');
  back.type='button';back.className='secondary-btn game-settings-back';back.dataset.gameSettingsBack=key;
  back.textContent='← Zurück zum Spielstart';
  back.onclick=()=>returnToGameStart(key);
  const title=panel.querySelector(':scope > header,:scope > h3');
  if(title)title.after(back);else panel.prepend(back);
 }
 for(const button of tabs.querySelectorAll('[data-game-property-tab]')){const selected=button.dataset.gamePropertyTab===gamePropertySelected;button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;}
 let nav=document.getElementById('game-settings-categories');if(!nav){nav=document.createElement('nav');nav.id='game-settings-categories';nav.className='kc-admin-tabs game-category-tabs';nav.setAttribute('aria-label','Kategorie der Spieleinstellungen');tabs.prepend(nav);}
 nav.replaceChildren();for(const cat of [{key:'general',icon:'⚙️',title:'Allgemein'},...(model?.categories||[])]){const button=document.createElement('button');button.type='button';button.className='kc-admin-tab'+(kind===cat.key?' active':'');button.setAttribute('aria-pressed',String(kind===cat.key));button.textContent=cat.icon+' '+cat.title;button.onclick=()=>showGamePropertyCategory(cat.key);nav.append(button);}
 let label=tabs.querySelector('.game-settings-select');if(!label){label=document.createElement('label');label.className='game-settings-select';label.textContent='Einstellungen für';const select=document.createElement('select');select.id='game-property-select';select.setAttribute('aria-label','Spiel für Einstellungen auswählen');select.onchange=()=>showGameProperty(select.value);label.append(select);tabs.append(label);tabs.removeAttribute('role');}
 label.hidden=kind==='general';const select=label.querySelector('select');select.innerHTML=[...tabs.querySelectorAll('[data-game-property-tab]')].filter(button=>button.dataset.gamePropertyTab!=='general'&&(!model||model.category(button.dataset.gamePropertyTab)===kind)).map(button=>'<option value="'+gsEscape(button.dataset.gamePropertyTab)+'">'+gsEscape(button.textContent.trim())+'</option>').join('');select.value=gamePropertySelected;
}
function showGameProperty(key,focus=false){if(!document.querySelector('[data-game-property="'+key+'"]'))return;gamePropertySelected=key;renderGamePropertyTabs();if(focus){const target=window.KCGameOverview?document.getElementById('game-property-select'):document.querySelector('[data-game-property-tab="'+key+'"]');target?.focus();target?.scrollIntoView?.({block:'nearest',inline:'nearest'});}}
function openGameSettings(key){
 const panel=document.getElementById('game-property-'+key);
 if(!panel)return;
 showSideTab('spiele','spiele-einstellungen');
 showGameProperty(key);
 panel.scrollIntoView?.({block:'start',behavior:'auto'});
 panel.querySelector('[data-game-settings-back]')?.focus({preventScroll:true});
}
function returnToGameStart(key){
 showSideTab('spiele',key);
 const panel=document.getElementById('tab-'+key);
 panel?.scrollIntoView?.({block:'start',behavior:'auto'});
 if(!window.KCStartReview?.resume(key))panel?.querySelector('[data-game-settings-link]:not([hidden])')?.focus({preventScroll:true});
}
function gamePropertyKeydown(event){
 const buttons=[...document.querySelectorAll('#game-properties-tabs [data-game-property-tab]')],index=buttons.indexOf(document.activeElement);if(index<0)return;
 const next=event.key==='ArrowRight'?(index+1)%buttons.length:event.key==='ArrowLeft'?(index-1+buttons.length)%buttons.length:event.key==='Home'?0:event.key==='End'?buttons.length-1:null;if(next===null)return;event.preventDefault();showGameProperty(buttons[next].dataset.gamePropertyTab,true);
}

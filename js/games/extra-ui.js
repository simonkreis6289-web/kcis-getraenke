function classicGameControls(key,s,disabled){
 if(key==='poker'&&s.phase==='select'){
  const hand=s.hands[KCExtraGames.current(s)];
  return '<div class="poker-exchange"><p class="poker-current-hand">Aktuelle Hand <strong>'+KCRoundGames.pokerHand(hand).label+'</strong></p><strong>Bis zu '+s.config.maxExchange+' Positionen zum Tauschen markieren</strong><div class="poker-cards">'+hand.map((c,i)=>'<label><input type="checkbox" '+disabled+' data-poker-exchange="'+i+'"><span>'+indPokerEscape(pokerCardText(c))+'</span></label>').join('')+'</div><button type="button" '+disabled+' class="primary-btn" onclick="confirmPokerExchange()">✓ Auswahl bestätigen / alle behalten</button></div>';
 }
 if(key==='tausend'&&s.pendingArrange){const seen=new Set();return '<div class="thousand-arrange"><strong>Hunderter · Zehner · Einer wählen</strong><div>'+[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]].map(order=>({order,value:order.map(i=>s.turn[i].pins).join('')})).sort((a,b)=>Number(a.value)-Number(b.value)).map(({order,value})=>{if(seen.has(value))return '';seen.add(value);return '<button type="button" '+disabled+' onclick="indAction(\'tausend\',\'arrange\',{order:['+order.join(',')+']})">'+value+'</button>';}).join('')+'</div></div>';}
 return '';
}
function confirmPokerExchange(){const indices=[...document.querySelectorAll('#tab-poker [data-poker-exchange]:checked')].map(el=>Number(el.dataset.pokerExchange));return indAction('poker','exchange',{indices});}

let extraGameStates={},extraGameSettings={},extraSetup={},extraKranzPending=null,extraSettingsStamp='',extraSettingsBusy=false;
function extraGet(key){return extraGameStates[key]||null;}
function extraSet(key,state){extraGameStates[key]=state;}
function extraSnapshot(){return {...Object.fromEntries(KCExtraGames.keys.map(k=>[k+'State',extraGet(k)])),extraGameSettings};}
function extraRestore(data){extraGameStates=Object.fromEntries(KCExtraGames.keys.map(k=>[k,data[k+'State']||null]));extraGameSettings=data.extraGameSettings||{};extraSetup={};}
function extraConfig(key){const config=KCExtraGames.settings(key,extraGameSettings[key]);if(key==='ansagen'&&window.KCKranzPolicy){const rule=KCKranzPolicy.configured({extraGameSettings},key);config.kranzMode=rule.mode;if(rule.mode==='fixed')config.kranzValue=rule.value;}return key==='abschreibung'?{...config,playToLast:true,lastPlace:2}:config;}
function extraDraft(key){const stamp=ACTIVE_CLUB+'|'+currentEveningStartedAt;return extraSetup[key]?.stamp===stamp?extraSetup[key]:(extraSetup[key]={stamp,startTeam:key==='parteienspiel'?'':'T1',starter:''});}
function extraStart(key){
 if(window.KCExpansionGames?.keys.includes(key))return expansionStart(key);
 const names=indDraft(key).names,d=extraDraft(key);if(key==='lasvegas'&&names.length<2){showToast('Bitte mindestens zwei Spieler auswählen.','error');return;}if(['ballermann','parteienspiel'].includes(key)&&typeof gameSetupCheckGroups==='function'&&!gameSetupCheckGroups(key))return;
 if(key==='parteienspiel'&&!['T1','T2'].includes(d.startTeam))return extraDraw(key);
 return indRun(key,'start',{gameId:'indgame_'+crypto.randomUUID(),players:names,config:key==='swingerclub'?{...extraConfig(key),autoPairs:d.autoPairs??extraConfig(key).autoPairs}:extraConfig(key),startTeam:d.startTeam,starter:names.includes(d.starter)?d.starter:names[0],...(['swingerclub','lasvegas','duell'].includes(key)?{pairs:gameSetupPairPayload(key)}:{})});
}
function extraChooseTeam(team){if(!['T1','T2'].includes(team)||indBusy.ballermann)return;extraDraft('ballermann').startTeam=team;renderIndividualGame('ballermann');}
function extraDraw(key){
 if(indBusy[key]||indPending[key]||indGet(key)?.id)return;if(key==='parteienspiel'&&typeof gameSetupCheckGroups==='function'&&!gameSetupCheckGroups(key))return;const club=ACTIVE_CLUB,stamp=currentEveningStartedAt,d=extraDraft(key),names=indDraft(key).names;
 const teams=['T1','T2'].map(t=>typeof getGroupLabel==='function'?getGroupLabel(t):t);
 if(typeof openSoloStartDraw!=='function')return;
 openSoloStartDraw({kind:['ballermann','parteienspiel'].includes(key)?'team':'player',subtitle:['ballermann','parteienspiel'].includes(key)?'Welche Seite beginnt?':'Wer beginnt?',players:['ballermann','parteienspiel'].includes(key)?teams:names,title:key==='parteienspiel'?'⚖️ Startseite':key==='ballermann'?'🏖️ Startmannschaft':'🎲 Startspieler',onConfirm:winner=>{
  if(ACTIVE_CLUB!==club||currentEveningStartedAt!==stamp||indGet(key)?.id||indBusy[key]||indPending[key])return;
  const choices=['ballermann','parteienspiel'].includes(key)?teams:indDraft(key).names;
  if(!choices.includes(winner)){showToast('Teilnehmer geändert. Bitte erneut auslosen.','error');return;}
  if(['ballermann','parteienspiel'].includes(key))d.startTeam=teams.indexOf(winner)===0?'T1':'T2';else d.starter=winner;
  return extraStart(key);
 }});
}
function extraThrow(key,kind,pins){
 const s=indGet(key);if(!s?.active||indPending[key]||indBusy[key])return;
 if(kind==='kranz'&&!window.KCKranzUI&&s.config.kranzMode==='choose'){extraKranzPending={key,id:s.id,revision:s.revision,club:ACTIVE_CLUB};document.getElementById('extra-kranz-modal').classList.remove('hidden');document.getElementById('extra-kranz-choices').innerHTML=[1,2,3,4,5,6,7,8,9,12].map(value=>'<button type="button" class="kranz-value-btn'+([8,12].includes(value)?' kranz-value-featured':'')+'" onclick="extraChooseKranz('+value+')" aria-label="Kranz mit '+value+' Holz werten"><strong>'+value+'</strong><span>Holz</span></button>').join('');return;}
 return indAction(key,'throw',{kind,...(kind==='pins'?{pins}:{})});
}
function extraCancelKranz(){extraKranzPending=null;document.getElementById('extra-kranz-modal')?.classList.add('hidden');}
function extraChooseKranz(value){const p=extraKranzPending;extraCancelKranz();if(!p)return;const s=indGet(p.key);if(ACTIVE_CLUB!==p.club||s.id!==p.id||s.revision!==p.revision){showToast('Spielstand geändert. Kranz erneut wählen.','error');return;}return indAction(p.key,'throw',{kind:'kranz',kranzValue:value});}
let abschreibungAppPlayback=null,abschreibungAppCounters=null;
function renderExtraGame(key){
 if(window.KCExpansionGames?.keys.includes(key))return renderExpansionGame(key);
 const setup=document.getElementById(key+'-setup'),box=document.getElementById(key+'-board');if(!setup||!box)return;const g=KCExtraGames,s=indGet(key),busy=!!(indBusy[key]||indPending[key]),disabled=busy?'disabled':'',d=extraDraft(key),config=extraConfig(key),label=t=>typeof getGroupLabel==='function'?getGroupLabel(t):t;
 setup.classList.toggle('hidden',!!s.id);
 const club=window.KCClubGames?.keys.includes(key)?window.KCClubGames:null;
 if(!s.id){setup.innerHTML=(typeof gameSetupMarkup==='function'?gameSetupMarkup(key,{busy}):'<p>'+indDraft(key).names.map(indEscape).join(' · ')+'</p>')+(key==='ballermann'?'<div class="ind-actions">'+['T1','T2'].map(t=>'<button type="button" '+disabled+' aria-pressed="'+(d.startTeam===t)+'" onclick="extraChooseTeam(\''+t+'\')">'+indEscape(label(t))+' beginnt</button>').join('')+'</div>':'')+(['swingerclub','lasvegas','duell'].includes(key)?'':'<div class="ind-actions"><button type="button" '+disabled+' onclick="extraDraw(\''+key+'\')">🎲 '+(key==='parteienspiel'?'Startseite':key==='ballermann'?'Startmannschaft':'Startspieler')+' auslosen</button></div>')+'<p>'+(club?club.summary(key,key==='swingerclub'?{...config,autoPairs:d.autoPairs??config.autoPairs}:config)+(key==='swingerclub'?'<br>Mindestens drei Kegler. Bei ungerader Anzahl spielt eine Person im Einzelteam.<label class="gs-edit"><input type="checkbox" '+((d.autoPairs??config.autoPairs)?'checked':'')+' onchange="extraDraft(\'swingerclub\').autoPairs=this.checked;renderIndividualGame(\'swingerclub\')"> Teams nach jeder Runde automatisch neu auslosen</label>':key==='lasvegas'?'<br>Mindestens zwei Kegler. Bei ungerader Anzahl spielt eine Person im Einzelteam.':''):window.KCRoundGames?.keys.includes(key)?window.KCRoundGames.summary(key,config):key==='bergundtal'?config.rounds+' Durchgänge · je zwei Würfe · negative Differenzen zählen':key==='ballermann'?extraClockText(config.seconds*1000)+' je Mannschaft · Gruppe 1 gegen Gruppe 2':key==='guterschnitt'?config.targets.length+' Ziele · '+config.targets.join(' → '):config.slats+' Latten · '+indEuro(config.slatCents)+' je Latte · sofortiges Ende beim ersten vollen Zaun'+(config.shuffle?' · Neue Reihenfolge nach jedem Durchgang'+(config.allowRepeat?' · Selbstvergleich möglich':''):''))+(d.starter?' · Start: '+indEscape(d.starter):'')+'</p><button type="button" class="primary-btn" '+(busy||indDraft(key).names.length<2||key==='swingerclub'&&indDraft(key).names.length<3||key==='hochsprung'&&!config.targets.length?'disabled':'')+' onclick="indStart(\''+key+'\')">🎳 Spiel starten</button>';}
 let controls='';
 if(s.active){
  let mayThrow=!s.readyToFinish&&!(key==='poker'&&s.phase==='select'||key==='tausend'&&s.pendingArrange);if(key==='ballermann')mayThrow=s.timer.running&&(g.remaining(s)>0||!s.timer.lastThrowUsed);
  const playControls=club&&(club.physical(key)||s.phase==='numbers')?clubGameControls(key,s,disabled):'';
  controls='<div class="extra-controls">'+playControls+classicGameControls(key,s,disabled);
  if(playControls)mayThrow=false;
  if(key==='ballermann'){
   const expired=s.timer.running&&g.remaining(s)===0;
   if(expired)controls+='<p class="ind-help" data-extra-last-throw>'+(!s.timer.lastThrowUsed?'⏱ Zeit abgelaufen · Jetzt noch den letzten Wurf eingeben.':'Letzter Wurf gebucht · Mannschaft wird abgeschlossen.')+'</p><div class="ind-actions"><button type="button" '+disabled+' onclick="indAction(\'ballermann\',\'expire\')">'+(s.phase===0?'Ohne weiteren Wurf zur nächsten Mannschaft':'Ohne weiteren Wurf abschließen')+'</button></div>';
  }
  if(key==='lasvegas')controls+='<div class="ind-actions"><button type="button" class="primary-btn" '+(busy||s.series.length<2?'disabled':'')+' onclick="indAction(\'lasvegas\',\'secure\')">🔒 Punkte sichern</button></div>';
  if(mayThrow)controls+='<div class="ind-actions ind-pinpad">'+Array.from({length:9},(_,i)=>'<button type="button" '+disabled+' onclick="extraThrow(\''+key+'\',\'pins\','+(i+1)+')">'+(i+1)+'</button>').join('')+['gosse','miss','kranz'].map((kind,i)=>'<button type="button" '+disabled+' onclick="extraThrow(\''+key+'\',\''+kind+'\')">'+[key==='bergundtal'&&s.config.gutterHigh!==undefined?'Gosse ('+(s.turn.length===0?s.config.gutterHigh:s.config.gutterLow)+')':'Gosse','Vorbei',window.KCKranzUI?KCKranzUI.label(key,s):s.config.kranzMode==='choose'?'Kranz (Wert wählen)':key==='guterschnitt'&&s.config.kranzMode==='target'?'Kranz (Ziel '+s.config.targets[s.scores[g.current(s)]]+')':'Kranz ('+s.config.kranzValue+')'][i]+'</button>').join('')+'</div>';
  controls+='<div class="ind-actions"><button type="button" '+(busy||!s.history.length?'disabled':'')+' onclick="indAction(\''+key+'\',\'undo\')">↩ Letzte Aktion zurücknehmen</button>'+(s.readyToFinish?'<button type="button" class="primary-btn" '+disabled+' onclick="indAction(\''+key+'\',\'finish\')">🏁 Spiel abschließen</button>':'')+'</div></div>';
 }else if(s.finished&&['hektik','boesesieben','lasvegas','duell','abschreibung','lattenzaun','guterschnitt',...KCExtraGames.keys.filter(k=>window.KCRoundGames?.keys.includes(k))].includes(key))controls='<div class="extra-controls ind-actions"><button type="button" '+disabled+' onclick="indAction(\''+key+'\',\'undo\')">↩ Letzten Wurf und Abrechnung zurücknehmen</button></div>';
 const p=indPending[key],error=p?.error?'<div class="tg-error">'+indEscape(p.error)+'<button type="button" '+(indBusy[key]?'disabled':'')+' onclick="indRetry(\''+key+'\')">Erneut versuchen</button><button type="button" '+(indBusy[key]?'disabled':'')+' onclick="indReload(\''+key+'\')">Serverstand laden</button></div>':'';
 let abschreibungFrame=null;
 if(key==='abschreibung'&&typeof createAbschreibungTvPlayback==='function'){
  abschreibungAppPlayback||=createAbschreibungTvPlayback();
  const visible=!!box.getClientRects?.().length,reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const pause=(window.KCPlayerRows?.timings(dashboardSettings)?.holdSeconds??1.5)*1000;
  abschreibungFrame=abschreibungAppPlayback(visible?s:null,()=>renderExtraGame('abschreibung'),reduced,pause,true);
 }
 const previousEuro=key==='dreieuro'?box.querySelector('.euro-chart'):null;
 const playerColor=name=>window.KCPlayerColors?.forPerson((typeof persons==='undefined'?[]:persons).find(person=>person.name===name)||{name});
 box.innerHTML=error+renderExtraGameBoard(s,{controls,playerColor,abschreibungFrame,slatColor:key==='lattenzaun'?extraConfig(key).slatColor:undefined})+(s.id?'<button type="button" class="secondary-btn" '+disabled+' onclick="indReset(\''+key+'\')">'+(s.finished?'Neues Spiel vorbereiten':'Spiel abbrechen')+'</button>':'');
 if(key==='abschreibung'&&window.KCPlayerRows&&box.getClientRects?.().length){
  box.dataset.scoreGame=JSON.stringify([ACTIVE_CLUB,currentEveningStartedAt,s.id]);
  abschreibungAppCounters||=KCPlayerRows.createCounters({duration:900,reduced:()=>!!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches});
  abschreibungAppCounters(box);
 }
 if(key==='dreieuro'&&typeof animateEuroChart==='function')animateEuroChart(previousEuro,box.querySelector('.euro-chart'));
}
function updateFenceOptions(config){
 const shuffle=document.getElementById('extra-lattenzaun-shuffle');
 const repeat=document.getElementById('extra-lattenzaun-allowRepeat');
 if(!shuffle||!repeat)return;
 if(config){
  shuffle.checked=config.shuffle===true;
  repeat.checked=config.allowRepeat===true;
 }
 repeat.disabled=!shuffle.checked;
 if(repeat.disabled)repeat.checked=false;
}
function renderExtraSettings(){
 if(typeof renderExpansionSettings==='function')renderExpansionSettings();
 if(typeof renderRoundSettings==='function')renderRoundSettings();
 if(typeof renderClubGameSettings==='function')renderClubGameSettings();
 if(window.KCKranzUI)KCKranzUI.render();
 if(typeof renderRaceKranzSettings==='function')renderRaceKranzSettings();
 const stamp=ACTIVE_CLUB+'|'+JSON.stringify(extraGameSettings);if(stamp===extraSettingsStamp)return;extraSettingsStamp=stamp;
 updateFenceOptions(extraConfig('lattenzaun'));
 if(typeof renderGoodCutSettings==='function')renderGoodCutSettings();for(const key of KCExtraGames.keys){if(key==='guterschnitt'||window.KCRoundGames?.keys.includes(key)||window.KCClubGames?.keys.includes(key))continue;const c=extraConfig(key);for(const field of ['rounds','seconds','slats','slatCents','kranzValue','gutterHigh','gutterLow','slatColor']){const el=document.getElementById('extra-'+key+'-'+field);if(el)el.value=field==='slatCents'?(c[field]/100).toFixed(2):c[field];}const mode=document.getElementById('extra-'+key+'-kranzMode');if(mode)mode.value=c.kranzMode==='choose'?'choose':[8,12].includes(c.kranzValue)?String(c.kranzValue):'custom';extraKranzMode(key);}
}
function extraKranzMode(key){const el=document.getElementById('extra-'+key+'-custom');if(el)el.hidden=document.getElementById('extra-'+key+'-kranzMode').value!=='custom';}
async function saveExtraSettings(key){
 if(extraSettingsBusy||!ACTIVE_CLUB)return false;const val=f=>document.getElementById('extra-'+key+'-'+f)?.value,mode=val('kranzMode'),amount=val('slatCents'),c={kranzMode:mode==='choose'?'choose':'fixed',kranzValue:mode==='custom'?Number(val('kranzValue')):mode==='choose'?8:Number(mode),...(key==='bergundtal'?{rounds:Number(val('rounds')),gutterHigh:val('gutterHigh')===''?NaN:Number(val('gutterHigh')),gutterLow:val('gutterLow')===''?NaN:Number(val('gutterLow'))}:key==='ballermann'?{seconds:Number(val('seconds'))}:{slats:Number(val('slats')),slatColor:val('slatColor'),slatCents:/^\d+(?:[.,]\d{1,2})?$/.test(amount)?Math.round(Number(amount.replace(',','.'))*100):-1})};
 if(key==='lattenzaun'){
  c.shuffle=document.getElementById('extra-lattenzaun-shuffle').checked===true;
  c.allowRepeat=c.shuffle&&document.getElementById('extra-lattenzaun-allowRepeat').checked===true;
 }
 if(!['8','12','custom','choose'].includes(mode)||!KCExtraGames.validSettings(key,c)){showToast('Einstellungen prüfen: Durchgänge 1–50, Zeit 1–3600 Sekunden, Latten 1–50, Preis 0–0,20 €, Kranz 1–12, Gosse bei Berg und Tal jeweils 0–12.','error');return false;}
 const club=ACTIVE_CLUB;extraGameSettings={...extraGameSettings,[key]:c};extraSettingsBusy=true;persistState();for(const button of document.querySelectorAll('[data-extra-settings-save]'))button.disabled=true;
 try{const saved=navigator.onLine?await saveToFirestore(false):false;if(ACTIVE_CLUB===club)document.getElementById('extra-'+key+'-status').textContent=saved?(key==='lattenzaun'?'Farbe übernommen. Spielregeln gelten für neue Spiele.':'Für neue Spiele gespeichert.'):'Lokal gespeichert; Cloud-Abgleich ausstehend.';return saved;}catch(error){if(ACTIVE_CLUB===club)document.getElementById('extra-'+key+'-status').textContent='Lokal gespeichert; Cloud-Abgleich fehlgeschlagen.';return false;}finally{extraSettingsBusy=false;for(const button of document.querySelectorAll('[data-extra-settings-save]'))button.disabled=false;renderExtraSettings();if(key==='lattenzaun')renderIndividualGame(key);}
}
function extraTick(){
 const s=typeof indGet==='function'?indGet('ballermann'):null;if(!s?.id)return;const ms=KCExtraGames.remaining(s);for(const clock of document.querySelectorAll('[data-extra-clock]'))if(clock.dataset.extraClock===s.id){clock.querySelector('[data-extra-time]').textContent=extraClockText(ms);clock.classList.toggle('urgent',s.timer.running&&ms<=10000);clock.querySelector('[data-extra-clock-status]').textContent=s.finished?'Beendet':s.timer.running?(ms>0?'Zeit läuft':s.timer.lastThrowUsed?'Letzter Wurf gebucht':'Zeit abgelaufen · Ein letzter Wurf möglich'):'Bereit · Zeit in der App starten';}
 if(s.active&&s.timer.running&&ms===0&&!s.timer.lastThrowUsed&&!document.querySelector('[data-extra-last-throw]'))renderIndividualGame('ballermann');
 if(s.active&&s.timer.running&&ms===0&&s.timer.lastThrowUsed&&!indBusy.ballermann&&!indPending.ballermann&&navigator.onLine)void indAction('ballermann','expire');
}
setInterval(extraTick,200);window.addEventListener('online',extraTick);document.addEventListener('visibilitychange',extraTick);document.addEventListener('keydown',e=>{if(e.key==='Escape')extraCancelKranz();});

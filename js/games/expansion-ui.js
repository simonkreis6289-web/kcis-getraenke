/* Integrates V355 with existing setup, keypad, pending transactions and settings. */
function expansionStart(key){
 const names=indDraft(key).names,config=extraConfig(key),d=extraDraft(key);
 if(key==='viergewinnt'&&!gameSetupCheckGroups(key))return;
 const pairs=key==='tresor'?gameSetupPairPayload(key):null;
 if(pairs&&pairs.length<2){showToast('Für den Tresor mindestens zwei Teams bilden (ab drei Keglern).','error');return;}
 return indRun(key,'start',{gameId:'indgame_'+crypto.randomUUID(),players:names,config,starter:names.includes(d.starter)?d.starter:names[0],...(key==='viergewinnt'?{teams:gameSetupTeams(key).map(names=>({names}))}:pairs?{pairs}:{})});
}
function expansionStake(percent=null){
 const s=indGet('boerse');if(!s?.active||indBusy.boerse||indPending.boerse)return;
 const range=KCExpansionGames.range(s),input=document.getElementById('exp-stake');
 const stake=percent===null?Number(input?.value.replace(',','.')):Math.max(range.min,Math.min(range.max,Math.round(s.scores[KCExtraGames.current(s)]*percent)/100));
 return indAction('boerse','stake',{stake});
}
function renderExpansionGame(key){
 const g=KCExpansionGames,s=indGet(key)||KCExtraGames.empty(key),setup=document.getElementById(key+'-setup'),box=document.getElementById(key+'-board');if(!setup||!box)return;
 const busy=!!(indBusy[key]||indPending[key]),disabled=busy?'disabled':'',config=extraConfig(key);
 setup.classList.toggle('hidden',!!s.id);
 if(!s.id)setup.innerHTML=gameSetupMarkup(key,{busy})+'<p>'+indEscape(g.summary(key,config))+'</p>'+(key==='boerse'?'<button type="button" class="secondary-btn" '+disabled+' onclick="extraDraw(\'boerse\')">🎲 Startspieler auslosen</button>':'')+'<button type="button" class="primary-btn" '+(busy||indDraft(key).names.length<(key==='tresor'?3:2)?'disabled':'')+' onclick="indStart(\''+key+'\')">🎳 Spiel starten</button>';
 let controls='';
 if(s.active){
  controls='<div class="extra-controls">';
  if(key==='boerse'){
   const {min,max}=g.range(s);controls+='<div class="exp-stake"><label>Einsatz (virtuelle Punkte)<input id="exp-stake" type="number" min="'+min+'" max="'+max+'" step="0.01" value="'+(s.stake??min)+'" '+disabled+'></label><button type="button" class="primary-btn" '+disabled+' onclick="expansionStake()">Einsatz bestätigen</button>'+[10,25,50,75,100].map(n=>'<button type="button" '+disabled+' onclick="expansionStake('+n+')">'+n+' %</button>').join('')+'</div><p>'+(s.stake===null?'Vor dem Wurf Einsatz wählen.':'Bestätigter Einsatz: '+s.stake.toLocaleString('de-DE')+' Punkte.')+'</p>';
  }
  if(key==='viergewinnt'&&s.pending)controls+='<p aria-live="polite">'+s.pending.remaining+' Spielstein'+(s.pending.remaining===1?'':'e')+' im Spielfeld setzen.'+(s.pending.extra?' Danach Zusatzwurf.':'')+'</p>';
  const blocked=busy||key==='boerse'&&s.stake===null||key==='viergewinnt'&&s.pending;
  controls+='<div class="ind-actions ind-pinpad">'+Array.from({length:9},(_,i)=>'<button type="button" '+(blocked?'disabled':'')+' onclick="indAction(\''+key+'\',\'throw\',{kind:\'pins\',pins:'+(i+1)+'})">'+(i+1)+'</button>').join('')+['miss','gosse','kranz'].map((kind,i)=>'<button type="button" '+(blocked?'disabled':'')+' onclick="indAction(\''+key+'\',\'throw\',{kind:\''+kind+'\'})">'+['0 · Durchgeworfen','Gosse','Kranz'][i]+'</button>').join('')+'</div></div>';
 }
 const pending=indPending[key],error=pending?'<div class="ind-sync-error" role="status">Synchronisation '+indEscape(pending.error||'läuft …')+'<button type="button" '+disabled+' onclick="indRetry(\''+key+'\')">Erneut versuchen</button><button type="button" '+disabled+' onclick="indReload(\''+key+'\')">Serverstand laden</button></div>':'';
 box.innerHTML=error+renderExpansionGameBoard(s,{controls,avatar:n=>typeof gameSetupAvatar==='function'?gameSetupAvatar(n):''})+(s.finished?'<button type="button" class="secondary-btn" '+disabled+' onclick="indReset(\''+key+'\')">Neues Spiel vorbereiten</button>':'');
 box.style.setProperty('--exp-motion',(window.KCPlayerRows?.timings?.(typeof dashboardSettings==='undefined'?{}:dashboardSettings)?.moveSeconds??.8)+'s');
 requestAnimationFrame(()=>{if(indGet(key)?.id===s.id&&indGet(key)?.revision===s.revision)animateExpansionBoard(box,s,typeof dashboardSettings==='undefined'?{}:dashboardSettings);});
}
function installExpansionSettings(){
 const grid=document.querySelector('.game-settings-grid'),tabs=document.getElementById('game-properties-tabs');if(!grid||!tabs)return;
 const field=(name,label,min,max,step=1)=>'<label>'+label+'<input type="number" data-exp-setting="'+name+'" min="'+min+'" max="'+max+'" step="'+step+'"></label>';
 const check=(name,label)=>'<label><input type="checkbox" data-exp-setting="'+name+'"> '+label+'</label>';
 const select=(name,label,options)=>'<label>'+label+'<select data-exp-setting="'+name+'">'+options.map(([v,t])=>'<option value="'+v+'">'+t+'</option>').join('')+'</select></label>';
 for(const key of KCExpansionGames.keys){
  if(document.getElementById('game-property-'+key))continue;
  const panel=document.createElement('section');panel.id='game-property-'+key;panel.dataset.gameProperty=key;panel.className='game-settings-card';panel.hidden=true;panel.setAttribute('role','tabpanel');
  let fields='<fieldset><legend>Verliererwertung</legend>'+[1,2,3].map(n=>'<label><input type="checkbox" data-exp-loser="'+n+'"> '+n+'. Verlierer</label>').join('')+'</fieldset><p>Bei klassischer Wertung gelten eure vorhandenen Strafbeträge für 1./2./3. Verlierer. OnTop ist beim Spielstart standardmäßig aus.</p>';
  if(key==='boerse')fields+=field('startCapital','Startkapital (virtuelle Punkte)',.01,1000000,.01)+field('rounds','Runden',1,50)+field('minStake','Mindesteinsatz (Restkapital darunter vollständig einsetzbar)',.01,1000000,.01)+field('maxStake','Maximaler Einsatz (0 = unbegrenzt)',0,1000000,.01)+'<fieldset><legend>Gewinn / Verlust je Einsatz (%)</legend>'+Object.keys(KCExpansionGames.defaults(key).rates).map(k=>field('rate-'+k,({miss:'0 · Durchgeworfen',gosse:'Gosse',kranz:'Kranz'})[k]||k+' Holz',-100,1000,.01)).join('')+'</fieldset><p>Gewinne kommen zusätzlich zum Einsatz hinzu. Punkte werden auf zwei Nachkommastellen gerundet und sind niemals Geldbeträge.</p>';
  else{
   fields+=select('valuation','Spielstrafe',[['rank','Klassische Verliererwertung'],['amount','Fester Betrag je Verlierer'],['drinks','Getränkestrafe über Teamspiel verloren']])+field('penaltyCents','Fester Betrag je Verlierer (€)',0,1000,.01);
   if(key==='viergewinnt')fields+=select('fullColumn','Feste Spalte voll',[['skip','Platzierung verfällt'],['free','Freie Spaltenwahl']])+select('eight','Aktion bei 8',[['free','Ein Stein, freie Spalte'],['none','Kein Stein']])+select('nine','Aktion bei 9',[['free','Ein Stein, freie Spalte'],['none','Kein Stein']])+check('extraNine','Zusatzwurf bei geworfener 9')+field('wreathStones','Freie Spielsteine beim Kranz',0,2)+'<label>Mannschaft 1<input type="color" data-exp-setting="color-0"></label><label>Mannschaft 2<input type="color" data-exp-setting="color-1"></label><p>Eine 9 behält den aktuellen Werfer für den Zusatzwurf. Bei Kranz wird nach jedem einzelnen Stein auf Sieg geprüft.</p>';
   else fields+=field('digits','Codestellen',1,9)+check('commonCode','Alle Teams erhalten denselben Code')+check('nineJoker','9 als Joker')+check('wreathJoker','Kranz als Joker')+select('end','Spielende',[['losers','Weiterspielen bis die Verlierer feststehen'],['winner','Erster Sieger; übrige Teams nach Fortschritt']])+'<p>Zweierteams frei zusammenstellen; bei ungerader Anzahl spielt ein Einzelteam. Codeziffern bleiben sichtbar. Ein Joker öffnet genau eine Stelle.</p>';
  }
  panel.innerHTML='<header><h3>'+KCExpansionGames.icons[key]+' '+KCExpansionGames.titles[key]+'</h3></header><div class="exp-setting-fields">'+fields+'<button type="button" class="primary-btn" onclick="saveExpansionSettings(\''+key+'\')">Einstellungen speichern</button><p data-exp-settings-status role="status"></p></div>';grid.append(panel);
  const button=document.createElement('button');button.type='button';button.dataset.gamePropertyTab=key;button.id='game-property-tab-'+key;button.textContent=KCExpansionGames.icons[key]+' '+KCExpansionGames.titles[key];button.onclick=()=>showGameProperty(key);tabs.append(button);
 }
}
function renderExpansionSettings(){
 installExpansionSettings();
 for(const key of KCExpansionGames.keys){const panel=document.getElementById('game-property-'+key);if(!panel||panel.contains(document.activeElement))continue;const c=extraConfig(key);
  for(const el of panel.querySelectorAll('[data-exp-setting]')){const k=el.dataset.expSetting,value=k.startsWith('rate-')?c.rates[k.slice(5)]:k.startsWith('color-')?c.colors[Number(k.slice(6))]:k==='penaltyCents'?c[k]/100:c[k];if(el.type==='checkbox')el.checked=value===true;else el.value=value;}
  for(const el of panel.querySelectorAll('[data-exp-loser]'))el.checked=c.loserRanks.includes(Number(el.dataset.expLoser));
 }
}
async function saveExpansionSettings(key){
 if(extraSettingsBusy||!ACTIVE_CLUB)return false;
 const panel=document.getElementById('game-property-'+key),config=extraConfig(key);
 for(const el of panel.querySelectorAll('[data-exp-setting]')){const k=el.dataset.expSetting,value=el.type==='checkbox'?el.checked:el.type==='number'?(el.value===''?NaN:Number(el.value)):el.value;if(k.startsWith('rate-'))config.rates[k.slice(5)]=value;else if(k.startsWith('color-'))config.colors[Number(k.slice(6))]=value;else config[k]=k==='penaltyCents'?Math.round(value*100):value;}
 config.loserRanks=[...panel.querySelectorAll('[data-exp-loser]')].filter(el=>el.checked).map(el=>Number(el.dataset.expLoser));
 if(!KCExpansionGames.validSettings(key,config)){showToast('Bitte Werte und Grenzen prüfen. Mannschaftsfarben müssen verschieden sein.','error');return false;}
 const club=ACTIVE_CLUB;extraGameSettings={...extraGameSettings,[key]:config};extraSettingsBusy=true;persistState();
 try{const saved=await saveToFirestore(false);if(ACTIVE_CLUB===club)panel.querySelector('[data-exp-settings-status]').textContent=saved?'Für neue Spiele gespeichert.':'Lokal gespeichert; Cloud-Abgleich ausstehend.';return saved;}
 catch(error){showToast(error.message,'error');return false;}
 finally{extraSettingsBusy=false;renderIndividualGame(key);}
}
installExpansionSettings();

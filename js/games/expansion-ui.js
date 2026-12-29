/* Integrates V355 with existing setup, keypad, pending transactions and settings. */
function expansionStart(key){
 const names=indDraft(key).names,config=extraConfig(key),d=extraDraft(key);
 if(KCExpansionGames.isSide(key)&&!gameSetupCheckGroups(key))return;
 if(key==='platteputzen')config.mode=gameSetupMode(key);
 const pairs=key==='tresor'||key==='platteputzen'&&config.mode==='pairs'?gameSetupPairPayload(key):null;
 if(pairs&&pairs.length<2){showToast('Mindestens zwei Teams bilden (ab drei Keglern).','error');return;}
 return indRun(key,'start',{gameId:'indgame_'+crypto.randomUUID(),players:names,config,...(key==='ansagen'&&window.KCKranzPolicy?{kranzRule:KCKranzPolicy.configured({extraGameSettings},key)}:{}),starter:names.includes(d.starter)?d.starter:names[0],...(pairs?{pairs}:{})});
}
function expansionStake(percent=null){
 const s=indGet('boerse'),g=KCExpansionGames,input=document.getElementById('exp-stake');
 if(!s?.active||indBusy.boerse||indPending.boerse)return;
 const stake=percent===null?g.parseStake(input?.value):g.quickStake(s,percent);
 if(!g.stakeValid(s,stake)){showToast('Bitte einen Einsatz im verfügbaren Bereich eingeben.','error');return;}
 return indAction('boerse','stake',{stake});
}
function expansionStakeInput(s=indGet('boerse')){
 const input=document.getElementById('exp-stake');
 return s?.active&&!indBusy.boerse&&!indPending.boerse&&input&&!input.disabled?input:null;
}
function expansionSelectStake(points){
 const s=indGet('boerse'),input=expansionStakeInput(s);
 if(!input||!KCExpansionGames.stakeValid(s,points))return;
 input.value=points.toLocaleString('de-DE',{useGrouping:false,maximumFractionDigits:2});
 expansionPreviewStock(s,input);
}
function expansionStepStake(step){
 const s=indGet('boerse'),input=expansionStakeInput(s);
 if(!input)return;
 const value=KCExpansionGames.parseStake(input.value),{min,max}=KCExpansionGames.range(s);
 input.value=Math.min(max,Math.max(min,(Number.isFinite(value)?value:min)+step)).toLocaleString('de-DE',{useGrouping:false,maximumFractionDigits:2});
 expansionPreviewStock(s,input);
}
function expansionPointText(n){
 return n.toLocaleString('de-DE',{maximumFractionDigits:2});
}
function expansionSignedPoints(n){
 return (n<0?'−':n>0?'+':'±')+expansionPointText(Math.abs(n));
}
// Read-only preview: match the game's two successive centipoint roundings.
function expansionStockOutcome(capital,stake,rate){
 const round=n=>Math.round((n+Number.EPSILON)*100)/100;
 const delta=round(stake*rate/100),total=round(capital+delta);
 return Number.isFinite(total)&&total>=0&&total<=Number.MAX_SAFE_INTEGER/100?{delta,total}:null;
}
function expansionPreviewStock(s=indGet('boerse'),input=document.getElementById('exp-stake'),board=document.getElementById('boerse-board')){
 const rates=board?.querySelector('.exp-stock-rates');
 if(!s?.active||!rates)return;
 const g=KCExpansionGames,stake=g.parseStake(input?.value),valid=g.stakeValid(s,stake),confirmed=g.stakeValid(s,s.stake)&&s.stake===stake,capital=s.scores[g.current(s)]||0;
 let status=board.querySelector('.stock-preview-status');
 if(!status){status=document.createElement('p');status.className='stock-preview-status';rates.before(status);}
 status.textContent=valid?'Vorschau: '+expansionPointText(stake)+' Punkte Einsatz · '+(confirmed?'bestätigt':g.stakeValid(s,s.stake)?'Eingabe noch nicht bestätigt – gültiger Einsatz: '+expansionPointText(s.stake):'noch nicht bestätigt'):'Vorschau: gültigen Einsatz eingeben';
 for(const cell of rates.querySelectorAll('[data-exp-rate]')){
  let preview=cell.querySelector('.stock-rate-preview');
  if(!preview){preview=document.createElement('small');preview.className='stock-rate-preview';cell.append(preview);}
  const key=cell.dataset.expRate.split(' ')[0],result=valid?expansionStockOutcome(capital,stake,s.config.rates[key]):null;
  preview.textContent=result?expansionSignedPoints(result.delta)+' → '+expansionPointText(result.total):valid?'Punktegrenze':'—';
 }
}
function expansionStockHistory(box,s){
 const table=box.querySelector('.stock-score-table table');
 if(!table||table.querySelector('.stock-round-history'))return;
 const heading=document.createElement('th');heading.textContent='Rundenverlauf';heading.className='stock-history-heading';
 const header=table.querySelector('thead tr');header.insertBefore(heading,header.lastElementChild);
 for(const row of table.querySelectorAll('tbody tr[data-exp-row]')){
  const cell=document.createElement('td');cell.className='stock-round-history';
  const sequence=document.createElement('div');sequence.className='stock-round-sequence';
  const start=document.createElement('strong');start.className='stock-round-start';start.textContent=expansionPointText(s.config.startCapital);start.title='Startkapital';sequence.append(start);
  for(const [index,result] of (s.rows?.[row.dataset.expRow]||[]).entries()){
   const step=document.createElement('span');step.className='stock-round-step';step.title='Runde '+(index+1);
   const arrow=document.createElement('span');arrow.className='stock-round-arrow '+(result.delta>0?'exp-gain':result.delta<0?'exp-loss':'exp-neutral');
   const delta=document.createElement('small');delta.textContent=expansionSignedPoints(result.delta);
   const line=document.createElement('span');line.textContent='⟶';line.setAttribute('aria-hidden','true');arrow.append(delta,line);
   const capital=document.createElement('strong');capital.textContent=expansionPointText(result.capital);
   step.append(arrow,capital);sequence.append(step);
  }
  cell.append(sequence);row.insertBefore(cell,row.lastElementChild);
 }
}
function expansionPlateMode(mode){
 if(gameSetupLocked('platteputzen')||!['solo','pairs'].includes(mode))return;
 gameSetupDraft('platteputzen').plateMode=mode;renderIndividualGame('platteputzen');
}
function expansionAnnounce(){
 return indAction('ansagen','announce',{target:document.getElementById('exp-announcement').valueAsNumber});
}
function expansionStartMarkup(key,config,busy){
 const sides=KCExpansionGames.isSide(key),pairs=key==='tresor'||key==='platteputzen'&&gameSetupMode(key)==='pairs';
 const ready=indDraft(key).names.length>=(pairs?3:2)&&(!sides||!gameSetupGroupError(key));
 return (key==='platteputzen'?'<label>Spielmodus <select onchange="expansionPlateMode(this.value)"><option value="solo" '+(!pairs?'selected':'')+'>Einzelspiel</option><option value="pairs" '+(pairs?'selected':'')+'>Zweierteams</option></select></label>':'')+gameSetupMarkup(key,{busy})+(key==='boerse'?renderStockRates(config):'')+(key==='kuhstall'?'':'<p>'+indEscape(KCExpansionGames.summary(key,config))+'</p>')+(key==='boerse'?'<button type="button" class="secondary-btn" '+(busy?'disabled':'')+' onclick="extraDraw(\'boerse\')">🎲 Startspieler auslosen</button>':'')+'<button type="button" class="primary-btn" '+(busy||!ready?'disabled':'')+' onclick="indStart(\''+key+'\')">🎳 Spiel starten</button>';
}
function renderExpansionGame(key){
 const g=KCExpansionGames,s=indGet(key)||KCExtraGames.empty(key),setup=document.getElementById(key+'-setup'),box=document.getElementById(key+'-board');if(!setup||!box)return;
 const busy=!!(indBusy[key]||indPending[key]),disabled=busy?'disabled':'',config=extraConfig(key);
 setup.classList.toggle('hidden',!!s.id);
 if(!s.id)setup.innerHTML=expansionStartMarkup(key,config,busy);
 let controls='';
 if(s.active){
  controls='<div class="extra-controls">';
  if(key==='boerse'){
   const {min,max}=g.range(s),selected=g.stakeValid(s,s.stake);
   if(max<.01)controls+='<button type="button" '+disabled+' onclick="indAction(\'boerse\',\'retire\')">Werfer ausscheiden lassen</button>';
   else controls+='<div class="exp-stake"><label for="exp-stake">Einsatz (virtuelle Punkte)</label><div class="exp-stake-entry"><button type="button" aria-label="Einsatz um einen Punkt verringern" '+disabled+' onclick="expansionStepStake(-1)">−</button><input id="exp-stake" type="text" inputmode="decimal" oninput="expansionPreviewStock()" value="'+(selected?s.stake:min).toLocaleString('de-DE',{useGrouping:false,maximumFractionDigits:2})+'" '+disabled+'><button type="button" aria-label="Einsatz um einen Punkt erhöhen" '+disabled+' onclick="expansionStepStake(1)">+</button><button type="button" class="primary-btn" '+disabled+' onclick="expansionStake()">Bestätigen</button></div><div class="exp-stake-shortcuts"><div class="exp-stake-choice"><span class="exp-stake-caption">Prozent</span><div class="exp-stake-quick">'+[10,25,50,75,100].map(n=>{const points=g.quickStake(s,n);return '<button type="button" class="secondary-btn" aria-pressed="'+(selected&&s.stake===points)+'" '+(busy||!g.stakeValid(s,points)?'disabled':'')+' onclick="expansionStake('+n+')">'+n+' %</button>';}).join('')+'</div></div><div class="exp-stake-choice"><span class="exp-stake-caption">Feste Punkte</span><div class="exp-stake-fixed">'+[10,25,50,100].map(n=>'<button type="button" class="secondary-btn" '+(busy||!g.stakeValid(s,n)?'disabled':'')+' onclick="expansionSelectStake('+n+')">'+n+'</button>').join('')+'</div></div></div><span class="exp-stake-caption">Einsatz ändern</span><div class="exp-stake-steps">'+[-50,-25,-10,10,25,50].map(n=>'<button type="button" class="secondary-btn" '+disabled+' onclick="expansionStepStake('+n+')">'+(n<0?'−':'+')+Math.abs(n)+'</button>').join('')+'</div></div>';
  }
  const forecast=key==='ansagen'?s.forecasts[g.current(s)]:null;
  if(forecast?.target===null){
   const limit=KCAdditionalGames.forecastLimit(s.config),shortcuts=[9,12,15,18,21,24,27].filter(n=>n<=limit);
   controls+='<div class="exp-announcement"><label>Ansage <input id="exp-announcement" type="number" inputmode="numeric" min="0" max="'+limit+'" step="1" '+disabled+'></label><button type="button" class="primary-btn" '+disabled+' onclick="expansionAnnounce()">Ansage bestätigen</button>'+shortcuts.map(n=>'<button type="button" class="secondary-btn" '+disabled+' onclick="indAction(\'ansagen\',\'announce\',{target:'+n+'})">'+n+'</button>').join('')+'</div>';
  }
  if(key==='viergewinnt'&&s.pending)controls+='<p aria-live="polite">'+s.pending.remaining+' Spielstein'+(s.pending.remaining===1?'':'e')+' im Spielfeld setzen.'+(s.pending.extra?' Danach Zusatzwurf.':'')+'</p>';
  const blocked=busy||key==='boerse'&&!g.stakeValid(s,s.stake)||s.pending||forecast?.target===null;
  controls+='<div class="ind-actions ind-pinpad">'+Array.from({length:9},(_,i)=>'<button type="button" '+(blocked?'disabled':'')+' onclick="indAction(\''+key+'\',\'throw\',{kind:\'pins\',pins:'+(i+1)+'})">'+(i+1)+'</button>').join('')+['miss','gosse','kranz'].map((kind,i)=>'<button type="button" '+(blocked?'disabled':'')+' onclick="indAction(\''+key+'\',\'throw\',{kind:\''+kind+'\'})">'+['0 · Durchgeworfen','Gosse',key==='ansagen'&&window.KCKranzUI?indEscape(KCKranzUI.label(key,s)):'Kranz'][i]+'</button>').join('')+'</div></div>';
 }
 const pending=indPending[key],error=pending?'<div class="ind-sync-error" role="status">Synchronisation '+indEscape(pending.error||'läuft …')+'<button type="button" '+disabled+' onclick="indRetry(\''+key+'\')">Erneut versuchen</button><button type="button" '+disabled+' onclick="indReload(\''+key+'\')">Serverstand laden</button></div>':'';
 box.innerHTML=error+renderExpansionGameBoard(s,{controls,busy,playerColor:n=>window.KCPlayerColors?.forPerson((typeof persons==='undefined'?[]:persons).find(p=>p.name===n)||{name:n}),teamColor:typeof getGroupColor==='function'?getGroupColor:undefined,avatar:n=>typeof gameSetupAvatar==='function'?gameSetupAvatar(n):''})+(s.finished?'<button type="button" class="secondary-btn" '+disabled+' onclick="indReset(\''+key+'\')">Neues Spiel vorbereiten</button>':'');
 if(key==='boerse'){
  expansionStockHistory(box,s);
  if(s.active)expansionPreviewStock(s,box.querySelector('#exp-stake'),box);
 }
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
  const sideGame=KCExpansionGames.isSide(key);
  let fields=sideGame?'<p>Bei klassischer Wertung erhält die unterlegene Mannschaft den 1. Verlierer.</p>':'<fieldset><legend>Verliererwertung</legend>'+[1,2,3].map(n=>'<label><input type="checkbox" data-exp-loser="'+n+'"> '+n+'. Verlierer</label>').join('')+'</fieldset><p>Bei klassischer Wertung gelten eure vorhandenen Strafbeträge für 1./2./3. Verlierer. OnTop ist beim Spielstart standardmäßig aus.</p>';
  if(key==='boerse')fields+=field('startCapital','Startkapital (virtuelle Punkte)',.01,1000000,.01)+field('rounds','Runden',1,50)+field('minStake','Mindesteinsatz',.01,1000000,.01)+field('maxStake','Maximaler Einsatz (0 = unbegrenzt)',0,1000000,.01)+'<fieldset><legend>Gewinn / Verlust je Einsatz (%)</legend>'+Object.keys(KCExpansionGames.defaults(key).rates).map(k=>field('rate-'+k,({miss:'0 · Durchgeworfen',gosse:'Gosse',kranz:'Kranz'})[k]||k+' Holz',-100,1000,.01)).join('')+'</fieldset><p>Gewinne kommen zusätzlich zum Einsatz hinzu. Punkte werden auf zwei Nachkommastellen gerundet und sind niemals Geldbeträge.</p>';
  else if(window.KCAdditionalGames?.keys.includes(key)){
   const labels={ansagen:'Betrag pro Strich',platteputzen:'Betrag pro verbliebener Zahl',kuhstall:'Betrag pro verbliebenem Milchpunkt'};
   const valuations=[['rank','Klassische Verliererwertung'],['unit',labels[key]]];
   if(key==='platteputzen')valuations.push(['value','Betrag pro Punkt der verbleibenden Zahlen']);
   if(key==='kuhstall')valuations.push(['drinks','Getränkestrafe über Teamspiel verloren']);
   const list=(name,label)=>'<label>'+label+'<input type="text" data-exp-setting="'+name+'"></label>';
   fields+=select('valuation','Spielstrafe',valuations)+field('unitCents',key==='platteputzen'?'Betrag pro Zahl / Punkt (€)':labels[key]+' (€)',0,100,.01)+ (key==='kuhstall'?'<p>Bei klassischer Wertung folgt bei Gleichstand ein Stechen. Bei Geldwertung zahlt das Verliererteam gemeinsam die offenen Milchpunkte × Betrag pro Punkt.</p>':key==='platteputzen'?'<p>Bei Wertung nach Zahlenwert werden die offenen Zahlen addiert und mit dem Betrag pro Punkt multipliziert.</p>':'<p>Bei gleicher Strichzahl teilen sich die Spieler denselben Verliererplatz.</p>')+ (key==='ansagen'?'':field('kranzValue','Kranzwertung (z. B. 8 oder 12)',1,99));
   if(key==='kuhstall')fields+=field('cowCount','Kühe',1,6)+list('cowNumbers','Zahlen je Kuh (durch Kommas getrennt)')+field('maxThrows','Würfe pro Mannschaft',1,100)+field('bonus','Bonus je leerer Kuh',0,1000)+check('nineJoker','9 als Joker')+check('wreathJoker','Kranz als Joker');
   else {
    fields+=field('rounds','Runden',1,20)+field('throwsPerRound','Würfe pro Runde',1,6);
    if(key==='ansagen')fields+=select('gutter','Gosse im Spiel',[['0','0 Punkte'],['9','9 Punkte'],['choose','0 oder 9 nach dem Wurf wählen']]);
    else fields+=select('mode','Vorgabe für Spielmodus',[['solo','Einzelspiel'],['pairs','Zweierteams']])+list('startNumbers','Startzahlen (durch Kommas getrennt)')+check('limited','Rundenbegrenzung')+check('wreathJoker','Kranz als Joker')+'<p>Bei einer Gosse eine fehlende Zahl hinzufügen. Wer blank ist, setzt aus. Die laufende Runde wird zu Ende gespielt.</p>';
   }
  }else{
   fields+=select('valuation','Spielstrafe',[['rank','Klassische Verliererwertung'],['amount','Fester Betrag je Verlierer'],['drinks','Getränkestrafe über Teamspiel verloren']])+field('penaltyCents','Fester Betrag je Verlierer (€)',0,1000,.01);
   if(key==='viergewinnt')fields+=select('fullColumn','Feste Spalte voll',[['skip','Platzierung verfällt'],['free','Freie Spaltenwahl']])+select('eight','Aktion bei 8',[['free','Ein Stein, freie Spalte'],['none','Kein Stein']])+select('nine','Aktion bei 9',[['free','Ein Stein, freie Spalte'],['none','Kein Stein']])+check('extraNine','Zusatzwurf bei geworfener 9')+field('wreathStones','Freie Spielsteine beim Kranz',0,2)+'<p>Eine 9 behält den aktuellen Werfer für den Zusatzwurf. Bei Kranz wird nach jedem einzelnen Stein auf Sieg geprüft.</p>';
   else fields+=field('digits','Codestellen',1,9)+'<label>Anzahl unbekannter Zahlen<input type="number" min="0" max="9" value="0" data-vault-count></label><div class="vault-settings-digits" data-vault-slots></div>'+check('showWrongGuesses','Falsch geworfene Zahlen auf dem Dashboard anzeigen')+check('commonCode','Alle Teams erhalten denselben Code')+check('nineJoker','9 als Joker')+check('wreathJoker','Kranz als Joker')+select('end','Spielende',[['losers','Weiterspielen bis die Verlierer feststehen'],['winner','Erster Sieger; übrige Teams nach Fortschritt']])+'<p>Zweierteams frei zusammenstellen; bei ungerader Anzahl spielt ein Einzelteam. Bei unbekannten Stellen haben alle Teams denselben Bereich und dieselbe Zielzahl. Diese Zahl muss jedes Team selbst werfen. Joker gelten für bekannte Stellen.</p>';
  }
  panel.innerHTML='<header><h3>'+KCExpansionGames.icons[key]+' '+KCExpansionGames.titles[key]+'</h3></header><div class="exp-setting-fields">'+fields+'<button type="button" class="primary-btn" onclick="saveExpansionSettings(\''+key+'\')">Einstellungen speichern</button><p data-exp-settings-status role="status"></p></div>';grid.append(panel);
  if(key==='tresor'){
   const count=panel.querySelector('[data-vault-count]'),digits=panel.querySelector('[data-exp-setting="digits"]');
   const refresh=()=>renderVaultSlots(panel,readVaultSlots(panel));
   digits.onchange=refresh;count.onchange=refresh;
  }
  const button=document.createElement('button');button.type='button';button.dataset.gamePropertyTab=key;button.id='game-property-tab-'+key;button.textContent=KCExpansionGames.icons[key]+' '+KCExpansionGames.titles[key];button.onclick=()=>showGameProperty(key);tabs.append(button);
 }
}
function readVaultSlots(panel){
 return Array.from(panel.querySelectorAll('[data-vault-position]'),el=>({
  position:el.querySelector('[name="position"]').valueAsNumber,
  min:el.querySelector('[name="min"]').valueAsNumber,
  max:el.querySelector('[name="max"]').valueAsNumber
 }));
}
function renderVaultSlots(panel,slots,count=panel.querySelector('[data-vault-count]').valueAsNumber){
 const digits=panel.querySelector('[data-exp-setting="digits"]').valueAsNumber;
 const input=panel.querySelector('[data-vault-count]'),limit=Math.max(1,Math.min(9,digits||1));
 const length=Math.max(0,Math.min(limit,Math.trunc(count)||0));
 input.max=limit;input.value=length;
 const positions=Array.from({length:limit},(_,i)=>i+1);
 const used=new Set(slots.slice(0,length).map(slot=>slot.position).filter(position=>positions.includes(position)));
 const field=(name,label,min,max,value)=>'<label>'+label+'<input name="'+name+'" type="number" min="'+min+'" max="'+max+'" value="'+value+'"></label>';
 panel.querySelector('[data-vault-slots]').innerHTML=Array.from({length},(_,i)=>{
  const prior=slots[i],position=positions.includes(prior?.position)?prior.position:positions.find(value=>!used.has(value));
  used.add(position);
  return '<fieldset data-vault-position><legend>Unbekannte Zahl '+(i+1)+'</legend>'+
   field('position','Position',1,limit,position)+field('min','Von',1,9,prior?.min>=1&&prior.min<=9?prior.min:1)+field('max','Bis',1,9,prior?.max>=1&&prior.max<=9?prior.max:9)+'</fieldset>';
 }).join('');
}
function renderExpansionSettings(){
 installExpansionSettings();
 for(const key of KCExpansionGames.keys){const panel=document.getElementById('game-property-'+key);if(!panel||panel.contains(document.activeElement))continue;const c=extraConfig(key);
  for(const el of panel.querySelectorAll('[data-exp-setting]')){const k=el.dataset.expSetting,value=k.startsWith('rate-')?c.rates[k.slice(5)]:['penaltyCents','unitCents'].includes(k)?c[k]/100:c[k];if(el.type==='checkbox')el.checked=value===true;else el.value=value;}
  if(key==='tresor')renderVaultSlots(panel,c.unknownDigits||[],c.unknownDigits?.length||0);
  for(const el of panel.querySelectorAll('[data-exp-loser]'))el.checked=c.loserRanks.includes(Number(el.dataset.expLoser));
 }
}
async function saveExpansionSettings(key){
 if(extraSettingsBusy||!ACTIVE_CLUB)return false;
 const panel=document.getElementById('game-property-'+key),config=extraConfig(key);
 for(const el of panel.querySelectorAll('[data-exp-setting]')){const k=el.dataset.expSetting,value=el.type==='checkbox'?el.checked:el.type==='number'?(el.value===''?NaN:Number(el.value)):el.value;if(k.startsWith('rate-'))config.rates[k.slice(5)]=value;else config[k]=['penaltyCents','unitCents'].includes(k)?Math.round(value*100):['startNumbers','cowNumbers'].includes(k)?value.trim().split(/[ ,]+/).map(Number):value;}
 if(key==='tresor')config.unknownDigits=readVaultSlots(panel);
 if(KCExpansionGames.isSide(key)){config.loserRanks=[1];delete config.colors;delete config.tiebreak;}
 else config.loserRanks=[...panel.querySelectorAll('[data-exp-loser]')].filter(el=>el.checked).map(el=>Number(el.dataset.expLoser));
 if(['platteputzen','ansagen'].includes(key))config.tiebreak=false;
 if(!KCExpansionGames.validSettings(key,config)){showToast('Bitte Werte und Grenzen prüfen.','error');return false;}
 const club=ACTIVE_CLUB;extraGameSettings={...extraGameSettings,[key]:config};extraSettingsBusy=true;persistState();
 try{const saved=await saveToFirestore(false);if(ACTIVE_CLUB===club)panel.querySelector('[data-exp-settings-status]').textContent=saved?'Für neue Spiele gespeichert.':'Lokal gespeichert; Cloud-Abgleich ausstehend.';return saved;}
 catch(error){showToast(error.message,'error');return false;}
 finally{extraSettingsBusy=false;renderIndividualGame(key);}
}
installExpansionSettings();

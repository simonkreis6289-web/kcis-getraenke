/* Dashboard-Einstellungen werden beim Club gespeichert und direkt zum TV übertragen. */
(() => {
 const M=window.KCDashboardLayout;let draft=null,stamp='',baseline='',busy=false,previewClub=null;
 const host=()=>document.getElementById('dashboard-layout-settings');
 const slotNames={'left-top':'Links oben','left-middle':'Links Mitte','left-bottom':'Links unten','right-top':'Rechts oben','right-middle':'Rechts Mitte','right-bottom':'Rechts unten'};
 function element(tag,text,className){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(className)el.className=className;return el;}
 function preview(r){
  const box=element('div',undefined,'dashboard-layout-preview');box.setAttribute('aria-label','Vorschau der Dashboard-Anordnung');
  for(const side of ['left','stage','right']){
   const occupied=side==='stage'?[]:M.slots.filter(slot=>slot.startsWith(side)&&r.groups[slot].length);if(side!=='stage'&&!occupied.length)continue;
   const column=element('div',undefined,'dashboard-preview-'+side);
   if(side==='stage')column.append(element('span','Spielfeld'));
   else{column.style.flex='0 0 '+r.settings.tableWidth[side]+'%';column.style.gridTemplateRows=M.rowWeights(r.settings,side,occupied.length).map(weight=>'minmax(0,'+weight+'fr)').join(' ');}
   if(side!=='stage')for(const slot of occupied){const item=element('span');item.append(element('b',slotNames[slot]));for(const key of r.groups[slot])item.append(element('small',M.labels[key]+(r.groups[slot].length>1?' · '+r.settings.panels[key].seconds+' s':'')));column.append(item);}box.append(column);
  }return box;
 }
 function duration(id,value,min,max,oninput){const input=element('input');input.type='number';input.id=id;input.min=String(min);input.max=String(max);input.step='1';input.value=String(value);input.disabled=busy;input.oninput=()=>oninput(input.value);return input;}
 function draw(){
  const frame=host();if(!frame||!draft)return;const r=M.resolve(draft);draft=r.settings;
  const selected=frame.querySelector('[aria-selected="true"]')?.dataset.dashboardTab||'layout';
  const tabs=element('div',undefined,'kc-admin-tabs dashboard-settings-tabs');
  tabs.setAttribute('role','tablist');
  tabs.setAttribute('aria-label','Dashboard-Einstellungen');
  frame.replaceChildren(tabs);
  function select(key){
   if(key!=='seasonal')window.KCSeasonalSettings?.stopPreview();
   for(const tab of tabs.children){
    const active=tab.dataset.dashboardTab===key;
    tab.classList.toggle('active',active);
    tab.setAttribute('aria-selected',String(active));
    tab.tabIndex=active?0:-1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden=!active;
   }
  }
  tabs.onkeydown=event=>{
   const buttons=Array.from(tabs.children),index=buttons.indexOf(event.target);
   let next={ArrowLeft:(index-1+buttons.length)%buttons.length,ArrowRight:(index+1)%buttons.length,
    Home:0,End:buttons.length-1}[event.key];
   if(index<0||next===undefined)return;
   event.preventDefault();
   select(buttons[next].dataset.dashboardTab);
   buttons[next].focus();
  };
  function section(key,title){
   const tab=element('button',title,'kc-admin-tab');
   tab.id='dashboard-settings-tab-'+key;tab.type='button';tab.dataset.dashboardTab=key;
   tab.setAttribute('role','tab');
   const panel=element('section',undefined,'dashboard-settings-section dashboard-settings-section-body');
   panel.id='dashboard-settings-panel-'+key;panel.dataset.dashboardSection=key;
   panel.setAttribute('role','tabpanel');
   panel.setAttribute('aria-labelledby',tab.id);
   tab.setAttribute('aria-controls',panel.id);
   tab.onclick=()=>select(key);
   tabs.append(tab);frame.append(panel);
   return panel;
  }
  let box=section('layout','Tabellen & Layout');
  const refreshPreview=()=>{const old=frame.querySelector('.dashboard-layout-preview');if(old)old.replaceWith(preview(M.resolveDisplay(draft)));};
  box.append(element('p','Alle Tabellen mit derselben Position wechseln automatisch, unabhängig von ihrer Anzahl. Die Anzeigedauer gilt je Tabelle. Die belegten Positionen teilen sich die verfügbare Höhe. Eine einzelne Tabelle nutzt die volle Höhe.'));
  const modeLabel=element('label','Sitzordnung · Anzeigemodus','dashboard-popup-option'),mode=element('select');mode.id='dashboard-seating-mode';mode.disabled=busy;
  for(const [value,title] of [['classic','Klassisch'],['expanded','Erweiterte Sitzordnung']]){const opt=element('option',title);opt.value=value;mode.append(opt);}
  mode.value=draft.expandedSeating.mode;mode.onchange=()=>{draft.expandedSeating.mode=mode.value;draw();};modeLabel.append(mode);box.append(modeLabel);
  const thirdLabel=element('label',undefined,'dashboard-popup-option'),third=element('input');third.type='checkbox';third.id='dashboard-three-rows';third.checked=draft.slotsPerSide===3;third.disabled=busy;
  third.onchange=()=>{draft.slotsPerSide=third.checked?3:2;draw();};thirdLabel.append(third,document.createTextNode('Drei Tabellenpositionen pro Seite (oben, Mitte, unten)'));box.append(thirdLabel);
  if(draft.expandedSeating.mode==='expanded'){
   const options=element('div',undefined,'dashboard-layout-options');
   for(const [key,title] of [['drinks','Getränke anzeigen'],['fines','Strafen anzeigen'],['throws','Wurfstatistik anzeigen'],['gutters','Gossen anzeigen'],['hideDuplicates','Doppelte Statistikbereiche ausblenden']]){
    const label=element('label',undefined,'dashboard-popup-option'),check=element('input');check.type='checkbox';check.id='dashboard-expanded-'+key;check.checked=draft.expandedSeating[key];check.disabled=busy;
    check.onchange=()=>{draft.expandedSeating[key]=check.checked;draw();};label.append(check,document.createTextNode(title));options.append(label);
   }
   box.append(options);
   const width=element('label',undefined,'dashboard-popup-option');width.htmlFor='dashboard-expanded-width';
   width.append(document.createTextNode('Breite der erweiterten Sitzordnung '),duration('dashboard-expanded-width',draft.expandedSeating.width,10,60,v=>{draft.expandedSeating.width=v;refreshPreview();}),document.createTextNode(' % der Dashboardbreite'));box.append(width);
   box.append(element('p','Position der Sitzordnung und weiterer Tabellen unten auswählen. Bei gleicher Position wechseln sie; bei verschiedenen Positionen werden sie übereinander gezeigt. Mindestens 25 % des Dashboards bleiben für das Spielfeld frei.'));
  }
  const rows=element('div',undefined,'dashboard-layout-options');
  for(const key of ['fines','drinks','gutters','seating','counters','personal']){
   const expandedSeat=key==='seating'&&draft.expandedSeating.mode==='expanded';
   const row=element('div',undefined,'dashboard-layout-option'),label=element('label'),check=element('input');check.type='checkbox';check.id='dashboard-show-'+key;check.checked=expandedSeat||draft.panels[key].enabled;check.disabled=busy||expandedSeat;check.onchange=()=>{draft.panels[key].enabled=check.checked;draw();};label.append(check,document.createTextNode(M.labels[key]));row.append(label);
   const select=element('select');select.id='dashboard-position-'+key;select.setAttribute('aria-label','Position '+M.labels[key]);select.disabled=busy||!check.checked;select.hidden=!check.checked;
   const free=draft.expandedSeating.mode==='expanded'||draft.slotsPerSide===3;
   const available=M.slots.filter(slot=>draft.slotsPerSide===3||!slot.endsWith('-middle'));
   const positions=free?available:r.count===1?['left-top','right-top']:r.count===2?['left-top','left-bottom']:available;
   const current=M.displaySlot(draft,expandedSeat?draft.expandedSeating.position:draft.panels[key].position);
   for(const slot of positions){const option=element('option',!free&&r.count===1?(slot.startsWith('left')?'Links · volle Höhe':'Rechts · volle Höhe'):slotNames[slot]);option.value=slot;option.selected=slot===current;select.append(option);}select.value=current;select.onchange=()=>{if(expandedSeat)draft.expandedSeating.position=select.value;else draft=M.move(draft,key,select.value);draw();};row.append(select);
   const dwell=element('label',undefined,'dashboard-dwell');dwell.hidden=!check.checked;const input=duration('dashboard-seconds-'+key,draft.panels[key].seconds,1,300,v=>draft.panels[key].seconds=v);input.setAttribute('aria-label','Anzeigedauer '+M.labels[key]+' in Sekunden');dwell.append(input,document.createTextNode('Sekunden'));row.append(dwell);rows.append(row);
  }box.append(rows,preview(M.resolveDisplay(draft)));
  for(const key of ['fines','drinks']){
   const label=element('label',undefined,'dashboard-popup-option');
   const check=element('input');
   check.type='checkbox';check.id='dashboard-player-tint-'+key;
   check.checked=draft.playerRowTint[key];check.disabled=busy;
   check.onchange=()=>{draft.playerRowTint[key]=check.checked;};
   label.append(check,document.createTextNode(M.labels[key]+' in Spielerfarben hinterlegen'));
   box.append(label);
  }
  for(const [side,title] of [['left','links'],['right','rechts']]){
   if(draft.expandedSeating.mode==='expanded'&&draft.expandedSeating.position.startsWith(side))continue;
   const id='dashboard-table-width-'+side,label=element('label',undefined,'dashboard-popup-option');
   label.htmlFor=id;
   label.append(document.createTextNode('Tabellenbreite '+title+' '),duration(id,draft.tableWidth[side],10,35,v=>{draft.tableWidth[side]=v;refreshPreview();}),document.createTextNode(' % der Dashboardbreite'));
   box.append(label);
  }
  box.append(element('p','Die erste belegte Position erhält den oberen Höhenanteil. Bei drei belegten Positionen erhält die mittlere den zweiten Anteil; die unterste nutzt den Rest. Eine einzelne Tabelle nutzt die volle Höhe.'));
  for(const [side,title] of [['left','links'],['right','rechts']]){
   const id='dashboard-table-height-'+side,label=element('label',undefined,'dashboard-popup-option');
   label.htmlFor=id;
   label.append(document.createTextNode('Tabellenhöhe '+title+' oben '),duration(id,draft.tableHeight[side],10,90,v=>{draft.tableHeight[side]=v;refreshPreview();}),document.createTextNode(' % der verfügbaren Höhe'));
   box.append(label);
   if(draft.slotsPerSide===3){const mid=element('label',undefined,'dashboard-popup-option'),midId='dashboard-table-middle-height-'+side;mid.htmlFor=midId;mid.append(document.createTextNode('Tabellenhöhe '+title+' Mitte '),duration(midId,draft.tableMiddleHeight[side],10,80,v=>{draft.tableMiddleHeight[side]=v;refreshPreview();}),document.createTextNode(' % bei drei belegten Positionen'));box.append(mid);}
  }
  const fadeLabel=element('label',undefined,'dashboard-popup-option');fadeLabel.htmlFor='dashboard-transition-seconds';const fade=element('input');fade.type='number';fade.id='dashboard-transition-seconds';fade.min='0';fade.max='3';fade.step='0.1';fade.value=String(draft.transitionSeconds);fade.disabled=busy;fade.oninput=()=>draft.transitionSeconds=fade.value;fadeLabel.append(document.createTextNode('Sanfter Tabellenwechsel · Übergangszeit '),fade,document.createTextNode(' Sekunden (0 = sofort, Standard 0,6 s)'));box.append(fadeLabel);
  box=section('games','Spiele');
  const speedLabel=element('label','Karussell-Geschwindigkeit','dashboard-carousel-setting');
  const speed=element('input');speed.id='dashboard-carousel-speed';speed.type='range';
  speed.min=String(M.carouselLimits.min);speed.max=String(M.carouselLimits.max);
  speed.step='1';speed.value=String(draft.carouselSeconds);speed.disabled=busy;
  speedLabel.htmlFor=speed.id;
  const speedValue=element('output');speedValue.setAttribute('for',speed.id);
  const showSpeed=()=>{speedValue.textContent=speed.value+' s pro Spielkachel';};
  speed.oninput=()=>{draft.carouselSeconds=speed.value;showSpeed();};
  showSpeed();speedLabel.append(speed,speedValue);box.append(speedLabel);
  box=section('player-rows','Animationen');
  box.append(element('h3','Spielerzeilen in App und Dashboard'));
  box.append(element('p','Gilt für Spieltabellen mit wechselnder Wurfreihenfolge. Mit 0 Sekunden entfällt die jeweilige Pause oder Bewegung.'));
  for(const [key,id,title] of [
   ['holdSeconds','game-row-hold-seconds','Verweildauer nach dem Wurf'],
   ['moveSeconds','game-row-move-seconds','Dauer der Zeilenbewegung']
  ]){
   const label=element('label',undefined,'dashboard-popup-option');
   label.htmlFor=id;
   const input=duration(id,draft.playerRows[key],0,M.rowTimingLimits[key],value=>draft.playerRows[key]=value);
   input.step='0.1';
   label.append(document.createTextNode(title+' '),input,document.createTextNode(' Sekunden'));
   box.append(label);
  }
  const pauseLabel=element('label',undefined,'dashboard-popup-option');
  pauseLabel.htmlFor='dashboard-abschreibung-pause';
  const pause=duration(pauseLabel.htmlFor,draft.abschreibungPause,0,M.abschreibungPauseMax,value=>draft.abschreibungPause=value);
  pause.step='0.1';
  pauseLabel.append(document.createTextNode('Abschreibung am TV · Pause vor dem Werferwechsel '),pause,document.createTextNode(' Sekunden nach dem Punktabzug'));
  box.append(pauseLabel);
  box=section('ticker','Laufschriften');
  const tickerOptions=element('div',undefined,'dashboard-ticker-options');
  const showTicker=element('label',undefined,'dashboard-popup-option'),tickerCheck=element('input');tickerCheck.type='checkbox';tickerCheck.id='dashboard-ticker-enabled';tickerCheck.checked=draft.tickerEnabled;tickerCheck.disabled=busy;tickerCheck.onchange=()=>{draft.tickerEnabled=tickerCheck.checked;draw();};showTicker.append(tickerCheck,document.createTextNode('Laufschrift auf dem Dashboard anzeigen'));tickerOptions.append(showTicker);
  const fontLabel=element('label',undefined,'dashboard-popup-option'),tickerFont=duration('dashboard-ticker-font-size',draft.tickerFontSize,12,30,v=>draft.tickerFontSize=v);fontLabel.htmlFor='dashboard-ticker-font-size';tickerFont.disabled=busy||!draft.tickerEnabled;fontLabel.append(document.createTextNode('Schriftgröße '),tickerFont,document.createTextNode(' px (12 bis 30, Standard 18)'));tickerOptions.append(fontLabel);box.append(tickerOptions);
  const streamBox=element('div',undefined,'dashboard-ticker-stream-settings');
  streamBox.append(element('p','Club-Infos und Bundesliga haben eigene Laufbänder. Je Seite links/rechts positionieren. Liegen beide auf derselben Seite, wechseln sie nach ihren individuellen Anzeigedauern. Eine einzelne Laufschrift nutzt die volle verfügbare Breite.'));
  for(const [key,label] of [['club','🎳 Clubinfos, Termine und Geburtstage'],['football','⚽ Bundesliga-Ergebnisse']]){
   const config=draft.tickerStreams[key],line=element('div',undefined,'dashboard-ticker-stream-row'),toggleLabel=element('label'),toggle=element('input');
   toggle.type='checkbox';toggle.id='dashboard-ticker-stream-'+key;toggle.checked=config.enabled;toggle.disabled=busy||!draft.tickerEnabled;
   toggle.onchange=()=>{config.enabled=toggle.checked;draw();};toggleLabel.append(toggle,document.createTextNode(label));line.append(toggleLabel);
   const position=element('select');position.id='dashboard-ticker-position-'+key;position.disabled=busy||!draft.tickerEnabled||!config.enabled;
   for(const [id,caption] of [['left','Links'],['right','Rechts']]){const option=element('option',caption);option.value=id;position.append(option);}position.value=config.position;position.onchange=()=>{config.position=position.value;draw();};line.append(position);
   const dwell=element('label',undefined,'dashboard-popup-option');dwell.append(document.createTextNode('Wechsel nach '),duration('dashboard-ticker-seconds-'+key,config.seconds,2,120,v=>config.seconds=v),document.createTextNode(' s'));
   dwell.hidden=!config.enabled||!(draft.tickerStreams.club.enabled&&draft.tickerStreams.football.enabled&&draft.tickerStreams.club.position===draft.tickerStreams.football.position);
   line.append(dwell);streamBox.append(line);
  }
  const splitLabel=element('label',undefined,'dashboard-popup-option');splitLabel.append(document.createTextNode('Breite links bei zwei nebeneinanderliegenden Laufbändern: '),duration('dashboard-ticker-left-percent',draft.tickerStreams.leftPercent,25,75,v=>draft.tickerStreams.leftPercent=v),document.createTextNode(' %'));
  splitLabel.hidden=!(draft.tickerStreams.club.enabled&&draft.tickerStreams.football.enabled&&draft.tickerStreams.club.position!==draft.tickerStreams.football.position);
  streamBox.append(splitLabel);box.append(streamBox);
  box.append(element('h3','Farben der Lauftext-Kacheln und Bundesliga-Meldungen'),element('p','Jeder Bereich bekommt eine eigene Hintergrundfarbe. Für die 1. und 2. Bundesliga gilt die gewählte Farbe auch für Tor-, Halbzeit-, Anstoß- und Abpfiffmeldungen. Die Textfarbe wird automatisch gut lesbar gewählt.'));
  const palette=element('div',undefined,'dashboard-ticker-palette');
  for(const [key,name] of Object.entries(M.tickerTypes)){
   const label=element('label',undefined,'dashboard-ticker-color-row'),color=element('input');color.type='color';color.id='dashboard-ticker-color-'+key;color.value=draft.tickerColors[key];color.disabled=busy;color.setAttribute('aria-label','Kachelfarbe '+name);color.oninput=()=>{draft.tickerColors[key]=color.value;};label.append(document.createTextNode(name),color);palette.append(label);
  }
  box.append(palette);
  const todayLabel=element('label',undefined,'dashboard-popup-option dashboard-ticker-today'),todayText=element('input');
  todayText.type='text';todayText.id='dashboard-ticker-today-text';todayText.maxLength=200;todayText.value=draft.tickerTodayText;todayText.disabled=busy;
  todayLabel.htmlFor=todayText.id;todayLabel.append(document.createTextNode('Lauftext am Kegeltag (auch Emojis möglich)'),todayText);
  todayText.oninput=()=>draft.tickerTodayText=todayText.value;
  box.append(todayLabel);
  box.append(element('h3','Eigene Laufbandtexte'),element('p','Aktivierte Texte laufen nach den Terminen im Laufband. Bis zu 20 Texte mit jeweils 500 Zeichen.'));
  const messages=element('div',undefined,'dashboard-ticker-messages');
  for(const message of draft.tickerMessages){
   const row=element('div',undefined,'dashboard-ticker-message'),enabled=element('input');enabled.type='checkbox';enabled.checked=message.enabled;enabled.disabled=busy;enabled.setAttribute('aria-label','Text im Laufband anzeigen');enabled.onchange=()=>message.enabled=enabled.checked;
   const text=element('textarea');text.rows=2;text.maxLength=500;text.value=message.text;text.disabled=busy;text.setAttribute('aria-label','Laufbandtext');text.oninput=()=>message.text=text.value;
   const color=element('input');color.type='color';color.className='dashboard-ticker-custom-color';color.value=message.color;color.disabled=busy;color.setAttribute('aria-label','Kachelfarbe für eigenen Lauftext');color.oninput=()=>message.color=color.value;
   const remove=element('button','Löschen','secondary-btn');remove.type='button';remove.disabled=busy;remove.setAttribute('aria-label','Laufbandtext löschen');remove.onclick=()=>{draft.tickerMessages=draft.tickerMessages.filter(m=>m.id!==message.id);draw();};row.append(enabled,text,color,remove);messages.append(row);
  }
  const add=element('button','+ Text hinzufügen','secondary-btn');add.type='button';add.id='dashboard-ticker-add';add.disabled=busy||draft.tickerMessages.length>=20;add.onclick=()=>{draft.tickerMessages.push({id:'text-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),text:'',enabled:true,color:M.tickerPalette[draft.tickerMessages.length%M.tickerPalette.length]});draw();box.querySelector('.dashboard-ticker-message:last-child textarea')?.focus();};box.append(messages,add);
  box=section('notifications','Meldungen & Toasts');
  box.append(element('h3','Bestätigung der Strafbuchungen'),element('p','Vollständige Strafenzeile mit animierten Zählern. App und TV lassen sich unabhängig einstellen. 0 Sekunden schaltet die jeweilige Anzeige aus.'));
  for(const [key,title] of [['appSeconds','Hauptapp'],['tvSeconds','TV-Dashboard']]){
   const id='penalty-booking-'+key,label=element('label',undefined,'dashboard-popup-option');label.htmlFor=id;
   label.append(document.createTextNode(title+' · Anzeigedauer '),duration(id,draft.penaltyBookings[key],0,60,value=>draft.penaltyBookings[key]=value),document.createTextNode(' Sekunden'));box.append(label);
  }
  box.append(element('h3','Wurf-Popups'));const popupLabel=element('label',undefined,'dashboard-popup-option');popupLabel.htmlFor='dashboard-popup-seconds';popupLabel.append(document.createTextNode('Gosse, Kranz und Alle Neune anzeigen für '),duration('dashboard-popup-seconds',draft.popupSeconds,0,30,v=>draft.popupSeconds=v),document.createTextNode(' Sekunden · 0 = aus'));box.append(popupLabel);
  box.append(element('h3','Lottokönig'));
  for(const [key,title] of [['hit','Animation bei Treffern'],['miss','Animation bei übersprungenen Zielzahlen']]){
   const id='dashboard-lotto-animation-'+key,label=element('label',undefined,'dashboard-popup-option');
   const input=duration(id,draft.lottoAnimations[key],0,M.lottoAnimationMax,value=>draft.lottoAnimations[key]=value);
   input.step='0.1';label.htmlFor=id;
   label.append(document.createTextNode(title+' '),input,document.createTextNode(' Sekunden · 0 = aus'));
   box.append(label);
  }
  box.append(element('h3','Mensch ärgere dich nicht'));
  const menschDuration=element('label',undefined,'dashboard-popup-option');
  menschDuration.htmlFor='dashboard-mensch-popup-seconds';
  menschDuration.append(document.createTextNode('Rauswurf-Popup anzeigen für '),
   duration(menschDuration.htmlFor,draft.menschPopup.seconds,0,30,value=>draft.menschPopup.seconds=value),
   document.createTextNode(' Sekunden · 0 = aus'));
  const menschColor=element('label',undefined,'dashboard-popup-option'),menschPicker=element('input');
  menschPicker.type='color';menschPicker.id='dashboard-mensch-popup-color';menschPicker.value=draft.menschPopup.color;menschPicker.disabled=busy;
  menschPicker.oninput=()=>{draft.menschPopup.color=menschPicker.value;};
  menschColor.htmlFor=menschPicker.id;menschColor.append(document.createTextNode('Hintergrundfarbe des Rauswurf-Popups '),menschPicker);
  box.append(menschDuration,menschColor);
  box.append(element('h3','Weitere TV-Toasts'),element('p','Neue Meldungen erscheinen erst nach einer tatsächlichen Änderung. Beim Öffnen des Dashboards werden alte Ereignisse nicht nachgespielt.'));
  for(const [key,title] of [['arrival','👋 Mitglied/Gast wird als Da markiert'],['departure','🚪 Mitglied/Gast wird als weg markiert'],['round','🍻 Eine Person gibt eine Runde (Prost!)'],['loser','🏅 1., 2. oder 3. Verlierer'],['teamLoss','🏆 Verliererteam']]){
   const line=element('div',undefined,'dashboard-event-toast-color-row'),label=element('label',undefined,'dashboard-popup-option'),checkbox=element('input');
   checkbox.type='checkbox';checkbox.checked=draft.eventToasts[key];checkbox.disabled=busy;checkbox.id='dashboard-event-toast-'+key;
   checkbox.onchange=()=>{draft.eventToasts[key]=checkbox.checked;draw();};
   label.append(checkbox,document.createTextNode(title));
   const picker=element('input');picker.type='color';picker.id='dashboard-event-toast-color-'+key;
   picker.value=draft.eventToasts.colors[key];picker.disabled=busy||!draft.eventToasts[key];
   picker.setAttribute('aria-label','Toast-Hintergrundfarbe '+title);
   picker.oninput=()=>{draft.eventToasts.colors[key]=picker.value;};
   line.append(label,picker);box.append(line);
  }
  const eventDuration=element('label',undefined,'dashboard-popup-option');eventDuration.htmlFor='dashboard-event-toast-seconds';
  eventDuration.append(document.createTextNode('Diese Toasts anzeigen für '),duration('dashboard-event-toast-seconds',draft.eventToasts.seconds,0,30,v=>draft.eventToasts.seconds=v),document.createTextNode(' Sekunden · 0 = aus'));box.append(eventDuration);
  box.append(element('h3','KC Theke · Buchungen'));
  for(const [key,durationKey,title,checkboxId,durationId] of [
   ['stationApp','stationAppSeconds','Hauptapp','app-event-toast-station','app-station-seconds'],
   ['station','stationSeconds','TV-Dashboard','dashboard-event-toast-station','dashboard-station-seconds']
  ]){
   const label=element('label',undefined,'dashboard-popup-option'),checkbox=element('input');
   checkbox.type='checkbox';checkbox.id=checkboxId;checkbox.checked=draft.eventToasts[key];checkbox.disabled=busy;
   checkbox.onchange=()=>{draft.eventToasts[key]=checkbox.checked;draw();};
   label.append(checkbox,document.createTextNode(title+' · Buchungen anzeigen'));
   const time=element('label',undefined,'dashboard-popup-option');time.htmlFor=durationId;
   time.append(document.createTextNode(title+' · Anzeigedauer '),duration(durationId,draft.eventToasts[durationKey],0,30,v=>draft.eventToasts[durationKey]=v),document.createTextNode(' Sekunden · 0 = aus'));
   box.append(label,time);
  }
  function stationColorPicker(id,title,value,onChange){
   const label=element('label',undefined,'dashboard-popup-option'),picker=element('input');
   picker.id=id;
   picker.type='color';
   picker.value=value;
   picker.disabled=busy||(!draft.eventToasts.station&&!draft.eventToasts.stationApp);
   picker.oninput=()=>onChange(picker.value);
   label.htmlFor=id;
   label.append(document.createTextNode(title),picker);
   return label;
  }
  box.append(
   stationColorPicker('dashboard-event-toast-color-station','Farbverlauf · Startfarbe',draft.eventToasts.colors.station,value=>draft.eventToasts.colors.station=value),
   stationColorPicker('dashboard-event-toast-color-station-end','Farbverlauf · Endfarbe',draft.eventToasts.stationGradientEnd,value=>draft.eventToasts.stationGradientEnd=value));

  box=section('milestones','Meilenstein-Toasts');
  const metrics=window.KCEveningCounters;
  function milestoneFields(v,type){
   const custom=type==='custom',crown=type==='crown';
   const row=element('fieldset',undefined,'dashboard-milestone-row');
   row.append(element('legend',crown?'Gossenkrone':custom?'Meilenstein':'Automatische Schnapszahlen'));
   function field(title,input){const label=element('label',undefined,'dashboard-popup-option');label.append(document.createTextNode(title+' '),input);row.append(label);return label;}
   function select(title,options,value,onChange){
    const input=element('select');
    for(const [key,label] of Object.entries(options)){const opt=element('option',label);opt.value=key;input.append(opt);}
    input.value=value;input.disabled=busy;input.onchange=()=>onChange(input.value);
    return field(title,input);
   }
   const enabled=element('input');enabled.type='checkbox';enabled.checked=v.enabled;enabled.disabled=busy;enabled.onchange=()=>v.enabled=enabled.checked;field('Aktiviert',enabled);
   if(custom){
    select('Kategorie',metrics.categories,v.category,n=>v.category=n);
    const target=element('input');target.type='number';target.min='1';target.value=v.target;target.disabled=busy;target.oninput=()=>v.target=target.value;field('Zielwert',target);
    select('Auslöselogik',{exact:'Genau erreicht',cross:'Erreicht oder überschritten'},v.mode,n=>v.mode=n);
   }
   const preview=element('div',undefined,'dashboard-milestone-preview');
   const refresh=()=>{
    const style=metrics.toastStyle(v.color,v.gradient);
    preview.style.background=style.background;preview.style.color=style.foreground;
    preview.textContent=crown?v.templates.first.replace('{spieler}','Peter'):v.text;
   };
   const textField=(title,value,save)=>{
    const message=element('input');message.type='text';message.maxLength=200;message.value=value;message.disabled=busy;message.oninput=()=>{save(message.value);refresh();};field(title,message);
   };
   if(crown){
    row.append(element('p','{spieler} setzt die aktuellen Kronenträger ein, {vorher} die vorherigen.'));
    for(const [key,label] of Object.entries({first:'Erste Krone',shared:'Geteilte Krone',change:'Kronenwechsel',sole:'Alleinige Führung nach Gleichstand'}))textField(label,v.templates[key],n=>v.templates[key]=n);
   }else textField('Toasttext',v.text,n=>v.text=n);
   select('Farbmodus',{solid:'Einfarbig',linear:'Linearer Farbverlauf',radial:'Radialer Farbverlauf'},v.gradient?.mode||'solid',mode=>{
    v.gradient=mode==='solid'?null:{...v.gradient,mode,second:v.gradient?.second||'#ffffff',direction:Object.keys(metrics.directions[mode])[0]};draw();
   });
   function picker(title,value,save){
    const color=element('input');color.type='color';color.value=value;color.disabled=busy;color.oninput=()=>{save(color.value);refresh();};field(title,color);
   }
   picker('Farbe 1',v.color,n=>v.color=n);
   if(v.gradient){
    const g=v.gradient;
    select('Verlaufsrichtung',metrics.directions[g.mode],g.direction,n=>{g.direction=n;refresh();});
    picker('Farbe 2',g.second,n=>g.second=n);
    const third=element('input');third.type='checkbox';third.checked=!!g.third;third.disabled=busy;third.onchange=()=>{g.third=third.checked?'#a0bfe7':null;draw();};field('Dritte Farbe',third);
    if(g.third)picker('Farbe 3',g.third,n=>g.third=n);
   }
   field('Anzeigedauer (s)',duration('milestone-duration-'+(v.id||type),v.seconds,1,30,n=>v.seconds=n));
   refresh();row.append(preview);
   if(custom){const remove=element('button','Löschen','secondary-btn');remove.type='button';remove.disabled=busy;remove.onclick=()=>{draft.milestoneToasts.items=draft.milestoneToasts.items.filter(x=>x.id!==v.id);draw();};row.append(remove);}
   box.append(row);
  }
  for(const v of draft.milestoneToasts.items)milestoneFields(v,'custom');
  const milestoneAdd=element('button','+ Meilenstein hinzufügen','secondary-btn');milestoneAdd.type='button';milestoneAdd.disabled=busy;milestoneAdd.onclick=()=>{draft.milestoneToasts.items.push({id:'milestone-'+Date.now()+'-'+Math.random().toString(36).slice(2),category:'pins',target:500,mode:'cross',enabled:true,text:'500 Kegel gefallen!',color:'#f4c66a',seconds:4});draw();};box.append(milestoneAdd);
  milestoneFields(draft.milestoneToasts.repeated,'repeated');
  milestoneFields(draft.milestoneToasts.crown,'crown');

  box=section('football','Bundesliga');
  box.append(element('p','OpenLigaDB liefert Spielstände und bestätigte Ereignisse. Die angezeigte Spielminute ist eine Schätzung.'));
  for(const [key,name] of [['bl1','1. Bundesliga'],['bl2','2. Bundesliga']]){const label=element('label',undefined,'dashboard-popup-option'),check=element('input');check.type='checkbox';check.checked=draft.football[key];check.disabled=busy;check.onchange=()=>draft.football[key]=check.checked;label.append(check,document.createTextNode(name+' im Laufband anzeigen'));box.append(label);}
  const goalLabel=element('label',undefined,'dashboard-popup-option');goalLabel.append(document.createTextNode('Ereignismeldungen anzeigen für '),duration('dashboard-goal-seconds',draft.football.goalToastSeconds,0,30,v=>draft.football.goalToastSeconds=v),document.createTextNode(' Sekunden · 0 = aus'));box.append(goalLabel);
  box.append(element('h3','Bundesliga-Ereignisse'),element('p','Tor, Halbzeit und Abpfiff aus erkannten Datenänderungen; Anstoßzeit nach Spielplan, nicht als offiziell bestätigter Anpfiff.'));
  for(const [key,label,available] of [['goal','⚽ Tor',true],['kickoff','▶ Geplante Anstoßzeit erreicht',true],['halftime','⏸ Halbzeitstand eingetragen',true],['fulltime','■ Spielende bestätigt',true]]){
   const line=element('label',undefined,'dashboard-popup-option'),check=element('input');check.type='checkbox';check.checked=!!draft.football.events[key];check.disabled=busy||!available;check.setAttribute('aria-label',label);check.onchange=()=>draft.football.events[key]=check.checked;line.append(check,document.createTextNode(label));box.append(line);
  }
  if(window.KCSeasonalSettings&&draft.seasonal){
   box=section('seasonal','Saisonale Effekte');
   window.KCSeasonalSettings.render(box,draft.seasonal,{save:store,testOnTV,busy,events:typeof clubTermine==='undefined'?[]:clubTermine,scope:typeof ACTIVE_CLUB==='undefined'?'':ACTIVE_CLUB});
  }
  box=section('connection','Verbindung');
  const diagnostics=element('dl',undefined,'dashboard-connection-diagnostics');
  for(const [field,label] of [['transport','Übertragungsweg'],['tablet','WebRTC am Tablet'],['tv','WebRTC am TV'],
   ['path','Netzwerkpfad'],['cloud','Firebase'],['pending','Ausstehende Schreibvorgänge'],['confirmed','Letzte bestätigte Speicherung']]){
   const value=element('dd','—');value.dataset.syncDiagnostic=field;diagnostics.append(element('dt',label),value);
  }
  const test=element('button','Verbindung testen','secondary-btn');
  test.id='dashboard-connection-test';test.type='button';test.disabled=true;
  test.onclick=()=>window.KCTabletSync?.testConnection();
  const measurement=element('p','Noch nicht gemessen.');measurement.id='dashboard-connection-result';measurement.setAttribute('role','status');
  box.append(diagnostics,test,measurement);
  select(selected);
  window.KCTabletSync?.status();
  const actions=element('div',undefined,'dashboard-layout-actions'),reset=element('button','Standard wiederherstellen','secondary-btn');reset.type='button';reset.disabled=busy;reset.onclick=()=>{draft={...draft,panels:M.defaults().panels};draw();};const save=element('button',busy?'Wird gespeichert …':'💾 Dashboard-Einstellungen speichern','primary-btn');save.type='button';save.id='dashboard-layout-save';save.disabled=busy;save.onclick=store;actions.append(reset,save);const status=element('p');status.id='dashboard-layout-status';status.setAttribute('role','status');status.tabIndex=-1;frame.append(actions,status);
 }
 function render(){if(previewClub!==null&&previewClub===ACTIVE_CLUB)return;const box=host();if(!box)return;const value=typeof dashboardSettings==='undefined'?null:dashboardSettings,next=String(typeof ACTIVE_CLUB==='undefined'?'':ACTIVE_CLUB)+'|'+JSON.stringify([value,typeof kcCalendarRevision==='undefined'?0:kcCalendarRevision]);if(next===stamp&&draft)return;
  // Do not replace the live editor while the user is editing seasonal settings.
  const editor=box.querySelector('#dashboard-settings-panel-seasonal');
  if(draft&&stamp.split('|')[0]===next.split('|')[0]&&editor&&!editor.hidden&&
     (editor.contains(document.activeElement)||JSON.stringify(draft)!==baseline))return;
  stamp=next;draft=M.resolve(value).settings;draw();baseline=JSON.stringify(draft);}
 function feedback(message){
  const status=document.getElementById('dashboard-layout-status');
  if(status){status.textContent=message;status.focus();}
 }
 async function testOnTV(item){
  if(busy||!ACTIVE_CLUB)return;
  if(!navigator.onLine){feedback('Für den TV-Test bitte verbinden.');return;}
  const club=ACTIVE_CLUB,before=dashboardSettings,edited=draft;
  const settings=M.resolve(before).settings;
  settings.seasonal.tvPreview=item?window.KCSeasonalSchedule.entry({
   id:item.id,kind:item.kind,theme:item.theme,tv:item.tv,schedules:[],tvPreviewUntil:item.tvPreviewUntil
  }):null;
  dashboardSettings=settings;busy=true;previewClub=club;draw();
  let message;
  try{
   persistState();
   if(!(await saveToFirestore(false)))throw Error('TV-Test konnte nicht übertragen werden.');
   edited.seasonal.tvPreview=settings.seasonal.tvPreview;
   message=item?'TV-Test ausgelöst · 60 Sekunden.':'TV-Test beendet.';
  }catch(error){
   if(ACTIVE_CLUB===club)dashboardSettings=window.KCSharedSync?.server?.dashboardSettings??before;
   message=error.message;
  }finally{
   previewClub=null;busy=false;
   if(ACTIVE_CLUB===club){
    stamp=String(club)+'|'+JSON.stringify([dashboardSettings,typeof kcCalendarRevision==='undefined'?0:kcCalendarRevision]);
    draft=edited;draw();baseline=JSON.stringify(M.resolve(dashboardSettings).settings);feedback(message);
   }else{stamp='';render();}
  }
 }
 async function store(){
  if(document.activeElement?.type==='number')document.activeElement.blur();
  if(busy||!ACTIVE_CLUB)return false;if(!navigator.onLine){document.getElementById('dashboard-layout-status').textContent='Zum Übertragen der Einstellungen bitte verbinden.';return false;}
  const error=window.KCSeasonalSchedule&&draft.seasonal?window.KCSeasonalSchedule.error(draft.seasonal):'';
  if(error){feedback(error);return false;}
  const before=dashboardSettings,club=ACTIVE_CLUB;dashboardSettings=M.resolve(draft).settings;busy=true;draw();
  try{persistState();if(!(await saveToFirestore(false)))throw Error('Einstellungen konnten nicht bestätigt werden.');if(ACTIVE_CLUB===club){window.KCSeasonalOverlay?.feed('app',dashboardSettings?.seasonal,typeof clubTermine==='undefined'?[]:clubTermine,club);stamp='';render();document.getElementById('dashboard-layout-status').textContent='Gespeichert · wird auf dem Dashboard übernommen.';}return true;}
  catch(error){if(ACTIVE_CLUB===club){dashboardSettings=window.KCSharedSync?.server?.dashboardSettings??before;document.getElementById('dashboard-layout-status').textContent=error.message;}return false;}
  finally{busy=false;stamp='';const message=document.getElementById('dashboard-layout-status')?.textContent;render();if(ACTIVE_CLUB===club)document.getElementById('dashboard-layout-status').textContent=message||'';}
 }
 window.KCDashboardSettingsApp=Object.freeze({render,save:store});render();
})();

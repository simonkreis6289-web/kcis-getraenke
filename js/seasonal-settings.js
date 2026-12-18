/* Editor for the seasonal configuration in the existing Dashboard settings. */
(() => {
 const M=window.KCSeasonalSchedule;
 const deviceNames={app:'Haupt-App',tv:'TV-Dashboard'};
 let preview=null,expanded=new Set(),lastScope='',statusTimer=null;
 const detailsState=new Map(),surfaceByItem=new Map();
 const id=()=>'season-'+(window.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2));
 function create(tag,text,cls){
  const node=document.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node;
 }
 const devicesEnabled=item=>M.keys.some(surface=>item[surface].enabled);
 function render(host,seasonal,{save,testOnTV,busy=false,events=[],scope=''}){
  if(scope!==lastScope){expanded.clear();detailsState.clear();surfaceByItem.clear();lastScope=scope;}
  preview?.dispose();preview=null;
  if(statusTimer!==null){clearTimeout(statusTimer);statusTimer=null;}
  const editor=create('div','','seasonal-settings');host.append(editor);
  const controls=create('div','','seasonal-device-switches'),list=create('div','','seasonal-entry-list');
  const overview=create('div','','seasonal-active-summary');
  overview.setAttribute('role','status');
  editor.append(controls,overview,list);
  let addTheme='winter',addKind='animation';
  const months=Array.from({length:12},(_,i)=>[
   String(i+1).padStart(2,'0'),new Intl.DateTimeFormat('de-DE',{month:'long',timeZone:'UTC'}).format(Date.UTC(2000,i,1))
  ]);
  const now=()=>window.KCSharedClock?.now?.()??Date.now();
  function button(text,action){
   const b=create('button',text,'secondary-btn');b.type='button';b.disabled=busy;b.onclick=action;return b;
  }
  function field(parent,label,control){
   const wrapper=create('label','','seasonal-field');
   if(control.type==='checkbox')wrapper.classList.add('seasonal-check');
   wrapper.append(create('span',label),control);parent.append(wrapper);return control;
  }
  function check(parent,label,value,change){
   const input=create('input');input.type='checkbox';input.checked=value;input.disabled=busy;
   input.onchange=()=>change(input.checked);
   return field(parent,label,input);
  }
  function input(parent,label,type,value,change,min,max){
   const el=create('input');el.type=type;el.value=value;el.disabled=busy;
   if(min!==undefined){el.min=min;el.max=max;el.step='1';}
   if(type==='text')el.maxLength=70;
   // Preserve all typed digits; clamp only on commit (blur/change or explicit save).
   if(type==='number'){
    el.inputMode=min<0?'text':'numeric';
    let committed=value;
    const commit=()=>{const n=el.valueAsNumber;if(!Number.isFinite(n)){el.value=String(committed);return;}
     committed=Math.max(Number(el.min),Math.min(Number(el.max),Math.round(n)));el.value=String(committed);change(committed);};
    el.onchange=commit;el.onblur=commit;
    el.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();commit();el.blur();}});
   }else el.oninput=()=>change(el.value);
   return field(parent,label,el);
  }
  function select(parent,label,options,value,change){
   const el=create('select');el.disabled=busy;
   for(const [key,text] of (Array.isArray(options)?options:Object.entries(options))){const option=create('option',text);option.value=key;el.append(option);}
   if(Object.hasOwn(options,''))el.prepend(el.querySelector('option[value=""]'));
   el.value=value;el.onchange=()=>change(el.value);return field(parent,label,el);
  }
  function recurringDate(parent,label,rule,key){
   const parts=create('div','','seasonal-date-parts');parent.append(parts);
   const name=create('span',label,'seasonal-date-title');
   parts.append(name);parts.setAttribute('role','group');parts.setAttribute('aria-label',label);
   let [month='',day='']=rule[key].split('-');
   const options=()=>[['','Tag'],...Array.from({length:month?new Date(Date.UTC(2000,Number(month),0)).getUTCDate():31},(_,i)=>[
    String(i+1).padStart(2,'0'),String(i+1)
   ])];
   const storeDate=()=>{rule[key]=month&&day?month+'-'+day:'';refreshStatus();};
   const dayField=select(parts,'Tag',options(),day,value=>{day=value;storeDate();});
   select(parts,'Monat',[['','Monat'],...months],month,value=>{
    month=value;
    const validDays=options();
    if(!validDays.some(([key])=>key===day))day='';
    for(const option of Array.from(dayField.options).slice(1))option.remove();
    for(const [key,text] of validDays){
     if(!key)continue;
     const option=create('option',text);option.value=key;dayField.append(option);
    }
    dayField.value=day;storeDate();
   });
  }
  function changeRepeat(rule,repeat){
   if(rule.repeat===repeat)return;
   if(rule.repeat==='yearly'){
    let year=Number(M.berlin(now()).slice(0,4));
    const crossesYear=Boolean(rule.start&&rule.end&&rule.end<rule.start);
    if(rule.start==='02-29'||rule.end==='02-29'){
     const leapYearOffset=rule.end==='02-29'&&crossesYear?1:0;
     while(new Date(Date.UTC(year+leapYearOffset,1,29)).getUTCMonth()!==1)year++;
    }
    const endYear=year+Number(crossesYear);
    rule.start=rule.start?year+'-'+rule.start:'';
    rule.end=rule.end?endYear+'-'+rule.end:'';
   }
   rule.repeat=repeat;
   Object.assign(rule,M.schedule(rule));
  }
  function group(parent,label){
   const box=create('fieldset','','seasonal-fields');box.append(create('legend',label));parent.append(box);return box;
  }
  function section(parent,label,key){
   const details=create('details','','seasonal-section');
   const summary=create('summary',label);
   details.append(summary);parent.append(details);
   details.open=detailsState.get(key)===true;
   details.ontoggle=()=>{if(details.isConnected)detailsState.set(key,details.open);};
   return details;
  }
  function draw(){
   preview?.dispose();preview=null;list.replaceChildren();
   const add=create('div','','seasonal-add');
   select(add,'Anlass',M.labels,addTheme,value=>addTheme=value);
   select(add,'Typ',{animation:'Animation',decoration:'Dekoration'},addKind,value=>addKind=value);
   const addButton=button('Hinzufügen',()=>{
    const item=M.entry({id:id(),kind:addKind,theme:addTheme,app:{enabled:true},tv:{enabled:true}});
    seasonal.entries.push(item);
    expanded.clear();expanded.add(item.id);draw();
    list.querySelector('[data-seasonal-entry="'+item.id+'"] > summary')?.focus();
   });
   addButton.disabled=busy||seasonal.entries.length>=32;add.append(addButton);
   list.append(add);
   for(const item of seasonal.entries){
    const row=create('details','','seasonal-entry');
    const summary=create('summary',M.title(item));
    const status=create('span','','seasonal-entry-status');summary.append(status);
    row.open=expanded.has(item.id);
    row.ontoggle=()=>{
     if(!row.isConnected)return;
     if(row.open)expanded.add(item.id);
     else{
      expanded.delete(item.id);
      if(!previewBox.hidden){preview?.dispose();preview=null;previewBox.hidden=true;}
     }
    };
    row.append(summary);list.append(row);
    const form=create('div','','seasonal-editor');row.append(form);
    const fields=create('div','','seasonal-fields');form.append(fields);
    select(fields,'Motiv',item.kind==='decoration'?M.decorations:M.effects,item.theme,value=>{
     item.theme=value;
     for(const surface of M.keys)item[surface]=M.device(item[surface],item);
     draw();
    });
    const targets=group(fields,'Aktivierung');
    check(targets,'Eintrag aktiv',item.enabled,value=>{item.enabled=value;refreshStatus();});
    for(const surface of M.keys){
     check(targets,deviceNames[surface],item[surface].enabled,value=>{item[surface].enabled=value;refreshStatus();});
    }
    const timing=section(form,'Zeitplanung',item.id+'-timing');
    const scheduleList=create('div','','seasonal-schedules');timing.append(scheduleList);
    const schedules=()=>{
     scheduleList.replaceChildren();
     for(const [index,rule] of item.schedules.entries()){
      const card=group(scheduleList,'Zeitregel '+(index+1));card.classList.add('seasonal-rule');
      const box=create('div','','seasonal-fields');card.append(box);
      select(box,'Zeitmodus',M.modes,rule.mode,value=>{rule.mode=value;schedules();refreshStatus();});
      if(!['always','manual'].includes(rule.mode)){
       select(box,'Wiederholung',M.repetitions,rule.repeat,value=>{changeRepeat(rule,value);schedules();refreshStatus();});
       if(rule.repeat==='easter'){
        input(box,'Tage relativ zu Ostersonntag','number',rule.easterOffset,value=>{rule.easterOffset=value;refreshStatus();},-60,60);
        if(rule.mode==='range')input(box,'Zeitraum in Tagen','number',rule.easterDays,value=>{rule.easterDays=value;refreshStatus();},1,60);
       }else{
        const startLabel=rule.mode==='range'?'Beginn':rule.mode==='evening'?'Datum des Ereignisses':'Datum';
        if(rule.repeat==='yearly'){
         recurringDate(box,startLabel,rule,'start');
         if(rule.mode==='range')recurringDate(box,'Ende (einschließlich)',rule,'end');
        }else{
         input(box,startLabel,'date',rule.start,value=>{rule.start=value;refreshStatus();});
         if(rule.mode==='range')input(box,'Ende (einschließlich)','date',rule.end,value=>{rule.end=value;refreshStatus();});
        }
       }
       if(rule.mode==='instant'){
        input(box,'Uhrzeit in Berlin','time',rule.time,value=>{rule.time=value;refreshStatus();});
        input(box,'Aktiv für Minuten','number',rule.minutes,value=>{rule.minutes=value;refreshStatus();},1,1440);
       }
       if(rule.mode==='evening')input(box,'Ersatzzeitraum vor dem Ereignis (Tage)','number',rule.daysBefore,value=>{rule.daysBefore=value;refreshStatus();},1,60);
      }
      card.append(button('Zeitregel entfernen',()=>{item.schedules.splice(index,1);schedules();refreshStatus();}));
     }
     const addSchedule=button('Zeitregel hinzufügen',()=>{item.schedules.push(M.schedule({mode:'range'}));schedules();refreshStatus();});
     addSchedule.disabled=busy||item.schedules.length>=12;scheduleList.append(addSchedule);
    };
    schedules();
    const scheduleMessage=create('div','','seasonal-schedule-message');
    scheduleMessage.setAttribute('role','status');timing.append(scheduleMessage);
    const weather=item.kind==='animation'&&['winter','autumn'].includes(item.theme);
    const display=section(form,weather?'Darstellung':item.kind==='animation'?'Darstellung und Ton':'Darstellung',item.id+'-display');
    const profileControls=create('div','','seasonal-actions seasonal-profile-controls');
    const profiles=create('div','','seasonal-profiles');display.append(profileControls,profiles);
    let shownSurface=surfaceByItem.get(item.id)||M.keys.find(surface=>item[surface].enabled)||'app';
    const panels=new Map();
    const actions=create('div','','seasonal-actions');form.append(actions);
    const previewBox=create('div','','seasonal-preview');
    previewBox.hidden=true;previewBox.setAttribute('aria-label','Lokale Vorschau');form.append(previewBox);
    const showPreview=()=>{
     preview?.dispose();
     for(const other of host.querySelectorAll('.seasonal-preview'))other.hidden=true;
     previewBox.hidden=false;
     previewBox.replaceChildren();
     if(item.kind==='decoration'&&(item[shownSurface].decorateHeader||item[shownSurface].decorateHeadings)){
      const sample=create('div','','seasonal-preview-labels');
      sample.append(create('strong','KC Invaliden Schwadron','seasonal-preview-header'),create('strong','20:15:28','seasonal-preview-clock'),create('h3','Getränkestand','seasonal-preview-heading'),create('h3','Spielwertung','seasonal-preview-heading'));
      previewBox.append(sample);
     }
     preview=window.KCSeasonalOverlay.mount(shownSurface,previewBox,true);
     preview.show(item,M.device(item[shownSurface],item));
     previewBox.scrollIntoView({block:'nearest'});
    };
    const previewButton=button('Vorschau '+deviceNames[shownSurface],showPreview);
    select(profileControls,'Gerät für Vorschau und Darstellung',deviceNames,shownSurface,value=>{
     shownSurface=value;surfaceByItem.set(item.id,value);
     previewButton.textContent='Vorschau '+deviceNames[value];
     for(const [surface,panel] of panels)panel.hidden=surface!==value;
     if(!previewBox.hidden){preview?.dispose();preview=null;previewBox.hidden=true;}
    });
    profileControls.append(previewButton);
    if(weather){
     actions.append(button('In Haupt-App testen',()=>window.KCSeasonalOverlay.testApp(item,item.app)));
     if(testOnTV)actions.append(button('Auf TV-Dashboard testen',()=>testOnTV({...item,tvPreviewUntil:now()+60000})),
      button('Auf beiden Geräten testen',()=>{window.KCSeasonalOverlay.testApp(item,item.app);testOnTV({...item,tvPreviewUntil:now()+60000});}));
     actions.append(button('Test beenden',()=>{window.KCSeasonalOverlay.testApp(null);if(testOnTV&&seasonal.tvPreview)testOnTV(null);}));
    }else if(testOnTV){
     actions.append(button('Am TV testen',()=>testOnTV({...item,tvPreviewUntil:now()+60000})));
     if(seasonal.tvPreview?.id===item.id&&seasonal.tvPreview.tvPreviewUntil>now())
      actions.append(button('TV-Test beenden',()=>testOnTV(null)));
    }
    for(const surface of M.keys){
     const device=item[surface],box=group(profiles,deviceNames[surface]);
     panels.set(surface,box);box.hidden=surface!==shownSurface;
     if(weather){
      box.classList.add('seasonal-weather-profile');
      const winter=item.theme==='winter';
      const numbers=(parent,defs)=>{for(const [key,title,min,max] of defs)input(parent,title,'number',device[key],value=>device[key]=value,min,max);};
      const visual=group(box,'Darstellung');
      numbers(visual,[['particleCount',winter?'Gleichzeitig sichtbare Schneeflocken':'Gleichzeitig sichtbare Blätter',1,200],['size','Größe (%)',25,200],['sizeVariation','Größenvariation (%)',0,100],['opacity','Deckkraft (%)',5,100]]);
      const movement=group(box,'Bewegung und Wind');
      numbers(movement,[['speed','Geschwindigkeit (%)',25,250],['speedVariation','Geschwindigkeitsvariation (%)',0,100],['wind','Windstärke (%)',0,100]]);
      const accumulation=group(box,winter?'Schneedecke':'Laubansammlung');
      const flag=winter?'snowCover':'leafPile';
      const fields=group(box,winter?'Automatischer Winterzyklus':'Automatische Windstöße');
      const setVisibility=()=>{for(const el of accumulation.children)if(el.tagName==='LABEL'&&el!==toggle.parentElement)el.hidden=!device[flag];fields.hidden=!device[flag];};
      const toggle=check(accumulation,winter?'Schneedecke aktivieren':'Laubansammlung aktivieren',device[flag],value=>{device[flag]=value;setVisibility();});
      if(winter){
       numbers(accumulation,[['snowHeight','Maximale Schneehöhe (px)',5,100],['snowCoverOpacity','Deckkraft der Schneedecke (%)',0,100],['snowBuild','Aufbaugeschwindigkeit (%)',10,500]]);
       numbers(fields,[['snowHold','Liegezeit (s)',0,300],['snowMelt','Dauer des Abschmelzens (s)',1,120],['snowPause','Pause bis Neustart (s)',0,300]]);
      }else{
       numbers(accumulation,[['leafMax','Maximale Laubmenge',1,200]]);
       const gustFields=group(fields,'Windstoß');
       check(fields,'Automatische Windstöße',device.gusts,value=>{device.gusts=value;gustFields.hidden=!value;});
       numbers(gustFields,[['gustInterval','Intervall (s)',5,600],['gustDuration','Dauer (s)',2,30],['gustStrength','Stärke (%)',25,250]]);
       select(gustFields,'Windrichtung',{both:'Zufällig wechselnd',left:'Nach links',right:'Nach rechts'},device.gustDirection,value=>device.gustDirection=value);
       gustFields.hidden=!device.gusts;
      }
      setVisibility();
     }else{
     const numbers=item.kind==='animation'?
      [['limit','Gleichzeitig sichtbare Objekte',1,48],['size','Größe (%)',25,200],['speed','Geschwindigkeit (%)',25,250],
       ['opacity','Deckkraft (%)',5,100],['intensity','Intensität (%)',1,100],['duration','Dauer pro Objekt (s)',2,90]]:
      [['size','Größe (%)',25,200],['opacity','Deckkraft (%)',5,100],['intensity','Dichte (%)',1,100],['speed','Animationsgeschwindigkeit (%)',25,250]];
     const snowfall=item.kind==='animation'&&item.theme==='winter';
     const count=item.kind==='animation'?input(box,'Objekte pro Durchlauf','number',device.count,value=>device.count=value,1,32):null;
     for(const [key,title,min,max] of numbers){
      if(item.kind==='decoration'&&item.theme==='winter'&&key==='speed')continue;
      // Keep the existing opacity field on disk; expose inverse transparency for fireworks.
      if(key==='opacity'&&item.kind==='animation'&&item.theme==='newyear')input(box,'Transparenz (%) · 0 = deckend','number',100-device.opacity,value=>device.opacity=100-value,0,100);
      else input(box,title,'number',device[key],value=>device[key]=value,min,max);
     }
     if(item.kind==='animation'){
      const fixed=input(box,'Festes Intervall (s)','number',device.interval,value=>device.interval=value,1,900);
      const min=input(box,'Minimales Intervall (s)','number',device.minInterval,value=>{device.minInterval=value;max.min=value;if(device.maxInterval<value){device.maxInterval=value;max.value=value;}},1,900);
      const max=input(box,'Maximales Intervall (s)','number',device.maxInterval,value=>device.maxInterval=value,device.minInterval,900);
      select(box,'Laufrichtung',{both:'Wechselnd',left:'Nach links',right:'Nach rechts'},device.direction,value=>device.direction=value);
      const sound=check(box,'Ton bei Durchlauf',device.sound,value=>device.sound=value);
      const intervalVisibility=()=>{
       fixed.parentElement.hidden=device.random||device.continuous;
       min.parentElement.hidden=max.parentElement.hidden=!device.random||device.continuous;
       sound.parentElement.hidden=device.continuous;
      };
      if(snowfall){
       const countLabel=count.parentElement.firstElementChild;
       const modeLabels={fixed:'Festes Intervall',random:'Zufälliges Intervall',continuous:'Kontinuierlich'};
       const describeMode=()=>{countLabel.textContent=device.continuous?'Flocken im Dauerbetrieb':'Objekte pro Durchlauf';intervalVisibility();};
       select(box,'Wiedergabe',modeLabels,device.continuous?'continuous':device.random?'random':'fixed',value=>{
        device.continuous=value==='continuous';device.random=value==='random';describeMode();
       });
       describeMode();
      }else{
       check(box,'Zufälliges Intervall',device.random,value=>{device.random=value;intervalVisibility();});
       intervalVisibility();
      }
      const extra={christmas:'Zusätzlich Schneefall',easter:'Ostereier fallen lassen',marksmen:'Schützenfestzug mit Fahnen'}[item.theme];
      if(extra)check(box,extra,device.extra,value=>device.extra=value);
     }else if(item.theme!=='winter')check(box,'Dekoration sanft animieren',device.twinkle,value=>device.twinkle=value);
     }
     if(item.kind==='decoration'){
      const headings=group(box,'Beschriftungen dekorieren');
      check(headings,'Kopfzeile inkl. Uhrzeit dekorieren',device.decorateHeader,value=>device.decorateHeader=value);
      check(headings,'Tabellen- und Kastenüberschriften dekorieren',device.decorateHeadings,value=>device.decorateHeadings=value);
     }
     const positions=group(box,item.kind==='decoration'?'Zusätzliche Randdekoration':'Anzeigebereiche');
     for(const [area,title] of Object.entries(M.areas)){
      if(item.kind==='animation'&&['panels','ticker'].includes(area))continue;
      check(positions,title,device.areas.includes(area),value=>{
       device.areas=value?[...device.areas,area]:device.areas.filter(current=>current!==area);
      });
     }
    }
    if(!weather)actions.append(button('Jetzt starten',()=>{
     const enabled=M.keys.some(surface=>seasonal[surface][item.kind]&&item[surface].enabled);
     if(!enabled||!item.enabled){status.textContent='Aktiviere den Eintrag und den passenden Geräteschalter.';return;}
     item.runUntil=now()+60000;window.KCSeasonalOverlay.unlock(item.app.sound);save();
    }));
    if(item.runUntil>now())actions.append(button('Manuellen Start beenden',()=>{item.runUntil=0;save();}));
    const manage=section(form,'Eintrag verwalten',item.id+'-manage');
    const management=create('div','','seasonal-actions');manage.append(management);
    input(management,'Name (optional)','text',item.title,value=>{item.title=value;refreshStatus();});
    const duplicate=button('Duplizieren',()=>{
     const copy=M.entry({...item,id:id(),title:M.title(item)+' (Kopie)',runUntil:0,tvPreviewUntil:0});
     seasonal.entries.splice(seasonal.entries.indexOf(item)+1,0,copy);expanded.add(copy.id);draw();
    });
    duplicate.disabled=busy||seasonal.entries.length>=32;
    management.append(duplicate,button('Löschen',()=>{seasonal.entries.splice(seasonal.entries.indexOf(item),1);expanded.delete(item.id);draw();}));
    row.dataset.seasonalEntry=item.id;
   }
   refreshStatus();
  }
  function refreshStatus(){
   if(statusTimer!==null)clearTimeout(statusTimer);
   statusTimer=null;if(!host.isConnected)return;
   const time=now(),running=[];
   let change=Infinity;
   for(const item of seasonal.entries){
    const state=M.status(item,time,events),row=Array.from(list.querySelectorAll('[data-seasonal-entry]')).find(el=>el.dataset.seasonalEntry===item.id);
    const targets=M.keys.filter(surface=>seasonal[surface][item.kind]&&item[surface].enabled);
    const enabled=item.enabled&&targets.length>0;
    if(enabled&&state.active)running.push(M.title(item)+' ('+targets.map(surface=>deviceNames[surface]).join(' und ')+')');
    const previewUntil=Math.max(item.tvPreviewUntil,seasonal.tvPreview?.id===item.id?seasonal.tvPreview.tvPreviewUntil:0);
    const testing=previewUntil>time;
    const text=testing?'TV-Test läuft':!item.enabled?'Ausgeschaltet':!devicesEnabled(item)?'Kein Zielgerät':!enabled?'Geräteschalter aus':state.active?'Aktiv':'Wartet auf Termin';
    if(testing)change=Math.min(change,previewUntil);
    if(row){
     const issue=M.error({entries:[item]});
     const message=row.querySelector('.seasonal-schedule-message');
     message.textContent=issue?issue.slice(M.title(item).length+3):'';
     message.hidden=!issue;
     row.querySelector('summary').firstChild.textContent=M.title(item);
     const devices=M.keys.filter(surface=>item[surface].enabled).map(surface=>surface==='tv'?'TV':'App');
     row.querySelector('.seasonal-entry-status').textContent=[text,devices.join(' + '),!state.active&&state.next?'ab '+M.label(state.next[0]):''].filter(Boolean).join(' · ');
     const rules=item.schedules;
     row.querySelector('.seasonal-section > summary').textContent='Zeitplanung · '+(rules.length===1?M.modes[rules[0].mode]:rules.length?rules.length+' Regeln':'Ohne Zeitregeln');
    }
    change=Math.min(change,state.change);
   }
   const display=running.length?'Aktiv laut Einstellungen · '+running.join(', '):'';
   overview.hidden=!display;
   if(overview.textContent!==display)overview.textContent=display;
   if(Number.isFinite(change))statusTimer=setTimeout(refreshStatus,Math.min(60000,Math.max(20,change-time+10)));
  }
  for(const surface of M.keys){
   const box=group(controls,deviceNames[surface]);
   check(box,'Animationen',seasonal[surface].animation,value=>{seasonal[surface].animation=value;refreshStatus();});
   check(box,'Dekorationen',seasonal[surface].decoration,value=>{seasonal[surface].decoration=value;refreshStatus();});
  }
  draw();
 }
 function stopPreview(){preview?.dispose();preview=null;for(const box of document.querySelectorAll('.seasonal-preview'))box.hidden=true;}
 window.KCSeasonalSettings=Object.freeze({render,stopPreview});
})();

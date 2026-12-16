/* Editor for the seasonal configuration in the existing Dashboard settings. */
(() => {
 const M=window.KCSeasonalSchedule;
 const deviceNames={app:'Haupt-App',tv:'TV-Dashboard'};
 let preview=null,expanded=new Set(),lastScope='',statusTimer=null;
 const id=()=>'season-'+(window.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2));
 function create(tag,text,cls){
  const node=document.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node;
 }
 const devicesEnabled=item=>M.keys.some(surface=>item[surface].enabled);
 function render(host,seasonal,{save,busy=false,events=[],scope=''}){
  if(scope!==lastScope){expanded=new Set();lastScope=scope;}
  preview?.dispose();preview=null;
  if(statusTimer!==null){clearTimeout(statusTimer);statusTimer=null;}
  const controls=create('div','','seasonal-device-switches'),list=create('div','','seasonal-entry-list');
  const overview=create('div','','seasonal-active-summary');
  overview.setAttribute('role','status');
  host.append(controls,overview,list);
  let addTheme='winter',addKind='animation';
  const detailsState=new Map(),surfaceByItem=new Map();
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
   el.oninput=()=>{if(type!=='number'||el.value!==''&&el.validity.valid)change(type==='number'?el.valueAsNumber:el.value);};
   return field(parent,label,el);
  }
  function select(parent,label,options,value,change){
   const el=create('select');el.disabled=busy;
   for(const [key,text] of Object.entries(options)){const option=create('option',text);option.value=key;el.append(option);}
   el.value=value;el.onchange=()=>change(el.value);return field(parent,label,el);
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
    select(fields,'Motiv',item.kind==='decoration'?M.decorations:M.effects,item.theme,value=>{item.theme=value;draw();});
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
      const box=group(scheduleList,'Zeitsteuerung '+(index+1));
      select(box,'Aktivierung',M.modes,rule.mode,value=>{rule.mode=value;schedules();refreshStatus();});
      if(!['always','manual'].includes(rule.mode)){
       select(box,'Wiederholung',M.repetitions,rule.repeat,value=>{rule.repeat=value;schedules();refreshStatus();});
       if(rule.repeat==='easter'){
        input(box,'Tage relativ zu Ostersonntag','number',rule.easterOffset,value=>{rule.easterOffset=value;refreshStatus();},-60,60);
        if(rule.mode==='range')input(box,'Zeitraum in Tagen','number',rule.easterDays,value=>{rule.easterDays=value;refreshStatus();},1,60);
       }else{
        input(box,rule.mode==='range'?'Startdatum':rule.mode==='evening'?'Datum des Ereignisses':'Datum','date',rule.start,value=>{rule.start=value;refreshStatus();});
        if(rule.mode==='range')input(box,'Enddatum einschließlich','date',rule.end,value=>{rule.end=value;refreshStatus();});
       }
       if(rule.mode==='instant'){
        input(box,'Uhrzeit in Berlin','time',rule.time,value=>{rule.time=value;refreshStatus();});
        input(box,'Aktiv für Minuten','number',rule.minutes,value=>{rule.minutes=value;refreshStatus();},1,1440);
       }
       if(rule.mode==='evening')input(box,'Ersatzzeitraum vor dem Ereignis (Tage)','number',rule.daysBefore,value=>{rule.daysBefore=value;refreshStatus();},1,60);
      }
      box.append(button('Zeitraum entfernen',()=>{item.schedules.splice(index,1);schedules();refreshStatus();}));
     }
     const addSchedule=button('Zeitraum hinzufügen',()=>{item.schedules.push(M.schedule({mode:'range'}));schedules();});
     addSchedule.disabled=busy||item.schedules.length>=12;scheduleList.append(addSchedule);
    };
    schedules();
    const display=section(form,item.kind==='animation'?'Darstellung und Ton':'Darstellung',item.id+'-display');
    const profiles=create('div','','seasonal-profiles');display.append(profiles);
    let shownSurface=surfaceByItem.get(item.id)||M.keys.find(surface=>item[surface].enabled)||'app';
    const panels=new Map();
    const actions=create('div','','seasonal-actions');form.append(actions);
    const previewBox=create('div','','seasonal-preview');
    previewBox.hidden=true;previewBox.setAttribute('aria-label','Lokale Vorschau');form.append(previewBox);
    const showPreview=()=>{
     preview?.dispose();
     for(const other of host.querySelectorAll('.seasonal-preview'))other.hidden=true;
     previewBox.hidden=false;
     preview=window.KCSeasonalOverlay.mount(shownSurface,previewBox,true);
     preview.show(item,M.device(item[shownSurface],item));
     previewBox.scrollIntoView({block:'nearest'});
    };
    const previewButton=button('Vorschau '+deviceNames[shownSurface],showPreview);
    select(actions,'Gerät für Vorschau und Darstellung',deviceNames,shownSurface,value=>{
     shownSurface=value;surfaceByItem.set(item.id,value);
     previewButton.textContent='Vorschau '+deviceNames[value];
     for(const [surface,panel] of panels)panel.hidden=surface!==value;
     if(!previewBox.hidden){preview?.dispose();preview=null;previewBox.hidden=true;}
    });
    actions.append(previewButton,button('Am TV testen',()=>{
     item.tvPreviewUntil=Date.now()+60000;save();
    }));
    if(item.tvPreviewUntil>Date.now())actions.append(button('TV-Test beenden',()=>{item.tvPreviewUntil=0;save();}));
    for(const surface of M.keys){
     const device=item[surface],box=group(profiles,deviceNames[surface]);
     panels.set(surface,box);box.hidden=surface!==shownSurface;
     const numbers=item.kind==='animation'?
      [['count','Objekte pro Durchlauf',1,32],['limit','Gleichzeitig sichtbare Objekte',1,48],['size','Größe (%)',25,200],['speed','Geschwindigkeit (%)',25,250],
       ['opacity','Deckkraft (%)',5,100],['intensity','Intensität (%)',1,100],['duration','Dauer pro Objekt (s)',2,90]]:
      [['size','Größe (%)',25,200],['opacity','Deckkraft (%)',5,100],['intensity','Dichte (%)',1,100],['speed','Geschwindigkeit der Lichter (%)',25,250]];
     for(const [key,title,min,max] of numbers)input(box,title,'number',device[key],value=>device[key]=value,min,max);
     if(item.kind==='animation'){
      const fixed=input(box,'Festes Intervall (s)','number',device.interval,value=>device.interval=value,1,900);
      const min=input(box,'Minimales Intervall (s)','number',device.minInterval,value=>{device.minInterval=value;max.min=value;if(device.maxInterval<value){device.maxInterval=value;max.value=value;}},1,900);
      const max=input(box,'Maximales Intervall (s)','number',device.maxInterval,value=>device.maxInterval=value,device.minInterval,900);
      const intervalVisibility=()=>{fixed.parentElement.hidden=device.random;min.parentElement.hidden=max.parentElement.hidden=!device.random;};
      check(box,'Zufälliges Intervall',device.random,value=>{device.random=value;intervalVisibility();});intervalVisibility();
      select(box,'Laufrichtung',{both:'Wechselnd',left:'Nach links',right:'Nach rechts'},device.direction,value=>device.direction=value);
      check(box,'Ton bei Durchlauf',device.sound,value=>device.sound=value);
      const extra={christmas:'Zusätzlich Schneefall',easter:'Ostereier fallen lassen',marksmen:'Schützenfestzug mit Fahnen'}[item.theme];
      if(extra)check(box,extra,device.extra,value=>device.extra=value);
     }else check(box,'Lichter sanft animieren',device.twinkle,value=>device.twinkle=value);
     const positions=group(box,'Anzeigebereiche');
     for(const [area,title] of Object.entries(M.areas)){
      if(item.kind==='animation'&&['panels','ticker'].includes(area))continue;
      check(positions,title,device.areas.includes(area),value=>{
       device.areas=value?[...device.areas,area]:device.areas.filter(current=>current!==area);
      });
     }
    }
    actions.append(button('Jetzt starten',()=>{
     const enabled=M.keys.some(surface=>seasonal[surface][item.kind]&&item[surface].enabled);
     if(!enabled||!item.enabled){status.textContent='Aktiviere den Eintrag und den passenden Geräteschalter.';return;}
     item.runUntil=Date.now()+60000;window.KCSeasonalOverlay.unlock(item.app.sound);save();
    }));
    if(item.runUntil>Date.now())actions.append(button('Manuellen Start beenden',()=>{item.runUntil=0;save();}));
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
   const now=Date.now(),running=[];
   let change=Infinity;
   for(const item of seasonal.entries){
    const state=M.status(item,now,events),row=Array.from(list.querySelectorAll('[data-seasonal-entry]')).find(el=>el.dataset.seasonalEntry===item.id);
    const targets=M.keys.filter(surface=>seasonal[surface][item.kind]&&item[surface].enabled);
    const enabled=item.enabled&&targets.length>0;
    if(enabled&&state.active)running.push(M.title(item)+' ('+targets.map(surface=>deviceNames[surface]).join(' und ')+')');
    const testing=item.tvPreviewUntil>now;
    const text=testing?'TV-Test läuft':!item.enabled?'Ausgeschaltet':!devicesEnabled(item)?'Kein Zielgerät':!enabled?'Geräteschalter aus':state.active?'Aktiv':'Wartet auf Termin';
    if(testing)change=Math.min(change,item.tvPreviewUntil);
    if(row){
     row.querySelector('summary').firstChild.textContent=M.title(item);
     const devices=M.keys.filter(surface=>item[surface].enabled).map(surface=>surface==='tv'?'TV':'App');
     row.querySelector('.seasonal-entry-status').textContent=[text,devices.join(' + '),state.next?'ab '+M.label(state.next[0]):''].filter(Boolean).join(' · ');
     const rules=item.schedules;
     row.querySelector('.seasonal-section > summary').textContent='Zeitplanung · '+(rules.length===1?M.modes[rules[0].mode]:rules.length?rules.length+' Regeln':'Ohne Zeitregeln');
    }
    change=Math.min(change,state.change);
   }
   const display=running.length?'Aktiv laut Einstellungen · '+running.join(', '):'';
   overview.hidden=!display;
   if(overview.textContent!==display)overview.textContent=display;
   if(Number.isFinite(change))statusTimer=setTimeout(refreshStatus,Math.min(60000,Math.max(20,change-now+10)));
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

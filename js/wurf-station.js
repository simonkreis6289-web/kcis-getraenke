import {stationClient,validClub,validCode} from './station-client.js?v=20261209-v370';

const $=id=>document.getElementById('wurf-'+id);
const clubKey='kc-wurf-club',phonePendingKey='kc-wurf-lan-pending';
const element=(tag,text,className)=>{
 const node=document.createElement(tag);node.textContent=text;
 if(className)node.className=className;
 return node;
};
const button=(text,action,{disabled=false,pressed}={})=>{
 const node=element('button',text);node.type='button';node.disabled=disabled;node.onclick=action;
 if(pressed!==undefined)node.setAttribute('aria-pressed',String(pressed));
 return node;
};

const specials={
 kranz:{icon:'👑',title:'Kranz!'},
 '9er':{icon:'🎯',title:'Alle Neune!'},
 gosse:{icon:'💀',title:'Gosse!'},
 miss:{icon:'🎳',title:'Durchgeworfen!'},
 vorbei:{icon:'🎳',title:'Vorbeigeworfen!'}
};
function throwDisplay(shot){
 const pins=Array.isArray(shot.pins)?shot.pins.length:shot.pins;
 const kind=shot.kind==='pins'&&pins===9?'9er':shot.game==='tor'&&shot.kind==='miss'?'vorbei':shot.kind;
 return {kind,...(specials[kind]||{icon:'✓',title:pins+' Holz'})};
}
function gameIcon(symbol){
 const icon=element('span',symbol,'wurf-game-icon');
 icon.setAttribute('aria-hidden','true');
 return icon;
}

export async function startWurfStation(panel=null){
 const pendingKey=panel?'kc-panel-pending':phonePendingKey;
 const client=panel?null:stationClient(true,'wurf'),query=new URLSearchParams(location.hash.slice(1));
 const fromQR=!panel&&validClub(query.get('club'))&&validCode(query.get('code'));
 const club=panel?panel.device.club:fromQR?query.get('club'):localStorage.getItem(clubKey),code=fromQR?query.get('code'):'';
 if(!validClub(club)){$('status').textContent='Zum Verbinden den QR-Code unter Verwaltung → Wurfstation scannen.';return;}
 const identity=panel?{uid:panel.device.id}:await client.user();
 let root,control,pairing,direct=false,link,linkGeneration='',feedback='',error='',result=null;
 let draft={stamp:'',pins:[],place:null,shot:null};
 let pending,nextTap=0;
 try{pending=JSON.parse(localStorage.getItem(pendingKey)||'null');}catch{pending=null;}
 if(pending?.club!==club||pending?.uid!==identity.uid||panel&&pending.generation!==panel.device.generation)pending=null;
 const paired=()=>control?.uid===identity.uid;
 const context=()=>root?.turn;
 const stamp=turn=>turn?JSON.stringify([turn.evening,turn.key,turn.turn,turn.focus,turn.name,turn.team,turn.names,turn.places]):'';
 function render(){
  draw();
  if(panel){
   panel.layout($('board'),context());
   panel.toolbar(direct?root:null,!!pending||!!draft.shot,(action,fields)=>{
    const bar=root?.controls;
    if(!bar||!direct||pending||draft.shot)return;
    enqueue(bar.evening,{...bar.scope,panelAction:action,...fields});
   });
  }
 }
 function draw(){
  const turn=context(),turnStamp=stamp(turn);
  if(draft.stamp!==turnStamp){
   if(draft.shot&&!pending){feedback=KCWurf.changed;result=null;}
   draft={stamp:turnStamp,pins:[],place:turn?.defaultPlace??null,shot:null};
  }
  if(!panel)$('pair').hidden=!code||paired()||pairing?.status!=='open';
  $('status').textContent=error||(panel?(direct?'Direkt verbunden':'Warte auf die Spielleitung …'):paired()?(direct?'Direkt mit Tablet verbunden':'Pausiert · warte auf WLAN-Direktverbindung'):
   pairing?.status==='requested'?'Kopplungsanfrage wartet auf Freigabe am Tablet.':
   pairing?.status==='rejected'?'Kopplungsanfrage abgelehnt.':
   'Zum Verbinden den QR-Code unter Verwaltung → Wurfstation scannen.');
  const status=$('status');
  status.dataset.connection=paired()&&direct&&!error?'live':'waiting';
  const notice=$('feedback');
  notice.classList.toggle('error',!!feedback&&!result);
  const message=result?.name?result.name+' · '+feedback:feedback;
  if(result){
   if(notice.dataset.kind!==result.kind||notice.querySelector('.wurf-result-copy span')?.textContent!==message){
    notice.dataset.kind=result.kind;
    const icon=gameIcon(result.icon),copy=element('div','','wurf-result-copy');
    copy.append(element('strong',result.title),element('span',message));
    notice.replaceChildren(icon,copy);
   }
  }else if(notice.textContent!==message||notice.dataset.kind){
   delete notice.dataset.kind;notice.textContent=message;
  }
  notice.hidden=!feedback;
  const board=$('board');board.hidden=!paired();board.replaceChildren();
  if(!paired()||!direct)return;
  if(!turn&&!pending){board.append(element('h2','Kein Spiel aktiv','wurf-empty'));return;}
  if(turn){
   const game=window.KCGameOverview?.catalog.find(game=>game.key===turn.key);
   const header=element('header','','wurf-game-title');
   header.append(gameIcon(game?.icon||'🎳'),element('h2',game?.title||turn.key));
   board.append(header);
   if(turn.team||turn.name){
    const name=turn.team?(root.groupSettings?.[turn.team]?.name||(turn.team==='T1'?'Team 1':'Team 2')):turn.name;
    const player=element('div','','wurf-turn'),copy=element('div');
    player.dataset.team=turn.team||'';
    copy.append(element('span',turn.team?'Mannschaft am Zug':'Am Wurf'),element('strong',name));
    player.append(turn.team?gameIcon('👥'):KCClubToasts.avatar(root,name),copy);
    if(panel)copy.lastElementChild.style.setProperty('--letters',Math.max(6,Array.from(name).length));
    board.append(player);
   }
  }
  if(panel&&turn?.info)board.append(element('p',turn.info,'panel-info'));
  if(pending){
   board.append(element('p','Wurf wartet auf Bestätigung durch das Tablet.','wurf-waiting'));
   board.append(button('Status prüfen / erneut senden',send));
   return;
  }
  const follow=root.follow;
  if(follow){
   board.append(element('h3',follow.label));
   const extra=element('div','','wurf-buttons');
   const apply=fields=>void submit(turn,{action:follow.action,fields});
   for(const option of follow.options)extra.append(button(option.label,()=>apply(option.fields)));
   if(follow.number){
    const {min,max,step,field}=follow.number,form=document.createElement('form'),input=document.createElement('input');
    input.type=field==='stake'?'text':'number';input.inputMode=field==='stake'?'decimal':'numeric';
    if(field!=='stake'){input.min=min;input.max=max;input.step=step;}
    input.required=true;
    input.setAttribute('aria-label',follow.label);
    const save=element('button','Übernehmen','station-primary');
    form.onsubmit=event=>{event.preventDefault();apply({[field]:field==='stake'?KCExpansionGames.parseStake(input.value):input.valueAsNumber});};
    form.append(input,save);extra.append(form);
   }
   if(follow.cards){
    const boxes=follow.cards.map((card,index)=>{
     const label=element('label',String(card.pins??card)),input=document.createElement('input');
     input.type='checkbox';input.value=String(index);label.prepend(input);extra.append(label);return input;
    });
    extra.append(button('Markierte tauschen / alle behalten',()=>apply({indices:boxes.filter(box=>box.checked).map(box=>Number(box.value))})));
   }
   board.append(extra);
   if(!follow.optional)return;
  }
  if(!turn.team&&!turn.name){board.append(element('p','Kein offener Wurfplatz.'));return;}
  if(turn.team&&!turn.names.length){board.append(element('p','Keine anwesenden Spieler im Team am Zug.'));return;}
  if(draft.shot){
   const preview=throwDisplay(draft.shot);
   const selection=element('p','','wurf-preview');
   selection.dataset.kind=preview.kind;
   selection.append(gameIcon(preview.icon),element('strong',preview.title.replace(/!$/,'')));
   board.append(selection);
   const options=element('div','','wurf-buttons');
   if(draft.shot.kind==='kranz'&&turn.rule?.mode==='choose'&&draft.shot.kranzValue===undefined){
    board.append(element('h3','Kranzwertung wählen'));
    for(const n of KCKranzPolicy.values(turn.key))options.append(button(String(n),()=>{
     draft.shot={...draft.shot,kranzValue:n};
     if(turn.team)render();else void submit(turn,draft.shot);
    }));
   }else{
    board.append(element('h3','Wer hat geworfen?'));
    options.classList.add('kc-wurf-names');
    for(const name of turn.names){
     const key=button('',()=>void submit(turn,{...draft.shot,thrower:name}));
     key.append(KCClubToasts.avatar(root,name),element('span',name));
     options.append(key);
    }
   }
   const cancel=button('Abbrechen',()=>{draft.shot=null;draft.pins=[];render();});
   cancel.className='wurf-cancel';board.append(options,cancel);
   return;
  }
  const choose=(kind,pins)=>{
   if(stamp(context())!==turnStamp||pending)return;
   const shot={kind,...(pins!==undefined?{pins}:{}),...(turn.places.length?{place:draft.place}:{})};
   feedback='';result=null;
   if(turn.team||kind==='kranz'&&turn.rule?.mode==='choose'){draft.shot=shot;render();}
   else void submit(turn,shot);
  };
  if(turn.places.length){
   board.append(element('h3',turn.key==='lotterie'?'Offene Spalte '+(turn.defaultPlace+1):'Freie Stelle wählen'));
   const choices=element('div','',panel?'wurf-buttons panel-places':'wurf-buttons');
   if(panel&&turn.digits){
    choices.classList.add('panel-digits');
    ['Hunderter','Zehner','Einer'].forEach((label,place)=>{
     const free=turn.places.includes(place);
     const tile=button('',()=>{draft.place=place;render();},{disabled:!free,pressed:place===draft.place});
     tile.append(element('span',label),element('strong',free?'–':String(turn.digits[place]??'×')));
     choices.append(tile);
    });
   }else for(const place of turn.places)choices.append(button(turn.key==='lotterie'?'Spalte '+(place+1):['Hunderter','Zehner','Einer'][place],()=>{
    draft.place=place;render();
   },{pressed:place===draft.place}));
   board.append(choices);
  }
  const keys=[];
  if(turn.rack){
   board.append(element('h3','Gefallene Kegel antippen'));
   const rack=element('div','','wurf-lane');
   rack.innerHTML=clubGameRack({standing:turn.rack,selected:draft.pins,buttons:true,
    prices:turn.pinCents});
   for(const pin of rack.querySelectorAll('button[data-club-pin]')){
    pin.removeAttribute('onclick');pin.onclick=()=>{
     const n=Number(pin.dataset.clubPin);
     draft.pins=draft.pins.includes(n)?draft.pins.filter(x=>x!==n):[...draft.pins,n];
     render();
     board.querySelector('button[data-club-pin="'+n+'"]')?.focus({preventScroll:true});
    };
   }
   board.append(rack);
   const hit=button(draft.pins.length?draft.pins.length+' Holz übernehmen':'Treffer übernehmen',()=>{
    const kranz=turn.key==='tor'&&turn.rack.length===9&&draft.pins.length===8&&!draft.pins.includes(5);
    choose(kranz?'kranz':'pins',kranz?undefined:draft.pins.slice());
   },{disabled:!draft.pins.length});
   hit.className='station-primary wurf-hit';board.append(hit);
   if(['hektik','duell','swingerclub'].includes(turn.key)){
    const vorbei=button('Vorbeigeworfen',()=>choose('vorbei'));
    vorbei.className='wurf-rack-miss';board.append(vorbei);
   }
  }else{
   for(let n=1;n<=(turn.maxPins??9);n++){
    const nine=n===9&&turn.team;
    const key=button(String(n),()=>choose(nine?'9er':'pins',nine?undefined:n));
    key.dataset.pin=String(n);keys.push(key);
   }
  }
  const miss=button(turn.key==='tor'?'Vorbeigeworfen':'Durchgeworfen',()=>choose('miss'));
  if(turn.key==='tor')miss.dataset.missLabel='Vorbeigeworfen';
  keys.push(miss);
  if(turn.key==='sechstage'){
   const vorbei=button('Vorbeigeworfen',()=>choose('vorbei'));
   vorbei.dataset.throwKind='vorbei';
   keys.push(vorbei);
  }
  keys.push(button(turn.key==='haustief'?'Gosse (9 im Spiel)':panel&&turn.key==='haushoch'?'Gosse (0 im Spiel)':'Gosse',()=>choose('gosse')));
  if((!turn.rack||turn.rack.length===9)&&!(turn.maxPins<9)){
   keys.push(button(turn.rule?KCKranzPolicy.label(turn.rule):'Kranz',()=>choose('kranz')));
  }
  board.append(buildGameThrowKeypad(keys,null,{showUnavailable:false}));
 }
 function updateView(view){
  if(!view||root&&view.sequence<root.sequence)return;
  if(panel&&root&&!pending&&JSON.stringify(root.controls?.scope)!==JSON.stringify(view.controls?.scope)){
   feedback='';result=null;
  }
  root=view;
 }
 function finish(receipt){
  if(pending?.id!==receipt?.id||!['applied','rejected'].includes(receipt.status))return;
  const shot=pending.payload;
  updateView(receipt.view);
  pending=null;localStorage.removeItem(pendingKey);
  // A purchase doesn't consume a turn. Keep a prepared place or rack selection.
  if(!panel||!shot.panelAction)draft={stamp:'',pins:[],place:null,shot:null};
  result=receipt.status==='applied'
   ?(panel&&shot.panelAction?{kind:'action',icon:'✓',title:shot.panelAction==='buy'?'Wurf gekauft':'Rückgängig gemacht',name:shot.buyer}
    :shot.action?{kind:'action',icon:'✓',title:'Übernommen'}:{...throwDisplay(shot),name:shot.thrower||shot.player})
   :null;
  feedback=receipt.status==='applied'?'Am Tablet gespeichert':(receipt.description||'Wurf abgelehnt');
  render();
 }
 function send(){
  if(!pending||!direct)return;
  if(!link.sendMessage({type:'throw',id:pending.id,evening:pending.evening,payload:pending.payload})){
   direct=false;
   feedback='Direktverbindung unterbrochen. Der Auftrag kann nach dem Wiederverbinden geprüft werden.';
   render();
  }
 }
 function submit(turn,fields){
  if(pending||!paired()||!direct||stamp(turn)!==stamp(context()))return;
  if(panel&&Date.now()<nextTap)return;
  enqueue(turn.evening,KCWurf.envelope(turn,fields));
 }
 function enqueue(evening,payload){
  const request={id:'wurf_'+crypto.randomUUID(),club,uid:identity.uid,generation:control.generation,evening,payload};
  try{localStorage.setItem(pendingKey,JSON.stringify(request));}
  catch{feedback='Wurfauftrag konnte nicht auf dem Gerät gespeichert werden.';result=null;render();return;}
  if(panel)nextTap=Date.now()+420;
  pending=request;feedback='';result=null;render();send();
 }
 function heartbeat(){if(paired()&&navigator.onLine)void client.heartbeat(club,control).catch(()=>{});}
 function stopLink(){
  const previous=link;link=null;linkGeneration='';direct=false;
  root=null;previous?.close();
 }
 const failed=()=>{stopLink();error='Keine Wurffreigabe für dieses Gerät.';render();};
 function watchControl(){
  client.watchControl(club,value=>{
   control=value;error='';
   if(!paired())stopLink();
   else if(linkGeneration!==control.generation){
    stopLink();linkGeneration=control.generation;
    if(pending&&pending.generation!==linkGeneration){pending=null;localStorage.removeItem(pendingKey);}
    localStorage.setItem(clubKey,club);heartbeat();
    const generation=linkGeneration;
    link=window.KCWurfLink?.create({
     role:'viewer',club,control,api:window.firestoreApi,
     onStatus(status){
      if(generation!==linkGeneration||direct===status.direct)return;
      direct=status.direct;
      if(!direct)root=null;
      render();
     },
     onFrame(frame){
      if(generation!==linkGeneration)return;
      updateView(frame.state);render();
     },
     onMessage(message){
      if(generation===linkGeneration&&message?.type==='receipt')finish(message);
     }
    });
    if(!link)error='Dieser Browser kann keine WLAN-Direktverbindung aufbauen.';
   }
   render();
  },failed);
 }
 if(panel){
  control={uid:identity.uid,generation:panel.device.generation};
  link=panel.connect({
   onStatus(status){
    if(status.direct===direct)return;
    direct=status.direct;
    if(!direct){root=null;draft={stamp:'',pins:[],place:null,shot:null};}
    render();
   },
   onFrame(frame){updateView(frame.state);render();},
   onMessage(message){if(message?.type==='receipt')finish(message);}
  });
  if(!link)error='Dieser Browser unterstützt keine WLAN-Direktverbindung.';
  render();return;
 }
 if(code){
  client.watchPairing(club,code,value=>{
   pairing=value;
   if(value?.status==='approved'){history.replaceState(null,'',location.pathname);watchControl();}
   render();
  },failed);
  $('pair').onsubmit=async event=>{
   event.preventDefault();
   const label=$('device').value.trim();if(!label)return;
   const submit=$('pair').querySelector('button');submit.disabled=true;
   try{await client.requestPairing(club,code,label);}
   catch(err){error=err.message;render();}
   finally{submit.disabled=false;}
  };
 }else watchControl();
 addEventListener('online',()=>{heartbeat();link?.refresh();});
 setInterval(heartbeat,30000);
 render();
}

import {stationClient,validClub,validCode} from './station-client.js?v=20261208-v366';

const $=id=>document.getElementById('wurf-'+id);
const clubKey='kc-wurf-club',pendingKey='kc-wurf-pending';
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

export async function startWurfStation(){
 const client=stationClient(true,'wurf'),query=new URLSearchParams(location.hash.slice(1));
 const fromQR=validClub(query.get('club'))&&validCode(query.get('code'));
 const club=fromQR?query.get('club'):localStorage.getItem(clubKey),code=fromQR?query.get('code'):'';
 if(!validClub(club)){$('status').textContent='Zum Verbinden den QR-Code unter Verwaltung → Wurfstation scannen.';return;}
 const identity=await client.user();
 let root,control,pairing,online=false,sending=false,stopReceipt,feedback='',error='',result=null;
 let draft={stamp:'',pins:[],place:null,shot:null};
 let waitingForRevision=0;
 const waitingForRoot=()=>waitingForRevision>Number(root?.syncRevision||0);
 let pending;
 try{pending=JSON.parse(localStorage.getItem(pendingKey)||'null');}catch{pending=null;}
 if(pending?.club!==club||pending?.uid!==identity.uid)pending=null;
 const paired=()=>control?.uid===identity.uid;
 const context=()=>KCWurf.context(root);
 const stamp=turn=>turn?JSON.stringify([turn.evening,turn.key,turn.turn,turn.focus,turn.name,turn.team,turn.names,turn.places]):'';
 function render(){
  const turn=context(),turnStamp=stamp(turn);
  if(draft.stamp!==turnStamp){
   if(draft.shot&&!pending){feedback=KCWurf.changed;result=null;}
   draft={stamp:turnStamp,pins:[],place:turn?.defaultPlace??null,shot:null};
  }
  $('pair').hidden=!code||paired()||pairing?.status!=='open';
  $('status').textContent=error||(paired()?(online&&navigator.onLine?'Verbunden':'Offline · warte auf Firebase'):
   pairing?.status==='requested'?'Kopplungsanfrage wartet auf Freigabe am Tablet.':
   pairing?.status==='rejected'?'Kopplungsanfrage abgelehnt.':
   'Zum Verbinden den QR-Code unter Verwaltung → Wurfstation scannen.');
  const status=$('status');
  status.dataset.connection=paired()&&online&&navigator.onLine&&!error?'live':'waiting';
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
  if(!paired())return;
  if(!turn&&!pending&&!waitingForRoot()){board.append(element('h2','Kein Spiel aktiv','wurf-empty'));return;}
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
    board.append(player);
   }
  }
  if(pending){
   board.append(element('p','Wurf wartet auf Bestätigung durch das Tablet.','wurf-waiting'));
   if(!sending)board.append(button('Status prüfen / erneut senden',()=>void send(),{disabled:!navigator.onLine}));
   return;
  }
  if(waitingForRoot()){
   board.append(element('p','Aktueller Spielzug wird geladen …','wurf-waiting'));
   return;
  }
  if(!online||!navigator.onLine)return;
  const follow=KCWurf.followUp(turn);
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
   const choices=element('div','','wurf-buttons');
   for(const place of turn.places)choices.append(button(turn.key==='lotterie'?'Spalte '+(place+1):['Hunderter','Zehner','Einer'][place],()=>{
    draft.place=place;render();
   },{pressed:place===draft.place}));
   board.append(choices);
  }
  const keys=[];
  if(turn.rack){
   board.append(element('h3','Gefallene Kegel antippen'));
   const rack=element('div','','wurf-lane');
   rack.innerHTML=clubGameRack({standing:turn.rack,selected:draft.pins,buttons:true,
    prices:turn.key==='tageskurs'?turn.state.config.pinCents:undefined});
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
   if(['hektik','duell'].includes(turn.key)){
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
  keys.push(button(turn.key==='haustief'?'Gosse (9 im Spiel)':'Gosse',()=>choose('gosse')));
  if((!turn.rack||turn.rack.length===9)&&!(turn.maxPins<9)){
   keys.push(button(turn.rule?KCKranzPolicy.label(turn.rule):'Kranz',()=>choose('kranz')));
  }
  board.append(buildGameThrowKeypad(keys,null,{showUnavailable:false}));
 }
 function finish(id,receipt){
  if(pending?.id!==id||!receipt||!['applied','rejected'].includes(receipt.status))return;
  const {entry}=pending;
  const revision=Number(receipt.syncRevision);
  waitingForRevision=revision>0?revision:Infinity;
  stopReceipt?.();stopReceipt=null;pending=null;localStorage.removeItem(pendingKey);
  draft={stamp:'',pins:[],place:null,shot:null};
  const shot=entry.payload;
  result=receipt.status==='applied'
   ?(shot.action?{kind:'action',icon:'✓',title:'Übernommen'}:{...throwDisplay(shot),name:shot.thrower||shot.player})
   :null;
  feedback=receipt.status==='applied'?(shot.action?'Spielauswahl gebucht':'Wurf gebucht'):(receipt.result?.description||'Wurf abgelehnt');
  render();
  if(!Number.isFinite(waitingForRevision)){
   // Older receipts did not carry a revision. Keep their compatibility read.
   void client.readRoot(club).then(latest=>{
    if(waitingForRevision!==Infinity)return;
    if(latest){
     waitingForRevision=0;
     updateRoot(latest);
    }else{online=false;render();}
   }).catch(()=>{online=false;render();});
  }
 }
 function watchReceipt(){
  stopReceipt?.();
  const id=pending?.id;
  if(id)stopReceipt=client.watchCommand(club,id,row=>finish(id,row),()=>{});
 }
 async function send(){
  if(!pending||sending||!navigator.onLine)return;
  const request=pending;
  sending=true;render();
  try{
   const row=await client.submit(club,request.id,request.entry);
   if(row)finish(request.id,row);
  }catch(err){
   if(pending?.id!==request.id)return;
   const row=await client.readCommand(club,request.id).catch(()=>null);
   if(pending?.id!==request.id)return;
   if(row)finish(request.id,row);
   else if(err.code==='permission-denied'){
    stopReceipt?.();stopReceipt=null;pending=null;localStorage.removeItem(pendingKey);
    feedback='Wurf abgelehnt. Bitte Kegelabend und Gerätefreigabe prüfen.';
   }else feedback='Firebase hat den Auftrag noch nicht bestätigt. Bitte Status erneut prüfen.';
  }finally{sending=false;render();}
 }
 async function submit(turn,fields){
  if(pending||sending||waitingForRoot()||!paired()||!online||!navigator.onLine)return;
  const payload=KCWurf.envelope(turn,fields);
  try{
   KCWurf.check(root,turn.evening,payload,true);
   const request={id:'wurf_'+crypto.randomUUID(),club,uid:identity.uid,
    entry:{evening:turn.evening,generation:control.generation,payload}};
   localStorage.setItem(pendingKey,JSON.stringify(request));
   pending=request;feedback='';result=null;watchReceipt();await send();
  }catch(err){feedback=err.message;result=null;render();}
 }
 function heartbeat(){if(paired()&&navigator.onLine)void client.heartbeat(club,control).catch(()=>{});}
 const failed=()=>{error='Keine Wurffreigabe für dieses Gerät.';render();};
 function watchControl(){
  client.watchControl(club,value=>{
   control=value;error='';
   if(paired()){localStorage.setItem(clubKey,club);heartbeat();}
   render();
  },failed);
 }
 function updateRoot(value){
  if(Number(value?.syncRevision||0)>=Number(root?.syncRevision||0))root=value;
  online=true;render();
 }
 client.watchRoot(club,updateRoot,failed,()=>{online=false;render();});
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
 watchReceipt();
 if(pending)void send();
 addEventListener('online',()=>{heartbeat();if(pending)void send();render();});
 addEventListener('offline',()=>{online=false;render();});
 setInterval(heartbeat,30000);
 render();
}

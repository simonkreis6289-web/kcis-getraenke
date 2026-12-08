import {stationClient,validClub,validCode} from './station-client.js';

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

export async function startWurfStation(){
 const client=stationClient(true,'wurf'),query=new URLSearchParams(location.hash.slice(1));
 const fromQR=validClub(query.get('club'))&&validCode(query.get('code'));
 const club=fromQR?query.get('club'):localStorage.getItem(clubKey),code=fromQR?query.get('code'):'';
 if(!validClub(club)){$('status').textContent='Zum Verbinden den QR-Code unter Verwaltung → Wurfstation scannen.';return;}
 const identity=await client.user();
 let root,control,pairing,online=false,sending=false,stopReceipt,feedback='',error='';
 let draft={stamp:'',pins:[],place:null,shot:null};
 let pending;
 try{pending=JSON.parse(localStorage.getItem(pendingKey)||'null');}catch{pending=null;}
 if(pending?.club!==club||pending?.uid!==identity.uid)pending=null;
 const paired=()=>control?.uid===identity.uid;
 const context=()=>KCWurf.context(root);
 const stamp=turn=>turn?JSON.stringify([turn.evening,turn.key,turn.turn,turn.focus,turn.name,turn.team,turn.names,turn.places]):'';
 function render(){
  const turn=context(),turnStamp=stamp(turn);
  if(draft.stamp!==turnStamp){
   if(draft.shot&&!pending)feedback=KCWurf.changed;
   draft={stamp:turnStamp,pins:[],place:turn?.defaultPlace??null,shot:null};
  }
  $('pair').hidden=!code||paired()||pairing?.status!=='open';
  $('status').textContent=error||(paired()?(online&&navigator.onLine?'Verbunden':'Offline · warte auf Firebase'):
   pairing?.status==='requested'?'Kopplungsanfrage wartet auf Freigabe am Tablet.':
   pairing?.status==='rejected'?'Kopplungsanfrage abgelehnt.':
   'Zum Verbinden den QR-Code unter Verwaltung → Wurfstation scannen.');
  $('feedback').textContent=feedback;$('feedback').hidden=!feedback;
  const board=$('board');board.hidden=!paired();board.replaceChildren();
  if(!paired())return;
  if(pending){
   board.append(element('p','Wurf wartet auf Bestätigung durch das Tablet.'));
   if(!sending)board.append(button('Status prüfen / erneut senden',()=>void send(),{disabled:!navigator.onLine}));
   return;
  }
  if(!turn){board.append(element('h2','Kein Spiel aktiv'));return;}
  const title=window.KCGameOverview?.catalog.find(game=>game.key===turn.key)?.title||turn.key;
  board.append(element('h2',title));
  const label=root.groupSettings?.[turn.team]?.name||(turn.team==='T1'?'Team 1':'Team 2');
  if(turn.team||turn.name)board.append(element('p',(turn.team?label:turn.name)+' am Wurf'));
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
   const options=element('div','','wurf-buttons');
   if(draft.shot.kind==='kranz'&&turn.rule?.mode==='choose'&&draft.shot.kranzValue===undefined){
    board.append(element('h3','Kranzwertung wählen'));
    for(const n of KCKranzPolicy.values(turn.key))options.append(button(String(n),()=>{
     draft.shot={...draft.shot,kranzValue:n};
     if(turn.team)render();else void submit(turn,draft.shot);
    }));
   }else{
    board.append(element('h3','Wer hat geworfen?'));
    for(const name of turn.names)options.append(button(name,()=>void submit(turn,{...draft.shot,thrower:name})));
   }
   board.append(options,button('Abbrechen',()=>{draft.shot=null;draft.pins=[];render();}));
   return;
  }
  const choose=(kind,pins)=>{
   if(stamp(context())!==turnStamp||pending)return;
   const shot={kind,...(pins!==undefined?{pins}:{}),...(turn.places.length?{place:draft.place}:{})};
   if(turn.team||kind==='kranz'&&turn.rule?.mode==='choose'){draft.shot=shot;render();}
   else void submit(turn,shot);
  };
  if(turn.places.length){
   board.append(element('p',turn.key==='lotterie'?'Offene Spalte '+(turn.defaultPlace+1):'Freie Stelle wählen'));
   const choices=element('div','','wurf-buttons');
   for(const place of turn.places)choices.append(button(turn.key==='lotterie'?'Spalte '+(place+1):['Hunderter','Zehner','Einer'][place],()=>{
    draft.place=place;render();
   },{pressed:place===draft.place}));
   board.append(choices);
  }
  const keys=element('div','','wurf-buttons');
  if(turn.rack){
   board.append(element('p','Gefallene Kegel antippen'));
   const rack=element('div','');
   const togglePin=n=>{
    draft.pins=draft.pins.includes(n)?draft.pins.filter(x=>x!==n):[...draft.pins,n];
    render();
   };
   if(turn.key==='tor'){
    rack.className='wurf-rack';
    for(const n of KCWurf.torPositions)rack.append(button(String(n),()=>togglePin(n),{
     disabled:!turn.rack.includes(n),pressed:draft.pins.includes(n)
    }));
   }else{
    rack.innerHTML=clubGameRack({standing:turn.rack,selected:draft.pins,buttons:true,
     prices:turn.key==='tageskurs'?turn.state.config.pinCents:undefined});
    for(const pin of rack.querySelectorAll('button[data-club-pin]')){
     pin.removeAttribute('onclick');pin.onclick=()=>togglePin(Number(pin.dataset.clubPin));
    }
   }
   board.append(rack);
   keys.append(button('Treffer übernehmen',()=>{
    const kranz=turn.key==='tor'&&turn.rack.length===9&&draft.pins.length===8&&!draft.pins.includes(5);
    choose(kranz?'kranz':'pins',kranz?undefined:draft.pins.slice());
   },{disabled:!draft.pins.length}));
   if(['hektik','duell'].includes(turn.key))keys.append(button('Vorbeigeworfen',()=>choose('vorbei')));
  }else{
   for(let n=1;n<=(turn.maxPins??9);n++)keys.append(button(String(n),()=>choose(n===9&&turn.team?'9er':'pins',n===9&&turn.team?undefined:n)));
  }
  keys.append(button(turn.key==='tor'?'Vorbeigeworfen':'0 · Durchgeworfen',()=>choose('miss')));
  keys.append(button('Gosse',()=>choose('gosse')));
  if((!turn.rack||turn.rack.length===9)&&!(turn.maxPins<9))keys.append(button('Kranz',()=>choose('kranz')));
  board.append(keys);
 }
 async function finish(receipt){
  if(!pending||!receipt||receipt.status==='queued')return;
  const id=pending.id;
  const latest=await client.readRoot(club).catch(()=>null);
  if(!pending||pending.id!==id)return;
  if(latest&&Number(latest.syncRevision)>=Number(root?.syncRevision||0))root=latest;
  else if(!latest)online=false;
  stopReceipt?.();stopReceipt=null;pending=null;localStorage.removeItem(pendingKey);
  draft={stamp:'',pins:[],place:null,shot:null};
  feedback=receipt.result?.description||(receipt.status==='applied'?'Wurf gebucht':'Wurf abgelehnt');
  render();
 }
 function watchReceipt(){
  stopReceipt?.();
  if(pending)stopReceipt=client.watchCommand(club,pending.id,row=>void finish(row),()=>{});
 }
 async function send(){
  if(!pending||sending||!navigator.onLine)return;
  sending=true;render();
  try{
   const row=await client.submit(club,pending.id,pending.entry);
   if(row)await finish(row);
  }catch(err){
   const row=pending&&await client.readCommand(club,pending.id).catch(()=>null);
   if(row)await finish(row);
   else if(err.code==='permission-denied'&&pending){
    stopReceipt?.();pending=null;localStorage.removeItem(pendingKey);
    feedback='Wurf abgelehnt. Bitte Kegelabend und Gerätefreigabe prüfen.';
   }else feedback='Firebase hat den Auftrag noch nicht bestätigt. Bitte Status erneut prüfen.';
  }finally{sending=false;render();}
 }
 async function submit(turn,fields){
  if(pending||sending||!paired()||!online||!navigator.onLine)return;
  const payload=KCWurf.envelope(turn,fields);
  try{
   KCWurf.check(root,turn.evening,payload,true);
   const request={id:'wurf_'+crypto.randomUUID(),club,uid:identity.uid,
    entry:{evening:turn.evening,generation:control.generation,payload}};
   localStorage.setItem(pendingKey,JSON.stringify(request));
   pending=request;feedback='';watchReceipt();await send();
  }catch(err){feedback=err.message;render();}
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
 client.watchRoot(club,value=>{if(Number(value?.syncRevision||0)>=Number(root?.syncRevision||0))root=value;online=true;render();},failed,()=>{online=false;render();});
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

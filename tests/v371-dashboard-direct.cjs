const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{parseHTML}=require('linkedom');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),copy=x=>JSON.parse(JSON.stringify(x));
const evening='2026-12-09T19:00:00Z',tick=()=>new Promise(resolve=>setImmediate(resolve));
async function settle(){for(let i=0;i<20;i++)await tick();}

// Intervals are deliberately never fired: opening a channel must be event driven.
function peers({statsFor,mdns=false,nativePair,secure=false,holdPublisher=false,routeType='host',remoteAddress='192.168.1.6'}={}){
 const pcs=new Map(),intervals=new Set(),messages=[],signals=[],statuses=[],frames=[];
 let id=0,offers,answers,record,releaseRoute,holdAcks=false;const pendingAcks=[];
 class Channel{
  constructor(){this.label='kcis-display';this.readyState='connecting';this.bufferedAmount=0;}
  send(raw){
   assert.equal(this.readyState,'open');const msg=JSON.parse(raw);messages.push(msg);
   const deliver=()=>queueMicrotask(()=>this.other?.onmessage?.({data:raw}));
   if(holdAcks&&msg.kind==='ack')pendingAcks.push(deliver);else deliver();
  }
  close(){if(this.readyState==='closed')return;this.readyState='closed';this.onclose?.();}
 }
 class Peer{
  constructor(){if(nativePair)this.sctp={transport:{iceTransport:{getSelectedCandidatePair:()=>nativePair}}};this.id=String(++id);pcs.set(this.id,this);this.iceGatheringState='complete';this.connectionState='new';}
  createDataChannel(){return this.channel=new Channel();}
  sdp(){return this.id+'\r\na=candidate:1 1 udp 1 '+(mdns?'screen.local':'192.168.1.5')+' 47700 typ host\r\n';}
  async createOffer(){return {type:'offer',sdp:this.sdp()};}
  async createAnswer(){return {type:'answer',sdp:this.sdp()};}
  async setLocalDescription(description){this.localDescription=description;}
  async setRemoteDescription(description){
   this.remoteDescription=description;this.partner=pcs.get(description.sdp.split('\r\n')[0]);
   if(description.type==='offer'){
    this.channel=new Channel();this.channel.other=this.partner.channel;this.partner.channel.other=this.channel;this.ondatachannel({channel:this.channel});
   }else{
    this.channel.readyState=this.partner.channel.readyState='open';
    this.connectionState=this.partner.connectionState='connected';
    this.channel.onopen?.();this.partner.channel.onopen?.();
   }
  }
  async getStats(){
   if(holdPublisher&&this.remoteDescription?.type==='offer')await new Promise(resolve=>releaseRoute=resolve);
   const stats=new Map([
    ['transport',{type:'transport',selectedCandidatePairId:'pair'}],
    ['pair',{type:'candidate-pair',localCandidateId:'local',remoteCandidateId:'remote'}],
    ['local',{candidateType:'host',address:'192.168.1.5'}],['remote',{candidateType:routeType,address:remoteAddress}]
   ]);
   return statsFor?statsFor(this.remoteDescription.type==='offer'?'publisher':'viewer',stats):stats;
  }
  close(){this.connectionState='closed';this.channel?.close();}
 }
 const network=new EventTarget();
 const window={RTCPeerConnection:Peer,navigator:{onLine:true,connection:network}};
 let allowed=true;
 new Function('window','crypto','setInterval','clearInterval',read('js/dashboard-link.js'))(window,require('node:crypto').webcrypto,fn=>{intervals.add(fn);return fn;},fn=>intervals.delete(fn));
 const api={
  secure,viewerId:'device',allowed:uid=>allowed&&uid==='device',
  subscribeDashboardOffers(_,fn){offers=fn;return ()=>{};},
  subscribeDashboardAnswer(_,id,fn){answers=fn;return ()=>{};},
  async sendDashboardSignal(_,row){
   signals.push(row);
   record=row.action==='offer'?{...row,offer:row.description,expiresAt:Date.now()+120000}:{...record,source:row.source,answer:row.description};
   if(row.action==='offer')offers([record]);else await answers(record);
   return true;
  }
 };
 const publisher=window.KCDashboardLink.create({role:'publisher',club:'club',api,eager:true,onStatus:s=>statuses.push(s)});
 const viewer=window.KCDashboardLink.create({role:'viewer',club:'club',api,eager:true,getBase:()=>null,onFrame:f=>frames.push(f)});
 return {publisher,viewer,pcs,intervals,messages,signals,statuses,frames,window,
  move(ip){
   remoteAddress=ip;
   network.dispatchEvent(new Event('change'));
   for(const pc of [...pcs.values()]){pc.connectionState='disconnected';pc.onconnectionstatechange?.();}
  },
  revoke(){allowed=false;publisher.revoke('device');},
  release(){holdPublisher=false;releaseRoute?.();},
  holdAcks(value){holdAcks=value;if(!value)pendingAcks.splice(0).forEach(deliver=>deliver());},
  close(){publisher.close();viewer.close();}};
}
const root=()=>({syncProtocol:1,syncRevision:1,tabletSequence:0,currentEveningStartedAt:evening,persons:[],dashboardActiveGame:'mensch',menschState:{active:true,playerOrder:['A','B'],currentIndex:0,scores:{A:0,B:0},throws:{}}});

test('a cold dashboard opens the LAN channel without a root snapshot or interval, including a late publisher route check',async()=>{
 const p=peers({holdPublisher:true});
 try{
  p.publisher.publish(root(),0,evening);
  await settle();
  assert.equal(p.signals.length,2,'offer and answer start while getBase is null');
  assert.equal(p.frames.length,0,'viewer hello arrived before publisher route verification');
  p.release();await settle();
  assert.equal(p.frames.at(-1)?.sequence,0,'ready/hello completes without waiting for a heartbeat');
  assert.equal(await p.viewer.checkDirect(),'direct');
  assert.equal(p.statuses.at(-1).mode,'direct');
 }finally{p.close();}
 assert.equal(p.intervals.size,0);
});

test('ordinary throws reuse acknowledged player images and arrive immediately, with image changes and removals intact',async()=>{
 const p=peers();
 try{
  const state={...root(),persons:[{name:'A',avatarData:'data:image/png;base64,'+'x'.repeat(200000)}]};
  p.publisher.publish(state,1,evening);await settle();
  assert.equal(p.frames.at(-1)?.state.persons[0].avatarData,state.persons[0].avatarData);
  p.messages.length=0;
  p.publisher.publish({...state,menschState:{...state.menschState,scores:{A:9,B:0}}},2,evening);await settle();
  assert.equal(p.frames.at(-1).state.menschState.scores.A,9);
  assert.equal(p.frames.at(-1).state.persons[0].avatarData,state.persons[0].avatarData);
  assert(p.messages.filter(m=>m.kind==='chunk').reduce((n,m)=>n+m.data.length,0)<5000,'unchanged 200 KB image is not resent per throw');
  state.persons[0].avatarData='data:image/png;base64,new';
  p.publisher.publish(state,3,evening);await settle();
  assert.equal(p.frames.at(-1).state.persons[0].avatarData,'data:image/png;base64,new');
  delete state.persons[0].avatarData;
  p.publisher.publish(state,4,evening);await settle();
  assert.equal(p.frames.at(-1).state.persons[0].avatarData,undefined);
  assert.equal(p.signals.length,2,'no per-throw signalling or accounting writes');
 }finally{p.close();}
});

test('a broken direct channel reconnects and sends the newest view without firing a periodic check',async()=>{
 const p=peers();
 try{
  p.publisher.publish(root(),1,evening);await settle();
  assert.equal(p.frames.at(-1)?.sequence,1);
  for(const pc of [...p.pcs.values()]){pc.connectionState='disconnected';pc.onconnectionstatechange?.();}
  p.publisher.publish({...root(),teamStopwatchRunning:false},2,evening);
  await new Promise(resolve=>setTimeout(resolve,10));await settle();
  assert.equal(p.frames.at(-1).sequence,2);
  assert.equal(await p.viewer.checkDirect(),'direct');
  assert.equal(p.signals.length,4);
 }finally{p.close();}
});

test('image references remain exact across rapid changes, deletions and restores before their acknowledgements arrive',async()=>{
 const p=peers();
 try{
  const state={...root(),persons:[{name:'A',avatarData:'first image'}]};
  p.publisher.publish(state,1,evening);await settle();p.holdAcks(true);
  p.publisher.publish({...state,persons:[{name:'A',avatarData:'second image'}]},2,evening);await settle();
  p.publisher.publish(state,3,evening);await settle();
  assert.equal(p.frames.at(-1).state.persons[0].avatarData,'first image');
  p.publisher.publish({...state,persons:[{name:'A'}]},4,evening);await settle();
  p.publisher.publish(state,5,evening);await settle();
  assert.equal(p.frames.at(-1).state.persons[0].avatarData,'first image');
  p.holdAcks(false);await settle();
  const viewer=[...p.pcs.values()].find(pc=>pc.remoteDescription?.type==='answer');
  // Bounded image caches also survive a long series of image replacements.
  for(let i=0;i<70;i++){
   p.publisher.publish({...state,persons:[{name:'B',avatarData:'image '+i}]},6+i,evening);await settle();
  }
  assert.equal(viewer.channel.readyState,'open');
  p.publisher.publish(state,76,evening);await settle();
  assert.equal(p.frames.at(-1).state.persons[0].avatarData,'first image');
 }finally{p.close();}
});

test('desktop peer-reflexive candidates on explicit private LAN addresses deliver immediately',async()=>{
 const p=peers({routeType:'prflx'});
 try{
  p.publisher.publish(root(),1,evening);await settle();
  assert(p.frames.length>=1);assert(p.statuses.some(s=>s.direct));
  p.publisher.publish({...root(),personalThrows:{A:{pins:9}}},2,evening);await settle();
  assert.equal(p.frames.at(-1).state.personalThrows.A.pins,9);
 }finally{p.close();}
});
test('public peer-reflexive addresses cannot be classified as the local dashboard transport',async()=>{
 const p=peers({routeType:'prflx',remoteAddress:'203.0.113.8'});
 try{p.publisher.publish(root(),1,evening);await settle();assert.equal(p.frames.length,0);assert(!p.statuses.some(s=>s.direct));}
 finally{p.close();}
});

test('a non-local route never becomes the dashboard direct transport',async()=>{
 const p=peers({routeType:'relay'});
 try{
  p.publisher.publish(root(),1,evening);await settle();
  assert.equal(p.frames.length,0);
  assert(!p.statuses.some(s=>s.direct));
 }finally{p.close();}
});

const ds=read('tests/v185-regression.cjs'),start=ds.indexOf('function context(html){'),end=ds.indexOf('async function settle(',start);
const dashboard=new Function('read','vm','parseHTML','assert','require','let sequence=0;'+ds.slice(start,end)+';return dashboard;')(read,vm,parseHTML,assert,require);
function display(){
 const base=root();let receive,options;
 const d=dashboard({root:()=>base,subscribe:(_,fn)=>{receive=fn;return ()=>{};}});
 vm.runInContext(read('js/dashboard-link.js'),d.c);
 const module=d.c.window.KCDashboardLink;
 d.c.window.KCDashboardLink={...module,create:opts=>{options=opts;return {refresh(){},close(){}};}};
 Object.defineProperty(d.document.getElementById('game-select'),'value',{value:'auto',writable:true});
 vm.runInContext('var paints=0;var originalPaint=paint;paint=function(){paints++;return originalPaint()};',d.c);
 return {...d,base,module,receive:(...args)=>receive(...args),options:()=>options,run:code=>vm.runInContext(code,d.c)};
}
const frame=(state,sequence=1,version=1)=>({v:1,club:'club',source:'tablet',sequence,version,baseRevision:1,operations:['save_1'],baseEvening:evening,state,clock:{time:Date.now()}});

test('direct frames render before Firestore, cloud receipts do not replay them, and loss immediately selects the warm fallback',()=>{
 const d=display();d.c.window.dashboardTest.connect('club','Club');
 const opts=d.options();assert.equal(opts.eager,true);
 const direct={...root(),menschState:{...root().menschState,scores:{A:9,B:0}}};
 opts.onFrame(frame(d.module.project(direct)),'peer');opts.onStatus({direct:true});
 assert.equal(d.run('state.menschState.scores.A'),9);
 assert.equal(d.c.paints,1);
 d.receive(copy(d.base));
 assert.equal(d.run('state.menschState.scores.A'),9,'older confirmed snapshot cannot undo a LAN throw');
 assert.equal(d.c.paints,1);
 const confirmed={...direct,syncRevision:2,syncOperation:'save_1',tabletSequence:1};
 d.receive(copy(confirmed));
 assert.equal(d.c.paints,1,'Firestore receipt causes no second paint or animation');
 assert.match(d.document.getElementById('connection').textContent,/Tablet direkt verbunden/);
 opts.onFrame(frame(d.module.project({...direct,menschState:{...direct.menschState,scores:{A:9,B:6}}}),2,2),'peer');
 assert.equal(d.c.paints,2);
 opts.onStatus({direct:false});
 assert.equal(d.run('directFrame'),null);
 assert.equal(d.run('state.menschState.scores.B'),0,'fallback uses the latest confirmed state');
 assert.match(d.document.getElementById('connection').textContent,/TV über Firebase/);
 assert.equal(d.c.paints,3);
 const cloud={...confirmed,syncRevision:3,tabletSequence:2,menschState:{...direct.menschState,scores:{A:9,B:6}}};
 d.receive(copy(cloud));assert.equal(d.run('state.menschState.scores.B'),6);
 // The peer resends the same latest version after reconnecting.
 opts.onFrame(frame(d.module.project(cloud),2,2),'peer');opts.onStatus({direct:true});
 assert.match(d.document.getElementById('connection').textContent,/Tablet direkt verbunden/);
 d.c.window.dashboardTest.unsubscribe();
});

test('independent cloud revisions and evening changes still invalidate an obsolete direct preview',()=>{
 const d=display();d.c.window.dashboardTest.connect('club','Club');d.receive(copy(d.base));
 const opts=d.options(),f=frame(d.module.project({...root(),menschState:{...root().menschState,scores:{A:9,B:0}}}));
 opts.onFrame(f,'peer');opts.onStatus({direct:true});
 d.receive({...copy(d.base),syncRevision:3,syncOperation:'other_device'});
 assert.equal(d.run('state.menschState.scores.A'),0);
 assert.equal(d.run('directFrame'),null);
 opts.onFrame({...f,version:2},'peer');
 assert.equal(d.run('state.menschState.scores.A'),0);
 d.receive({...copy(d.base),syncRevision:4,currentEveningStartedAt:'next evening',eveningResetRevision:1});
 opts.onFrame({...f,version:3},'peer');
 assert.equal(d.run('state.currentEveningStartedAt'),'next evening');
 d.c.window.dashboardTest.unsubscribe();
});

test('Firestore becomes the fallback even when the first LAN connection drops before any cloud snapshot',()=>{
 const d=display();d.c.window.dashboardTest.connect('club','Club');
 const opts=d.options();
 opts.onFrame(frame(d.module.project({...root(),menschState:{...root().menschState,scores:{A:9,B:0}}})),'peer');
 opts.onStatus({direct:true});opts.onStatus({direct:false});
 d.receive(copy(d.base));
 assert.equal(d.run('state.menschState.scores.A'),0);
 assert.equal(d.run('directFrame'),null);
 assert.match(d.document.getElementById('connection').textContent,/TV über Firebase/);
 d.c.window.dashboardTest.unsubscribe();
});

test('a URL or remembered club alone never starts a receiver before V413 authorization',async()=>{
 for(const cached of [false,true]){
  const d=display(),storage=new Map();
  if(cached)storage.set('kc_dashboard_club',JSON.stringify({id:'club',name:'Club'}));
  else d.run("qs.set('club','club')");
  d.c.localStorage={getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)};
  d.c.window.firestoreApi.loadClubList=()=>{throw Error('must not wait for directory');};
  await d.run('bootstrap()');
  assert.equal(d.options(),undefined,'unverified '+(cached?'cached club':'URL club ID'));
  d.c.window.dashboardTest.unsubscribe();
 }
});

test('V413 authorized link suspends the root, restores it once on loss and deduplicates confirmations',async()=>{
 const d=display(),api=d.c.window.firestoreApi;
 let subscriptions=0,live=0,polls=0,callbacks=[],changes=[];
 api.subscribeToClubState=(c,fn)=>{subscriptions++;live++;callbacks.push(fn);return ()=>live--;};
 api.loadClubState=()=>{polls++;return Promise.resolve(copy(d.base));};
 const access={guest:false,transport:{secure:true},device:'Laptop',ready(){},onMode:v=>changes.push(v)};
 d.c.window.dashboardTest.connect('club','Club',access);
 assert.equal(live,1);callbacks[0](copy(d.base));
 const link=d.options();
 const shot=i=>({...root(),tabletSequence:i,menschState:{...root().menschState,scores:{A:i,B:0}}});
 const legacy=display();let oldListener;
 legacy.c.window.firestoreApi.subscribeToClubState=(c,fn)=>{oldListener=fn;return ()=>oldListener=null;};
 legacy.c.window.dashboardTest.connect('club','Club');
 oldListener(copy(legacy.base));
 let legacyReads=0,newReads=0;
 for(let i=1;i<=30;i++){
  const msg={...frame(d.module.project(shot(i)),i,2*i),baseRevision:i};
  link.onFrame(msg,'peer');link.onStatus({direct:true});const paints=d.c.paints;
  const receipt={...msg,confirmed:true,version:2*i+1,revision:i+1};
  link.onFrame(receipt,'peer');
  legacy.options().onFrame(msg,'peer');legacy.options().onStatus({direct:true});
  const cloud={...shot(i),syncRevision:i+1,syncOperation:'save_1'};
  if(oldListener){legacyReads++;oldListener(cloud);}
  if(live){newReads++;callbacks.at(-1)(cloud);}
  assert.equal(d.c.paints,paints,'no replay on confirmation');
  assert.equal(d.run('state.menschState.scores.A'),i);
  assert.equal(live,0);
 }
 legacy.c.window.dashboardTest.unsubscribe();assert.equal(legacyReads,30);assert.equal(newReads,0);
 await d.run('pollState(connectionEpoch,true)');assert.equal(polls,0);
 callbacks[0](copy(d.base));assert.equal(d.run('state.menschState.scores.A'),30);
 link.onStatus({direct:false});link.onStatus({direct:false});assert.equal(subscriptions,2);assert.equal(live,1);
 callbacks[1](copy(d.base));assert.equal(d.run('state.menschState.scores.A'),30);
 callbacks[1]({...shot(31),syncRevision:32});assert.equal(d.run('state.menschState.scores.A'),31);
 link.onFrame({...frame(d.module.project(shot(32)),32,70),baseRevision:32},'peer');link.onStatus({direct:true});
 assert.equal(live,0);
 link.onFrame({...frame(d.module.project(shot(32)),32,71),baseRevision:32,conflict:true},'peer');link.onStatus({direct:true});
 assert.equal(live,1);assert.equal(d.run('state.menschState.scores.A'),31);
 assert.deepEqual(changes,[true,false,true,false]);d.c.window.dashboardTest.unsubscribe();
});
test('V413 authorized device keeps its identity on a different LAN, hotspot and offline channel, and stops on withdrawal',async()=>{
 const p=peers({secure:true});
 try{
  p.publisher.publish(root(),1,evening);await settle();
  assert.deepEqual(p.statuses.at(-1).devices,['device']);
  p.publisher.publish(root(),1,evening,{},{confirmed:true,revision:2});await settle();
  assert.equal(p.messages.filter(m=>m.kind==='confirmed').length,1);
  assert.equal(p.frames.at(-1).revision,2);
  for(const ip of ['10.0.4.99','172.20.10.6']){
   p.move(ip);await new Promise(r=>setTimeout(r,25));await settle();
   assert.deepEqual(p.statuses.at(-1).devices,['device']);
   assert.equal((await p.publisher.testPeer('device')).via,'webrtc');
  }
  assert.equal(p.signals.length,6);assert(p.signals.every(r=>r.viewerId==='device'));
  p.window.navigator.onLine=false;
  for(let i=2;i<=31;i++)p.publisher.publish({...root(),persons:[{name:'A',drinks:{Bier:i},strafen:{Gosse:i}}],dashboardActiveGame:i<16?'mensch':'tresor'},i,evening);
  await settle();
  assert.equal(p.frames.at(-1).state.persons[0].strafen.Gosse,31);
  assert.equal(p.frames.at(-1).state.dashboardActiveGame,'tresor');
  assert.equal(p.signals.length,6);
  p.revoke();const count=p.frames.length;
  p.publisher.publish(root(),32,evening);await settle();
  assert.deepEqual(p.statuses.at(-1).devices,[]);assert.equal(p.frames.length,count);
 }finally{p.close();}
});
test('a late receipt after LAN loss does not replay the preview or regress its score',()=>{
 const d=display(),access={guest:false,transport:{secure:true},device:'Laptop',ready(){},onMode(){}};
 d.c.window.dashboardTest.connect('club','Club',access);d.receive(copy(d.base));
 const link=d.options(),shot={...root(),tabletSequence:1,menschState:{...root().menschState,scores:{A:9,B:0}}};
 link.onFrame(frame(d.module.project(shot)),'peer');link.onStatus({direct:true});
 const paints=d.c.paints;
 link.onStatus({direct:false});d.receive(copy(d.base));assert.equal(d.run('state.menschState.scores.A'),9);
 d.receive({...shot,syncRevision:2,syncOperation:'save_1'});
 assert.equal(d.c.paints,paints);assert.equal(d.run('confirmedState.syncRevision'),2);
 d.c.window.dashboardTest.unsubscribe();
});

test('V415 bandwidth notifications during route verification keep the authorized handshake alive',async()=>{
 const p=peers({secure:true,holdPublisher:true});
 try{
  p.publisher.publish(root(),1,evening);await settle();
  p.window.navigator.connection.dispatchEvent(new Event('change'));
  p.release();await settle();
  assert.equal(p.frames.at(-1)?.sequence,1);
  assert.deepEqual(p.statuses.at(-1).devices,['device']);
  assert.equal(p.signals.length,2);
 }finally{p.close();}
});
test('V415 alternate offer keeps a private IPv4 route or the sole mDNS option, never a relay',()=>{
 const win={};new Function('window',read('js/dashboard-link.js'))(win);
 const describe=ips=>win.KCDashboardLink.lanDescription({type:'offer',sdp:ips.map(ip=>'a=candidate:1 1 udp 1 '+ip+' 12345 typ host').join('\r\n')},true);
 assert.match(describe(['a.local']).sdp,/a\.local/);
 assert.match(describe(['fd00::1']).sdp,/fd00/);
 const mixed=describe(['192.168.1.1','fd00::1','203.0.113.1','a.local']);
 assert.match(mixed.sdp,/192\.168/);assert.doesNotMatch(mixed.sdp,/fd00|203\.0|a\.local/);
 assert.equal(describe(['203.0.113.1']),null);
});
test('V415 verified selected ICE pair supplements redacted statistics and rejects public or relayed paths',async()=>{
 for(const [type,address,expected] of [['prflx','10.0.0.5',true],['prflx','203.0.113.5',false],['relay','10.0.0.5',false],['prflx','',false]]){
  const nativePair={local:{type:'host',address:'10.0.0.4'},remote:{type,address}};
  const p=peers({secure:true,nativePair,routeType:'prflx',remoteAddress:''});
  try{
   p.publisher.publish(root(),1,evening);await settle();
   assert.equal(p.frames.length>0,expected);
  }finally{p.close();}
 }
});

test('V416 missing viewer statistics need a verified tablet on this channel, never an unverified peer',async()=>{
 for(const mode of ['viewer','both','publisher','public','relay']){
  const p=peers({secure:true,statsFor(role,stats){
   if(mode===role||mode==='both')return new Map();
   if(role==='viewer'&&mode==='public')stats.get('remote').address='203.0.113.8';
   if(role==='viewer'&&mode==='relay')stats.get('remote').candidateType='relay';
   return stats;
  }});
  try{
   p.publisher.publish(root(),1,evening);await settle();
   assert.equal(p.frames.length>0,mode==='viewer',mode);
   assert.equal(p.statuses.at(-1)?.direct===true,mode==='viewer');
   if(mode==='viewer')assert.equal(await p.viewer.checkDirect(),'direct');
  }finally{p.close();}
 }
});

test('V416 tablet with masked peer requires a matching mDNS port and independently verified viewer',async()=>{
 for(const port of [47700,48888]){
  const p=peers({secure:true,mdns:true,statsFor(role,stats){
   if(role==='publisher')Object.assign(stats.get('remote'),{candidateType:'prflx',address:'',protocol:'udp',port});
   return stats;
  }});
  try{
   p.publisher.publish(root(),1,evening);await settle();
   assert.equal(p.frames.length>0,port===47700);
   if(port===47700){p.revoke();p.publisher.publish(root(),2,evening);await settle();assert.equal(p.frames.at(-1).sequence,1);}
  }finally{p.close();}
 }
});

test('V416 data-only browsers can identify a single active private ICE pair without a transport selector',async()=>{
 for(const ambiguous of [true,false]){
  const p=peers({secure:true,statsFor(_,stats){
   stats.delete('transport');
   Object.assign(stats.get('pair'),{state:'succeeded',bytesSent:42,bytesReceived:64});
   if(ambiguous)stats.set('second',{...stats.get('pair')});
   return stats;
  }});
  try{
   p.publisher.publish(root(),1,evening);await settle();
   assert.equal(p.frames.length>0,!ambiguous);
  }finally{p.close();}
 }
});

test('V417 each side retains ten bounded, anonymous attempts across retries and clears on revocation',async()=>{
 const p=peers({secure:true});
 try{
  p.publisher.publish({...root(),persons:[{name:'PRIVATE',drinks:{Bier:12}}]},1,evening);
  await settle();
  for(let n=0;n<11;n++){
   p.move('10.42.0.5');await new Promise(r=>setTimeout(r,25));await settle();
  }
  const screen=p.viewer.diagnostics(),tablet=p.publisher.diagnostics('device');
  for(const report of [screen,tablet]){
   assert.equal(report.split('Anfrage ').length-1,10);
   assert.match(report,/Verbindungsabbruch/);
   assert.match(report,/Direkte Daten bestätigt/);
   assert.match(report,/lokal bestätigt ja · Gegenbestätigung ja/);
   assert.doesNotMatch(report,/PRIVATE|Bier|device|192\.168|10\.42|candidate:|https:|2026-/);
   for(const msg of p.signals)assert(!report.includes(msg.connectionId));
  }
  assert.match(screen,/Spielstand empfangen ja/);
  assert.match(tablet,/Empfang des Spielstands quittiert ja/);
  assert.match(p.publisher.diagnostics('other'),/Noch keine Anfrage/);
  p.revoke();assert.match(p.publisher.diagnostics('device'),/Noch keine Anfrage/);
 }finally{p.close();}
});
test('V417 diagnostic distinguishes refused relay, missing route and a channel closed before payload',async()=>{
 for(const routeType of ['relay','prflx']){
  const p=peers({secure:true,routeType,remoteAddress:''});
  try{
   p.publisher.publish(root(),1,evening);await settle();
   if(routeType==='prflx')p.pcs.get('1').channel.close();
   const report=p.viewer.diagnostics();
   assert.match(report,routeType==='relay'?/Vermittlungsserver abgelehnt/:/Kanal geschlossen · Auslöser unbekannt/);
   assert.match(report,/Spielstand empfangen –/);
   assert.match(report,/Antwort empfangen ja/);
   assert.equal(p.frames.length,0);
  }finally{p.close();}
 }
});

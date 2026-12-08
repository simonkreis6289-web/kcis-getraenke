const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');

test('WLAN station authenticates the offer and answer and leaves TV signalling separate',async()=>{
 const context={TextEncoder,Uint8Array,crypto:webcrypto,RTCPeerConnection:function(){}};
 context.window=context;
 const create=vm.runInNewContext(fs.readFileSync('js/wurf-link.js','utf8')+'\nKCWurfLink.create;',context);
 const links=[];
 context.KCDashboardLink={create:options=>{links.push(options);return options;}};
 const published=[];
 let listenOffers,listenAnswer;
 const api={
  sendDashboardSignal:async (_,row)=>{published.push(row);return true;},
  subscribeDashboardOffers:(_,listener)=>{listenOffers=listener;},
  subscribeDashboardAnswer:(_,id,listener)=>{listenAnswer=listener;}
 };
 const device={generation:'ab'.repeat(32)};
 const tablet=create({role:'publisher',club:'club',control:device,api});
 const phone=create({role:'viewer',club:'club',control:device,api});
 assert(links.every(link=>link.wurf));
 const offer={action:'offer',viewerId:'wurf_phone',connectionId:'connection',description:{type:'offer',sdp:'v=0\r\n'}};
 await phone.api.sendDashboardSignal('club',offer);
 const wireOffer=published.at(-1),fake={...wireOffer,viewerId:'wurf_wrong',offer:wireOffer.description};
 assert(!wireOffer.description.sdp.includes(device.generation));

 function nextOffers(expected){
  return new Promise(resolve=>tablet.api.subscribeDashboardOffers('club',rows=>{
   assert.equal(rows.length,expected);
   resolve(rows);
  }));
 }
 const delivered=nextOffers(1);
 listenOffers([{...wireOffer,offer:wireOffer.description},fake,{...fake,viewerId:'tv'}]);
 const [verified]=await delivered;
 assert.equal(verified.offer.sdp,offer.description.sdp);
 const answer={action:'answer',viewerId:offer.viewerId,connectionId:offer.connectionId,
  source:'tablet',description:{type:'answer',sdp:'v=0\r\n'}};
 await tablet.api.sendDashboardSignal('club',answer);
 const wireAnswer=published.at(-1),seen=[];
 phone.api.subscribeDashboardAnswer('club',offer.viewerId,answer=>seen.push(answer));
 listenAnswer({...wireAnswer,source:'fake',answer:wireAnswer.description});
 listenAnswer({...wireAnswer,answer:wireAnswer.description});
 for(let i=0;i<20&&!seen.length;i++)await new Promise(resolve=>setTimeout(resolve,1));
 assert.equal(seen.length,1);
 assert.equal(seen[0].source,'tablet');
 assert.equal(seen[0].answer.sdp,answer.description.sdp);
});

test('authenticated WLAN peer exchanges turns and receipts with a local data channel',async()=>{
 const peers=new Map(),timers=new Map(),offers=new Map(),answers=new Map();
 let sequence=0;
 class Channel{
  constructor(){this.label='kcis-display';this.readyState='connecting';this.bufferedAmount=0;}
  send(data){assert.equal(this.readyState,'open');queueMicrotask(()=>this.remote?.onmessage?.({data}));}
  close(){this.readyState='closed';}
 }
 class Peer{
  constructor(){this.id=String(++sequence);peers.set(this.id,this);this.iceGatheringState='complete';}
  getStats(){return Promise.resolve(new Map([
   ['transport',{type:'transport',selectedCandidatePairId:'pair'}],
   ['pair',{type:'candidate-pair',localCandidateId:'local',remoteCandidateId:'remote'}],
   ['local',{candidateType:'host',address:'192.168.10.2'}],
   ['remote',{candidateType:'host',address:'192.168.10.3'}]
  ]));}
  createDataChannel(){return this.channel=new Channel();}
  async createOffer(){return this.description('offer');}
  async createAnswer(){return this.description('answer');}
  description(type){return {type,sdp:this.id+'\r\na=candidate:1 1 udp 1 192.168.10.2 43200 typ host\r\n'};}
  async setLocalDescription(description){this.localDescription=description;}
  async setRemoteDescription(description){
   assert(!description.sdp.includes('x-kc-wurf-auth'));
   this.remoteDescription=description;
   const peer=peers.get(description.sdp.split('\r\n')[0]);
   if(description.type==='offer'){
    this.channel=new Channel();
    this.channel.remote=peer.channel;peer.channel.remote=this.channel;
    this.ondatachannel({channel:this.channel});
   }else{
    this.channel.readyState=peer.channel.readyState='open';
    this.channel.onopen();peer.channel.onopen();
   }
  }
  close(){this.channel?.close();}
 }
 const context={TextEncoder,Uint8Array,crypto:webcrypto,RTCPeerConnection:Peer,navigator:{onLine:true},
  setTimeout,clearTimeout,setInterval:listener=>{const key=++sequence;timers.set(key,listener);return key;},clearInterval:key=>timers.delete(key)};
 context.window=context;
 const c=vm.createContext(context);
 for(const file of ['js/dashboard-link.js','js/wurf-link.js'])vm.runInContext(fs.readFileSync(file,'utf8'),c);
 const rows=new Map();
 const signal={
  subscribeDashboardOffers:(_,listener)=>{offers.set(listener,listener);return ()=>offers.delete(listener);},
  subscribeDashboardAnswer:(_,id,listener)=>{answers.set(id,listener);return ()=>answers.delete(id);},
  async sendDashboardSignal(_,row){
   if(row.action==='offer'){
    const record={...row,offer:row.description,expiresAt:Date.now()+120000};
    rows.set(row.viewerId,record);
    for(const next of offers.values())next([record]);
   }else answers.get(row.viewerId)?.({...rows.get(row.viewerId),source:row.source,answer:row.description});
   return true;
  }
 };
 const common={club:'club',control:{generation:'cd'.repeat(32)},api:signal};
 const frames=[],replies=[],requests=[];
 const tablet=c.KCWurfLink.create({...common,role:'publisher',onMessage:(request,reply)=>{
  requests.push(request);
  reply({id:request.id,status:'applied'});
 }});
 const phone=c.KCWurfLink.create({...common,role:'viewer',onFrame:frame=>frames.push(frame),onMessage:message=>replies.push(message)});
 const spin=async condition=>{
  for(let n=0;n<40&&!condition();n++)await new Promise(resolve=>setTimeout(resolve,2));
  assert(condition());
 };
 try{
  tablet.publish({turn:{name:'Simon'}},1);
  await spin(()=>frames.length>0);
  assert.equal(frames.at(-1).state.turn.name,'Simon');
  assert(phone.sendMessage({id:'wurf_test'}));
  await spin(()=>replies.length>0);
  assert.equal(requests[0].id,'wurf_test');
  assert.equal(replies[0].status,'applied');
 }finally{phone.close();tablet.close();}
 assert.equal(timers.size,0);
});

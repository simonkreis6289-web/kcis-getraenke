/* Optional real WebRTC test for runners with loopback only. No Firebase, STUN or external traffic.
   NODE_PATH can point at an isolated install of werift@0.29.4. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const run=process.env.KC_RTC_LOOPBACK==='1';
test('two actual WebRTC data channels acknowledge independent snapshots over isolated loopback',{skip:!run,timeout:60000},async()=>{
 const {RTCPeerConnection}=require('werift');
 const connections=[],answers=new Map(),outputs=new Map(),clients=[];
 const window={navigator:{onLine:true},RTCPeerConnection:class extends RTCPeerConnection{
  constructor(options){super({...options,iceAdditionalHostAddresses:['127.0.0.1'],iceInterfaceAddresses:{udp4:'127.0.0.1'},iceUseIpv6:false});connections.push(this);}
 }};
 const src=fs.readFileSync('js/dashboard-link.js','utf8');
 // Production deliberately rejects loopback. Change only the address classification in this test's private copy.
 new Function('window',src.replace('function localAddress(address){',"function localAddress(address){if(address==='127.0.0.1')return true;"))(window);
 let offers,status,signalCount=0;
 const allowed=new Set(['TV','Laptop']);
 const api={secure:true,allowed:u=>allowed.has(u),
  subscribeDashboardOffers(c,fn){offers=fn;},
  subscribeDashboardAnswer(c,u,fn){answers.set(u,fn);},
  async sendDashboardSignal(club,row){
   signalCount++;
   if(row.action==='offer')offers([{...row,offer:row.description,expiresAt:Date.now()+120000}]);
   else await answers.get(row.viewerId)({...row,answer:row.description});
   return true;
  }};
 const common={club:'local',eager:true},publisher=window.KCDashboardLink.create({...common,api,role:'publisher',onStatus:s=>status=s});
 const wait=async predicate=>{
  for(let i=0;i<500;i++){if(predicate())return;await new Promise(r=>setTimeout(r,40));}
  throw Error(JSON.stringify({signalCount,status,states:connections.map(pc=>[pc.connectionState,pc.iceConnectionState])}));
 };
 const update=n=>publisher.publish({syncProtocol:1,persons:[{name:'A',drinks:{Bier:n}}]},n);
 try{
  update(1);
  for(const uid of allowed)clients.push(window.KCDashboardLink.create({...common,role:'viewer',api:{...api,viewerId:uid},onFrame:f=>outputs.set(uid,f)}));
  await wait(()=>status?.devices.length===2);
  assert.equal((await publisher.testPeer('Laptop')).via,'webrtc');
  for(let i=2;i<=31;i++)update(i);
  await wait(()=>[...allowed].every(u=>outputs.get(u)?.state.persons[0].drinks.Bier===31));
  assert.equal(signalCount,4);
  allowed.delete('Laptop');publisher.revoke('Laptop');update(32);
  await wait(()=>outputs.get('TV')?.sequence===32);
  assert.equal(outputs.get('Laptop').sequence,31);
 }finally{
  for(const client of clients)client.close();publisher.close();
  await Promise.all(connections.map(pc=>pc.close()));
 }
});

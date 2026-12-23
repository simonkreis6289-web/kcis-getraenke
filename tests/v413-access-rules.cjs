const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {initializeTestEnvironment,assertFails}=require('@firebase/rules-unit-testing');
const sdk=require('firebase/firestore');
const {doc,setDoc,getDocFromServer:get,serverTimestamp,collection,getDocs}=sdk;
const w={};new Function('window',fs.readFileSync('js/dashboard-access.js','utf8'))(w);
const M=w.KCDisplayStore;
function store(db){return M.create({...sdk,db});}
const run=(label,version,fn)=>test(label,{skip:!process.env.FIRESTORE_EMULATOR_HOST,timeout:60000},async()=>{
 const env=await initializeTestEnvironment({projectId:'demo-kcis-station',firestore:{rules:fs.readFileSync(version,'utf8')}});
 try{
  await env.clearFirestore();
  const c='club',e=new Date(Date.now()-10000).toISOString();
  const root={syncProtocol:1,syncInitialized:true,syncRevision:1,currentEveningStartedAt:e,persons:[{name:'Alex',present:true,birthday:'secret',paid:12}]};
  const u=id=>env.authenticatedContext(id,{firebase:{sign_in_provider:'anonymous'}}).firestore();
  const operator=env.authenticatedContext('tablet',{kcOperator:true}).firestore();
  const admin=store(operator);
  const seed=async(path,data)=>env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),path),data));
  await seed('screenOperators/tablet',{clubs:[c]});
  await seed('clubs/club/state/current',root);
  const ref=(db,...parts)=>doc(db,'clubs',c,...parts);
  await fn({u,c,e,root,operator,admin,seed,ref,stranger:env.unauthenticatedContext().firestore()});
 }finally{await env.cleanup();}
});
for(const version of ['firestore.rules','firebase/transition.rules']){
 run('V412 compatibility and closed V413 gate · '+version,version,async({ref,u,operator,stranger,admin,c,e})=>{
  await get(ref(stranger,'state','current'));await get(ref(operator,'state','current'));
  await assertFails(get(ref(u('guest'),'audience','current')));
  await assertFails(admin.control(c,'Club',e));
  await assertFails(store(u('tv')).code('tv','TV'));
 });
}
const strict='firebase/dashboard.rules';
run('V413 paired displays, separate Wurf/Theke, club boundary, WebRTC and replacement',strict,async({ref,u,c,e,operator,admin,stranger,seed})=>{
 const laptop=u('laptop'),tv=u('tv'),other=u('other'),read=db=>get(ref(db,'state','current'));
 await read(operator);await assertFails(read(stranger));await assertFails(read(laptop));await assertFails(getDocs(collection(other,'clubs')));
 await assertFails(get(doc(operator,'clubs','foreign','state','current')));
 await assertFails(setDoc(doc(operator,'screenOperators','tablet'),{clubs:['foreign']}));
 await assertFails(setDoc(ref(laptop,'screens','laptop'),{active:true}));
 await assertFails(setDoc(ref(laptop,'documents','dashboard_link_legacy'),{}));
 await seed('screenCodes/111111111111',{uid:'tv',issued:sdk.Timestamp.fromMillis(Date.now()-310000),type:'TV'});
 await assert.rejects(admin.pair(c,'Club',e,'111111111111','TV'));
 const code=await store(laptop).code('laptop','Laptop');
 await assertFails(get(doc(other,'screenCodes',code)));
 await admin.pair(c,'Club',e,code,'Laptop');
 await assert.rejects(admin.pair(c,'Club',e,code,'Replay'));
 await admin.pair(c,'Club',e,await store(tv).code('tv','TV'),'Samsung');
 await read(laptop);await read(tv);await assertFails(get(doc(tv,'clubs','foreign','state','current')));
 await assertFails(setDoc(ref(tv,'state','current'),{persons:[]}));
 await assertFails(get(ref(tv,'documents','screenlog_private')));
 await assertFails(getDocs(collection(tv,'clubs',c,'screens')));
 const offer={action:'offer',viewerId:'laptop',connectionId:'test',description:{type:'offer',sdp:'v=0 local'}};
 await assertFails(store(other).signalling('laptop').sendDashboardSignal(c,offer));
 await store(laptop).signalling('laptop').sendDashboardSignal(c,offer);
 await assertFails(get(ref(tv,'screenSignals','laptop')));
 await admin.signalling('').sendDashboardSignal(c,{...offer,action:'answer',source:'tablet',description:{type:'answer',sdp:'v=0 answer'}});
 assert.equal((await get(ref(laptop,'screenSignals','laptop'))).data().source,'tablet');
 await store(laptop).heartbeat(c,'laptop','direct',new Date(),'');
 await admin.change(c,e,'tv','rename','Fernseher');
 await admin.pair(c,'Club',e,await store(other).code('other','Laptop'),'Ersatz','laptop');
 await assertFails(read(laptop));await read(tv);await read(other);await assertFails(store(laptop).signalling('laptop').sendDashboardSignal(c,offer));
 await admin.change(c,e,'other','revoke');await assertFails(read(other));await read(tv);
 for(const prefix of ['station','wurf']){
  const uid=prefix+'Phone',phone=u(uid);
  await seed('clubs/club/'+prefix+'Control/current',{uid,generation:'g'});
  await read(phone);await assertFails(setDoc(ref(phone,'state','current'),{persons:[]}));
  const cmd={uid,generation:'g',evening:e,status:'queued',createdAt:serverTimestamp(),...(prefix==='station'?{kind:'drink',payload:{person:'A',drinks:{beer:1}}}:{payload:{game:'tor',turn:'a',focus:'a',player:'A',team:'',kind:'pins',pins:5}})};
  const id=prefix+'_'+crypto.randomUUID();
  await setDoc(ref(phone,prefix+'Commands',id),cmd);
  await assertFails(setDoc(ref(tv,prefix+'Commands',prefix+'_'+crypto.randomUUID()),cmd));
  if(prefix==='wurf'){
   const signal=ref(phone,'documents','dashboard_link_wurf_peer');
   await get(signal);
   await setDoc(signal,{kind:'dashboardLink',viewerId:'wurf_peer',connectionId:'a',offer:offer.description,answer:null,expiresAt:Date.now()+60000});
  }
 }
 const logs=await getDocs(collection(operator,'clubs',c,'documents'));
 assert(!JSON.stringify(logs.docs.map(r=>r.data())).includes(code));
});
run('V413 external access follows UID, approval, evening, expiry, link and withdrawal',strict,async({ref,u,c,e,root,operator,admin,seed,stranger})=>{
 const a=u('one'),b=u('two'),x=u('three');
 const gate=await admin.control(c,'Club',e),k=gate.key;
 const data=(db,key=k)=>get(ref(db,'invites',key,'display','current'));
 await assertFails(store(a).ask(c,k,'one','Name'));
 await admin.control(c,'Club',e,'enable',k);
 await assertFails(store(a).ask(c,'0'.repeat(64),'one','Name'));
 await assertFails(store(a).ask(c,k,'two','Name'));
 await assertFails(store(a).ask(c,k,'one',''));
 await Promise.all([[a,'one'],[b,'two'],[x,'three']].map(([db,id])=>store(db).ask(c,k,id,'Name')));
 await assertFails(store(a).ask(c,k,'one','Spam'));
 await assertFails(get(ref(a,'audience','current')));
 await assertFails(get(ref(a,'invites',k,'requests','two')));
 await assertFails(getDocs(collection(a,'clubs',c,'invites')));
 await assertFails(setDoc(ref(a,'invites',k,'requests','one'),{status:'approved'},{merge:true}));
 await assertFails(data(a));await assertFails(data(stranger));
 const row=(await get(ref(operator,'invites',k,'requests','one'))).data();
 await admin.logRequest(c,gate,{...row,uid:'one'});
 await admin.decide(c,gate,'one','approved');await admin.decide(c,gate,'two','denied');
 await admin.publish(c,gate,root);await store(a).touch(c,k,'one');
 assert(!JSON.stringify((await data(a)).data()).includes('secret'));
 await data(u('one'));await assertFails(data(b));await assertFails(data(x));
 await assertFails(get(ref(a,'state','current')));await assertFails(get(ref(a,'archive','any')));
 await assertFails(setDoc(ref(a,'invites',k,'display','current'),{json:'{}'}));
 await assertFails(get(doc(a,'clubs','foreign','invites',k,'display','current')));
 await admin.decide(c,gate,'one','removed');await assertFails(data(a));
 await admin.decide(c,gate,'three','approved');await data(x);
 const rotated=await admin.control(c,'Club',e,'rotate',k);
 assert.notEqual(rotated.key,k);assert.equal(rotated.endsAt,gate.endsAt);
 await assertFails(data(x));await assertFails(store(b).ask(c,k,'two','Name'));
 await store(a).ask(c,rotated.key,'one','Name');await admin.decide(c,rotated,'one','approved');
 await admin.publish(c,rotated,root);await data(a,rotated.key);
 await seed('clubs/club/state/current',{...root,dashboardClosed:e});await assertFails(data(a,rotated.key));
 await admin.control(c,'Club',e);assert.equal((await get(ref(a,'invites',rotated.key))).data().status,'ended');
 const previous=new Date(Date.now()-M.lifetime-2000).toISOString();
 await seed('clubs/club/state/current',{...root,currentEveningStartedAt:previous});
 await seed('clubs/club/audience/current',{...rotated,evening:previous,endsAt:Date.now()-60000,enabled:true});
 await assertFails(data(u('one'),rotated.key));
 const next=new Date(Date.now()-100).toISOString();
 await seed('clubs/club/state/current',{...root,currentEveningStartedAt:next});
 const fresh=await admin.control(c,'Club',next);assert.notEqual(fresh.key,rotated.key);
 await admin.control(c,'Club',next,'disable',fresh.key);
 await assertFails(store(a).ask(c,fresh.key,'one','Name'));
 const logs=await getDocs(collection(operator,'clubs',c,'documents'));
 assert(!JSON.stringify(logs.docs.map(r=>r.data())).includes(k));
});

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {randomUUID}=require('node:crypto');
const {initializeTestEnvironment,assertFails,assertSucceeds}=require('@firebase/rules-unit-testing');
const {doc,getDocFromServer,setDoc,serverTimestamp,Timestamp,writeBatch,runTransaction}=require('firebase/firestore');

test('Wurfstation pairing is independent from Theke and permits only its own throw requests',{skip:!process.env.FIRESTORE_EMULATOR_HOST},async()=>{
 const strict=process.env.KC_RULESET==='firebase/dashboard.rules';
 const env=await initializeTestEnvironment({projectId:'demo-kcis-station',firestore:{rules:fs.readFileSync(process.env.KC_RULESET||'firestore.rules','utf8')}});
 try{
  if(strict)await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),'screenOperators','leitung'),{clubs:['wurf-test']}));
  const operator=env.authenticatedContext('leitung',{kcOperator:true}).firestore();
  const phone=env.authenticatedContext('wurfhandy').firestore();
  const other=env.authenticatedContext('theke').firestore();
  const ref=(db,...parts)=>doc(db,'clubs','wurf-test',...parts);
  const evening='2026-12-08T19:00:00Z',generation='b'.repeat(64),code='a'.repeat(64);
  const id='wurf_'+randomUUID();
  const request=(db,key=id)=>ref(db,'wurfCommands',key);
  const payload={game:'tor',turn:'sync_turn',focus:'sync_focus',team:'T1',player:'',kind:'pins',pins:[1,3,7],thrower:'Alex'};
  const command={uid:'wurfhandy',generation,evening,payload,status:'queued',createdAt:serverTimestamp()};
  await env.withSecurityRulesDisabled(async context=>{
   const server=context.firestore();
   await setDoc(ref(server,'state','current'),{currentEveningStartedAt:evening,syncProtocol:1,syncRevision:1});
   await setDoc(ref(server,'stationControl','current'),{uid:'theke',generation:'thekenfreigabe'});
  });
  const pairing=db=>ref(db,'wurfPairings',code);
  await assertFails(setDoc(request(phone),command));
  await assertSucceeds(setDoc(pairing(operator),{uid:'',label:'',expiresAt:Timestamp.fromMillis(Date.now()+200000),status:'open'}));
  await assertSucceeds(runTransaction(phone,async tx=>{
   await tx.get(pairing(phone));tx.update(pairing(phone),{status:'requested',uid:'wurfhandy',label:'Handy'});
  }));
  const grant=writeBatch(operator);
  grant.update(pairing(operator),{status:'approved'});
  grant.set(ref(operator,'wurfControl','current'),{uid:'wurfhandy',label:'Handy',generation,pairingCode:code,pairedAt:serverTimestamp()});
  await assertSucceeds(grant.commit());
  await assertFails(setDoc(request(other),{...command,uid:'theke'}));
  await assertFails(setDoc(ref(phone,'stationCommands','station_'+randomUUID()),{...command,kind:'drink',payload:{person:'Alex',drinks:{beer:1}}}));
  await assertFails(setDoc(ref(phone,'state','current'),{persons:[]},{merge:true}));
  await assertFails(setDoc(request(phone),{...command,evening:'anderer Abend'}));
  await assertFails(setDoc(request(phone),{...command,payload:{...payload,pins:[10]}}));
  await assertSucceeds(setDoc(request(phone),command));
  await assertFails(setDoc(request(phone),{status:'applied'},{merge:true}));
  await assertFails(setDoc(request(phone),command));
  const acknowledge=writeBatch(operator),revision={syncRevision:2,syncProtocol:1,syncOperation:'sync_wurf_test',updatedAt:serverTimestamp()};
  acknowledge.set(request(operator),{...revision,status:'applied',result:{description:'Wurf gebucht'}},{merge:true});
  acknowledge.set(ref(operator,'state','current'),revision,{merge:true});
  acknowledge.set(ref(operator,'syncCommands','sync_wurf_test'),{commandId:'sync_wurf_test',createdAt:serverTimestamp()});
  await assertSucceeds(acknowledge.commit());
  assert.equal((await getDocFromServer(request(phone))).data().status,'applied');
  await assertSucceeds(setDoc(ref(operator,'wurfControl','current'),{uid:'',label:'',generation:'c'.repeat(64),pairingCode:'',pairedAt:serverTimestamp()}));
  await assertFails(setDoc(request(phone,'wurf_'+randomUUID()),command));
 }finally{await env.cleanup();}
});

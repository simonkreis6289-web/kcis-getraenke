const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),sdk=require('firebase/firestore');
const {initializeTestEnvironment,assertFails}=require('@firebase/rules-unit-testing');
test('the actual SDK commits journal pages atomically under existing rules, replays once and reads indexed evening pages', {skip:!process.env.FIRESTORE_EMULATOR_HOST},async()=>{
 const env=await initializeTestEnvironment({projectId:'demo-kcis-station',firestore:{rules:fs.readFileSync('firestore.rules','utf8')}});
 try{
  const db=env.unauthenticatedContext().firestore(),club='journal337',evening='2026-11-28T19:00:00Z',root={syncProtocol:1,syncRevision:5,syncInitialized:true,currentEveningStartedAt:evening,persons:[{name:'A',present:true,drinks:{beer:0},strafen:{}}],DRINKS:[{key:'beer',label:'Bier'}],prices:{beer:2}};
  await env.withSecurityRulesDisabled(context=>sdk.setDoc(sdk.doc(context.firestore(),'clubs',club,'state','current'),root));
  const c={...sdk,initializeApp:()=>({}),getFirestore:()=>db,setTimeout,clearTimeout,console};c.window=c;
  for(const p of ['js/evening-counters.js','js/shared-sync-core.js','js/game-fine-policy.js','js/evening-logbook.js','js/shared-sync-transport.js','js/firebase.js'])new Function('sdk','with(sdk){'+fs.readFileSync(p,'utf8').replace(/^import[\s\S]*?from .*?;\s*/gm,'')+'\n}')(c);
  const context={opId:'sync_journal_rules',base:root,eveningStartedAt:evening,method:'changeLivePersonCounter'};
  await c.firestoreApi.changeLivePersonCounter(club,'A','drinks','beer',1,context);await c.firestoreApi.changeLivePersonCounter(club,'A','drinks','beer',1,context);
  const pages=await sdk.getDocs(sdk.query(sdk.collection(db,'clubs',club,'documents'),sdk.where('logbookEvening','==',evening)));assert.equal(pages.size,1);const entry=pages.docs[0].data();assert.equal(entry.entries.length,1);assert(entry.entries[0].lines.some(l=>l.label==='Bier'&&l.delta===1));assert.equal((await sdk.getDoc(sdk.doc(db,'clubs',club,'state','current'))).data().persons[0].drinks.beer,1);
  await assertFails(sdk.deleteDoc(pages.docs[0].ref));await assertFails(sdk.setDoc(pages.docs[0].ref,{...entry,entries:[]}));
 }finally{await env.cleanup();}
});

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {parseHTML}=require('linkedom');
const read=file=>fs.readFileSync(file,'utf8');
const settle=()=>new Promise(resolve=>setImmediate(resolve));

function fixture(){
 const {document,Event}=parseHTML(read('getraenke-abrechnung.html'));
 const find=id=>document.getElementById(id);
 const activity={subscriptions:[],unsubscribed:[],reconnects:0,logins:0,logouts:0};
 let auth,upload=true,pending=false;
 const user=(role=true)=>({uid:'leitung',email:'kegeln@example.test',
  getIdTokenResult:async()=>({claims:{kcOperator:role}})});
 let account=user();
 const stationClient=(device,kind)=>{
  if(!kind)return {
   onAuth:fn=>{assert.equal(auth,undefined,'single Firebase auth observer');auth=fn;},
   signIn:async()=>{activity.logins++;void auth(account);return {user:account};},
   signOut:async()=>{activity.logouts++;void auth(null);}
  };
  const watch=(surface,club)=>{
   activity.subscriptions.push([kind,surface,club]);
   return ()=>activity.unsubscribed.push([kind,surface,club]);
  };
  return {
   watchControl:club=>watch('control',club),
   watchPresence:club=>watch('presence',club),
   watchQueued:club=>watch('queue',club)
  };
 };
 const local=new Map();
 const scope={
  document,stationClient,ACTIVE_CLUB:'Club',getClubFirestoreId:()=> 'club',
  localStorage:{getItem:key=>local.get(key),setItem:(key,value)=>local.set(key,value)},
  KCTabletSync:{ready:true,reconnect:async()=>activity.reconnects++,
   diagnostics:()=>({pendingSequence:pending?2:null}),waitForUpload:async()=>upload},
  navigator:{onLine:true},setInterval:()=>1
 };
 scope.window=scope;
 vm.runInNewContext(read('js/station-admin.js').split('\n').slice(1).join('\n'),scope);
 const submit=()=>{
  find('kc-operator-email').value='kegeln@example.test';
  find('kc-operator-password').value='test-only';
  find('kc-operator-login').dispatchEvent(new Event('submit',{cancelable:true}));
 };
 return {find,activity,user,emit:user=>auth(user),submit,setAccount:value=>account=value,
  setUpload:(hasPending,value)=>{pending=hasPending;upload=value;}};
}

test('one visible login updates both station views, and logout waits for pending bookings',async()=>{
 const {find,activity,emit,submit,setUpload}=fixture();
 assert.equal(find('kc-operator-badge').dataset.state,'loading');
 assert(find('kc-operator-login').hidden);
 await emit(null);
 assert.equal(find('kc-operator-badge-status').textContent,'Anmeldung erforderlich');
 assert(!find('kc-operator-login').hidden);
 assert(!find('kc-station-open-login').hidden);
 assert(!find('kc-wurf-open-login').hidden);

 submit();
 await settle();
 assert.equal(activity.logins,1);
 assert.equal(activity.reconnects,1);
 assert.equal(find('kc-operator-password').value,'');
 assert.equal(find('kc-operator-badge-status').textContent,'Angemeldet');
 assert.equal(find('kc-operator-identity').textContent,'kegeln@example.test');
 assert(find('kc-operator-login').hidden);
 for(const prefix of ['kc-station','kc-wurf']){
  assert(find(prefix+'-open-login').hidden);
  assert(!find(prefix+'-management').hidden);
 }
 assert.deepEqual(activity.subscriptions,[['drink','control','club'],['drink','presence','club'],
  ['drink','queue','club'],['wurf','control','club'],['wurf','presence','club'],['wurf','queue','club']]);

 setUpload(true,false);
 find('kc-operator-signout').onclick();
 await settle();
 assert.equal(activity.logouts,0);
 assert.match(find('kc-operator-error').textContent,/noch Buchungen/);
 assert.equal(find('kc-operator-badge-status').textContent,'Angemeldet');

 setUpload(true,true);
 find('kc-operator-signout').onclick();
 await settle();
 assert.equal(activity.logouts,1);
 assert.deepEqual(activity.unsubscribed,activity.subscriptions);
 assert.equal(find('kc-operator-badge-status').textContent,'Anmeldung erforderlich');
 assert(find('kc-station-management').hidden);
 assert(find('kc-wurf-management').hidden);
});

test('a session is restored only with the role, and a login without the role is never shown as operator',async()=>{
 const restored=fixture();
 await restored.emit(restored.user());
 assert.equal(restored.find('kc-operator-badge-status').textContent,'Angemeldet');
 assert.equal(restored.activity.logins,0);
 const denied=fixture();
 await denied.emit(null);
 denied.setAccount(denied.user(false));
 denied.submit();
 await settle();
 assert.equal(denied.activity.logouts,1);
 assert.equal(denied.activity.reconnects,0);
 assert.equal(denied.activity.subscriptions.length,0);
 assert.equal(denied.find('kc-operator-badge-status').textContent,'Anmeldung erforderlich');
 assert.match(denied.find('kc-operator-error').textContent,/keine Spielleitungsfreigabe/);
});

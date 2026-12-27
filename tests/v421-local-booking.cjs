const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('js/station-admin.js','utf8');
const drain=src.slice(src.indexOf('async function drain()'),src.indexOf('async function action('));
function fixture(status='applied'){
 let release; const calls=[];let flushes=0;
 const c={loggingOut:false,isWurf:false,draining:false,busy:false,club:'club',control:{},queue:[{id:'one'}],navigator:{onLine:true},selectedClub:()=>c.club,window:{KCTabletSync:{ready:true},firestoreApi:{processDrinkStationCommand:async()=>{calls.push('process');return {status};}}},flush:()=>++flushes===1?Promise.resolve():new Promise(r=>{release=r;}),renderGetraenke:()=>calls.push('drinks'),updateStats:()=>calls.push('stats'),renderAll:()=>calls.push('all'),render:()=>{},errorText:String,console};
 vm.createContext(c);vm.runInContext(drain,c);return {c,calls,release:()=>release()};
}
test('Theke paints locally applied amounts while cloud receipt is outstanding',async()=>{const f=fixture();const pending=f.c.drain();await new Promise(r=>setImmediate(r));assert.deepEqual(f.calls,['process','drinks','stats']);f.release();await pending;assert.deepEqual(f.calls,['process','drinks','stats','all']);assert.equal(f.c.queue.length,0);});
test('rejected booking does not show optimistic table update',async()=>{const f=fixture('rejected');const pending=f.c.drain();await new Promise(r=>setImmediate(r));assert.deepEqual(f.calls,['process']);f.release();await pending;});

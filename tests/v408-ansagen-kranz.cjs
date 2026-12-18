const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{parseHTML}=require('linkedom');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),copy=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x)),evening='2026-11-12T19:00:00Z',rootPath='clubs/club/state/current',personPath=name=>'clubs/club/livePersons/'+encodeURIComponent(name.toLocaleLowerCase('de'));
const src=read('tests/v215-shared-sync.cjs'),harness=src.slice(src.indexOf('function database('),src.indexOf("test('two devices increment")),appCode=src.slice(src.indexOf('function fullApp('),src.indexOf("test('the complete app boots"));
const {database,initial,fullApp}=new Function('read','copy','assert','vm','parseHTML','require','evening','rootPath','personPath',harness+appCode+';return {database,initial,fullApp};')(read,copy,assert,vm,parseHTML,require,evening,rootPath,personPath);
const choices=[0,1,2,3,4,5,6,7,8,9,12];
const env={console};env.window=env;vm.createContext(env);
for(const p of ['js/kranz-policy.js','js/games/club-games-core.js','js/games/additional-core.js','js/games/expansion-core.js','js/games/extra-core.js','js/wurf-core.js'])vm.runInContext(read(p),env);
const M=env.KCExtraGames,P=env.KCKranzPolicy,A=env.KCAdditionalGames;
test('Ansagen has exactly 0–9 and 12; an existing fixed value migrates unchanged',()=>{
 assert.deepEqual(copy(P.values('ansagen')),choices);
 assert.equal(P.configured({},'ansagen').value,8);
 assert.equal(P.configured({extraGameSettings:{ansagen:{kranzValue:37}}},'ansagen').value,37);
 assert.deepEqual(copy(P.values('lattenzaun')),[1,2,3,4,5,6,7,8,9,12]);
 for(const n of [undefined,-1,10,11,13,1.5,'12'])assert.throws(()=>P.resolve({mode:'choose'},n,undefined,'ansagen'),/Kranzwert/);
});
test('all eleven selected Kranz values are scored separately from the physical throw, including reload and undo',()=>{
 const ctx={people:['A','B'].map(name=>({name,present:true})),catalog:[{key:'nine',label:'9er / Kranz'}],now:evening,eveningStartedAt:evening};
 let seq=0;
 for(const n of choices){
  let s=M.empty('ansagen');
  const run=(action,fields={})=>{
   const req={gameKey:'ansagen',gameId:s.id,opId:'ind_test_'+(++seq),expectedRevision:s.revision,action,...fields},before=s;
   const result=M.command(before,req,ctx);s=result.state;return {before,req};
  };
  run('start',{gameId:'indgame_test',players:['A','B'],config:{...M.defaults('ansagen'),rounds:2,throwsPerRound:3},kranzRule:{mode:'choose'}});
  assert.equal(A.forecastLimit(s.config),36);assert.throws(()=>run('announce',{target:37}),/Ansage/);
  run('announce',{target:36});
  for(const bad of [undefined,-1,10,11,13])assert.throws(()=>run('throw',{kind:'kranz',kranzValue:bad}),/Kranzwert/);
  const {before,req}=run('throw',{kind:'kranz',kranzValue:n});
  assert.equal(s.forecasts.A.total,n);assert.equal(s.history.at(-1).pins,8);assert.equal(s.history.at(-1).kranzValue,n);assert.equal(s.history.at(-1).kind,'kranz');
  assert.equal(M.effects(before,s,req,ctx).added[0].type,'kranz');
  s=copy(s);run('throw',{kind:'pins',pins:9});run('undo');
  assert.equal(s.forecasts.A.total,n);assert.equal(s.history.at(-1).kranzValue,n);
  run('undo');assert.equal(s.forecasts.A.total,0);assert.equal(s.forecasts.A.values.length,0);
 }
});
test('actual app settings and shared Kranz popup save free choice, cancellation, score, sync and Wurf station',async()=>{
 const root=initial();root.extraGameSettings={ansagen:{...copy(M.defaults('ansagen')),kranzValue:12}};
 const db=database({[rootPath]:root}),app=fullApp(db);await app.select();
 const select=app.document.getElementById('kranz-rule-ansagen');
 assert(select);assert.deepEqual([...select.options].map(o=>o.value),['8','12','choose']);assert.equal(select.value,'12');
 assert.equal(app.document.querySelector('#game-property-ansagen [data-exp-setting="kranzValue"]'),null);
 for(const o of select.options){if(o.value==='choose')o.setAttribute('selected','');else o.removeAttribute('selected');}
 await app.c.KCKranzUI.save('ansagen');
 assert.equal(db.root().extraGameSettings.kranzRules.ansagen.mode,'choose');
 assert.match(app.c.extraConfig('ansagen').kranzMode,/choose/);
 await app.c.indStart('ansagen');
 const name=app.c.KCExtraGames.current(app.c.indGet('ansagen'));
 assert.deepEqual(copy(db.root().ansagenState.kranzRule),{mode:'choose'});
 assert.match(app.document.getElementById('exp-announcement').getAttribute('max'),/^36$/);
 const old=copy(db.root());assert.equal(env.KCWurf.context({...old,dashboardActiveGame:'ansagen'},'ansagen').rule.mode,'choose');
 assert.equal(env.KCWurf.followUp(env.KCWurf.context({...old,dashboardActiveGame:'ansagen'},'ansagen')).number.max,36);
 await app.c.indAction('ansagen','announce',{target:20});
 const before=copy(db.root());let pending=app.c.indAction('ansagen','throw',{kind:'kranz'});
 const flush=()=>new Promise(resolve=>setImmediate(resolve));
 for(let i=0;i<10&&!app.document.querySelector('.kc-kranz-dialog');i++)await flush();
 let modal=app.document.querySelector('.kc-kranz-dialog');assert(modal);
 assert.deepEqual([...modal.querySelectorAll('.kc-kranz-choices button')].map(b=>Number(b.textContent)),choices);
 if(process.env.CHROMIUM_PATH){
  const browser=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
  try{
   const page=await browser.newPage({viewport:{width:1033,height:690}});
   await page.route('**/*',r=>r.abort());
   const html=require('./helpers/app-display-fixture.cjs').isolated(app.document.toString().replace(/<head>[\s\S]*?<\/head>/i,read('getraenke-abrechnung.html').match(/<head>[\s\S]*?<\/head>/i)[0]));
   await page.setContent(html);
   const measurements=await page.locator('.kc-kranz-choices button').evaluateAll(buttons=>buttons.map(b=>{const r=b.getBoundingClientRect();return {text:b.textContent,x:r.left,y:r.top,w:r.width,h:r.height,right:r.right,bottom:r.bottom};}));
   assert.deepEqual(measurements.map(m=>Number(m.text)),choices);
   assert(measurements.every(m=>m.w>=44&&m.h>=44&&m.x>=0&&m.y>=0&&m.right<=1033&&m.bottom<=690),JSON.stringify(measurements));
   if(process.env.TABLET_SCREENSHOT_DIR){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v408-ansagen-kranz.png'});}
  }finally{await browser.close();}
 }

 modal.querySelector('.secondary-btn').click();await pending;assert.deepEqual(db.root(),before);
 for(const value of [0,12]){
  pending=app.c.indAction('ansagen','throw',{kind:'kranz'});
  for(let i=0;i<10&&!app.document.querySelector('.kc-kranz-dialog');i++)await flush();
  modal=app.document.querySelector('.kc-kranz-dialog');assert(modal);
  [...modal.querySelectorAll('.kc-kranz-choices button')].find(b=>Number(b.textContent)===value).click();
  await pending;assert.equal(db.root().ansagenState.history.at(-1).kranzValue,value);
 }
 const saved=copy(db.root());assert.equal(saved.ansagenState.forecasts[name].total,12);
 assert.deepEqual(saved.ansagenState.forecasts[name].values,[0,12]);
 const b=fullApp(db);await b.select();assert.equal(b.document.getElementById('kranz-rule-ansagen').value,'choose');
 assert.equal(b.c.indGet('ansagen').forecasts[name].total,12);
 // Wurf station's current turn publishes the same rule and allows 0 and 12.
 const turn=env.KCWurf.context({...saved,dashboardActiveGame:'ansagen'},'ansagen');
 for(const n of [0,12])assert.equal(P.resolve(turn.rule,n,undefined,'ansagen'),n);
});

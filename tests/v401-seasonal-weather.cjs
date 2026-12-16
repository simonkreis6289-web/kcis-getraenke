const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(f,'utf8');
const env={};env.window=env;vm.createContext(env);
for(const file of ['seasonal-schedule','seasonal-weather'])vm.runInContext(read('js/'+file+'.js'),env);
const S=env.KCSeasonalSchedule,W=env.KCSeasonalWeather;
const profile=(theme,values={})=>S.entry({theme,app:values}).app;
const rects={screen:[{x:0,y:0,w:1033,h:680}]};
test('V401 weather counts, migration, independent profiles and roundtrip',()=>{
 for(const n of [75,100,150,200]){
  const original=S.normalize({app:{animation:true},entries:[{theme:'winter',app:{enabled:true,particleCount:n},tv:{particleCount:40}}]});
  const restored=S.normalize(JSON.parse(JSON.stringify(original)));
  assert.equal(restored.entries[0].app.particleCount,n);
  assert.equal(restored.entries[0].tv.particleCount,40);
  assert.equal(JSON.stringify(restored),JSON.stringify(original));
 }
 assert.equal(profile('winter').particleCount,75);
 assert.equal(profile('autumn').particleCount,40);
 assert.equal(profile('winter',{continuous:true,count:16,limit:48}).particleCount,16);
 assert.equal(profile('winter',{count:16,limit:36}).particleCount,36);
 assert.equal(profile('newyear',{count:100}).count,32);
});
test('winter starts distributed, continuously recycles, and drains, holds, melts and restarts',()=>{
 const continuous=W.create('winter',profile('winter',{particleCount:150,snowCover:false}));
 continuous.step(0,rects);
 const first=continuous.inspect();
 assert.equal(first.air,150);assert(first.positions.some(p=>p[1]<100));assert(first.positions.some(p=>p[1]>580));
 assert(new Set(first.positions.map(p=>p[2])).size>100);
 for(let i=0;i<36000;i++)continuous.step(.1,rects);
 assert.equal(continuous.inspect().air,150);assert.equal(continuous.inspect().allocated,150);
 const snow=W.create('winter',profile('winter',{particleCount:150,snowHeight:5,snowBuild:500,snowHold:1,snowMelt:2,snowPause:1,speed:250}));
 const phases=new Set();
 for(let i=0;i<1500;i++){snow.step(.1,rects);phases.add(snow.inspect().phase);}
 for(const phase of ['fall','drain','hold','melt','pause'])assert(phases.has(phase),phase);
 assert(snow.inspect().cycle>0);
});
test('autumn wind clears accumulated leaves physically and bounded pool repeats',()=>{
 const wind=W.create('autumn',profile('autumn',{particleCount:60,leafMax:20,gustInterval:5,gustDuration:3,speed:200,gustDirection:'left'}));
 let ground=false,blowing=false,cleared=false;
 for(let i=0;i<3600;i++){
  wind.step(.1,rects);const s=wind.inspect();
  ground ||= s.ground>0;blowing ||= s.gust>0&&s.ground>0;cleared ||= blowing&&s.ground===0;
  assert(s.allocated<=80);
 }
 assert(ground&&blowing&&cleared);
});
test('browser weather UI, test toggle and visual snapshots at 1033dp and TV',{
 skip:!process.env.CHROMIUM_PATH&&'Working Chromium required'
},async()=>{
 const b=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const p=await b.newPage({viewport:{width:1033,height:690}});
  await p.setContent('<style>'+read('css/seasonal.css')+'body{font:18px Arial;background:#e8eef5;color:#183852}header{position:sticky;top:0;z-index:100;background:#1a3556;color:white;padding:25px}main{padding:10px}</style><header>KC Invaliden Schwadron <button id="hit">Bedienung</button></header><main id="settings"></main>');
  for(const name of ['seasonal-schedule','seasonal-art','seasonal-weather','seasonal-overlay','seasonal-settings'])await p.addScriptTag({content:read('js/'+name+'.js')});
  await p.evaluate(()=>{
   window.config=KCSeasonalSchedule.normalize({entries:[{id:'snow',theme:'winter',app:{enabled:true},tv:{enabled:true}}]});
   KCSeasonalOverlay.feed('app',config,[],'test');
   KCSeasonalSettings.render(document.querySelector('main'),config,{scope:'test',save:()=>{}});
   document.querySelector('#hit').onclick=()=>window.clicked=true;
  });
  const row=p.locator('[data-seasonal-entry="snow"]');await row.locator(':scope > summary').click();
  await row.locator('.seasonal-section').nth(1).locator('summary').click();
  const field=row.getByLabel('Gleichzeitig sichtbare Schneeflocken').first();
  for(const n of ['75','100','150']){
   await field.fill('');await field.pressSequentially(n);assert.equal(await field.inputValue(),n);await field.blur();
   assert.equal(await p.evaluate(()=>KCSeasonalSchedule.normalize(config).entries[0].app.particleCount),Number(n));
  }
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  if(process.env.TABLET_SCREENSHOT_DIR){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await p.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/weather-settings.png',fullPage:true});}
  await row.getByRole('button',{name:'In Haupt-App testen'}).click();
  const canvas=p.locator('body > canvas');await canvas.waitFor();
  assert.equal(await canvas.evaluate(c=>getComputedStyle(c).pointerEvents),'none');
  assert(Number(await canvas.evaluate(c=>getComputedStyle(c).zIndex))>100);
  await p.locator('#hit').click();assert.equal(await p.evaluate(()=>window.clicked),true);
  await row.getByRole('button',{name:'Test beenden'}).click();await canvas.waitFor({state:'detached'});
  // Full-screen visual samples on realistic header/table-colored backgrounds.
  await p.evaluate(()=>{document.querySelector('main').innerHTML='<h2>Spielstand</h2>'+Array.from({length:10},(_,i)=>'<div style="background:white;border-bottom:1px solid #d2deeb;padding:16px">Spieler '+(i+1)+'　　'+(i*7)+' Punkte</div>').join('');
   KCSeasonalOverlay.feed('app',{app:{animation:true},entries:[{theme:'winter',app:{enabled:true,particleCount:150,snowHeight:5,snowBuild:500}}]},[],'test');});
  await p.waitForTimeout(500);
  if(process.env.TABLET_SCREENSHOT_DIR)await p.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/weather-snow.png'});
  await p.setViewportSize({width:1920,height:1080});
  await p.evaluate(()=>KCSeasonalOverlay.feed('app',{app:{animation:true},entries:[{theme:'autumn',app:{enabled:true,particleCount:80,leafMax:100}}]},[],'test'));
  await p.waitForTimeout(3500);
  if(process.env.TABLET_SCREENSHOT_DIR)await p.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/weather-autumn.png'});
 }finally{await b.close();}
});

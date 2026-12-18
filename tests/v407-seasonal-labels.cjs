const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(f,'utf8');
const env={};env.window=env;vm.createContext(env);
vm.runInContext(read('js/seasonal-schedule.js'),env);
const S=env.KCSeasonalSchedule;
test('snow cover opacity and heading locations migrate and remain device specific',()=>{
 const initial=S.entry({theme:'winter',app:{opacity:80},tv:{}});assert.equal(initial.app.snowCoverOpacity,48);
 for(const value of [0,25,48,100,150,-1]){
  const e=S.entry({theme:'winter',app:{snowCoverOpacity:value,opacity:80},tv:{snowCoverOpacity:75}});
  assert.equal(e.app.snowCoverOpacity,Math.min(100,Math.max(0,value)));
  assert.equal(e.tv.snowCoverOpacity,75);assert.equal(e.app.opacity,80);
  assert.equal(JSON.stringify(S.entry(JSON.parse(JSON.stringify(e)))),JSON.stringify(e));
 }
 const e=S.entry({kind:'decoration',theme:'winter',app:{areas:[],decorateHeader:true},tv:{areas:[],decorateHeadings:true}});
 assert.equal(e.app.decorateHeader,true);assert.equal(e.app.decorateHeadings,false);
 assert.equal(e.tv.decorateHeader,false);assert.equal(e.tv.decorateHeadings,true);
 assert.equal(e.app.areas.length,0);assert.equal(e.tv.areas.length,0);
 assert.equal(JSON.stringify(S.entry(JSON.parse(JSON.stringify(e)))),JSON.stringify(e));
 assert.equal(S.entry({kind:'decoration'}).app.decorateHeader,false);
 assert(!('decorateHeader' in initial.app)&&!('snowCoverOpacity' in S.entry({theme:'autumn'}).app));
});
test('Ansagen setup uses the configured default and validates an individual Kranzwert without changing defaults',()=>{
 const e={window:{},KCExpansionGames:{isSide:()=>false,summary:(_key,c)=>'Kranz '+c.kranzValue},indDraft:()=>({names:['A','B']}),extraConfig:()=>({kranzMode:'fixed',kranzValue:8}),gameSetupMarkup:()=>'',indEscape:String,crypto:{randomUUID:()=>1},document:{getElementById:()=>null},installExpansionSettings:()=>{},showToast:()=>{e.error=true;},indRun:(_k,_a,req)=>req};
 const draft={};e.extraDraft=()=>draft;
 vm.createContext(e);
 vm.runInContext(read('js/games/expansion-ui.js').replace(/installExpansionSettings\(\);\s*$/,''),e);
 assert.match(e.expansionStartMarkup('ansagen',e.extraConfig(),false),/Kranzwert für dieses Spiel.*value="8"/);
 e.expansionKranzInput('12');assert.match(e.expansionStartMarkup('ansagen',e.extraConfig(),false),/value="12".*Kranz 12/);
 assert.equal(e.expansionStart('ansagen').config.kranzValue,12);
 assert.equal(e.extraConfig().kranzValue,8);
 e.expansionKranzInput('');assert.equal(e.expansionStart('ansagen'),undefined);assert(e.error);
});
test('Canvas snow cover alpha is independent and selectable heading decorations render on App and TV',{skip:!process.env.CHROMIUM_PATH&&'Working Chromium required',timeout:120000},async()=>{
 const b=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const p=await b.newPage({viewport:{width:1033,height:690}});
  await p.setContent('<style>'+read('css/seasonal.css')+'body{margin:0;font:20px Arial;background:#e8edf5;color:#203852}.app-header,.dashboard-header{height:95px;box-sizing:border-box;background:#243953;color:white;display:flex;align-items:center;justify-content:space-between;padding:18px 24px}.app-header h1,.dashboard-header strong{font-size:30px;margin:0}#header-datetime,#clock{font-size:32px;font-weight:bold}.app-content,.dashboard{padding:20px}.panel{background:white;padding:20px;border-radius:8px}th{padding:10px 24px}button{font:inherit}</style><header class="app-header"><h1>KC Invaliden Schwadron</h1><span id="header-datetime">20:15:28</span></header><main class="app-content"><section class="main-panel"><article class="panel"><h2>Getränkestand</h2><table><thead><tr><th>Name</th><th>Betrag</th></tr></thead><tbody><tr><td>Simon</td><td>12 €</td></tr></tbody></table><button id="hit">Buchung</button></article></section></main>');
  for(const name of ['seasonal-schedule','seasonal-art','seasonal-weather','seasonal-overlay','seasonal-settings'])await p.addScriptTag({content:read('js/'+name+'.js')});
  const alpha=await p.evaluate(()=>{
   const S=KCSeasonalSchedule,W=KCSeasonalWeather,c=document.createElement('canvas');c.width=400;c.height=180;
   const ctx=c.getContext('2d'),rects={screen:[{x:0,y:0,w:400,h:180}]};
   return [0,25,48,100].map(snowCoverOpacity=>{
    const d=S.entry({theme:'winter',app:{snowCoverOpacity,particleCount:100,snowHeight:10,snowBuild:500,speed:250,snowHold:30}}).app;
    const engine=W.create('winter',d);
    for(let i=0;i<2000&&engine.inspect().phase!=='hold';i++)engine.step(.1,rects);
    if(engine.inspect().phase!=='hold')throw Error('No hold');
    ctx.clearRect(0,0,c.width,c.height);engine.paint(ctx,rects);
    const data=ctx.getImageData(0,170,400,8).data,hist=new Map();
    for(let i=3;i<data.length;i+=4)if(data[i])hist.set(data[i],(hist.get(data[i])||0)+1);
    return [...hist].sort((a,b)=>b[1]-a[1])[0]?.[0]||0;
   });
  });
  assert.equal(alpha[0],0);assert(alpha[1]>=60&&alpha[1]<=70,JSON.stringify(alpha));assert(alpha[2]>=115&&alpha[2]<=130,JSON.stringify(alpha));assert.equal(alpha[3],255,JSON.stringify(alpha));
  for(const surface of ['app','tv']){
   if(surface==='tv'){
    await p.setViewportSize({width:1920,height:1080});
    await p.evaluate(()=>{document.querySelector('header').className='dashboard-header';document.querySelector('header h1').id='dashboard-club-title';document.querySelector('#header-datetime').id='clock';document.querySelector('main').className='dashboard';});
   }
   await p.evaluate(surface=>{window.mount=KCSeasonalOverlay.mount(surface);window.settings=KCSeasonalSchedule.normalize({[surface]:{decoration:true},entries:[{theme:'winter',kind:'decoration',[surface]:{enabled:true,areas:[],decorateHeader:true,opacity:100}}]});mount.update(settings,[],'test');},surface);
   const count=async()=>p.evaluate(()=>{
    const c=document.querySelector('body>.kc-seasonal-layer');if(!c)return [0,0];
    const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,split=Math.round(95*c.height/innerHeight);let head=0,table=0;
    for(let i=3;i<d.length;i+=4)if(d[i]>0){if(i/4<split*c.width)head++;else table++;}
    return [head,table];
   });
   await p.waitForFunction(()=>{const c=document.querySelector('body>.kc-seasonal-layer');return c?.width>300&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((x,i)=>i%4===3&&x>0);});
   let [head,table]=await count();assert(head>0&&table===0,JSON.stringify([surface,head,table]));
   await p.evaluate(surface=>{const d=settings.entries[0][surface];d.decorateHeader=false;d.decorateHeadings=true;mount.update(settings,[],'test');},surface);
   await p.waitForTimeout(100);[head,table]=await count();assert(head===0&&table>0,JSON.stringify([surface,head,table]));
   await p.evaluate(surface=>{settings.entries[0][surface].decorateHeader=true;mount.update(settings,[],'test');},surface);
   await p.waitForTimeout(100);[head,table]=await count();assert(head>0&&table>0);
   await p.locator('#hit').click();
   if(process.env.TABLET_SCREENSHOT_DIR){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await p.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v407-'+surface+'-headings.png'});}
   await p.evaluate(()=>mount.dispose());assert.equal(await p.locator('body>.kc-seasonal-layer').count(),0);
  }
  await p.evaluate(()=>{
   document.body.innerHTML='<main id="settings"></main>';
   window.config=KCSeasonalSchedule.normalize({entries:[{id:'snow',theme:'winter',app:{enabled:true},tv:{enabled:true}},{id:'winterdecor',kind:'decoration',theme:'winter',app:{enabled:true},tv:{enabled:true}}]});
   KCSeasonalSettings.render(document.querySelector('main'),config,{scope:'test',save:()=>{}});
  });
  const snow=p.locator('[data-seasonal-entry="snow"]');await snow.locator(':scope > summary').click();await snow.locator('.seasonal-section').nth(1).locator('summary').click();
  const field=snow.getByLabel('Deckkraft der Schneedecke (%)').first();await field.fill('');await field.pressSequentially('100');await field.blur();
  assert.equal(await p.evaluate(()=>config.entries[0].app.snowCoverOpacity),100);
  await snow.getByLabel('Gerät für Vorschau und Darstellung').selectOption('tv');await snow.getByLabel('Deckkraft der Schneedecke (%)').last().fill('25');await snow.getByLabel('Deckkraft der Schneedecke (%)').last().blur();
  assert.deepEqual(await p.evaluate(()=>[config.entries[0].app.snowCoverOpacity,config.entries[0].tv.snowCoverOpacity]),[100,25]);
  const deco=p.locator('[data-seasonal-entry="winterdecor"]');await deco.locator(':scope > summary').click();await deco.locator('.seasonal-section').nth(1).locator('summary').click();
  await deco.getByLabel('Kopfzeile inkl. Uhrzeit dekorieren').first().check();await deco.getByLabel('Gerät für Vorschau und Darstellung').selectOption('tv');await deco.getByLabel('Tabellen- und Kastenüberschriften dekorieren').last().check();
  assert.deepEqual(await p.evaluate(()=>[config.entries[1].app.decorateHeader,config.entries[1].app.decorateHeadings,config.entries[1].tv.decorateHeader,config.entries[1].tv.decorateHeadings]),[true,false,false,true]);
 }finally{await b.close();}
});

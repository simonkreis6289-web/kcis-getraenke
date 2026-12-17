const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(f,'utf8');
const env={};env.window=env;vm.createContext(env);
for(const name of ['seasonal-schedule','seasonal-art'])vm.runInContext(read('js/'+name+'.js'),env);
const S=env.KCSeasonalSchedule,A=env.KCSeasonalArt;
function artwork(progress,palette,intensity=60){
 const ellipses=[],colors=[];
 const c={globalAlpha:.85,beginPath(){},ellipse(x,y,rx,ry){ellipses.push({x,y,rx,ry});},moveTo(){},lineTo(){},closePath(){},fill(){colors.push(this.fillStyle);},stroke(){colors.push(this.strokeStyle);},createLinearGradient(){return{addColorStop(){}};}};
 A.particle(c,'rocket',progress,0,palette,'',false,false,intensity);
 assert.equal(c.globalAlpha,.85,'drawing restores incoming opacity');
 return {ellipses,colors};
}
test('rocket sparks grow during ascent and expanding firework rings have individual sizes and saturated colors',()=>{
 const low=artwork(.1,2),high=artwork(.42,2),first=artwork(.56,2),late=artwork(.85,2);
 const maxRadius=a=>Math.max(...a.ellipses.map(e=>e.rx));
 assert(maxRadius(high)>maxRadius(low)*2);
 assert(new Set(high.ellipses.slice(0,8).map(e=>e.rx.toFixed(2))).size>=5);
 assert(maxRadius(late)>maxRadius(first)*2);
 assert(late.ellipses[0].rx>late.ellipses[1].rx);
 assert(new Set(Array.from({length:30},(_,i)=>maxRadius(artwork(.85,i)).toFixed(1))).size>=15);
 assert(late.colors.includes('#ff8800')&&late.colors.includes('#a74300'));
 assert(artwork(.85,2,100).ellipses.length>artwork(.85,2,10).ellipses.length);
});
test('existing firework opacity is migrated unchanged, full transparency is supported per device',()=>{
 const rocket=S.entry({theme:'newyear',app:{opacity:35},tv:{opacity:100}});
 assert.equal(rocket.app.opacity,35);assert.equal(rocket.tv.opacity,100);
 assert.equal(S.entry({theme:'newyear',app:{opacity:0}}).app.opacity,0);
 assert.equal(S.entry({theme:'newyear',kind:'decoration',app:{opacity:0}}).app.opacity,5);
 assert.equal(S.entry({theme:'winter',app:{opacity:0}}).app.opacity,5);
});
test('actual settings, adjustable transparency per device, and full-screen firework animation render correctly',{skip:!process.env.CHROMIUM_PATH&&'Working Chromium required',timeout:120000},async()=>{
 const b=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const p=await b.newPage({viewport:{width:1033,height:690}});
  await p.setContent('<style>'+read('css/seasonal.css')+'</style><main id="settings"></main>');
  for(const name of ['seasonal-schedule','seasonal-art','seasonal-weather','seasonal-overlay','seasonal-settings'])await p.addScriptTag({content:read('js/'+name+'.js')});
  await p.evaluate(()=>{
   window.config=KCSeasonalSchedule.normalize({entries:[{id:'rocket',theme:'newyear',app:{enabled:true,opacity:80},tv:{enabled:true,opacity:35}}]});
   KCSeasonalSettings.render(document.querySelector('main'),config,{scope:'test',save:()=>{}});
  });
  const row=p.locator('[data-seasonal-entry="rocket"]');await row.locator(':scope > summary').click();await row.getByText('Darstellung und Ton',{exact:true}).first().click();
  const surface=row.getByLabel('Gerät für Vorschau und Darstellung');
  const app=row.locator('.seasonal-profiles > fieldset').first().getByLabel('Transparenz (%) · 0 = deckend');
  const tv=row.locator('.seasonal-profiles > fieldset').nth(1).getByLabel('Transparenz (%) · 0 = deckend');
  assert.equal(await app.inputValue(),'20');await app.fill('100');await app.blur();
  await surface.selectOption('tv');assert.equal(await tv.inputValue(),'65');await tv.fill('0');await tv.blur();
  await surface.selectOption('app');assert.equal(await app.inputValue(),'100');
  assert.deepEqual(await p.evaluate(()=>[config.entries[0].app.opacity,config.entries[0].tv.opacity]),[0,100]);

  // Drive the real shared canvas at deterministic timestamps and use representative light and dark panels.
  await p.setContent('<style>'+read('css/seasonal.css')+'body{margin:0;font:22px Arial;background:#e8eef5;color:#193452}.dashboard-header,.app-header{background:#193452;color:white;padding:28px}.sample{display:grid;grid-template-columns:1fr 1fr;height:calc(100vh - 82px);gap:18px;padding:18px;box-sizing:border-box}.sample section{border:1px solid #b7c8dc;border-radius:12px;padding:16px;background:#fff}.sample section+section{background:#172a44;color:white}button{padding:10px 24px;font:inherit}</style><header class="app-header dashboard-header"><span id="dashboard-club-title">KC Invaliden Schwadron</span></header><main class="sample"><section><h2>Getränke</h2><p>Alexander · 4,50 €</p><p>Marco · 8,00 €</p><button id="hit">Buchung</button></section><section><h2>Spielübersicht</h2><p>Team 1 · 35 Punkte</p><p>Team 2 · 22 Punkte</p></section></main>');
  for(const name of ['seasonal-schedule','seasonal-art','seasonal-weather','seasonal-overlay'])await p.addScriptTag({content:read('js/'+name+'.js')});
  await p.evaluate(()=>{
   let frames=new Map(),seq=0;
   window.requestAnimationFrame=cb=>{frames.set(++seq,cb);return seq;};
   window.cancelAnimationFrame=id=>frames.delete(id);
   window.advance=t=>{const queued=[...frames.values()];frames.clear();for(const cb of queued)cb(t);};
   window.launch=(surface,opacity)=>{
    window.engine?.dispose();let seed=123456;
    Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const settings=KCSeasonalSchedule.normalize({[surface]:{animation:true},entries:[{theme:'newyear',schedules:[{mode:'always'}],[surface]:{enabled:true,areas:['screen'],opacity,count:3,limit:3,interval:20}}]});
    window.engine=KCSeasonalOverlay.mount(surface);window.engine.update(settings,[],'test');
    advance(1000);
   };
   window.alphaStats=()=>{const c=document.querySelector('.kc-seasonal-layer'),data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let pixels=0,alpha=0;for(let i=3;i<data.length;i+=4){if(data[i])pixels++;alpha+=data[i];}return {pixels,alpha};};
  });
  for(const [surface,width,height]of [['app',1033,690],['tv',1920,1080]]){
   await p.setViewportSize({width,height});
   await p.evaluate(surface=>{launch(surface,100);advance(2800);},surface);
   const canvas=p.locator('.kc-seasonal-layer');assert.equal(await canvas.evaluate(e=>getComputedStyle(e).pointerEvents),'none');
   const ascent=await p.evaluate(()=>alphaStats());assert(ascent.pixels>100);
   if(process.env.TABLET_SCREENSHOT_DIR){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await p.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v405-'+surface+'-ascent.png'});}
   await p.evaluate(()=>advance(4600));const burst=await p.evaluate(()=>alphaStats());assert(burst.pixels>ascent.pixels*2);
   if(process.env.TABLET_SCREENSHOT_DIR)await p.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v405-'+surface+'-burst.png'});
   await p.evaluate(surface=>{launch(surface,40);advance(4600);},surface);
   const translucent=await p.evaluate(()=>alphaStats());assert(translucent.alpha>0&&translucent.alpha<burst.alpha*.75,JSON.stringify({burst,translucent}));
   await p.evaluate(surface=>{launch(surface,0);advance(4600);},surface);
   assert.equal((await p.evaluate(()=>alphaStats())).alpha,0);
   await p.locator('#hit').click();
   await p.evaluate(()=>engine.dispose());assert.equal(await canvas.count(),0);
  }
 }finally{await b.close();}
});

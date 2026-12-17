const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(f,'utf8');
const env={};env.window=env;vm.createContext(env);
for(const name of ['seasonal-schedule','seasonal-art'])vm.runInContext(read('js/'+name+'.js'),env);
const S=env.KCSeasonalSchedule,A=env.KCSeasonalArt;
test('all ten decoration motifs preserve saved profiles and fit the chosen edge',()=>{
 const themes=['winter','christmas','newyear','easter','marksmen','carnival','halloween','autumn','birthday','anniversary'];
 assert.deepEqual(Object.keys(S.decorations),themes);
 assert.match(S.decorations.winter,/Eiszapfen/);assert.match(S.decorations.carnival,/Luftschlangen/);
 for(const theme of themes){
  const entry=S.entry({kind:'decoration',theme,app:{enabled:true,areas:['top','left'],size:100,intensity:85,opacity:65},tv:{enabled:true,areas:['panels','ticker'],size:175,intensity:35,opacity:42}});
  assert.equal(entry.app.opacity,65);assert.equal(entry.tv.opacity,42);assert.equal(entry.tv.size,175);
  assert.deepEqual(JSON.parse(JSON.stringify(S.entry(JSON.parse(JSON.stringify(entry))))),JSON.parse(JSON.stringify(entry)));
  for(const height of [22,52,84,690]){
   const m=A.decorationMetrics(1033,height,entry.tv);assert(m.depth<=height&&m.count<=48&&m.count>0);
  }
  assert(A.decorationMetrics(1033,300,entry.app).count>A.decorationMetrics(1033,300,{...entry.app,intensity:10}).count);
 }
});
test('real Canvas renders natural hanging motifs on light/dark UI, respects area, opacity and lifecycle',{skip:!process.env.CHROMIUM_PATH&&'Working Chromium required',timeout:120000},async()=>{
 const browser=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const p=await browser.newPage({viewport:{width:1033,height:930}});
  await p.setContent('<style>body{margin:0;font:18px Arial;background:#e6edf6;color:#16304d}main{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:12px}article{border:1px solid #aac0d7;border-radius:8px;overflow:hidden;background:linear-gradient(90deg,#fff 50%,#17334e 50%);height:170px}h3{margin:8px;padding:4px 8px;display:inline-block;background:#fff;border-radius:4px}canvas{display:block;width:100%;height:100px}</style><main></main>');
  for(const name of ['seasonal-schedule','seasonal-art'])await p.addScriptTag({content:read('js/'+name+'.js')});
  const summary=await p.evaluate(()=>{
   const themes=Object.entries(KCSeasonalSchedule.decorations),out=[];
   for(const [theme,label]of themes){
    const block=document.createElement('article'),canvas=document.createElement('canvas'),title=document.createElement('h3');
    title.textContent=label;canvas.width=490;canvas.height=100;block.append(canvas,title);document.querySelector('main').append(block);
    const c=canvas.getContext('2d');const device=KCSeasonalSchedule.entry({kind:'decoration',theme,app:{size:100,intensity:65,opacity:85}}).app;
    c.globalAlpha=device.opacity/100;KCSeasonalArt.edgeDecoration(c,theme,canvas.width,canvas.height,device,0,'');
    const data=c.getImageData(0,0,canvas.width,canvas.height).data,rows=new Array(100).fill(0),bottom=[];
    for(let y=0;y<100;y++)for(let x=0;x<490;x++)if(data[(y*490+x)*4+3]>35)rows[y]++;
    for(let x=0;x<490;x++){let last=-1;for(let y=0;y<100;y++)if(data[(y*490+x)*4+3]>35)last=y;bottom.push(last);}
    out.push({theme,rows,distinct:[...new Set(bottom.filter(x=>x>=15))].length});
   }return out;
  });
  assert.equal(summary.length,10);for(const data of summary){assert(data.rows.some(n=>n>20),data.theme);assert(data.rows.slice(15,77).some(n=>n>4),data.theme);assert(data.rows.slice(78).every(n=>n===0),data.theme);}
  const snow=summary.find(x=>x.theme==='winter'),carnival=summary.find(x=>x.theme==='carnival');
  assert(snow.rows[3]>460,'continuous overhanging snow');assert(snow.distinct>15&&carnival.distinct>15,'irregular icicle and ribbon lengths');
  assert(carnival.rows[3]<300,'independent ribbons, no garland line');
  if(process.env.TABLET_SCREENSHOT_DIR){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await p.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v406-all-motifs.png'});}
  await p.setViewportSize({width:1033,height:690});
  await p.setContent('<style>'+read('css/seasonal.css')+'body{margin:0;font:22px Arial;background:#e8eef5;color:#193452}.dashboard-header,.app-header{height:80px;background:#193452;color:white;padding:25px;box-sizing:border-box}.app-content{display:grid;grid-template-columns:1fr 1fr;gap:14px;padding:14px}.panel{height:250px;padding:28px 14px;border:1px solid #adbed1;background:white;box-sizing:border-box}.panel+section{background:#193452;color:white}.dashboard-footer,.status-bar{position:fixed;bottom:0;height:35px;background:#193452;color:white;width:100%}button{padding:10px 24px;font:inherit}</style><header class="app-header dashboard-header"><span id="dashboard-club-title">KC Invaliden Schwadron</span></header><main class="app-content"><div class="main-panel side"><section class="panel"><h2>Getränke</h2><button id="hit">Buchung</button></section></div><div class="main-panel side"><section class="panel"><h2>Spielübersicht</h2><p>Team 1 · 35 Punkte</p></section></div></main><footer class="dashboard-footer status-bar">Laufschrift</footer>');
  for(const name of ['seasonal-schedule','seasonal-art','seasonal-weather','seasonal-overlay'])await p.addScriptTag({content:read('js/'+name+'.js')});
  const check=async(surface,theme,areas,opacity=100)=>{
   await p.evaluate(({surface,theme,areas,opacity})=>{
    window.edgeMount?.dispose();window.edgeMount=KCSeasonalOverlay.mount(surface);
    edgeMount.update({[surface]:{decoration:true},entries:[{kind:'decoration',theme,schedules:[{mode:'always'}],[surface]:{enabled:true,areas,opacity,intensity:70,size:100}}]},[],'edge-test');
   },{surface,theme,areas,opacity});
   const canvas=p.locator('body>.kc-seasonal-layer');await canvas.waitFor();
   await p.waitForFunction(()=>{const c=document.querySelector('body>.kc-seasonal-layer');return c.width>300&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0);});
   return canvas;
  };
  for(const [surface,width,height]of [['app',1033,690],['tv',1920,1080]]){
   await p.setViewportSize({width,height});
   const canvas=await check(surface,'winter',['top','panels','ticker']);
   assert.equal(await canvas.evaluate(c=>getComputedStyle(c).pointerEvents),'none');
   const painted=await canvas.evaluate(c=>{const ctx=c.getContext('2d'),d=ctx.getImageData(0,0,c.width,c.height).data,rows=[];for(let y=0;y<c.height;y++){let n=0;for(let x=0;x<c.width;x++)if(d[(y*c.width+x)*4+3]>20)n++;rows.push(n);}return rows;});
   assert(painted[2]>width*.6);assert(painted.slice(94,145).some(n=>n>width*.2));assert(painted.slice(-35).some(n=>n>width*.5));
   await p.locator('#hit').click();
   if(process.env.TABLET_SCREENSHOT_DIR)await p.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v406-'+surface+'-winter.png'});
   await check(surface,'carnival',['screen','panels','ticker']);
   if(process.env.TABLET_SCREENSHOT_DIR)await p.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v406-'+surface+'-carnival.png'});
   await p.evaluate(()=>edgeMount.dispose());assert.equal(await canvas.count(),0);
  }
 }finally{await browser.close();}
});
test('actual + − × ÷ and Ansagen boards are larger at 1033px without horizontal overflow',{skip:!process.env.CHROMIUM_PATH&&'Working Chromium required',timeout:240000},async()=>{
 const raw=process.env.KC_ALL_GAMES_FIXTURE?read(process.env.KC_ALL_GAMES_FIXTURE):await require('./helpers/all-games-tablet-fixture.cjs').populated(8);
 const html=require('./helpers/app-display-fixture.cjs').isolated(raw.replace(/<head>[\s\S]*?<\/head>/i,read('getraenke-abrechnung.html').match(/<head>[\s\S]*?<\/head>/i)[0]));
 const browser=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const p=await browser.newPage({viewport:{width:1033,height:690}});await p.route('**/*',r=>r.abort());await p.setContent(html);
  for(const key of ['plusminus','ansagen']){
   await p.evaluate(key=>displaySample(key),key);
   const name=key==='plusminus'?'#plusminus-board .game-compact-table tbody td:first-child':'#tab-ansagen .exp-forecast-table tbody th';
   const number=key==='plusminus'?'#plusminus-board .game-slot':'#tab-ansagen .exp-forecast-table tbody td';
   const table=key==='plusminus'?'#plusminus-board .game-compact-wrap':'#tab-ansagen .exp-forecast-table';
   const metrics=await p.evaluate(({name,number,table})=>{const n=document.querySelector(name),d=document.querySelector(number),t=document.querySelector(table);return {name:parseFloat(getComputedStyle(n).fontSize),number:parseFloat(getComputedStyle(d).fontSize),height:d.getBoundingClientRect().height,overflow:t.scrollWidth-t.clientWidth,page:document.documentElement.scrollWidth-innerWidth};},{name,number,table});
   assert(metrics.name>=24&&metrics.number>=26&&metrics.page<=1&&metrics.overflow<=1,JSON.stringify({key,metrics}));
   if(key==='plusminus'){
    assert(metrics.height>=62);
    const row=await p.locator('#plusminus-board tbody tr').first().evaluate(tr=>Array.from(tr.children,e=>({x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y,h:e.getBoundingClientRect().height})));
    assert.equal(row.length,11);assert(row.every(cell=>Math.abs(cell.y-row[0].y)<1&&Math.abs(cell.h-row[0].h)<1),'each arithmetic row must remain one row');
    assert(row.every((cell,i)=>!i||cell.x>row[i-1].x),'operators and numeric cells remain in equation order');
    assert(await p.locator('#plusminus-board tbody .pm-operator').first().evaluate(e=>parseFloat(getComputedStyle(e).fontSize))>=26);
   }
   if(process.env.TABLET_SCREENSHOT_DIR){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await p.locator(table).screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v406-'+key+'.png'});}
  }
 }finally{await browser.close();}
});

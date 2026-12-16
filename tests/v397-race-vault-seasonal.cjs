const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {parseHTML}=require('linkedom');
const read=file=>fs.readFileSync(file,'utf8');
const plain=value=>JSON.parse(JSON.stringify(value));
function context(files){
 const env={};env.window=env;vm.createContext(env);
 for(const file of files)vm.runInContext(read('js/'+file+'.js'),env);
 return env;
}

test('unknown vault digits survive serialization and undo, are shared across teams, and remain masked until each team hits',()=>{
 const env=context(['kranz-policy','games/club-games-core','games/expansion-core','games/extra-core','games/expansion-view','dashboard-tresor']);
 const M=env.KCExtraGames,G=env.KCExpansionGames,key='tresor';
 const players=['A','B','C','D'],people=players.map(name=>({name,present:true}));
 const ctx={people,now:'2026-12-16T19:00:00Z',eveningStartedAt:'today'};
 const config={...G.defaults(key),digits:2,commonCode:false,unknownDigits:[{position:1,min:4,max:8},{position:2,min:1,max:4}]};
 let state=M.empty(key),seq=0;
 function command(action,fields){
  state=M.command(state,{action,gameKey:key,gameId:'indgame_v397',opId:'ind_v397_'+(++seq),expectedRevision:state.revision,...fields},ctx).state;
 }
 command('start',{players,config});
 const codes=plain(state.startCodes),first=codes[0].digits[0];
 assert.deepEqual(codes[0],codes[1]);assert(first>=4&&first<=8);assert(codes[0].digits[1]>=1&&codes[0].digits[1]<=4);
 const playback=env.KCTresorPlayback.create({schedule:()=>1,cancel:()=>{}});
 playback(state);
 function boards(dashboard,frame=null,showWrongGuesses){
  return parseHTML(env.renderExpansionGameBoard(state,{dashboard,tresorFrame:frame,showWrongGuesses})).document;
 }
 function digit(doc,team,pos=0){return doc.querySelector('[data-exp-digit="safe'+team+'-'+pos+'"] strong').textContent;}
 assert.equal(digit(boards(false),1),'4 – 8');assert.equal(digit(boards(true),2),'4 – 8');
 command('throw',{kind:'pins',pins:9});
 const frame=playback(state);
 assert(!frame.shot.hit&&!frame.shot.joker);
 assert.match(boards(true,frame).querySelector('.vault-hit').textContent,/Gesucht: 4 – 8/);
 assert.equal(boards(true,frame,true).querySelector('.vault-guess-list').textContent,'9');
 assert.equal(boards(true,frame,false).querySelector('.vault-guess-list'),null);
 command('throw',{kind:'kranz'});assert.equal(state.teams[1].progress,0);
 command('throw',{kind:'pins',pins:9});command('throw',{kind:'pins',pins:9});
 const withGuesses=boards(true,null,true);
 assert.equal(withGuesses.querySelectorAll('[data-exp-digit="safe1-0"] s').length,1);
 command('throw',{kind:'pins',pins:first});
 assert.equal(digit(boards(false),1),String(first));assert.equal(digit(boards(true),2),'4 – 8');
 state=plain(state);command('undo');
 assert.deepEqual(plain(state.startCodes),codes);assert.equal(digit(boards(true),1),'4 – 8');
 assert.equal(G.validSettings(key,{...config,unknownDigits:[{position:1,min:7,max:4}]}),false);
 assert.equal(G.validSettings(key,{...config,unknownDigits:[...config.unknownDigits,{position:1,min:1,max:9}]}),false);
 const legacy={...G.defaults(key)};delete legacy.unknownDigits;delete legacy.showWrongGuesses;
 assert.equal(G.validSettings(key,legacy),true);
});

test('Berlin schedules honor DST, calendar dates, Easter, last club evening and manual expiry',()=>{
 const S=context(['seasonal-schedule']).KCSeasonalSchedule;
 const ms=Date.parse,now=ms('2026-12-15T23:00:00Z');
 const status=(rule,at,events)=>S.status(S.entry({schedules:[rule]}),ms(at),events);
 assert.equal(S.at('2026-12-16'),now);
 assert.equal(S.at('2026-03-29','02:30'),ms('2026-03-29T01:30:00Z'));
 assert.equal(S.at('2026-10-25','02:30'),ms('2026-10-25T00:30:00Z'));
 assert.equal(status({mode:'date',start:'2026-12-16'},'2026-12-15T22:59:59Z').active,false);
 assert.equal(status({mode:'date',start:'2026-12-16'},'2026-12-15T23:00:00Z').active,true);
 assert.equal(status({mode:'date',start:'2026-12-16'},'2026-12-16T23:00:00Z').active,false);
 assert.equal(status({mode:'instant',start:'2026-12-16',time:'19:30',minutes:60},'2026-12-16T19:30:00Z').active,false);
 assert.equal(status({mode:'range',repeat:'yearly',start:'2026-12-31',end:'2027-01-02'},'2027-01-02T18:00:00Z').active,true);
 const winter={mode:'range',repeat:'yearly',start:'12-01',end:'02-28'};
 assert.equal(status(winter,'2027-02-28T22:59:59Z').active,true);
 assert.equal(status(winter,'2027-02-28T23:00:00Z').active,false);
 assert.equal(status(winter,'2029-12-01T18:00:00Z').active,true);
 assert.deepEqual(plain(S.schedule({...winter,start:'2026-12-01',end:'2026-02-28'})),plain(S.schedule(winter)));
 assert.equal(S.error(S.normalize({entries:[{schedules:[winter]}]})),'');
 assert.match(S.error(S.normalize({entries:[{schedules:[{...winter,end:''}]}]})),/Bitte das Ende wählen/);
 assert.equal(status({mode:'date',repeat:'yearly',start:'02-29'},'2028-02-29T10:00:00Z').active,true);
 assert.equal(status({mode:'date',repeat:'yearly',start:'02-29'},'2029-02-28T10:00:00Z').active,false);
 assert.equal(S.easter(2027),'2027-03-28');
 assert.equal(status({mode:'range',repeat:'easter',easterOffset:-2,easterDays:4},'2027-03-26T16:00:00Z').active,true);
 const club=[{type:'kegeln',date:'2026-11-27'},{type:'kegeln',date:'2026-12-04'},{type:'tour',date:'2026-12-08'}];
 assert.equal(status({mode:'evening',start:'2026-12-11',daysBefore:14},'2026-12-04T20:00:00Z',club).active,true);
 assert.equal(status({mode:'evening',start:'2026-12-11',daysBefore:3},'2026-12-04T20:00:00Z',club).active,true);
 assert.equal(status({mode:'evening',start:'2026-12-11',daysBefore:14},'2026-12-05T20:00:00Z',club).active,false);
 assert.equal(status({mode:'evening',start:'2026-12-11',daysBefore:14},'2026-12-05T20:00:00Z',[]).active,true);
 const manual=S.entry({schedules:[{mode:'manual'}],runUntil:now+60000});
 assert.equal(S.status(manual,now).active,true);assert.equal(S.status(manual,now+60000).active,false);
 const settings=S.normalize({app:{animation:true},entries:[{theme:'easter',app:{enabled:true,areas:['top','bottom']},tv:{enabled:false}}]});
 assert(settings.app.animation&&!settings.tv.animation&&!settings.app.decoration);
 assert.deepEqual(plain(settings.entries[0].app.areas),['top','bottom']);assert.equal(settings.entries[0].tv.enabled,false);
 assert.deepEqual(plain(S.normalize(plain(settings))),plain(settings));
 const snow=S.entry({theme:'winter',tv:{continuous:true,random:true},app:{random:true}});
 assert(snow.tv.continuous&&!snow.tv.random&&!snow.app.continuous&&snow.app.random);
 assert.equal(S.entry({theme:'newyear',tv:{continuous:true}}).tv.continuous,false);
});

test('the TV race displays actual scores and records no game changes',()=>{
 const env=context(['games/sechstage-core','dashboard-six-days']),R=env.KCSixDays;
 const people=['A','B','C','D'].map(name=>({name,present:true}));
 const ctx={people,now:'2026-12-16T19:00:00Z',eveningStartedAt:'today'};
 let state=R.command(R.empty(),{action:'start',teams:[{players:['A','B']},{players:['C','D']}],raceId:'race_test',opId:'six_start',expectedRevision:0},ctx).state;
 state=R.command(state,{action:'throw',kind:'pins',pins:7,raceId:'race_test',opId:'six_throw',expectedRevision:1},ctx).state;
 const saved=plain(state),doc=parseHTML(env.renderSixDaysBoard(state,{dashboard:true})).document;
 assert.equal(doc.querySelector('.six-race-ranking li b').textContent,'7 P.');
 assert.equal(doc.querySelector('.six-race-turn strong').textContent,'B');
 assert.equal(doc.querySelector('.six-race-turn span').textContent,'Team 1');
 assert.match(doc.querySelector('.six-race-last').textContent,/A · 7 Holz/);
 const lapBoard=parseHTML(env.renderSixDaysBoard({...state,scores:{R1:96,R2:47}},{dashboard:true})).document;
 assert.match(lapBoard.querySelector('.six-race-ranking li').textContent,/96 P\..*2 Runden/);
 assert.match(lapBoard.querySelector('.six-race-ranking li:nth-child(2)').textContent,/47 P\..*0 Runden/);
 assert.equal(doc.querySelectorAll('.six-track-picture').length,1);assert.deepEqual(plain(state),saved);
});

test('a wide throw goes through the Six Days turn workflow with zero pins and no penalty',()=>{
 const env=context(['games/sechstage-core','evening-counters','wurf-core']),R=env.KCSixDays,W=env.KCWurf;
 const people=['A','B','C','D'].map(name=>({name,present:true}));
 const ctx={people,catalog:[],now:'2026-12-16T19:00:00Z',eveningStartedAt:'today'};
 const raceId='race_miss';
 const started=R.command(R.empty(),{action:'start',teams:[{players:['A','B']},{players:['C','D']}],
  raceId,opId:'six_start',expectedRevision:0},ctx).state;
 const root={dashboardActiveGame:'sechstage',currentEveningStartedAt:'today',sechstageState:started,persons:people};
 const turn=W.context(root);
 assert.equal(W.check(root,'today',W.envelope(turn,{kind:'vorbei'})).key,'sechstage');
 const request={action:'throw',kind:'vorbei',raceId,opId:'six_wide',expectedRevision:1};
 const thrown=R.command(started,request,ctx).state;
 assert.deepEqual(plain(R.effects(started,thrown,request,ctx)),{changes:[],added:[],removed:[]});
 assert.deepEqual(plain(thrown.history[0].physicalThrow),{kind:'vorbei',pins:0});
 assert.equal(thrown.turn.standing,9);
 assert.deepEqual(plain(thrown.turn.used),[1,0]);
 assert.equal(thrown.scores.R1,0);
 assert.equal(R.thrower(thrown),'B');
 assert.equal(R.command(thrown,request,ctx).repeat,true);
 const undone=R.command(thrown,{action:'undo',raceId,opId:'six_undo',expectedRevision:2},ctx).state;
 assert.deepEqual(plain(undone.turn.used),[0,0]);
 assert.equal(R.thrower(undone),'A');
});

test('canvas preview, per-device lifecycle and racing track work in a browser',{skip:!process.env.CHROMIUM_PATH&&'Working Chromium required'},async()=>{
 const b=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const p=await b.newPage({viewport:{width:1033,height:690}});
  await p.setContent('<style>'+read('css/seasonal.css')+'</style><main><div id="preview" class="seasonal-preview"></div><div id="settings"></div><div id="game"></div></main>');
  for(const name of ['seasonal-schedule','seasonal-art','seasonal-overlay','seasonal-settings','games/sechstage-core','dashboard-six-days'])await p.addScriptTag({content:read('js/'+name+'.js')});
  await p.evaluate(()=>{
   const S=window.KCSeasonalSchedule;
   const snow=S.entry({id:'snow',theme:'winter',app:{enabled:true,interval:1},schedules:[{mode:'range',repeat:'yearly',start:'01-01',end:'12-31'}]});
   const eggs=S.entry({id:'eggs',kind:'decoration',theme:'easter',app:{enabled:true}});
   const settings=S.normalize({entries:[snow,eggs],app:{animation:true,decoration:true}});
   window.KCSeasonalOverlay.feed('app',settings,[],'test');
   window.KCSeasonalSettings.render(document.querySelector('#settings'),settings,{scope:'test',save:()=>{}});
  });
  const canvas=p.locator('body > .kc-seasonal-layer');await canvas.waitFor();
  assert.equal(await canvas.count(),1);
  assert.equal(await canvas.evaluate(el=>getComputedStyle(el).pointerEvents),'none');
  await p.locator('#settings details summary').first().click();
  const snow=p.locator('[data-seasonal-entry="snow"]');
  assert.equal(await snow.getByLabel('Gleichzeitig sichtbare Objekte').first().isVisible(),false);
  assert.equal(await snow.getByRole('button',{name:'Duplizieren'}).isVisible(),false);
  await snow.getByText('Zeitplanung · Zeitraum',{exact:true}).click();
  assert.equal(await snow.locator('input[type=date]').count(),0);
  const begin=snow.getByRole('group',{name:'Beginn',exact:true});
  await begin.getByLabel('Monat').selectOption('12');
  await begin.getByLabel('Tag').selectOption('15');
  const end=snow.getByRole('group',{name:'Ende (einschließlich)',exact:true});
  await end.getByLabel('Monat').selectOption('02');
  await end.getByLabel('Tag').selectOption('28');
  await snow.getByLabel('Wiederholung').selectOption('once');
  assert.equal(await snow.locator('input[type=date]').count(),2);
  assert.match(await snow.getByLabel('Beginn',{exact:true}).inputValue(),/12-15$/);
  for(const width of [1033,640,390]){
   await p.setViewportSize({width,height:690});
   assert.equal(await snow.locator('.seasonal-rule').evaluate(el=>el.scrollWidth>el.clientWidth),false);
  }
  await p.setViewportSize({width:1033,height:690});
  await snow.getByText('Darstellung und Ton',{exact:true}).click();
  const surface=snow.getByLabel('Gerät für Vorschau und Darstellung');
  await snow.getByLabel('Festes Intervall (s)').first().fill('11');
  await surface.selectOption('tv');
  const tvProfile=snow.locator('.seasonal-profiles > fieldset').nth(1);
  await tvProfile.getByLabel('Festes Intervall (s)').fill('27');
  const cadence=tvProfile.getByLabel('Wiedergabe');
  await cadence.selectOption('continuous');
  assert.equal(await tvProfile.getByLabel('Festes Intervall (s)').isVisible(),false);
  assert.equal(await tvProfile.getByLabel('Flocken im Dauerbetrieb').isVisible(),true);
  await surface.selectOption('app');
  assert.equal(await snow.getByLabel('Festes Intervall (s)').first().inputValue(),'11');
  await surface.selectOption('tv');
  assert.equal(await cadence.inputValue(),'continuous');
  await cadence.selectOption('fixed');
  assert.equal(await tvProfile.getByLabel('Festes Intervall (s)').inputValue(),'27');
  await surface.selectOption('app');
  await snow.getByRole('button',{name:'Vorschau Haupt-App'}).click();
  await p.locator('.kc-seasonal-preview-layer').waitFor();
  await p.evaluate(()=>{
   window.KCSeasonalSettings.stopPreview();
   window.KCSeasonalOverlay.feed('app',null,[],'test');
  });
  assert.equal(await p.locator('.kc-seasonal-layer').count(),0);
  await p.evaluate(()=>{
   const state={id:'race',active:true,roundIndex:0,teamIndex:0,history:[],scores:{R1:1,R2:2},
    teams:[{id:'R1',name:'Team 1',players:['Anna']},{id:'R2',name:'Team 2',players:['Ben']}],
    turn:{playerIndex:0,used:[1,0],standing:8}};
   const game=document.querySelector('#game');
   game.innerHTML=KCSixDaysTV.markup(state);game.querySelector('figure').style.height='240px';
   KCSixDaysTV.update(game,state,'race',()=> '#25834c');
  });
  const track=p.locator('#game canvas');await track.waitFor();
  await p.waitForFunction(()=>document.querySelector('#game canvas').getContext('2d').getImageData(10,10,1,1).data[3]>0);
  assert.match(await p.locator('.six-race-ranking li').first().textContent(),/Team 2.*2 P/);
 }finally{await b.close();}
});

test('the taller dashboard header fits with the countdown and keeps the footer on screen',{
 skip:!process.env.CHROMIUM_PATH&&'Working Chromium required'
},async()=>{
 const b=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const p=await b.newPage();
  const html=read('dashboard.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link\b[^>]*>/g,'');
  const layout=read('css/dashboard-layout.css');
  const previous=layout.replace('padding:11px 14px;gap:12px;min-height:76px','padding:7px 14px;gap:12px;min-height:58px').replace('padding:9px 10px;min-height:70px','padding:7px 10px');
  for(const [w,h,min] of [[1920,1080,76],[1280,720,76],[900,540,70]]){
   await p.setViewportSize({width:w,height:h});
   await p.setContent(html);
   const stylesheet=await p.addStyleTag({content:previous});
   const originalHeight=await p.locator('.dashboard-header').evaluate(e=>{
    document.querySelector('#tv-countdown').style.display='block';
    return e.getBoundingClientRect().height;
   });
   await stylesheet.evaluate((e,css)=>e.textContent=css,layout);
   const sizes=await p.evaluate(()=>{
    document.querySelector('#tv-countdown').style.display='block';
    return [...document.querySelectorAll('.dashboard-header,#tv-countdown,.stage,.dashboard-footer')].map(e=>{
     const {height,top,bottom}=e.getBoundingClientRect();return {height,top,bottom};
    });
   });
   const [header,timer,stage,footer]=sizes;
   assert(header.height>=min&&header.height>=originalHeight+4&&header.height<=originalHeight+22,JSON.stringify({w,header,originalHeight}));
   assert(timer.height>0&&timer.top>=header.top&&timer.bottom<=header.bottom);
   assert(stage.top>header.bottom&&footer.bottom<=h);
  }
 }finally{await b.close();}
});

test('the TV test bypasses disabled effects temporarily and decorates the live clock glyphs',{
 skip:!process.env.CHROMIUM_PATH&&'Working Chromium required'
},async()=>{
 const b=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const p=await b.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
  p.setDefaultTimeout(5000);
  await p.setContent('<style>'+read('css/seasonal.css')+'</style>'+
   '<header class="dashboard-header" style="position:fixed;top:0;left:0;right:0;height:80px;background:#203347;color:white;font:700 36px sans-serif">'+
   '<strong id="dashboard-club-title">KC Invaliden Schwadron</strong><span id="clock">20:30:45</span></header><main id="dashboard-layout-settings" style="margin-top:85px"></main>');
  for(const name of ['seasonal-schedule','seasonal-art','seasonal-overlay','seasonal-settings','dashboard-link','evening-counters','dashboard-layout'])
   await p.addScriptTag({content:read('js/'+name+'.js')});
  await p.evaluate(()=>{
   const S=window.KCSeasonalSchedule;
   const snow=S.entry({id:'snow',theme:'winter',enabled:false,app:{enabled:false},tv:{enabled:false}});
   window.ACTIVE_CLUB='test';
   window.dashboardSettings={seasonal:S.normalize({entries:[snow]})};
   window.persistState=()=>{};
   window.saveToFirestore=async()=>{
    const root={syncProtocol:1,dashboardSettings:window.dashboardSettings};
    const state=window.KCDashboardLink.project(root);
    window.testSettings=state.dashboardSettings.seasonal;
    const frame={sequence:1,state,baseEvening:''};
    window.KCSeasonalOverlay.feed('tv',window.KCDashboardLink.reconcile(root,frame).dashboardSettings.seasonal,[],'test');
    return true;
   };
  });
  await p.addScriptTag({content:read('js/dashboard-layout-app.js')});
  await p.getByRole('tab',{name:'Saisonale Effekte'}).click();
  const canvas=p.locator('body > .kc-seasonal-layer');
  assert.equal(await canvas.count(),0);
  const snow=p.locator('[data-seasonal-entry="snow"]');
  await snow.locator(':scope > summary').click();
  await snow.getByText('Zeitplanung · Dauerhaft',{exact:true}).click();
  const mode=snow.locator('.seasonal-rule select').first();
  await mode.selectOption('range');
  assert.match(await snow.locator('.seasonal-schedule-message').textContent(),/Bitte den Beginn wählen/);
  await p.getByRole('button',{name:'Am TV testen'}).click();
  await canvas.waitFor();
  await p.waitForFunction(()=>{
   const c=document.querySelector('body > .kc-seasonal-layer'),b=document.querySelector('#clock').getBoundingClientRect();
   const ratio=c.width/innerWidth;
   return c.getContext('2d').getImageData(b.left*ratio,0,b.width*ratio,Math.ceil(b.bottom*ratio)).data.some((value,i)=>i%4===3&&value>0);
  });
  assert.equal(await p.locator('#clock').textContent(),'20:30:45');
  const transmitted=await p.evaluate(()=>window.testSettings);
  assert(!transmitted.tv.animation&&!transmitted.entries[0].enabled&&transmitted.tvPreview.tvPreviewUntil>Date.now());
  assert.equal(transmitted.entries[0].schedules[0].mode,'always','the test leaves the saved schedule intact');
  assert.equal(await mode.inputValue(),'range','the unsaved schedule remains in the editor');
  await p.getByRole('button',{name:'TV-Test beenden'}).click();
  await canvas.waitFor({state:'detached'});
  await p.evaluate(settings=>{
   settings.tvPreview=null;settings.tv.animation=true;settings.entries[0].enabled=true;settings.entries[0].tv.enabled=true;
   settings.entries[0].theme='carnival';
   window.KCSeasonalOverlay.feed('tv',settings,[],'test');
  },transmitted);
  await canvas.waitFor();
  await p.waitForFunction(()=>{
   const canvas=document.querySelector('body > .kc-seasonal-layer'),b=document.querySelector('#dashboard-club-title').getBoundingClientRect();
   return canvas.getContext('2d').getImageData(b.left,0,b.width,b.bottom).data.some((value,i)=>i%4===0&&value>160);
  });
  await p.evaluate(()=>{
   document.body.style.background='white';
   window.snowStarted=performance.now();
   const snow={
    tv:{animation:true},
    entries:[{id:'steady',theme:'winter',tv:{enabled:true,continuous:true,interval:900,duration:2,speed:250}}]
   };
   window.KCSeasonalOverlay.feed('tv',snow,[],'test');
  });
  await p.waitForFunction(()=>{
   if(performance.now()-window.snowStarted<1300)return false;
   const canvas=document.querySelector('body > .kc-seasonal-layer'),b=document.querySelector('.dashboard-header').getBoundingClientRect();
   const top=Math.ceil(b.bottom);
   const pixels=canvas.getContext('2d').getImageData(0,top,canvas.width,canvas.height-top).data;
   return pixels.some((value,i)=>i%4===3&&value>100&&pixels[i-3]<90&&pixels[i-2]<110);
  });
 }finally{await b.close();}
});

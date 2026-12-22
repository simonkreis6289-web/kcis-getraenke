const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom'),{isolated}=require('./helpers/app-display-fixture.cjs');
const read=f=>fs.readFileSync(f,'utf8'),files=['kranz-policy','games/club-games-core','games/extra-core','games/club-games-view','games/extra-view'];
const c={window:null};c.window=c;vm.createContext(c);for(const f of files)vm.runInContext(read('js/'+f+'.js'),c);
const names=['Alexander Mustermann','Marco','Daniel','David','Simon','Marcel','Marius','Julian','Christian','Sebastian','Andreas','Christopher','Jessica','Johannes','Benjamin','Katharina'];
function fixture(n){
 const core=c.KCExtraGames,players=names.slice(0,n),evening='2026-12-22T19:00:00Z',ctx={people:players.map(name=>({name,present:true})),catalog:[],eveningStartedAt:evening,now:evening};
 let s=core.empty('lottokoenig'),seq=0;
 function command(action,fields={}){s=core.command(s,{gameKey:'lottokoenig',gameId:'indgame_lotto',opId:'ind_v412_'+(++seq),expectedRevision:s.revision,action,...fields},ctx).state;}
 command('start',{players,config:{...core.defaults('lottokoenig'),lottoEarlyStop:false}});
 command('randomNumbers',{tickets:players.map(()=>({numbers:[4,12,20,28,36,44]}))});
 const roll=pins=>command('throw',{kind:'pins',pins});
 const round=(first,other)=>{roll(first);for(let i=1;i<n;i++)roll(other);};
 return {get s(){return s;},round,roll,undo:()=>command('undo')};
}
test('Lottokönig gaps include zero and follow the current player after a throw or undo on both surfaces',()=>{
 const f=fixture(8);
 function check(name,score,gaps){
  for(const dashboard of [false,true]){
   const panel=parseHTML(c.renderExtraGameBoard(f.s,{dashboard})).document.querySelector('.club-lotto-turn');
   assert.equal(panel.dataset.lottoPlayer,name);assert.equal(Number(panel.querySelector('.club-lotto-score b').textContent),score);
   assert.deepEqual([...panel.querySelectorAll('.club-lotto-gap')].map(e=>e.textContent),gaps);
  }
 }
 check(names[0],0,['+4','+12','+20','+28','+36','+44']);
 f.round(4,1);check(names[0],4,['0','+8','+16','+24','+32','+40']);
 f.round(9,2);check(names[0],13,['−9','−1','+7','+15','+23','+31']);
 f.roll(2);check(names[1],3,['+1','+9','+17','+25','+33','+41']);
 f.undo();check(names[0],13,['−9','−1','+7','+15','+23','+31']);
});
test('KC Theke app defaults to visible even when the previous TV setting was disabled, and preferences are independent',()=>{
 vm.runInContext(read('js/dashboard-layout.js'),c);
 const M=c.KCDashboardLayout;
 const old=M.normalize({eventToasts:{station:false,stationSeconds:0}});
 assert.equal(old.eventToasts.station,false);assert.equal(old.eventToasts.stationSeconds,0);
 assert.equal(old.eventToasts.stationApp,true);assert.equal(old.eventToasts.stationAppSeconds,5);
 const next=M.normalize({...old,eventToasts:{...old.eventToasts,station:true,stationSeconds:7,stationApp:false,stationAppSeconds:12}});
 assert.equal(next.eventToasts.station,true);assert.equal(next.eventToasts.stationSeconds,7);
 assert.equal(next.eventToasts.stationApp,false);assert.equal(next.eventToasts.stationAppSeconds,12);
});
const executable=process.env.CHROMIUM_PATH;
test('active score and all six distances fit actual tablet and TV CSS; app station popup is readable and click-through',{skip:!executable,timeout:60000},async()=>{
 const b=await require('playwright').chromium.launch({executablePath:executable,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const p=await b.newPage({viewport:{width:1033,height:690},reducedMotion:'reduce'});await p.route('**/*',r=>r.abort());
  const snap=async(name)=>{if(process.env.TABLET_SCREENSHOT_DIR){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await p.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/'+name+'.png'});}};
  const check=async(w,mode)=>{
   const m=await p.locator('.club-lotto-turn').evaluate(e=>{
    const rect=n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};},score=e.querySelector('.club-lotto-score b'),slots=[...e.querySelectorAll('.club-lotto-slot')];
    return {panel:rect(e),score:rect(score),scoreFont:parseFloat(getComputedStyle(score).fontSize),slots:slots.map(s=>({ball:rect(s.firstChild),gap:rect(s.lastChild),font:parseFloat(getComputedStyle(s.lastChild).fontSize),text:s.lastChild.textContent}))};
   });
   assert.equal(m.slots.length,6);assert.deepEqual(m.slots.map(s=>s.text),['−9','−1','+7','+15','+23','+31']);
   assert(m.panel.x>=0&&m.panel.right<=w+1&&m.scoreFont>=48&&m.score.h>=30,JSON.stringify({w,mode,m}));
   for(const s of m.slots)assert(s.ball.x>=m.panel.x-1&&s.ball.right<=m.panel.right+1&&s.ball.bottom<=s.gap.y+1&&Math.abs(s.ball.x+s.ball.w/2-s.gap.x-s.gap.w/2)<=2&&s.font>=19&&s.gap.h>=10,JSON.stringify({w,mode,m}));
   if(w>=600)assert(m.slots.every(s=>s.ball.x>m.score.right&&Math.abs(s.ball.y-m.slots[0].ball.y)<1),JSON.stringify({w,mode,m}));
  };
  const f=fixture(8);f.round(4,1);f.round(9,2);
  const app=read('getraenke-abrechnung.html');await p.setContent(isolated(app));
  await p.evaluate(html=>{document.querySelector('#app').style.display='block';displaySample('lottokoenig');document.getElementById('lottokoenig-board').innerHTML=html;},c.renderExtraGameBoard(f.s));
  for(const [w,h] of [[1033,690],[390,780]]){
   await p.setViewportSize({width:w,height:h});await check(w,'app');await p.locator('.club-lotto-turn').scrollIntoViewIfNeeded();await snap('v412-lotto-app-'+w);
  }
  await p.setViewportSize({width:1033,height:690});
  await p.locator('.club-lotto-turn').scrollIntoViewIfNeeded();
  await p.addScriptTag({content:read('js/dashboard-event-toasts.js')});
  await p.evaluate(()=>{
   const now=Date.now(),root={currentEveningStartedAt:'evening',stationEvents:[],dashboardSettings:{eventToasts:{station:false,stationSeconds:0,stationApp:true,stationAppSeconds:5}}};
   window.KCClubToasts.feedApp(root,'club',now);
   root.stationEvents.push({id:'station_new',evening:'evening',at:new Date(now).toISOString(),description:'Buchung',items:[{name:'Alexander Mustermann',drink:'Bier',quantity:2,cents:400},{name:'Marco',drink:'Cola',quantity:1,cents:250}]});
   window.KCClubToasts.feedApp(root,'club',now);window.KCClubToasts.feedApp(root,'club',now);
  });
  const popup=p.locator('#app-station-booking .station-booking-card');
  assert.equal(await popup.count(),1);
  assert.match(await popup.innerText(),/KC Theke · Gebucht[\s\S]*Alexander Mustermann[\s\S]*2 × Bier[\s\S]*Marco[\s\S]*6,50/);
  const pos=await popup.evaluate(e=>{const r=e.getBoundingClientRect(),style=getComputedStyle(e);const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,font:parseFloat(style.fontSize),clickThrough:!e.contains(hit),overflow:e.scrollWidth-e.clientWidth};});
  assert(pos.x>=0&&pos.y>=0&&pos.right<=1033&&pos.bottom<=690&&pos.font>=20&&pos.clickThrough&&pos.overflow<=1,JSON.stringify(pos));
  await snap('v412-app-station');
  await p.evaluate(()=>KCClubToasts.resetStation());
  const tv=read('dashboard.html');await p.setContent(tv.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link\b[^>]*>/g,''));
  for(const [,file] of tv.matchAll(/<link rel="stylesheet" href="(css\/[^"?]+)/g))await p.addStyleTag({content:read(file)});
  const a=tv.indexOf('function fitTvBoard(){'),end=tv.indexOf("if(typeof ResizeObserver!=='undefined')",a);
  await p.addScriptTag({content:'let fitInProgress=false;\n'+tv.slice(a,end)});
  for(const [w,h,n] of [[1920,1080,8],[1280,720,16]]){
   const f=fixture(n);f.round(4,1);f.round(9,2);await p.setViewportSize({width:w,height:h});
   await p.evaluate(html=>{document.getElementById('game-body').innerHTML='<div class="tv-board">'+html+'</div>';fitTvBoard();},c.renderExtraGameBoard(f.s,{dashboard:true}));
   await check(w,'tv');await snap('v412-lotto-tv-'+w);
  }
 }finally{await b.close();}
});

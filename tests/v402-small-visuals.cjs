const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{parseHTML}=require('linkedom');
const read=f=>fs.readFileSync(f,'utf8');
test('TV drink payments show each present or departed payer without changing consumption totals',()=>{
 const s=read('tests/v185-regression.cjs'),a=s.indexOf('function context(html){'),b=s.indexOf('async function settle(',a);
 const dashboard=new Function('read','vm','parseHTML','assert','require','let sequence=0;'+s.slice(a,b)+';return dashboard;')(read,vm,parseHTML,assert,require);
 const root={persons:[
  {name:'Marcel',present:true,paid:3.5,drinks:{beer:5},strafen:{}},
  {name:'Simon',present:true,paid:0,drinks:{beer:4},strafen:{}},
  {name:'Marco',present:true,paid:12,showPaymentStatus:false,drinks:{beer:4},strafen:{}},
  {name:'Julian',present:true,left:true,paid:6,drinks:{beer:2},strafen:{}}
 ],DRINKS:[{key:'beer',label:'Bier'}],prices:{beer:3}};
 let update;
 const f=dashboard({root:()=>root,subscribe:(_club,fn)=>{update=fn;fn(root);return ()=>{};}});
 f.c.window.dashboardTest.connect('club','Club');
 const row=name=>[...f.document.querySelectorAll('#drinks .listrow')].find(x=>x.querySelector('.name').textContent.startsWith(name));
 assert.match(row('Marcel').querySelector('.drink-payment').textContent,/3,50/);
 assert.match(row('Marcel').querySelector('.value').textContent,/15,00/);
 assert.match(row('Marco').querySelector('.drink-payment').textContent,/12,00/);
 assert.equal(row('Simon').querySelector('.drink-payment'),null);
 assert.match(row('Julian').querySelector('.drink-payment').textContent,/6,00/);
 assert.match(row('Julian').querySelector('.name').textContent,/✓/);
 assert.match(f.document.getElementById('drinks-total').textContent,/45,00/);
 assert.match(f.document.getElementById('drinks-paid-total').textContent,/21,50/);
 assert.equal(f.document.querySelector('#fines .drink-payment'),null);
 root.persons[0].paid=0;root.persons[1].paid=2;update(root);
 assert.equal(row('Marcel').querySelector('.drink-payment'),null);
 assert.match(row('Simon').querySelector('.drink-payment').textContent,/2,00/);
 assert.match(f.document.getElementById('drinks-paid-total').textContent,/20,00/);
});

test('app fence keeps name, slats, count and price visible on tablet and narrow screens',{
 skip:!process.env.CHROMIUM_PATH&&'Working Chromium required'
},async()=>{
 const b=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const p=await b.newPage({viewport:{width:1033,height:690}});
  const html=read('getraenke-abrechnung.html');
  await p.setContent(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link\b[^>]*>/g,''));
  for(const [,file] of html.matchAll(/<link rel="stylesheet" href="(css\/[^"?]+)/g))await p.addStyleTag({content:read(file)});
  for(const file of ['player-colors','game-player-rows','game-headings','kranz-policy','games/extra-core','games/extra-view'])await p.addScriptTag({content:read('js/'+file+'.js')});
  for(const [width,slats,n] of [[1033,35,8],[1033,50,16],[753,35,8],[390,31,8]]){
   await p.setViewportSize({width,height:690});
   const view=await p.evaluate(({slats,n})=>{
    const people=['Marcel','Marco','Daniel','David','Simon','Alexander','Marius','Julian','Christian','Sebastian','Andreas','Christopher','Jessica','Johannes','Benjamin','Katharina'].slice(0,n).map(name=>({name,present:true}));
    const config={...KCExtraGames.defaults('lattenzaun'),slats};
    const ctx={people,catalog:[],now:'2026-12-17T19:00:00Z',eveningStartedAt:'today'};
    const command=(state,action,fields,id)=>KCExtraGames.command(state,{gameKey:'lattenzaun',gameId:'indgame_fence',action,opId:'ind_fence_'+id,expectedRevision:state.revision,...fields},ctx).state;
    let state=command(KCExtraGames.empty('lattenzaun'),'start',{players:people.map(p=>p.name),config},1);
    state=command(state,'throw',{pins:7,kind:'pins'},2);
    state=command(state,'throw',{pins:6,kind:'pins'},3);
    const app=document.querySelector('#app');app.style.display='block';
    document.querySelector('#loading-screen').style.display='none';
    app.innerHTML='<main id="main-spiele" style="padding:12px;width:100%;box-sizing:border-box"><div id="tab-lattenzaun">'+renderExtraGameBoard(state)+'</div></main>';
    const area=app.querySelector('#tab-lattenzaun');
    KCGameHeadings.clean(area,'lattenzaun');KCPlayerRows.styleSoloRows(area,people);
    const list=area.querySelector('.extra-fences'),rows=[...list.children],rect=el=>el.getBoundingClientRect();
    return {width:list.clientWidth,scroll:list.scrollWidth,rows:rows.length,slats:rows[0].querySelectorAll('i').length,filled:area.querySelectorAll('i.filled').length,
     clipped:rows.some(row=>[row.querySelector('.extra-fence-count b'),row.querySelector('.extra-fence-price')].some(e=>e.scrollWidth>e.clientWidth+1||rect(e).right>rect(row).right)),
     clippedNames:rows.filter(row=>{const el=row.querySelector('.extra-fence-name strong');return el.scrollWidth>el.clientWidth+1}).map(row=>row.querySelector('strong').textContent),
     current:area.querySelector('[aria-current=true] strong').textContent,
     last:area.querySelector('.extra-fence-last b').textContent,
     narrow:rect(rows[0].querySelector('.extra-fence')).top>=rect(rows[0].querySelector('.extra-fence-name')).bottom-1
    };
   },{slats,n});
   assert.equal(view.rows,n);assert.equal(view.slats,slats);assert.equal(view.filled,1);
   assert(view.scroll<=view.width+1,JSON.stringify(view));assert.equal(view.clipped,false,JSON.stringify(view));
   assert.equal(view.current,'Daniel');assert.equal(view.last,'6 Holz');
   if(width===1033)assert.deepEqual(view.clippedNames,[]);
   if(width<800)assert.equal(view.narrow,true,JSON.stringify(view));
   if(process.env.TABLET_SCREENSHOT_DIR){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await p.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v402-fence-'+width+'-'+slats+'.png',fullPage:true});}
  }
 }finally{await b.close();}
});

test('snow cover stays translucent in the browser; drink payments remain visually distinct',{
 skip:!process.env.CHROMIUM_PATH&&'Working Chromium required'
},async()=>{
 const b=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const p=await b.newPage({viewport:{width:1920,height:1080}});
  const html=read('dashboard.html');
  await p.setContent(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link\b[^>]*>/g,''));
  for(const [,file] of html.matchAll(/<link rel="stylesheet" href="(css\/[^"?]+)/g))await p.addStyleTag({content:read(file)});
  const start=html.indexOf('function list('),end=html.indexOf('function decorateGutterRows(',start);
  await p.addScriptTag({content:"const $=id=>document.getElementById(id),fmt=new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'});"+html.slice(start,end)});
  for(const n of ['seasonal-schedule','seasonal-weather'])await p.addScriptTag({content:read('js/'+n+'.js')});
  const result=await p.evaluate(()=>{
   const rows=[{name:'Marcel',amount:12,paid:5},{name:'Marco',amount:9,paid:0},{name:'Alexander',amount:20,paid:12.5},{name:'Julian ✓',amount:6,paid:6,settled:true}];
   list('drinks',rows,r=>fmt.format(r.amount),'');decorateDrinkRows(rows);
   const cv=document.createElement('canvas');cv.width=1920;cv.height=1080;cv.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:2147483647';document.body.append(cv);
   const device=KCSeasonalSchedule.entry({theme:'winter',app:{particleCount:150,snowHeight:30,snowBuild:500,speed:250}}).app;
   const engine=KCSeasonalWeather.create('winter',device),rects={screen:[{x:0,y:0,w:1920,h:1080}]};
   for(let i=0;i<2000&&engine.inspect().phase!=='hold';i++)engine.step(.1,rects);
   const ctx=cv.getContext('2d');engine.paint(ctx,rects);
   const pixels=ctx.getImageData(0,1050,1920,30).data;
   let translucent=0,opaque=0;for(let i=3;i<pixels.length;i+=4){if(pixels[i]>50&&pixels[i]<155)translucent++;if(pixels[i]>235)opaque++;}
   return {translucent,opaque,phase:engine.inspect().phase,paid:[...document.querySelectorAll('#drinks .drink-payment')].map(e=>e.textContent),width:document.querySelector('#drinks').clientWidth};
  });
  assert.equal(result.phase,'hold');assert(result.translucent>1000&&result.opaque===0,JSON.stringify(result));assert.equal(result.paid.length,3);
  if(process.env.TABLET_SCREENSHOT_DIR){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await p.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/v402-drinks-snow.png'});}
 }finally{await b.close();}
});

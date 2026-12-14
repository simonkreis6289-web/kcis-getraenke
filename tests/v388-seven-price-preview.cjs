const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{parseHTML}=require('linkedom');
const read=p=>fs.readFileSync(p,'utf8');
function model(){const c={};c.window=c;vm.createContext(c);for(const file of ['js/kranz-policy.js','js/games/individual-core.js','js/game-player-rows.js','js/games/individual-view.js'])vm.runInContext(read(file),c);return c;}
test('seven price preview matches every actual placement, including addition and deferred division',()=>{
 const c=model(),M=c.KCIndividual,ctx={people:['Anna','Ben'].map(name=>({name,present:true})),now:'2026-12-14T06:00:00Z',eveningStartedAt:'today'},targets=[7,14,21,28,35,42,49];let s=M.empty('siebener'),sequence=0;
 const request=(state,action,fields={})=>M.command(state,{gameKey:'siebener',gameId:'indgame_seven_prices',action,opId:'ind_seven_preview_'+(++sequence),expectedRevision:state.revision,...fields},ctx).state;
 s=request(s,'start',{players:['Anna','Ben'],sevenSettings:{targets,pinCents:5,kranzMode:'fixed',kranzValue:8,addLimit:2,divisor:2}});
 s=request(s,'throw',{kind:'pins',pins:5});assert(!parseHTML(c.renderSevenLiveCard(s,'Anna')).document.querySelector('.seven-target-price'),'no misleading prices before both throws');
 s=request(s,'throw',{kind:'pins',pins:8});const before=JSON.stringify(s),doc=parseHTML(c.renderSevenLiveCard(s,'Anna')).document,cards=[...doc.querySelectorAll('.seven-live-targets .is-open')];
 assert.deepEqual(cards.map(e=>e.querySelector('.seven-target-price').textContent.replace('× ','').trim()),['1,65 €','1,30 €','0,95 €','0,60 €','0,25 €','0,10 €','0,45 €']);
 for(const card of cards){const target=Number(card.querySelector('.seven-target-number').textContent);for(const add of [false,true]){const next=request(s,'place',{column:target,add});const label=card.querySelector(add?'.seven-target-add-price':'.seven-target-price').textContent.slice(2);assert.equal(label,c.indEuro(next.sheet.Anna[target].cents),'preview equals saved fee before final division at target '+target);}}
 assert.equal(JSON.stringify(s),before,'rendering and independent branch commands do not change the live state');
 s.addUsed={Anna:2};assert(!parseHTML(c.renderSevenLiveCard(s,'Anna')).document.querySelector('.seven-target-add-price'));
 s.sheet.Anna[7]={value:7,cents:0,throws:[1,7]};let d=parseHTML(c.renderSevenLiveCard(s,'Anna')).document;assert(!d.querySelector('.is-done .seven-target-price'),'occupied targets are not offered again');
 s.turn=[0,0];d=parseHTML(c.renderSevenLiveCard(s,'Anna')).document;assert.match(d.querySelector('.is-open .seven-target-price').textContent,/0,70/);
 s.active=false;s.finished=true;s.winners=['Anna'];assert(!parseHTML(c.renderSevenLiveCard(s,'Anna')).document.querySelector('.seven-target-price'));
});
test('seven price cards fit narrow and tall TV panels with seven or nine target numbers',{skip:!process.env.CHROMIUM_PATH&&'Working Chromium required'},async()=>{
 const c=model(),browser=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage();await page.route('**/*',r=>r.abort());
  const css=read('css/dashboard-seven.css');
  for(const [viewport,height]of [[720,490],[950,723],[1080,853]]){
   await page.setViewportSize({width:1280,height:viewport});
   for(const width of [125,175,250])for(const count of [7,9]){
    const state={active:true,round:2,turn:[5,8],players:['Alexander Mustermann'],sheet:{},config:{seven:{...c.KCIndividual.sevenDefaults(),targets:Array.from({length:count},(_,i)=>(i+1)*7),pinCents:5,addLimit:2}}};
    const html=c.renderSevenLiveCard(state,'Alexander Mustermann');
    await page.setContent('<style>body{margin:0;font:16px Arial}'+css+'</style><div style="height:'+height+'px;width:'+width+'px">'+html+'</div>');
    await page.locator('aside').evaluate((e,{height,width})=>{e.style.height=height+'px';e.style.setProperty('--seven-target-columns',width<165?'2':'3');},{height,width});
    const fit=await page.locator('aside').evaluate(e=>({height:e.scrollHeight-e.clientHeight,width:e.scrollWidth-e.clientWidth,prices:[...e.querySelectorAll('.seven-target-price,.seven-target-add-price')].filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.textContent)}));
    assert(fit.height<2&&fit.width<2&&!fit.prices.length,JSON.stringify({viewport,height,width,count,fit}));
   }
  }
 }finally{await browser.close();}
});

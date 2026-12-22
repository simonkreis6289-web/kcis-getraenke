const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
const source=fs.readFileSync(path.join(__dirname,'../js/dashboard-event-toasts.js'),'utf8');
function setup(){
 const {document}=parseHTML('<html><body><main class="dashboard"><div class="stage"></div><section class="side left"><div class="dashboard-panel-slot" id="dashboard-slot-left-top" data-active-panel="drinks"><article id="dashboard-panel-drinks"></article></div></section><section class="side right"><div class="dashboard-panel-slot" id="dashboard-slot-right-top"></div></section><footer class="dashboard-footer"></footer></main></body></html>');
 document.querySelector('.stage').getBoundingClientRect=()=>({left:150,width:700});
 document.querySelector('main').getBoundingClientRect=()=>({width:1200,right:1200,bottom:800});
 document.querySelector('footer').getBoundingClientRect=()=>({top:750});
 const left=document.querySelector('.side.left .dashboard-panel-slot'),right=document.querySelector('.side.right .dashboard-panel-slot');
 left.getBoundingClientRect=()=>({left:8,top:60,width:200,height:310});
 right.getBoundingClientRect=()=>({left:992,top:60,width:200,height:310});
 const panel=document.getElementById('dashboard-panel-drinks');
 panel.getBoundingClientRect=()=>panel.parentElement.getBoundingClientRect();
 const timers=new Map();let id=0;const now=Date.now();
 const context={document,Date,console,innerWidth:1200,innerHeight:800,requestAnimationFrame:fn=>fn(),setTimeout:(fn,ms)=>{timers.set(++id,{fn,ms});return id;},clearTimeout:key=>timers.delete(key)};
 context.window=context;vm.createContext(context);vm.runInContext(source,context);
 return {document,now,context,tool:context.KCClubToasts,advance(){const [key,task]=timers.entries().next().value||[];if(task){timers.delete(key);task.fn();}},get box(){return document.getElementById('dashboard-club-event-toast');},get booking(){return document.getElementById('dashboard-station-booking');},get delay(){return [...timers.values()][0]?.ms;}};
}
const person=(name,extra={})=>({name,present:false,left:false,rounds:[],strafen:{},...extra});
test('person toast avatar prefers stored photo, falls back to initials for guests',()=>{
 const f=setup(),photo='data:image/png;base64,iVBORw0KGgo=';
 const people=[person('Simon Kreis',{avatarData:photo}),person('Gast Spieler',{isGuest:true})];
 const root={persons:people};
 assert.equal(f.tool.avatar(root,'Simon Kreis').querySelector('img').getAttribute('src'),photo);
 assert.equal(f.tool.avatar(root,'Gast Spieler').querySelector('img'),null);
 assert.equal(f.tool.avatar(root,'Gast Spieler').textContent,'GS');
});
test('attendance changes generate new welcome and goodbye toasts but never replay initial state',()=>{
 const f=setup(),root={currentEveningStartedAt:'evening-1',persons:[person('Max Beispiel')]};
 f.tool.feed(root,'club',f.now);assert.equal(f.box,null);
 root.persons=[person('Max Beispiel',{present:true})];
 f.tool.feed(root,'club',f.now);assert.match(f.box.textContent,/Willkommen/);assert.match(f.box.textContent,/Max Beispiel/);
 f.advance();f.advance();
 root.persons=[person('Max Beispiel',{present:true,left:true})];f.tool.feed(root,'club',f.now);
 assert.match(f.box.textContent,/Bis bald/);
 f.tool.feed(root,'club',f.now); // unchanged state: no second goodbye
 f.advance();f.advance();assert(f.box.hidden);
});
test('only confirmed personal rounds make Prost; changes to team drinks do not',()=>{
 const f=setup(),root={currentEveningStartedAt:'evening-1',persons:[person('Karl',{present:true})],teamDrinks:{}};
 f.tool.feed(root,'club',f.now);
 root.teamDrinks={T1:{bier:2}};f.tool.feed(root,'club',f.now);assert.equal(f.box,null);
 root.persons[0].rounds=[{id:'round-1',reason:'Geburtstag',createdAt:new Date(f.now).toISOString()}];
 f.tool.feed(root,'club',f.now);assert.match(f.box.textContent,/Prost/);assert.match(f.box.textContent,/Karl/);
});
test('1st to 3rd loser ranks appear together in ordered columns and share one display duration',()=>{
 const f=setup(),root={currentEveningStartedAt:'evening-1',dashboardSettings:{eventToasts:{seconds:6,colors:{loser:'#aa1133'}}},STRAFEN:[{key:'v1',label:'1. Verlierer'},{key:'v2',label:'2. Verlierer'},{key:'v3',label:'3. Verlierer'}],persons:[person('A',{present:true,strafen:{v1:0}}),person('B',{present:true,strafen:{v2:0}}),person('C',{present:true,strafen:{v3:0}})]};
 f.tool.feed(root,'club',f.now);
 root.persons[0].strafen.v1=1;root.persons[1].strafen.v2=1;root.persons[2].strafen.v3=1;
 f.tool.feed(root,'club',f.now);
 assert(f.box.classList.contains('kc-loser-toast-row'));assert(f.box.classList.contains('toast-visible'));
 assert.equal(f.box.style.gridTemplateColumns,'repeat(3,minmax(0,1fr))');
 const cards=[...f.box.querySelectorAll('.kc-loser-toast-card')];
 assert.deepEqual(cards.map(card=>card.dataset.loserRank),['1','2','3']);
 cards.forEach((card,index)=>{assert.match(card.textContent,new RegExp((index+1)+'\\. Verlierer'));assert(card.textContent.includes(['A','B','C'][index]));assert.equal(card.style.background,'#aa1133');assert(card.querySelector('.kc-toast-avatar'));});
 assert.equal(f.delay,6000*.88);f.advance();assert(f.box.classList.contains('toast-leaving'));
 assert.equal(f.delay,6000*.12);f.advance();assert(f.box.hidden);
 f.tool.feed(root,'club',f.now);assert(f.box.hidden,'unchanged ranks must not replay');
 root.persons[0].rounds=[{id:'round-after-ranks',createdAt:new Date(f.now).toISOString()}];f.tool.feed(root,'club',f.now);
 assert.match(f.box.textContent,/Prost/);assert(!f.box.classList.contains('kc-loser-toast-row'));
 assert.equal(f.box.style.gridTemplateColumns,undefined);assert.equal(f.box.style.width,'676px');
});
test('a queued loser row preserves tied names and omits absent ranks',()=>{
 const f=setup(),root={currentEveningStartedAt:'evening-1',persons:[person('A'),person('B'),person('C')],strafenHistory:[]};
 f.tool.feed(root,'club',f.now);root.persons[0].present=true;
 root.strafenHistory=[{id:'finish',createdAt:new Date(f.now).toISOString(),assigned:[{rank:1,name:'A'},{rank:1,name:'B'},{rank:3,name:'C'}]}];
 f.tool.feed(root,'club',f.now);assert.match(f.box.textContent,/Willkommen/);
 f.advance();f.advance();
 const cards=[...f.box.querySelectorAll('.kc-loser-toast-card')];
 assert.deepEqual(cards.map(card=>card.dataset.loserRank),['1','3']);
 assert.equal(f.box.style.gridTemplateColumns,'repeat(2,minmax(0,1fr))');
 assert.match(cards[0].textContent,/A · B/);assert.equal(cards[0].querySelector('.kc-toast-avatar'),null);
 assert.match(cards[1].textContent,/C/);
 root.currentEveningStartedAt='evening-2';f.tool.feed(root,'club',f.now);assert(f.box.hidden);
 f.advance();assert(f.box.hidden);
});
test('recorded team loss produces team toast and does not count as personal round',()=>{
 const f=setup(),root={currentEveningStartedAt:'evening-1',persons:[person('Karl',{present:true})],strafenHistory:[]};
 f.tool.feed(root,'club',f.now);
 root.strafenHistory=[{type:'teamspiel_strafe',spieltyp:'Tor',loser:'T1',teamName:'Wand',members:['Karl'],date:new Date(f.now).toISOString()}];
 f.tool.feed(root,'club',f.now);assert.match(f.box.textContent,/Verliererteam/);assert.match(f.box.textContent,/Wand/);
});
test('new evening resets baselines so old arrival and rounds never replay',()=>{
 const f=setup(),root={currentEveningStartedAt:'evening-1',persons:[person('Karl',{present:true})]};
 f.tool.feed(root,'club',f.now);
 root.currentEveningStartedAt='evening-2';root.persons=[person('Karl',{present:true,rounds:[{id:'old',createdAt:new Date(f.now).toISOString()}]})];
 f.tool.feed(root,'club',f.now);assert.equal(f.box,null);
});


test('toast background picks configured category color and uses legible foreground',()=>{
 const f=setup(),root={currentEveningStartedAt:'evening-colors',dashboardSettings:{eventToasts:{seconds:4,colors:{arrival:'#152030',departure:'#e9f0fb',round:'#ffee88',loser:'#aa1133',teamLoss:'#224488'}}},persons:[person('Karl',{present:false})],strafenHistory:[]};
 f.tool.feed(root,'club',f.now);
 root.persons=[person('Karl',{present:true})];f.tool.feed(root,'club',f.now);
 assert.equal(f.box.style.background,'#152030');assert.equal(f.box.style.color,'#ffffff');
 f.advance();f.advance();root.persons=[person('Karl',{present:true,left:true})];f.tool.feed(root,'club',f.now);
 assert.equal(f.box.style.background,'#e9f0fb');assert.equal(f.box.style.color,'#13243d');
});
test('invalid persisted toast colors cannot become CSS properties',()=>{
 const f=setup(),root={currentEveningStartedAt:'evening-badcolor',dashboardSettings:{eventToasts:{colors:{arrival:'red; display:none'}}},persons:[person('Karl')]};
 f.tool.feed(root,'club',f.now);root.persons=[person('Karl',{present:true})];f.tool.feed(root,'club',f.now);
 assert.equal(f.box.style.background,'#40cf88');
});

test('KC Theke always enters at bottom right at 15% screen width regardless of table placement',()=>{
 const f=setup(),evening='evening-1',panel=f.document.getElementById('dashboard-panel-drinks');
 const event=id=>({id,evening,at:new Date(f.now).toISOString(),name:'A',description:'A · 1 × Bier',
  items:[{name:'A',drink:'Bier',quantity:1,cents:235},{name:'B',drink:'Wasser',quantity:2,cents:300}]});
 const root={currentEveningStartedAt:evening,persons:[person('A',{present:true})],stationEvents:[event('station_old')],
  dashboardSettings:{tableWidth:{right:35},eventToasts:{station:true,seconds:0,stationSeconds:7,colors:{station:'#aa1133'}}}};
 const checkPosition=()=>{
  assert.equal(f.booking.style.width,f.context.innerWidth*.15+'px');
  assert.equal(f.booking.style.left,f.context.innerWidth*.85-8+'px');
  assert.equal(f.booking.style.top,'8px');assert.equal(f.booking.style.height,'734px');
  assert(!f.booking.classList.contains('station-from-left'));
 };
 f.tool.feed(root,'club',f.now);assert.equal(f.booking,null);
 root.persons[0].rounds=[{id:'station_round',createdAt:new Date(f.now).toISOString()}];
 f.tool.feed(root,'club',f.now);assert.equal(f.box,null);
 root.stationEvents.push(event('station_round'));
 f.tool.feed(root,'club',f.now);assert.equal(f.box,null);
 assert.deepEqual([...f.booking.querySelectorAll('li')].map(row=>row.textContent.replace(/\s/g,' ')),['A1 × Bier2,35 €','B2 × Wasser3,00 €']);
 assert.match(f.booking.querySelector('.station-booking-total').textContent,/5,35/);
 assert.equal(f.booking.firstChild.style.background,'#aa1133');assert.equal(f.delay,7360);
 checkPosition();const first=f.booking;
 panel.parentElement.dataset.activePanel='fines';panel.hidden=true;
 f.tool.positionStation();checkPosition();assert.equal(f.booking,first);
 root.stationEvents.push(event('station_hidden'));f.tool.feed(root,'club',f.now);
 f.advance();checkPosition();assert.equal(f.booking,first);
 assert(!first.classList.contains('station-booking-visible'));
 f.advance();const second=f.booking;assert.notEqual(second,first);checkPosition();
 const right=f.document.getElementById('dashboard-slot-right-top');
 right.append(panel);right.dataset.activePanel='drinks';panel.hidden=false;
 f.tool.positionStation();checkPosition();assert.equal(f.booking,second);
 f.context.innerWidth=1600;f.tool.positionStation();checkPosition();
 root.stationEvents.push(event('station_right'));f.tool.feed(root,'club',f.now);
 f.advance();f.advance();assert.notEqual(f.booking,second);checkPosition();
 f.advance();f.advance();assert.equal(f.booking,null);
 root.dashboardSettings.eventToasts.station=false;root.stationEvents.push(event('station_disabled'));
 f.tool.feed(root,'club',f.now);assert.equal(f.booking,null);
 root.dashboardSettings.eventToasts.station=true;f.tool.feed(root,'club',f.now);assert.equal(f.booking,null);
});

test('KC Theke uses the same gradient and shows all eleven positions automatically in both surfaces',()=>{
 for(const app of [false,true]){
  const f=setup(),evening='evening-1';
  const create=f.document.createElement.bind(f.document);
  f.document.createElement=(tag,...args)=>{
   const node=create(tag,...args);
   if(tag==='ul'){
    Object.defineProperty(node,'clientHeight',{get:()=>Math.min(160,node.children.length*40)});
    Object.defineProperty(node,'scrollHeight',{get:()=>node.children.length*40});
   }
   return node;
  };
  const root={currentEveningStartedAt:evening,stationEvents:[],dashboardSettings:{eventToasts:{
   station:true,stationSeconds:5,colors:{station:'#112233'},stationGradientEnd:'#331144'
  }}};
  const feed=()=>f.tool[app?'feedApp':'feed'](root,'club',f.now);
  const popup=()=>f.document.getElementById(app?'app-station-booking':'dashboard-station-booking');
  const booking={id:'station_11',evening,at:new Date(f.now).toISOString(),description:'11 Getränke',
   items:Array.from({length:11},(_,i)=>({name:'A',drink:'Getränk '+(i+1),quantity:1,cents:100}))};
  root.stationEvents.push({...booking,id:'station_old'});
  feed();assert.equal(popup(),null);
  root.stationEvents.push(booking);
  feed();assert(popup().classList.contains('station-booking-visible'));
  assert.equal(popup().firstChild.style.backgroundImage,'linear-gradient(135deg, #112233, #331144)');
  const all=[];
  for(const [index,count] of [4,4,3].entries()){
   const lines=[...popup().querySelectorAll('li')];
   assert.equal(lines.length,count);
   assert.equal(popup().querySelector('.station-booking-page').textContent,(index+1)+' / 3');
   assert.match(popup().querySelector('.station-booking-total').textContent,/11,00/);
   all.push(...lines.map(node=>node.querySelector('span').textContent));
   f.advance();
  }
  assert.deepEqual(all,booking.items.map(item=>'1 × '+item.drink));
  assert(!popup().classList.contains('station-booking-visible'));
  f.advance();assert.equal(popup(),null);
  feed();assert.equal(popup(),null);
 }
});

test('KC Theke uses independent app and TV settings and does not replay a synchronized receipt',()=>{
 const app=setup(),tv=setup(),evening='evening-1';
 const root={currentEveningStartedAt:evening,stationEvents:[],dashboardSettings:{eventToasts:{station:false,stationSeconds:0,stationApp:true,stationAppSeconds:9}}};
 const feed=()=>{app.tool.feedApp(root,'club',app.now);tv.tool.feed(root,'club',app.now);};
 feed();
 root.stationEvents.push({id:'station_live',evening,at:new Date(app.now).toISOString(),description:'Bier',items:[{name:'A',drink:'Bier',quantity:1,cents:200}]});
 feed();const popup=app.document.getElementById('app-station-booking');
 assert(popup);assert.equal(app.delay,9360);assert.equal(tv.booking,null);
 feed();assert.equal(app.document.getElementById('app-station-booking'),popup);
 app.advance();app.advance();assert.equal(app.document.getElementById('app-station-booking'),null);
 root.dashboardSettings.eventToasts={station:true,stationSeconds:3,stationApp:false,stationAppSeconds:9};
 root.stationEvents.push({...root.stationEvents[0],id:'station_second'});
 feed();assert.equal(app.document.getElementById('app-station-booking'),null);assert(tv.booking);assert.equal(tv.delay,3360);
});

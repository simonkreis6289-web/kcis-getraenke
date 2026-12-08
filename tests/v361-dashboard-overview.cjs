const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {parseHTML}=require('linkedom');
const read=file=>fs.readFileSync(file,'utf8');

function fixture(){
 const {document}=parseHTML('<main id="game-body"></main><div id="dashboard-personal-throws"></div>');
 const frames=new Map();
 let frameId=0;
 const c={document,requestAnimationFrame:run=>{const id=++frameId;frames.set(id,run);return id;},
  cancelAnimationFrame:id=>frames.delete(id)};
 c.window=c;
 vm.createContext(c);
 for(const script of ['evening-counters','evening-counter-view','dashboard-layout','game-overview','dashboard-carousel']){
  vm.runInContext(read('js/'+script+'.js'),c);
 }
 return {c,document,frames,tick(time){
  const pending=[...frames.values()];frames.clear();
  for(const frame of pending)frame(time);
 }};
}

test('carousel uses the whole catalogue and continues through updates and speed changes',()=>{
 const f=fixture(),{c,document,frames}=f,body=document.getElementById('game-body');
 body.innerHTML=c.KCGameOverview.markup();
 const rows=[...body.querySelectorAll('.tv-game-carousel')];
 assert.deepEqual(rows.map(row=>row.parentElement.dataset.overviewCategory),['pairs','sides','solo']);
 assert.deepEqual(rows.flatMap(row=>[...row.children].map(card=>card.dataset.overviewGame)).sort(),
  Array.from(c.KCGameOverview.catalog,game=>game.key).sort());
 c.KCDashboardCarousel.show(body,8);
 f.tick(0);f.tick(100);
 const first=rows[0].firstElementChild,second=first.nextElementSibling;
 const offset=card=>Number(/translate3d\(([-.\d]+)%/.exec(card.style.transform)[1]);
 const before=offset(first);
 assert(before<0);
 assert(Number(first.style.opacity)>Number(second.style.opacity));
 c.KCDashboardCarousel.show(body,2);
 assert.equal(offset(first),before);
 f.tick(200);
 assert(offset(first)-before<-4);
 assert.equal(frames.size,1);
 for(let i=3;i<102;i++)f.tick(i*100);
 assert(Math.abs(offset(first))<2);
 c.KCDashboardCarousel.stop();
 assert.equal(frames.size,0);
 assert.equal(c.KCDashboardLayout.normalize({carouselSeconds:3}).carouselSeconds,3);
 assert.equal(c.KCDashboardLayout.normalize({}).carouselSeconds,8);
 assert.equal(c.KCDashboardLayout.normalize({carouselSeconds:50}).carouselSeconds,20);
});

test('native coverflow uses the browser timeline and changes speed without restarting the cards',()=>{
 const {c,document,frames}=fixture(),body=document.getElementById('game-body');
 body.innerHTML=c.KCGameOverview.markup();
 const cards=[...body.querySelectorAll('.tv-game-choice')],started=[];
 for(const card of cards)card.animate=(keyframes,timing)=>{
  const animation={playbackRate:0,currentTime:0,cancelled:false,cancel(){this.cancelled=true;}};
  started.push({keyframes,timing,animation});
  return animation;
 };
 c.KCDashboardCarousel.show(body,8);
 assert.equal(frames.size,0);
 assert.equal(started.length,cards.length);
 const {keyframes,timing,animation}=started[0];
 assert.equal(timing.easing,'linear');
 assert.equal(keyframes[0].opacity,0);
 assert.equal(keyframes.at(-1).opacity,0);
 assert.equal(keyframes.find(frame=>frame.opacity===1).offset*timing.duration,animation.currentTime);
 assert.equal(animation.playbackRate,1);
 c.KCDashboardCarousel.show(body,2);
 assert.equal(started.length,cards.length);
 assert.equal(animation.currentTime,20000);
 assert.equal(animation.playbackRate,4);
 c.KCDashboardCarousel.show(body,2);
 assert.equal(frames.size,0);
 c.KCDashboardCarousel.stop();
 assert(started.every(({animation})=>animation.cancelled));
});

test('personal statistics stay visible during team games and mark only actual unattributed legacy throws',()=>{
 const {c,document}=fixture(),M=c.KCEveningCounters,view=c.KCPersonalThrowsView;
 const value={schema:1,rows:[{name:'Simon',nines:1,wreaths:0,pins:9}],throughs:{schema:1,counts:{Simon:2}}};
 const before=JSON.stringify(value),people=[{name:'Simon',present:true}];
 const host=document.getElementById('dashboard-personal-throws');
 const games={
  tor:{active:true,history:[{kind:'pins',pins:6}]},
  darts:{active:true,roundThrows:{T1:[{hit:'6'}]}},
  tannenbaum:{active:true,history:[{number:6}]}
 };
 for(const {key} of c.KCGameOverview.catalog){
  assert.equal(M.hasUnassignedTeamThrows(key,{active:true},'current'),false,key);
  const missing=M.hasUnassignedTeamThrows(key,games[key],'current');
  assert.equal(missing,Object.hasOwn(games,key),key);
  view.tv(value,people,null,missing);
  assert.equal(!!host.querySelector('.kc-personal-team-notice'),missing,key);
  assert.match(host.querySelector('tbody').textContent,/Simon1029/);
 }
 assert.equal(M.hasUnassignedTeamThrows('tor',{active:true,history:[{kind:'pins',pins:6,thrower:'Simon'}]}),false);
 assert.equal(JSON.stringify(value),before);
});

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {parseHTML}=require('linkedom');

const read=file=>fs.readFileSync(file,'utf8');
const clone=value=>JSON.parse(JSON.stringify(value));
function context(document){
 const c={document,setTimeout:()=>1,clearTimeout(){},requestAnimationFrame:fn=>fn()};
 c.window=c;vm.createContext(c);
 for(const file of ['evening-counters','dashboard-link','dashboard-event-toasts','game-player-rows'])vm.runInContext(read('js/'+file+'.js'),c);
 return c;
}
const c=context(),M=c.KCEveningCounters,games=['haustief','haushoch','ansagen'];
function root(items=[]){
 return {persons:['A','B','C'].map(name=>({name})),currentEveningStartedAt:'abend',
  eveningCounters:M.empty(),personalThrows:{rows:[]},dashboardSettings:{milestoneToasts:{items,crown:{enabled:true}}},
  ansagenState:{id:'game',active:true,history:[]}};
}
const item=(category,target=1,mode='cross')=>({id:category+'-'+target,category,target,mode,enabled:true});
function update(before,change){
 const after=clone(before);
 change(after);
 after.eveningCounters=M.transition(before,after,games);
 return after;
}
function roll(before,name,kind,pins=0){
 return update(before,after=>after.ansagenState.history.push({
  id:'wurf-'+after.ansagenState.history.length,action:'throw',name,kind,pins,physicalThrow:c.KCThrows.physical(pins,kind)
 }));
}
const events=root=>root.eveningMilestones.events;
test('physical categories count independently, expose team through throws and survive undo and a counter reset',()=>{
 let r=root(['gutters','nines','wreaths','throws','throughs'].map(key=>item(key)).concat(item('pins',15),item('pins',16,'exact')));
 r=roll(r,'A','gosse');
 assert.deepEqual(Array.from(events(r),x=>x.category).filter(Boolean).sort(),['gutters','throws']);
 r=roll(r,'B','kranz');
 assert.equal(r.eveningCounters.pins,8);
 r=roll(r,'','durchgeworfen');
 assert.equal(r.personalThrows.throughs.total,1);
 assert.deepEqual(Object.keys(r.eveningCounters).sort(),['gutters','nines','pins','throws','wreaths']);
 r=roll(r,'B','9er');
 assert.equal(r.eveningCounters.pins,17);
 assert.equal(events(r).filter(x=>x.category==='pins').length,1);
 assert.equal(events(r).filter(x=>x.category==='nines').length,1);
 const length=events(r).length;
 r=update(r,x=>x.ansagenState.history.pop());
 r=roll(r,'B','9er');
 assert.equal(events(r).length,length);
 r=update(r,x=>{x.eveningResetOp='reset';x.ansagenState=null;});
 assert.equal(events(r).length,0);
 r=update(r,x=>x.ansagenState={id:'next-game',active:true,history:[]});
 r=roll(r,'B','9er');
 assert.equal(events(r).filter(x=>x.category==='nines').length,0);
 r=update(r,x=>{x.currentEveningStartedAt='next-night';x.eveningResetOp='next-night';x.ansagenState={id:'new-night-game',active:true,history:[]};});
 r=roll(r,'B','9er');
 assert.equal(events(r).filter(x=>x.category==='nines').length,1);
});
test('a deep-house Gosse scores 9 in the game and only real 9ers trigger the evening 9er milestone',()=>{
 let r=root([item('nines'),item('gutters')]);
 const gutter={value:0,gameValue:9,isGosse:true,physicalThrow:c.KCThrows.physical(0,'gosse')};
 const nine={value:9,gameValue:9,physicalThrow:c.KCThrows.physical(9)};
 r=update(r,x=>x.haustiefState={startedAt:'tief',active:true,rows:{A:[null,null,null]}});
 r=update(r,x=>x.haustiefState.rows.A[0]=gutter);
 r=update(r,x=>x.haustiefState.rows.A[1]=gutter);
 assert.equal(r.eveningCounters.nines,0);
 assert.equal(events(r).filter(x=>x.category==='gutters').length,1);
 r=update(r,x=>x.haustiefState.rows.A[2]=nine);
 assert.equal(r.eveningCounters.nines,1);
 assert.equal(events(r).filter(x=>x.category==='nines').length,1);
 assert.match(events(r).find(x=>x.id.startsWith('house:')).detail,/999$/);
 const old=events(r).length;
 r=update(r,x=>x.haustiefState.rows.A[2]=null);
 r=update(r,x=>x.haustiefState.rows.A[2]=nine);
 assert.equal(events(r).length,old);
});
test('the crown handles 3-way ties, sole leaders and silent corrections',()=>{
 let r=root();
 r=roll(r,'A','gosse');r=roll(r,'B','gosse');r=roll(r,'C','gosse');
 assert.deepEqual(Array.from(events(r),x=>x.text),[
  '👑 A übernimmt die Gossenkrone!','👑 A und B teilen sich die Gossenkrone!','👑 A, B und C teilen sich die Gossenkrone!'
 ]);
 r=roll(r,'A','gosse');assert.match(events(r).at(-1).text,/A übernimmt alleine/);
 r=roll(r,'A','gosse');assert.equal(events(r).length,4);
 r=update(r,x=>{x.personalThrows={...x.personalThrows,correctionId:'korrektur',rows:x.personalThrows.rows.map(row=>row.name==='B'?{...row,gutters:4}:row)};});
 assert.equal(events(r).length,4);
 r=roll(r,'A','gosse');assert.match(events(r).at(-1).text,/A und B/);
 r=roll(r,'B','gosse');r=roll(r,'C','gosse');
 assert.match(events(r).at(-1).text,/B übernimmt alleine/);
});
test('legacy settings and previously fired IDs are preserved, with validated linear and radial CSS',()=>{
 const settings=M.milestoneSettings({items:[{enabled:true,id:'alt',pins:9,color:'#ffc020'},{...item('gutters'),gradient:{mode:'radial',direction:'bottom left',second:'#ffffff',third:'#000000'}}]});
 assert.equal(settings.items[0].target,9);
 assert.equal(settings.items[0].category,'pins');
 assert.equal(settings.items[0].color,'#ffc020');
 assert.match(M.toastStyle('#ffc020',settings.items[1].gradient).background,/radial-gradient\(at bottom left,#ffc020,#ffffff,#000000\)/);
 assert.match(M.toastStyle('#ffc020',{mode:'linear',direction:'to top',second:'#aaccee'}).background,/linear-gradient\(to top,#ffc020,#aaccee\)/);
 assert.equal(M.toastStyle('#f4c66a',{mode:'bogus'}).background,'#f4c66a');
 let r=root([{...item('pins',9),id:'alt'}]);r.eveningMilestones={events:[],seen:['custom:alt:8']};
 r=roll(r,'A','9er');assert.equal(events(r).filter(x=>x.category==='pins').length,0);
});
test('one live toast per screen over direct link and Firebase, with no replay on reload or stale reconnect',()=>{
 const screen=()=>context(parseHTML('<html><body></body></html>').document);
 const app=screen(),tv=screen(),reload=screen(),before=root([item('nines')]);
 const now=Date.now();
 app.KCClubToasts.feedApp(before,'club',now);
 tv.KCClubToasts.feed(before,'club',now);
 const after=roll(before,'A','9er');
 const projected=tv.KCDashboardLink.project(after);
 assert.equal(projected.eveningMilestones.events[0].id,events(after)[0].id);
 assert.equal(projected.eveningMilestones.seen,undefined);
 const direct=tv.KCDashboardLink.reconcile(before,{sequence:1,state:projected,baseEvening:before.currentEveningStartedAt});
 tv.KCClubToasts.feed(direct,'club',now);
 const toast=tv.document.getElementById('dashboard-club-event-toast');
 assert.match(toast.textContent,/9er/);
 toast.hidden=true;
 tv.KCClubToasts.feed(after,'club',now);
 assert.equal(toast.hidden,true);
 app.KCClubToasts.feedApp(after,'club',now);
 assert.match(app.document.getElementById('app-milestone-toast').textContent,/9er/);
 reload.KCClubToasts.feed(after,'club',now);
 assert.equal(reload.document.querySelector('[role=status]'),null);
 const stale=screen();stale.KCClubToasts.feed(before,'club',now);
 stale.KCClubToasts.feed(after,'club',now+5000);
 assert.equal(stale.document.querySelector('[role=status]'),null);
});
test('the same reserved space stays on every player row with the flag only on the starter',()=>{
 const doc=parseHTML('<table><tbody><tr data-player-row="A"><td>A</td></tr><tr data-player-row="B"><td>B</td></tr></tbody></table>').document;
 const screen=context(doc),rows=doc.querySelector('tbody');
 rows.dataset.playerStarter='B';
 screen.KCPlayerRows.markStarter(rows);
 assert.equal(rows.querySelectorAll('.player-start-slot').length,2);
 assert.equal(rows.querySelectorAll('.player-start-marker').length,1);
 assert.equal(rows.querySelector('.player-start-marker').parentElement.textContent,'B');
 rows.insertBefore(rows.lastElementChild,rows.firstElementChild);
 screen.KCPlayerRows.markStarter(rows);
 assert.equal(rows.querySelector('.player-start-marker').parentElement.textContent,'B');
 rows.dataset.playerStarter='A';
 screen.KCPlayerRows.markStarter(rows);
 assert.equal(rows.querySelectorAll('.player-start-marker').length,1);
 assert.equal(rows.querySelector('.player-start-marker').parentElement.textContent,'A');
});
test('the compatibility update carries the V358 total without extending the scoreboard snapshot',()=>{
 let r=root([item('throughs',3)]);
 r.eveningCounters.throughs=2;
 r=roll(r,'','durchgeworfen');
 assert.equal(r.personalThrows.throughs.total,3);
 assert.equal(r.eveningCounters.throughs,undefined);
 assert.equal(events(r).find(event=>event.category==='throughs').value,3);
 r=update(r,after=>after.ansagenState.history.pop());
 assert.equal(r.personalThrows.throughs.total,2);
});

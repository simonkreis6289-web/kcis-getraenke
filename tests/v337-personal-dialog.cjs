const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{parseHTML}=require('linkedom');
const read=p=>fs.readFileSync(p,'utf8');
function fixture(){
 const {document}=parseHTML('<html><body><button id="opener">Korrigieren</button><main>Statistik</main></body></html>');let saves=0,renders=0;
 const c={window:null,document,console,Date,Intl,crypto:require('crypto').webcrypto,ACTIVE_CLUB:'Test',currentEveningStartedAt:'2026-11-28T19:00:00Z',persons:[{name:'Simon'},{name:'Gast',isGuest:true},{name:'Theke',isDrinksOnly:true}],personalThrows:{schema:1,partial:false,throughs:{schema:1,since:'V338',counts:{Simon:1,Gast:0},excluded:[]},rows:[{name:'Simon',gutters:1,nines:2,wreaths:1,throws:10,pins:40},{name:'Gast',gutters:0,nines:1,wreaths:0,throws:1,pins:9}],excluded:[]},KCSharedSync:{ready:true,inUnit:false},KCSharedCore:{games:[]},getAvatarHtml:name=>'<span class="person-avatar">'+name[0]+'</span>',getFirestoreState:()=>({}),persistState:()=>saves++,renderPenaltyStats:()=>renders++};
 c.window=c;vm.createContext(c);for(const p of ['js/evening-counters.js','js/hotfix-recovery.js'])vm.runInContext(read(p),c);
 return {c,document,saves:()=>saves,renders:()=>renders,open(){c.KCHotfixRecovery.editPersonal();return document.querySelector('#personal-correction-modal form');}};
}
test('personal correction opens a styled labelled dialog and selecting a guest fills only that person’s existing values',()=>{
 const f=fixture(),form=f.open(),overlay=form.parentElement;
 assert(form.classList.contains('modal'));assert(form.classList.contains('personal-correction-dialog'));assert.equal(overlay.getAttribute('role'),'dialog');assert.equal(overlay.getAttribute('aria-modal'),'true');
 assert.equal(f.document.getElementById(overlay.getAttribute('aria-labelledby')).textContent,'Persönliche Wurfstatistik korrigieren');assert(f.document.getElementById(overlay.getAttribute('aria-describedby')));
 const select=form.querySelector('select');assert.equal(select.children.length,2);assert.equal(select.value,'Simon');assert.equal(form.querySelector('[name="pins"]').value,'40');
 Object.defineProperty(select,'value',{value:'Gast',writable:true});select.onchange();assert.equal(form.querySelector('[name="nines"]').value,'1');assert.equal(form.querySelector('[name="pins"]').value,'9');assert.equal(form.querySelector('.personal-correction-avatar').textContent,'G');
 for(const input of form.querySelectorAll('input')){assert(input.closest('label'));assert.equal(input.inputMode,'numeric');assert.equal(input.min,'0');}
 assert.equal(form.querySelectorAll('input').length,6);assert.equal(form.querySelector('[name="throughs"]').value,'0');assert(form.querySelector('.personal-correction-footer [type="submit"]'));assert.equal(f.saves(),0);
});
test('invalid counts stay in the dialog with a visible error; a valid correction keeps its original save semantics',()=>{
 const f=fixture(),form=f.open();form.querySelector('[name="pins"]').value='0';form.onsubmit({preventDefault(){}});assert.equal(f.saves(),0);assert(form.querySelector('[role="status"]').textContent.includes('zusammenpassende'));
 form.querySelector('[name="pins"]').value='40';form.onsubmit({preventDefault(){}});assert.equal(f.saves(),1);assert.equal(f.renders(),1);assert(!f.document.getElementById('personal-correction-modal'));assert.equal(f.c.personalThrows.rows.find(r=>r.name==='Simon').pins,40);assert.equal(f.c.personalThrows.throughs.counts.Simon,1);
});
test('cancel, Escape and background close without saving; reopening replaces the previous dialog',()=>{
 for(const action of ['cancel','escape','background']){const f=fixture(),form=f.open(),overlay=form.parentElement;form.querySelector('[name="pins"]').value='999';
  if(action==='cancel')form.querySelector('.personal-correction-cancel').onclick();if(action==='escape')overlay.onkeydown({key:'Escape',preventDefault(){}});if(action==='background')overlay.onclick({target:overlay});
  assert(!f.document.getElementById('personal-correction-modal'));assert.equal(f.saves(),0);assert.equal(f.c.personalThrows.rows[0].pins,40);
 }
 const f=fixture();f.open();f.open();assert.equal(f.document.querySelectorAll('#personal-correction-modal').length,1);
});
test('keyboard focus cycles within the dialog and returns to the opener on close',()=>{
 const f=fixture(),opener=f.document.getElementById('opener');let focused=opener,restored=false;Object.defineProperty(f.document,'activeElement',{get:()=>focused});opener.focus=()=>{restored=true;focused=opener;};
 const form=f.open(),items=[...form.querySelectorAll('button,select,input')],first=items[0],last=items.at(-1);first.focus=()=>focused=first;last.focus=()=>focused=last;
 focused=last;form.parentElement.onkeydown({key:'Tab',shiftKey:false,preventDefault(){}});assert.equal(focused,first);form.parentElement.onkeydown({key:'Tab',shiftKey:true,preventDefault(){}});assert.equal(focused,last);
 form.querySelector('.personal-correction-close').onclick();assert(restored);
});

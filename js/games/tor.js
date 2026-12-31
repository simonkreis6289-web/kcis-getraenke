/* Tor: Abräumen im Team, zwei Tore Vorsprung ab fünf. */
function createTorState(){return {active:false,finished:false,startedAt:'',coinPending:false,coinWinner:'',current:'T1',scores:{T1:0,T2:0},standing:[1,2,3,4,5,6,7,8,9],selected:[],teams:{T1:[],T2:[]},teamTurns:{T1:0,T2:0},history:[],winner:'',message:'',busy:false};}
function ensureTorState(){if(!torState||typeof torState!=='object')torState=createTorState();}
function torEscape(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function startTorGame(){
 if(typeof gameSetupCheckGroups==='function'&&!gameSetupCheckGroups('tor'))return;
 const teams=typeof gameSetupTeamMap==='function'?gameSetupTeamMap('tor'):{T1:getSichernTeamPlayers('T1'),T2:getSichernTeamPlayers('T2')};
 if(!teams.T1.length||!teams.T2.length){showToast('Für Tor müssen beide Teams Spieler haben','error');return;}
 torState={...createTorState(),teams,active:true,coinPending:true,startedAt:new Date().toISOString()};
 dashboardActiveGame='tor';renderTorGame();persistState();
 // Münzwurf mit wechselnden Teamfarben; das Ergebnis wird erst nach der Animation übernommen.
 let ticks=0;const result=document.getElementById('tor-coin-result');
 const winner=Math.random()<.5?'T1':'T2';
 const draw=typeof beginDashboardDraw==='function'?beginDashboardDraw({kind:'team',title:'Startteam · Tor',frames:[getGroupLabel('T1'),getGroupLabel('T2')],steps:14,interval:90,winner:getGroupLabel(winner)}):null;
 const timer=setInterval(()=>{if(!torState?.coinPending){clearInterval(timer);return;}ticks=draw?Math.floor((Date.now()-draw.startedAt)/90):ticks+1;if(result)result.textContent='🪙 '+getGroupLabel(ticks%2?'T2':'T1');if(ticks>=14){clearInterval(timer);torState.current=winner;torState.coinWinner=winner;torState.coinPending=false;renderTorGame();if(typeof announceDashboardStarter==='function')announceDashboardStarter('🪙 '+getGroupLabel(winner)+' beginnt!');persistState();}},90);
}
function torTogglePin(n){ensureTorState();const s=torState;if(!s.active||s.coinPending||s.busy||!s.standing.includes(n))return;s.selected=s.selected.includes(n)?s.selected.filter(x=>x!==n):[...s.selected,n];renderTorGame();}
function torOther(t){return t==='T1'?'T2':'T1';}
function torThrow(kind='pins'){
 const s=torState;
 if(!s?.active||s.coinPending||s.busy)return;
 const pins=kind==='pins'?s.selected.slice():[];
 if(kind==='pins'&&pins.length===8&&s.standing.length===9&&!pins.includes(5))kind='kranz';
 if(!window.KCWurfApp)return;
 return KCWurfApp.chooseTeam('tor',s.current,{kind,pins:kind==='pins'?pins:[]});
}
async function applyTorThrow({kind,pins,thrower,kranzValue}){
 const s=torState,team=s.current;
 const hit=kind==='kranz'?s.standing.filter(n=>n!==5):kind==='pins'?pins:[];
 const isGosse=kind==='gosse',knocked=hit.length;
 // Tablet, KC Wurf und TV verwenden bei Tor „miss“ für den straffreien Vorbeiwurf.
 // Nur die physische Wertung übersetzen, damit auch ältere Stationen kompatibel bleiben.
 const physicalThrow=KCThrows.physical(knocked,kind==='miss'?'vorbei':kind);
 const personalPenalty=isGosse||kind==='kranz'||knocked===9;
 try{
   const standing=kind==='kranz'?[]:s.standing.filter(n=>!hit.includes(n));
   const other=torOther(team),goal=!standing.length;
   const wins=goal&&s.scores[team]+1>=5&&s.scores[team]+1-s.scores[other]>=2;
   const penalty=personalPenalty?getSoloThrowPenalty(thrower,isGosse?0:kind==='kranz'?12:9,isGosse,physicalThrow):null;
   const loserKey=wins?getFirstLoserStrafeKey():null;
   if((personalPenalty&&!penalty?.key)||(wins&&!loserKey)){showToast('Benötigte Strafenart fehlt','error');return;}
   const personal=penalty?penalty.punished.map(personName=>({personName,key:penalty.key,delta:1})):[];
   const finish=wins?s.teams[other].map(personName=>({personName,key:loserKey,delta:1})):[];
   const changes=[...personal,...finish];
   if(changes.length&&!(await changeMultipleSyncedPersonCounters(changes.map(change=>({...change,category:'strafen'})))))return;
   const statId=penalty?addPenaltyStatsEntry(penalty.kind,thrower,penalty.punished)?.id||null:null;
   const before={standing:s.standing.slice(),scores:{...s.scores},teamTurns:{...s.teamTurns}};
   s.standing=standing;s.selected=[];
   s.history.push({team,thrower,kind,hit,pins:knocked,physicalThrow,...(kranzValue!==undefined?{kranzValue}:{}),at:new Date().toISOString(),before,changes,statId});
   s.teamTurns[team]=(s.teamTurns[team]||0)+1;
   if(goal)s.scores[team]++;
   if(wins){s.finishPenalties=finish;s.active=false;s.finished=true;s.winner=team;s.message=getGroupLabel(team)+' gewinnt! '+getGroupLabel(other)+': 1. Verlierer +1 pro Spieler';}
   else if(goal){s.standing=[1,2,3,4,5,6,7,8,9];s.current=other;}
   else if(!knocked)s.current=other;
   if(s.finished&&typeof recordCompletedGame==='function')recordCompletedGame('tor',s);
   dashboardActiveGame='tor';renderTorGame();persistState();
   return true;
 }catch(error){
   throw Error('Tor-Wurf konnte nicht gespeichert werden: '+error.message);
 }
}
async function undoTorThrow(){
 const s=torState,last=s?.history?.at(-1);
 if(!last?.before||s.busy||s.coinPending)return;
 s.busy=true;
 try{
  const changes=last.changes.map(change=>({...change,category:'strafen',delta:-change.delta}));
  if(changes.length&&!(await changeMultipleSyncedPersonCounters(changes,'',{reverse:true})))return;
  if(last.statId)penaltyStatsLog=penaltyStatsLog.filter(entry=>entry.id!==last.statId);
  if(s.resultHistoryId)strafenHistory=strafenHistory.filter(entry=>entry.id!==s.resultHistoryId);
  delete s.resultHistoryId;delete s.finishPenalties;
  Object.assign(s,last.before,{current:last.team,selected:[],active:true,finished:false,winner:'',message:''});
  s.history.pop();renderAll();persistState();
 }finally{s.busy=false;}
}
function renderTorGame(){if(typeof renderCommonGameSetups==='function')renderCommonGameSetups();
 const el=document.getElementById('tor-board');if(!el)return;ensureTorState();const s=torState;
 const card=k=>`<div class="tor-team ${s.active&&s.current===k?'tor-active':''}" style="--tor-color:${torEscape(getGroupColor(k))}"><small>${torEscape(getGroupLabel(k))}</small><strong>${s.scores[k]||0}</strong><span>${s.active&&s.current===k?'🎳 Am Zug':''}</span></div>`;
 const input=s.active&&!s.coinPending?`<section class="tor-entry swinger-turn">
  <div class="swinger-lane-layout"><div class="swinger-lane"><strong>Gefallene Kegel antippen</strong>
  ${clubGameRack({standing:s.standing,selected:s.selected,buttons:true,disabled:!!s.busy,tor:true})}
  <span class="swinger-lane-caption">${s.standing.length} stehen noch</span></div>
  <div class="swinger-booking">
   <div class="tor-live" style="--side:${torEscape(getGroupColor(s.current))}">
   <b>${torEscape(getGroupLabel(s.current))} am Wurf</b>
   <div>${torEscape(getGroupLabel('T2'))} <strong>${s.scores.T2} : ${s.scores.T1}</strong> ${torEscape(getGroupLabel('T1'))}</div></div>
   <div class="swinger-throw-count" aria-live="polite"><strong>${s.selected.length}</strong> ausgewählt</div>
   <div class="ind-actions"><button type="button" class="primary-btn" onclick="torThrow('pins')" ${!s.selected.length?'disabled':''}>Wurf buchen</button>
   <button type="button" onclick="torThrow('miss')">Vorbeigeworfen</button>
   <button type="button" onclick="torThrow('gosse')">Gosse</button>
   <button type="button" onclick="torThrow('kranz')" ${s.standing.length===9?'':'disabled'}>Kranz</button></div>
  </div></div></section>`:'';
 el.innerHTML=`<div class="tor-layout">${input||`<div class="tor-scoreboard">${card('T1')}<div class="tor-vs">⚽ TOR<small>Bis mindestens 5 · 2 Tore Vorsprung</small></div>${card('T2')}</div><div class="tor-turn" id="tor-coin-result">${s.coinPending?'🪙 Wer beginnt?':torEscape(s.message||'Neues Spiel starten')}</div>`}
<div class="tor-history">${s.history.slice(-5).reverse().map(h=>`<div>${torEscape(getGroupLabel(h.team))} · ${h.thrower?torEscape(h.thrower)+': ':''}${h.kind==='gosse'?'Gosse':h.kind==='miss'?'Vorbei':h.kind==='kranz'?'Kranz'+(h.kranzValue!==undefined?' ('+h.kranzValue+')':''):h.pins+' Kegel'}</div>`).join('')}</div></div>`;
}
window.KCGameModules=window.KCGameModules||{};window.KCGameModules.tor={id:'tor',title:'Tor',ready:true};

/* Gemeinsame, transaktional gespeicherte Spielmechanik für 17+4 und Glücksspirale. */
(() => {
  const copy=value=>JSON.parse(JSON.stringify(value));
  const keys=['blackjack','gluecksspirale'];
  const validPerson=p=>p.present&&!p.left&&!p.inactive&&!p.isDrinksOnly;
  const normalize=name=>name.trim().toLocaleLowerCase('de-DE');
  function empty(gameKey){return {gameKey,rulesVersion:gameKey==='blackjack'?2:1,id:'',revision:0,active:false,finished:false,readyToFinish:false,eveningStartedAt:'',startedAt:'',players:[],teams:[],currentIndex:0,round:1,turn:{pins:[],playerIndex:0},target:50,cards:gameKey==='blackjack',cardValues:{},wood:{},stopped:[],scores:{},rounds:[],finalRound:0,winners:[],history:[],commands:[],receipts:[]};}
  const DEFAULT_CARD_SETTINGS={jack:2,queen:3,king:4,ace:[1,11]};
  function validCardSettings(value){return !!value&&['jack','queen','king'].every(k=>Number.isInteger(value[k])&&value[k]>=0&&value[k]<=21)&&Array.isArray(value.ace)&&[1,2].includes(value.ace.length)&&value.ace.every(n=>Number.isInteger(n)&&n>=0&&n<=21)&&new Set(value.ace).size===value.ace.length;}
  function cardSettings(value){return copy(validCardSettings(value)?value:DEFAULT_CARD_SETTINGS);}
  function cardPoints(wood,card,settings){
    const values=cardSettings(settings);
    if(card==='A'){const sorted=values.ace.slice().sort((a,b)=>b-a);return sorted.find(n=>wood+n<=21)??Math.min(...sorted);}
    return ({J:values.jack,Q:values.queen,K:values.king})[card]??Number(card||0);
  }
  function cardTotal(wood,card,settings){return wood+cardPoints(wood,card,settings);}
  function cardLabel(card,settings){const values=cardSettings(settings);return card==='A'?'Ass ('+values.ace.join('/')+')':card==='J'?'Bube ('+values.jack+')':card==='Q'?'Dame ('+values.queen+')':card==='K'?'König ('+values.king+')':String(card);}

  function blackjackPhase(s){return s.finished?'finished':s.players.some(name=>!s.stopped.includes(name))?'throwing':s.players.some(name=>!Object.hasOwn(s.cardValues,name))?'cards':'ready';}
  function currentName(s){return s.gameKey==='blackjack'?(blackjackPhase(s)==='cards'?s.players.find(name=>!Object.hasOwn(s.cardValues,name)):s.players[s.currentIndex])||'':s.teams[s.currentIndex]?.players[s.turn.playerIndex]||'';}
  function loserGroups(s){
    const values=totals(s),losers=s.players.filter(name=>!s.winners.includes(name)),groups=[];
    losers.sort((a,b)=>{
      const bustA=values[a]>21,bustB=values[b]>21;
      if(bustA!==bustB)return bustA?-1:1;
      return bustA?values[b]-values[a]:values[a]-values[b];
    });
    for(const name of losers){const score=values[name];if(groups[groups.length-1]?.score===score)groups[groups.length-1].names.push(name);else groups.push({score,names:[name]});}
    return groups;
  }
  function teamLoserGroups(s){
    const groups=[],losers=s.teams.filter(t=>!s.winners.includes(t.id)).slice().sort((a,b)=>(s.scores[a.id]||0)-(s.scores[b.id]||0));
    for(const t of losers){const score=s.scores[t.id]||0,last=groups[groups.length-1];if(last?.score===score)last.teamIds.push(t.id);else groups.push({score,teamIds:[t.id]});}
    return groups;
  }
  function participants(s){return s.gameKey==='blackjack'?s.players:s.teams.flatMap(t=>t.players);}
  function totals(s){if(s.gameKey==='gluecksspirale')return {...s.scores};return Object.fromEntries(s.players.map(name=>[name,cardTotal(s.wood[name]||0,(Object.hasOwn(s.cardValues,name)?s.cardValues[name]:0),s.cardSettings)]));}
  function initialize(request,context){
    const k=request.gameKey,s=empty(k),names=k==='blackjack'?request.players:request.teams?.flatMap(t=>t.players||[]);
    if(request.kranzRule){if(!window.KCKranzPolicy?.valid(request.kranzRule,k))throw Error('Ungültige Kranzwertung');s.kranzRule=copy(request.kranzRule);}
    if(!keys.includes(k)||!Array.isArray(names)||names.length<2||names.length>16||names.some(n=>typeof n!=='string'||!n.trim())||new Set(names.map(normalize)).size!==names.length)throw Error('Bitte 2 bis 16 unterschiedliche aktive Kegler auswählen');
    const active=new Set(context.people.filter(validPerson).map(p=>p.name));
    if(names.some(n=>!active.has(n)))throw Error('Teilnehmer sind nicht mehr aktiv. Auswahl aktualisieren.');
    if(k==='gluecksspirale'){
      if(request.kranzValue!==undefined&&(!Number.isInteger(request.kranzValue)||request.kranzValue<1||request.kranzValue>12))throw Error('Kranzwert: 1 bis 12 Holz');s.kranzValue=request.kranzValue??8;
      if(!Array.isArray(request.teams)||request.teams.length<2||request.teams.length>8||names.length<3||request.teams.some(t=>!Array.isArray(t.players)||![1,2].includes(t.players.length))||request.teams.filter(t=>t.players.length===1).length!==names.length%2)throw Error('Zwei bis acht Teams bilden; bei ungerader Anzahl genau ein Einzelteam');
      if(!Number.isInteger(request.target)||request.target<10||request.target>1000)throw Error('Ziel muss zwischen 10 und 1000 Holz liegen');
      s.teams=request.teams.map((t,i)=>({id:'G'+(i+1),name:'Team '+(i+1),players:t.players.slice()}));s.target=request.target;s.scores=Object.fromEntries(s.teams.map(t=>[t.id,0]));
      s.rounds=[{round:1,wood:{}}];
    }else{if(request.cardSettings!==undefined&&!validCardSettings(request.cardSettings))throw Error('Kartenwerte: ganze Zahlen von 0 bis 21 und ein oder zwei unterschiedliche Ass-Werte eingeben');s.cardSettings=cardSettings(request.cardSettings);s.players=names.slice();s.cards=true;s.wood=Object.fromEntries(names.map(n=>[n,0]));}
    if(s.kranzRule?.mode==='fixed')s.kranzValue=s.kranzRule.value;
    return {...s,gameFineFrozen:true,onTop:request.onTop===true,gameFineOnTop:request.onTop===true,id:request.gameId,active:true,startedAt:context.now,eveningStartedAt:context.eveningStartedAt};
  }
  function advanceSolo(s){
    for(let offset=1;offset<=s.players.length;offset++){
      const next=(s.currentIndex+offset)%s.players.length;
      if(!s.stopped.includes(s.players[next])){s.currentIndex=next;return;}
    }
    s.currentIndex=s.players.length;
  }
  function play(s,entry){
    if(entry.action==='next'){
      if(s.gameKey==='blackjack'){
        if(blackjackPhase(s)!=='throwing')throw Error('Die Kartenphase kann nicht übersprungen werden');
        advanceSolo(s);
      }else{
        if(s.turn?.pins?.length)throw Error('Angefangene Wurfrunde zuerst abschließen');
        s.currentIndex=(s.currentIndex+1)%s.teams.length;
        s.turn.playerIndex=0;
      }
      s.history.push(entry);return;
    }
    if(s.gameKey==='blackjack'){
      const phase=blackjackPhase(s),name=currentName(s);
      if(entry.action==='card'){
        if(!['cards','ready'].includes(phase))throw Error('Zuerst müssen alle Spieler Stopp sagen; erst danach Karten aufdecken');
        const target=entry.name||name;
        if(!s.players.includes(target)||(!Object.hasOwn(s.cardValues,target)&&target!==name)||!['A','J','Q','K',2,3,4,7,8,9,10].includes(entry.value))throw Error('Bitte einen gültigen Kartenwert eingeben');
        Object.defineProperty(s.cardValues,target,{value:entry.value,writable:true,enumerable:true,configurable:true});
        s.readyToFinish=s.players.every(player=>Object.hasOwn(s.cardValues,player));
      }else{
        if(phase!=='throwing')throw Error('Alle Spieler haben gestoppt. Jetzt die Karten aufdecken.');
        if(entry.action==='throw')s.wood[name]+=entry.pins;
        else if(entry.action==='stand'){s.stopped.push(name);advanceSolo(s);}else throw Error('Ungültige Aktion');
      }
      s.scores=totals(s);
    }else{
      if(entry.action!=='throw')throw Error('Ungültige Aktion');
      const team=s.teams[s.currentIndex],round=s.rounds[s.rounds.length-1];
      s.scores[team.id]+=entry.pins;round.wood[team.id]=(round.wood[team.id]||0)+entry.pins;s.turn.pins.push(entry.pins);
      if(s.scores[team.id]>=s.target&&!s.finalRound)s.finalRound=s.round;
      if(s.turn.pins.length===1)s.turn.playerIndex=team.players.length===1?0:1;
      else{
        const again=s.turn.pins[0]+s.turn.pins[1]>=13;s.turn={pins:[],playerIndex:0};
        if(!again){
          s.currentIndex++;
          if(s.currentIndex===s.teams.length){
            if(s.finalRound)s.readyToFinish=true;
            else{s.currentIndex=0;s.round++;s.rounds.push({round:s.round,wood:{}});}
          }
        }
      }
    }
    s.history.push(entry);
  }
  function command(previous,request,context){
    if(!keys.includes(request.gameKey))throw Error('Unbekanntes Spiel');
    const before=previous||empty(request.gameKey);
    if(typeof request.opId!=='string'||!/^table_[a-zA-Z0-9_-]{1,100}$/.test(request.opId))throw Error('Ungültige Spielaktion');
    if((before.commands||[]).includes(request.opId))return {state:copy(before),repeat:true};
    if((Number(before.revision)||0)!==request.expectedRevision)throw Error('Spielstand wurde inzwischen geändert. Bitte Serverstand laden.');
    let s=copy(before);
    if(request.action==='start'){
      if(s.active)throw Error('Das laufende Spiel zuerst abschließen oder abbrechen');
      if(typeof request.gameId!=='string'||!/^game_[a-zA-Z0-9_-]{1,100}$/.test(request.gameId))throw Error('Ungültige Spielkennung');
      s=initialize(request,context);
    }else{
      if(!s.id||s.id!==request.gameId)throw Error('Das Spiel wurde inzwischen gewechselt');
      if(s.gameKey==='blackjack'&&s.rulesVersion!==2&&request.action!=='reset')throw Error('Die Regeln wurden geändert. Bitte ein neues 17+4 vorbereiten; bisherige Buchungen bleiben erhalten.');
      if(request.action==='reset'){s=empty(request.gameKey);s.eveningStartedAt=context.eveningStartedAt;}
      else{
        if((!s.active||s.finished)&&!(s.finished&&request.action==='undo'))throw Error('Dieses Spiel ist bereits beendet');
        if(request.action==='finish'){
          if(!s.readyToFinish)throw Error('Zuerst die Runde zu Ende spielen');
          const values=totals(s);
          if(s.gameKey==='blackjack'){
            const valid=s.players.filter(n=>values[n]<=21),best=valid.length?Math.max(...valid.map(n=>values[n])):null;
            s.winners=valid.filter(n=>values[n]===best);
          }else{const best=Math.max(...Object.values(values));s.winners=s.teams.filter(t=>values[t.id]===best).map(t=>t.id);}
          s.finished=true;s.active=false;
        }else if(request.action==='undo'){
          if(!s.history.length)throw Error('Noch keine Aktion zum Zurücknehmen');
          const history=s.history.slice(0,-1);
          const rebuilt=initialize({gameKey:s.gameKey,gameId:s.id,players:s.players,teams:s.teams,target:s.target,cards:s.cards,cardSettings:s.cardSettings,kranzValue:s.kranzValue,kranzRule:s.kranzRule,onTop:s.onTop},{...context,people:participants(s).map(name=>({name,present:true})),now:s.startedAt,eveningStartedAt:s.eveningStartedAt});
          for(const entry of history)play(rebuilt,entry);
          s=rebuilt;
        }else{
          if(s.readyToFinish&&!(s.gameKey==='blackjack'&&request.action==='card'))throw Error('Die Runde ist beendet. Abschließen oder letzte Aktion zurücknehmen.');
          const name=currentName(s),person=context.people.find(p=>p.name===name);
          if(request.action==='throw'&&(!person||!validPerson(person)))throw Error('Der Werfer ist nicht mehr aktiv');
          const entry={id:request.opId,action:request.action,name:request.action==='card'?(request.playerName||name):name,at:context.now,round:s.round,teamId:s.teams[s.currentIndex]?.id||''};
          if(request.action==='throw'){
            if(!['pins','kranz','gosse','miss'].includes(request.kind))throw Error('Ungültiger Wurf');
            const pins=request.kind==='kranz'?(s.kranzRule&&window.KCKranzPolicy?KCKranzPolicy.resolve(s.kranzRule,request.kranzValue):(s.kranzValue??8)):['gosse','miss'].includes(request.kind)?0:Number(request.pins);
            if(!Number.isInteger(pins)||pins<0||pins>(request.kind==='kranz'?12:9)||(request.kind==='pins'&&pins<1))throw Error('Bitte 1 bis 9 Holz, Gosse, Vorbei oder Kranz eingeben');
            Object.assign(entry,{kind:request.kind,pins});
          }else if(request.action==='card'){entry.value=request.value;entry.corrected=Object.hasOwn(s.cardValues,entry.name);}
          else if(request.action==='next'){}
          else if(request.action!=='stand'||s.gameKey!=='blackjack')throw Error('Ungültige Spielaktion');
          if(s.history.length>=1000)throw Error('Maximale Spiellänge erreicht. Spiel abbrechen und neu starten.');
          play(s,entry);
        }
      }
    }
    s.revision=(Number(before.revision)||0)+1;s.commands=[...(before.commands||[]),request.opId].slice(-2048);s.receipts=(before.receipts||[]).slice(-63);
    return {state:s,repeat:false};
  }
  function effects(before,s,request,context){
    const changes=[],added=[],removed=[];
    if(request.action==='throw'){
      const e=s.history[s.history.length-1],type=window.KCThrows?KCThrows.penalty(e.physicalThrow=KCThrows.physical(e.pins,e.kind)):(e.kind==='miss'?'durchgeworfen':e.kind==='kranz'?'kranz':e.kind==='gosse'?'gosse':e.pins===9?'9er':'');
      if(type){
        const key=window.KCThrows?KCThrows.key(context.catalog,type):context.catalog.find(item=>type==='gosse'?/gosse|pudel/i.test(item.label):/9er|kranz|durchgeworfen/i.test(item.label))?.key;
        if(!key)throw Error('Strafenart '+type+' fehlt');
        const names=type==='gosse'?[e.name]:context.people.filter(p=>validPerson(p)&&p.name!==e.name).map(p=>p.name);
        for(const personName of names)changes.push({personName,key,delta:1});
        e.statId='tablegames_'+s.id+'_'+e.id;
        added.push({id:e.statId,tableGameId:s.id,tableGameKey:s.gameKey,type,thrower:e.name,punished:names,eveningStartedAt:s.eveningStartedAt,eventDate:context.now.slice(0,10),createdAt:context.now,club:context.club});
      }
      e.penalties=copy(changes);
    }else if(request.action==='card'&&s.gameKey==='blackjack'){
      const e=s.history[s.history.length-1];
      const wasBust=Object.hasOwn(before.cardValues,e.name)&&totals(before)[e.name]>21,isBust=totals(s)[e.name]>21;
      e.bustPenalty=isBust;
      if(wasBust!==isBust){
        const key=context.catalog.find(item=>/^(1\.?\s*verlierer)$|erster verlierer/i.test(String(item.label||'').trim()))?.key;
        if(!key)throw Error('Strafe „1. Verlierer“ fehlt');
        changes.push({personName:e.name,key,delta:isBust?1:-1});
      }
      e.penalties=copy(changes);
    }else if(request.action==='undo'){
      const e=before.history[before.history.length-1];for(const change of e.penalties||[])changes.push({...change,delta:-change.delta});if(e.statId)removed.push(e.statId);
      if(before.finished)for(const change of before.finishPenalties||[])changes.push({...change,delta:-change.delta});
    }else if(request.action==='finish'){
      if(s.gameKey==='gluecksspirale'){
        const groups=teamLoserGroups(s);
        for(let i=0;i<Math.min(3,groups.length);i++){
          const rank=i+1,key=context.catalog.find(item=>new RegExp('^'+rank+'\\.?\\s*verlierer(?:\\b|\\s|$)','i').test(String(item.label||'').trim())||(rank===1&&/erster verlierer/i.test(item.label)))?.key;
          if(!key)throw Error('Strafe „'+rank+'. Verlierer“ fehlt');
          for(const id of groups[i].teamIds)for(const personName of s.teams.find(t=>t.id===id).players)changes.push({personName,key,delta:1});
        }
        s.teamLoserGroups=groups;
      }else{
        const groups=loserGroups(s);
        for(let i=0;i<Math.min(3,groups.length);i++){
          const rank=i+1,key=context.catalog.find(item=>new RegExp('^'+rank+'\\.?\\s*verlierer$','i').test(String(item.label||'').trim())||(rank===1&&/erster verlierer/i.test(item.label)))?.key;
          if(!key)throw Error('Strafe „'+rank+'. Verlierer“ fehlt');
          for(const personName of groups[i].names)changes.push({personName,key,delta:1});
        }
        s.loserGroups=groups;
      }
      s.finishPenalties=copy(changes);
    }
    return {changes,added,removed};
  }
  window.KCTableGames=Object.freeze({empty,command,effects,totals,currentName,participants,cardTotal,blackjackPhase,loserGroups,teamLoserGroups,cardSettings,validCardSettings,cardPoints,cardLabel});
})();
function tableEscape(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function renderTableGameBoard(s,options={}){
  if(!s?.id)return '';
  if(s.gameKey==='gluecksspirale')return renderSpiralBoard(s,options);
  const spiral=s.gameKey==='gluecksspirale',values=KCTableGames.totals(s),phase=spiral?'throwing':KCTableGames.blackjackPhase(s);
  const winners=spiral?s.teams.filter(t=>s.winners.includes(t.id)).map(t=>t.name+' ('+t.players.join(' / ')+')'):s.winners;
  const head=s.finished?(winners.length?'🏆 '+winners.join(' · '):'Alle überworfen – kein Sieger'):s.readyToFinish?'🏁 Runde beendet – Spiel abschließen':spiral?'Runde '+s.round+(s.finalRound?' · Letzte Runde':''):phase==='cards'?'🃏 Alle haben gestoppt – Karten aufdecken':'Spieler '+(s.currentIndex+1)+' von '+s.players.length;
  const turn=s.active&&!s.readyToFinish?'<div class="tg-turn">'+(!spiral&&phase==='cards'?'🃏 Karte für ':'🎳 ')+'<strong>'+tableEscape(KCTableGames.currentName(s))+'</strong>'+(!spiral&&phase==='cards'?' eintragen':' am Wurf')+(spiral?'<small>'+tableEscape(s.teams[s.currentIndex].name)+' · Wurfpaar: '+(s.turn.pins.length?s.turn.pins[0]+' + …':'noch offen')+' · Ziel '+s.target+' Holz</small>':'')+'</div>':'';
  const rows=spiral?s.teams.map((t,i)=>'<tr class="'+(s.active&&!s.readyToFinish&&s.currentIndex===i?'tg-current':'')+'"><th scope="row">'+tableEscape(t.name)+'<small>'+t.players.map(tableEscape).join(' / ')+'</small></th><td><strong>'+values[t.id]+'</strong> / '+s.target+'</td><td><div class="tg-progress" role="progressbar" aria-label="'+tableEscape(t.name)+'" aria-valuemin="0" aria-valuemax="'+s.target+'" aria-valuenow="'+Math.min(s.target,values[t.id])+'"><span style="width:'+Math.min(100,values[t.id]/s.target*100)+'%"></span></div></td></tr>').join(''):
    (window.KCPlayerRows?.order(s.players,KCTableGames.currentName(s),{running:s.active&&!s.readyToFinish})||s.players).map(name=>{
      const known=Object.hasOwn(s.cardValues,name),legacy=!s.cards&&s.finished;
      const card=known?tableEscape(KCTableGames.cardLabel(s.cardValues[name],s.cardSettings)):'🂠';
      const isRed=known&&(['Q','8','10'].includes(String(s.cardValues[name]))),cardFace=known?({A:'A',J:'B',Q:'D',K:'K'}[String(s.cardValues[name])]||String(s.cardValues[name])):'?';
      const suit=isRed?'♥':'♠',cardName=known?tableEscape(KCTableGames.cardLabel(s.cardValues[name],s.cardSettings)):'Verdeckt';
      const tvCard='<span class="bj-tv-playing-card '+(known?'bj-tv-card-face':'bj-tv-card-back')+(isRed?' bj-tv-card-red':'')+'" role="img" aria-label="'+cardName+'">'+(known?'<span class="bj-tv-card-corner">'+tableEscape(cardFace)+'<small>'+suit+'</small></span><span class="bj-tv-card-center">'+suit+'</span><span class="bj-tv-card-value">'+cardName+'</span>':'<span class="bj-tv-card-back-mark">KC</span>')+'</span>';
      const cardCell=options.dashboard?tvCard:known&&s.active&&options.editCards?'<button type="button" class="bj-card-edit" '+(options.blocked?'disabled':'')+' onclick="tableEditCard('+s.players.indexOf(name)+')" aria-label="Karte für '+tableEscape(name)+' ändern">'+card+' <small>✏️ Ändern</small></button>':card;
      const score=known||legacy?values[name]+(values[name]>21?' · Über 21':values[name]===21?' 🎯':''):'🔒';
      const rank=(s.loserGroups||[]).findIndex(g=>g.names.includes(name));
      const fines=[...(known&&values[name]>21?['Über 21: 1. Verlierer +1']:[]),...(s.finished&&rank>=0&&rank<3?['Platzierung: '+(rank+1)+'. Verlierer +1']:[])];
      return '<tr'+(globalThis.window?.KCPlayerRows?.row?.(name)||'')+'><th scope="row">'+tableEscape(name)+'</th><td>'+cardCell+'</td><td'+(globalThis.window?.KCPlayerRows?.score?.(name,'wood')||'')+'>'+(s.wood[name]||0)+'</td><td'+(globalThis.window?.KCPlayerRows?.score?.(name)||'')+'>'+score+'</td><td>'+(s.stopped.includes(name)?(known||legacy?'✓ Fertig':'✓ Stopp'):'…')+'</td><td>'+fines.map(tableEscape).join('<br>')+'</td></tr>';
    }).join('');
  const roundTable=spiral?'<div class="tg-rounds"><table><thead><tr><th>Team</th>'+s.rounds.map(r=>'<th>R'+r.round+'</th>').join('')+'</tr></thead><tbody>'+s.teams.map(t=>'<tr><th scope="row">'+tableEscape(t.name)+'</th>'+s.rounds.map(r=>'<td>'+(r.wood[t.id]??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'';
  return '<div class="tg-board"><h3>'+tableEscape(head)+'</h3>'+turn+(options.controls?'<div class="bj-controls">'+options.controls+'</div>':'')+'<div class="tg-table-scroll"><table><thead><tr>'+(spiral?'<th>Team</th><th>Holz</th><th>Fortschritt</th>':'<th>Name</th><th>Karte</th><th>Holz</th><th>Gesamt</th><th>Status</th><th>Gebuchte Strafen</th>')+'</tr></thead><tbody'+(globalThis.window?.KCPlayerRows?.group?.(s.gameKey,s)||'')+'>'+rows+'</tbody></table></div>'+roundTable+'</div>';
}

function renderSpiralBoard(s,options={}){
  const teams=s.teams||[];if(!teams.length)return '';
  const current=teams[s.currentIndex],player=KCTableGames.currentName(s),colors=['#1976b8','#cc3b3b','#25834c','#9058bd','#a66b10','#168b93','#c04380','#526675'];
  const winners=teams.filter(t=>(s.winners||[]).includes(t.id));
  const head=s.finished?'🏆 '+winners.map(t=>t.name+' ('+t.players.join(' / ')+')').join(' · '):s.readyToFinish?'🏁 Runde beendet – Spiel abschließen':'Runde '+s.round+(s.finalRound?' · Letzte Runde':'')+' · Ziel '+s.target+' Holz';
  const active=s.active&&!s.readyToFinish;
  const turn=active?'<div class="tg-spiral-turn" role="status"><span>🎳 <strong>'+tableEscape(player)+'</strong> am Wurf <small>'+tableEscape(current.name)+(current.players.length===1?' · Einzelteam':'')+'</small></span><b>Wurfpaar: '+(s.turn.pins.length?s.turn.pins[0]+' + …':'noch offen')+'</b></div>':'';
  const displayTeams=options.dashboard&&active?[...teams.slice(s.currentIndex),...teams.slice(0,s.currentIndex)]:teams;
  const cards=displayTeams.map(t=>{const i=teams.indexOf(t);
    const points=Number(s.scores[t.id])||0,rank=(s.teamLoserGroups||[]).findIndex(g=>g.teamIds.includes(t.id)),won=s.finished&&(s.winners||[]).includes(t.id);
    const tag=won?'🏆 Sieger':s.finished&&rank>=0&&rank<3?(rank+1)+'. Verlierer +1':'';
    return '<article'+(globalThis.window?.KCPlayerRows?.row?.(t.id)||'')+' class="tg-spiral-team '+(active&&current.id===t.id?'tg-spiral-current':'')+'" style="--spiral-color:'+colors[i%colors.length]+'"><div class="tg-spiral-team-top">'+(options.dashboard?'<span class="spiral-tv-token" aria-hidden="true">'+(i+1)+'</span>':'')+'<strong>'+tableEscape(t.name)+(t.players.length===1?' · Einzelteam':'')+'</strong><b><span'+(globalThis.window?.KCPlayerRows?.score?.(t.id)||'')+'>'+points+'</span><small> / '+s.target+'</small></b></div><div class="tg-spiral-names">'+t.players.map(name=>options.dashboard?'<span data-dashboard-player="'+tableEscape(name)+'">'+tableEscape(name)+'</span>':tableEscape(name)).join(' / ')+'</div><div class="tg-progress" role="progressbar" aria-label="'+tableEscape(t.name)+'" aria-valuemin="0" aria-valuemax="'+s.target+'" aria-valuenow="'+Math.min(s.target,points)+'"><span style="width:'+Math.min(100,points/s.target*100)+'%"></span></div>'+(tag?'<span class="tg-team-result">'+tag+'</span>':'')+'</article>';
  }).join('');
  const table='<table><thead><tr><th>Team</th>'+s.rounds.map(r=>'<th>R'+r.round+'</th>').join('')+'<th>Gesamt</th></tr></thead><tbody>'+teams.map(t=>'<tr><th scope="row">'+tableEscape(t.name)+'</th>'+s.rounds.map(r=>'<td>'+(r.wood[t.id]??'—')+'</td>').join('')+'<td><strong>'+(s.scores[t.id]||0)+'</strong></td></tr>').join('')+'</tbody></table>';
  const teamGrid='<div class="tg-spiral-teams"'+(options.dashboard?globalThis.window?.KCPlayerRows?.group?.(s.gameKey,s)||'':'')+'>'+cards+'</div>';
  const losers='<div class="tg-loser-summary">'+[1,2,3].map(rank=>{const group=(s.teamLoserGroups||[])[rank-1],names=teams.filter(t=>group?.teamIds.includes(t.id)).map(t=>tableEscape(t.name)+' · '+t.players.map(tableEscape).join(', '));return '<div><strong>'+rank+'. Verlierer:</strong> '+(names.join(' · ')||'—')+'</div>';}).join('')+'</div>';
  const rounds='<details class="tg-spiral-rounds" '+(options.detailsOpen?'open':'')+'><summary>Rundendetails · '+s.rounds.length+' Runde'+(s.rounds.length===1?'':'n')+'</summary><div class="tg-rounds">'+table+'</div></details>';
  if(options.dashboard){
    const last=(s.history||[]).filter(e=>e.action==='throw').slice(-1)[0];
    const throwText=last?(last.kind==='gosse'?'Gosse':last.kind==='miss'?'Vorbei':last.kind==='kranz'?'Kranz · '+last.pins+' Holz':last.pins+' Holz'):'';
    const status=s.finished?'Spiel beendet':s.readyToFinish?'Runde beendet':s.finalRound?'Ziel erreicht · letzte Runde':'Runde '+s.round+' · Ziel '+s.target+' Holz';
    return '<section class="tg-board tg-spiral-board tg-spiral-tv'+(teams.length>=6?' is-dense':'')+'" style="--spiral-rows:'+teams.length+'"><div class="spiral-tv-top"><h3>'+tableEscape(s.finished?head:status)+'</h3>'+turn+(last?'<div class="spiral-tv-last"><small>Letzter Wurf · '+tableEscape(last.name)+'</small><b>'+tableEscape(throwText)+'</b></div>':'')+'</div><div class="spiral-tv-arena"><figure class="spiral-tv-track" role="img" aria-label="Spiralbahn von 0 bis '+s.target+' Holz; farbige, nummerierte Teamsteine zeigen die Punktestände"></figure>'+teamGrid+'</div>'+(s.finished?losers:'')+rounds+'</section>';
  }
  return '<section class="tg-board tg-spiral-board"><h3>'+tableEscape(head)+'</h3>'+turn+(options.controls?'<div class="tg-spiral-booking">'+options.controls+'</div>':'')+teamGrid+losers+rounds+'</section>';
}

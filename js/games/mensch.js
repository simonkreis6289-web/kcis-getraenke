const MENSCH_TARGET_SCORE = 36;

function createMenschState() {
  return {
    active: false,
    finished: false,
    playerOrder: [],
    currentIndex: 0,
    scores: {},
    throws: {},
    undoStack: [],
    history: [],
    winner: '',
    ranking: [],
    startedAt: ''
  };
}

function ensureMenschState() {
  if (!menschState) menschState = createMenschState();
  if (!Array.isArray(menschState.playerOrder)) menschState.playerOrder = [];
  if (!menschState.scores || typeof menschState.scores !== 'object') menschState.scores = {};
  if (!menschState.throws || typeof menschState.throws !== 'object') menschState.throws = {};
  if (!Array.isArray(menschState.history)) menschState.history = [];
  if (!Array.isArray(menschState.undoStack)) menschState.undoStack = [];
  menschState.active = !!menschState.active;
  menschState.finished = !!menschState.finished;
  menschState.currentIndex = parseInt(menschState.currentIndex || 0, 10) || 0;
}

function getMenschPlayers() {
  const names=getSoloNames('mensch');
  const active=getActivePlayersForSoloGame();
  return names.map(name=>active.find(p=>p.name===name)).filter(Boolean);
}

function moveMenschOrder(index,delta) { moveSoloName('mensch',index,delta); }

function resetMenschOrder() {
  menschState.playerOrder = getActivePlayersForSoloGame().map(p => p.name);
  renderMenschOrderEditor();
  persistState();
}

function renderMenschOrderEditor() { renderSoloOrderSettings('mensch'); }

function rotateMenschOrder(starterName) {
  getMenschPlayers();
  const idx = menschState.playerOrder.indexOf(starterName);
  if (idx >= 0) menschState.playerOrder = [...menschState.playerOrder.slice(idx), ...menschState.playerOrder.slice(0, idx)];
}

function startMenschGame() {
  const players = getMenschPlayers();
  if (!players.length) {
    showToast('Keine anwesenden Spieler vorhanden', 'error');
    return;
  }
  prepareSoloStarter('mensch', starterName => startMenschGameFinal(starterName));
}

function startMenschGameFinal(starterName) {
  ensureMenschState();
  menschState.playerOrder = rotateNameOrder(getSoloNames('mensch'),starterName);
  menschState.restoreCustomOrder = !!menschState.customOrder;
  menschState.customOrder=true;
  menschState.active = true;
  dashboardActiveGame = "mensch";
  menschState.finished = false;
  menschState.currentIndex = 0;
  menschState.startedAt = new Date().toISOString();
  menschState.winner = '';
  menschState.ranking = [];
  menschState.scores = {};
  menschState.throws = {};
  menschState.undoStack = [];
  getMenschPlayers().forEach(player => {
    menschState.scores[player.name] = 0;
    menschState.throws[player.name] = [];
  });
  renderMenschGame();
  persistState();
  showToast(`🎲 ${starterName} beginnt`, 'success');
}

function getLoserPenaltyKeyByRank(rank) {
  // Bestandsdaten können leicht unterschiedlich beschriftet sein.
  if (rank === 1 && typeof getFirstLoserStrafeKey === 'function') {
    const firstKey = getFirstLoserStrafeKey();
    if (firstKey) return firstKey;
  }

  const pattern = new RegExp('^' + rank + '\\.\\s*verlierer(?:\\b|\\s|$)', 'i');
  const found = STRAFEN.find(item => {
    const label = String(item.label || '').trim();
    const key = String(item.key || '').trim();
    return pattern.test(label) || pattern.test(key);
  });
  return found?.key || null;
}

function getMenschLoserGroups(winnerName, scoreMap, players) {
  const losers = players
    .filter(player => player.name !== winnerName)
    .map(player => ({
      name: player.name,
      score: Number(scoreMap[player.name]) || 0
    }))
    .sort((a, b) => a.score - b.score || a.name.localeCompare(b.name, 'de'));

  const groups = [];
  for (const loser of losers) {
    const previous = groups[groups.length - 1];
    if (!previous || previous.score !== loser.score) {
      groups.push({ score: loser.score, names: [loser.name] });
    } else {
      previous.names.push(loser.name);
    }
  }
  return groups;
}

async function applyMenschThrow(value,kind='',kranzValue=undefined) {
  ensureMenschState();
  const players=getMenschPlayers();
  if(!menschState.active||!players.length||menschState.busy)return;
  menschState.busy=true;
  try {
    const current=players[menschState.currentIndex];if(!current)return;
    const pins=Number(value); if(!Number.isInteger(pins)||pins<0||pins>12)return;
    const scored=pins===12&&window.KCKranzUI?(kranzValue??await KCKranzUI.select('mensch')):pins;if(scored===null)return;
    const before = {player:current.name,pins,oldScores:{...menschState.scores},oldIndex:menschState.currentIndex, oldWinner:menschState.winner,physicalThrow:KCThrows.physical(pins,kind|| (pins===0?'gosse':undefined))};
    const roll={pins,isGosse:kind==='miss'?false:pins===0,kind:kind||undefined};
    if (!(await changeSoloThrowPenalty(current.name,null,roll))) return;
    if(roll.penaltyBooking)before.penaltyBooking=roll.penaltyBooking;
    menschState.undoStack.push(before);
    const oldScore=Number(menschState.scores[current.name])||0;
    let newScore=oldScore+scored;
    if(newScore>MENSCH_TARGET_SCORE)newScore=MENSCH_TARGET_SCORE-(newScore-MENSCH_TARGET_SCORE);
    menschState.scores[current.name]=newScore;
    if(!Array.isArray(menschState.throws[current.name]))menschState.throws[current.name]=[];
    menschState.throws[current.name].push({pins:scored,rawPins:pins,physicalThrow:roll.physicalThrow,at:new Date().toISOString()});
    // Exakt gleicher Punktestand: bereits dort stehende Spieler werden rausgeworfen.
    const bumped=[];
    if(newScore>0&&newScore!==MENSCH_TARGET_SCORE){
      for(const other of players){
        if(other.name!==current.name && Number(menschState.scores[other.name])===newScore){
          menschState.scores[other.name]=0;bumped.push(other.name);
        }
      }
    }
    if(newScore===MENSCH_TARGET_SCORE){await finishMenschGame(current.name);return;}
    if(scored!==6)menschState.currentIndex=(menschState.currentIndex+1)%players.length;
    renderMenschGame();persistState();
    if(bumped.length)showToast(`💥 ${bumped.join(', ')} zurück auf 0!`,'success');
  }catch(error){console.error('Mensch-Wurf:',error);showToast('Wurf konnte nicht gebucht werden','error');}
  finally{menschState.busy=false;}
}

async function finishMenschGame(winnerName) {
  ensureMenschState();
  if (!menschState.active || menschState.finished || menschState.closing) return false;
  menschState.closing = true;
  try {
    const players = getMenschPlayers();
    if (!players.some(player => player.name === winnerName)) return false;

    // Platzgleichheit (dichte Rangfolge): 0/0/5/12 bedeutet 1./1./2./3.
    const groups = getMenschLoserGroups(winnerName, menschState.scores, players);
    const rankedGroups = groups.slice(0, 3);
    const missing = rankedGroups
      .map((group, index) => ({ rank: index + 1, key: getLoserPenaltyKeyByRank(index + 1) }))
      .filter(item => !item.key);
    if (missing.length) {
      showToast(`❌ Strafart fehlt: ${missing.map(item => `${item.rank}. Verlierer`).join(', ')}`, 'error');
      return false;
    }

    const changes = [];
    const assigned = [];
    rankedGroups.forEach((group, index) => {
      const rank = index + 1;
      const key = getLoserPenaltyKeyByRank(rank);
      for (const name of group.names) {
        changes.push({ personName: name, category: 'strafen', key, delta: 1 });
        assigned.push({ name, rank, score: group.score });
      }
    });

    // Ein einziger synchronisierter Vorgang, damit kein Rang stillschweigend
    // nur lokal oder auf einem zweiten Tablet anders gebucht wird.
    if (changes.length) {
      const saved = await changeMultipleSyncedPersonCounters(
        changes,
        '🏁 Verlierer-Strafen für Mensch ärgere dich nicht gebucht'
      );
      if (!saved) {
        showToast('❌ Abschluss nicht gebucht. Bitte erneut abschließen.', 'error');
        return false;
      }
    }

    const entry = {
      id: 'mensch_' + Date.now() + '_' + Math.random().toString(36).slice(2),
      type: 'mensch',
      participants: players.map(p=>p.name),winnerNames: [winnerName],
      createdAt: new Date().toISOString(),
      winner: winnerName,
      scores: JSON.parse(JSON.stringify(menschState.scores)),
      throws: JSON.parse(JSON.stringify(menschState.throws)),
      ranking: groups,
      assigned
    };
    menschState.active = false;
    menschState.finished = true;
    menschState.customOrder = !!menschState.restoreCustomOrder;
    menschState.winner = winnerName;
    menschState.ranking = groups;
    menschState.history.unshift(entry);
    if (!Array.isArray(strafenHistory)) strafenHistory = [];
    strafenHistory.unshift(entry);
    renderAll();
    persistState();
    showToast(`🏁 ${winnerName} gewinnt. Verlierer gebucht!`, 'success');
    return true;
  } catch (error) {
    console.error('Mensch-Abschluss fehlgeschlagen:', error);
    showToast('❌ Abschluss fehlgeschlagen', 'error');
    return false;
  } finally {
    menschState.closing = false;
  }
}

async function undoMenschThrow() {
  ensureMenschState();
  if (menschState.busy || menschState.closing || !menschState.undoStack.length) {
    showToast('Kein Wurf zum Rückgängigmachen vorhanden','error');return;
  }
  const last=menschState.undoStack[menschState.undoStack.length-1];
  menschState.busy=true;
  try {
    // Falls der letzte Wurf zum Sieg geführt hat, ebenfalls die dadurch
    // verbuchten Verlierer-Strafen in der gleichen Gegenbuchung aufheben.
    const winnerEntry=menschState.finished ? menschState.history[0] : null;
    const isWinnerUndo=!!(winnerEntry && winnerEntry.winner===last.player);
    const original=last.penaltyBooking||getSoloThrowPenalty(last.player,last.pins,last.pins===0);
    if(original && !original.key){showToast('Strafart nicht mehr vorhanden','error');return;}
    const deltas=new Map();
    const add=(name,key,delta)=>{
      const id=JSON.stringify([name,key]);deltas.set(id,(deltas.get(id)||0)+delta);
    };
    if(original?.key)original.punished.forEach(name=>add(name,original.key,-1));
    if(isWinnerUndo){
      for(const item of winnerEntry.assigned||[]){
        const key=getLoserPenaltyKeyByRank(item.rank);
        if(!key){showToast(`${item.rank}. Verlierer fehlt als Strafart`,'error');return;}
        add(item.name,key,-1);
      }
    }
    const changes=[...deltas.entries()].filter(([,delta])=>delta).map(([id,delta])=>{
      const [personName,key]=JSON.parse(id);return {personName,category:'strafen',key,delta};
    });
    if(changes.length&&!(await changeMultipleSyncedPersonCounters(changes,'',{reverse:true})))return;
    if(original?.kind)removeOneSoloStatsEntry(last.player,original.kind,original.statId);
    menschState.scores={...last.oldScores};
    menschState.currentIndex=last.oldIndex;
    (menschState.throws[last.player]||[]).pop();
    menschState.undoStack.pop();
    if(isWinnerUndo){
      menschState.active=true;menschState.finished=false;menschState.winner='';
      menschState.customOrder=true;
      menschState.ranking=[];
      menschState.history.shift();
      if(Array.isArray(strafenHistory)){
        const ix=strafenHistory.findIndex(item=>item.id===winnerEntry.id);
        if(ix>=0)strafenHistory.splice(ix,1);
      }
    }
    menschState.busy=false;
    renderAll();persistState();
    showToast('↩ Letzter Wurf von '+last.player+' zurückgenommen','success');
  } catch(error) {console.error(error);showToast('Rücknahme fehlgeschlagen','error');}
  finally {menschState.busy=false;}
}

function resetMenschGame() {
  if (!confirm('Mensch ärgere dich nicht wirklich neu starten?')) return;
  menschState = createMenschState();
  renderMenschGame();
  persistState();
}

function renderMenschGame(){
  ensureMenschState();renderSoloOrderSettings('mensch');
  const setup=document.getElementById('mensch-start-card'),board=document.getElementById('mensch-board'),history=document.getElementById('mensch-history-list');
  if(!setup||!board||!history)return;
  setup.classList.toggle('hidden',!!menschState.active);
  const players=getMenschPlayers();
  if(!menschState.active){
    board.innerHTML=menschState.finished?`<div class="game-throw-toolbar">🏁 Sieger: <strong>${menschState.winner}</strong><button class="secondary-btn" onclick="undoMenschThrow()" ${menschState.undoStack.length?'':'disabled'}>↩ Siegwurf rückgängig</button></div>`:'<div class="game-placeholder-card">Spieler sitzen nach der Sitzordnung. Einfach starten oder optional Startspieler auslosen.</div>';
  } else {
    const current=players[menschState.currentIndex];
    const rowPlayers=window.KCPlayerRows?.order(players,current?.name,{running:menschState.active})||players;
    board.innerHTML=`<div class="game-throw-toolbar"><strong>🎳 ${current?.name||'—'} ist dran</strong><span>Ziel: genau 36</span><button class="secondary-btn" onclick="undoMenschThrow()" ${menschState.undoStack.length?'':'disabled'}>↩ Letzten Wurf</button>${[0,1,2,3,4,5,6,7,8,9,12].map(n=>`<button class="pinpad-btn" onclick="applyMenschThrow(${n})">${n===0?'G':n===12?'Kranz':n}</button>`).join('')}</div>
      ${Object.entries(menschState.scores).some(([name, score]) => Number(score) === MENSCH_TARGET_SCORE) ? `<button class="primary-btn" onclick="finishMenschGame(Object.keys(menschState.scores).find(name => Number(menschState.scores[name]) === 36))">✅ Abschluss erneut versuchen</button>` : ''}
      <div class="game-compact-wrap"><table class="game-compact-table"><thead><tr><th>Spieler</th><th>Punkte</th><th>Fortschritt</th><th>Letzte Würfe</th></tr></thead><tbody${globalThis.window?.KCPlayerRows?.group?.('mensch',menschState,{turn:menschState.undoStack.length})||''}>
      ${rowPlayers.map(p=>{const score=Number(menschState.scores[p.name])||0;const recent=(menschState.throws[p.name]||[]).slice(-5).map(t=>t.physicalThrow?.kind==='durchgeworfen'?'0':t.pins===0?'G':(t.rawPins??t.pins)===12?'K ('+t.pins+')':t.pins).join(' · ')||'—';return `<tr${globalThis.window?.KCPlayerRows?.row?.(p.name)||''}${p.name===current?.name?' class="is-current"':''}><td>${p.name}</td><td class="game-compact-score">${score}</td><td style="min-width:170px"><div class="game-compact-progress"><span style="width:${score/36*100}%"></span></div></td><td>${recent}</td></tr>`;}).join('')}
      </tbody></table></div><div class="game-compact-note">Bei 6 nochmal werfen · gleiche Punktzahl wirft den vorherigen Spieler auf 0 · über 36 wird rückwärts gezählt.</div>`;
  }
  history.innerHTML=(menschState.history||[]).map(entry=>`<div class="spiel-card"><div class="spiel-info"><strong>🏁 ${entry.winner} gewinnt</strong><div class="spiel-detail">${(entry.ranking||[]).map((g,i)=>`${i+1}. Verlierer: ${g.names.join(', ')} (${g.score})`).join(' · ')}</div></div></div>`).join('')||'<div class="game-compact-note">Noch kein Verlauf.</div>';
}

function playSound(sound) {
  if (!sound) return;
  const s = sound.cloneNode();
  s.volume = 0.5;
  s.play().catch(() => {});
}
	
// ── AUTH / START ──
async function startApp() {
  loadClubSystem();
  setupClubAvatarUpload();

  renderClubList();
  updateVersionInfo();

  const clubsLoaded = await loadClubListFromFirestore();

  document.getElementById('loading-screen').style.display = 'none';

  appReady = true;

  if (ACTIVE_CLUB && CLUBS[ACTIVE_CLUB]) {
    document.getElementById('club-start-screen').classList.add('hidden');
    document.getElementById('app').style.display = 'block';

    await selectClub(ACTIVE_CLUB);
  } else {
    document.getElementById('club-start-screen').classList.remove('hidden');
    document.getElementById('app').style.display = 'none';
  }

  if (!navigator.onLine) {
    showToast(window.KCSharedSync?'📴 Offline · Nur ansehen, bis der Serverstand bestätigt ist.':'📴 Offline-Modus aktiv. Änderungen werden lokal gespeichert.', window.KCSharedSync?'error':'success');
    return;
  }

  if (clubsLoaded) {
    showToast('☁️ Clubs aus Firestore geladen', 'success');
  }

	 // document.body.classList.add('view-only');
}

// ── LOCAL STORAGE ──
function getSerializableState() {
  return {
    cashBookSettings,
    dashboardSettings,
    personalThrows:typeof personalThrows==='undefined'?null:personalThrows,
    eveningCounters:typeof eveningCounters==='undefined'?{}:eveningCounters,
    eveningCounterExcluded:typeof eveningCounterExcluded==='undefined'?{}:eveningCounterExcluded,
    ...(typeof gameFineSnapshot==='function'?gameFineSnapshot():{}),
    penaltyStatsSettings,
    currentEveningStartedAt,
    persons,
    seatingOrder,
      groupSettings,
    spiele,
    DRINKS,
    prices,
    SPIELE_KATALOG,
    RUNDEN_GRUENDE,
    selectedLoser,
    teamDrinks,
    bahnPreisProStunde,
      monatsbeitrag,
    tannenbaumState,
    TANNENBAUM_BASE,
    tannenbaumHardRule,
    dartsState,
      kegelAbende,
      lotterieState,
    tiberiusState,
    menschState,
    plusminusState,
    haushochState,
    haustiefState,
    hausnummerSettings,
    gluecksspiraleSettings,
    blackjackSettings,
    siebenerSettings:typeof siebenerSettings==='undefined'?null:siebenerSettings,
    siebenerState,hindernisState,hindernisSettings,individualGameLedger,individualGameRevision,
    ...(typeof extraSnapshot==='function'?extraSnapshot():{}),
    clubTermine,
    clubKegelSerie,
    calendarRevision: kcCalendarRevision,
    clubTerminGruende,
    sichernState: {...sichernState,busy:false,closing:false},
    sechstageState,
    blackjackState,
    gluecksspiraleState,
    torState,
    fuchsjagdState,
    lotterieSettings,
    tiberiusSettings,
      strafenHistory,
    bahnTimerStart,
    bahnTimerRunning,
    bahnElapsedSeconds,
    teamStopwatchActive,
    teamStopwatchRunning,
    teamStopwatchStart,
    teamCountdownDuration,
    teamCountdownRemainingBefore,
      timePenaltySettings,
      penaltyStatsLog,
      STRAFEN,
      STRAFEN_LIMIT,
    strafPrices,
      wurfSettings,
    lastLocalChangeAt
  };
}
    
const FIRESTORE_EVENT_DOC_ID = 'current';

function getTodayMeta() {
  const now = new Date();
  return {
    date: now.toISOString().slice(0, 10),
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    status: 'open'
  };
}

let dashboardActiveGame = null;
// Startzeit des laufenden Abends, unabhängig vom Kalendertag.
let currentEveningStartedAt = null;
let personalThrows=null;
let eveningCounters = {},eveningCounterExcluded={};
function getFirestorePersonsWithFineTotals() {
  // Haupt-App ist die einzige Quelle der berechneten Strafbetraege.
  // Niemals die lokalen Personenobjekte nur fuer die Uebertragung veraendern.
  return persons.map(person => ({
    ...person,
    ...(typeof gameFineBase==='function'?{gameFineBase:gameFineBase(person)}:{}),
    individualChargeCents:(Array.isArray(individualGameLedger)?individualGameLedger:[]).filter(x=>x.eveningStartedAt===currentEveningStartedAt&&String(x.personName).trim().toLocaleLowerCase('de')===String(person.name).trim().toLocaleLowerCase('de')).reduce((sum,x)=>sum+x.amountCents,0),
    strafTotal: Math.round(calcPersonStrafenTotalCapped(person) * 100) / 100
  }));
}

function getFirestoreState() {
  recalcTeamExtras();

  return {
    cashBookSettings,
    dashboardSettings,
    personalThrows:typeof personalThrows==='undefined'?null:personalThrows,
    eveningCounters:typeof eveningCounters==='undefined'?{}:eveningCounters,
    eveningCounterExcluded:typeof eveningCounterExcluded==='undefined'?{}:eveningCounterExcluded,
    ...(typeof gameFineSnapshot==='function'?gameFineSnapshot():{}),
    penaltyStatsSettings,
    ...getTodayMeta(),
    dashboardActiveGame,
    clubTermine,
    clubKegelSerie,
    calendarRevision: kcCalendarRevision,
    clubTerminGruende,
    dashboardAnnouncement: window.kcDashboardAnnouncement || null,
    dashboardDraw: window.kcDashboardDraw || null,
    currentEveningStartedAt,
    persons: getFirestorePersonsWithFineTotals(),
    seatingOrder,
    spiele,
    DRINKS,
      groupSettings,
    prices,
    SPIELE_KATALOG,
    RUNDEN_GRUENDE,
    selectedLoser,
    teamDrinks,
    bahnPreisProStunde,
      monatsbeitrag,
    bahnTimerStart,
    bahnTimerRunning,
    bahnElapsedSeconds,
      timePenaltySettings,
      penaltyStatsLog,
      kegelAbende,
    teamStopwatchActive,
    teamStopwatchRunning,
    teamStopwatchStart,
    teamCountdownDuration,
    teamCountdownRemainingBefore,

    tannenbaumState,
      TANNENBAUM_BASE,
      tannenbaumHardRule,
      dartsState,
      lotterieState,
        tiberiusState,
        menschState,
        plusminusState,
    haushochState,
    haustiefState,
    hausnummerSettings,
    gluecksspiraleSettings,
    blackjackSettings,
    siebenerSettings:typeof siebenerSettings==='undefined'?null:siebenerSettings,
    siebenerState,hindernisState,hindernisSettings,individualGameLedger,individualGameRevision,
    ...(typeof extraSnapshot==='function'?extraSnapshot():{}),
        sichernState: {...sichernState,busy:false,closing:false},
        sechstageState,
    blackjackState,
    gluecksspiraleState,
        torState,
    torState,
        fuchsjagdState,
        lotterieSettings,
        tiberiusSettings,
      STRAFEN,
      STRAFEN_LIMIT,
      strafPrices,
      strafenHistory,
      wurfSettings,

    updatedFrom: 'app',
    updatedClientAt: lastLocalChangeAt,
    updatedClientId: CLIENT_ID
  };
}

function applyLoadedState(state) {
  if(state)window.KCHotfixRecovery?.render(state.hotfix331,state.physicalStatsRepair332);
  if (!state) {
    return false;
  }

  cashBookSettings = state.cashBookSettings || null;
  if(typeof applyGameFineSettings==='function')applyGameFineSettings(state);
  if(typeof applyPenaltyStatsSettings==='function')applyPenaltyStatsSettings(state.penaltyStatsSettings);else penaltyStatsSettings=state.penaltyStatsSettings||null;
  gluecksspiraleSettings = state.gluecksspiraleSettings || {target:50};
  blackjackSettings = KCTableGames.cardSettings(state.blackjackSettings);
  siebenerSettings=state.siebenerSettings||null;
  if(typeof extraRestore==='function')extraRestore(state);
  siebenerState=state.siebenerState||null;hindernisState=state.hindernisState||null;hindernisSettings=state.hindernisSettings||null;individualGameLedger=state.individualGameLedger||[];individualGameRevision=Number(state.individualGameRevision)||0;
  dashboardActiveGame = state.dashboardActiveGame || null;
  if(typeof kcApplyCalendarState==='function')kcApplyCalendarState(state,false);
  else clubTermine = Array.isArray(state.clubTermine) ? state.clubTermine : [];
  clubTerminGruende = Array.isArray(state.clubTerminGruende) && state.clubTerminGruende.length ? state.clubTerminGruende : clubTerminGruende;
  currentEveningStartedAt = state.currentEveningStartedAt || null;
  personalThrows=state.personalThrows||null;
  eveningCounters=window.KCEveningCounters?.normalize(state.eveningCounters)||{};
  eveningCounterExcluded=state.eveningCounterExcluded||(!state.eveningCounters&&window.KCEveningCounters&&window.KCSharedCore?KCEveningCounters.exclude(state,KCSharedCore.games):{});
  persons = Array.isArray(state.persons)
    ? state.persons
    : [];

  seatingOrder = Array.isArray(state.seatingOrder) ? state.seatingOrder.slice(0,16) : Array(16).fill('');

  spiele = Array.isArray(state.spiele)
    ? state.spiele
    : [];

  DRINKS =
    Array.isArray(state.DRINKS) &&
    state.DRINKS.length
      ? state.DRINKS
      : DRINKS;

  prices =
    state.prices &&
    typeof state.prices === 'object'
      ? state.prices
      : {};

  SPIELE_KATALOG =
    Array.isArray(state.SPIELE_KATALOG) &&
    state.SPIELE_KATALOG.length
      ? state.SPIELE_KATALOG
      : SPIELE_KATALOG;

  RUNDEN_GRUENDE =
    Array.isArray(state.RUNDEN_GRUENDE) &&
    state.RUNDEN_GRUENDE.length
      ? state.RUNDEN_GRUENDE
      : RUNDEN_GRUENDE;

  selectedLoser =
    state.selectedLoser || null;

  teamDrinks =
    state.teamDrinks &&
    typeof state.teamDrinks === 'object'
      ? state.teamDrinks
      : {};

  STRAFEN_LIMIT =
    parseFloat(
      state.STRAFEN_LIMIT || 30
    ) || 30;

  bahnPreisProStunde =
    parseFloat(
      state.bahnPreisProStunde || 0
    ) || 0;
    
    monatsbeitrag =
  Math.max(
    0,
    parseFloat(
      state.monatsbeitrag || 0
    ) || 0
  );

  bahnTimerStart =
    state.bahnTimerStart || null;

  bahnTimerRunning =
    !!state.bahnTimerRunning;
  bahnElapsedSeconds = Math.max(0,Number(state.bahnElapsedSeconds)||0);

  window.kcDashboardDraw=state.dashboardDraw||null;
  if (state.dashboardAnnouncement && (!window.kcDashboardAnnouncement ||
      Date.parse(state.dashboardAnnouncement.at) > Date.parse(window.kcDashboardAnnouncement.at))) {
    window.kcDashboardAnnouncement = state.dashboardAnnouncement;
  }

  teamStopwatchActive =
    !!state.teamStopwatchActive;

  teamStopwatchRunning =
    !!state.teamStopwatchRunning;

  teamStopwatchStart =
    state.teamStopwatchStart || null;

  teamCountdownDuration =
    parseInt(
      state.teamCountdownDuration || 0,
      10
    ) || 0;

  teamCountdownRemainingBefore =
    parseInt(
      state.teamCountdownRemainingBefore || 0,
      10
    ) || 0;

  dartsState =
    state.dartsState ||
    createDartsState();

  ensureDartsState();

  // Im geteilten Stand liegt Lotterie wie die übrigen Spiele in state/current.
  if(state.syncProtocol)lotterieState=state.lotterieState||createLotterieState();
  ensureLotterieState();

  tiberiusState =
    state.tiberiusState ||
    createTiberiusState();

  ensureTiberiusState();

  menschState =
    state.menschState ||
    createMenschState();

  menschState.busy = false;
  menschState.closing = false;
  ensureMenschState();

  plusminusState =
    state.plusminusState ||
    createPlusminusState();

  haushochState = state.haushochState || createHausState();
  haustiefState = state.haustiefState || createHausState();
  hausnummerSettings = {hoch:{...HAUS_DEFAULTS.hoch,...(state.hausnummerSettings?.hoch||{}),gosse:0},tief:{...HAUS_DEFAULTS.tief,...(state.hausnummerSettings?.tief||{}),gosse:9}};
  sichernState = state.sichernState || createSichernState();
  if(typeof applySechsServerState==='function'){
    const savedSix=state.sechstageState;
    if(!currentEveningStartedAt&&savedSix?.eveningStartedAt)currentEveningStartedAt=savedSix.eveningStartedAt;
    if(!savedSix||savedSix.eveningStartedAt!==currentEveningStartedAt)sechstageState=createSechstageState();
    else applySechsServerState(savedSix);
  }
  for(const key of ['blackjack','gluecksspirale']){
    const saved=state[key+'State'];
    if(!saved||(saved.eveningStartedAt&&currentEveningStartedAt&&saved.eveningStartedAt!==currentEveningStartedAt))tableGameSet(key,KCTableGames.empty(key));
  }
  applyTableServerStates(state);
  torState = state.torState || createTorState();
  ensureTorState();
  ensureSichernState();
  fuchsjagdState = state.fuchsjagdState || createFuchsjagdState();
  ensureFuchsjagdState();
  plusminusState.busy = false;
  ensurePlusminusState();

  lotterieSettings =
    state.lotterieSettings || {
      minAmount: 0.10,
      maxAmount: 10.00
    };

  tiberiusSettings =
    state.tiberiusSettings || {
      minPins: 10,
      maxPins: 300
    };

  timePenaltySettings =
    state.timePenaltySettings || {
      startTime: '20:00',
      endTime: '23:00'
    };

  wurfSettings =
    state.wurfSettings || {
      maxBuys: 3
    };

  dashboardSettings = window.KCDashboardLayout?.normalize(state.dashboardSettings)||state.dashboardSettings||null;

  groupSettings =
    state.groupSettings || {
      T1: {
        name: 'Wand',
        color: 'black'
      },
      T2: {
        name: 'TV',
        color: 'red'
      }
    };

  if (!groupSettings.T1) {
    groupSettings.T1 = {
      name: 'Wand',
      color: 'black'
    };
  }

  if (!groupSettings.T2) {
    groupSettings.T2 = {
      name: 'TV',
      color: 'red'
    };
  }

  groupSettings.T1.color =
    normalizeGroupColorKey(
      groupSettings.T1.color,
      'black'
    );

  groupSettings.T2.color =
    normalizeGroupColorKey(
      groupSettings.T2.color,
      'red'
    );

  penaltyStatsLog =
    Array.isArray(state.penaltyStatsLog)
      ? state.penaltyStatsLog
      : [];

  strafenHistory =
    Array.isArray(state.strafenHistory)
      ? state.strafenHistory
      : [];

  STRAFEN =
    Array.isArray(state.STRAFEN) &&
    state.STRAFEN.length
      ? state.STRAFEN
      : STRAFEN;

  strafPrices =
    state.strafPrices &&
    typeof state.strafPrices === 'object'
      ? state.strafPrices
      : {};

  TANNENBAUM_BASE =
    state.TANNENBAUM_BASE || {
      ...TANNENBAUM_DEFAULT_BASE
    };

  tannenbaumHardRule =
    state.tannenbaumHardRule !== undefined
      ? !!state.tannenbaumHardRule
      : true;

  tannenbaumState =
    state.tannenbaumState ||
    createTannenbaumState();

  ensureTannenbaumState();

  kegelAbende =
    Array.isArray(state.kegelAbende)
      ? state.kegelAbende
      : [];

  if (state.updatedClientAt) {
    lastRemoteChangeAt =
      Number(
        state.updatedClientAt || 0
      );
  }

  hydrateState();

  return true;
}

function archiveCurrentKegelabendForStats() {
  const day=KCPenaltyStats.date(currentEveningStartedAt)||KCBirthdays.today();
  const attendees=persons.filter(p=>!p.isDrinksOnly&&(p.present||p.left)).map(p=>p.name);
  if(!attendees.length)return;
  const key=KCPenaltyStats.key(currentEveningStartedAt,day),data=penaltyStatsSource(true),session=data.sessions.find(s=>s.key===key);
  if(!Array.isArray(kegelAbende))kegelAbende=[];
  const index=kegelAbende.findIndex(e=>KCPenaltyStats.key(e.eveningStartedAt,e.date)===key);
  const entry={id:'stats_evening_'+encodeURIComponent(key),date:day,eveningStartedAt:currentEveningStartedAt||null,attendees,statsPeople:session?.people||[],personalThrows:window.KCEveningCounters?.personalArchive(personalThrows)||null,club:ACTIVE_CLUB||'',updatedAt:new Date().toISOString()};
  if(index>=0)kegelAbende[index]={...kegelAbende[index],...entry};else kegelAbende.unshift(entry);
}

async function loadFromFirestore() {
  if (!window.firestoreApi || !ACTIVE_CLUB) return false;

  try {
    const clubId = getClubFirestoreId(ACTIVE_CLUB);
    if(window.KCSharedSync)return window.KCSharedSync.prepare(clubId,createEmptyClubData());
    const state = await window.firestoreApi.loadClubState(clubId);
    if (!state) return false;

    applyLoadedState(state);
    console.log('Firestore geladen:', ACTIVE_CLUB, state);
    return true;
  } catch (e) {
    console.error('Fehler beim Laden aus Firestore:', e);
    return false;
  }
}

function cleanForFirestore(value) {
  if (Array.isArray(value)) {
    return value.map(item =>
      item === undefined
        ? null
        : cleanForFirestore(item)
    );
  }

  if (
    value !== null &&
    typeof value === 'object'
  ) {
    const cleaned = {};

    Object.entries(value).forEach(
      ([key, item]) => {
        if (item === undefined) {
          console.warn(
            `Firestore: undefined entfernt bei "${key}"`
          );
          return;
        }

        cleaned[key] =
          cleanForFirestore(item);
      }
    );

    return cleaned;
  }

  return value;
}

async function saveToFirestore(
  showSuccessToast = false
) {
  if (
    !window.firestoreApi ||
    !ACTIVE_CLUB
  ) {
    return false;
  }

  if(window.KCSharedSync){const success=await window.KCSharedSync.flush();if(showSuccessToast)showToast(success?(window.KCTabletSync?'Auf Tablet gespeichert · Übertragung im Hintergrund':'☁️ Alle Änderungen bestätigt'):'Änderungen nicht bestätigt · Verbindung prüfen',success?'success':'error');return success;}
  try {
    const clubId =
      getClubFirestoreId(ACTIVE_CLUB);

    const rawState =
      getFirestoreState();

    const cleanState =
      cleanForFirestore(rawState);

    const savedCalendar = await window.firestoreApi.saveClubState(
      clubId,
      cleanState
    );
    if(savedCalendar&&getClubFirestoreId(ACTIVE_CLUB)===clubId&&typeof kcApplyCalendarState==='function')kcApplyCalendarState(savedCalendar);

    if (showSuccessToast) {
      showToast(
        `☁️ ${ACTIVE_CLUB} gespeichert`,
        'success'
      );
    }

    return true;
  } catch (error) {
    console.error(
      'Fehler beim Speichern in Firestore:',
      error
    );

    if (showSuccessToast) {
      showToast(
        '❌ Firestore-Speichern fehlgeschlagen',
        'error'
      );
    }

    return false;
  }
}

async function manualSaveAll() {
  const button = document.getElementById('saveBtn');
  if (button?.disabled) return;
  if (button) {
    button.disabled = true;
    button.textContent = '⏳ Speichere …';
  }
  try {
    syncCurrentClubToStore();
    saveClubSystem();
    const success = await saveToFirestore(true);
    if (!success && (!window.firestoreApi || !ACTIVE_CLUB)) {
      showToast('❌ Firebase nicht bereit: Nur lokal gespeichert', 'error');
    }
  } catch (error) {
    console.error('Manuelles Speichern fehlgeschlagen:', error);
    showToast('❌ Speichern fehlgeschlagen', 'error');
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = '💾 Speichern';
    }
  }
}

function findUndefinedPaths(
  value,
  path = 'state',
  results = []
) {
  if (value === undefined) {
    results.push(path);
    return results;
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      findUndefinedPaths(
        item,
        `${path}[${index}]`,
        results
      );
    });

    return results;
  }

  if (
    value !== null &&
    typeof value === 'object'
  ) {
    Object.entries(value).forEach(
      ([key, item]) => {
        findUndefinedPaths(
          item,
          `${path}.${key}`,
          results
        );
      }
    );
  }

  return results;
}
    
function hydrateState() {
  ensureSechstageState();
  ensureTableGames();
  DRINKS.forEach(drink => {
    if (
      prices[drink.key] ===
      undefined
    ) {
      prices[drink.key] = 0;
    }
  });

  persons.forEach(person => {
    if (
      !person.drinks ||
      typeof person.drinks !==
        'object'
    ) {
      person.drinks = {};
    }

    DRINKS.forEach(drink => {
      if (
        person.drinks[
          drink.key
        ] === undefined
      ) {
        person.drinks[
          drink.key
        ] = 0;
      }
    });

    if (
      !person.strafen ||
      typeof person.strafen !==
        'object'
    ) {
      person.strafen = {};
    }

    STRAFEN.forEach(strafe => {
      if (
        person.strafen[
          strafe.key
        ] === undefined
      ) {
        person.strafen[
          strafe.key
        ] = 0;
      }
    });

    if (
      !Array.isArray(
        person.rounds
      )
    ) {
      person.rounds = [];
    }

    person.rounds.forEach(
      (
        round,
        roundIndex
      ) => {
        if (
          !round ||
          typeof round !==
            'object'
        ) {
          person.rounds[
            roundIndex
          ] = {
            id:
              'round_legacy_' +
              String(
                person.name ||
                'person'
              )
                .toLowerCase()
                .normalize('NFD')
                .replace(
                  /[\u0300-\u036f]/g,
                  ''
                )
                .replace(
                  /[^a-z0-9]+/g,
                  '_'
                ) +
              '_no_date_' +
              roundIndex,

            reason: '',
            drinks: {},
            total: 0,
            createdAt: ''
          };

          return;
        }

        round.reason =
          String(
            round.reason || ''
          );

        if (
          !round.drinks ||
          typeof round.drinks !==
            'object'
        ) {
          round.drinks = {};
        }

        DRINKS.forEach(
          drink => {
            round.drinks[
              drink.key
            ] =
              Math.max(
                0,
                parseInt(
                  round.drinks[
                    drink.key
                  ] || 0,
                  10
                ) || 0
              );
          }
        );

        round.total =
          Math.max(
            0,
            parseFloat(
              round.total || 0
            ) || 0
          );

        round.createdAt =
          String(
            round.createdAt || ''
          );

        if (!round.id) {
          const personPart =
            String(
              person.name ||
              'person'
            )
              .toLowerCase()
              .normalize('NFD')
              .replace(
                /[\u0300-\u036f]/g,
                ''
              )
              .replace(
                /[^a-z0-9]+/g,
                '_'
              )
              .replace(
                /^_+|_+$/g,
                ''
              ) ||
            'person';

          const datePart =
            String(
              round.createdAt ||
              'no_date'
            )
              .toLowerCase()
              .replace(
                /[^a-z0-9]+/g,
                '_'
              )
              .replace(
                /^_+|_+$/g,
                ''
              ) ||
            'no_date';

          round.id =
            'round_legacy_' +
            personPart +
            '_' +
            datePart +
            '_' +
            roundIndex;
        }
      }
    );

    person.roundExtra =
      calcRoundsTotal(
        person
      );

    if (
      !Array.isArray(
        person.freeStrafen
      )
    ) {
      person.freeStrafen = [];
    }

    if (
      !Array.isArray(
        person.tannenbaumCharges
      )
    ) {
      person.tannenbaumCharges = [];
    }

    person.present =
      !!person.present;

    if (person.present) {
      person.attendanceStatus =
        'present';
    } else if (
      ![
        'excused',
        'unexcused',
        'unknown'
      ].includes(
        person.attendanceStatus
      )
    ) {
      person.attendanceStatus =
        'unknown';
    }

    person.isGuest =
      !!person.isGuest;

    person.tisch =
      normalizeTisch(
        person.tisch
      );

    person.teamExtra =
      parseFloat(
        person.teamExtra || 0
      ) || 0;

    person.paid =
      Math.max(
        0,
        parseFloat(
          person.paid || 0
        ) || 0
      );

    person.left =
      !!person.left;

    person.leftAt =
      person.leftAt || '';

    person.arrivalTime =
      person.arrivalTime || '';

    person.leftEarlyAt =
      person.leftEarlyAt || '';

    person.boughtThrows =
      Math.max(
        0,
        parseInt(
          person.boughtThrows || 0,
          10
        ) || 0
      );
  });

  STRAFEN.forEach(strafe => {
    if (
      strafPrices[
        strafe.key
      ] === undefined
    ) {
      strafPrices[
        strafe.key
      ] = 0;
    }
  });
}

function announceDashboardStarter(label) {
  const value = String(label || '').trim();
  if (!value) return;
  window.kcDashboardAnnouncement = { text: value, at: new Date().toISOString(), id: String(Date.now()) };
  persistState();
}

function persistState() {
  if (!appReady || !ACTIVE_CLUB || isApplyingRemoteState) return;

  if(window.KCSharedSync){window.KCSharedSync.persist();return;}
  lastLocalChangeAt = Date.now();

  syncCurrentClubToStore();
  saveClubSystem();

  if (navigator.onLine) {
    queueAutoSave();
  }
}
    
function getKranzStrafeKey() {
  const found = STRAFEN.find(s => !s.bookingTarget && (
    String(s.label || '').toLowerCase().includes('9er') ||
    String(s.label || '').toLowerCase().includes('kranz')
  ));

  return found ? found.key : null;
}

function openKranzModal() {
  const key = getKranzStrafeKey();

  if (!key) {
    showToast('Bitte zuerst eine Strafe "9er/Kranz" anlegen', 'error');
    return;
  }

  const list = document.getElementById('kranz-person-list');
  list.innerHTML = '';

  const presentPeople = persons
    .filter(p => p.present && !p.left && !p.inactive && !p.isDrinksOnly)
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));

  if (!presentPeople.length) {
    list.innerHTML = '<div style="color:var(--muted);font-size:0.85rem;">Niemand anwesend</div>';
    return;
  }

  presentPeople.forEach(p => {
    const btn = document.createElement('button');
    btn.className = 'team-btn';
    btn.textContent = p.name;
    btn.onclick = () => confirmKranzThrow(p.name);
    list.appendChild(btn);
  });

  document.getElementById('kranz-modal').classList.remove('hidden');
}

function closeKranzModal() {
  document.getElementById('kranz-modal').classList.add('hidden');
}

async function confirmKranzThrow(winnerName) {
  const key = getKranzStrafeKey();

  if (!key) {
    showToast(
      'Strafe 9er/Kranz nicht gefunden',
      'error'
    );
    return;
  }

  const punishedNames = persons
    .filter(p =>
      p.present &&
      !p.left && !p.inactive && !p.isDrinksOnly &&
      p.name !== winnerName
    )
    .map(p => p.name);

  const changes = punishedNames.map(name => ({
    personName: name,
    category: 'strafen',
    key,
    delta: 1
  }));

  const success =
    await changeMultipleSyncedPersonCounters(
      changes,
      `🎯 ${winnerName} bekommt nichts, alle anderen +1`
    );

  if (!success) return;

  addPenaltyStatsEntry(
    'Kranz',
    winnerName,
    punishedNames,true
  );

  closeKranzModal();

  persistState();
}
    
function openFreeStrafeModal() {
  const select = document.getElementById('free-strafe-person-select');
  const reason = document.getElementById('free-strafe-reason');
  const amount = document.getElementById('free-strafe-amount');

  if (!select) return;

  const presentPeople = persons
    .filter(p => p.present && !p.left && !p.inactive && !p.isDrinksOnly)
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));

  select.innerHTML = '<option value="">Bitte Person wählen</option>';

  presentPeople.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.name;
    opt.textContent = p.name;
    select.appendChild(opt);
  });

  if (reason) reason.value = '';
  if (amount) amount.value = '';

  document.getElementById('free-strafe-modal').classList.remove('hidden');
}

function closeFreeStrafeModal() {
  document.getElementById('free-strafe-modal').classList.add('hidden');
}

async function confirmFreeStrafe() {
  const personName =
    document
      .getElementById(
        'free-strafe-person-select'
      )
      ?.value || '';

  const reason =
    (
      document
        .getElementById(
          'free-strafe-reason'
        )
        ?.value || ''
    ).trim();

  const amount =
    Math.max(
      0,
      Math.round(
        (
          parseFloat(
            String(
              document
                .getElementById(
                  'free-strafe-amount'
                )
                ?.value || '0'
            ).replace(',', '.')
          ) || 0
        ) * 100
      ) / 100
    );

  const onTop =
    !!document
      .getElementById(
        'free-strafe-ontop-check'
      )
      ?.checked;

  if (!personName) {
    showToast(
      'Bitte Person auswählen',
      'error'
    );
    return;
  }

  if (!reason) {
    showToast(
      'Bitte Grund eingeben',
      'error'
    );
    return;
  }

  if (amount <= 0) {
    showToast(
      'Bitte Betrag eingeben',
      'error'
    );
    return;
  }

  const person =
    persons.find(
      item =>
        item.name === personName
    );

  if (!person) {
    showToast(
      'Person nicht gefunden',
      'error'
    );
    return;
  }

  if (
    !ACTIVE_CLUB ||
    !navigator.onLine ||
    !window.firestoreApi ||
    typeof window.firestoreApi
      .addLivePersonFreeStrafe !==
      'function'
  ) {
    showToast(
      '❌ Live-Synchronisation nicht verfügbar',
      'error'
    );
    return;
  }

  const createdAt =
    new Date().toISOString();

  const id =
    'free_' +
    Date.now() +
    '_' +
    Math.random()
      .toString(36)
      .slice(2);

  const freeEntry = {
    id,
    reason,
    amount,
    onTop,
    createdAt
  };

  const historyEntry = {
    id,
    type: 'free',
    person: personName,
    reason,
    amount,
    onTop,
    createdAt
  };

  try {
    const clubId =
      getClubFirestoreId(
        ACTIVE_CLUB
      );

    const result =
      await window.firestoreApi
        .addLivePersonFreeStrafe(
          clubId,
          personName,
          freeEntry
        );

    person.freeStrafen =
      Array.isArray(
        result?.freeStrafen
      )
        ? result.freeStrafen.map(
            entry => ({
              ...entry
            })
          )
        : [
            ...(
              person.freeStrafen ||
              []
            ),
            freeEntry
          ];

    if (
      !Array.isArray(
        strafenHistory
      )
    ) {
      strafenHistory = [];
    }

    if (
      !strafenHistory.some(
        entry =>
          entry.id === id
      )
    ) {
      strafenHistory.unshift(
        historyEntry
      );
    }

    closeFreeStrafeModal();
    renderAll();
    persistState();

    showToast(
      `💸 ${euros(amount)} für ${personName} gebucht`,
      'success'
    );
  } catch (error) {
    console.error(
      'Freier Strafbetrag konnte nicht synchronisiert werden:',
      error
    );

    showToast(
      '❌ Freier Betrag konnte nicht gespeichert werden',
      'error'
    );
  }
}

function parseMoneyInput(value) {
  return Math.max(
    0,
    Math.round(
      (
        parseFloat(
          String(value || '0')
            .replace(',', '.')
        ) || 0
      ) * 100
    ) / 100
  );
}

function updateMonatsbeitragInput() {
  const input =
    document.getElementById(
      'monatsbeitrag-input'
    );

  if (
    input &&
    document.activeElement !== input
  ) {
    input.value =
      Number(
        monatsbeitrag || 0
      ).toFixed(2);
  }
}

function previewMonatsbeitrag() {
  const input =
    document.getElementById(
      'monatsbeitrag-input'
    );

  monatsbeitrag =
    parseMoneyInput(
      input?.value
    );
}

function saveMonatsbeitrag() {
  const input =
    document.getElementById(
      'monatsbeitrag-input'
    );

  monatsbeitrag =
    parseMoneyInput(
      input?.value
    );

  updateMonatsbeitragInput();
  persistState();

  showToast(
    `✅ Monatsbeitrag gespeichert: ${euros(monatsbeitrag)}`,
    'success'
  );
}

function addPenaltyStatsEntry(type, throwerName, punishedNames, eveningCounterManual=false) {
  if (!Array.isArray(penaltyStatsLog)) penaltyStatsLog = [];
  // Altbestand ohne Startzeit: ab dem ersten neuen Treffer sauber abgrenzen.
  // Keine Zähler zurücksetzen und keinen neuen Kegelabend auslösen.
  if (!currentEveningStartedAt) currentEveningStartedAt = new Date().toISOString();

  const now = new Date();

  const entry={
    id: 'penalty_' + Date.now() + '_' + Math.random().toString(36).slice(2),
    type,
    ...(eveningCounterManual?{eveningCounterManual:true}:{}),
    thrower: throwerName,
    // Die Abendkennung ist unabhängig vom Kalenderdatum. Auch mehrere Abende
    // am gleichen Tag dürfen sich nicht gegenseitig beeinflussen.
    eveningStartedAt: currentEveningStartedAt || null,
    punished: punishedNames || [],
    club: ACTIVE_CLUB || '',
    createdAt: now.toISOString(),
    eventDate: now.toISOString().slice(0, 10)
  };
  penaltyStatsLog.unshift(entry);return entry;
}
    
async function deleteFreeStrafe(
  personName,
  freeId
) {
  const person =
    persons.find(
      item =>
        item.name === personName
    );

  if (
    !person ||
    !Array.isArray(
      person.freeStrafen
    )
  ) {
    return;
  }

  const item =
    person.freeStrafen.find(
      entry =>
        entry.id === freeId
    );

  if (!item) {
    return;
  }

  if (
    !confirm(
      `Freien Betrag "${
        item.reason ||
        'Ohne Grund'
      }" wirklich löschen?`
    )
  ) {
    return;
  }

  if (
    !ACTIVE_CLUB ||
    !navigator.onLine ||
    !window.firestoreApi ||
    typeof window.firestoreApi
      .deleteLivePersonFreeStrafe !==
      'function'
  ) {
    showToast(
      '❌ Live-Synchronisation nicht verfügbar',
      'error'
    );
    return;
  }

  try {
    const clubId =
      getClubFirestoreId(
        ACTIVE_CLUB
      );

    const result =
      await window.firestoreApi
        .deleteLivePersonFreeStrafe(
          clubId,
          personName,
          freeId
        );

    person.freeStrafen =
      Array.isArray(
        result?.freeStrafen
      )
        ? result.freeStrafen.map(
            entry => ({
              ...entry
            })
          )
        : person.freeStrafen.filter(
            entry =>
              entry.id !== freeId
          );

    if (
      Array.isArray(
        strafenHistory
      )
    ) {
      strafenHistory =
        strafenHistory.filter(
          entry =>
            entry.id !== freeId
        );
    }

    renderAll();
    persistState();

    showToast(
      '🗑️ Freier Betrag live gelöscht',
      'success'
    );
  } catch (error) {
    console.error(
      'Freier Strafbetrag konnte nicht gelöscht werden:',
      error
    );

    showToast(
      '❌ Freier Betrag konnte nicht gelöscht werden',
      'error'
    );
  }
}

function makeStrafeKey(label) {
  const key = label.toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  return key || ('strafe_' + Date.now());
}

function calcFreeStrafenTotal(p) {
  return (p.freeStrafen || []).reduce((sum, item) => {
    return sum + (parseFloat(item.amount || 0) || 0);
  }, 0);
}

function calcTannenbaumChargesTotal(p) {
  return (p.tannenbaumCharges || []).reduce((sum, item) => {
    return sum + (parseFloat(item.amount || 0) || 0);
  }, 0);
}

function calcStrafenTotal(p) {
  if (!p.strafen) p.strafen = {};

  const normalTotal = STRAFEN.reduce((sum, s) => {
    return sum + ((p.strafen[s.key] || 0) * (strafPrices[s.key] || 0));
  }, 0);

  return normalTotal + calcFreeStrafenTotal(p) + calcTannenbaumChargesTotal(p);
}

// Only new, freely configured items carry a booking target. Never infer one for old records.
function isCustomPenalty(item) {
  return item?.bookingTarget === 'self' || item?.bookingTarget === 'others';
}

function renderStrafen() {
  // Beim Rendern keine Live-Daten erneut einspielen: sonst wird der gerade
  // bestaetigte Anwesenheitsstatus durch den alten Cache ueberschrieben.
  const header = document.getElementById('strafen-header');
  const body = document.getElementById('strafen-body');
  if (!header || !body) return;

  const visibleStrafen = getVisibleStrafen();
  const quickColumns = new Set(visibleStrafen.filter(item =>
    item.bookingTarget ? item.fastButton === true : window.KCPenaltyCategories?.type(item)
  ));
  const quickCount = quickColumns.size;
  const table=header.closest('table');
  if(table)table.style.minWidth=(150+quickCount*76+(visibleStrafen.length-quickCount)*96+130+90)+'px';

  const present = persons
    .filter(p => p.present && !p.inactive && !p.isDrinksOnly)
    .sort((a, b) => {
      if (a.isGuest !== b.isGuest) return a.isGuest ? 1 : -1;
      return a.name.localeCompare(b.name, 'de');
    });

  const hasExtraPenaltyColumn = present.some(p => getPersonPenaltyExtraLines(p).length > 0);
  if(table&&hasExtraPenaltyColumn)table.style.minWidth=(parseFloat(table.style.minWidth)+110)+'px';

  let headerHtml = '<th class="sticky-col name-col">Name</th>';
  headerHtml += visibleStrafen.map(s => {
    const column = quickColumns.has(s) ? 'quick-penalty-column' : 'manual-penalty-column';
    const target = s.bookingTarget === 'others' ? '<small class="penalty-target">Alle anderen</small>' : '';
    return `<th class="drink-col ${column}">${escapeCashText(s.label)}${target}</th>`;
  }).join('');
  headerHtml += '<th class="drink-col">Freie Beträge</th>';

  if (hasExtraPenaltyColumn) {
    headerHtml += '<th class="drink-col">Extras</th>';
  }

  headerHtml += '<th class="sum-col">Gesamt</th>';
  header.innerHTML = headerHtml;

  const totalCols = 1 + visibleStrafen.length + 2 + (hasExtraPenaltyColumn ? 1 : 0);
  body.innerHTML = '';

  if (!present.length) {
    body.innerHTML = `
      <tr>
        <td colspan="${totalCols}" style="text-align:center;padding:24px;color:var(--muted)">
          Niemand anwesend
        </td>
      </tr>
    `;
    return;
  }

  present.forEach((p, rowIndex) => {
    if (!p.strafen) p.strafen = {};
    if (!Array.isArray(p.freeStrafen)) p.freeStrafen = [];
    if (!Array.isArray(p.tannenbaumCharges)) p.tannenbaumCharges = [];

    const tr = document.createElement('tr');
    tr.className = rowIndex % 2 === 1 ? 'alt-row' : '';

    const manualFree = [...p.freeStrafen.map(x=>({...x,onTop:typeof gameFineOnTop==='function'?gameFineOnTop(x):!!x.onTop})),...getMissingGameCharges(p)];

    const freeNormalTotal = manualFree
      .filter(item => !item.onTop)
      .reduce((sum, item) => sum + (parseFloat(item.amount || 0) || 0), 0);

    const freeOnTopTotal = manualFree
      .filter(item => item.onTop)
      .reduce((sum, item) => sum + (parseFloat(item.amount || 0) || 0), 0);

    const freeDetails=window.KCGameResults?.moneyMarkup(p,manualFree,typeof individualGameLedger==='undefined'?[]:individualGameLedger,strafenHistory,currentEveningStartedAt)||'';

    const freeDisplayTotal = window.KCGameFinePolicy?.tableAmounts?KCGameFinePolicy.tableAmounts(p,{strafenHistory,individualGameLedger,currentEveningStartedAt,gameFineSettings}).freeCents/100:freeNormalTotal + freeOnTopTotal;
    const extraLines = getPersonPenaltyExtraLines(p);

const avatarHtml =
  getAvatarHtml(p.name)
    .replace(
      /class="person-avatar[^"]*"/,
      'class="table-avatar"'
    );

        let html = `
          <td class="sticky-col">
            <div class="person-cell">
              <div class="table-person-inline">
                <div class="gosse-king-wrap ${
                  isGosseKing(p.name)
                    ? 'is-king'
                    : ''
                }">
                  ${avatarHtml}
                </div>

                <div style="min-width:0;">
                  <span class="pname">
                    ${p.name}
                  </span>

                  ${
                    p.isGuest
                      ? '<span class="prole">Gastkegler</span>'
                      : ''
                  }

                  <span class="ptisch">
                    ${
                      p.tisch
                        ? `
                          ${getGroupColorEmoji(p.tisch)}
                          ${stripLeadingTeamEmoji(
                            getGroupLabel(p.tisch)
                          )}
                        `
                        : '⚪ Kein Team'
                    }
                  </span>

                  ${renderBoughtThrowsDots(p)}
                </div>
              </div>
            </div>
          </td>
        `;

    visibleStrafen.forEach(s => {
      const v = p.strafen[s.key] || 0;

      html += `
        <td class="${quickColumns.has(s)?'quick-penalty-column':'manual-penalty-column'}">
          <div class="counter">
            <button
              type="button"
              class="counter-btn minus"
              onclick="changeStrafe('${escapeForJs(p.name)}','${escapeForJs(s.key)}',-1)"
            >−</button>

            <span class="counter-val">${v}</span>

            ${quickColumns.has(s)?'':`<button
              type="button"
              class="counter-btn plus"
              onclick="changeStrafe('${escapeForJs(p.name)}','${escapeForJs(s.key)}',1)"
            >+</button>`}
          </div>
        </td>
      `;
    });

    html += `
      <td class="total-cell">
        ${
          (freeDisplayTotal !== 0 || freeDetails)
            ? `
              ${freeDisplayTotal>=0?'+':''}${euros(freeDisplayTotal)}
              <div class="penalty-free-details">
                ${freeDetails}
              </div>
            `
            : '—'
        }
      </td>
    `;

    if (hasExtraPenaltyColumn) {
      html += `
        <td class="total-cell strafen-extra-cell">
          ${
            extraLines.length
              ? `
                <div class="strafen-extra-lines">
                  ${extraLines.join('<br>')}
                </div>
              `
              : '—'
          }
        </td>
      `;
    }

    html += `
      <td class="total-cell">
        ${euros(calcPersonStrafenTotalCapped(p))}
      </td>
    `;

    tr.innerHTML = html;
    body.appendChild(tr);
  });
}

function renderStrafenHistory() {
  const el = document.getElementById('strafen-history-list');
  if (!el) return;

  if (!Array.isArray(strafenHistory) || !strafenHistory.length) {
    el.innerHTML = '<div style="color:var(--muted);font-size:0.85rem;text-align:center;padding:20px">Noch keine Straf-Historie vorhanden</div>';
    return;
  }

  el.innerHTML = strafenHistory.map(entry=>typeof gameFineHistoryEntry==='function'?gameFineHistoryEntry(entry):entry).slice().sort((a,b)=>(Date.parse(a.createdAt||a.date)||0)-(Date.parse(b.createdAt||b.date)||0)).map(entry => {
    const position=window.KCGameResults?.number(strafenHistory,entry)||0,prefix=position?position+'. ':'';
    const result=window.KCGameResults?.markup(entry,position);if(result!==null&&result!==undefined)return result;
    if (entry.type === 'tannenbaum') {
      const assigned = (entry.assignedTo || [])
        .map(x => `${x.name} (${x.team === 'T1' ? 'Wand' : 'TV'}): ${euros(x.amount)}`)
        .join('<br>');

      const openT1 = (entry.openNumbers?.T1 || [])
        .map(x => `${x.count}× ${x.number} = ${euros(x.amount)}`)
        .join('<br>') || '—';

      const openT2 = (entry.openNumbers?.T2 || [])
        .map(x => `${x.count}× ${x.number} = ${euros(x.amount)}`)
        .join('<br>') || '—';

      return `
        <div class="spiel-card">
          <div class="spiel-info">
            <div class="spiel-verlierer round">${prefix}🌲 Tannenbaum abgeschlossen</div>
            <div class="spiel-detail">${entry.createdAt ? formatDateTime(entry.createdAt) : ''}</div>
            <div class="spiel-detail"><strong>Wand:</strong> ${euros(entry.totals?.T1 || 0)}</div>
            <div class="spiel-detail"><strong>TV:</strong> ${euros(entry.totals?.T2 || 0)}</div>
            <div class="spiel-detail"><strong>Offene Zahlen Wand:</strong><br>${openT1}</div>
            <div class="spiel-detail"><strong>Offene Zahlen TV:</strong><br>${openT2}</div>
            <div class="spiel-detail"><strong>Zugeordnet:</strong><br>${assigned || '—'}</div>
          </div>

          <button class="del-spiel-btn" onclick="deleteStrafenHistoryEntry('${escapeForJs(entry.id)}')">✕</button>
        </div>
      `;
    }

    if (entry.type === 'free') {
      return `
        <div class="spiel-card">
          <div class="spiel-info">
            <div class="spiel-verlierer round">${prefix}💸 Freier Betrag</div>
            <div class="spiel-detail">${entry.createdAt ? formatDateTime(entry.createdAt) : ''}</div>
            <div class="spiel-detail"><strong>Person:</strong> ${entry.person || '—'}</div>
            <div class="spiel-detail"><strong>Grund:</strong> ${entry.reason || '—'}</div>
            <div class="spiel-detail">
              <strong>Betrag:</strong> ${euros(entry.amount || 0)}
              ${entry.onTop ? ' · On Top' : ''}
            </div>
          </div>

          <div>
            <div class="spiel-betrag round">${euros(entry.amount || 0)}</div>
          </div>

          <button class="del-spiel-btn" onclick="deleteStrafenHistoryEntry('${escapeForJs(entry.id)}')">✕</button>
        </div>
      `;
    }

    if (entry.type === 'lotterie') {
      const assigned = (entry.assignedTo || [])
        .map(x => `${x.name}: ${euros(x.amount)}${x.onTop ? ' · On Top' : ''}`)
        .join('<br>');

      return `
        <div class="spiel-card">
          <div class="spiel-info">
            <div class="spiel-verlierer round">${prefix}🎰 Lotterie abgeschlossen</div>
            <div class="spiel-detail">${entry.createdAt ? formatDateTime(entry.createdAt) : ''}</div>
            <div class="spiel-detail"><strong>Gebucht:</strong><br>${assigned || '—'}</div>
          </div>

          <button class="del-spiel-btn" onclick="deleteStrafenHistoryEntry('${escapeForJs(entry.id)}')">✕</button>
        </div>
      `;
    }

    if (entry.type === 'tiberius') {
      const assigned = (entry.assignedTo || [])
        .map(x => `${x.name}: ${euros(x.amount)}${x.onTop ? ' · On Top' : ''}`)
        .join('<br>');

      return `
        <div class="spiel-card">
          <div class="spiel-info">
            <div class="spiel-verlierer round">${prefix}🏛️ Tiberius abgeschlossen</div>
            <div class="spiel-detail">${entry.createdAt ? formatDateTime(entry.createdAt) : ''}</div>
            <div class="spiel-detail"><strong>Gebucht:</strong><br>${assigned || '—'}</div>
          </div>

          <button class="del-spiel-btn" onclick="deleteStrafenHistoryEntry('${escapeForJs(entry.id)}')">✕</button>
        </div>
      `;
    }

    return '';
  }).join('');
}
        
// Abgeschlossene Spiele können in der Historie stehen, ohne dass ihre
// Einzelbuchungen in freeStrafen synchronisiert wurden.
function getMissingGameCharges(p) {
  const result = typeof window!=='undefined'&&window.KCGameFinePolicy?window.KCGameFinePolicy.legacyMissing(p,{strafenHistory,gameFineSettings:typeof gameFineSettings==='undefined'?{}:gameFineSettings}).map(x=>({...x,amount:x.amountCents/100})):[];
  let hurdleCents=0,hurdleSummary=null;
  for(const charge of typeof individualGameLedger==='undefined'?[]:individualGameLedger){
    if(String(charge.personName||'').trim().toLocaleLowerCase('de')!==String(p.name||'').trim().toLocaleLowerCase('de')||charge.eveningStartedAt!==currentEveningStartedAt)continue;
    if(/^Hindernislauf(?:\s|·|$)/.test(String(charge.reason||''))){
      hurdleCents+=charge.amountCents;
      if(!hurdleSummary){hurdleSummary={amount:0,reason:'Hindernislauf',onTop:typeof gameFineOnTop==='function'?gameFineOnTop(charge,'hindernis'):charge.onTop===true,individualChargeId:'hindernis-summary'};result.push(hurdleSummary);}
      hurdleSummary.amount=hurdleCents/100;
    }else result.push({amount:charge.amountCents/100,reason:charge.reason,onTop:typeof gameFineOnTop==='function'?gameFineOnTop(charge):charge.onTop===true,individualChargeId:charge.id});
  }
  return result;
}

function calcNormalStrafenRaw(p) {
  if (!p.strafen) p.strafen = {};
  if (!Array.isArray(p.freeStrafen)) p.freeStrafen = [];

  const counted = STRAFEN.reduce((sum, s) => {
    return sum + ((p.strafen[s.key] || 0) * (strafPrices[s.key] || 0));
  }, 0);

    const lateKey = getLateStrafeKey();
    const earlyKey = getEarlyLeaveStrafeKey();

    const lateAmount = lateKey
      ? calcLateCount(p) * (strafPrices[lateKey] || 0)
      : 0;

    const earlyAmount = earlyKey
      ? calcLeftEarlyCount(p) * (strafPrices[earlyKey] || 0)
      : 0;

  const freeNormal = p.freeStrafen
    .filter(x => !(typeof gameFineOnTop==='function'?gameFineOnTop(x):x.onTop))
    .reduce((sum, x) => sum + (parseFloat(x.amount || 0) || 0), 0);

  const tannenbaum = getPersonTannenbaumTotal(p) || 0;

return counted + lateAmount + earlyAmount + freeNormal + tannenbaum + getMissingGameCharges(p).filter(x => !x.onTop).reduce((sum, x) => sum + x.amount, 0) - (typeof gameFineTransfer==='function'?gameFineTransfer(p):0);
}

// Sonderstrafe fuer den/die Gossenkoenig(e), nur einmal je Abrechnung.
function getGosseKingBonus(p) {
  if (!p || !p.present || !getGosseKings().includes(p.name)) return 0;
  // Eine bereits explizit erfasste Gossenkoenig-Strafe nicht erneut buchen.
  if ((p.freeStrafen || []).some(x => /gossen(könig|koenig)/i.test(String(x.reason || '')))) return 0;
  return 3;
}

function calcOnTopStrafenTotal(p) {
  if (!Array.isArray(p.freeStrafen)) p.freeStrafen = [];

  return [...p.freeStrafen.map(x=>({...x,onTop:typeof gameFineOnTop==='function'?gameFineOnTop(x):!!x.onTop})),...(p.tannenbaumCharges||[]).map(x=>({...x,onTop:typeof gameFineOnTop==='function'?gameFineOnTop(x,'tannenbaum'):!!x.onTop})), ...getMissingGameCharges(p)]
    .filter(x => x.onTop)
    .reduce((sum, x) => sum + (parseFloat(x.amount || 0) || 0), 0) + (typeof gameFineTransfer==='function'?gameFineTransfer(p):0);
}

function calcPersonStrafenTotalCapped(p) {
  const normal = Math.min(calcNormalStrafenRaw(p), STRAFEN_LIMIT);
  const onTop = calcOnTopStrafenTotal(p);
  return normal + onTop + getGosseKingBonus(p);
}

function calcHighestPresentStrafenTotal() {
  const present = persons.filter(p => p.present && !p.inactive && !p.isDrinksOnly);
  if (!present.length) return 0;

  return Math.max(...present.map(p => calcPersonStrafenTotalCapped(p)));
}

function calcAbsentStrafenTotal() {
  const highest = calcHighestPresentStrafenTotal();
  if (highest <= 0) return 0;

  return persons
    .filter(p => !p.present && !p.isGuest && !p.inactive && !p.isDrinksOnly)
    .reduce((sum) => sum + highest + ABSENT_STRAFE_EXTRA, 0);
}

function calcAllStrafenTotal() {
  const presentTotal = persons
    .filter(p => p.present && !p.inactive && !p.isDrinksOnly)
    .reduce((sum, p) => sum + calcPersonStrafenTotalCapped(p), 0);

  return presentTotal + calcAbsentStrafenTotal();
}
    
function renderPenaltyShortcuts() {
  const bar = document.querySelector('.quick-penalty-bar');
  if (!bar) return;
  for (const button of bar.querySelectorAll('[data-penalty-key]')) button.remove();
  for (const item of STRAFEN) {
    if (!isCustomPenalty(item) || !item.fastButton) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.penaltyKey = item.key;
    button.textContent = item.label;
    button.onclick = () => openPenaltyQuick('custom', item.key);
    bar.appendChild(button);
  }
}

function renderStrafpreisEditor() {
  renderPenaltyShortcuts();
  const ed = document.getElementById('strafpreise-editor');
  if (!ed) return;

  ed.innerHTML = '';

  STRAFEN.forEach(s => {
    const c = document.createElement('div');
    const custom = isCustomPenalty(s);
    c.className = custom ? 'price-edit-card custom-penalty-settings' : 'price-edit-card';
    c.innerHTML = `
      <label for="straf-price-input-${s.key}">${escapeCashText(s.label)}</label>
      <div style="display:flex;align-items:center;gap:8px;">
        <input type="number" step="${custom ? '0.01' : '0.10'}" min="0" class="price-input" id="straf-price-input-${s.key}" value="${(strafPrices[s.key] || 0).toFixed(2)}" placeholder="0.00">
        <button class="delete-drink-btn" onclick="deleteStrafe('${escapeForJs(s.key)}')" title="Strafe löschen">✕</button>
      </div>
    `;
    if (custom) {
      c.insertAdjacentHTML('beforeend', `
        <select class="modal-select" id="straf-target-${s.key}" aria-label="Wer zahlt bei ${escapeCashText(s.label)}?">
          <option value="self" ${s.bookingTarget === 'self' ? 'selected' : ''}>Spieler selbst</option>
          <option value="others" ${s.bookingTarget === 'others' ? 'selected' : ''}>Alle anderen</option>
        </select>
        <label class="penalty-fast-toggle"><input type="checkbox" id="straf-fast-${s.key}"> Fastbutton oben</label>
      `);
      c.querySelector('input[type=checkbox]').checked = s.fastButton === true;
    }
    ed.appendChild(c);
  });
}
    
async function deleteStrafenHistoryEntry(id) {
  if (!Array.isArray(strafenHistory)) {
    strafenHistory = [];
  }

  const entry =
    strafenHistory.find(item =>
      item.id === id
    ) ||
    lotterieState?.history?.find(item =>
      item.id === id
    ) ||
    tiberiusState?.history?.find(item =>
      item.id === id
    );

  if (!entry) {
    return;
  }

  if (
    !confirm(
      'Diesen Historien-Eintrag wirklich löschen?'
    )
  ) {
    return;
  }

  if (
    entry.type === 'free'
  ) {
    const person =
      persons.find(item =>
        item.name === entry.person
      );

    if (!person) {
      showToast(
        'Person zum Historieneintrag nicht gefunden',
        'error'
      );
      return;
    }

    if (
      !ACTIVE_CLUB ||
      !navigator.onLine ||
      !window.firestoreApi ||
      typeof window.firestoreApi
        .deleteLivePersonFreeStrafe !==
        'function'
    ) {
      showToast(
        '❌ Live-Synchronisation nicht verfügbar',
        'error'
      );
      return;
    }

    try {
      const clubId =
        getClubFirestoreId(
          ACTIVE_CLUB
        );

      const result =
        await window.firestoreApi
          .deleteLivePersonFreeStrafe(
            clubId,
            person.name,
            id
          );

      person.freeStrafen =
        Array.isArray(
          result?.freeStrafen
        )
          ? result.freeStrafen.map(
              item => ({
                ...item
              })
            )
          : (
              person.freeStrafen ||
              []
            ).filter(
              item =>
                item.id !== id
            );
    } catch (error) {
      console.error(
        'Historien-Strafe konnte nicht live gelöscht werden:',
        error
      );

      showToast(
        '❌ Betrag konnte nicht gelöscht werden',
        'error'
      );
      return;
    }
  }

  if (
    entry.type === 'lotterie' ||
    entry.type === 'tiberius'
  ) {
    const assignedEntries =
      Array.isArray(
        entry.assignedTo
      )
        ? entry.assignedTo
        : [];

    if (
      !ACTIVE_CLUB ||
      !navigator.onLine ||
      !window.firestoreApi ||
      typeof window.firestoreApi
        .deleteLivePersonFreeStrafe !==
        'function'
    ) {
      showToast(
        '❌ Live-Synchronisation nicht verfügbar',
        'error'
      );
      return;
    }

    const clubId =
      getClubFirestoreId(
        ACTIVE_CLUB
      );

    try {
      await Promise.all(
        assignedEntries
          .filter(item =>
            item?.name &&
            item?.id
          )
          .map(item =>
            window.firestoreApi
              .deleteLivePersonFreeStrafe(
                clubId,
                item.name,
                item.id
              )
          )
      );

      assignedEntries.forEach(item => {
        const person =
          persons.find(personItem =>
            personItem.name ===
            item.name
          );

        if (!person) {
          return;
        }

        person.freeStrafen =
          (
            person.freeStrafen ||
            []
          ).filter(
            freeEntry =>
              freeEntry.id !==
              item.id
          );
      });
    } catch (error) {
      console.error(
        'Spielstrafen konnten nicht live gelöscht werden:',
        error
      );

      showToast(
        '❌ Gebuchte Beträge konnten nicht gelöscht werden',
        'error'
      );
      return;
    }
  }

  if (
    entry.type === 'tannenbaum'
  ) {
    persons.forEach(person => {
      if (
        Array.isArray(
          person.tannenbaumCharges
        )
      ) {
        person.tannenbaumCharges =
          person.tannenbaumCharges.filter(
            item =>
              item.id !== id
          );
      }
    });
  }

  strafenHistory =
    strafenHistory.filter(
      item =>
        item.id !== id
    );

  if (
    lotterieState &&
    Array.isArray(
      lotterieState.history
    )
  ) {
    lotterieState.history =
      lotterieState.history.filter(
        item =>
          item.id !== id
      );
  }

  if (
    tiberiusState &&
    Array.isArray(
      tiberiusState.history
    )
  ) {
    tiberiusState.history =
      tiberiusState.history.filter(
        item =>
          item.id !== id
      );
  }

  renderAll();
  persistState();

  showToast(
    '🗑️ Historien-Eintrag gelöscht',
    'success'
  );
}

function getGosseKings() {
  const gosseKey = getGosseStrafeKey();
  if (!gosseKey) return [];

  const candidates = persons
    .filter(p => p.present && !p.inactive && !p.isDrinksOnly)
    .map(p => ({
      name: p.name,
      count: (p.strafen && p.strafen[gosseKey]) || 0
    }));

  const max = Math.max(0, ...candidates.map(x => x.count));

  if (max <= 0) return [];

  return candidates
    .filter(x => x.count === max)
    .map(x => x.name);
}

function getFirstLoserStrafeKey() {
  const found = STRAFEN.find(s => {
    const label = String(
      s.label || ''
    )
      .trim()
      .toLowerCase();

    return (
      label === '1. verlierer' ||
      label === '1 verlierer' ||
      label.includes('erster verlierer')
    );
  });

  return found ? found.key : null;
}

function isGosseKing(personName) {
  return getGosseKings().includes(personName);
}

function customPenaltyPrice(input) {
  const value = String(input.value).trim().replace(',', '.') || '0';
  if (input.validity?.badInput || !/^(?:\d+|\d*\.\d{1,2})$/.test(value) || !Number.isSafeInteger(Math.round(Number(value)*100))) {
    showToast('Bitte einen gültigen Preis mit höchstens zwei Nachkommastellen eingeben', 'error');
    input.focus();
    return null;
  }
  return Number(value);
}

function saveStrafPrices() {
  const updates = [];
  for (const item of STRAFEN) {
    const input = document.getElementById('straf-price-input-' + item.key);
    if (!input) continue;
    const custom = isCustomPenalty(item);
    const price = custom ? customPenaltyPrice(input) : parseFloat(String(input.value).replace(',', '.')) || 0;
    if (price === null) return;
    const target = document.getElementById('straf-target-' + item.key);
    const fast = document.getElementById('straf-fast-' + item.key);
    updates.push({item, price, options: custom && target && fast
      ? {bookingTarget: target.value === 'others' ? 'others' : 'self', fastButton: fast.checked === true}
      : null});
  }
  for (const {item, price, options} of updates) {
    if (price !== Number((strafPrices[item.key] || 0).toFixed(2))) strafPrices[item.key] = price;
    if (options) Object.assign(item, options);
  }
  renderPenaltyShortcuts();
  renderStrafen();
  persistState();
  showToast('✅ Strafpreise gespeichert!', 'success');
}

// Keep the original setup path for built-in game and time penalties.
// Their names also drive automatic charges, counters and the fixed buttons.
function updateNewPenaltyOptions() {
  const label = document.getElementById('new-strafe-name').value.trim();
  const name = label.toLocaleLowerCase('de').replace(/\s+/g, ' ');
  const builtIn = window.KCPenaltyCategories?.type({label});
  const fixed = !!window.KCPenaltyCategories?.labels[builtIn] ||
    /^(gosse|pudel|9er|neuner|kranz|durchgeworfen|durchwurf)( *[+/&-] *(9er|kranz|durchgeworfen))*$/.test(name) ||
    /^(versp(ä|ae)t(et|ung)|zu fr(ü|ue)h( weg| gegangen| gehen)?)$/.test(name) ||
    /erster verlierer|^[123][. ]*verlierer/.test(name);
  const target = document.getElementById('new-strafe-target');
  const fast = document.getElementById('new-strafe-fast');
  const hint = document.getElementById('new-strafe-hint');
  target.disabled = fast.disabled = fixed;
  if (fixed) fast.checked = false;
  hint.hidden = !fixed;
  hint.textContent = fixed ? 'Dieser Name gehört zu einer festen Regel. Die App verwendet dafür die bisherige Buchung. Für eine eigene Strafe bitte einen anderen Namen wählen.' : '';
  return fixed;
}

function addStrafe() {
  const nameInput = document.getElementById('new-strafe-name');
  const priceInput = document.getElementById('new-strafe-price');

  const name = (nameInput?.value || '').trim();
  const target = document.getElementById('new-strafe-target');
  const fast = document.getElementById('new-strafe-fast');

  if (!name) {
    showToast('Bitte Strafnamen eingeben', 'error');
    return;
  }

  if (STRAFEN.find(s => s.label.toLowerCase() === name.toLowerCase())) {
    showToast('Strafe existiert bereits', 'error');
    return;
  }

  const price = customPenaltyPrice(priceInput);
  if (price === null) return;
  const fixed = updateNewPenaltyOptions();
  // Reusing a removed key could reconnect old counters to an unrelated new rule.
  let key = fixed ? makeStrafeKey(name) : 'penalty_' + crypto.randomUUID();
  while (STRAFEN.some(s => s.key === key) || Object.hasOwn(strafPrices, key) ||
         persons.some(p => Object.hasOwn(p.strafen || {}, key))) {
    key = 'penalty_' + crypto.randomUUID();
  }

  const item = {key, label: name};
  if (!fixed) {
    item.bookingTarget = target.value === 'others' ? 'others' : 'self';
    item.fastButton = fast.checked === true;
  }
  STRAFEN.push(item);
  strafPrices[key] = price;

  persons.forEach(p => {
    if (!p.strafen) p.strafen = {};
    p.strafen[key] = 0;
  });

  nameInput.value = '';
  priceInput.value = '';
  target.value = 'self';
  fast.checked = false;
  updateNewPenaltyOptions();

  renderAll();
  persistState();
  showToast('✅ Strafe hinzugefügt', 'success');
}

function deleteStrafe(key) {
  const strafe = STRAFEN.find(s => s.key === key);
  if (!strafe) return;

  const used = persons.some(p => p.strafen && (p.strafen[key] || 0) > 0);

  if (used) {
    showToast('Strafe kann nicht gelöscht werden, weil sie bereits gezählt wurde', 'error');
    return;
  }

  if (!confirm(`Strafe "${strafe.label}" wirklich löschen?`)) return;

  STRAFEN = STRAFEN.filter(s => s.key !== key);
  delete strafPrices[key];

  persons.forEach(p => {
    if (p.strafen && key in p.strafen) delete p.strafen[key];
  });

  renderAll();
  persistState();
  showToast('🗑️ Strafe gelöscht', 'success');
}
    
function queueAutoSave() {
  if(window.KCSharedSync){window.KCSharedSync.persist();return;}
  clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(async () => {
    saveClubSystem();
    await saveToFirestore(false);
  }, 200);
}
    
function getDrinksSnapshot() {
  recalcTeamExtras();

  const relevantPersons = persons.filter(p =>
    p.present ||
    p.left ||
    calcDrinksTotal(p) > 0 ||
    (p.teamExtra || 0) > 0 ||
    (p.roundExtra || 0) > 0 ||
    (p.rounds || []).length > 0
  );

  return {
    eveningStartedAt: currentEveningStartedAt||'',
    date: new Date().toISOString(),
    drinks: DRINKS.map(d => ({
      key: d.key,
      label: d.label,
      price: prices[d.key] || 0
    })),
    persons: relevantPersons.map(p => ({
      name: p.name,
      isGuest: !!p.isGuest,
      tisch: p.tisch || '',
      drinks: { ...p.drinks },
      drinksTotal: calcDrinksTotal(p),
      teamExtra: p.teamExtra || 0,
      roundExtra: p.roundExtra || 0,
      total: calcTotal(p),
      paid: p.paid || 0,
      left: !!p.left,
      leftAt: p.leftAt || '',
      rounds: Array.isArray(p.rounds) ? [...p.rounds] : []
    })),
    spiele: spiele.map(s => ({
      spieltyp: s.spieltyp || '',
      loser: s.loser || '',teamName:s.teamName||'',gameId:s.gameId||'',teamId:s.teamId||'',roundGiven:s.roundGiven===true,
      drinks: { ...(s.drinks || {}) },
      total: s.total || 0,
      proKopf: s.proKopf || 0,
      members: Array.isArray(s.members) ? [...s.members] : []
    }))
  };
}

function getPdfClubName() {
  return ACTIVE_CLUB || 'Kegelclub';
}

function getSafePdfClubName() {
  return getPdfClubName()
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_');
}
    
async function generateDrinksPDF(snapshot) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a3" });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  let y = 15;

  const formatEuro = v => (v || 0).toFixed(2).replace('.', ',') + ' €';
  const teamLabel = t => t === 'T1' ? 'Wand' : t === 'T2' ? 'TV' : t || '-';

  const usableWidth = pageWidth - margin * 2;
  const nameWidth = 45;
  const sumWidth = 29;
  const drinkCount = Math.max(1, (snapshot.drinks || []).length);
  const drinkWidth = (usableWidth - nameWidth - (5 * sumWidth)) / drinkCount;

  const headerHeight = 34;
  const rowBaseHeight = 8;

  function drawCell(x, yy, w, h, opts = {}) {
    const {
      left = true,
      right = true,
      top = false,
      bottom = false,
      thickTop = false,
      thickBottom = false,
      thickLeft = false,
      thickRight = false
    } = opts;

    if (left) {
      doc.setLineWidth(thickLeft ? 0.35 : 0.15);
      doc.line(x, yy, x, yy + h);
    }
    if (right) {
      doc.setLineWidth(thickRight ? 0.35 : 0.15);
      doc.line(x + w, yy, x + w, yy + h);
    }
    if (top) {
      doc.setLineWidth(thickTop ? 0.35 : 0.15);
      doc.line(x, yy, x + w, yy);
    }
    if (bottom) {
      doc.setLineWidth(thickBottom ? 0.35 : 0.03);
      doc.line(x, yy + h, x + w, yy + h);
    }
  }

  function textCenter(txt, x, top, w, h = null, opts = {}) {
    const yPos = h === null ? top : top + (h / 2) + 1.2;

    doc.text(String(txt), x + w / 2, yPos, {
      align: "center",
      ...opts
    });
  }

  function drawWrappedText(txt, x, yy, w, lineHeight = 3.4) {
    const lines = doc.splitTextToSize(String(txt || ''), w - 3);
    lines.slice(0, 4).forEach((line, idx) => {
      doc.text(line, x + w / 2, yy + idx * lineHeight, { align: "center" });
    });
  }

  function getDrinkPrice(d) {
    if (d.price !== undefined) return parseFloat(d.price) || 0;

    if (snapshot.drinkPrices && snapshot.drinkPrices[d.key] !== undefined) {
      return parseFloat(snapshot.drinkPrices[d.key]) || 0;
    }

    if (typeof prices !== 'undefined' && prices[d.key] !== undefined) {
      return parseFloat(prices[d.key]) || 0;
    }

    return 0;
  }

  function drawHeader() {
    let x = margin;
    const top = y;

    doc.setFontSize(8);

    drawCell(x, top, nameWidth, headerHeight, {
      top: true,
      bottom: true,
      thickTop: true,
      thickLeft: true
    });

    doc.text("Name", x + 2, top + headerHeight - 5);
    x += nameWidth;

    (snapshot.drinks || []).forEach(d => {
      const price = getDrinkPrice(d);

      drawCell(x, top, drinkWidth, headerHeight, {
        top: true,
        bottom: true,
        thickTop: true
      });

      doc.setFontSize(7);
      drawWrappedText(d.label, x, top + 6, drinkWidth);

      doc.setFontSize(6.5);
      textCenter(formatEuro(price), x, top + headerHeight - 4, drinkWidth);

      x += drinkWidth;
    });

    ["Getränke", "Strafen", "Runden", "Gesamt", "Bezahlt"].forEach((label, idx) => {
      drawCell(x, top, sumWidth, headerHeight, {
        top: true,
        bottom: true,
        thickTop: true,
        thickRight: idx === 4
      });

      doc.setFontSize(7.5);
      drawWrappedText(label, x, top + 13, sumWidth);
      x += sumWidth;
    });

    y += headerHeight;
  }

  function ensureSpace(needed) {
    if (y + needed > pageHeight - 15) {
      doc.addPage();
      y = 15;
      drawHeader();
    }
  }

  doc.setFontSize(18);
  doc.text(`${getPdfClubName()} - Getränkeabrechnung`, margin, y);

  y += 8;
  doc.setFontSize(10);
  doc.text(new Date(snapshot.date).toLocaleString('de-DE'), margin, y);

  y += 12;
  drawHeader();

  (snapshot.persons || []).forEach((p, personIndex) => {
    const isLast = personIndex === snapshot.persons.length - 1;

    const teamDetails = (snapshot.spiele || [])
      .filter(s => (s.members || []).includes(p.name))
      .map(s => `Spiel: ${s.spieltyp || 'Teamspiel'} (${s.teamName||teamLabel(s.loser)}) +${formatEuro(s.proKopf || 0)}`);

    const roundDetails = (p.rounds || [])
      .map(r => `Runde: ${r.reason || 'ohne Grund'} +${formatEuro(r.total || 0)}`);

    const detailLines = [...teamDetails, ...roundDetails];
    const rowHeight = rowBaseHeight + detailLines.length * 4;

    ensureSpace(rowHeight);

    let x = margin;
    const top = y;

    drawCell(x, top, nameWidth, rowHeight, {
      bottom: true,
      thickBottom: isLast,
      thickLeft: true
    });

    doc.setFontSize(7.6);
    doc.text(p.name, x + 2, top + 5, { maxWidth: nameWidth - 3 });

    if (detailLines.length) {
      doc.setFontSize(6.1);
      detailLines.forEach((line, idx) => {
        doc.text(line, x + 2, top + 9 + idx * 4, { maxWidth: nameWidth - 3 });
      });
    }

    x += nameWidth;

    (snapshot.drinks || []).forEach(d => {
      drawCell(x, top, drinkWidth, rowHeight, {
        bottom: true,
        thickBottom: isLast
      });

      doc.setFontSize(8);
      textCenter(
        (p.drinks && p.drinks[d.key]) || 0,
        x,
        top,
        drinkWidth,
        rowHeight
      );

      x += drinkWidth;
    });

    [
      formatEuro(p.drinksTotal),
      formatEuro(p.teamExtra),
      formatEuro(p.roundExtra),
      formatEuro(p.total),
      formatEuro(p.paid)
    ].forEach((value, idx) => {
      drawCell(x, top, sumWidth, rowHeight, {
        bottom: true,
        thickBottom: isLast,
        thickRight: idx === 4
      });

      doc.setFontSize(8);
      textCenter(value, x, top, sumWidth, rowHeight);

      x += sumWidth;
    });

    y += rowHeight;
  });

  y += 10;

  const totalDrinks = (snapshot.persons || []).reduce((s, p) => s + (p.drinksTotal || 0), 0);
  const totalStrafen = (snapshot.persons || []).reduce((s, p) => s + (p.teamExtra || 0), 0);
  const totalRunden = (snapshot.persons || []).reduce((s, p) => s + (p.roundExtra || 0), 0);
  const totalGesamt = (snapshot.persons || []).reduce((s, p) => s + (p.total || 0), 0);
  const totalBezahlt = (snapshot.persons || []).reduce((s, p) => s + (p.paid || 0), 0);

  doc.setFontSize(11);
  doc.text(`Getränke gesamt: ${formatEuro(totalDrinks)}`, margin, y); y += 6;
  doc.text(`Strafen gesamt: ${formatEuro(totalStrafen)}`, margin, y); y += 6;
  doc.text(`Runden gesamt: ${formatEuro(totalRunden)}`, margin, y); y += 6;
  doc.text(`Abrechnung gesamt: ${formatEuro(totalGesamt)}`, margin, y); y += 6;
  doc.text(`Bezahlt gesamt: ${formatEuro(totalBezahlt)}`, margin, y);

  y += 10;

  if ((snapshot.spiele || []).length) {
    ensureSpace(20);

    doc.setFontSize(13);
    doc.text("Teamspiele / verlorene Spiele", margin, y);
    y += 7;

    doc.setFontSize(9);

    snapshot.spiele.forEach((s, idx) => {
      ensureSpace(18);

      const loser = s.teamName || (s.loser === 'T1' ? 'Wand' : s.loser === 'T2' ? 'TV' : s.loser || '-');

      const drinksText = (snapshot.drinks || [])
        .filter(d => (s.drinks && (s.drinks[d.key] || 0) > 0))
        .map(d => `${s.drinks[d.key]}x ${d.label}`)
        .join(', ');

      doc.text(`${idx + 1}. ${s.spieltyp || 'Teamspiel'} | ${s.roundGiven?'Runde von':'Verlierer'}: ${loser}`, margin, y);
      y += 5;

      doc.text(`Getränke: ${drinksText || '-'}`, margin + 6, y, {
        maxWidth: pageWidth - margin * 2 - 6
      });
      y += 5;

      doc.text(
        `Gesamt: ${formatEuro(s.total || 0)} | Pro Kopf: ${formatEuro(s.proKopf || 0)} | Spieler: ${(s.members || []).join(', ') || '-'}`,
        margin + 6,
        y,
        { maxWidth: pageWidth - margin * 2 - 6 }
      );
      y += 7;
    });
  }

  const allRounds = [];

  (snapshot.persons || []).forEach(p => {
    (p.rounds || []).forEach(r => {
      allRounds.push({
        person: p.name,
        reason: r.reason || '',
        drinks: r.drinks || {},
        total: r.total || 0,
        createdAt: r.createdAt || ''
      });
    });
  });

  if (allRounds.length) {
    y += 6;
    ensureSpace(20);

    doc.setFontSize(13);
    doc.text("Gegebene Runden", margin, y);
    y += 7;

    doc.setFontSize(9);

    allRounds
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .forEach((r, idx) => {
        ensureSpace(16);

        const drinksText = (snapshot.drinks || [])
          .filter(d => (r.drinks && (r.drinks[d.key] || 0) > 0))
          .map(d => `${r.drinks[d.key]}x ${d.label}`)
          .join(', ');

        doc.text(`${idx + 1}. ${r.person} | ${r.reason || 'Ohne Grund'} | ${formatEuro(r.total)}`, margin, y);
        y += 5;

        doc.text(`Getränke: ${drinksText || '-'}`, margin + 6, y, {
          maxWidth: pageWidth - margin * 2 - 6
        });
        y += 5;

        if (r.createdAt) {
          doc.text(`Zeit: ${formatDateTime(r.createdAt)}`, margin + 6, y);
          y += 6;
        } else {
          y += 2;
        }
      });
  }

  return doc;
}
    
async function closeDrinksAndExportPDF() {
  try {
    if(window.KCStationAdmin&&!(await window.KCStationAdmin.beforeClose()))return;
    const snapshot = getDrinksSnapshot();
    const doc = await generateDrinksPDF(snapshot);

    const dateStr = new Date().toISOString().slice(0, 10);
    const clubName = getSafePdfClubName();
    const filename = `${clubName}_Getraenkeabrechnung_${dateStr}.pdf`;

    doc.save(filename);

    await archiveEvent(snapshot);

    showToast('✅ PDF erstellt und Abend archiviert', 'success');
  } catch (err) {
    console.error(err);
    showToast('❌ Fehler beim Abschließen', 'error');
  }
}
    
async function archiveEvent(snapshot) {
  if (!window.firestoreApi || !ACTIVE_CLUB) return;

  const clubId = getClubFirestoreId(ACTIVE_CLUB);
  const archiveId = 'archive_' + new Date().toISOString().replace(/[:.]/g, '-');

  try {
    await window.firestoreApi.archiveClubEvent(clubId, archiveId, {
      ...snapshot,
      status: 'closed',
      closedAt: new Date().toISOString(),
      club: ACTIVE_CLUB,
      category: 'getraenke',
      eveningStartedAt: currentEveningStartedAt||''
    });
  } catch (e) {
    console.error('Archivieren fehlgeschlagen:', e);
    throw e;
  }
}

async function startNewKegelabend() {
  if(!ACTIVE_CLUB||!navigator.onLine||!window.firestoreApi?.startNewEvening){showToast('Zum Starten eines neuen Kegelabends bitte verbinden.','error');return false;}
  if(window.kcEveningResetBusy)return false;
  window.kcEveningResetBusy=true;
  const club=ACTIVE_CLUB;
  try{
  // Ein Abendwechsel ist erst sicher, wenn die komplette Tablet-Warteschlange
  // in Firebase bestätigt ist. Das gilt ausdrücklich auch bei direkter TV-Verbindung.
  if(window.KCSharedSync&&!(await (window.KCSharedSync.waitForUpload?window.KCSharedSync.waitForUpload():window.KCSharedSync.flush()))){
    const details=window.KCSharedSync.diagnostics?.()||{};
    const code=details.error?' Firebase: '+details.error:'';
    showToast('Neuer Kegelabend gesperrt: '+(details.inflightSequence||details.pendingSequence?'Buchungen warten auf Cloudbestätigung.':'Cloudspeicherung noch nicht bestätigt.')+code,'error');
    return false;
  }
  if(ACTIVE_CLUB!==club)return false;
  const previous=currentEveningStartedAt||'',backup=JSON.parse(JSON.stringify(getSerializableState())),opId='evening_'+crypto.randomUUID();
  try{
    // Vor allen Löschungen den abgeschlossenen Abend für die Statistik sichern.
    archiveCurrentKegelabendForStats();
    currentEveningStartedAt=new Date().toISOString();
    dashboardActiveGame=null;window.kcDashboardDraw=null;
    tannenbaumState=createTannenbaumState();dartsState=createDartsState();lotterieState=createLotterieState();tiberiusState=createTiberiusState();menschState=createMenschState();plusminusState=createPlusminusState();
    haushochState=createHausState();haustiefState=createHausState();fuchsjagdState=createFuchsjagdState();sichernState=createSichernState();torState=createTorState();sechstageState=createSechstageState();blackjackState = createBlackjackState();gluecksspiraleState = createGluecksspiraleState();
    if(typeof extraRestore==='function')extraRestore({extraGameSettings});siebenerState=null;hindernisState=null;individualGameLedger=[];individualGameRevision=0;
    if(typeof indPending!=='undefined'){indPending={};indDrafts={};indBusy={};}if(typeof tablePending!=='undefined'){tablePending={};tableDrafts={};tableBusy={};}if(typeof sechsPending!=='undefined')sechsPending=null;
    if(typeof extraCancelKranz==='function')extraCancelKranz();window.KCGameOptionsApp?.resetDrafts();
    for(const p of persons){Object.assign(p,{present:false,attendanceStatus:'unknown',tisch:'',left:false,leftAt:'',arrivalTime:'',leftEarlyAt:'',paid:0,boughtThrows:0,teamExtra:0,roundExtra:0,rounds:[],freeStrafen:[],tannenbaumCharges:[],individualChargeCents:0,strafTotal:0,gameFineBase:{otherNormalCents:0,otherTopCents:0,kingCents:0},drinks:Object.fromEntries(DRINKS.map(d=>[d.key,0])),strafen:Object.fromEntries(STRAFEN.map(d=>[d.key,0]))});}
    spiele=[];teamDrinks={};selectedLoser=null;roundDraftDrinks={};strafenHistory=[];seatingOrder=Array(16).fill('');
    bahnTimerStart=null;bahnTimerRunning=false;bahnElapsedSeconds=0;teamStopwatchActive=false;teamStopwatchRunning=false;teamStopwatchStart=null;teamCountdownDuration=0;teamCountdownRemainingBefore=0;
    const payload=JSON.parse(JSON.stringify(getFirestoreState()));
    const result=await window.firestoreApi.startNewEvening(getClubFirestoreId(club),{expectedEvening:previous,opId,payload});
    if(ACTIVE_CLUB===club&&result?.state)applyLoadedState(result.state);
    if(ACTIVE_CLUB!==club)return true;
    for(const p of persons)livePersonCounters.set(p.name,{drinks:{...p.drinks},strafen:{...p.strafen},rounds:[],freeStrafen:[],...getLivePersonStatusPayload(p)});
    localStorage.removeItem(getBahnStoppedKey());renderAll();persistState();showToast(window.KCTabletSync?'🆕 Neuer Kegelabend lokal gestartet · Cloud-Abgleich läuft':'🆕 Neuer Kegelabend gestartet · alle Spiele geleert','success');return true;
  }catch(error){if(ACTIVE_CLUB===club){if(!window.KCTabletSync){try{const confirmed=await window.firestoreApi.loadClubState(getClubFirestoreId(club));if(confirmed?.eveningResetOp===opId){applyLoadedState(confirmed);renderAll();persistState();showToast('🆕 Neuer Kegelabend gestartet · alle Spiele geleert','success');return true;}}catch{}}applyLoadedState(window.KCTabletSync?.server||backup);renderAll();persistState();showToast('Kegelabend konnte nicht gestartet werden: '+error.message,'error');}return false;}
  }finally{window.kcEveningResetBusy=false;}
}

function openBuyThrowModal() {
  const grid =
    document.getElementById(
      'buy-throw-person-grid'
    );

  if (!grid) {
    showToast(
      'Spielerauswahl nicht gefunden',
      'error'
    );

    return;
  }

  buyThrowSelectedPersons.clear();

  const max =
    Math.max(
      0,
      parseInt(
        wurfSettings.maxBuys || 3,
        10
      ) || 3
    );

  const activePersons =
    persons
      .filter(person =>
        person.present &&
        !person.left && !person.inactive && !person.isDrinksOnly
      )
      .sort((a, b) =>
        a.name.localeCompare(
          b.name,
          'de'
        )
      );

  grid.innerHTML = '';

  setSelectionGridColumns(
    grid,
    activePersons.length
  );

  if (!activePersons.length) {
    grid.innerHTML = `
      <div class="quick-penalty-empty">
        Niemand anwesend
      </div>
    `;
  }

  activePersons.forEach(person => {
    const used =
      Math.max(
        0,
        parseInt(
          person.boughtThrows || 0,
          10
        ) || 0
      );

    const remaining =
      Math.max(
        0,
        max - used
      );

    const button =
      document.createElement(
        'button'
      );

    button.type =
      'button';

    button.className =
      'quick-penalty-person-btn buy-throw-person-btn';

    button.dataset.personName =
      person.name;

    button.disabled =
      remaining <= 0;

    button.innerHTML = `
      ${getAvatarHtml(
        person.name
      ).replace(
        /class="person-avatar[^"]*"/,
        'class="quick-penalty-avatar"'
      )}

      <span class="selection-person-name">
        ${person.name}
      </span>

      <span class="buy-throw-remaining">
        ${
          remaining > 0
            ? `${remaining} frei`
            : 'Keine mehr frei'
        }
      </span>
    `;

    if (remaining > 0) {
      button.onclick = () => {
        toggleBuyThrowPerson(
          person.name,
          button
        );
      };
    }

    grid.appendChild(button);
  });

  document
    .getElementById(
      'buy-throw-modal'
    )
    ?.classList
    .remove('hidden');
}

function toggleBuyThrowPerson(
  personName,
  button
) {
  if (
    buyThrowSelectedPersons
      .has(personName)
  ) {
    buyThrowSelectedPersons
      .delete(personName);

    button?.classList
      .remove('selected');
  } else {
    buyThrowSelectedPersons
      .add(personName);

    button?.classList
      .add('selected');
  }
}

function closeBuyThrowModal() {
  document
    .getElementById(
      'buy-throw-modal'
    )
    ?.classList
    .add('hidden');

  buyThrowSelectedPersons.clear();
}

async function confirmBuyThrow() {
  const selectedNames =
    Array.from(
      buyThrowSelectedPersons
    );

  if (!selectedNames.length) {
    showToast(
      'Bitte mindestens eine Person auswählen',
      'error'
    );

    return;
  }

  if (
    !ACTIVE_CLUB ||
    !navigator.onLine ||
    !window.firestoreApi ||
    typeof window.firestoreApi
      .changeLivePersonBoughtThrows !==
      'function'
  ) {
    showToast(
      '❌ Live-Synchronisation für Würfe nicht verfügbar',
      'error'
    );

    return;
  }

  const max =
    Math.max(
      0,
      parseInt(
        wurfSettings.maxBuys || 3,
        10
      ) || 3
    );

  const selectedPersons =
    selectedNames
      .map(name =>
        persons.find(
          person =>
            person.name === name
        )
      )
      .filter(person =>
        person &&
        person.present &&
        !person.left
      );

  if (!selectedPersons.length) {
    showToast(
      'Keine gültige Person ausgewählt',
      'error'
    );

    return;
  }

  const clubId =
    getClubFirestoreId(
      ACTIVE_CLUB
    );

  try {
    const results =
      await Promise.all(
        selectedPersons.map(
          async person => {
            const result =
              await window.firestoreApi
                .changeLivePersonBoughtThrows(
                  clubId,
                  person.name,
                  1,
                  max
                );

            return {
              person,
              result
            };
          }
        )
      );

    const changed =
      results.filter(
        item =>
          item.result?.changed
      );

    const exhausted =
      results.filter(
        item =>
          !item.result?.changed
      );

    changed.forEach(item => {
      item.person.boughtThrows =
        Math.max(
          0,
          parseInt(
            item.result.value || 0,
            10
          ) || 0
        );
    });

    closeBuyThrowModal();
    renderAll();

    syncCurrentClubToStore();
    saveClubSystem();

    if (changed.length) {
      showToast(
        `🎳 Wurf gekauft: ${
          changed
            .map(
              item =>
                item.person.name
            )
            .join(', ')
        }`,
        'success'
      );
    }

    if (exhausted.length) {
      showToast(
        `⚠️ Keine Würfe mehr frei: ${
          exhausted
            .map(
              item =>
                item.person.name
            )
            .join(', ')
        }`,
        'error'
      );
    }
  } catch (error) {
    console.error(
      'Gekaufte Würfe konnten nicht synchronisiert werden:',
      error
    );

    showToast(
      '❌ Würfe konnten nicht gebucht werden',
      'error'
    );
  }
}
    
// ── HELPERS ──
function isAutoTimeStrafeKey(key) {
  return key === getLateStrafeKey() || key === getEarlyLeaveStrafeKey();
}

function getPersonPenaltyExtraLines(p) {
  if (!p) return [];

  const lines = [];

  const tannenbaumNormal = (p.tannenbaumCharges || []).map(x=>({...x,onTop:typeof gameFineOnTop==='function'?gameFineOnTop(x,'tannenbaum'):!!x.onTop}))
    .filter(x => !x.onTop)
    .reduce((sum, x) => sum + (parseFloat(x.amount || 0) || 0), 0);

  const tannenbaumOnTop = (p.tannenbaumCharges || []).map(x=>({...x,onTop:typeof gameFineOnTop==='function'?gameFineOnTop(x,'tannenbaum'):!!x.onTop}))
    .filter(x => x.onTop)
    .reduce((sum, x) => sum + (parseFloat(x.amount || 0) || 0), 0);

  const latePenalty = getLatePenaltyDisplay(p);
  const earlyPenalty = getEarlyPenaltyDisplay(p);

  if (tannenbaumNormal > 0) lines.push(`🌲 +${euros(tannenbaumNormal)}`);
  if (tannenbaumOnTop > 0) lines.push(`🌲 +${euros(tannenbaumOnTop)} 🔥`);

  const gameTop=typeof gameFineTransfer==='function'?gameFineTransfer(p):0;if(gameTop>0)lines.push(`🔥 OnTop-Spielstrafen +${euros(gameTop)}`);
  if (latePenalty) lines.push(`⏰ ${euros(latePenalty.amount)}`);
  if (earlyPenalty) lines.push(`🚪 ${euros(earlyPenalty.amount)}`);

  return lines;
}

function getVisibleStrafen() {
  const columns=STRAFEN.filter(s => !isAutoTimeStrafeKey(s.key));
  return window.KCPenaltyCategories?.ordered(columns)||columns;
}
	
function updateVersionInfo() {
  const el = document.getElementById('versionInfo');
  if (!el) return;

  el.textContent = APPVersionSelf + ' | Letztes Update: ' + APP_LAST_UPDATE;
}

function updateHeaderDateTime() {
  const el = document.getElementById('header-datetime');
  if (!el) return;
  el.textContent = new Date().toLocaleString('de-DE', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

function makeDrinkKey(label) {
  const key = label.toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return key || ('drink_' + Date.now());
}

function normalizeTisch(value) {
  return value === 'T1' || value === 'T2' ? value : '';
}

function getSpielDisplayName(spiel) { return spiel.spieltyp || 'Teamspiel'; }

function getPersonOpenAmount(p) {
  return Math.max(0, calcTotal(p) - (p.paid || 0));
}

function getPersonOverpayAmount(p) {
  return Math.max(0, (p.paid || 0) - calcTotal(p));
}

function isFullyPaid(p) {
  return getPersonOpenAmount(p) <= 0.01;
}

function columnLetter(colNum) {
  let temp = '';
  let n = colNum;
  while (n > 0) {
    let rem = (n - 1) % 26;
    temp = String.fromCharCode(65 + rem) + temp;
    n = Math.floor((n - 1) / 26);
  }
  return temp;
}

function describeRoundDrinks(drinksObj) {
  return DRINKS
    .filter(d => (drinksObj[d.key] || 0) > 0)
    .map(d => `${drinksObj[d.key]}x ${d.label}`)
    .join(', ');
}

function calcRoundTotal(drinksObj) {
  return window.KCDrinkLedger.total(DRINKS,prices,drinksObj);
}

function getPersonTeamspielBreakdown(p) {
  const result = [];
  spiele.forEach(s => {
    if ((s.members || []).includes(p.name)) {
      result.push({ spieltyp: getSpielDisplayName(s), betrag: s.proKopf || 0 });
    }
  });
  return result;
}
 
// ── PREISE SPEICHERN ──
async function savePrices() {
  DRINKS.forEach(d => {
    const el = document.getElementById('price-input-' + d.key);
    if (el) prices[d.key] = parseFloat(String(el.value).replace(',', '.')) || 0;
  });

  recalcTeamExtras();
  renderAll();
  persistState();
  showToast('✅ Preise gespeichert!', 'success');
}

// ── CALC ──
function calcDrinksTotal(p) {
  return calcRoundTotal(p.drinks);
}

function calcRoundsTotal(p) {
  return window.KCDrinkLedger.roundTotal(p);
}

function calcTotal(p) {
  return calcDrinksTotal(p) + (p.teamExtra || 0) + (p.roundExtra || 0);
}

function recalcTeamExtras() {
  window.KCDrinkLedger.recalculate(persons,spiele,DRINKS,prices);
}
   
function getBahnElapsedSeconds() {
  if (!bahnTimerStart) return 0;

  if (!bahnTimerRunning) {
    return Math.max(0,typeof bahnElapsedSeconds!=='undefined'&&bahnElapsedSeconds>0?bahnElapsedSeconds:parseInt(localStorage.getItem(getBahnStoppedKey()) || '0',10)||0);
  }

  const start = new Date(bahnTimerStart).getTime();
  if (!start || isNaN(start)) return 0;

  return Math.max(0, Math.floor(((window.KCSharedClock?.now()??Date.now()) - start) / 1000));
}

function getBahnStoppedKey() {
  return 'kcis_bahn_stopped_seconds_' + getClubFirestoreId(ACTIVE_CLUB || 'club');
}

function formatDuration(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;

  return [h, m, s].map(v => String(v).padStart(2, '0')).join(':');
}

function calcBahnPreis(seconds = getBahnElapsedSeconds()) {
  if (seconds <= 0) return 0;

  const startedHours = Math.ceil(seconds / 3600);
  return Math.round(startedHours * Math.max(0, Number(bahnPreisProStunde) || 0) * 100) / 100;
}

function updateBahnDisplay() {
  const seconds = getBahnElapsedSeconds();
  const zeit = formatDuration(seconds);
  const preis = euros(calcBahnPreis());

  const statZeit = document.getElementById('stat-bahnzeit');
  const statPreis = document.getElementById('stat-bahnpreis');
  const settingsZeit = document.getElementById('settings-bahnzeit');
  const settingsPreis = document.getElementById('settings-bahnpreis');
  const btn = document.getElementById('bahnTimerBtn');
  const input = document.getElementById('bahn-preis-input');

  if (statZeit) statZeit.textContent = zeit;
  if (statPreis) statPreis.textContent = preis;
  if (settingsZeit) settingsZeit.textContent = zeit;
  if (settingsPreis) settingsPreis.textContent = preis;

    if (btn) {
      btn.textContent = bahnTimerRunning
        ? '⏸ Bahn stoppen'
        : '▶ Bahn starten';

      btn.classList.remove('bahn-running', 'bahn-stopped');

      if (bahnTimerRunning) {
        btn.classList.add('bahn-running');
      } else {
        btn.classList.add('bahn-stopped');
      }
    }

  if (input && document.activeElement !== input) {
    input.value = (bahnPreisProStunde || 0).toFixed(2);
  }
}

function openBahnStartModal(){
 document.getElementById('bahn-start-modal')?.remove();
 const overlay=document.createElement('div');overlay.id='bahn-start-modal';overlay.className='modal-overlay';
 const card=document.createElement('section');card.className='modal';card.setAttribute('role','dialog');card.setAttribute('aria-modal','true');card.setAttribute('aria-labelledby','bahn-start-title');
 const date=new Date((window.KCSharedClock?.now()??Date.now())-(Number(bahnElapsedSeconds)||0)*1000),value=new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
 card.innerHTML='<h3 id="bahn-start-title">🎳 Bahn starten</h3><label class="game-settings-field">Startzeitpunkt<input id="bahn-start-time" type="datetime-local" value="'+value+'" required></label><p>Abrechnung je angefangener Stunde · '+euros(bahnPreisProStunde)+' pro Stunde</p><div class="profile-actions"><button type="button" class="secondary-btn" onclick="closeBahnStartModal()">Abbrechen</button><button type="button" class="primary-btn" onclick="confirmBahnStart()">▶ Uhr starten</button></div>';
 overlay.append(card);document.body.append(overlay);document.getElementById('bahn-start-time').focus();
}
function closeBahnStartModal(){document.getElementById('bahn-start-modal')?.remove();}
async function confirmBahnStart(){
 const selected=Date.parse(document.getElementById('bahn-start-time')?.value),clockClub=ACTIVE_CLUB;
 if(window.KCSharedClock?.enabled&&!(await KCSharedClock.useClub(getClubFirestoreId(clockClub)))){showToast('Zeitabgleich nicht erreichbar. Bitte erneut versuchen.','error');return;}
 if(ACTIVE_CLUB!==clockClub)return;
 if(!Number.isFinite(selected)||selected>(window.KCSharedClock?.now()??Date.now())+1000){showToast('Gültigen Startzeitpunkt wählen, der nicht in der Zukunft liegt.','error');return;}
 bahnTimerStart=new Date(selected).toISOString();bahnTimerRunning=true;bahnElapsedSeconds=0;localStorage.setItem(getBahnStoppedKey(),'0');closeBahnStartModal();updateBahnDisplay();persistState();showToast('Bahnzeit gestartet','success');
}
function toggleBahnTimer() {
 if(!bahnTimerRunning){openBahnStartModal();return;}
 const seconds=getBahnElapsedSeconds();bahnElapsedSeconds=seconds;localStorage.setItem(getBahnStoppedKey(),String(seconds));bahnTimerRunning=false;updateBahnDisplay();persistState();showToast('Bahnzeit gestoppt','success');
}

function saveBahnPreis() {
  const input = document.getElementById('bahn-preis-input');
  bahnPreisProStunde = parseFloat(String(input?.value || '0').replace(',', '.')) || 0;

  updateBahnDisplay();
  persistState();
  showToast('✅ Bahnpreis gespeichert', 'success');
}

function previewBahnPreis() {
  const input = document.getElementById('bahn-preis-input');
  bahnPreisProStunde = parseFloat(String(input?.value || '0').replace(',', '.')) || 0;
  updateBahnDisplay();
}
                                         
function getTeamCountdownRemainingSeconds() {
  if(window.KCSharedClock)return KCSharedClock.seconds({active:teamStopwatchActive,running:teamStopwatchRunning,start:teamStopwatchStart,remaining:teamCountdownRemainingBefore,duration:teamCountdownDuration});
  if(!teamStopwatchActive)return 0;
  const remaining=teamCountdownRemainingBefore??teamCountdownDuration??0,start=Date.parse(teamStopwatchStart);
  return Math.max(0,Math.ceil(remaining-(teamStopwatchRunning&&Number.isFinite(start)?Math.max(0,Date.now()-start)/1000:0)));
}
                                         
function toggleTeamStopwatch() {
  if (teamStopwatchRunning) {
    pauseTeamStopwatch();
  } else {
    startTeamStopwatch();
  }
}

function formatStopwatch(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;

  if (h > 0) {
    return [h, m, s].map(v => String(v).padStart(2, '0')).join(':');
  }

  return [m, s].map(v => String(v).padStart(2, '0')).join(':');
}

function updateTeamStopwatchDisplay() {
  const global = document.getElementById('team-stopwatch-global');
  const timeEl = document.getElementById('team-stopwatch-time');
  const check = document.getElementById('team-stopwatch-active-check');
  const settings = document.getElementById('team-countdown-settings');
  const input = document.getElementById('team-countdown-minutes');
  const toggleBtn = document.getElementById('team-stopwatch-toggle-btn');

  const remaining = getTeamCountdownRemainingSeconds();

  if (global) global.classList.toggle('hidden', !teamStopwatchActive);
  if (settings) settings.classList.toggle('hidden', !teamStopwatchActive);
  if (timeEl) timeEl.textContent = formatStopwatch(remaining);
  if (check) check.checked = !!teamStopwatchActive;

  if (input && document.activeElement !== input) {
    input.value =
      teamCountdownDuration > 0
        ? String(Math.ceil(teamCountdownDuration / 60))
        : '';
  }

  if (teamStopwatchRunning && remaining <= 0 && (!window.KCSharedClock?.enabled||KCSharedClock.ready)) {
    teamStopwatchRunning = false;
    teamStopwatchStart = null;
    teamCountdownRemainingBefore = 0;

    showToast('⏰ Tannenbaum-Countdown abgelaufen', 'success');
    persistState();
  }

  if (toggleBtn) {
    if (teamStopwatchRunning) {
      toggleBtn.textContent = '⏸ Pause';
      toggleBtn.classList.remove('start');
      toggleBtn.classList.add('pause');
    } else {
      toggleBtn.textContent = '▶ Start';
      toggleBtn.classList.remove('pause');
      toggleBtn.classList.add('start');
    }
  }

  updateCountdownFixedPosition();

  if (typeof updateTannenbaumCountdownSummary === 'function') {
    updateTannenbaumCountdownSummary();
  }
}

function useCountdownForTannenbaum() {
  if (teamStopwatchActive && tannenbaumState?.active) tannenbaumState.stopwatch = null;
}

function toggleTeamStopwatchActive() {
  const check = document.getElementById('team-stopwatch-active-check');
  teamStopwatchActive = !!check?.checked;
  useCountdownForTannenbaum();

  if (!teamStopwatchActive) {
    teamStopwatchRunning = false;
    teamStopwatchStart = null;
  }

  updateTeamStopwatchDisplay();
  persistState();
}

function saveTeamCountdownDuration() {
  const input = document.getElementById('team-countdown-minutes');
  const minutes = parseInt(input?.value || '0', 10) || 0;

  teamCountdownDuration = Math.max(0, minutes * 60);
  teamCountdownRemainingBefore = teamCountdownDuration;
  teamStopwatchRunning = false;
  teamStopwatchStart = null;

  updateTeamStopwatchDisplay();
  persistState();
}

function previewTeamCountdownDuration() {
  const input = document.getElementById('team-countdown-minutes');
  const minutes = parseInt(input?.value || '0', 10) || 0;

  teamCountdownDuration = Math.max(0, minutes * 60);
  teamCountdownRemainingBefore = teamCountdownDuration;
  teamStopwatchRunning = false;
  teamStopwatchStart = null;

  updateTeamStopwatchDisplay();
}

async function startTeamStopwatch() {
  const clockClub=ACTIVE_CLUB,clockEvening=currentEveningStartedAt;
  if(window.KCSharedClock?.enabled&&!(await KCSharedClock.useClub(getClubFirestoreId(clockClub)))){showToast('Zeitabgleich nicht erreichbar. Bitte erneut versuchen.','error');return;}
  if(ACTIVE_CLUB!==clockClub||currentEveningStartedAt!==clockEvening)return;
  if (!teamStopwatchActive) teamStopwatchActive = true;

  if (!teamCountdownDuration && !teamCountdownRemainingBefore) {
    showToast('Bitte zuerst eine Countdown-Zeit einstellen', 'error');
    return;
  }

  if (teamStopwatchRunning) return;

  if (getTeamCountdownRemainingSeconds() <= 0) {
    teamCountdownRemainingBefore = teamCountdownDuration;
  }

  useCountdownForTannenbaum();
  teamStopwatchRunning = true;
  teamStopwatchStart = new Date(window.KCSharedClock?.now()??Date.now()).toISOString();

  updateTeamStopwatchDisplay();
  persistState();
}

async function pauseTeamStopwatch() {
  const clockClub=ACTIVE_CLUB,clockEvening=currentEveningStartedAt;
  if(window.KCSharedClock?.enabled&&!(await KCSharedClock.useClub(getClubFirestoreId(clockClub)))){showToast('Zeitabgleich nicht erreichbar. Bitte erneut versuchen.','error');return;}
  if(ACTIVE_CLUB!==clockClub||currentEveningStartedAt!==clockEvening)return;
  if (!teamStopwatchRunning) return;

  teamCountdownRemainingBefore = getTeamCountdownRemainingSeconds();
  teamStopwatchRunning = false;
  teamStopwatchStart = null;

  updateTeamStopwatchDisplay();
  persistState();
}

function stopTeamStopwatch() {
  teamStopwatchRunning = false;
  teamStopwatchStart = null;
  teamCountdownRemainingBefore = teamCountdownDuration;

  updateTeamStopwatchDisplay();
  persistState();
}

async function restartTeamStopwatch() {
  const clockClub=ACTIVE_CLUB,clockEvening=currentEveningStartedAt;
  if(window.KCSharedClock?.enabled&&!(await KCSharedClock.useClub(getClubFirestoreId(clockClub)))){showToast('Zeitabgleich nicht erreichbar. Bitte erneut versuchen.','error');return;}
  if(ACTIVE_CLUB!==clockClub||currentEveningStartedAt!==clockEvening)return;
  if (!teamCountdownDuration) {
    showToast('Bitte zuerst eine Countdown-Zeit einstellen', 'error');
    return;
  }

  teamCountdownRemainingBefore = teamCountdownDuration;
  teamStopwatchStart = new Date(window.KCSharedClock?.now()??Date.now()).toISOString();
  teamStopwatchRunning = true;
  teamStopwatchActive = true;
  useCountdownForTannenbaum();

  updateTeamStopwatchDisplay();
  persistState();
}     
  
// ──-───────────────────────────────────────────────────────────────────────
// ── CREATE GAME ──
function createLotterieState() {
  return {
    active: false,
    onTop: false,
    amountsGenerated: false,
    columnCount: 0,
    columns: [],
    throws: {},
    throwMeta: {},
    playerOrder: [],
    startPlayer: '',
    finished: false,
    history: []
  };
}

function createTiberiusState() {
  return {
    active: false,
    onTop: false,
    targetsGenerated: false,
    columnCount: 0,
    targets: [],
    score: 0,
    throws: [],
    undoStack: [],
    penalties: {},
    pendingHit: null,
    playerOrder: [],
    startPlayer: '',
    finished: false,
    history: []
  };
}

tannenbaumState = createTannenbaumState();
dartsState = createDartsState();
lotterieState = createLotterieState();
tiberiusState = createTiberiusState();
    
// ──-───────────────────────────────────────────────────────────────────────
function ensureLotterieState() {
  if (!lotterieState) {
    lotterieState = createLotterieState();
  }

  if (!Array.isArray(lotterieState.columns)) {
    lotterieState.columns = [];
  }

  if (
    !lotterieState.throws ||
    typeof lotterieState.throws !== 'object'
  ) {
    lotterieState.throws = {};
  }

  if (
    !lotterieState.throwMeta ||
    typeof lotterieState.throwMeta !== 'object'
  ) {
    lotterieState.throwMeta = {};
  }

  if (!Array.isArray(lotterieState.history)) {
    lotterieState.history = [];
  }

  if (!Array.isArray(lotterieState.playerOrder)) {
    lotterieState.playerOrder = [];
  }

  lotterieState.startPlayer = lotterieState.startPlayer || '';

  lotterieState.active =
    !!lotterieState.active;

  lotterieState.columnCount =
    parseInt(
      lotterieState.columnCount || 0,
      10
    ) || 0;

  lotterieState.onTop =
    !!lotterieState.onTop;

  lotterieState.amountsGenerated =
    !!lotterieState.amountsGenerated;

  lotterieState.finished =
    !!lotterieState.finished;
}

function ensureTiberiusState() {
  if (!tiberiusState) tiberiusState = createTiberiusState();

  if (!Array.isArray(tiberiusState.targets)) tiberiusState.targets = [];
  if (!Array.isArray(tiberiusState.throws)) tiberiusState.throws = [];
    if (!Array.isArray(tiberiusState.undoStack)) tiberiusState.undoStack = [];
  if (!tiberiusState.penalties) tiberiusState.penalties = {};
  if (!Array.isArray(tiberiusState.history)) tiberiusState.history = [];
  if (!Array.isArray(tiberiusState.playerOrder)) tiberiusState.playerOrder = [];
  tiberiusState.startPlayer = tiberiusState.startPlayer || '';

  tiberiusState.columnCount = parseInt(tiberiusState.columnCount || 0, 10) || 0;
  tiberiusState.score = parseInt(tiberiusState.score || 0, 10) || 0;
  tiberiusState.active = !!tiberiusState.active;
  tiberiusState.onTop = !!tiberiusState.onTop;
  tiberiusState.targetsGenerated = !!tiberiusState.targetsGenerated;
  tiberiusState.finished = !!tiberiusState.finished;
}
 

// ──-───────────────────────────────────────────────────────────────────────
// ── STRAFENLIMIT ──       
function saveStrafenLimit() {
  const input = document.getElementById('strafen-limit-input');
  STRAFEN_LIMIT = parseFloat(String(input?.value || '30').replace(',', '.')) || 30;

  renderAll();
  persistState();

  showToast('✅ Strafen-Deckelung gespeichert', 'success');
}

function previewStrafenLimit() {
  const input = document.getElementById('strafen-limit-input');
  STRAFEN_LIMIT = parseFloat(String(input?.value || '30').replace(',', '.')) || 30;

  updateStats();
  renderStrafen();
}
                                    
function updateStrafenLimitInput() {
  const input = document.getElementById('strafen-limit-input');
  if (!input || document.activeElement === input) return;

  input.value = (STRAFEN_LIMIT || 30).toFixed(2);
}
                                    
// ── RENDER ──
function renderAll() {
  // Many game renderers request the same complete setup grid. Render it once,
  // after all boards have been updated, before returning to the input loop.
  const setups=typeof renderCommonGameSetups==='function'?renderCommonGameSetups:null;
  if(setups)setups.batchDepth=(setups.batchDepth||0)+1;
  try {
  window.KCSeasonalOverlay?.feed('app',dashboardSettings?.seasonal,clubTermine,ACTIVE_CLUB);
  window.KCLogbookApp?.refresh();
  window.KCDashboardSettingsApp?.render();
  window.KCGameOverview?.renderHub();
  ensureSechstageState();
  ensureTableGames();
  recalcTeamExtras();
applyGroupTheme();
  updateHeaderDateTime();
  updateStats();
  updateBahnDisplay();
  updateTeamStopwatchDisplay();
  window.KCGameStopwatchApp?.render();
    renderPenaltyStats();
  renderTannenbaum();
  renderAnwesenheit();
  renderSeatingOrder();

  window.KCKranzUI?.render();
  if(typeof renderGamePropertyTabs==='function')renderGamePropertyTabs();
  renderGruppen();
  renderGetraenke();
  renderTeamspiele();
  renderRunden();
  renderAbrechnung();
  renderPreisEditor();
  renderSpieltypSelect();
  renderSpieleKatalog();
  renderRoundReasonSelect();
  renderRoundReasonsKatalog();
    renderWurfSettings();
    renderLotterie();
    renderTiberius();
    renderMenschGame();
    renderPlusminusGame();
    renderHausGame('hoch');
    renderHausGame('tief');
    renderHausSettings();
    renderFuchsjagdGame();
    renderSichernGame();
    renderSechsGame();
    renderTableGames();
    if(typeof renderIndividualGames==='function')renderIndividualGames();
    renderTorGame();
    renderLotterieSettings();
    renderTiberiusSettings();
    renderStrafenHistory();
  renderDarts();
  renderTannenbaumSettings();
  renderDartsSettings();
  renderStrafen();
  renderStrafpreisEditor();
    renderTimePenaltySettings();
    renderGroupSettings();
    updateMonatsbeitragInput();
                                    
  updateStrafenLimitInput();
  if(typeof renderCashBook==='function')renderCashBook();
  window.KCClubContentApp?.render();
  window.KCGameOverviewApp?.render();
  if(typeof renderGameFineSettings==='function')renderGameFineSettings();
  if(typeof kcRenderTermine==='function'&&!document.getElementById('tab-termine')?.classList.contains('hidden'))kcRenderTermine();
  } finally {
    if(setups&&!--setups.batchDepth)setups();
  }
}

function updateStats() {
  window.KCPersonalThrowsView?.live(personalThrows,persons);
  window.KCEveningCounterView?.paint(typeof eveningCounters==='undefined'?{}:eveningCounters);
  const present = persons.filter(p => p.present);
  const bezahlt = present.reduce((s, p) => s + (p.paid || 0), 0);
  const offen = present.reduce((s, p) => s + getPersonOpenAmount(p), 0);
  const ueberschuss = present.reduce((s, p) => s + getPersonOverpayAmount(p), 0);
  const gesamt = present.reduce((s, p) => s + calcTotal(p), 0);
    const strafenGesamt = calcAllStrafenTotal();
    const statStrafen = document.getElementById('stat-strafen');
    
    if (statStrafen) statStrafen.textContent = euros(strafenGesamt);
    
  document.getElementById('stat-anwesend').textContent = present.length;
  document.getElementById('stat-t1').textContent = present.filter(p => p.tisch === 'T1').length;
  document.getElementById('stat-t2').textContent = present.filter(p => p.tisch === 'T2').length;
    const statT1Label = document.querySelector('#stat-t1')?.nextElementSibling;
    const statT2Label = document.querySelector('#stat-t2')?.nextElementSibling;

    if (statT1Label) statT1Label.textContent = groupSettings.T1?.name || 'Wand';
    if (statT2Label) statT2Label.textContent = groupSettings.T2?.name || 'TV';
  document.getElementById('stat-offen').textContent = euros(offen);
  document.getElementById('stat-bezahlt').textContent = euros(bezahlt);
  document.getElementById('stat-ueberschuss').textContent = euros(ueberschuss);
  document.getElementById('stat-gesamt').textContent = euros(gesamt);

    const gosseKingEl = document.getElementById('stat-gosseking');
    if (gosseKingEl) {
      const kings = getGosseKings();
      gosseKingEl.textContent = kings.length ? kings.join(', ') : '—';
    }
}

function renderTimePenaltySettings() {
  const startInput = document.getElementById('penalty-start-time');
  const endInput = document.getElementById('penalty-end-time');

  if (startInput && document.activeElement !== startInput) {
    startInput.value = timePenaltySettings.startTime || '20:00';
  }

  if (endInput && document.activeElement !== endInput) {
    endInput.value = timePenaltySettings.endTime || '23:00';
  }
}

function getLateStrafeKey() {
  const found = STRAFEN.find(s => {
    if (s.bookingTarget) return false;
    const label = String(s.label || '').toLowerCase();
    return label.includes('verspät') || label.includes('verspaet');
  });

  return found ? found.key : null;
}

function getEarlyLeaveStrafeKey() {
  const found = STRAFEN.find(s => {
    if (s.bookingTarget) return false;
    const label = String(s.label || '').toLowerCase();
    return label.includes('früh') || label.includes('frueh') || label.includes('zu früh') || label.includes('zu frueh');
  });

  return found ? found.key : null;
}

function timeStringToMinutes(timeStr) {
  if (!timeStr) return null;

  const [h, m] = String(timeStr).split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;

  return h * 60 + m;
}

function getNowTimeString() {
  const d = new Date();
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

function calcStartedQuarterHours(minutesDiff) {
  if (minutesDiff <= 0) return 0;
  return Math.ceil(minutesDiff / 15);
}

function calcLateCount(p) {
  const start = timeStringToMinutes(timePenaltySettings.startTime || '20:00');
  const arrival = timeStringToMinutes(p.arrivalTime || '');

  if (start === null || arrival === null) return 0;

  return calcStartedQuarterHours(arrival - start);
}

function calcLeftEarlyCount(p) {
  const end = timeStringToMinutes(timePenaltySettings.endTime || '23:00');
  const left = timeStringToMinutes(p.leftEarlyAt || '');

  if (end === null || left === null) return 0;

  // Ein Kegelabend kann ueber Mitternacht gehen. Eine Uhrzeit nach
  // 00:00 gehoert dann zum Folgetag und ist kein fruehes Gehen.
  const start = timeStringToMinutes(timePenaltySettings.startTime || '20:00');
  const endAbsolute = start !== null && end < start ? end + 1440 : end;
  const leftAbsolute = start !== null && left < start ? left + 1440 : left;
  return calcStartedQuarterHours(endAbsolute - leftAbsolute);
}

function saveTimePenaltySettings() {
  const startInput = document.getElementById('penalty-start-time');
  const endInput = document.getElementById('penalty-end-time');

  timePenaltySettings.startTime = startInput?.value || '20:00';
  timePenaltySettings.endTime = endInput?.value || '23:00';

  renderTimePenaltySettings();
  renderStrafen();
  persistState();

  showToast('✅ Zeiten gespeichert', 'success');
}

function renderWurfSettings() {
  const input = document.getElementById('wurf-max-buys');
  if (!input) return;

  if (document.activeElement !== input) {
    input.value = parseInt(wurfSettings.maxBuys || 3, 10) || 3;
  }
}

function saveWurfSettings() {
  const input = document.getElementById('wurf-max-buys');

  wurfSettings.maxBuys = Math.max(
    0,
    parseInt(input?.value || '3', 10) || 3
  );

  renderWurfSettings();
  renderStrafen();
  persistState();

  showToast('✅ Würfe-Einstellung gespeichert', 'success');
}

function renderDrinkRows(list, body, startIndex = 0) {
  let rowIndex = startIndex;

  list.forEach(p => {
    const tr = document.createElement('tr');
    tr.style.cursor = 'default';

    const isAlt = rowIndex % 2 === 1;
    const classes = [];

    if (isAlt) classes.push('alt-row');
    if (p.left) classes.push('left-row');

    tr.className = classes.join(' ');

    const leftClass = p.left ? 'left-state' : '';
    const leftEmoji = p.left ? '<span class="left-emoji">🏡</span>' : '';

    const tl = p.tisch
      ? `
        <span
          class="ptisch ${p.tisch.toLowerCase()}"
        >
          ${getGroupColorEmoji(p.tisch)}
          ${stripLeadingTeamEmoji(
            getGroupLabel(p.tisch)
          )}
        </span>
      `
      : `
        <span class="ptisch">
          ⚪ Kein Team
        </span>
      `;

    const avatarHtml =
      getAvatarHtml(p.name)
        .replace(
          /class="person-avatar[^"]*"/,
          'class="table-avatar"'
        );

    const te = p.teamExtra || 0;
    const re = p.roundExtra || 0;
    const paid = p.paid || 0;

    const extrasHtml = `
      <div style="font-size:0.58rem;line-height:1.25;margin-top:2px;">
        ${te > 0 ? `<div style="color:var(--accent2);font-weight:800;">🚨 Strafen +${te.toFixed(2).replace('.', ',')}€</div>` : ''}
        ${re > 0 ? `<div style="color:var(--round);font-weight:800;">🍻 Runden +${re.toFixed(2).replace('.', ',')}€</div>` : ''}
      </div>
    `;

    let html = `
<td class="sticky-col">
  <div class="person-cell ${leftClass}">
    <div class="table-person-inline">
      ${avatarHtml}
      <div style="min-width:0;">
        <span class="pname">${leftEmoji}${p.name}</span>
        ${p.isDrinksOnly ? '<span class="prole">🍺 Sauftourist</span>' : p.isGuest ? '<span class="prole">Gastkegler</span>' : ''}
        ${tl}
        ${extrasHtml}
      </div>
    </div>
  </div>
</td>
    `;

    DRINKS.forEach(d => {
      const v = p.drinks[d.key] || 0;

      html += `
        <td>
          <div class="counter">
            <button type="button" class="counter-btn minus" onclick="changeDrink('${escapeForJs(p.name)}','${escapeForJs(d.key)}',-1)">−</button>
            <span class="counter-val">${v}</span>
            <button type="button" class="counter-btn plus" onclick="changeDrink('${escapeForJs(p.name)}','${escapeForJs(d.key)}',1)">+</button>
          </div>
        </td>
      `;
    });

    html += `
      <td class="total-cell">
        ${calcTotal(p).toFixed(2).replace('.', ',')}€
      </td>
      <td class="paid-cell ${paid > 0 ? '' : 'zero'}">
        ${paid > 0 ? paid.toFixed(2).replace('.', ',') + '€' : '—'}
      </td>
    `;

    tr.innerHTML = html;
    body.appendChild(tr);
    rowIndex++;
  });

  return rowIndex;
}
        
function renderGetraenke() {
  const members = getPresentMembers().sort((a, b) => {
    if (!!a.left !== !!b.left) return a.left ? 1 : -1;
    return a.name.localeCompare(b.name, 'de');
  });

  const drinksOnly = getPresentDrinkPeople().filter(p => p.isDrinksOnly).sort((a,b) => Number(!!a.left)-Number(!!b.left) || a.name.localeCompare(b.name,'de'));

  const guests = getPresentGuests().sort((a, b) => {
    if (!!a.left !== !!b.left) return a.left ? 1 : -1;
    return a.name.localeCompare(b.name, 'de');
  });

  let headerHtml = '<th class="sticky-col name-col">Name</th>';
  headerHtml += DRINKS.map(d => `<th class="drink-col">${d.label}</th>`).join('');

headerHtml += '<th class="sum-col">Gesamt</th><th class="sum-col">Bezahlt</th>';

  document.getElementById('drinks-header').innerHTML = headerHtml;

const totalCols = 1 + DRINKS.length + 2;

  const body = document.getElementById('drinks-body');
  body.innerHTML = '';

  let rowIndex = 0;
rowIndex = renderDrinkRows(members, body, rowIndex);

  if (members.length && guests.length) {
    const sep = document.createElement('tr');
    sep.className = 'guest-separator-row';
    sep.innerHTML = `<td colspan="${totalCols}">Gastkegler</td>`;
    body.appendChild(sep);
  }

rowIndex = renderDrinkRows(guests, body, rowIndex);
  if (drinksOnly.length) {
    const sep = document.createElement('tr');
    sep.className = 'guest-separator-row';
    sep.innerHTML = `<td colspan="${totalCols}">🍺 Sauftouristen</td>`;
    body.appendChild(sep);
    rowIndex = renderDrinkRows(drinksOnly, body, rowIndex);
  }

  if (!members.length && !guests.length && !drinksOnly.length) {
    body.innerHTML = `<tr><td colspan="${totalCols}" style="text-align:center;padding:24px;color:var(--muted)">Niemand anwesend</td></tr>`;
  }
}

function openDrinkEditModal() {
  return;
}

function changeDrinkEdit(key, delta) {
  drinkEditDraft[key] = Math.max(0, (drinkEditDraft[key] || 0) + delta);

  const el = document.getElementById('drink-edit-' + key);
  if (el) el.textContent = drinkEditDraft[key];
}
    
function applyDrinkFast(key, delta) {
  if (!drinkEditPerson) return;

  if (!drinkEditPerson.drinks) drinkEditPerson.drinks = {};

  drinkEditPerson.drinks[key] = Math.max(
    0,
    (drinkEditPerson.drinks[key] || 0) + delta
  );

  closeDrinkEditModal();
  renderGetraenke();
  updateStats();
  renderAbrechnung();
  persistState();

  showToast('🍺 Getränk direkt gebucht', 'success');
}
    
function confirmDrinkEdit() {
  if (!drinkEditPerson) return;

  let hasChanges = false;

  DRINKS.forEach(d => {
    const addValue = drinkEditDraft[d.key] || 0;
    if (addValue > 0) hasChanges = true;

    drinkEditPerson.drinks[d.key] = (drinkEditPerson.drinks[d.key] || 0) + addValue;
  });

  closeDrinkEditModal();

  renderGetraenke();
  updateStats();
  renderAbrechnung();
  persistState();

  showToast(hasChanges ? '🍺 Getränke hinzugefügt' : 'Keine Getränke hinzugefügt', 'success');
}

function closeDrinkEditModal() {
  document.getElementById('drink-edit-modal').classList.add('hidden');
  document.getElementById('drink-edit-list').innerHTML = '';
  drinkEditPerson = null;
  drinkEditDraft = {};
}
    
// ── RUNDE GEBEN ──
function openRoundModal() {
  const select = document.getElementById('round-person-select');
  const list = getPresentDrinkPeople().filter(p => !p.left).sort((a, b) => a.name.localeCompare(b.name, 'de'));

	renderRoundReasonSelect();

  roundDraftDrinks = {};
  DRINKS.forEach(d => roundDraftDrinks[d.key] = 0);

  select.innerHTML = '<option value="">Bitte Person wählen</option>';
  list.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.name;
    opt.textContent = p.name;
    select.appendChild(opt);
  });

  document.getElementById('round-drinks-area').classList.add('hidden');
  document.getElementById('round-total-display').textContent = '0,00 €';
  document.getElementById('round-modal').classList.remove('hidden');
}

function closeRoundModal() {
  document.getElementById('round-modal').classList.add('hidden');
}

function handleRoundPersonChange() {
  const selected = document.getElementById('round-person-select').value;
  const area = document.getElementById('round-drinks-area');
  const grid = document.getElementById('round-drinks-grid');

  if (!selected) {
    area.classList.add('hidden');
    grid.innerHTML = '';
    return;
  }

  area.classList.remove('hidden');
  grid.innerHTML = '';

  DRINKS.forEach(d => {
    const v = roundDraftDrinks[d.key] || 0;
    const row = document.createElement('div');
    row.className = 'round-drink-row';
    row.innerHTML = `
      <span class="round-drink-name">${d.label}</span>
      <div class="counter">
        <button class="counter-btn minus" onclick="changeRoundDrink('${escapeForJs(d.key)}',-1)">−</button>
        <span class="counter-val" id="round-count-${d.key}">${v}</span>
        <button class="counter-btn plus" onclick="changeRoundDrink('${escapeForJs(d.key)}',1)">+</button>
      </div>
    `;
    grid.appendChild(row);
  });

  updateRoundTotalDisplay();
}

function changeRoundDrink(key, delta) {
  roundDraftDrinks[key] = Math.max(0, (roundDraftDrinks[key] || 0) + delta);
  const el = document.getElementById('round-count-' + key);
  if (el) el.textContent = roundDraftDrinks[key];
  updateRoundTotalDisplay();
}

function updateRoundTotalDisplay() {
  document.getElementById('round-total-display').textContent = euros(calcRoundTotal(roundDraftDrinks));
}

async function confirmGiveRound() {
  const personName =
    document
      .getElementById(
        'round-person-select'
      )
      ?.value
      .trim() || '';

  const roundReason =
    (
      document
        .getElementById(
          'round-reason-select'
        )
        ?.value || ''
    ).trim();

  if (!personName) {
    showToast(
      'Bitte erst auswählen, wer die Runde gibt',
      'error'
    );

    return;
  }

  if (!roundReason) {
    showToast(
      'Bitte einen Grund auswählen',
      'error'
    );

    return;
  }

  const hasDrinks =
    DRINKS.some(
      drink =>
        (
          roundDraftDrinks[
            drink.key
          ] || 0
        ) > 0
    );

  if (!hasDrinks) {
    showToast(
      'Bitte mindestens ein Getränk eintragen',
      'error'
    );

    return;
  }

  const person =
    persons.find(
      item =>
        item.name === personName
    );

  if (!person) {
    showToast(
      'Person nicht gefunden',
      'error'
    );

    return;
  }

  if (
    !ACTIVE_CLUB ||
    !navigator.onLine ||
    !window.firestoreApi ||
    typeof window.firestoreApi
      .addLivePersonRound !==
      'function'
  ) {
    showToast(
      '❌ Runden-Synchronisation nicht verfügbar',
      'error'
    );

    return;
  }

  const createdAt =
    new Date().toISOString();

  const roundEntry = {
    id:
      'round_' +
      Date.now() +
      '_' +
      Math.random()
        .toString(36)
        .slice(2),

    reason:
      roundReason,

    drinks: {
      ...roundDraftDrinks
    },

    total:
      calcRoundTotal(
        roundDraftDrinks
      ),

    createdAt
  };

  try {
    const clubId =
      getClubFirestoreId(
        ACTIVE_CLUB
      );

    const result =
      await window.firestoreApi
        .addLivePersonRound(
          clubId,
          person.name,
          roundEntry
        );

    const updatedRounds =
      Array.isArray(result)
        ? result
        : (
            Array.isArray(
              result?.rounds
            )
              ? result.rounds
              : [
                  ...(
                    person.rounds ||
                    []
                  ),
                  roundEntry
                ]
          );

    person.rounds =
      updatedRounds.map(
        round => ({
          ...round,

          drinks: {
            ...(round.drinks || {})
          }
        })
      );

    person.roundExtra =
      calcRoundsTotal(
        person
      );

    // Firestore hat die Runde bereits bestätigt. Ein Darstellungsfehler
    // darf danach nicht fälschlich „Runde konnte nicht gespeichert werden“ melden.
    try {
      closeRoundModal();
      syncCurrentClubToStore();
      saveClubSystem();
      renderAll();
      if (navigator.onLine) queueAutoSave();
    } catch (renderError) {
      console.error('Runde gespeichert, Anzeigeaktualisierung fehlgeschlagen:', renderError);
    }

    showToast(
      `🍻 Runde auf ${person.name} gebucht`,
      'success'
    );
  } catch (error) {
    console.error(
      'Runde konnte nicht live gespeichert werden:',
      error
    );

    showToast(
      '❌ Runde konnte nicht gespeichert werden: ' + (error?.message || 'Firebase-Fehler'),
      'error'
    );
  }
}

function renderRunden() {
  const list =
    document.getElementById(
      'runden-list'
    );

  if (!list) {
    return;
  }

  list.innerHTML = '';

  const entries = [];

  persons.forEach(person => {
    if (
      !Array.isArray(
        person.rounds
      )
    ) {
      person.rounds = [];
    }

    person.rounds.forEach(round => {
      entries.push({
        personName:
          person.name,

        round
      });
    });
  });

  entries.sort(
    (first, second) =>
      new Date(
        second.round.createdAt ||
        0
      ).getTime() -
      new Date(
        first.round.createdAt ||
        0
      ).getTime()
  );

  if (!entries.length) {
    list.innerHTML = `
      <div
        style="
          color:var(--muted);
          font-size:0.85rem;
          text-align:center;
          padding:20px;
        "
      >
        Noch keine Runden gebucht
      </div>
    `;

    return;
  }

  entries.forEach(entry => {
    const card =
      document.createElement(
        'div'
      );

    card.className =
      'spiel-card';

    const personName =
      entry.personName || '';

    const round =
      entry.round || {};

    const roundId =
      round.id || '';

    const reason =
      round.reason ||
      'Ohne Grund';

    const drinksText =
      describeRoundDrinks(
        round.drinks || {}
      ) ||
      'Keine Getränke';

    const total =
      parseFloat(
        round.total || 0
      ) || 0;

    const createdAtText =
      round.createdAt
        ? formatDateTime(
            round.createdAt
          )
        : '';

    card.innerHTML = `
      <div class="spiel-info">
        <div class="spiel-verlierer round">
          🍻 ${personName} hat eine Runde gegeben
        </div>

        <div class="spiel-detail">
          <strong>
            ${reason}
          </strong>
        </div>

        <div class="spiel-detail">
          ${drinksText}
        </div>

        ${
          createdAtText
            ? `
              <div class="spiel-detail">
                ${createdAtText}
              </div>
            `
            : ''
        }
      </div>

      <div>
        <div class="spiel-betrag round">
          ${
            total
              .toFixed(2)
              .replace('.', ',')
          }€
        </div>
      </div>

      ${
        roundId
          ? `
            <button
              type="button"
              class="del-spiel-btn"
              onclick="
                deleteRound(
                  '${escapeForJs(personName)}',
                  '${escapeForJs(roundId)}'
                )
              "
              title="Runde löschen"
            >
              ✕
            </button>
          `
          : ''
      }
    `;

    list.appendChild(
      card
    );
  });
}

async function deleteRound(
  personName,
  roundId
) {
  const person =
    persons.find(
      item =>
        item.name === personName
    );

  if (
    !person ||
    !Array.isArray(
      person.rounds
    )
  ) {
    return;
  }

  const round =
    person.rounds.find(
      item =>
        item.id === roundId
    );

  if (!round) {
    showToast(
      'Runde nicht gefunden',
      'error'
    );

    return;
  }

  if (
    !confirm(
      `Runde "${
        round.reason ||
        'Ohne Grund'
      }" wirklich löschen?`
    )
  ) {
    return;
  }

  if (
    !ACTIVE_CLUB ||
    !navigator.onLine ||
    !window.firestoreApi ||
    typeof window.firestoreApi
      .deleteLivePersonRound !==
      'function'
  ) {
    showToast(
      '❌ Runden-Synchronisation nicht verfügbar',
      'error'
    );

    return;
  }

  try {
    const clubId =
      getClubFirestoreId(
        ACTIVE_CLUB
      );

    const result =
      await window.firestoreApi
        .deleteLivePersonRound(
          clubId,
          person.name,
          roundId
        );

    const updatedRounds =
      Array.isArray(result)
        ? result
        : (
            Array.isArray(
              result?.rounds
            )
              ? result.rounds
              : person.rounds.filter(
                  item =>
                    item.id !== roundId
                )
          );

    person.rounds =
      updatedRounds.map(
        item => ({
          ...item,

          drinks: {
            ...(item.drinks || {})
          }
        })
      );

    person.roundExtra =
      calcRoundsTotal(
        person
      );

    renderAll();

    syncCurrentClubToStore();
    saveClubSystem();

    showToast(
      '🗑️ Runde live gelöscht',
      'success'
    );
  } catch (error) {
    console.error(
      'Runde konnte nicht live gelöscht werden:',
      error
    );

    showToast(
      '❌ Runde konnte nicht gelöscht werden',
      'error'
    );
  }
}

// ── TEAMSPIELE ──
function getDrinkTeamGame(){const catalog=window.KCGameOverview?.catalog||[],options=window.KCTeamDrinkGames?.list(catalog,SPIELE_KATALOG)||SPIELE_KATALOG.map(title=>({title,category:'sides'})),value=document.getElementById('spieltyp-select')?.value;return options.find(g=>g.title===value)||options[0];}
function getDrinkTeamChoices(){const game=getDrinkTeamGame(),state=game?.key&&typeof gameSetupState==='function'?gameSetupState(game.key):null,sameEvening=!state?.eveningStartedAt||state.eveningStartedAt===currentEveningStartedAt;return window.KCTeamDrinkGames?KCTeamDrinkGames.teams(game,sameEvening?state:null,persons,getGroupLabel):['T1','T2'].map(id=>({id,label:getGroupLabel(id),members:getActiveTeamMembers(id),available:true}));}
function getSelectedDrinkTeam(){return getDrinkTeamChoices().find(t=>t.id===selectedLoser&&t.available);}
function changeTeamGameSelection(){selectedLoser=null;renderTeamspiele();}
function selectLoser(t){const choice=getDrinkTeamChoices().find(x=>x.id===t&&x.available);if(!choice)return;selectedLoser=t;renderTeamspiele();persistState();}

function getActiveTeamMembers(teamKey) {
  return persons.filter(p => p.present && p.tisch === teamKey && !p.left);
}

function updateTeamInfoBox(){const box=document.getElementById('team-info-box'),team=getSelectedDrinkTeam();if(team)box.textContent=team.label+' · Aufteilung auf: '+team.members.map(p=>p.name).join(', ');else box.textContent=getDrinkTeamGame()?.category==='pairs'?'Ein Paar aus diesem Spiel auswählen. Dafür muss das Spiel bereits Teams enthalten; alle Teammitglieder müssen anwesend sein.':'Zahlendes Team auswählen. Als „weg“ markierte Personen werden nicht berücksichtigt.';}
function renderDrinkTeamChoices(){const box=document.getElementById('drink-team-choices');if(!box)return;const choices=getDrinkTeamChoices();if(!choices.some(x=>x.id===selectedLoser&&x.available))selectedLoser=null;box.replaceChildren();for(const team of choices){const b=document.createElement('button');b.type='button';b.className='team-btn '+(team.id==='T1'?'t1':team.id==='T2'?'t2':'pair-team')+(selectedLoser===team.id?' active':'');if(['T1','T2'].includes(team.id))b.id='team-btn-'+team.id.toLowerCase();b.textContent=team.label;b.disabled=!team.available;b.onclick=()=>selectLoser(team.id);box.append(b);}if(!choices.length){const hint=document.createElement('p');hint.textContent='Noch keine Teams in diesem Spiel. Zuerst die Teams im Spiel festlegen.';box.append(hint);}updateTeamInfoBox();}

function renderTeamspiele() {
  const g = document.getElementById('team-drinks-grid');
  g.innerHTML = '';

  renderDrinkTeamChoices();

  DRINKS.forEach(d => {
    const v = teamDrinks[d.key] || 0;
    const r = document.createElement('div');
    r.className = 'team-drink-row';
    r.innerHTML = `
      <span class="team-drink-name">${d.label}</span>
      <div class="counter">
        <button class="counter-btn minus" onclick="changeTeamDrink('${escapeForJs(d.key)}',-1)">−</button>
        <span class="counter-val" id="td-${d.key}">${v}</span>
        <button class="counter-btn plus" onclick="changeTeamDrink('${escapeForJs(d.key)}',1)">+</button>
      </div>
    `;
    g.appendChild(r);
  });

  const list = document.getElementById('spiele-list');
  list.innerHTML = '';

  if (!spiele.length) {
    list.innerHTML = '<div style="color:var(--muted);font-size:0.85rem;text-align:center;padding:20px">Noch keine Spiele eingetragen</div>';
    return;
  }

  spiele.forEach((s, i) => {
    const di = DRINKS
      .filter(d => (s.drinks[d.key] || 0) > 0)
      .map(d => `${s.drinks[d.key]}x ${d.label}`)
      .join(', ');

    const displayMembers = (s.members || []).join(', ');

    const c = document.createElement('div');
    c.className = 'spiel-card';
    c.innerHTML = `
      <div class="spiel-info">
        <div class="spiel-verlierer ${s.loser==='T1'?'t1':s.loser==='T2'?'t2':'pair-team'}">${s.roundGiven?'🍻':'❌'} ${window.KCTeamDrinkGames?KCTeamDrinkGames.escape(s.teamName||(s.loser==='T1'?getGroupLabel('T1'):getGroupLabel('T2'))):s.teamName||s.loser} ${s.roundGiven?'gibt eine Runde':'hat verloren'}</div>
        <div class="spiel-detail"><strong>${getSpielDisplayName(s)}</strong></div>
        <div class="spiel-detail">${di || 'Keine Getränke'}</div>
        <div class="spiel-detail">Aufgeteilt auf: ${displayMembers || '?'}</div>
      </div>
      <div>
        <div class="spiel-betrag">${(s.total || 0).toFixed(2).replace('.', ',')}€</div>
        <div class="spiel-pro-kopf">${(s.proKopf || 0).toFixed(2).replace('.', ',')}€/Person</div>
      </div>
      <button class="del-spiel-btn" onclick="deleteSpiel(${i})">✕</button>
    `;
    list.appendChild(c);
  });
}

async function addFirstLoserPenaltyToTeam(teamKey) {
  const key = getFirstLoserStrafeKey();

  if (!key) {
    showToast(
      'Bitte zuerst die Strafe „1. Verlierer“ anlegen',
      'error'
    );
    return false;
  }

  const members = getActiveTeamMembers(teamKey);

  if (!members.length) {
    showToast(
      'Keine aktiven Spieler im Verliererteam',
      'error'
    );
    return false;
  }

  const changes = members.map(person => ({
    personName: person.name,
    category: 'strafen',
    key,
    delta: 1
  }));

  const teamName = getGroupLabel(teamKey);

  return changeMultipleSyncedPersonCounters(
    changes,
    `🥇 ${teamName}: alle erhalten 1. Verlierer`
  );
}

async function addFirstLoserPenaltyForSelectedTeam() {
  if (!selectedLoser) {
    showToast(
      'Bitte zuerst das Verliererteam auswählen',
      'error'
    );
    return;
  }

  await addFirstLoserPenaltyToTeam(
    selectedLoser
  );
}

function changeTeamDrink(key, delta) {
  teamDrinks[key] = Math.max(0, (teamDrinks[key] || 0) + delta);
  const el = document.getElementById('td-' + key);
  if (el) el.textContent = teamDrinks[key];
  persistState();
}

function addSpiel() {
  if (!selectedLoser) {
    showToast('Bitte zuerst Verlierer-Team wählen!', 'error');
    return;
  }

  const spieltyp = (document.getElementById('spieltyp-select')?.value || '').trim();
  if (!spieltyp) {
    showToast('Bitte zuerst ein Spiel auswählen!', 'error');
    return;
  }

  if (!DRINKS.some(d => (teamDrinks[d.key] || 0) > 0)) {
    showToast('Bitte mindestens ein Getränk eintragen!', 'error');
    return;
  }

  const selectedTeam=getSelectedDrinkTeam(),members=selectedTeam?.members||[];
  if (!members.length) {
    showToast('Das gewählte Team ist nicht mehr vollständig verfügbar. Bitte neu auswählen.', 'error');
    return;
  }

  spiele.push(window.KCDrinkLedger.teamEntry({title:spieltyp},selectedTeam,teamDrinks,DRINKS,prices,
    document.getElementById('team-drink-reason')?.value==='round'));

  teamDrinks = {};
  selectedLoser = null;
  document.getElementById('team-btn-t1')?.classList.remove('active');
  document.getElementById('team-btn-t2')?.classList.remove('active');

  renderAll();
  showToast('⚽ Spiel hinzugefügt!', 'success');
  persistState();
}

function deleteSpiel(i) {
  spiele.splice(i, 1);
  renderAll();
  persistState();
}

// ── ABRECHNUNG ──
function createAbrechGrid(list) {
  const grid = document.createElement('div');
  grid.className = 'abrech-grid';

  list.forEach(p => {
    const total = calcTotal(p);
    const pd = p.paid || 0;
    const rest = getPersonOpenAmount(p);
    const over = getPersonOverpayAmount(p);
    const fullyPaid = isFullyPaid(p);
    const left = !!p.left;

const c = document.createElement('div');
const abrechAvatarHtml = getAvatarHtml(p.name)
  .replace('class="person-avatar"', 'class="abrech-avatar"');
	  
let statusClass = ' open';
if (fullyPaid) statusClass = ' paid';
if (left) statusClass = ' left';

c.className = 'abrech-card '
  + (p.tisch || '').toLowerCase()
  + (p.isGuest ? ' guest' : '')
  + statusClass;

    const items = DRINKS
      .filter(d => (p.drinks[d.key] || 0) > 0)
      .map(d => `<div class="abrech-item"><span>${p.drinks[d.key]}x ${d.label}</span><span>${((p.drinks[d.key] || 0) * (prices[d.key] || 0)).toFixed(2).replace('.', ',')}€</span></div>`)
      .join('');

    const teamLine = (p.teamExtra || 0) > 0
      ? `<div class="abrech-item"><span>⚽ Strafen</span><span style="color:var(--accent2)">+${(p.teamExtra || 0).toFixed(2).replace('.', ',')}€</span></div>`
      : '';

	const roundLines = (p.rounds || []).map(r => `
	  <div class="abrech-item">
		<span>🍻 ${r.reason || 'Ohne Grund'}: ${describeRoundDrinks(r.drinks)}</span>
		<span style="color:var(--round)">+${(r.total || 0).toFixed(2).replace('.', ',')}€</span>
	  </div>
	`).join('');

    c.innerHTML = `
      <div class="abrech-head">
  ${abrechAvatarHtml}
  <div class="abrech-head-text">
    <div class="abrech-name">${p.name}</div>
    ${p.isGuest ? '<div class="abrech-role">Gastkegler</div>' : ''}
  </div>
</div>
      <div class="abrech-tisch">${p.tisch === 'T1' ? getGroupLabel('T1') : p.tisch === 'T2' ? getGroupLabel('T2') : 'Kein Team'}</div>
      <div class="abrech-total">${total.toFixed(2).replace('.', ',')}€</div>
      ${pd > 0 ? `<div class="abrech-paid-info">✓ Bezahlt: ${pd.toFixed(2).replace('.', ',')}€</div>` : ''}
      ${rest > 0.01 ? `<div class="abrech-rest">Noch offen: ${rest.toFixed(2).replace('.', ',')}€</div>` : ''}
      ${over > 0.01 ? `<div class="abrech-ueberschuss">Überschuss: ${over.toFixed(2).replace('.', ',')}€</div>` : ''}
      ${fullyPaid ? '<div class="abrech-paid-info">✅ Komplett bezahlt</div>' : ''}
      ${left ? `<div class="abrech-left-info">🚪 Weg seit ${formatTime(p.leftAt)}</div>` : ''}
      <div class="abrech-items">${items}${teamLine}${roundLines}${!items && !teamLine && !roundLines ? '<span style="color:var(--muted);font-size:0.7rem">Nichts bestellt</span>' : ''}</div>
      <div class="tap-hint">${left && p.leftAt ? `Weg markiert: ${formatDateTime(p.leftAt)}` : 'Antippen → Zahlung eintragen'}</div>
    `;

    c.onclick = () => openPaymentModal(p);
    grid.appendChild(c);
  });

  return grid;
}

function renderRoundReasonSelect() {
  const sel = document.getElementById('round-reason-select');
  if (!sel) return;

  sel.innerHTML = '<option value="">Bitte Grund wählen</option>';

  if (!RUNDEN_GRUENDE.length) {
    sel.innerHTML = '<option value="">Kein Grund angelegt</option>';
    return;
  }

  RUNDEN_GRUENDE.slice().sort((a, b) => a.localeCompare(b, 'de')).forEach(name => {
    const opt = document.createElement('option');
    opt.value = name;
    opt.textContent = name;
    sel.appendChild(opt);
  });
}

function renderRoundReasonsKatalog() {
  const el = document.getElementById('rundengruende-katalog-list');
  if (!el) return;

  el.innerHTML = '';

  if (!RUNDEN_GRUENDE.length) {
    el.innerHTML = '<div style="color:var(--muted);font-size:0.85rem;">Noch keine Rundengründe angelegt</div>';
    return;
  }

  RUNDEN_GRUENDE.slice().sort((a, b) => a.localeCompare(b, 'de')).forEach(name => {
    const card = document.createElement('div');
    card.className = 'spiel-edit-card';
    card.innerHTML = `
      <label>${name}</label>
      <button class="delete-drink-btn" onclick="deleteRoundReasonFromKatalog('${escapeForJs(name)}')">✕</button>
    `;
    el.appendChild(card);
  });
}

function renderAbrechnung() {
  const present = persons.filter(p => p.present);

  const offen = present.reduce((s, p) => s + getPersonOpenAmount(p), 0);
  const bezahlt = present.reduce((s, p) => s + (p.paid || 0), 0);
  const ueberschuss = present.reduce((s, p) => s + getPersonOverpayAmount(p), 0);
  const gesamt = present.reduce((s, p) => s + calcTotal(p), 0);

  document.getElementById('sum-offen').textContent = euros(offen);
  document.getElementById('sum-bezahlt').textContent = euros(bezahlt);
  document.getElementById('sum-ueberschuss').textContent = euros(ueberschuss);
  document.getElementById('sum-gesamt').textContent = euros(gesamt);

  const members = getPresentMembers().sort((a, b) => {
    if (!!a.left !== !!b.left) return a.left ? 1 : -1;
    return a.name.localeCompare(b.name, 'de');
  });

  const drinksOnly = getPresentDrinkPeople().filter(p => p.isDrinksOnly).sort((a,b) => Number(!!a.left)-Number(!!b.left) || a.name.localeCompare(b.name,'de'));

  const guests = getPresentGuests().sort((a, b) => {
    if (!!a.left !== !!b.left) return a.left ? 1 : -1;
    return a.name.localeCompare(b.name, 'de');
  });

  const wrap = document.getElementById('abrech-content');
  wrap.innerHTML = '';

  if (members.length) wrap.appendChild(createAbrechGrid(members));

  if (guests.length) {
    const sep = document.createElement('div');
    sep.className = 'abrech-guest-separator';
    sep.textContent = 'Gastkegler';
    wrap.appendChild(sep);
    wrap.appendChild(createAbrechGrid(guests));
  }

  if (drinksOnly.length) {
    const sep = document.createElement('div');
    sep.className = 'abrech-guest-separator';
    sep.textContent = '🍺 Sauftouristen';
    wrap.appendChild(sep);
    wrap.appendChild(createAbrechGrid(drinksOnly));
  }

  if (!members.length && !guests.length && !drinksOnly.length) {
    wrap.innerHTML = '<div style="color:var(--muted);font-size:0.85rem;text-align:center;padding:20px">Niemand anwesend</div>';
  }
}

// ── PAYMENT MODAL ──
function renderModalTeamspielBreakdown(p) {
  const el = document.getElementById('modal-teamspiele-breakdown');
  const breakdown = getPersonTeamspielBreakdown(p);

  if (!breakdown.length) {
    el.innerHTML = '';
    return;
  }

  el.innerHTML = `
    <div style="font-size:0.78rem;color:var(--muted);text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;">
      Verlorene Teamspiele
    </div>
    <div style="display:grid;gap:6px;">
      ${breakdown.map(item => `
        <div class="modal-meta-row">
          <span>${item.spieltyp}</span>
          <strong style="color:var(--accent2)">+${item.betrag.toFixed(2).replace('.', ',')} €</strong>
        </div>
      `).join('')}
    </div>
  `;
}

function renderModalRoundsBreakdown(p) {
  const el = document.getElementById('modal-runden-breakdown');
  const rounds = p.rounds || [];

  if (!rounds.length) {
    el.innerHTML = '';
    return;
  }

  el.innerHTML = `
    <div style="font-size:0.78rem;color:var(--muted);text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;">
      Runde gegeben
    </div>
    <div style="display:grid;gap:6px;">
      ${rounds.map(r => `
        <div class="modal-meta-row" style="align-items:flex-start;">
			<span style="max-width:70%;">${r.reason ? r.reason + ': ' : ''}${describeRoundDrinks(r.drinks)}</span>
          <strong style="color:var(--round)">+${(r.total || 0).toFixed(2).replace('.', ',')} €</strong>
        </div>
      `).join('')}
    </div>
  `;
}

function openPaymentModal(p) {
  modalPerson = p;
  const total = calcTotal(p);
  const paid = p.paid || 0;
  const open = getPersonOpenAmount(p);

  document.getElementById('modal-name').textContent = p.name;
  document.getElementById('modal-due').textContent = total.toFixed(2).replace('.', ',') + ' €';
  document.getElementById('modal-total-display').textContent = euros(total);
  document.getElementById('modal-paid-display').textContent = euros(paid);
  document.getElementById('modal-open-display').textContent = euros(open);
  document.getElementById('modal-leftat-display').textContent = p.leftAt ? formatDateTime(p.leftAt) : '—';
  document.getElementById('modal-paid-input').value = paid > 0 ? paid.toFixed(2) : '';
  document.getElementById('modal-left-check').checked = !!p.left;

  renderModalTeamspielBreakdown(p);
  renderModalRoundsBreakdown(p);
  updateModalRest();

  document.getElementById('payment-modal').classList.remove('hidden');
  setTimeout(() => document.getElementById('modal-paid-input').focus(), 100);
}

function closeModal() {
  document.getElementById('payment-modal').classList.add('hidden');
  modalPerson = null;
}

function updateModalRest() {
  if (!modalPerson) return;
  const total = calcTotal(modalPerson);
  const paid = parseFloat(document.getElementById('modal-paid-input').value) || 0;
  const diff = total - paid;
  const el = document.getElementById('modal-rest-display');

  if (Math.abs(diff) <= 0.005) {
    el.textContent = '✅ Exakt bezahlt';
    el.className = 'modal-rest pos';
  } else if (diff > 0) {
    el.textContent = `Noch offen: ${diff.toFixed(2).replace('.', ',')} €`;
    el.className = 'modal-rest neg';
  } else {
    el.textContent = `Überschuss: ${Math.abs(diff).toFixed(2).replace('.', ',')} €`;
    el.className = 'modal-rest over';
  }
}

function getLatePenaltyDisplay(p) {
  const key = getLateStrafeKey();
  if (!key) return null;

  const count = calcLateCount(p);
  const price = strafPrices[key] || 0;
  const amount = count * price;

  if (count <= 0 || amount <= 0) return null;

  return {
    label: 'Verspätet',
    count,
    amount
  };
}

function getEarlyPenaltyDisplay(p) {
  const key = getEarlyLeaveStrafeKey();
  if (!key) return null;

  const count = calcLeftEarlyCount(p);
  const price = strafPrices[key] || 0;
  const amount = count * price;

  if (count <= 0 || amount <= 0) return null;

  return {
    label: 'Zu früh weg',
    count,
    amount
  };
}

async function confirmPayment() {
  if (!modalPerson) {
    return;
  }

  const person =
    modalPerson;

  const oldPaid =
    Math.max(
      0,
      parseFloat(
        person.paid || 0
      ) || 0
    );

  const oldLeft =
    !!person.left;

  const paidInput =
    document.getElementById(
      'modal-paid-input'
    );

  const leftInput =
    document.getElementById(
      'modal-left-check'
    );

  const newPaid =
    Math.max(
      0,
      Math.round(
        (
          parseFloat(
            String(
              paidInput?.value || '0'
            ).replace(',', '.')
          ) || 0
        ) * 100
      ) / 100
    );

  const newLeft =
    !!leftInput?.checked;

  if (
    !ACTIVE_CLUB ||
    !navigator.onLine ||
    !window.firestoreApi ||
    typeof window.firestoreApi
      .saveLivePersonPayment !==
      'function'
  ) {
    showToast(
      '❌ Zahlungs-Synchronisation nicht verfügbar',
      'error'
    );

    return;
  }

  const clubId =
    getClubFirestoreId(
      ACTIVE_CLUB
    );

  try {
    const result =
      await window.firestoreApi
        .saveLivePersonPayment(
          clubId,
          person.name,
          newPaid
        );

    person.paid =
      Math.max(
        0,
        parseFloat(
          result?.paid ?? newPaid
        ) || 0
      );

    if (
      !oldLeft &&
      newLeft
    ) {
      closeModal();

      if (newPaid !== oldPaid) {
        playSound(
          sounds.cash
        );
      }

      syncCurrentClubToStore();
      saveClubSystem();

      openLeftEarlyModal(
        person
      );

      return;
    }

    if (
      oldLeft &&
      !newLeft
    ) {
      person.left = false;
      person.leftAt = '';
      person.leftEarlyAt = '';

      const statusSaved =
        await saveLivePersonStatus(
          person
        );

      if (!statusSaved) {
        person.left =
          oldLeft;

        showToast(
          '⚠️ Zahlung gespeichert, Gehstatus aber nicht',
          'error'
        );
      }
    }

    closeModal();

    renderAll();

    syncCurrentClubToStore();
    saveClubSystem();

    if (newPaid !== oldPaid) {
      playSound(
        sounds.cash
      );
    }

    showToast(
      '✅ Zahlung live gespeichert',
      'success'
    );
  } catch (error) {
    console.error(
      'Zahlung konnte nicht synchronisiert werden:',
      error
    );

    showToast(
      '❌ Zahlung konnte nicht gespeichert werden',
      'error'
    );
  }
}

// ── RUNDENGRUENDE ──
function addRoundReasonToKatalog() {
  const input = document.getElementById('new-rundengrund-input');
  const name = (input.value || '').trim();
  if (!name) return;

  if (RUNDEN_GRUENDE.find(s => s.toLowerCase() === name.toLowerCase())) {
    showToast('Grund existiert bereits', 'error');
    return;
  }

  RUNDEN_GRUENDE.push(name);
  input.value = '';
  renderRoundReasonSelect();
  renderRoundReasonsKatalog();
  showToast('✅ Rundengrund hinzugefügt', 'success');
  persistState();
}

function deleteRoundReasonFromKatalog(name) {
  const used = persons.some(p => (p.rounds || []).some(r => (r.reason || '') === name));
  if (used) {
    showToast('Grund kann nicht gelöscht werden, da er bereits verwendet wurde', 'error');
    return;
  }

  if (!confirm(`Rundengrund "${name}" wirklich löschen?`)) return;

  RUNDEN_GRUENDE = RUNDEN_GRUENDE.filter(s => s !== name);
  renderRoundReasonSelect();
  renderRoundReasonsKatalog();
  showToast('🗑️ Rundengrund gelöscht', 'success');
  persistState();
}

// ── PREISE ──
function renderPreisEditor() {
  const ed = document.getElementById('prices-editor');
  ed.innerHTML = '';

  DRINKS.forEach(d => {
    const c = document.createElement('div');
    c.className = 'price-edit-card';
    c.innerHTML = `
      <label>${d.label}</label>
      <div style="display:flex;align-items:center;gap:8px;">
        <input type="number" step="0.10" min="0" class="price-input" id="price-input-${d.key}" value="${(prices[d.key] || 0).toFixed(2)}" placeholder="0.00">
        <button class="delete-drink-btn" onclick="deleteDrink('${escapeForJs(d.key)}')" title="Getränk löschen">✕</button>
      </div>
    `;
    ed.appendChild(c);
  });
}

function openDrinkModal() {
  document.getElementById('new-drink-name').value = '';
  document.getElementById('new-drink-price').value = '';
  document.getElementById('drink-modal').classList.remove('hidden');
}

function closeDrinkModal() {
  document.getElementById('drink-modal').classList.add('hidden');
}

function confirmAddDrink() {
  const name = document.getElementById('new-drink-name').value.trim();
  const price = parseFloat(String(document.getElementById('new-drink-price').value).replace(',', '.')) || 0;

  if (!name) {
    showToast('Bitte Getränkenamen eingeben', 'error');
    return;
  }

  if (DRINKS.find(d => d.label.toLowerCase() === name.toLowerCase())) {
    showToast('Getränk existiert bereits', 'error');
    return;
  }

  let key = makeDrinkKey(name);
  while (DRINKS.find(d => d.key === key)) key = key + '_' + Math.floor(Math.random() * 1000);

  DRINKS.push({ key, label: name });
  prices[key] = price;

  persons.forEach(p => {
    if (!p.drinks) p.drinks = {};
    p.drinks[key] = 0;
  });

  closeDrinkModal();
  renderAll();
  showToast('✅ Getränk hinzugefügt', 'success');
  persistState();
}

function deleteDrink(key) {
  const drink = DRINKS.find(d => d.key === key);
  if (!drink) return;

  const used = persons.some(p => (p.drinks && (p.drinks[key] || 0) > 0));
  const usedInTeam = spiele.some(s => (s.drinks && (s.drinks[key] || 0) > 0));
  const usedInRounds = persons.some(p => (p.rounds || []).some(r => (r.drinks && (r.drinks[key] || 0) > 0)));

  if (used || usedInTeam || usedInRounds) {
    showToast('Getränk kann nicht gelöscht werden, weil bereits Buchungen existieren', 'error');
    return;
  }

  if (!confirm(`Getränk "${drink.label}" wirklich löschen?`)) return;

  DRINKS = DRINKS.filter(d => d.key !== key);
  delete prices[key];

  persons.forEach(p => {
    if (p.drinks && key in p.drinks) delete p.drinks[key];
  });

  Object.keys(teamDrinks).forEach(k => {
    if (k === key) delete teamDrinks[k];
  });

  renderAll();
  showToast('🗑️ Getränk gelöscht', 'success');
  persistState();
}

// ── SPIELE KATALOG ──
function renderSpieltypSelect(){const sel=document.getElementById('spieltyp-select');if(!sel)return;const previous=sel.value,options=window.KCTeamDrinkGames?.list(window.KCGameOverview?.catalog||[],SPIELE_KATALOG)||SPIELE_KATALOG.map(title=>({title}));sel.replaceChildren();for(const game of options){const opt=document.createElement('option');opt.value=game.title;opt.textContent=(game.category==='pairs'?'👥 ':'⚔️ ')+game.title;sel.append(opt);}if(options.some(g=>g.title===previous))sel.value=previous;}

function renderSpieleKatalog() {
  const el = document.getElementById('spiele-katalog-list');
  el.innerHTML = '';

  if (!SPIELE_KATALOG.length) {
    el.innerHTML = '<div style="color:var(--muted);font-size:0.85rem;">Noch keine Spiele angelegt</div>';
    return;
  }

  SPIELE_KATALOG.slice().sort((a, b) => a.localeCompare(b, 'de')).forEach(name => {
    const card = document.createElement('div');
    card.className = 'spiel-edit-card';
    card.innerHTML = `
      <label>${name}</label>
      <button class="delete-drink-btn" onclick="deleteSpielFromKatalog('${escapeForJs(name)}')">✕</button>
    `;
    el.appendChild(card);
  });
}

function addSpielToKatalog() {
  const input = document.getElementById('new-spiel-input');
  const name = (input.value || '').trim();
  if (!name) return;

  if (SPIELE_KATALOG.find(s => s.toLowerCase() === name.toLowerCase())) {
    showToast('Spiel existiert bereits', 'error');
    return;
  }

  SPIELE_KATALOG.push(name);
  input.value = '';
  renderSpieltypSelect();
  renderSpieleKatalog();
  showToast('✅ Spiel hinzugefügt', 'success');
  persistState();
}

function deleteSpielFromKatalog(name) {
  const used = spiele.some(s => (s.spieltyp || '') === name);
  if (used) {
    showToast('Spiel kann nicht gelöscht werden, da es bereits verwendet wurde', 'error');
    return;
  }

  if (!confirm(`Spiel "${name}" wirklich löschen?`)) return;

  SPIELE_KATALOG = SPIELE_KATALOG.filter(s => s !== name);
  renderSpieltypSelect();
  renderSpieleKatalog();
  showToast('🗑️ Spiel gelöscht', 'success');
  persistState();
}

// ── SIDEBAR / TABS ──
const subTabMap = {
  auswertung:['logbuch','strafen-statistik'],
  organisation: ['anwesenheit', 'mitglieder', 'sitzordnung', 'gruppen', 'gruppen-einstellungen'],
  getraenke: ['getraenke-statistik', 'getraenke-uebersicht', 'teamspiele', 'runden', 'getraenke-abrechnung'],
  spiele: ['spiele-hub', 'tannenbaum', 'darts', 'lotterie', 'tiberius', 'mensch', 'plusminus', 'haushoch', 'haustief', 'sichern', 'fuchsjagd', 'tor', 'sechstage', 'blackjack', 'gluecksspirale', 'siebener', 'hindernis', 'bergundtal', 'ballermann', 'lattenzaun', 'guterschnitt', 'parteienspiel', 'dreieuro', 'ebbeflut', 'hochsprung', 'poker', 'pfaelzer', 'tausend', 'abschreibung', 'lottokoenig', 'tageskurs', 'swingerclub', 'hektik', 'boesesieben', 'lasvegas', 'duell', 'boerse', 'viergewinnt', 'tresor', 'platteputzen','kuhstall','ansagen', 'spiele-einstellungen'],
  strafen: ['strafen-uebersicht', 'strafen-historie', 'strafen-abrechnung'],
  verwaltung: ['kataloge', 'spiele', 'getraenkepreise', 'strafpreise', 'termingruende', 'termine', 'einstellungen', 'dashboard', 'info', 'notizen', 'getraenkestation', 'wurfstation']
};

const defaultSubTab = {
  auswertung:'logbuch',
  organisation: 'anwesenheit',
  getraenke: 'getraenke-uebersicht',
  spiele: 'spiele-hub',
  strafen: 'strafen-uebersicht',
  verwaltung: 'kataloge'
};

function toggleOverlayMenu() {
  const nav = document.querySelector('.side-nav');
  if (!nav) return;

  const willOpen = !nav.classList.contains('menu-open');
  nav.classList.toggle('menu-open', willOpen);

  document.querySelectorAll('.side-menu-item').forEach(item => {
    item.classList.remove('expanded');

    const submenu = item.querySelector('.side-submenu');
    if (submenu) submenu.classList.add('hidden');
  });
}

function toggleSideMenu(mainKey) {
  if(mainKey==='logbuch'){showSideTab('auswertung','logbuch');return;}
  if(mainKey==='verwaltung'){showSideTab('verwaltung','kataloge');return;}
  const nav = document.querySelector('.side-nav');
  if (!nav) return;

  nav.classList.add('menu-open');

  document.querySelectorAll('.side-menu-item').forEach(item => {
    const isTarget = item.dataset.main === mainKey;

    item.classList.toggle('expanded', isTarget);

    const submenu = item.querySelector('.side-submenu');
    if (submenu) submenu.classList.toggle('hidden', !isTarget);
  });
}

function openActiveGame(el) {
  const keys=typeof GAME_SETUP_KEYS==='undefined'?(window.KCGameOverview?.catalog||[]).map(g=>g.key):GAME_SETUP_KEYS;
  const active=keys.filter(key=>{const s=typeof gameSetupState==='function'?gameSetupState(key):null;return s&&!s.finished&&(s.active||key==='tannenbaum'&&s.history?.length)&&(!s.eveningStartedAt||!currentEveningStartedAt||s.eveningStartedAt===currentEveningStartedAt);});
  const selected=active.includes(dashboardActiveGame)?dashboardActiveGame:active.sort((a,b)=>(Date.parse(gameSetupState(b)?.startedAt)||0)-(Date.parse(gameSetupState(a)?.startedAt)||0))[0];
  showSideTab('spiele',selected||'spiele-hub',el);
  if(selected)document.getElementById('tab-'+selected)?.scrollIntoView?.({block:'start',behavior:'auto'});
  else showToast('Zurzeit ist kein Spiel aktiv.','info');
  return selected||null;
}

function showSideTab(mainKey, subKey, el) {
  if(subKey!=='dashboard')window.KCSeasonalSettings?.stopPreview();
  if(mainKey==='logbuch'||mainKey==='strafen'&&subKey==='strafen-statistik')mainKey='auswertung';
  if(mainKey==='organisation'&&subKey==='gruppen')subKey='sitzordnung';
  if(mainKey==='auswertung'&&subKey==='logbuch')window.KCLogbookApp?.show();else window.KCLogbookApp?.hide();
  document.querySelectorAll('.main-panel').forEach(panel => {
    panel.classList.add('hidden');
  });

  const mainPanel = document.getElementById('main-' + mainKey);
  if (mainPanel) mainPanel.classList.remove('hidden');

  document.querySelectorAll('.side-menu-item').forEach(item => {
    item.classList.toggle('active', item.dataset.main === mainKey);
  });

  document.querySelectorAll('.side-submenu button').forEach(btn => {
    btn.classList.remove('active');
  });

  if (el) el.classList.add('active');
  document.querySelectorAll('.kc-admin-tab').forEach(btn=>btn.classList.toggle('active',btn.dataset.kcTab===subKey));

  Object.values(subTabMap).flat().forEach(id => {
    const node = document.getElementById('tab-' + id);
    if (node) node.classList.add('hidden');
  });

  const activeNode = document.getElementById('tab-' + subKey);
  if (activeNode) activeNode.classList.remove('hidden');
  window.KCGameStopwatchApp?.show(mainKey==='spiele'?subKey:'');
  if(subKey==='abschreibung'&&typeof renderIndividualGame==='function')renderIndividualGame('abschreibung');
  if(['getraenke-statistik','spiele-statistik'].includes(subKey)){refreshCashHistory();window.KCReportApp?.render();}
  if (subKey === 'termine') {kcRenderTermine();kcEnsureKegelSeries();}
  if (subKey === 'termingruende') kcRenderTerminGruende();
  if (subKey === 'dashboard') kcShowInfo();
  if (subKey === 'getraenkestation') window.KCStationAdmin?.show();
  if (subKey === 'wurfstation') window.KCWurfAdmin?.show();
  if(typeof renderGameFineSettings==='function')renderGameFineSettings();
  if (['info','notizen'].includes(subKey)) window.KCClubContentApp?.render();
  if (subKey === 'gruppen-einstellungen' && typeof renderGroupSettings === 'function') renderGroupSettings();
  if (['strafen-abrechnung','strafen-statistik'].includes(subKey) && typeof refreshCashHistory === 'function') refreshCashHistory();
    
// Nach Auswahl wieder einklappen
document.querySelectorAll('.side-menu-item').forEach(item => {
  item.classList.remove('expanded');

  const submenu = item.querySelector('.side-submenu');
  if (submenu) submenu.classList.add('hidden');
});

document.querySelector('.side-nav')?.classList.remove('menu-open');
    
}

// Rückwärtskompatibilität, falls irgendwo noch alte onclicks stehen
function showMainTab(mainKey, el) {
  if(mainKey!=='verwaltung')window.KCSeasonalSettings?.stopPreview();
  toggleSideMenu(mainKey);
}

function showSubTab(mainKey, subKey, el) {
  showSideTab(mainKey, subKey, el);
}

// ── RESET / UNDO ──
function showUndoToast() {
  const t = document.getElementById('toast');
  clearTimeout(toastTimer);
  t.innerHTML = `🧨 Alles gelöscht <button onclick="undoReset()" style="margin-left:10px;padding:4px 8px;border-radius:6px;border:none;background:var(--green);font-weight:700;cursor:pointer;">Undo</button>`;
  t.className = 'show success';

  toastTimer = setTimeout(() => {
    t.className = '';
    setTimeout(() => { t.innerHTML = ''; }, 250);
  }, 5000);
}

function openResetModal() {
  document.getElementById('reset-modal').classList.remove('hidden');
}

function closeResetModal() {
  document.getElementById('reset-modal').classList.add('hidden');
}

async function confirmReset() {
  lastState = JSON.stringify({ persons, spiele, DRINKS, prices, SPIELE_KATALOG, RUNDEN_GRUENDE, selectedLoser, teamDrinks });

  persons.forEach(p => {
    Object.keys(p.drinks).forEach(k => p.drinks[k] = 0);
    p.paid = 0;
    p.teamExtra = 0;
    p.roundExtra = 0;
    p.rounds = [];
    p.left = false;
    p.leftAt = '';
    p.present = false;
    p.attendanceStatus = 'unknown';
    p.tisch = '';
  });

    if (
      ACTIVE_CLUB &&
      navigator.onLine &&
      typeof window.firestoreApi
        ?.saveLivePerson ===
        'function'
    ) {
      const clubId =
        getClubFirestoreId(
          ACTIVE_CLUB
        );

      try {
        await Promise.all(
          persons.map(person =>
            window.firestoreApi
              .saveLivePerson(
                clubId,
                person.name,
                {
                  ...getLivePersonStatusPayload(
                    person
                  ),
                  forceCounterReset: true,

                  drinks: {
                    ...(person.drinks || {})
                  },

                  strafen: {
                    ...(person.strafen || {})
                  },
              
                  rounds:
                      Array.isArray(
                        person.rounds
                      )
                        ? person.rounds.map(
                            round => ({
                              ...round,

                              drinks: {
                                ...(round.drinks || {})
                              }
                            })
                          )
                        : [],
            
                }
              )
          )
        );
      } catch (error) {
        console.error(
          'Personen konnten beim Reset nicht synchronisiert werden:',
          error
        );

        showToast(
          '⚠️ Reset wurde nicht vollständig synchronisiert',
          'error'
        );
      }
    }

  spiele = [];
  teamDrinks = {};
  selectedLoser = null;
  roundDraftDrinks = {};

  closeResetModal();
  renderAll();
  showUndoToast();
  persistState();

  clearTimeout(undoTimer);
  undoTimer = setTimeout(() => { lastState = null; }, 5000);
}

function undoReset() {
  if (!lastState) return;

  const state = JSON.parse(lastState);
  persons = state.persons || [];
  spiele = state.spiele || [];
  DRINKS = state.DRINKS || DRINKS;
  prices = state.prices || prices;
  SPIELE_KATALOG = state.SPIELE_KATALOG || SPIELE_KATALOG;
  RUNDEN_GRUENDE = state.RUNDEN_GRUENDE || RUNDEN_GRUENDE;
  selectedLoser = state.selectedLoser || null;
  teamDrinks = state.teamDrinks || {};

  hydrateState();
  renderAll();
  showToast('↩️ Wiederhergestellt!', 'success');
  lastState = null;
  persistState();
}

// ── NETWORK EVENTS ──
window.addEventListener('online', async () => {
  if(window.KCSharedSync)return;
  showToast(
    '🌐 Wieder online. Serverstand wird geladen…',
    'success'
  );

  if (
    !ACTIVE_CLUB ||
    !window.firestoreApi
  ) {
    return;
  }

  try {
    const clubId =
      getClubFirestoreId(ACTIVE_CLUB);

    const remoteState =
      await window.firestoreApi
        .loadClubState(clubId);

    if (!remoteState) {
      showToast(
        '⚠️ Kein Serverstand vorhanden',
        'error'
      );
      return;
    }

    const remoteUpdatedAt = Number(
      remoteState.updatedClientAt || 0
    );

    isApplyingRemoteState = true;

    try {
      applyLoadedState(remoteState);

      if (
        typeof reapplyLivePersonCounters ===
        'function'
      ) {
        reapplyLivePersonCounters();
      }

      lastRemoteChangeAt =
        remoteUpdatedAt;

      lastLocalChangeAt = Math.max(
        lastLocalChangeAt,
        remoteUpdatedAt
      );

      renderAll();
      syncCurrentClubToStore();
      saveClubSystem();
    } finally {
      isApplyingRemoteState = false;
    }

    showToast(
      '☁️ Aktueller Serverstand übernommen',
      'success'
    );
  } catch (error) {
    isApplyingRemoteState = false;

    console.error(
      'Synchronisation nach Wiederverbindung fehlgeschlagen:',
      error
    );

    showToast(
      '❌ Serverstand konnte nicht geladen werden',
      'error'
    );
  }
});

window.addEventListener('offline', () => {
  if(window.KCSharedSync){showToast('Offline · Nur ansehen, bis der Serverstand wieder bestätigt ist.','error');return;}
  showToast('📴 Offline. Änderungen werden lokal gespeichert.', 'success');
});

function updateCountdownFixedPosition() {
  const box = document.getElementById('team-stopwatch-global');
  const placeholder = document.getElementById('team-stopwatch-placeholder');

  if (!box || !placeholder || box.classList.contains('hidden')) {
    if (box) box.classList.remove('is-fixed');
    if (placeholder) {
      placeholder.style.display = 'none';
      placeholder.style.height = '0px';
    }
    return;
  }

  const boxHeight = box.offsetHeight;
  const boxTop = placeholder.dataset.originalTop
    ? Number(placeholder.dataset.originalTop)
    : box.getBoundingClientRect().top + window.scrollY;

  placeholder.dataset.originalTop = String(boxTop);

  if (window.scrollY >= boxTop) {
    placeholder.style.display = 'block';
    placeholder.style.height = boxHeight + 'px';
    box.classList.add('is-fixed');
  } else {
    placeholder.style.display = 'none';
    placeholder.style.height = '0px';
    box.classList.remove('is-fixed');
  }
}

window.addEventListener('scroll', updateCountdownFixedPosition);
window.addEventListener('resize', () => {
  const placeholder = document.getElementById('team-stopwatch-placeholder');
  if (placeholder) delete placeholder.dataset.originalTop;
  updateCountdownFixedPosition();
});                                 
                                 
updateHeaderDateTime();
setInterval(updateHeaderDateTime, 1000);
bahnTimerInterval = setInterval(updateBahnDisplay, 1000);
teamStopwatchInterval = setInterval(updateTeamStopwatchDisplay, 250);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const reg =
        await navigator.serviceWorker.register(
          './sw.js?v=20261112-v220',
          {
            updateViaCache: 'none'
          }
        );

      await reg.update();

      if (reg.waiting) {
        reg.waiting.postMessage({
          type: 'SKIP_WAITING'
        });
      }

      reg.addEventListener(
        'updatefound',
        () => {
          const newWorker = reg.installing;

          if (!newWorker) {
            return;
          }

          newWorker.addEventListener(
            'statechange',
            () => {
              if (
                newWorker.state === 'installed' &&
                navigator.serviceWorker.controller
              ) {
                newWorker.postMessage({
                  type: 'SKIP_WAITING'
                });
              }
            }
          );
        }
      );
    } catch (err) {
      console.log(
        'SW registration failed:',
        err
      );
    }
  });

  navigator.serviceWorker.addEventListener(
    'controllerchange',
    () => {
      window.location.reload();
    }
  );
}

let quickPenaltyBusy = false;
let quickPenaltyType = '';
let customQuickPenalty = null;
let quickPenaltySelectedPersons =
  new Set();
let buyThrowSelectedPersons =
  new Set();

function getPenaltyKeyByType(type) {
  if(window.KCPenaltyCategories)return KCPenaltyCategories.key(STRAFEN,String(type||'').toLowerCase());
  if(window.KCThrows)return KCThrows.key(STRAFEN,String(type||'').toLowerCase());
  const search = String(type || '').toLowerCase();

  return STRAFEN.find(s => {
    if (s.bookingTarget) return false;
    const label = String(s.label || '').toLowerCase();

    if (search === '9er') {
      return label.includes('9er') || label.includes('kranz') || label.includes('durchgeworfen');
    }

    if (search === 'kranz') {
      return label.includes('9er') || label.includes('kranz') || label.includes('durchgeworfen');
    }

    if (search === 'durchgeworfen') {
      return label.includes('9er') || label.includes('kranz') || label.includes('durchgeworfen');
    }

    if (search === 'gosse') {
      return (label.includes('gosse') || label.includes('pudel'))&&!/könig|koenig/.test(label);
    }

    return false;
  })?.key || null;
}
  
function setSelectionGridColumns(
  grid,
  personCount
) {
  if (!grid) return;

  let columns = 1;

  if (personCount >= 2) {
    columns = 2;
  }

  if (personCount >= 5) {
    columns = 3;
  }

  if (personCount >= 10) {
    columns = 4;
  }

  grid.style.setProperty(
    '--selection-grid-columns',
    columns
  );
}
  
function openPenaltyQuick(type, customKey) {
  if (quickPenaltyBusy) return;
  const item = type === 'custom' ? STRAFEN.find(s => s.key === customKey && isCustomPenalty(s) && s.fastButton) : null;
  if (type === 'custom' && !item) return;
  const key = item ? item.key : getPenaltyKeyByType(type);
  quickPenaltyType = type;
  customQuickPenalty = item ? {
    key, target: item.bookingTarget, price: strafPrices[key], club: ACTIVE_CLUB, evening: currentEveningStartedAt
  } : null;
  quickPenaltySelectedPersons.clear();

  if (!key) {
    showToast(
      `Bitte zuerst eine Strafe "${type}" anlegen`,
      'error'
    );

    return;
  }

  const title =
    document.getElementById(
      'quick-penalty-title'
    );

  const grid =
    document.getElementById(
      'quick-penalty-person-grid'
    );

  if (title) title.textContent = `${STRAFEN.find(s=>s.key===key)?.label||type} eintragen`;
  const hint = document.getElementById('quick-penalty-hint');
  if (hint) {
    hint.textContent = !item ? 'Eine oder mehrere Personen auswählen.' :
      item.bookingTarget === 'others'
        ? `Wer hat die Strafe ausgelöst? Für jede gewählte Person zahlen alle anderen jeweils ${euros(strafPrices[key])}.`
        : `Wer zahlt? Jede gewählte Person zahlt ${euros(strafPrices[key])}.`;
  }

  if (!grid) {
    showToast(
      'Spielerauswahl nicht gefunden',
      'error'
    );

    return;
  }

  const activePersons = activePenaltyPersons();
  grid.innerHTML = '';
  setSelectionGridColumns(grid, activePersons.length);

  if (!activePersons.length) {
    grid.innerHTML = `
      <div class="quick-penalty-empty">
        Niemand anwesend
      </div>
    `;

    document
      .getElementById(
        'quick-penalty-modal'
      )
      ?.classList
      .remove('hidden');

    return;
  }

  activePersons.forEach(person => {
    const button =
      document.createElement(
        'button'
      );

    button.type =
      'button';

    button.className =
      'quick-penalty-person-btn';

    button.dataset.personName =
      person.name;

    button.innerHTML = `
      ${getAvatarHtml(
        person.name
      ).replace(
        /class="person-avatar[^"]*"/,
        'class="quick-penalty-avatar"'
      )}

      <span>
        ${person.name}
      </span>
    `;

    button.onclick = () => {
      toggleQuickPenaltyPerson(
        person.name,
        button
      );
    };

    grid.appendChild(
      button
    );
  });

  document
    .getElementById(
      'quick-penalty-modal'
    )
    ?.classList
    .remove('hidden');
}

function toggleQuickPenaltyPerson(
  personName,
  button
) {
  if (
    quickPenaltySelectedPersons
      .has(personName)
  ) {
    quickPenaltySelectedPersons
      .delete(personName);

    button?.classList
      .remove('selected');
  } else {
    quickPenaltySelectedPersons
      .add(personName);

    button?.classList
      .add('selected');
  }
}

function closeQuickPenaltyModal() {
  document
    .getElementById(
      'quick-penalty-modal'
    )
    ?.classList
    .add('hidden');

  quickPenaltyType = '';
  customQuickPenalty = null;

  quickPenaltySelectedPersons
    .clear();

  document
    .querySelectorAll(
      '.quick-penalty-person-btn.selected'
    )
    .forEach(button => {
      button.classList.remove('selected');
    });
}

// One event per selected player, as for the fixed 9er button. Each player
// is exempt only from their own event. Send one atomic change per payer.
function penaltyChanges(key, selectedNames, activePersons, others) {
  if (!others) return selectedNames.map(personName => ({personName, category:'strafen', key, delta:1}));
  return activePersons.map(p => ({
    personName:p.name, category:'strafen', key,
    delta:selectedNames.length - Number(selectedNames.includes(p.name))
  })).filter(change => change.delta > 0);
}

async function bookCustomPenalty(item, selectedNames) {
  const active = activePenaltyPersons();
  if (!selectedNames.length || selectedNames.some(name => !active.some(p => p.name === name))) {
    showToast('Bitte anwesende Spieler auswählen', 'error');
    return false;
  }
  const changes = penaltyChanges(item.key, selectedNames, active, item.bookingTarget === 'others');
  if (!changes.length) {
    showToast('Kein anderer Spieler anwesend', 'error');
    return false;
  }
  return changeMultipleSyncedPersonCounters(changes, '✅ ' + item.label + ' gebucht');
}

async function confirmQuickPenalty() {
  if(quickPenaltyBusy)return;
  if (customQuickPenalty) {
    const {key, target, price, club, evening} = customQuickPenalty;
    const item = STRAFEN.find(s => s.key === key);
    if (!item?.fastButton || item.bookingTarget !== target || strafPrices[key] !== price ||
        club !== ACTIVE_CLUB || evening !== currentEveningStartedAt) {
      closeQuickPenaltyModal();
      showToast('Strafe oder Kegelabend geändert. Bitte neu auswählen.', 'error');
      return;
    }
    quickPenaltyBusy = true;
    setPenaltyModalBusy('quick-penalty-modal', true);
    try {
      if (await bookCustomPenalty(item, [...quickPenaltySelectedPersons])) closeQuickPenaltyModal();
    } finally {
      quickPenaltyBusy = false;
      setPenaltyModalBusy('quick-penalty-modal', false);
    }
    return;
  }
  const type=String(quickPenaltyType||'').toLowerCase(),key=getPenaltyKeyByType(type);
  const selectedNames=[...quickPenaltySelectedPersons],activePersons=activePenaltyPersons();
  if(!selectedNames.length){showToast('Bitte mindestens eine Person auswählen','error');return;}
  if(!key){showToast('Strafe nicht gefunden','error');return;}
  if(selectedNames.some(name=>!activePersons.some(p=>p.name===name))){showToast('Nur anwesende Kegler dürfen Strafen erhalten','error');return;}
  const physical=['gosse','9er','kranz','durchgeworfen'].includes(type),others=physical&&type!=='gosse';
  const changes=penaltyChanges(key,selectedNames,activePersons,others);
  quickPenaltyBusy=true;setPenaltyModalBusy('quick-penalty-modal',true);
  try{
    const success=!changes.length||await changeMultipleSyncedPersonCounters(changes,'✅ '+(KCPenaltyCategories.labels[type]||type)+' gebucht');
    if(!success)return;
    if(physical)for(const name of selectedNames)addPenaltyStatsEntry(type,name,changes.map(c=>c.personName),true);
    closeQuickPenaltyModal();persistState();
  }finally{quickPenaltyBusy=false;setPenaltyModalBusy('quick-penalty-modal',false);}
}

function activePenaltyPersons(){return persons.filter(p=>p.present&&!p.left&&!p.inactive&&!p.isDrinksOnly).sort((a,b)=>a.name.localeCompare(b.name,'de'));}
function setPenaltyModalBusy(id,busy){for(const button of document.querySelectorAll('#'+id+' button'))button.disabled=busy;}
let loserQuickSelection=[new Set(),new Set(),new Set()],loserQuickBusy=false;
function openLoserQuickModal(){
  if(loserQuickBusy)return;
  loserQuickSelection=[new Set(),new Set(),new Set()];renderLoserQuick();
  document.getElementById('loser-quick-modal')?.classList.remove('hidden');
}
function closeLoserQuickModal(){if(!loserQuickBusy)document.getElementById('loser-quick-modal')?.classList.add('hidden');}
function renderLoserQuick(){
  const host=document.getElementById('loser-quick-groups');if(!host)return;host.replaceChildren();
  const roster=activePenaltyPersons();
  for(let rank=0;rank<3;rank++){
    const section=document.createElement('section'),title=document.createElement('h4'),grid=document.createElement('div');
    const key=getPenaltyKeyByType('loser'+(rank+1));title.textContent=(rank+1)+'. Verlierer'+(key?' · '+euros(strafPrices[key]||0):' · Strafpreis fehlt');
    grid.className='quick-penalty-person-grid';setSelectionGridColumns(grid,roster.length);
    for(const p of roster){
      const button=document.createElement('button');button.type='button';button.className='quick-penalty-person-btn';button.dataset.personName=p.name;
      const avatar=document.createElement('span');avatar.innerHTML=getAvatarHtml(p.name).replace(/class="person-avatar[^"]*"/,'class="quick-penalty-avatar"');
      const name=document.createElement('span');name.textContent=p.name;button.append(avatar,name);
      const selected=loserQuickSelection[rank].has(p.name);button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));button.disabled=!key||loserQuickBusy;
      button.onclick=()=>{if(loserQuickBusy)return;const was=loserQuickSelection[rank].has(p.name);for(const group of loserQuickSelection)group.delete(p.name);if(!was)loserQuickSelection[rank].add(p.name);renderLoserQuick();};
      grid.append(button);
    }
    if(!roster.length)grid.textContent='Niemand anwesend';section.append(title,grid);host.append(section);
  }
}
async function confirmLoserQuick(){
  if(loserQuickBusy)return;
  const roster=activePenaltyPersons(),changes=[];
  for(let rank=0;rank<3;rank++)for(const personName of loserQuickSelection[rank]){
    const key=getPenaltyKeyByType('loser'+(rank+1));
    if(!key||!roster.some(p=>p.name===personName)){showToast('Auswahl oder Strafpreis ist nicht mehr gültig. Bitte erneut auswählen.','error');return;}
    changes.push({personName,category:'strafen',key,delta:1});
  }
  if(!changes.length){showToast('Bitte mindestens einen Verlierer auswählen','error');return;}
  loserQuickBusy=true;setPenaltyModalBusy('loser-quick-modal',true);
  try{
    if(await changeMultipleSyncedPersonCounters(changes,'✅ Verliererstrafen gebucht'))document.getElementById('loser-quick-modal')?.classList.add('hidden');
  }finally{loserQuickBusy=false;setPenaltyModalBusy('loser-quick-modal',false);}
}

// Fast-Button: verlorenes Teamspiel (nur Geldstrafe, keine Getränkebuchung).
let teamLossQuickSelection = null;
let teamLossQuickBusy = false;
function openTeamLossQuickModal() {
  teamLossQuickSelection = null;
  const modal = document.getElementById('team-loss-quick-modal');
  if (!modal) return;
  const select = document.getElementById('team-loss-quick-game');
  if (select) {
    select.replaceChildren();
    SPIELE_KATALOG.slice().sort((a,b) => a.localeCompare(b,'de')).forEach(name => {
      const option = document.createElement('option'); option.value = name; option.textContent = name; select.appendChild(option);
    });
  }
  modal.classList.remove('hidden');
  updateTeamLossQuickModal();
}
function closeTeamLossQuickModal() {
  if (teamLossQuickBusy) return;
  document.getElementById('team-loss-quick-modal')?.classList.add('hidden');
}
function chooseTeamLossQuick(teamKey) {
  if (teamLossQuickBusy || !['T1', 'T2'].includes(teamKey)) return;
  teamLossQuickSelection = teamKey;
  updateTeamLossQuickModal();
}
function updateTeamLossQuickModal() {
  for (const key of ['T1', 'T2']) {
    const btn = document.getElementById('team-loss-quick-' + key.toLowerCase());
    if (!btn) continue;
    btn.textContent = getGroupLabel(key);
    btn.classList.toggle('active', teamLossQuickSelection === key);
    btn.disabled = teamLossQuickBusy;
  }
  const members = teamLossQuickSelection ? getActiveTeamMembers(teamLossQuickSelection) : [];
  const info = document.getElementById('team-loss-quick-info');
  if (info) info.textContent = teamLossQuickSelection
    ? `${members.length} aktive Spieler: ${members.map(p => p.name).join(', ') || 'keine'}`
    : 'Bitte Verliererteam auswählen.';
  const confirm = document.getElementById('team-loss-quick-confirm');
  if (confirm) {
    confirm.disabled = teamLossQuickBusy || !teamLossQuickSelection || !members.length || !getFirstLoserStrafeKey() || !document.getElementById('team-loss-quick-game')?.value;
    confirm.textContent = teamLossQuickBusy ? '⏳ Wird gebucht…' : '✅ Strafen buchen';
  }
}
async function confirmTeamLossQuick() {
  if (teamLossQuickBusy || !teamLossQuickSelection) return;
  teamLossQuickBusy = true;
  updateTeamLossQuickModal();
  try {
    const team = teamLossQuickSelection;
    const game = document.getElementById('team-loss-quick-game')?.value;
    const members = getActiveTeamMembers(team).map(p => p.name);
    if (!game || !members.length) return;
    const success = await addFirstLoserPenaltyToTeam(team);
    if (success) {
      strafenHistory.unshift({ type: 'teamspiel_strafe', spieltyp: game, loser: team, teamName:getGroupLabel(team), members, date: new Date().toISOString() });
      persistState();
      closeTeamLossQuickModalAfterSuccess();
    }
  } finally {
    teamLossQuickBusy = false;
    updateTeamLossQuickModal();
  }
}
function closeTeamLossQuickModalAfterSuccess() {
  document.getElementById('team-loss-quick-modal')?.classList.add('hidden');
  teamLossQuickSelection = null;
}

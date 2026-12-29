/* Die Anzeige darf sich drehen, ohne die gespeicherte Wurfreihenfolge zu ändern. */
(() => {
  function order(players,current,{running=false,name=p=>typeof p==='string'?p:p.name,unavailable=()=>false}={}){
    const waiting=players.filter(p=>!unavailable(p)),done=players.filter(unavailable);
    const index=running?waiting.findIndex(p=>name(p)===current):-1;
    return [...(index>0?[...waiting.slice(index),...waiting.slice(0,index)]:waiting),...done];
  }

  const escape=value=>String(value).replace(/[&"<>]/g,c=>({'&':'&amp;','"':'&quot;','<':'&lt;','>':'&gt;'}[c]));
  const row=name=>' data-player-row="'+escape(name)+'"';
  const score=(name,metric='score')=>' data-tv-score="'+escape(JSON.stringify([name,metric]))+'"';
  function starter(state){
    if(state.gameKey==='gluecksspirale')return state.teams?.[0]?.id||'';
    if(state.gameKey==='lasvegas'){
      const first=state.startPairs?.[0]?.names?.[0];
      return (first&&state.pairs?.find(team=>team.names?.includes(first))?.id)||state.pairs?.find(team=>team.id==='pair0')?.id||'';
    }
    const first=state.partyAlternating?state.participantTeams?.[state.teamOrder?.[0]]?.[0]:null;
    const player=first||state.startPlayer||state.starter||state.startTeams?.[0]?.names?.[0]||state.startPlayers?.[0]||state.originalPlayerOrder?.[state.startIndex||0]||state.playerOrder?.[0]||state.order?.[0]||state.players?.[state.startIndex||0];
    return typeof player==='string'?player:player?.name||'';
  }
  function group(key,state,{motionOnly=false,simpleMotion=false,turn=state.history?.length}={}){
    const solo=key==='sichern'?state.mode!=='team':key==='platteputzen'?!state.teams:window.KCGameOverview?.category(key)==='solo';
    return (solo?' data-solo-player-rows':'')+' data-player-rows="'+escape(key)+'" data-player-game="'+escape(state.id||state.startedAt||'')+'"'+
      ' data-player-starter="'+escape(starter(state))+'" data-player-start-label="'+(state.mode==='team'||key==='gluecksspirale'||key==='lasvegas'?'Startteam':'Startspieler')+'"'+
      (Number.isInteger(turn)?' data-player-turn="'+turn+'"':'')+(motionOnly?' data-player-motion-only':'')+
      (simpleMotion?' data-player-simple-motion':'');
  }
  function marker(selected,label='Startspieler'){
    return selected?'<span class="player-start-marker" title="'+escape(label)+'" aria-label="'+escape(label)+'"></span>':'';
  }
  function markStarter(parent){
    const starter=parent.dataset.playerStarter;
    if(!starter||parent.hasAttribute('data-player-inline-starter'))return;
    for(const row of parent.children){
      if(!row.hasAttribute('data-player-row'))continue;
      const label=row.querySelector('th,td')||row.querySelector('.abschreibung-name,.haus-player,.extra-fence-name,.sichern-card-top,.tg-spiral-team-top')||row.firstElementChild;
      if(!label)continue;
      label.classList.add('player-start-slot');
      const selected=row.dataset.playerRow===starter;
      const old=label.querySelector('.player-start-marker');
      if(!selected)old?.remove();
      else if(!old)label.insertAdjacentHTML('afterbegin',marker(true,parent.dataset.playerStartLabel));
    }
  }

  function styleLabel(label,name,people,avatar){
    const styled=label.classList.contains('solo-player-label');
    const person=people.find(p=>p.name===name)||{name};
    label.classList.add('solo-player-label','player-start-slot');
    const color=window.KCPlayerColors?.forPerson(person)||'#405ab0';
    label.style.setProperty('--solo-player-color',color);
    const row=label.closest('[data-player-row]')||label.closest('tr');
    label.closest('table')?.classList.add('player-score-table');
    row?.classList.add('player-score-row');
    row?.style.setProperty('--player-row-color',color);
    for(const dot of label.querySelectorAll('.mensch-color-dot'))dot.remove();
    if(styled)return;
    const flag=label.querySelector('.player-start-marker');
    if(flag&&flag.parentElement!==label)label.prepend(flag);
    if(label.querySelector('.seat-avatar,.gs-avatar,.kc-avatar-image,.haus-avatar,.exp-avatar,.solo-player-avatar'))return;
    const image=document.createElement('span');
    image.className='solo-player-avatar';
    if(avatar)image.append(avatar(person,name));
    else if(typeof gameSetupAvatar==='function')image.innerHTML=gameSetupAvatar(name);
    const initials=image.querySelector('.seat-avatar-initials,.gs-avatar>span')||image;
    initials.dataset.soloInitials=initials.textContent.trim()||name.slice(0,2).toUpperCase();
    if(initials!==image)initials.textContent='';
    label.prepend(image);
  }
  function styleSoloRows(root,people=[],avatar){
    const groups=root.matches?.('[data-solo-player-rows]')?[root]:root.querySelectorAll('[data-solo-player-rows]');
    for(const group of groups){
      markStarter(group);
      group.closest('table')?.classList.add('player-score-table');
      for(const row of group.children){
        const name=row.dataset.playerRow;
        if(!name||row.classList.contains('haus-score-row'))continue;
        const label=row.querySelector('th,td,.abschreibung-name,.extra-fence-name,.sichern-card-top')||row.firstElementChild;
        if(label)styleLabel(label,name,people,avatar);
      }
    }
    if(root.matches?.('[data-solo-player-label]'))styleLabel(root,root.dataset.soloPlayerLabel,people,avatar);
    for(const label of root.querySelectorAll('[data-solo-player-label]'))styleLabel(label,label.dataset.soloPlayerLabel,people,avatar);
  }
  const timings=settings=>window.KCDashboardLayout?.playerRows(settings?.playerRows)||{holdSeconds:1.5,moveSeconds:0.8};
  let tvSettings;
  function configure(settings){tvSettings=settings;}

  function createMotion({schedule=setTimeout,cancel=clearTimeout,reduced=()=>false,timing=()=>timings(),now=()=>Date.now()}={}){
    const views=new Map(),same=(a,b)=>a.length===b.length&&a.every((key,i)=>key===b[i]);
    function place(parent,rows,keys){
      for(let i=0;i<keys.length;i++){
        const element=rows.get(keys[i]),at=parent.children[i];
        if(element!==at)parent.insertBefore(element,at||null);
      }
    }
    function positions(view){view.positions=new Map([...view.rows].map(([key,row])=>[key,row.getBoundingClientRect()]));}
    function play(view){
      const {movement,rows}=view;
      if(!movement)return;
      const elapsed=Math.max(0,now()-movement.startedAt);
      if(elapsed>=movement.duration)return;
      for(const [key,path] of movement.paths){
        const element=rows.get(key);
        if(typeof element.animate!=='function')continue;
        const animation=element.animate(path,{duration:movement.duration,easing:'cubic-bezier(.45,0,.35,1)'});
        if(animation&&elapsed)animation.currentTime=elapsed;
      }
    }
    function move(view,duration){
      view.timer=null;
      const {parent,rows,keys}=view;
      if(!parent.isConnected)return;
      const first=duration>0?new Map(keys.map(key=>[key,rows.get(key).getBoundingClientRect()])):null;
      const focused=parent.contains(document.activeElement)?document.activeElement:null;
      place(parent,rows,keys);
      if(focused&&document.activeElement!==focused)focused.focus({preventScroll:true});
      if(!first)return;
      const paths=new Map(),simple=parent.hasAttribute('data-player-simple-motion');
      for(const key of keys){
        const before=first.get(key),after=rows.get(key).getBoundingClientRect();
        const x=before.left-after.left,y=before.top-after.top;
        if(Math.abs(x)+Math.abs(y)<1)continue;
        const start={transform:'translate('+x+'px,'+y+'px)'};
        const end={transform:'translate(0,0)'};
        paths.set(key,!simple&&y< -35?[start,{transform:'translate('+Math.min(12,Math.abs(y)/6)+'px,'+(y*.5)+'px)',offset:.5},end]:[start,end]);
      }
      positions(view);
      view.movement={paths,duration,startedAt:now()};
      play(view);
    }
    // Stock TV only: reveal the next hint after the existing row movement,
    // and animate the settled balance across the row once the stake is confirmed.
    function showStockHint(view,at=0){
      view.hintAt=at;
      const hint=view.stockHint;
      if(!hint)return;
      const remaining=at-now();
      hint.hidden=remaining>0;
      if(remaining>0)view.hintTimer=schedule(()=>{
        if(views.get(view.parent.dataset.playerRows)===view&&hint.isConnected)hint.hidden=false;
      },remaining);
    }
    function stockBalances(view,previous,animate){
      view.stockRight=new Map();
      for(const [name,row] of view.rows){
        const right=row.querySelector('.stock-after .exp-number'),left=row.querySelector('.stock-before .exp-number');
        if(!right||!left)continue;
        const bounds=right.getBoundingClientRect();
        view.stockRight.set(name,{text:right.textContent,x:bounds.left+bounds.width/2});
        const old=previous?.stockRight?.get(name);
        if(!animate||!old||old.text==='—'||right.textContent!=='—'||old.text!==left.textContent||typeof left.animate!=='function')continue;
        const before=left.getBoundingClientRect(),distance=old.x-before.left-before.width/2;
        if(Math.abs(distance)>1)left.animate([{transform:'translateX('+distance+'px)'},{transform:'translateX(0)'}],{duration:420,easing:'ease-out'});
      }
    }
    function showGains(view,previous,stable){
      cancel(previous?.gainTimer);
      if(!view.gainNodes.size)return;
      const forward=stable&&Number(view.turn)>Number(previous.turn);
      const sameTurn=stable&&view.turn===previous.turn;
      const visible=[];
      for(const [name,node] of view.gainNodes){
        const delta=view.counts.get(name)-previous?.counts.get(name);
        if(forward&&delta>0)view.gains.set(name,{delta,until:now()+1300});
        else if(sameTurn&&delta===0&&previous.gains.has(name))view.gains.set(name,previous.gains.get(name));
        const gain=view.gains.get(name);
        if(!gain||gain.until<=now())continue;
        node.textContent='+'+gain.delta;
        node.hidden=false;
        visible.push([node,gain.until]);
      }
      const expire=()=>{
        const at=now();
        for(const [node,until] of visible)if(until<=at)node.hidden=true;
        const upcoming=visible.filter(([,until])=>until>at);
        if(upcoming.length)view.gainTimer=schedule(expire,Math.min(...upcoming.map(([,until])=>until))-at);
      };
      expire();
    }
    function showPulses(view,previous,stable){
      cancel(previous?.pulseTimer);let remaining=0;
      const at=now(),forward=stable&&Number(view.turn)>Number(previous.turn);
      for(const [name,row] of view.rows){
        const token=row.dataset.playerPulse,prior=previous?.rows.get(name)?.dataset.playerPulse;
        const pulse=forward&&token&&token!==prior?{token,startedAt:at,until:at+1800}:stable&&token&&token===prior?previous?.pulses.get(name):null;
        if(!pulse||pulse.until<=at||reduced())continue;
        view.pulses.set(name,pulse);row.classList.add('player-row-pulse');row.style.setProperty('--player-pulse-delay',(pulse.startedAt-at)+'ms');remaining=Math.max(remaining,pulse.until-at);
      }
      if(remaining)view.pulseTimer=schedule(()=>{for(const name of view.pulses.keys())view.rows.get(name)?.classList.remove('player-row-pulse');},remaining);
      return remaining;
    }
    return function update(parent){
      markStarter(parent);
      const key=parent.dataset.playerRows,previous=views.get(key);
      const rows=new Map([...parent.children].map(element=>[element.dataset.playerRow,element]));
      if(rows.has(undefined)||rows.size!==parent.children.length){cancel(previous?.timer);cancel(previous?.gainTimer);cancel(previous?.pulseTimer);cancel(previous?.hintTimer);views.delete(key);return;}
      const keys=[...rows.keys()],game=parent.dataset.playerGame,turn=parent.dataset.playerTurn;
      const visible=!!parent.getClientRects().length&&!reduced();
      const stable=previous?.game===game&&keys.length===previous.keys.length&&keys.every(name=>previous.rows.has(name));
      const shown=stable?previous.shown:keys;
      const view={parent,rows,keys,shown,game,turn,signature:new Map(keys.map(name=>[name,
        [...rows.get(name).children].slice(1).map(cell=>cell.textContent).join('\u0000')])),
        gainNodes:new Map(),counts:new Map(),gains:new Map(),pulses:new Map()};
      views.set(key,view);
      if(key==='boerse'){
        const board=parent.closest('.exp-boerse.exp-tv');
        if(board){
          view.stockHint=board.querySelector('.stock-overtake');
          cancel(previous?.hintTimer);
          stockBalances(view,previous,stable&&visible&&turn===previous.turn);
        }
      }
      const pulseMs=showPulses(view,previous,stable&&visible);
      if(parent.hasAttribute('data-player-static')){cancel(previous?.timer);positions(view);return;}
      if(key==='pfaelzer'){
        for(const [name,element] of rows){
          const node=element.querySelector('[data-pfaelzer-gain]');
          if(node){view.gainNodes.set(name,node);view.counts.set(name,Number(node.dataset.pfaelzerGain));}
        }
        showGains(view,previous,stable&&!!parent.getClientRects().length);
      }
      if(!stable&&visible&&parent.hasAttribute('data-player-allow-removal')&&previous?.game===game&&keys.length<previous.keys.length&&keys.every(name=>previous.rows.has(name))){
        cancel(previous.timer);const paths=new Map();
        for(const name of keys){const a=previous.positions?.get(name),b=rows.get(name).getBoundingClientRect();if(a&&(a.top!==b.top||a.left!==b.left))paths.set(name,[{transform:'translate('+(a.left-b.left)+'px,'+(a.top-b.top)+'px)'},{transform:'translate(0,0)'}]);}
        view.movement={paths,duration:timing().moveSeconds*1000,startedAt:now()};positions(view);play(view);return;
      }
      positions(view);
      if(!stable||!visible||same(keys,shown)){
        cancel(previous?.timer);
        view.shown=keys;
        if(stable&&visible&&turn===previous.turn&&parent!==previous.parent){
          view.movement=previous.movement;
          play(view);
        }
        if(view.stockHint)showStockHint(view,stable&&visible&&turn===previous.turn?previous.hintAt||0:0);
        return;
      }
      const motionOnly=parent.hasAttribute('data-player-motion-only');
      const booked=turn!==undefined&&previous.turn!==undefined
        ? Number(turn)>Number(previous.turn)
        : keys.some(name=>previous.signature.get(name)!==view.signature.get(name));
      const continuing=previous.timer!=null&&turn===previous.turn;
      cancel(previous.timer);
      if(!motionOnly&&!booked&&!continuing){view.shown=keys;return;}
      const {holdSeconds,moveSeconds}=timing();
      place(parent,rows,shown);positions(view);
      if(view.stockHint)view.stockHint.hidden=true;
      const release=()=>{
        if(views.get(key)!==view)return;
        view.shown=keys;
        const duration=parent.hasAttribute('data-player-simple-motion')?Math.min(moveSeconds*1000,220):moveSeconds*1000;
        move(view,duration);
        if(view.stockHint)showStockHint(view,now()+duration);
      };
      view.releaseAt=continuing?previous.releaseAt:now()+(motionOnly?0:Math.max(holdSeconds*1000,pulseMs)+Math.max(0,Number(parent.dataset.playerExtraHold)||0));
      view.timer=schedule(release,Math.max(0,view.releaseAt-now()));
    };
  }

  function createCounters({request=fn=>window.requestAnimationFrame(fn),now=()=>performance.now(),reduced=()=>false,duration=440}={}){
    let previousGame=null,values=new Map();
    return function update(board){
      const game=board.dataset.scoreGame,previous=game===previousGame?values:new Map();
      previousGame=game;
      values=new Map();
      for(const node of board.querySelectorAll('[data-tv-score]')){
        const text=node.firstChild,key=node.dataset.tvScore;
        if(text?.nodeType!==3||node.childNodes.length!==1)continue;
        const match=/^(-?\d+)(?:,(\d{1,2}))?(.*)$/.exec(text.data);
        if(!match||!/^\s*(?:Holz|Punkte|Pkt\.|Latten|Tore|€|\/\s*\d+)?\s*$/.test(match[3]))continue;
        const [,whole,fraction,suffix]=match;
        const target=Number(fraction?whole+'.'+fraction:whole);
        if(!Number.isFinite(target))continue;
        const old=previous.get(key),at=now();
        const value={target,from:target,since:at,shown:target,node};
        values.set(key,value);
        if(!old||reduced()||!board.getClientRects().length)continue;
        if(old.target===target){
          value.from=old.from;value.since=old.since;
        }else value.from=old.shown;
        if(value.from===target||at>=value.since+duration)continue;
        const finalText=text.data,decimals=fraction?.length||0;
        const paint=()=>{
          if(values.get(key)!==value||!node.isConnected)return;
          const ratio=Math.min(1,Math.max(0,(now()-value.since)/duration));
          value.shown=ratio===1?target:value.from+(target-value.from)*ratio;
          text.data=ratio===1?finalText:value.shown.toFixed(decimals).replace('.',',')+suffix;
          if(ratio<1)request(paint);
        };
        paint();
      }
    };
  }

  window.KCPlayerRows=Object.freeze({order,row,group,score,starter,marker,markStarter,styleSoloRows,createMotion,createCounters,configure,timings});
  if(typeof document==='undefined'||!document.body||typeof MutationObserver!=='function')return;
  const selector='[data-player-rows]';
  const reduced=()=>!!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const update=createMotion({reduced,timing:()=>timings(typeof dashboardSettings==='undefined'?tvSettings:dashboardSettings)});
  const counters=createCounters({reduced});
  new MutationObserver(records=>{
    let dashboard=null;
    for(const record of records)for(const node of record.addedNodes){
      if(node.nodeType!==1||!node.isConnected)continue;
      if(!node.closest('#game-body'))styleSoloRows(node,typeof persons==='undefined'?[]:persons);
      if(node.matches(selector))update(node);
      for(const parent of node.querySelectorAll(selector))update(parent);
      if(record.target.id==='game-body')dashboard=record.target;
    }
    if(dashboard)counters(dashboard);
  }).observe(document.body,{childList:true,subtree:true});
})();

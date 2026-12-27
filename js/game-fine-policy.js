/* Gemeinsame Deckel-/OnTop-Wertung. Keine zusätzliche Strafbuchung: Zählerbeträge werden bei OnTop nur umgeordnet. */
(() => {
 const titles={platteputzen:'Platte putzen',kuhstall:'Kühe melken',ansagen:'Ansagen',abschreibung:'Abschreibung',lottokoenig:'Lottokönig',tageskurs:'Tageskurs',swingerclub:'Swinger Club',hektik:'Nur keine Hektik',boesesieben:'Böse Sieben',lasvegas:'Las Vegas',boerse:'Kegel-Börse',viergewinnt:'Vier gewinnt',tresor:'Der Tresor',duell:'Mannschafts-Duell',tannenbaum:'Tannenbaum',darts:'Darts',lotterie:'Lotterie',tiberius:'Tiberius',mensch:'Mensch ärgere dich nicht',plusminus:'+ − × ÷',haushoch:'Hohe Hausnummer',haustief:'Tiefe Hausnummer',sichern:'Sichern',fuchsjagd:'Fuchsjagd',tor:'Tor',sechstage:'Sechs-Tage-Rennen',blackjack:'17 + 4 / Blackjack',gluecksspirale:'Glücksspirale',siebener:'7er-Spiel',hindernis:'Hindernislauf',bergundtal:'Berg und Tal',ballermann:'Ballermann 6',lattenzaun:'Lattenzaun',guterschnitt:'Der gute Schnitt',parteienspiel:'Parteienspiel',dreieuro:'3-Euro-Spiel',ebbeflut:'Ebbe und Flut',hochsprung:'Hochsprung',poker:'Poker',pfaelzer:'Pfälzerspiel',tausend:'1000 in 9 Würfen'};
 const icons={platteputzen:'🍽️',kuhstall:'🐄',ansagen:'🎯',abschreibung:'📉',lottokoenig:'🍀',tageskurs:'💶',swingerclub:'🤝',hektik:'🎳',boesesieben:'7️⃣',lasvegas:'🎰',boerse:'📈',viergewinnt:'🔴',tresor:'🔐',duell:'🃏',tannenbaum:'🌲',darts:'🎯',lotterie:'🎰',tiberius:'🏛️',mensch:'🎲',plusminus:'➕',haushoch:'🔢',haustief:'🔽',sichern:'🔒',fuchsjagd:'🦊',tor:'⚽',sechstage:'🏁',blackjack:'🃏',gluecksspirale:'🌀',siebener:'🎲',hindernis:'🏃',bergundtal:'🏔️',ballermann:'🏖️',lattenzaun:'🪵',guterschnitt:'✂️',parteienspiel:'⚖️',dreieuro:'💶',ebbeflut:'🌊',hochsprung:'🏅',poker:'🃏',pfaelzer:'🎯',tausend:'🔢'};
 const cents=n=>Math.round((Number(n)||0)*100),name=n=>String(n||'').trim().toLocaleLowerCase('de'),enabled=(settings,key)=>!['haushoch','haustief'].includes(key)&&settings?.[key]===true;
 function key(item,forced){if(Object.hasOwn(titles,forced))return forced;if(Object.hasOwn(titles,item?.gameKey))return item.gameKey;const reason=name(item?.reason||item?.title||item?.spieltyp);return Object.keys(titles).find(k=>reason===name(titles[k])||reason.startsWith(name(titles[k])+' ')||reason.startsWith(name(titles[k])+' ·'))||(/^6-tage-rennen/.test(reason)?'sechstage':'');}
 function onTop(item,settings,forced){if(/gossen(könig|koenig)/i.test(String(item?.reason||'')))return true;const game=key(item,forced);if(['haushoch','haustief'].includes(game))return false;if(item?.gameFineFrozen)return item.onTop===true||item.gameFineOnTop===true;return game?enabled(settings,game):item?.onTop===true;}
 // Match receipts one-to-one: equal amounts in two games are two charges.
 function legacyMissing(person,state){
  const used=new Set(),seen=new Set(),free=person.freeStrafen||[],out=[];
  for(const entry of state.strafenHistory||[]){
   if(!['lotterie','tiberius'].includes(entry.type)||entry.id&&seen.has(entry.id))continue;
   if(entry.id)seen.add(entry.id);
   for(const x of entry.assignedTo||[]){
    if(name(x.name)!==name(person.name)||!Number(x.amount))continue;
    const match=free.findIndex((r,i)=>!used.has(i)&&(x.id&&r.id===x.id||(!x.id||!r.id)&&key(r)===entry.type&&cents(r.amount)===cents(x.amount)&&onTop(r,state.gameFineSettings)===onTop({...entry,...x},state.gameFineSettings,entry.type)));
    if(match>=0){used.add(match);continue;}
    out.push({...entry,...x,id:x.id,reason:titles[entry.type],gameKey:entry.type,amountCents:cents(x.amount),onTop:onTop({...entry,...x},state.gameFineSettings,entry.type)});
   }
  }
  return out;
 }
 function charges(person,state,ledger=state.individualGameLedger||[]){
  const settings=state.gameFineSettings||{},rows=(person.freeStrafen||[]).map(x=>({...x,amountCents:cents(x.amount),gameKey:key(x),onTop:onTop(x,settings)}));
  rows.push(...(person.tannenbaumCharges||[]).map(x=>({...x,amountCents:cents(x.amount),gameKey:'tannenbaum',onTop:onTop(x,settings,'tannenbaum')})));
  rows.push(...legacyMissing(person,state));
  for(const x of ledger){if(x.eveningStartedAt!==state.currentEveningStartedAt||name(x.personName)!==name(person.name))continue;if(rows.some(r=>r.individualChargeId===x.id))continue;rows.push({...x,gameKey:key(x),amountCents:Number(x.amountCents)||0,onTop:onTop(x,settings),individualChargeId:x.id});}
  return rows;
 }
 function counterRows(entry,catalog){
  if(Array.isArray(entry.counterCharges))return entry.counterCharges.map(x=>({name:x.personName||x.name,key:x.key,count:Number(x.count??x.delta)||0}));
  const game=entry.gameKey||entry.type;if(['dreieuro','siebener','hindernis','lattenzaun','tannenbaum','lotterie','tiberius','plusminus'].includes(game))return [];
  const groups=Array.isArray(entry.assigned)?entry.assigned.map(x=>({rank:x.rank,names:[x.name]})):entry.ranking||[];
  return groups.slice(0,Array.isArray(entry.assigned)?100:3).flatMap((g,i)=>{const rank=Number(g.rank||i+1),penalty=catalog.find(x=>new RegExp('^'+rank+'\\.?\\s*verlierer','i').test(String(x.label||'').trim())||rank===1&&/erster verlierer/i.test(x.label));return rank<=3&&penalty?(g.names||[]).map(n=>({name:n,key:penalty.key,count:1})):[];});
 }
 function transfers(person,state){
  const catalog=state.STRAFEN||[],settings=state.gameFineSettings||{},prices=state.strafPrices||{},remaining={...(person.strafen||{})},rows=[],seen=new Set();
  for(const entry of state.strafenHistory||[]){if(entry.id&&seen.has(entry.id))continue;if(entry.id)seen.add(entry.id);const game=entry.gameKey||entry.type;if(!onTop(entry,settings,game))continue;
   for(const x of counterRows(entry,catalog)){if(name(x.name)!==name(person.name)||x.count<=0)continue;const count=Math.min(x.count,Math.max(0,Number(remaining[x.key])||0));remaining[x.key]=(Number(remaining[x.key])||0)-count;if(count)rows.push({...x,count,gameKey:game,amountCents:count*cents(prices[x.key])});}
  }
  const bj=state.blackjackState;if(bj?.active&&onTop(bj,settings,'blackjack')){const events=(bj.history||[]).filter(e=>e.action==='card'&&e.name===person.name),e=events.at(-1),penalty=catalog.find(x=>/^1\.?\s*verlierer/i.test(x.label));if(e?.bustPenalty&&penalty&&remaining[penalty.key]>0)rows.push({name:person.name,key:penalty.key,count:1,gameKey:'blackjack',amountCents:cents(prices[penalty.key])});}
  return {rows,amountCents:rows.reduce((n,r)=>n+r.amountCents,0)};
 }
 function parts(person,state,ledger){const rows=charges(person,state,ledger);return {rows,normal:rows.filter(r=>!r.onTop).reduce((n,r)=>n+r.amountCents,0),top:rows.filter(r=>r.onTop).reduce((n,r)=>n+r.amountCents,0)};}
 // Values used by the actual penalty table and its booking confirmations.
 function tableAmounts(person,state){
  const freeCents=(person.freeStrafen||[]).reduce((sum,x)=>sum+cents(x.amount),0)+legacyMissing(person,state).reduce((sum,x)=>sum+x.amountCents,0)+(state.individualGameLedger||[]).filter(x=>x.eveningStartedAt===state.currentEveningStartedAt&&name(x.personName)===name(person.name)).reduce((sum,x)=>sum+(Number(x.amountCents)||0),0);
  const treeCents=(person.tannenbaumCharges||[]).reduce((sum,x)=>sum+cents(x.amount),0),b=base(person,state);
  return {freeCents,extrasCents:treeCents+transfers(person,state).amountCents+(b.otherNormalCents||0)+(b.otherTopCents||0)+(b.kingCents||0)};
 }
 function counted(person,state){return (state.STRAFEN||[]).reduce((sum,s)=>sum+(Number(person.strafen?.[s.key])||0)*cents(state.strafPrices?.[s.key]),0);}
 function base(person,state){if(person.gameFineBase&&['otherNormalCents','otherTopCents','kingCents'].every(k=>Number.isSafeInteger(person.gameFineBase[k])))return person.gameFineBase;const old=parts(person,state),known=Math.min(counted(person,state)+old.normal,cents(state.STRAFEN_LIMIT??30))+old.top;return {otherNormalCents:Math.max(0,cents(person.strafTotal)-known),otherTopCents:0,kingCents:0};}
 function applyTotals(people,state,previous=state){return people.map(person=>{const b=base(person,previous),p=parts(person,state),transfer=transfers(person,state).amountCents,normal=counted(person,state)+b.otherNormalCents+p.normal-transfer,top=b.otherTopCents+p.top+transfer,total=Math.min(normal,cents(state.STRAFEN_LIMIT??30))+top+b.kingCents,ledger=(state.individualGameLedger||[]).filter(x=>x.eveningStartedAt===state.currentEveningStartedAt&&name(x.personName)===name(person.name)).reduce((n,x)=>n+(Number(x.amountCents)||0),0);return {...person,gameFineBase:b,individualChargeCents:ledger,strafTotal:Math.round(total)/100};});}
 // A lottery column is settled only when every participating player has a valid score.
 function lotteryColumn(state,names,colIndex){
  const values=names.map(name=>({name,raw:state?.throws?.[name]?.[colIndex]}));
  const complete=values.length>0&&values.every(({raw})=>(typeof raw==='number'||typeof raw==='string'&&raw.trim()!=='')&&Number.isFinite(Number(raw)));
  if(!complete)return {complete:false,losers:[]};
  const min=Math.min(...values.map(({raw})=>Number(raw)));
  return {complete:true,losers:values.filter(({raw})=>Number(raw)===min).map(({name})=>name)};
 }
 function lotteryPenalty(state,names,personName,results){
  // The actual receipt is the authority for a historical, already booked game.
  const receipt=state?.finished===true&&state.history?.[0];
  if(receipt&&Array.isArray(receipt.assignedTo))return receipt.assignedTo.reduce((sum,row)=>sum+(row.name===personName?(Number(row.amount)||0):0),0);
  return (state?.columns||[]).reduce((sum,amount,i)=>sum+((results?.[i]||lotteryColumn(state,names,i)).losers.includes(personName)?(Number(amount)||0):0),0);
 }
 window.KCGameFinePolicy=Object.freeze({titles,icons,enabled,key,onTop,legacyMissing,charges,counterRows,transfers,parts,tableAmounts,counted,base,applyTotals,cents,lotteryColumn,lotteryPenalty});
})();

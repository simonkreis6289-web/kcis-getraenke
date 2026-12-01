/* Archived statistics are independent of live throw and penalty calculation. */
(()=>{
 const fields=[['throughs','Durchgeworfen'],['gutters','Gossen (selbst)'],['nines','9er (selbst)'],['wreaths','Kränze (selbst)'],['throws','Würfe'],['pins','Pins']];
 const fixed=[['present','Anwesenheit'],...fields,['penaltyCents','Gebuchte Strafen (€)']];
 const id=p=>String(p.statisticsId||p.id||'legacy:'+encodeURIComponent(p.name));
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function snapshot(data,people,context){
  const stats=data.personalThrows,cat=data.strafen||[],rows=[...(data.members||[]),...(data.guests||[])].map(p=>{
   const live=people.find(x=>x.name===p.name)||p, present=p.status==='present'||p.left,throwRow=stats?.rows?.find(x=>x.name===p.name),values={};
   if(p.status&&p.status!=='unknown'||p.left)values.present=Number(present);
   if(Number.isFinite(p.actualPenaltyTotal))values.penaltyCents=Math.round(p.actualPenaltyTotal*100);
   for(const c of cat)if(Object.hasOwn(p.strafen||{},c.key))values['fine:'+c.key]=p.strafen[c.key];
   if((present||throwRow)&&stats?.schema===1){
    for(const [k] of fields){if(k==='throughs'){if(stats.throughs?.schema===1&&(!stats.partial||Object.hasOwn(stats.throughs.counts||{},p.name)))values[k]=stats.throughs.counts?.[p.name]||0;}
     else if(throwRow&&Number.isFinite(throwRow[k]))values[k]=throwRow[k];else if(!stats.partial)values[k]=0;}
   }
   return {id:id(live),name:p.name,color:live.playerColor||'',values};
  });
  return {schema:1,eveningId:context.archiveId,date:KCPenaltyStats.date(context.archiveStartedAt||data.date),closedAt:new Date().toISOString(),status:'closed',partial:!stats||!!stats.partial||!stats.throughs,columns:cat.map(c=>['fine:'+c.key,'Strafe: '+c.label]),rows};
 }
 function legacy(e,people,day){
  if(e.kind==='cancelled')return null;
  const cat=e.strafen||[],list=[...(e.members||[]),...(e.guests||[])];
  if(!list.length)return null;
  const data={...e,personalThrows:e.personalThrows||null};
  // Legacy identities are retained separately when no explicit ID was archived.
  const snapshotValue=snapshot(data,list,{archiveId:e.id||KCPenaltyStats.key(e.eveningStartedAt,day),archiveStartedAt:e.eveningStartedAt||e.date});
  return {...snapshotValue,partial:true};
 }
 function model(entries,people,query={}){
  const roster=new Map(),columns=new Map(fixed),missing=[],sums=new Map(),coverage=new Map(),seen=new Set();let evenings=0;
  for(const p of people||[])if(!p.isDrinksOnly)roster.set(id(p),{id:id(p),name:p.name,color:p.playerColor||''});
  for(const e of entries||[]){
   if(e.category!=='strafen'||e.status==='deleted')continue;
   const day=KCPenaltyStats.date(e.eveningStartedAt)||KCPenaltyStats.date(e.date);
   const explicit=e.statisticsSnapshot;
   const s=explicit||legacy(e,people,day);
   if(s)for(const r of s.rows)if(!roster.has(r.id))roster.set(r.id,r);
   if(s)for(const c of s.columns)columns.set(...c);
   if(!day||query.from&&day<query.from||query.to&&day>query.to)continue;
   const key=s?.eveningId||e.id||KCPenaltyStats.key(e.eveningStartedAt,day);
   if(seen.has(key))continue;seen.add(key);
   if(e.kind==='cancelled'){missing.push([day,'Kegelabend ausgefallen']);continue;}
   if(!explicit)missing.push([day,e.manualEntry?'Kegelabend nachgetragen':'Kein vollständiger Statistik-Snapshot']);
   if(!s)continue;
   evenings++;if(explicit&&s.partial)missing.push([day,'Statistik teilweise verfügbar']);
   for(const r of s.rows){const target=sums.get(r.id)||{},counts=coverage.get(r.id)||{};sums.set(r.id,target);coverage.set(r.id,counts);counts.evenings=(counts.evenings||0)+1;for(const [k,v] of Object.entries(r.values))if(Number.isFinite(v)){target[k]=(target[k]||0)+v;counts[k]=(counts[k]||0)+1;}}
  }
  const selected=[...roster.values()].filter(r=>!query.players||query.players.includes(r.id));
  const cols=[...columns].filter(([k])=>!query.categories||query.categories.includes(k));
  return {roster:[...roster.values()],columns:[...columns],selected,cols,sums,coverage,missing,evenings};
 }
 function markup(m){
  return '<table class="cash-year-table period-statistics"><caption>'+m.evenings+' Kegelabende berücksichtigt</caption><thead><tr><th>Spieler</th>'+m.cols.map(([,label])=>'<th>'+esc(label)+'</th>').join('')+'</tr></thead><tbody>'+m.selected.map(r=>'<tr><th style="border-left:4px solid '+(/^#[0-9a-f]{6}$/i.test(r.color)?r.color:'#8b9db1')+'">'+esc(r.name)+'</th>'+m.cols.map(([k])=>{const n=m.sums.get(r.id)?.[k],counts=m.coverage.get(r.id),incomplete=n!=null&&counts?.[k]<counts?.evenings;return '<td>'+esc(n==null?'—':k==='penaltyCents'?(n/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'}):n.toLocaleString('de-DE'))+(incomplete?'*':'')+'</td>';}).join('')+'</tr>').join('')+'</tbody></table><small>— = nicht erfasst · * = Teilwerte</small>'+(m.missing.length?'<div class="period-missing"><strong>Fehlende Statistikdaten</strong><ul>'+m.missing.map(([d,r])=>'<li>'+esc(d.split('-').reverse().join('.')+' – '+r)+'</li>').join('')+'</ul></div>':'');
 }
 window.KCPeriodStats=Object.freeze({fields,id,snapshot,model,markup});
})();

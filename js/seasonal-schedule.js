/* Club-local configuration and calendar rules shared by the tablet and the TV. */
(() => {
 const zone='Europe/Berlin',day=86400000;
 const keys=['app','tv'];
 const labels={winter:'Winter',christmas:'Weihnachten',newyear:'Silvester',easter:'Ostern',marksmen:'Schützenfest',carnival:'Karneval',halloween:'Halloween',autumn:'Herbst',birthday:'Geburtstag',anniversary:'Kegelclub-Jubiläum'};
 const effects={winter:'Schneefall',christmas:'Schlitten und Weihnachtsmännchen',newyear:'Feuerwerk',easter:'Osterhasen und Eier',marksmen:'Schützenfestzug',carnival:'Konfetti und Luftschlangen',halloween:'Gespenster und Fledermäuse',autumn:'Herbstlaub',birthday:'Luftballons und Konfetti',anniversary:'Bierkrüge, Vereinswappen und Konfetti'};
 const decorations={winter:'Überhängender Schnee und Eiszapfen',christmas:'Tannenzweige, Kugeln und warme Lichter',newyear:'Hängende Gold- und Silberbänder',easter:'Frühlingszweige, Blüten und Ostereier',marksmen:'Grün-weiße Fahnen und Eichenlaub',carnival:'Hängende bunte Luftschlangen',halloween:'Spinnweben, Spinnen und Kürbisse',autumn:'Überhängende Herbstzweige und Blätter',birthday:'Luftballons mit hängenden Bändern',anniversary:'Festbänder und Vereinswappen'};
 const areas={top:'Kopfbereich',bottom:'Oberhalb der Laufschriften',left:'Linker Bildschirmrand',right:'Rechter Bildschirmrand',screen:'Gesamter Bildschirm',panels:'Anzeigekästen und Rahmen',ticker:'Laufschriftrahmen'};
 const modes={always:'Dauerhaft',date:'Kalendertag',instant:'Datum und Uhrzeit',range:'Zeitraum',evening:'Letzter Kegelabend vor dem Ereignis',manual:'Manuell'};
 const repetitions={once:'Einmalig',yearly:'Jährlich',easter:'Jährlich relativ zu Ostersonntag'};
 const formatter=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const labelFormat=new Intl.DateTimeFormat('de-DE',{timeZone:zone,day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
 const bound=(value,low,high,fallback)=>value!==''&&value!=null&&Number.isFinite(Number(value))?Math.max(low,Math.min(high,Number(value))):fallback;
 const integer=(value,low,high,fallback)=>Math.round(bound(value,low,high,fallback));
 const iso=time=>new Date(time).toISOString().slice(0,10);
 const parse=value=>{
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value<'1900-01-01'||value>'2199-12-31')return '';
  const time=Date.parse(value+'T00:00:00Z');return Number.isFinite(time)&&iso(time)===value?value:'';
 };
 const monthDay=value=>{
  const date=parse(value)||parse('2000-'+value);
  return date?date.slice(5):'';
 };
 const addDays=(date,count)=>iso(Date.parse(date+'T00:00:00Z')+day*count);
 const timeValue=value=>typeof value==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(value)?value:'20:00';
 function berlin(epoch){
  const parts={};
  if(formatter.formatToParts){
   for(const part of formatter.formatToParts(epoch))parts[part.type]=part.value;
   return parts.year+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':'+parts.minute;
  }
  return formatter.format(epoch).replace(' ','T');
 }
 function at(date,time='00:00'){
  const local=date+'T'+time,wall=Date.parse(local+'Z');
  // Europe/Berlin uses CET and CEST. Repeated times start at the first occurrence.
  const summer=wall-7200000,winter=wall-3600000;
  if(berlin(summer)===local)return summer;
  // A spring-forward time is moved forward by the missing hour.
  return winter;
 }
 function easter(year){
  const a=year%19,b=Math.floor(year/100),c=year%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3);
  const h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451);
  const n=h+l-7*m+114;return iso(Date.UTC(year,Math.floor(n/31)-1,n%31+1));
 }
 function schedule(value={}){
  const date=value.repeat==='yearly'?monthDay:parse;
  return {
   mode:Object.prototype.hasOwnProperty.call(modes,value.mode)?value.mode:'always',
   repeat:Object.prototype.hasOwnProperty.call(repetitions,value.repeat)?value.repeat:'once',
   start:date(value.start),end:date(value.end),time:timeValue(value.time),
   minutes:integer(value.minutes,1,1440,60),daysBefore:integer(value.daysBefore,1,60,14),
   easterOffset:integer(value.easterOffset,-60,60,0),easterDays:integer(value.easterDays,1,60,3)
  };
 }
 function device(value={},entry={}){
  const decoration=entry.kind==='decoration';
  const fallback=decoration?['panels']:['easter','marksmen'].includes(entry.theme)?['top','bottom']:['screen'];
  const position=Array.isArray(value.areas)?Array.from(new Set(value.areas.filter(area=>Object.prototype.hasOwnProperty.call(areas,area)&&(decoration||!['panels','ticker'].includes(area))))):[];
  const weather=!decoration&&['winter','autumn'].includes(entry.theme);
  const winter=entry.theme==='winter';
  if(weather){
   // Migrate old burst/continuous profiles once. The new count is always simultaneous.
   const count=integer(value.particleCount??(value.continuous?value.count:value.limit??value.count),1,200,winter?75:40);
   return {enabled:value.enabled===true,areas:position.length?position:fallback,particleCount:count,
    count,limit:count,continuous:true,random:false,
    size:integer(value.size,25,200,100),sizeVariation:integer(value.sizeVariation,0,100,50),
    speed:integer(value.speed,25,250,100),speedVariation:integer(value.speedVariation,0,100,40),
    opacity:integer(value.opacity,5,100,winter?80:90),wind:integer(value.wind,0,100,winter?25:30),
    ...(winter?{snowCover:value.snowCover!==false,snowHeight:integer(value.snowHeight,5,100,30),snowCoverOpacity:integer(value.snowCoverOpacity,0,100,48),
     snowBuild:integer(value.snowBuild,10,500,100),snowHold:integer(value.snowHold,0,300,15),
     snowMelt:integer(value.snowMelt,1,120,10),snowPause:integer(value.snowPause,0,300,5)}:
     {leafPile:value.leafPile!==false,leafMax:integer(value.leafMax,1,200,100),gusts:value.gusts!==false,
      gustInterval:integer(value.gustInterval,5,600,60),gustDuration:integer(value.gustDuration,2,30,5),
      gustStrength:integer(value.gustStrength,25,250,100),
      gustDirection:['left','right','both'].includes(value.gustDirection)?value.gustDirection:'both'})
   };
  }
  const continuous=false;
  const interval=integer(value.interval,1,900,20),minInterval=integer(value.minInterval,1,900,10);
  return {enabled:value.enabled===true,areas:position.length||decoration&&Array.isArray(value.areas)&&(value.decorateHeader===true||value.decorateHeadings===true)?position:fallback,
   ...(decoration?{decorateHeader:value.decorateHeader===true,decorateHeadings:value.decorateHeadings===true}:{}),
   count:integer(value.count,1,32,entry.theme==='winter'?16:3),limit:integer(value.limit,1,48,entry.theme==='winter'?36:8),
   interval,continuous,random:!continuous&&value.random===true,minInterval,maxInterval:integer(value.maxInterval,minInterval,900,30),
   size:integer(value.size,25,200,100),speed:integer(value.speed,25,250,100),opacity:integer(value.opacity,!decoration&&entry.theme==='newyear'?0:5,100,75),
   duration:integer(value.duration,2,90,12),direction:['left','right','both'].includes(value.direction)?value.direction:'both',
   intensity:integer(value.intensity,1,100,60),sound:value.sound===true,twinkle:value.twinkle===true,
   extra:value.extra!==false};
 }
 function entry(value={},index=0){
  const theme=Object.prototype.hasOwnProperty.call(labels,value.theme)?value.theme:'winter';
  const kind=value.kind==='decoration'?'decoration':'animation';
  return {id:String(value.id||'season-'+index).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,64)||'season-'+index,
   kind,theme,title:String(value.title||'').trim().slice(0,70),enabled:value.enabled!==false,
   schedules:(Array.isArray(value.schedules)?value.schedules:[{}]).slice(0,12).map(item=>schedule(item||{})),
   app:device(value.app||{},{theme,kind}),tv:device(value.tv||{},{theme,kind}),
   runUntil:integer(value.runUntil,0,9e12,0),tvPreviewUntil:integer(value.tvPreviewUntil,0,9e12,0)};
 }
 function normalize(value={}){
  const entries=[],known=new Set();
  for(const [index,item] of (Array.isArray(value?.entries)?value.entries:[]).slice(0,32).entries()){
   const normalized=entry(item||{},index);
   if(!known.has(normalized.id)){known.add(normalized.id);entries.push(normalized);}
  }
  const tvPreview=value?.tvPreview?entry(value.tvPreview):null;
  return {entries,tvPreview,app:{animation:value?.app?.animation===true,decoration:value?.app?.decoration===true},
   tv:{animation:value?.tv?.animation===true,decoration:value?.tv?.decoration===true}};
 }
 function windows(rule,year,events){
  if(rule.mode==='always')return [[-Infinity,Infinity]];
  if(rule.mode==='manual')return [];
  const years=rule.repeat==='once'?[null]:[year-1,year,year+1,year+2,year+3,year+4,year+5,year+6,year+7,year+8];
  if(!rule.start&&rule.repeat!=='easter')return [];
  return years.flatMap(y=>{
   const start=y===null?rule.start:rule.repeat==='easter'?addDays(easter(y),rule.easterOffset):parse(y+'-'+rule.start);
   if(!start)return [];
   if(rule.mode==='instant'){const begin=at(start,rule.time);return [[begin,begin+rule.minutes*60000]];}
   if(rule.mode==='evening'){
    const previous=events.filter(event=>event?.type==='kegeln'&&parse(event.date)&&event.date<start).reduce((latest,event)=>event.date>latest?event.date:latest,'');
    if(previous)return [[at(previous),at(addDays(previous,1))]];
    return [[at(addDays(start,-rule.daysBefore)),at(start)]];
   }
   let end=start;
   if(rule.mode==='range'){
    if(rule.repeat==='easter')end=addDays(start,rule.easterDays-1);
    else if(y===null)end=rule.end;
    else if(rule.end)end=parse((y+(rule.end<rule.start?1:0))+'-'+rule.end);
   }
   return end&&end>=start?[[at(start),at(addDays(end,1))]]:[];
  });
 }
 function status(item,now=Date.now(),events=[]){
  const year=Number(berlin(now).slice(0,4));
  const intervals=item.schedules.flatMap(rule=>windows(rule,year,events)).sort((a,b)=>a[0]-b[0]);
  if(item.runUntil>now)intervals.unshift([-Infinity,item.runUntil]);
  const active=intervals.some(([start,end])=>start<=now&&now<end);
  const next=intervals.find(([start])=>start>now)||null;
  const change=intervals.reduce((value,[start,end])=>Math.min(value,start>now?start:Infinity,end>now?end:Infinity),Infinity);
  return {active,next,change};
 }
 function error(value){
  for(const item of value.entries){
   for(const rule of item.schedules){
    if(['always','manual'].includes(rule.mode)||rule.repeat==='easter')continue;
    const yearly=rule.repeat==='yearly',date=yearly?monthDay:parse;
    if(!date(rule.start))return title(item)+' · Bitte '+(rule.mode==='range'?'den Beginn':'ein Datum')+' wählen.';
    if(rule.mode==='range'){
     if(!date(rule.end))return title(item)+' · Bitte das Ende wählen.';
     if(!yearly&&rule.end<rule.start)return title(item)+' · Das Enddatum muss am oder nach dem Startdatum liegen.';
    }
   }
   for(const surface of keys)if(item[surface].enabled&&!item[surface].areas.length&&!(item.kind==='decoration'&&(item[surface].decorateHeader||item[surface].decorateHeadings)))return title(item)+' · Bitte einen Anzeigebereich wählen.';
  }
  return '';
 }
 const label=epoch=>labelFormat.format(epoch);
 const title=item=>item.title||(item.kind==='decoration'?decorations:effects)[item.theme];
 window.KCSeasonalSchedule=Object.freeze({keys,labels,effects,decorations,areas,modes,repetitions,normalize,device,entry,schedule,status,at,berlin,easter,label,title,error});
})();

/* The gate is the only dashboard entry point, including the Samsung build. */
(()=>{
 const {now,validClub}=window.KCDisplayStore;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
 async function start(api,connect,disconnect){
  const store=api?.displayStore,hash=new URLSearchParams(location.hash.slice(1)),key=hash.get('watch'),guest=hash.has('watch');
  const cover=el('div',null,'kc-access kc-access-gate'),box=el('section');cover.append(box);document.body.append(cover);
  let club=hash.get('club'),uid,closed=false,running=false,mode='firebase',probe='',lastTouch=0,expiry=0,first=true;
  const since=new Date(),offs=[];
  const headline=title=>{cover.hidden=false;box.replaceChildren(el('div',title,'kc-access-brand'));};
  const page=(title,text,wait=false)=>{
   headline(title);box.append(el('p',text,wait?'kc-access-wait':''));
  };
  function action(label,fn){
   const b=el('button',label,'primary');
   b.onclick=async()=>{b.disabled=true;try{await fn();}catch{finish('Keine Verbindung. Bitte die Freigabe und das Internet prüfen.');}finally{b.disabled=false;}};box.append(b);
  }
  function finish(msg,end=false){
   if(closed)return;
   closed=true;for(const off of offs)off?.();clearInterval(timer);
   if(running)disconnect();
   document.querySelectorAll('body > :not(script)').forEach(n=>{if(n!==cover)n.remove();});
   page(end?'🎳 Der Kegelabend ist beendet.':'🎳 Live-Dashboard',end?'Vielen Dank fürs Zuschauen und bis zum nächsten Mal!':msg);
   if(!end&&!guest)action('Erneut öffnen',()=>location.reload());
  }
  function lost(){finish(guest?'Der Zuschauerzugang wurde beendet.':'Die Gerätefreigabe wurde entzogen oder konnte nicht bestätigt werden.');}
  function touch(force=false){
   if(!running||closed||!navigator.onLine||!force&&now()-lastTouch<30000)return;
   lastTouch=now();
   const promise=guest?store.touch(club,key,uid):store.heartbeat(club,uid,mode,since,probe);
   promise.catch(e=>{if(!closed&&e.code==='permission-denied'&&!guest)lost();});
  }
  const timer=setInterval(()=>{
   if(expiry&&now()>=expiry){finish('',true);return;}
   touch();
  },1000);
  function open(name,device){
   if(closed||running)return;
   running=true;
   const access={guest,device,transport:guest?null:store.signalling(uid),
    onMode:direct=>{const next=direct?'direct':'firebase';if(mode!==next){mode=next;touch(true);}},
    denied:()=>{
     if(!guest)return lost();
     // Let the invite or request listener supply the more specific closure message first.
     setTimeout(()=>{if(!closed)finish('Der Zuschauerzugang wurde beendet.',now()>=expiry);},1500);
    },
    ready:()=>{if(!closed){cover.hidden=true;touch();}}
   };
   if(guest){
    access.load=()=>store.loadFeed(club,key);
    access.listen=(next,error)=>store.watchFeed(club,key,next,error);
   }
   page('🎳 '+name,'Freigegeben · Lade Live-Dashboard …',true);
   connect(club,name,access);
  }
  function external(){
   if(!validClub(club)||!/^([a-f0-9]{64})$/.test(key||''))return finish('Dieser Link ist ungültig.');
   offs.push(store.watchInvite(club,key,info=>{
    if(closed)return;
    if(!info||info.status!=='active')return finish('Dieser Zuschauerlink ist nicht mehr gültig.',info?.status==='ended');
    expiry=info.endsAt;
    if(now()>=expiry)return finish('',true);
    if(!first)return;
    first=false;
    offs.push(store.watchRequest(club,key,uid,row=>{
     if(closed)return;
     const title='🎳 '+info.clubName;
     if(row?.status==='approved')return open(info.clubName,'Live-Dashboard');
     if(row?.status==='denied')return finish('Deine Anfrage wurde von der Spielleitung abgelehnt.');
     if(row?.status==='removed')return lost();
     if(row?.status==='waiting')return page(title,'Deine Anfrage wurde übermittelt. Warte auf die Freigabe durch die Spielleitung …',true);
     if(row)return lost();
     headline(title);box.append(el('h1','Live-Dashboard'),el('p','Bitte gib deinen Namen ein, um den Zugang zum aktuellen Kegelabend anzufragen.'));
     const name=el('input');name.placeholder='Dein Name';name.maxLength=50;name.autocomplete='given-name';name.setAttribute('aria-label','Dein Name');box.append(name);
     action('Zugang anfragen',async()=>{
      const value=name.value.trim();if(!value){name.focus();return;}
      await store.ask(club,key,uid,value);
     });
     name.onkeydown=e=>{if(e.key==='Enter')box.querySelector('button')?.click();};
    },lost));
   },lost));
  }
  function paired(id){
   if(!validClub(id)||closed)return lost();
   club=id;
   offs.push(store.watchScreen(club,uid,row=>{
    if(closed)return;
    if(!row?.active){
     if(localStorage.getItem('kc_display_club')===club)localStorage.removeItem('kc_display_club');
     if(running)return lost();
     return pairing();
    }
    localStorage.setItem('kc_display_club',club);
    const changed=row.probe!==probe;probe=row.probe;
    open(row.clubName,row.name);
    if(changed)touch(true);
   },lost));
  }
  function pairing(){
   if(closed||running)return;
   page('🎳 Vereinsdashboard','Dieses Gerät einmalig von der Spielleitung freigeben lassen.');
   const select=el('select');select.setAttribute('aria-label','Geräteart');
   for(const name of ['Laptop','TV','Bildschirm'])select.append(el('option',name));
   if(/smart-tv|tizen|samsungbrowser.*tv/i.test(navigator.userAgent))select.value='TV';
   box.append(select);action('Kopplungscode anzeigen',async()=>{
    const code=await store.code(uid,select.value);if(closed)return;
    headline('🎳 Vereinsdashboard');box.append(el('strong',code.match(/.{4}/g).join(' '),'kc-access-code'),
     el('p','Auf dem Tablet unter Dashboard → Vereinsdashboards eingeben. Fünf Minuten gültig.'));
    const timeout=setTimeout(()=>{if(!running)finish('Der Kopplungscode ist abgelaufen.');},300000);
    offs.push(()=>clearTimeout(timeout));
    const off=store.watchCode(code,row=>{if(row?.club&&!running){clearTimeout(timeout);off();paired(row.club);}},lost);
    offs.push(off);
   });
  }
  page('🎳 Live-Dashboard','Gerätefreigabe wird geprüft …',true);
  try{
   if(!store)throw Error();
   uid=await store.identity();
   if(guest)return external();
   const preferred=new URLSearchParams(location.search).get('club')||localStorage.getItem('kc_display_club');
   if(validClub(preferred))paired(preferred);else pairing();
  }catch{finish('Die Geräteprüfung ist fehlgeschlagen. Zum Verbinden sind Internet und gespeicherte Browserdaten erforderlich.');}
 }
 window.KCDisplayViewer=Object.freeze({start});
})();

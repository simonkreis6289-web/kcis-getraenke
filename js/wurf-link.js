/* Pairing authenticates both WebRTC fingerprints using the device's private
   generation. The public dashboard signalling document carries only a MAC. */
(()=>{
 const marker='a=x-kc-wurf-auth:';
 const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
 const bytes=value=>Uint8Array.from(value.match(/../g),n=>parseInt(n,16));
 function create({role,club,control,api,...options}){
  if(typeof window.RTCPeerConnection!=='function'||!window.crypto?.subtle||!window.KCDashboardLink||
     !api?.sendDashboardSignal||!/^[a-f0-9]{64}$/.test(control?.generation||''))return null;
  const encoder=new TextEncoder();
  const key=crypto.subtle.importKey('raw',bytes(control.generation),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
  const scope=(row,description)=>encoder.encode(JSON.stringify([club,row.viewerId,row.connectionId,
    description.type,description.type==='answer'?row.source:'',description.sdp]));
  async function signed(row){
   const sdp=row.description.sdp;
   const description={...row.description,sdp:sdp.endsWith('\r\n')?sdp:sdp+'\r\n'};
   const mac=hex(await crypto.subtle.sign('HMAC',await key,scope(row,description)));
   return {...row,description:{...description,sdp:description.sdp+marker+mac+'\r\n'}};
  }
  async function verified(row,field){
   const description=row?.[field];
   const match=description?.sdp?.match(/a=x-kc-wurf-auth:([a-f0-9]{64})\r\n$/);
   if(!match||!row.viewerId?.startsWith('wurf_'))return null;
   const plain={...description,sdp:description.sdp.slice(0,match.index)};
   if(!await crypto.subtle.verify('HMAC',await key,bytes(match[1]),scope(row,plain)))return null;
   return {...row,[field]:plain};
  }
  const signalling={
   async sendDashboardSignal(club,row){return api.sendDashboardSignal(club,await signed(row));},
   subscribeDashboardOffers(club,next){
    return api.subscribeDashboardOffers(club,rows=>{
     void Promise.all(rows.filter(row=>row.viewerId?.startsWith('wurf_')).map(row=>verified(row,'offer')))
      .then(rows=>next(rows.filter(Boolean))).catch(()=>{});
    });
   },
   subscribeDashboardAnswer(club,id,next,error){
    return api.subscribeDashboardAnswer(club,id,row=>{
     void verified(row,'answer').then(value=>{if(value)next(value);}).catch(()=>{});
    },error);
   }
  };
  return window.KCDashboardLink.create({role,club,api:signalling,wurf:true,
   getBase:()=>({syncProtocol:1}),projectState:state=>state,...options});
 }
 window.KCWurfLink=Object.freeze({create});
})();

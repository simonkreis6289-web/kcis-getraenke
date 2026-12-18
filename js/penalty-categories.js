/* Column presentation only. Catalog keys, prices and stored counts stay intact. */
(()=>{
 const types=['gosse','9er','kranz','durchgeworfen','klingel','loser1','loser2','loser3','kugelbringen','lustwurf','schnapszahl'];
 const labels={klingel:'Klingel',loser1:'1. Verlierer',loser2:'2. Verlierer',loser3:'3. Verlierer',kugelbringen:'Kugel bringen',lustwurf:'Lustwurf',schnapszahl:'Schnapszahl'};
 const normalized=value=>String(value||'').normalize('NFKC').trim().toLocaleLowerCase('de').replace(/[\s.]+/g,'');
 function type(item){
  if(item && item.bookingTarget)return '';
  const label=normalized(item?.label);
  for(const [key,text] of Object.entries(labels))if(label===normalized(text))return key;
  if(/gosse|pudel/.test(label)&&!/könig|koenig/.test(label))return 'gosse';
  if(/9er|neuner/.test(label))return '9er';
  if(/kranz/.test(label))return 'kranz';
  if(/durchgeworfen|durchwurf/.test(label))return 'durchgeworfen';
  return '';
 }
 function key(catalog,wanted){
  if(['gosse','9er','kranz','durchgeworfen'].includes(wanted))return window.KCThrows?.key(catalog,wanted)||catalog.find(s=>type(s)===wanted)?.key||null;
  return catalog.find(s=>type(s)===wanted)?.key||null;
 }
 function ordered(catalog){return catalog.slice().sort((a,b)=>{const rank=x=>{const n=types.indexOf(type(x));return n<0?types.length:n;};return rank(a)-rank(b);});}
 window.KCPenaltyCategories=Object.freeze({types,labels,type,key,ordered});
})();

/* Shared throw keys for the main app and the throw station. */
function buildGameThrowKeypad(buttons,zeroAction=null,{showUnavailable=true}={}){
 const make=(tag,className='',text='')=>{
  const node=document.createElement(tag);
  if(className)node.className=className;
  node.textContent=text;
  return node;
 };
 const pad=make('div','game-pinpad'),numbers=make('div','game-pinpad-numbers'),
  specials=make('div','game-pinpad-specials'),extras=make('div','game-pinpad-extras');
 const digits=new Map(),kinds=new Map();
 let miss=null;
 for(const button of buttons){
  const text=button.textContent.trim(),lower=text.toLocaleLowerCase('de');
  const label=button.firstChild?.nodeType===3?button.firstChild.textContent.trim():text;
  const match=label.match(/^(\d+)(?:er)?(?:\s|\/|$)/);
  const pin=button.dataset.pin!==undefined?Number(button.dataset.pin):Number(match?.[1]);
  button.type='button';
  button.classList.add('gi-throw');
  if(button.dataset.throwKind==='vorbei')extras.append(button);
  else if(/gosse|^g$/.test(lower))kinds.set('gosse',button);
  else if(/kranz/.test(lower))kinds.set('kranz',button);
  else if(/vorbei|fehlwurf|durchgeworfen/.test(lower))miss=button;
  else if(Number.isInteger(pin)&&pin>=0&&pin<=9)digits.set(pin,button);
  else extras.append(button);
 }
 if(!digits.has(0)){
  if(miss)digits.set(0,miss);
  else if(zeroAction){
   const zero=make('button');
   zero.onclick=zeroAction;
   digits.set(0,zero);
  }
 }
 const key=(button)=>{
  if(!button&&!showUnavailable)return null;
  if(!button){
   button=make('button');
   button.disabled=true;
  }
  button.type='button';
  button.classList.add('gi-throw');
  return button;
 };
 for(const n of [1,2,3,4,5,6,7,8,9,0]){
  const button=key(digits.get(n));
  if(!button)continue;
  const {throwLabel,gameScore,missLabel='Durchgeworfen'}=button.dataset;
  const caption=throwLabel||(n===0?missLabel:'Holz');
  button.dataset.pin=String(n);
  button.setAttribute('aria-label',throwLabel?throwLabel+' · '+gameScore+' im Spiel':n===0?missLabel:n+' Holz');
  const circle=make('span','game-pin-circle',String(gameScore??n));
  circle.setAttribute('aria-hidden','true');
  button.replaceChildren(circle,make('span','game-pin-caption',caption));
  numbers.append(button);
 }
 for(const kind of ['gosse','kranz']){
  const button=key(kinds.get(kind));
  if(!button)continue;
  const detail=button.textContent.match(/\([^)]*\)|\d+\s*Punkte/);
  const label=kind==='gosse'?'Gosse':'Kranz';
  button.dataset.throwKind=kind;
  button.setAttribute('aria-label',label);
  button.replaceChildren(make('strong','',label));
  if(detail)button.append(make('small','',detail[0]));
  specials.append(button);
 }
 for(const group of [numbers,specials,extras])if(group.children.length)pad.append(group);
 return pad;
}

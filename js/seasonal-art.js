/* Canvas artwork uses a common 100-unit coordinate system. */
(() => {
 const yellow='#ffcf65',green='#27654b',white='#fffcf4',gold='#e2b54b';
 const colors=['#ffba58','#98d2ff','#ff9fb2','#a5e0a4','#d2acf8','#fff3b7'];
 const tau=Math.PI*2;
 // High-chroma fireworks keep their hue against both light and dark screens.
 const fireworkColors=['#ff263f','#006bff','#ff8800','#a52bff','#00b957','#ff1493','#00a6c8','#f3be00'];
 const fireworkEdges=['#a90021','#0035b0','#a74300','#5e0bb6','#006d31','#b00063','#005f83','#9d7200'];
 function oval(c,x,y,rx,ry,fill){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);c.fillStyle=fill;c.fill();
 }
 function shape(c,points,fill,stroke,width=2){
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  if(fill){c.closePath();c.fillStyle=fill;c.fill();}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.lineJoin='round';c.lineCap='round';c.stroke();}
 }
 function star(c,x,y,r,color){
  shape(c,Array.from({length:10},(_,i)=>[x+Math.sin(i*Math.PI/5)*r*(i%2?.42:1),y-Math.cos(i*Math.PI/5)*r*(i%2?.42:1)]),color);
 }
 function snow(c,contrast=false){
  c.beginPath();
  for(let i=0;i<6;i++){
   c.save();c.rotate(i*tau/6);
   c.moveTo(0,0);c.lineTo(0,-39);
   for(const tip of [-22,-30]){c.moveTo(-8,tip-7);c.lineTo(0,tip);c.lineTo(8,tip-7);}
   c.restore();
  }
  c.lineJoin='round';c.lineCap='round';
  if(contrast){c.lineWidth=11;c.strokeStyle='#213951';c.stroke();}
  c.lineWidth=contrast?4.5:3;c.strokeStyle='#f3faff';c.stroke();
 }
 function egg(c,color,x=0,y=0){
  oval(c,x,y,14,19,color);shape(c,[[x-12,y],[x-6,y-4],[x,y+1],[x+6,y-4],[x+12,y]],null,white,2);
 }
 function rabbit(c,phase,color){
  const stride=Math.sin(phase),lift=Math.max(0,stride)*11;
  c.translate(0,-lift);
  oval(c,-24,14,12,8,white);oval(c,-8,14,28,21,color);
  c.save();c.translate(17,-19);c.rotate(-.27+stride*.16);oval(c,-7,-13,6,22,color);oval(c,-7,-15,2.4,14,'#e78c9c');c.rotate(.38);oval(c,6,-14,6,20,color);oval(c,6,-15,2.4,13,'#e78c9c');c.restore();
  oval(c,19,-6,19,17,color);oval(c,31,0,9,7,'#f8eadd');oval(c,39,-4,4,3,'#9b525e');oval(c,25,-10,2.6,3.8,'#2c2331');oval(c,26,-11,1,1,white);
  oval(c,-15+stride*12,32,14,5,color);oval(c,14-stride*10,29,12,5,color);
 }
 function walker(c,phase,christmas,extra){
  const leg=Math.sin(phase)*13;
  shape(c,[[-12,14],[-7-leg,36],[-16-leg,40]],null,'#23343f',8);
  shape(c,[[10,14],[8+leg,36],[16+leg,40]],null,'#334956',8);
  const coat=christmas?'#c73c43':'#355e43';
  shape(c,[[-17,-10],[17,-10],[23,21],[-20,21]],coat);
  shape(c,[[-15,-4],[-28,11+leg/3]],null,coat,9);
  shape(c,[[-23,13],[22,13]],null,'#293943',4);oval(c,1,13,5,4,gold);
  oval(c,0,-20,12,13,'#f1bb91');
  if(christmas){
   oval(c,1,-14,9,8,white);shape(c,[[-14,-28],[0,-48],[17,-31],[11,-24]],coat);oval(c,16,-32,5,5,white);
  }else{
   shape(c,[[-14,-28],[-9,-39],[8,-39],[18,-28]],green);shape(c,[[-19,-27],[20,-27]],null,'#253f31',4);
   shape(c,[[9,-32],[22,-48],[17,-36]],white);oval(c,-8,-2,3,4,gold);
   if(extra){shape(c,[[17,12],[28,-5],[28,-40]],null,'#674b31',3);shape(c,[[29,-40],[54,-37],[51,-26],[29,-28]],green);shape(c,[[29,-34],[53,-31],[51,-25],[29,-28]],white);}
  }
 }
 function sleigh(c,phase){
  c.scale(.72,.72);c.translate(-22,0);
  oval(c,-20,-9,17,14,'#ac3840');oval(c,-16,-23,8,9,'#f1c49d');oval(c,-14,-19,8,5,white);
  shape(c,[[-26,-28],[-17,-40],[-8,-30],[-7,-26]],'#c73c43');
  shape(c,[[-55,-9],[-46,14],[-1,14],[16,-6],[-9,-2],[-29,-2]],'#a83339',gold,3);
  shape(c,[[-53,19],[3,19],[17,11]],null,gold,4);shape(c,[[1,-6],[37,-11],[65,-10]],null,gold,1);
  for(const x of [38,76]){
   const leg=Math.sin(phase+x/10)*7;
   oval(c,x,0,13,7,'#a16a49');shape(c,[[x+6,-2],[x+13,-13],[x+22,-13]],null,'#a16a49',7);
   shape(c,[[x-8,3],[x-13+leg,15],[x-9+leg,17]],null,'#684930',3);
   shape(c,[[x+8,3],[x+13-leg,13],[x+17-leg,14]],null,'#684930',3);
   shape(c,[[x+13,-16],[x+10,-25],[x+15,-23],[x+15,-29]],null,gold,2);oval(c,x+23,-13,2.5,2.5,'#ee6b52');
  }
 }
 function leaf(c,color){
  shape(c,[[0,-35],[11,-21],[27,-24],[20,-7],[34,-4],[17,12],[0,20],[-23,10],[-34,-7],[-16,-12],[-20,-27],[-7,-21]],color);
  shape(c,[[0,-25],[0,27]],null,'#6d4029',2);
 }
 function balloon(c,color){
  oval(c,0,-10,23,29,color);oval(c,-9,-24,4,8,'#ffffff82');shape(c,[[-4,19],[4,19],[7,25],[-7,25]],color);
  c.beginPath();c.moveTo(0,23);c.bezierCurveTo(-14,34,13,37,1,51);c.strokeStyle=white;c.lineWidth=2;c.stroke();
 }
 function ghost(c,phase){
  c.beginPath();c.moveTo(-26,12);c.bezierCurveTo(-37,-34,22,-42,27,-10);c.lineTo(32,26);
  for(let i=0;i<5;i++)c.quadraticCurveTo(25-i*13,23+Math.sin(phase+i)*9,19-i*13,28);
  c.closePath();c.fillStyle='#e2edff';c.fill();
  oval(c,-8,-9,4,7,'#473c68');oval(c,8,-9,4,7,'#473c68');oval(c,2,6,4,5,'#473c68');
 }
 function bat(c,phase){
  const flap=Math.sin(phase)*13;
  shape(c,[[0,-4],[-13,-12],[-45,-23+flap],[-35,3+flap],[-24,-1+flap],[-20,11],[-12,6],[0,13],[12,6],[20,11],[24,-1+flap],[35,3+flap],[45,-23+flap],[13,-12]],'#4d3e67');
  oval(c,0,0,7,9,'#65517c');oval(c,-3,-2,1.3,1.3,gold);oval(c,3,-2,1.3,1.3,gold);
 }
 function mug(c,phase){
  c.rotate(Math.sin(phase)*.24);c.beginPath();c.arc(19,3,12,-1.7,1.7);c.strokeStyle='#e6e9ea';c.lineWidth=5;c.stroke();
  shape(c,[[-20,-21],[20,-21],[16,23],[-16,23]],'#e3aa45',white,3);
  for(const x of [-10,0,10])shape(c,[[x,-11],[x,17]],null,'#ffde79',2);
  for(const x of [-16,-7,4,14])oval(c,x,-19,10,7,white);
 }
 function streamer(c,color,phase){
  c.beginPath();c.moveTo(-22,-29);
  for(let i=0;i<9;i++)c.lineTo(-22+Math.sin(i*.9+phase)*15+i*4,-29+i*7);
  c.strokeStyle=color;c.lineWidth=5;c.stroke();
 }
 function shield(c){
  shape(c,[[-24,-30],[24,-30],[20,13],[0,31],[-20,13]],'#20344d',gold,3);
  for(const x of [-9,0,9]){oval(c,x,-3,3,11,white);shape(c,[[x-2,-10],[x+2,-10]],null,'#c74447',2);}
  oval(c,7,13,5,5,gold);
 }
 let clubImage;
 function crest(c,url){
  if(url&&typeof window.Image==='function'){
   clubImage=clubImage||new window.Image();
   if(clubImage.getAttribute('src')!==url)clubImage.src=url;
   if(clubImage.complete&&clubImage.naturalWidth){
    shield(c);c.save();c.beginPath();c.moveTo(-22,-27);c.lineTo(22,-27);c.lineTo(18,12);c.lineTo(0,27);c.lineTo(-18,12);c.closePath();c.clip();c.drawImage(clubImage,-24,-27,48,54);c.restore();return;
   }
  }
  shield(c);
 }
 function particle(c,item,progress,phase,palette,crestUrl,extra,contrast=false,intensity=60){
  const a=colors[palette%colors.length],b=['#ffdfb6','#f6e2d5','#d6c6bd'][palette%3];
  switch(item){
  case 'snow':snow(c,contrast);break;
  case 'rabbit':rabbit(c,phase,b);break;
  case 'egg':egg(c,a);break;
  case 'walker':walker(c,phase,false,extra);break;
  case 'santa':walker(c,phase,true,false);break;
  case 'sleigh':sleigh(c,phase);break;
  case 'leaf':leaf(c,['#df6e3f','#f4bd55','#ae5267'][palette%3]);break;
  case 'balloon':balloon(c,a);break;
  case 'bat':bat(c,phase);break;
  case 'ghost':ghost(c,phase);break;
  case 'mug':mug(c,phase);break;
  case 'crest':crest(c,crestUrl);break;
  case 'streamer':streamer(c,a,phase);break;
  case 'confetti':shape(c,[[-10,-15],[12,-12],[10,15],[-12,12]],a);break;
  case 'rocket': {
   const colorIndex=palette%fireworkColors.length;
   const color=fireworkColors[colorIndex],edge=fireworkEdges[colorIndex];
   const accent=fireworkColors[(colorIndex+3)%fireworkColors.length];
   // A stable size and asymmetry for each rocket: no frame-by-frame randomness.
   const variation=.78+(palette*13%30)/29*.55;
   const alpha=c.globalAlpha;
   if(progress<.48){
    const flight=progress/.48;
    const glow=c.createLinearGradient(0,-6,0,85);
    glow.addColorStop(0,'#fff5b0');glow.addColorStop(.24,color);glow.addColorStop(1,'rgba(255,132,0,0)');
    // Expanding round sparks in the exhaust, all with individual size and drift.
    for(let i=8;i>=1;i--){
     const trail=i/8,diameter=(2.4+flight*7.5)*(1+trail*.8)*(.65+((palette+i*5)%7)*.15)*variation;
     c.globalAlpha=alpha*(1-trail*.65);
     oval(c,Math.sin(i*2.7+palette)*trail*(6+flight*11),13+i*8,diameter*.5,diameter*.5,i%3===0?accent:color);
    }
    c.globalAlpha=alpha;
    shape(c,[[0,4],[-8,45],[0,73],[8,45]],glow);
    shape(c,[[0,-23],[8,0],[4,10],[-4,10],[-8,0]],color,edge,1.8);
    oval(c,0,0,3,3,white);
   }else{
    const explosion=(progress-.48)/.52,expand=1-Math.pow(1-explosion,2);
    const radius=expand*[90,118,145,178,205][palette%5]*variation;
    const fall=explosion*explosion*24,fade=1-Math.pow(explosion,2.2);
    const count=Math.round(14+intensity*.16);
    c.globalAlpha=alpha*fade*.88;
    // The two expanding circular shock rings travel outward at different rates.
    for(let ring=0;ring<2;ring++){
     c.beginPath();c.ellipse(0,fall,radius*(ring?.58:1),radius*(ring?.58:1)*(.94+palette%3*.045),0,0,tau);
     c.strokeStyle=ring?accent:color;c.lineWidth=ring?2.3:3.1;c.stroke();
    }
    c.globalAlpha=alpha*fade;
    for(let i=0;i<count;i++){
     const angle=i*tau/count+palette*.17+Math.sin(i*2.1+palette)*.065;
     const reach=radius*(.68+((i*17+palette*11)%23)/22*.45);
     const x=Math.cos(angle)*reach,y=Math.sin(angle)*reach+fall;
     const hue=i%5===0?accent:color;
     const spark=(2.2+explosion*3.8)*(.64+((i*7+palette)%11)/10*.95)*variation;
     shape(c,[[x*.78,(y-fall)*.78+fall],[x,y]],null,hue,2.1+spark*.27);
     oval(c,x,y,spark,spark,hue);
     c.beginPath();c.ellipse(x,y,spark,spark,0,0,tau);c.strokeStyle=edge;c.lineWidth=.85;c.stroke();
     if(i%4===0)oval(c,x,y,spark*.32,spark*.32,white);
    }
   }
   c.globalAlpha=alpha;
   break;
  }
  }
 }
 function pumpkin(c){
  oval(c,0,6,23,14,'#b85c26');oval(c,0,6,14,15,'#ed9038');
  shape(c,[[0,-9],[3,-17]],null,green,5);shape(c,[[-11,1],[-5,1],[-8,-4]],'#452a36');shape(c,[[11,1],[5,1],[8,-4]],'#452a36');
  shape(c,[[-11,7],[0,13],[11,7]],null,'#452a36',3);
 }
 function flower(c,color){
  for(let i=0;i<5;i++)oval(c,Math.sin(i*tau/5)*8,Math.cos(i*tau/5)*8-7,5,5,color);
  oval(c,0,-7,4,4,yellow);shape(c,[[0,0],[0,18],[7,12]],null,green,2);
 }
 function pennant(c,color){
  shape(c,[[-12,-5],[12,-5],[0,22]],color,'#ffffffaa',1);
 }
 // Edge artwork uses stable pseudo-random geometry, not a row of repeated icons.
 const decoRand=(i,s=0)=>((Math.imul(i+17,2654435761)^Math.imul(s+31,1597334677))>>>0)/4294967296;
 const decoBright=['#e62d62','#087fe9','#e9a416','#13a875','#934bdc','#f16a35','#04a5bd'];
 const decoDark=['#9c1543','#0845a4','#a36306','#067047','#54259b','#b63c18','#066c83'];
 function decorationMetrics(width,height,device){
  const scale=Math.min(device.size/100,height*.88/78),depth=Math.min(height,Math.ceil(78*scale));
  const spacing=(123-device.intensity*.73)*Math.max(scale,device.size/100*.78);
  return {scale,depth,count:Math.min(48,Math.max(1,Math.round(width/Math.max(15,spacing))))};
 }
 function line(c,x1,y1,x2,y2,color,width=1){shape(c,[[x1,y1],[x2,y2]],null,color,width);}
 function ribbon(c,x,length,width,seed,phase,front,back){
  const wave=1.5+decoRand(seed,8)*2.1,amplitude=width*(.48+decoRand(seed,2)*.28);
  const twist=decoRand(seed,3)*tau,steps=Math.max(9,Math.ceil(length/2.5));
  const sides=t=>{
   const a=t*wave*tau+twist;
   const center=x+Math.sin(a)*amplitude*t+Math.sin(phase+seed*.8)*t*t*3;
   const half=Math.max(.65,Math.abs(Math.cos(a))*width*.5)*(1-t*.23);
   return [center-half,center+half,t*length,Math.cos(a)];
  };
  let p=sides(0);
  for(let i=1;i<=steps;i++){
   const q=sides(i/steps),f=(p[3]+q[3])>=0;
   shape(c,[[p[0],p[2]],[p[1],p[2]],[q[1],q[2]],[q[0],q[2]]],f?front:back);
   if(f)line(c,p[0]+.7,p[2],q[0]+.7,q[2],'rgba(255,255,255,.42)',.8);
   p=q;
  }
 }
 function snowEdge(c,w,n,seed){
  const glacier=c.createLinearGradient(0,0,0,67);
  glacier.addColorStop(0,'#e6f7ff');glacier.addColorStop(.33,'#b3dff1');glacier.addColorStop(.78,'#86bcd7');glacier.addColorStop(1,'#e6f6ff');
  for(let i=0;i<n;i++){
   const x=(i+.18+decoRand(i+seed,2)*.64)*w/n;
   const length=19+Math.pow(decoRand(i+seed,5),.72)*52,wide=3.5+decoRand(i+seed,9)*5.5,lean=(decoRand(i+seed,11)-.5)*wide;
   c.beginPath();c.moveTo(x-wide,4);c.quadraticCurveTo(x-wide*.64,length*.59,x+lean,length);
   c.quadraticCurveTo(x+wide*.48,length*.54,x+wide,5);c.closePath();c.fillStyle=glacier;c.fill();c.strokeStyle='#92b9d1';c.lineWidth=.85;c.stroke();
   c.beginPath();c.moveTo(x-wide*.23,10);c.quadraticCurveTo(x+lean*.2,length*.55,x+lean,length*.92);c.strokeStyle='rgba(255,255,255,.78)';c.lineWidth=1.6;c.stroke();
  }
  const cap=c.createLinearGradient(0,0,0,20);cap.addColorStop(0,'#f8fcff');cap.addColorStop(.65,'#ffffff');cap.addColorStop(1,'#d7eaf6');
  const steps=Math.max(2,Math.min(110,Math.ceil(w/27)));
  c.beginPath();c.moveTo(0,0);c.lineTo(w,0);c.lineTo(w,8+decoRand(steps+seed,7)*7);
  for(let i=steps;i>0;i--){
   const right=i*w/steps,left=(i-1)*w/steps,base=8+decoRand(i-1+seed,7)*7;
   c.quadraticCurveTo((right+left)/2,base+4+decoRand(i+seed,6)*7,left,base);
  }
  c.closePath();c.fillStyle=cap;c.fill();c.strokeStyle='#a5cade';c.lineWidth=.9;c.stroke();
 }
 function sprig(c,x,y,len,dir,palette,seed){
  const tip=x+dir*len;
  line(c,x,y,tip,y+len*.25,palette[0],2.2);
  for(let i=0;i<8;i++){
   const f=(i+.4)/8,px=x+dir*len*f,py=y+len*.25*f,L=(1-f*.62)*(8+decoRand(seed+i,4)*10);
   line(c,px,py,px+dir*L*.75,py-L*.72,palette[1],1.6);
   line(c,px,py,px+dir*L,py+L*.7,palette[2],1.7);
  }
 }
 function hangingLeaf(c,x,y,len,width,angle,color){
  c.save();c.translate(x,y);c.rotate(angle);
  c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-width*.9,len*.19,-width,len*.68,0,len);
  c.bezierCurveTo(width,len*.68,width*.8,len*.23,0,0);c.closePath();c.fillStyle=color;c.fill();
  line(c,0,1,0,len*.87,'rgba(100,62,28,.48)',1);
  line(c,0,len*.46,width*.5,len*.28,'rgba(100,62,28,.38)',.75);
  line(c,0,len*.63,-width*.55,len*.43,'rgba(100,62,28,.38)',.75);c.restore();
 }
 function web(c,x,y,r,dir){
  c.save();c.translate(x,y);c.scale(dir,1);
  const shade='#81768f',light='#e7e5ef';
  for(let i=0;i<=5;i++){const a=i*Math.PI/10;line(c,0,0,Math.cos(a)*r,Math.sin(a)*r,shade,1.35);line(c,0,0,Math.cos(a)*r,Math.sin(a)*r,light,.65);}
  for(let ring=1;ring<=4;ring++){
   const radius=ring*r/4;c.beginPath();c.moveTo(radius,0);
   for(let i=1;i<=5;i++){const a=i*Math.PI/10,mid=a-Math.PI/20;c.quadraticCurveTo(Math.cos(mid)*radius*.84,Math.sin(mid)*radius*.84,Math.cos(a)*radius,Math.sin(a)*radius);}
   c.lineWidth=1.25;c.strokeStyle=shade;c.stroke();c.lineWidth=.6;c.strokeStyle=light;c.stroke();
  }c.restore();
 }
 function spider(c,x,y){
  line(c,x,0,x,y,'#80758b',1);
  for(let i=0;i<4;i++){const yy=y-4+i*3;for(const dir of [-1,1])shape(c,[[x,yy],[x+dir*8,yy-5],[x+dir*12,yy+4]],null,'#302b3e',1.6);}
  oval(c,x,y,6.2,7.7,'#8e809f');oval(c,x,y,5.5,7,'#302b3e');oval(c,x,y-6,4,4,'#42364d');oval(c,x-1.6,y-7,.85,.85,'#ec9553');oval(c,x+1.6,y-7,.85,.85,'#ec9553');
 }
 function edgeDecoration(c,theme,width,height,device,phase=0,crestUrl='',limit=48,seed=0){
  const metrics=decorationMetrics(width,height,device),{scale,depth}=metrics;
  if(scale<=0||width<=0||depth<=0||limit<=0)return 0;
  const n=Math.min(metrics.count,limit),w=width/scale;
  c.save();c.beginPath();c.rect(0,0,width,depth);c.clip();c.scale(scale,scale);
  if(theme==='winter'){snowEdge(c,w,n,seed);c.restore();return n;}
  if(theme==='halloween'){
   const r=Math.min(w*.32,67);web(c,0,0,r,1);web(c,w,0,r,-1);
   const count=Math.max(1,Math.min(8,Math.ceil(n/3)));
   for(let i=0;i<count;i++){const x=(i+.5)*w/count,drop=23+decoRand(i+seed,9)*43;spider(c,x+Math.sin(phase+i)*2,drop);}
   if(w>135){c.save();c.translate(w*.26,17);c.scale(.54,.54);pumpkin(c);c.restore();}
   c.restore();return n;
  }
  for(let i=0;i<n;i++){
   const k=i+seed,x=(i+.24+decoRand(k,1)*.52)*w/n,d=decoRand(k,5),color=decoBright[k%decoBright.length],dark=decoDark[k%decoDark.length];
   c.save();if(phase){c.translate(x,0);c.rotate(Math.sin(phase+k*.73)*.045);c.translate(-x,0);}
   if(theme==='carnival'){
    ribbon(c,x,23+d*53,7+decoRand(k,8)*8,k,phase,color,dark);
   }else if(theme==='christmas'){
    const foliage=['#204c37','#23714c','#3b9262'];
    sprig(c,x,3,18+d*19,i%2?1:-1,foliage,i);
    sprig(c,x,1,16+d*14,i%2?-1:1,foliage,i+10);
    if(i%3!==1){
     const y=21+d*36,r=6+decoRand(k,4)*4,ball=i%2?'#c32943':'#c69b33';
     line(c,x,4,x,y-r,'#b1a169',1.25);oval(c,x,y,r,r,ball);oval(c,x-r*.28,y-r*.35,r*.24,r*.34,'rgba(255,255,255,.68)');
     shape(c,[[x-3,y-r-1],[x+3,y-r-1],[x+2.5,y-r+2],[x-2.5,y-r+2]],'#d5bc72');
    }else{
     const y=12+d*8,glow=.62+.38*Math.cos(phase+i*1.6);c.save();c.globalAlpha*=glow;oval(c,x,y,5.5,5.5,'#ffec99');oval(c,x,y,2.4,2.4,'#fffdf3');c.restore();
    }
   }else if(theme==='newyear'){
    const metallic=i%2?'#d1ab45':'#a0b7cb',shine=i%2?'#f6df92':'#eef7ff';
    ribbon(c,x,24+d*49,5+d*5,k,phase,shine,metallic);
    if(i%3===0){const y=34+d*31;line(c,x+9,1,x+9,y,metallic,1);star(c,x+9,y,4.5+d*4,shine);}
   }else if(theme==='easter'){
    const stem=17+d*23;line(c,x,0,x-3,stem,'#4e8c52',1.7);
    hangingLeaf(c,x-1,5,16,5,.9,'#73ac55');
    hangingLeaf(c,x-2,12,15,4,-.92,'#93b968');
    if(i%3===0){c.save();c.translate(x-3,stem+3);c.scale(.57,.57);flower(c,['#de6a99','#f1c84b','#9175d9'][i%3]);c.restore();}
    else {const y=34+d*22;line(c,x+4,0,x+4,y-8,'#92a85e',1);c.save();c.translate(x+4,y);c.scale(.48,.48);egg(c,['#ee9bb7','#f3c35f','#89c3e3','#ad95df'][i%4]);c.restore();}
   }else if(theme==='marksmen'){
    const width=15+d*10,len=24+d*41,y=4;
    line(c,x-width*.6,y,x+width*.6,y,'#94754d',2);
    shape(c,[[x-width/2,y],[x+width/2,y],[x+width/2,y+len],[x,y+len-8],[x-width/2,y+len]],'#28724b','#21593d',1);
    shape(c,[[x-width/2,y],[x,y],[x,y+len-8],[x-width/2,y+len]],'#f7faf1');
    hangingLeaf(c,x+width*.52,0,20,7,-.6,'#388658');
   }else if(theme==='autumn'){
    const palette=['#d55e32','#c13c35','#b97a2d','#e3ad41','#987143','#ca742a'];
    const y=12+d*16;line(c,x,0,x+4,y,'#9f7046',2);
    hangingLeaf(c,x+3,y,23+d*22,10+d*3,(decoRand(k,7)-.5)*1.5,palette[i%palette.length]);
    hangingLeaf(c,x,4,18+d*10,8,-.9,palette[(i+2)%palette.length]);
    if(i%3===0)hangingLeaf(c,x+8,12,20,8,.95,palette[(i+4)%palette.length]);
   }else if(theme==='birthday'){
    const y=13+d*14;
    c.save();c.translate(x,y);c.scale(.43+d*.14,.43+d*.14);balloon(c,color);c.restore();
    ribbon(c,x+5,35+d*39,3.8,k,phase,color,dark);
   }else if(theme==='anniversary'){
    const y=25+d*26;
    ribbon(c,x,30+d*43,9,k,phase,'#dbb74b','#947021');
    if(i%4===0){
     line(c,x,0,x,y-11,'#aa862f',1.3);
     oval(c,x,y,13,13,'#c7a13c');oval(c,x,y,11.5,11.5,'#293d6e');
     c.save();c.translate(x,y);c.scale(.27,.27);crest(c,crestUrl);c.restore();
    }else if(i%2===0){line(c,x+9,0,x+9,y,'#c5a350',1);star(c,x+9,y,6,'#e1bd59');}
   }
   c.restore();
  }
  c.restore();return n;
 }
 function headerGlyph(c,theme,width,size,index){
  const half=width*.43,height=Math.max(2,Math.min(5,size*.105));
  if(theme==='winter'||theme==='christmas'){
   // The snow follows each glyph's ink edge. Icicles are spaced out so the digits stay legible.
   const snow=c.createLinearGradient(0,-height,0,height);
   snow.addColorStop(0,'#ffffff');snow.addColorStop(1,'#c7e9ff');
   c.beginPath();c.moveTo(-half,height*.4);
   c.bezierCurveTo(-half,-height,-half*.48,-height*.85,0,-height*.7);
   c.bezierCurveTo(half*.56,-height*1.35,half,-height*.8,half,height*.4);
   c.quadraticCurveTo(half*.45,height,-half,height*.4);
   c.fillStyle=snow;c.fill();
   if(index%3!==1&&width>8){
    const x=(index%2-.5)*half;
    shape(c,[[x-2,height*.45],[x+2.5,height*.45],[x+.6,height*(1.55+index%3*.38)]],'#b4def8');
   }
   if(theme==='christmas'&&index%6===0){
    oval(c,half*.48,-height*.72,height*.52,height*.52,'#d94c53');
    shape(c,[[half*.25,-height],[half*.1,-height*1.7],[half*.65,-height*1.1]],'#4e9f75');
   }
   return;
  }
  if(theme==='carnival'){
   if(index%3===0){
    c.save();c.translate(half*.48,-height);
    c.scale(height/11,height/11);c.rotate(-.8);streamer(c,colors[index%colors.length],index*.55);c.restore();
   }else{
    c.save();c.translate(half*.35,-height*.7);c.rotate(index);
    c.fillStyle=colors[index%colors.length];c.fillRect(-height*.5,-height*.4,height,height*.8);c.restore();
   }
   return;
  }
  if(index%3===1)return;
  c.save();
  c.translate(index%2?half*.43:-half*.35,-height*.82);
  if(theme==='newyear')star(c,0,0,height*1.32,index%2?gold:white);
  else if(theme==='easter'){c.scale(height/24,height/24);egg(c,colors[index%colors.length]);}
  else if(theme==='marksmen'){c.scale(height/13,height/13);pennant(c,index%2?'#4fbc80':white);}
  else if(theme==='halloween'){c.scale(height/31,height/31);bat(c,index*.25);}
  else if(theme==='autumn'){c.scale(height/27,height/27);c.rotate(-.7);leaf(c,index%2?'#f0a657':'#cb724b');}
  else if(theme==='birthday'){c.scale(height/29,height/29);balloon(c,colors[index%colors.length]);}
  else if(theme==='anniversary')star(c,0,0,height*1.05,index%2?gold:'#f5e6aa');
  c.restore();
 }
 window.KCSeasonalArt=Object.freeze({particle,edgeDecoration,decorationMetrics,headerGlyph});
})();

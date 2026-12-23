// Comet Cove Kart Cup — an original pseudo-3D kart racer.
// Sunset cove circuit, 8 karts, 3 laps, item boxes, drift boost, AI rivals.
// Static files only, no network. Keyboard + mouse. Canvas 2D, synthesized audio.
const cv=document.getElementById('game'),ctx=cv.getContext('2d');
const W=1280,H=720,TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const overlap=(x1,w1,x2,w2,p=1)=>{const h1=w1*p/2,h2=w2*p/2;return!(x1+h1<x2-h2||x1-h1>x2+h2)};
// ---------- track ----------
const SEG=200,RUMBLE=3,ROAD_W=2100,LANES=3,CAM_H=1420,CAM_D=0.84,PLAYER_Z=CAM_H*CAM_D,DRAW=110,FOG=5;
const MAX_SPEED=SEG*62,CENTRIFUGAL=0.31;
let segments=[],trackLen=0;
const lastY=()=>segments.length?segments[segments.length-1].p2.world.y:0;
function addSeg(curve,y){const n=segments.length;segments.push({index:n,curve,
 p1:{world:{y:lastY(),z:n*SEG},camera:{},screen:{}},p2:{world:{y,z:(n+1)*SEG},camera:{},screen:{}},
 sprites:[],cars:[],color:Math.floor(n/RUMBLE)%2?'dark':'light'});}
function addRoad(enter,hold,leave,curve,y){const sy=lastY(),ey=sy+y*SEG,tot=enter+hold+leave;
 for(let n=0;n<enter;n++)addSeg(curve*(n/enter),lerp(sy,ey,n/tot));
 for(let n=0;n<hold;n++)addSeg(curve,lerp(sy,ey,(enter+n)/tot));
 for(let n=0;n<leave;n++)addSeg(curve*(1-n/leave),lerp(sy,ey,(enter+hold+n)/tot));}
function addSprite(seg,src,off){segments[seg%segments.length].sprites.push({src,off});}
function buildTrack(){segments=[];
 addRoad(25,25,25,0,0);            // start straight (grid + finish gantry)
 addRoad(30,30,30,2,12);           // lighthouse rise
 addRoad(30,30,30,-3,-8);          // palm esses
 addRoad(25,25,25,0,18);           // comet hill
 addRoad(35,35,35,4,-14);          // harbour sweeper
 addRoad(30,30,30,-2,6);
 addRoad(25,25,25,0,-12);          // beach straight, item rows
 addRoad(30,30,30,-4,10);
 addRoad(30,30,30,3,-6);
 addRoad(20,20,20,0,0);
 // flatten the join back to y=0
 const dy=lastY();segments.forEach((s,i)=>{const t=i/segments.length;s.p1.world.y-=dy*t;s.p2.world.y-=dy*(i+1)/segments.length;});
 trackLen=segments.length*SEG;
 const kinds=['palm','palm','rock','sign','lamp','palm','buoy','sign','rock','lamp'];
 for(let n=8;n<segments.length;n+=3){const side=n%2?1:-1;
   addSprite(n,kinds[n%kinds.length],side*(1.7+((n*37)%10)/14));
   if(n%9===0)addSprite(n+1,'palm',-side*2.4);}
 addSprite(40,'lighthouse',3.4);addSprite(150,'lighthouse',-3.6);
 for(let n=0;n<segments.length;n+=6)if(n%18===0){addSprite(n,'banner',0);}
}
const findSeg=z=>segments[Math.floor(z/SEG)%segments.length];
// ---------- racers ----------
const NAMES=['YOU','MIRA','JUNIPER','ORLO','PIPPA','SOL','TANSY','BRAM'];
const COLORS=['#ffcf2e','#ff4d6d','#2ee6a8','#4da3ff','#b06bff','#ff7a2e','#2ed3e6','#f2f2f2'];
const ITEMS=[{id:'boost',label:'COMET BOOST',icon:'🚀'},{id:'shield',label:'BUBBLE SHIELD',icon:'🫧'},
 {id:'mine',label:'STAR MINE',icon:'⭐'},{id:'magnet',label:'TIDE MAGNET',icon:'🧲'}];
let state='menu',countdown=0,raceTime=0,shake=0,flash='',flashT=0,paused=false,finishedAt=0;
let player,rivals=[],boxes=[],mines=[],particles=[],keys={},shot=null;
function reset(pose){buildTrack();raceTime=0;paused=false;flash='';particles=[];mines=[];
 player={x:0.35,z:0,speed:0,lap:1,item:null,boost:0,shield:0,drift:0,spin:0,finished:false,progress:0};
 rivals=NAMES.slice(1).map((name,i)=>({name,color:COLORS[i+1],x:(i%2?0.55:-0.55),z:-(Math.floor(i/2)+1)*SEG*2.2,
   speed:0,lap:1,skill:0.86+((i*29)%13)/100,lane:(i%3-1)*0.55,phase:i*1.7,finished:false,progress:0,spin:0}));
 boxes=[];for(let base=55;base<segments.length;base+=55)for(const lane of[-0.62,0,0.62])boxes.push({z:base*SEG,x:lane,taken:false,spin:base});
 if(pose==='grid'){state='grid';countdown=2.6;player.x=-0.45;
   rivals.forEach((r,i)=>{r.lap=1;const ahead=[1700,1700,3400,-600,-600,-1600,-1600][i];
     r.z=ahead;r.x=[0.45,-0.45,0.45,0.45,-0.45,0.45,-0.45][i];});}
 else if(pose==='race'||pose==='item'||pose==='finish'){state='race';
   player.z=(pose==='finish'?segments.length-14:118)*SEG;player.x=0.18;player.speed=MAX_SPEED*0.92;
   player.lap=pose==='finish'?3:2;player.item=ITEMS[0];player.boost=pose==='race'?1.2:0;raceTime=74.4;
   rivals.forEach((r,i)=>{r.lap=player.lap-(i<2?0:1);r.z=player.z+([2800,4200,2000,2600,3600,5400,7200][i]);r.x=[-0.62,0.55,-0.72,0.78,-0.1,0.35,-0.45][i];r.speed=MAX_SPEED*0.9;});
   if(pose==='item'){player.item=ITEMS[1];flash='ITEM GET!  🫧 BUBBLE SHIELD';flashT=2;
     let row=0;boxes.forEach(b=>{if(row<3&&b.z>player.z){b.z=player.z+SEG*11;b.x=[-0.62,0,0.62][row++];b.taken=false;}});}
   if(pose==='race'){let row=0;boxes.forEach(b=>{if(row<3&&b.z>player.z){b.z=player.z+SEG*20;b.x=[-0.62,0,0.62][row++];b.taken=false;}});}
   if(pose==='finish'){rivals.forEach((r,i)=>{r.lap=3;r.z=player.z-SEG*(3+i*2);});
     rivals[0].lap=2;rivals[0].z=player.z+1100;rivals[0].x=-0.78;rivals[1].lap=2;rivals[1].z=player.z+1500;rivals[1].x=0.8;flash='🏁 FINAL LAP — CROSS FIRST!';flashT=2;}
 }else state='menu';
}
function startRace(){reset('grid');beep(440,.12);}
function progressOf(r){return (r.lap-1)*trackLen+r.z;}
function position(){const all=[player,...rivals].map(progressOf).sort((a,b)=>b-a);return all.indexOf(progressOf(player))+1;}
// ---------- audio ----------
let AC=null,soundOn=true;
function beep(f,d=.15,type='square',g=.05){if(!soundOn)return;try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();
 const o=AC.createOscillator(),gn=AC.createGain();o.type=type;o.frequency.value=f;
 gn.gain.setValueAtTime(g,AC.currentTime);gn.gain.exponentialRampToValueAtTime(.001,AC.currentTime+d);
 o.connect(gn).connect(AC.destination);o.start();o.stop(AC.currentTime+d);}catch(e){}}
const jingle=ns=>ns.forEach((f,i)=>setTimeout(()=>beep(f,.22,'triangle',.07),i*130));
// ---------- input ----------
addEventListener('keydown',e=>{keys[e.code]=true;
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();
 if(e.code==='Space')useItem(); if(e.code==='KeyP'&&state==='race')paused=!paused;
 if(e.code==='Enter'&&(state==='menu'||state==='done'))startRace();});
addEventListener('keyup',e=>keys[e.code]=false);
cv.addEventListener('click',e=>{const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*W,y=(e.clientY-r.top)/r.height*H;
 if(state==='menu'&&x>440&&x<840&&y>520&&y<600)startRace();
 else if(state==='done')startRace(); else if(state==='race')useItem();});
document.getElementById('startBtn').onclick=startRace;
document.getElementById('soundBtn').onclick=e=>{soundOn=!soundOn;e.target.textContent=soundOn?'🔊 SOUND':'🔇 MUTED';};
function useItem(){if(state!=='race'||!player.item||paused)return;const it=player.item;player.item=null;
 if(it.id==='boost'){player.boost=2.2;beep(880,.3,'sawtooth',.06);}
 if(it.id==='shield'){player.shield=6;beep(660,.25,'sine',.07);}
 if(it.id==='mine'){mines.push({z:player.z-SEG,x:player.x,lap:player.lap});beep(330,.2);}
 if(it.id==='magnet'){rivals.forEach(r=>{if(progressOf(r)>progressOf(player)&&progressOf(r)-progressOf(player)<SEG*30)r.speed*=0.55;});player.boost=1.4;beep(990,.3,'triangle',.07);}
 flash=it.icon+' '+it.label+'!';flashT=1.4;}
// ---------- update ----------
function update(dt){if(paused)return;
 if(state==='grid'){countdown-=dt;if(countdown<=0){state='race';flash='GO! GO! GO!';flashT=1;jingle([523,659,784]);}return;}
 if(state!=='race')return;raceTime+=dt;if(flashT>0)flashT-=dt;
 const seg=findSeg(player.z),speedPct=player.speed/MAX_SPEED,dx=dt*2.1*speedPct,startZ=player.z;
 const steer=(keys.KeyA||keys.ArrowLeft?-1:0)+(keys.KeyD||keys.ArrowRight?1:0);
 player.x+=dx*steer;player.x-=dx*speedPct*seg.curve*CENTRIFUGAL;
 const drifting=(keys.ShiftLeft||keys.ShiftRight)&&steer!==0&&speedPct>0.45;
 player.drift=drifting?clamp(player.drift+dt,0,1.2):Math.max(0,player.drift-dt*3);
 if(!drifting&&player.drift>0.55){player.boost=Math.max(player.boost,0.9);flash='DRIFT BOOST!';flashT=1;player.drift=0;}
 if(player.boost>0)player.boost-=dt; if(player.shield>0)player.shield-=dt;
 const top=MAX_SPEED*(player.boost>0?1.35:1);
 if(player.spin>0){player.spin-=dt;player.speed=Math.max(0,player.speed-MAX_SPEED*dt*0.9);}
 else if(keys.KeyW||keys.ArrowUp)player.speed=Math.min(top,player.speed+MAX_SPEED*dt*(player.boost>0?0.75:0.42));
 else if(keys.KeyS||keys.ArrowDown)player.speed=Math.max(0,player.speed-MAX_SPEED*dt*0.85);
 else player.speed=Math.max(0,player.speed-MAX_SPEED*dt*0.16);
 if(Math.abs(player.x)>1&&player.speed>MAX_SPEED*0.32){player.speed=Math.max(MAX_SPEED*0.32,player.speed-MAX_SPEED*dt*0.7);shake=3;}
 player.x=clamp(player.x,-2.1,2.1);
 player.z+=player.speed*dt;
 // rival collision: gentle shove
 for(const r of rivals)if(Math.abs(r.z-player.z)<SEG*0.8&&overlap(player.x,0.55,r.x,0.55,1.1)){
   if(player.shield>0){r.spin=1.2;r.speed*=0.4;}else{player.speed*=0.94;player.x+=player.x<r.x?-0.06:0.06;shake=2;}}
 // item boxes
 for(const b of boxes){if(b.taken)continue;let dz=b.z-player.z;if(dz<-trackLen/2)dz+=trackLen;
   if(Math.abs(dz)<SEG*0.7&&Math.abs(b.x-player.x)<0.42){b.taken=true;
     if(!player.item){player.item=ITEMS[Math.floor(Math.random()*ITEMS.length)];
       flash='ITEM GET!  '+player.item.icon+' '+player.item.label;flashT=1.6;jingle([784,1046]);}
     burst(player.x,1);setTimeout(()=>b.taken=false,6000);}}
 for(const m of mines)for(const r of rivals)if(r.spin<=0&&Math.abs(r.z-m.z)<SEG*0.6&&Math.abs(r.x-m.x)<0.4){r.spin=1.4;r.speed*=0.35;m.z=-1e9;}
 mines=mines.filter(m=>m.z>-1e8);
 if(player.z>=trackLen){player.z-=trackLen;player.lap++;boxes.forEach(b=>b.taken=false);
   if(player.lap>3){state='done';finishedAt=raceTime;jingle([523,659,784,1046,1318]);}
   else{flash=player.lap===3?'🏁 FINAL LAP!':'LAP '+player.lap+' / 3';flashT=2;beep(1046,.25,'triangle',.07);}}
 rivals.forEach(r=>{const rseg=findSeg(((r.z%trackLen)+trackLen)%trackLen);
   let target=MAX_SPEED*r.skill*(1-Math.abs(rseg.curve)*0.035);
   const gap=progressOf(r)-progressOf(player);target*=gap>SEG*60?0.94:gap<-SEG*60?1.06:1; // rubber band
   if(r.spin>0){r.spin-=dt;target*=0.3;}
   r.speed+=clamp(target-r.speed,-MAX_SPEED*dt*0.6,MAX_SPEED*dt*0.3);
   r.x=clamp(r.lane+Math.sin(raceTime*0.7+r.phase)*0.38,-0.92,0.92);
   r.z+=r.speed*dt;if(r.z>=trackLen){r.z-=trackLen;r.lap++;}});
 particles=particles.filter(p=>(p.life-=dt)>0);particles.forEach(p=>{p.y+=p.vy*dt;p.x+=p.vx*dt;});
 if(shake>0)shake=Math.max(0,shake-dt*8);
}
function burst(x,n){for(let i=0;i<22;i++)particles.push({x:x+(Math.random()-.5)*.4,y:Math.random()*.5,vx:(Math.random()-.5)*1.4,vy:1+Math.random()*1.6,life:.7,c:['#ffd23e','#ff4d6d','#2ee6a8','#fff'][i%4]});}
// ---------- drawing helpers ----------
function poly(x1,y1,x2,y2,x3,y3,x4,y4,c){ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.lineTo(x3,y3);ctx.lineTo(x4,y4);ctx.closePath();ctx.fill();}
function rr(x,y,w,h,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
function text(s,x,y,size,c='#fff',align='center',weight=900){ctx.font=`${weight} ${size}px Verdana,sans-serif`;ctx.textAlign=align;
 ctx.lineWidth=Math.max(3,size/9);ctx.strokeStyle='rgba(20,4,45,.85)';ctx.strokeText(s,x,y);ctx.fillStyle=c;ctx.fillText(s,x,y);}
function project(p,camX,camY,camZ){p.camera.x=(p.world.x||0)-camX;p.camera.y=p.world.y-camY;p.camera.z=p.world.z-camZ;
 p.screen.scale=CAM_D/Math.max(1,p.camera.z);p.screen.x=Math.round(W/2+p.screen.scale*p.camera.x*W/2);
 p.screen.y=Math.round(H/2-p.screen.scale*p.camera.y*H/2);p.screen.w=Math.round(p.screen.scale*ROAD_W*W/2);}
function drawSky(skyOff,hillOff){const g=ctx.createLinearGradient(0,0,0,H*0.62);
 g.addColorStop(0,'#2b1055');g.addColorStop(.45,'#7b2d8b');g.addColorStop(.75,'#ff6b4a');g.addColorStop(1,'#ffb02e');
 ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 // sun + sea band
 ctx.fillStyle='#ffe9a3';ctx.beginPath();ctx.arc(W*0.72,H*0.40,62,0,TAU);ctx.fill();
 ctx.fillStyle='#fff6cf';ctx.beginPath();ctx.arc(W*0.72,H*0.40,46,0,TAU);ctx.fill();
 ctx.fillStyle='rgba(255,255,255,.75)';
 for(let i=0;i<7;i++){const cx=((i*260-skyOff*0.4)%(W+320)+W+320)%(W+320)-160,cy=52+(i%3)*46;
   ctx.beginPath();ctx.ellipse(cx,cy,74,17,0,0,TAU);ctx.ellipse(cx+44,cy+7,52,13,0,0,TAU);ctx.fill();}
 ctx.strokeStyle='rgba(30,8,60,.8)';ctx.lineWidth=3;
 for(let i=0;i<6;i++){const bx=((i*230-skyOff)%(W+200)+W+200)%(W+200)-100,by=90+(i%4)*34;
   ctx.beginPath();ctx.moveTo(bx-13,by);ctx.quadraticCurveTo(bx-4,by-8,bx,by);ctx.quadraticCurveTo(bx+5,by-8,bx+14,by);ctx.stroke();}
 // layered headlands
 for(const[off,base,col,amp]of[[hillOff*0.25,H*0.52,'#5b2a86',70],[hillOff*0.55,H*0.57,'#3c1a63',52]]){
   ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(0,base);
   for(let x=0;x<=W;x+=40)ctx.lineTo(x,base-Math.abs(Math.sin((x+off)*0.004))*amp-Math.sin((x+off)*0.011)*14);
   ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.fill();}
}
function drawSprite(kind,x,y,roadHalf,flip){const s=roadHalf*0.36;if(s<3)return;
 ctx.save();ctx.translate(x,y);if(flip)ctx.scale(-1,1);
 if(kind==='palm'){const h=s*1.9;ctx.strokeStyle='#6b4226';ctx.lineWidth=Math.max(2,s*0.13);
   ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(s*0.22,-h*0.6,s*0.42,-h);ctx.stroke();
   ctx.strokeStyle='#159a5c';ctx.lineWidth=Math.max(2,s*0.09);
   for(let i=0;i<7;i++){const a=-2.7+i*0.48;ctx.beginPath();ctx.moveTo(s*0.42,-h);
     ctx.quadraticCurveTo(s*0.42+Math.cos(a)*s*0.75,-h+Math.sin(a)*s*0.55-s*0.25,s*0.42+Math.cos(a)*s*1.15,-h+Math.sin(a)*s*0.8+s*0.25);ctx.stroke();}
   ctx.fillStyle='#8a5a2b';ctx.beginPath();ctx.arc(s*0.34,-h+s*0.08,s*0.13,0,TAU);ctx.arc(s*0.52,-h+s*0.1,s*0.12,0,TAU);ctx.fill();}
 else if(kind==='lighthouse'){const h=s*3.4,w=s*0.72;
   for(let i=0;i<5;i++){ctx.fillStyle=i%2?'#fff':'#e63950';const yy=-h*i/5,ww=w*(1-i*0.11);
     ctx.fillRect(-ww/2,yy-h/5,ww,h/5+1);}
   rr(-w*0.42,-h-s*0.34,w*0.84,s*0.36,s*0.06,'#22304d');
   ctx.fillStyle='#ffe66d';ctx.beginPath();ctx.arc(0,-h-s*0.16,s*0.17,0,TAU);ctx.fill();
   ctx.fillStyle='rgba(255,230,109,.28)';ctx.beginPath();ctx.moveTo(0,-h-s*0.16);ctx.lineTo(s*2.6,-h-s*0.75);ctx.lineTo(s*2.6,-h+s*0.4);ctx.fill();
   ctx.fillStyle='#22304d';ctx.beginPath();ctx.moveTo(-w*0.55,-h-s*0.34);ctx.lineTo(0,-h-s*0.72);ctx.lineTo(w*0.55,-h-s*0.34);ctx.fill();}
 else if(kind==='rock'){ctx.fillStyle='#7d7f96';ctx.beginPath();ctx.moveTo(-s*0.7,0);ctx.lineTo(-s*0.35,-s*0.62);
   ctx.lineTo(s*0.15,-s*0.85);ctx.lineTo(s*0.72,-s*0.3);ctx.lineTo(s*0.8,0);ctx.fill();
   ctx.fillStyle='#a8aac0';ctx.beginPath();ctx.moveTo(-s*0.35,-s*0.62);ctx.lineTo(s*0.15,-s*0.85);ctx.lineTo(s*0.3,-s*0.3);ctx.lineTo(-s*0.1,-s*0.25);ctx.fill();}
 else if(kind==='lamp'){ctx.strokeStyle='#22304d';ctx.lineWidth=Math.max(2,s*0.07);
   ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-s*1.7);ctx.quadraticCurveTo(0,-s*1.95,s*0.42,-s*1.95);ctx.stroke();
   ctx.fillStyle='#ffe66d';ctx.beginPath();ctx.arc(s*0.46,-s*1.9,s*0.16,0,TAU);ctx.fill();}
 else if(kind==='buoy'){ctx.fillStyle='#ff4d6d';ctx.beginPath();ctx.moveTo(-s*0.34,0);ctx.lineTo(0,-s*0.95);ctx.lineTo(s*0.34,0);ctx.fill();
   ctx.fillStyle='#fff';ctx.fillRect(-s*0.2,-s*0.52,s*0.4,s*0.16);}
 else if(kind==='banner'){/* handled as gantry in segment loop */}
 else{ // sign
   ctx.fillStyle='#5b3a1e';ctx.fillRect(-s*0.05,-s*0.95,s*0.1,s*0.95);
   rr(-s*0.62,-s*1.42,s*1.24,s*0.52,s*0.09,'#0e7c86');
   ctx.fillStyle='#fff';ctx.font=`900 ${Math.max(7,s*0.3)}px Verdana`;ctx.textAlign='center';
   ctx.fillText('COVE →',0,-s*1.06);}
 ctx.restore();}
function drawKart(x,y,w,color,name,steer=0,boost=false,shield=false,isPlayer=false){
 const h=w*0.62;ctx.save();ctx.translate(x,y);ctx.rotate(steer*0.05);
 ctx.fillStyle='rgba(0,0,0,.35)';ctx.beginPath();ctx.ellipse(0,0,w*0.56,h*0.16,0,0,TAU);ctx.fill();
 if(boost){for(const sx of[-0.2,0.2]){const fl=w*(0.34+Math.random()*0.22);
   const g=ctx.createLinearGradient(0,-h*0.18,0,fl);g.addColorStop(0,'#fff3b0');g.addColorStop(.4,'#ff8a2e');g.addColorStop(1,'rgba(255,60,60,0)');
   ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(sx*w-w*0.07,-h*0.16);ctx.lineTo(sx*w+w*0.07,-h*0.16);ctx.lineTo(sx*w,fl);ctx.fill();}}
 // rear tyres
 for(const sx of[-1,1]){rr(sx*w*0.5-w*0.13,-h*0.52,w*0.26,h*0.52,w*0.07,'#14141c');
   rr(sx*w*0.5-w*0.09,-h*0.46,w*0.18,h*0.4,w*0.05,'#2b2b38');
   ctx.fillStyle='#cfd6e4';ctx.beginPath();ctx.arc(sx*w*0.5,-h*0.24,w*0.055,0,TAU);ctx.fill();}
 // body + nose cone seen from behind, side pods
 rr(-w*0.46,-h*0.62,w*0.92,h*0.5,w*0.14,color);
 rr(-w*0.46,-h*0.62,w*0.92,h*0.16,w*0.08,'rgba(255,255,255,.35)');
 rr(-w*0.3,-h*0.34,w*0.6,h*0.22,w*0.08,'rgba(0,0,0,.28)');
 ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(0,-h*0.42,w*0.11,0,TAU);ctx.fill();
 text(isPlayer?'7':String(2+NAMES.indexOf(name)),0,-h*0.42+w*0.055,w*0.15,'#22104a');
 // exhausts
 for(const sx of[-0.2,0.2]){ctx.fillStyle='#9aa4b8';ctx.beginPath();ctx.arc(sx*w,-h*0.18,w*0.055,0,TAU);ctx.fill();
   ctx.fillStyle='#333';ctx.beginPath();ctx.arc(sx*w,-h*0.18,w*0.032,0,TAU);ctx.fill();}
 // seat + driver torso + arms
 rr(-w*0.24,-h*0.98,w*0.48,h*0.48,w*0.12,'#22304d');
 rr(-w*0.2,-h*1.02,w*0.4,h*0.42,w*0.12,'#2b3a5e');rr(-w*0.2,-h*0.86,w*0.4,h*0.12,4,color);
 ctx.strokeStyle=color;ctx.lineWidth=w*0.11;ctx.lineCap='round';
 for(const sx of[-1,1]){ctx.beginPath();ctx.moveTo(sx*w*0.17,-h*0.92);ctx.lineTo(sx*w*0.34,-h*0.72);ctx.stroke();}
 // helmet with visor stripe + fin
 ctx.fillStyle=color;ctx.beginPath();ctx.arc(0,-h*1.16,w*0.21,0,TAU);ctx.fill();
 ctx.fillStyle='rgba(255,255,255,.85)';ctx.beginPath();ctx.ellipse(0,-h*1.2,w*0.2,w*0.075,0,Math.PI,TAU);ctx.fill();
 ctx.fillStyle='#17203a';rr(-w*0.19,-h*1.2,w*0.38,h*0.11,w*0.05,'#17203a');
 rr(-w*0.035,-h*1.46,w*0.07,h*0.2,w*0.03,color);
 // spoiler
 ctx.fillStyle='#17203a';ctx.fillRect(-w*0.04,-h*0.72,w*0.08,h*0.16);
 rr(-w*0.46,-h*0.80,w*0.92,h*0.11,w*0.05,'#17203a');
 rr(-w*0.46,-h*0.80,w*0.92,h*0.045,w*0.02,color);
 if(shield){ctx.strokeStyle='rgba(120,230,255,.9)';ctx.lineWidth=Math.max(2,w*0.02);
   ctx.fillStyle='rgba(120,230,255,.16)';ctx.beginPath();ctx.ellipse(0,-h*0.62,w*0.68,h*0.85,0,0,TAU);ctx.fill();ctx.stroke();}
 ctx.restore();
 if(name&&w>70)text(name,x,y-h*1.62,clamp(w*0.16,13,24),'#fff');
}
function drawItemBox(x,y,s,t){ctx.save();ctx.translate(x,y-Math.sin(t*4+x)*s*0.08);ctx.rotate(Math.sin(t*2+x)*0.16);
 const g=ctx.createLinearGradient(-s,-s,s,s);g.addColorStop(0,'#7df9ff');g.addColorStop(.5,'#3e9bff');g.addColorStop(1,'#b06bff');
 ctx.fillStyle=g;ctx.strokeStyle='#fff';ctx.lineWidth=Math.max(2,s*0.07);
 ctx.beginPath();ctx.roundRect(-s*0.55,-s*0.55,s*1.1,s*1.1,s*0.18);ctx.fill();ctx.stroke();
 text('?',0,s*0.34,s*0.85,'#fff');ctx.restore();
 ctx.fillStyle='rgba(125,249,255,.35)';ctx.beginPath();ctx.ellipse(x,y+s*0.75,s*0.7,s*0.18,0,0,TAU);ctx.fill();}
function renderSegment(x1,y1,w1,x2,y2,w2,col,isStart){
 const r1=w1/6,r2=w2/6,l1=w1/32,l2=w2/32;
 ctx.fillStyle=col==='light'?'#1fa37a':'#18916d';ctx.fillRect(0,y2,W,y1-y2);
 // sand shoulders
 poly(x1-w1-r1,y1,x1-w1,y1,x2-w2,y2,x2-w2-r2,y2,col==='light'?'#f4d58a':'#eac87c');
 poly(x1+w1+r1,y1,x1+w1,y1,x2+w2,y2,x2+w2+r2,y2,col==='light'?'#f4d58a':'#eac87c');
 // rumble strips
 poly(x1-w1-r1*0.55,y1,x1-w1,y1,x2-w2,y2,x2-w2-r2*0.55,y2,col==='light'?'#e63950':'#ffffff');
 poly(x1+w1+r1*0.55,y1,x1+w1,y1,x2+w2,y2,x2+w2+r2*0.55,y2,col==='light'?'#ffffff':'#e63950');
 // asphalt
 poly(x1-w1,y1,x1+w1,y1,x2+w2,y2,x2-w2,y2,col==='light'?'#4a4e69':'#43465e');
 if(isStart){const n=10;for(let i=0;i<n;i++){const xa=lerp(x1-w1,x1+w1,i/n),xb=lerp(x1-w1,x1+w1,(i+1)/n);
   const xc=lerp(x2-w2,x2+w2,(i+1)/n),xd=lerp(x2-w2,x2+w2,i/n);
   poly(xa,y1,xb,y1,xc,y2,xd,y2,i%2?'#111':'#fff');}}
 else if(col==='light')for(let lane=1;lane<LANES;lane++){const lx1=x1-w1+2*w1*lane/LANES,lx2=x2-w2+2*w2*lane/LANES;
   poly(lx1-l1/2,y1,lx1+l1/2,y1,lx2+l2/2,y2,lx2-l2/2,y2,'rgba(255,255,255,.85)');}
}
function render(){const base=findSeg(player.z),basePct=(player.z%SEG)/SEG;
 const pSeg=findSeg(player.z+PLAYER_Z),pPct=((player.z+PLAYER_Z)%SEG)/SEG;
 const playerY=lerp(pSeg.p1.world.y,pSeg.p2.world.y,pPct);
 let maxY=H,x=0,dx=-(base.curve*basePct);
 const skyOff=player.z*0.002+player.x*30,hillOff=player.z*0.01;
 drawSky(skyOff,hillOff);
 ctx.save();if(shake)ctx.translate((Math.random()-.5)*shake*2,(Math.random()-.5)*shake*2);
 // collect visible segments front-to-back for sprites/cars
 const vis=[];
 for(let n=0;n<DRAW;n++){const seg=segments[(base.index+n)%segments.length];
   seg.looped=seg.index<base.index;seg.fog=Math.exp(-((n/DRAW)**2)*FOG);seg.clip=maxY;
   project(seg.p1,player.x*ROAD_W-x,playerY+CAM_H,player.z-(seg.looped?trackLen:0));
   project(seg.p2,player.x*ROAD_W-x-dx,playerY+CAM_H,player.z-(seg.looped?trackLen:0));
   x+=dx;dx+=seg.curve;
   if(seg.p1.camera.z<=CAM_D||seg.p2.screen.y>=seg.p1.screen.y||seg.p2.screen.y>=maxY)continue;
   renderSegment(seg.p1.screen.x,seg.p1.screen.y,seg.p1.screen.w,seg.p2.screen.x,seg.p2.screen.y,seg.p2.screen.w,
     seg.color,seg.index<2);
   maxY=seg.p1.screen.y;vis.push(seg);}
 // back-to-front: sprites, boxes, mines, rival karts
 const t=performance.now()/1000;
 for(let n=vis.length-1;n>=0;n--){const seg=vis[n];
   for(const sp of seg.sprites){if(sp.src==='banner')continue;
     const scale=seg.p1.screen.scale,sx=seg.p1.screen.x+scale*sp.off*ROAD_W*W/2,sy=seg.p1.screen.y;
     drawSprite(sp.src,sx,sy,seg.p1.screen.w,sp.off<0);}
   // start/finish gantry over segment 4
   if(seg.index===4){const s=seg.p1.screen.scale,cx=seg.p1.screen.x,cy=seg.p1.screen.y,w=seg.p1.screen.w;
     const gh=w*1.05;ctx.fillStyle='#17203a';
     ctx.fillRect(cx-w*1.12,cy-gh,w*0.07,gh);ctx.fillRect(cx+w*1.05,cy-gh,w*0.07,gh);
     rr(cx-w*1.18,cy-gh,w*2.36,gh*0.24,8,'#17203a');
     for(let i=0;i<16;i++)for(let j=0;j<2;j++){ctx.fillStyle=(i+j)%2?'#fff':'#111';
       ctx.fillRect(cx-w*1.18+i*w*2.36/16,cy-gh+j*gh*0.07,w*2.36/16,gh*0.07);}
     text('🏁 COMET COVE CUP 🏁',cx,cy-gh+gh*0.205,clamp(gh*0.11,10,34),'#ffd23e');}
   for(const b of boxes){if(b.taken)continue;let dz=b.z-(seg.index*SEG);if(dz<0)dz+=trackLen;
     if(dz<SEG){const scale=seg.p1.screen.scale;
       drawItemBox(seg.p1.screen.x+scale*b.x*ROAD_W*W/2,seg.p1.screen.y-seg.p1.screen.w*0.20,seg.p1.screen.w*0.17,t);}}
   for(const m of mines){let dz=m.z-seg.index*SEG;if(dz<0)dz+=trackLen;
     if(dz<SEG){const scale=seg.p1.screen.scale,sx=seg.p1.screen.x+scale*m.x*ROAD_W*W/2;
       text('⭐',sx,seg.p1.screen.y,clamp(seg.p1.screen.w*0.28,8,48));}}
   for(const r of rivals){let rz=((r.z%trackLen)+trackLen)%trackLen,dz=rz-seg.index*SEG;if(dz<0)dz+=trackLen;
     if(dz<SEG&&dz>=0){const pct=dz/SEG,scale=lerp(seg.p1.screen.scale,seg.p2.screen.scale,pct);
       const sx=lerp(seg.p1.screen.x,seg.p2.screen.x,pct)+scale*r.x*ROAD_W*W/2;
       const sy=lerp(seg.p1.screen.y,seg.p2.screen.y,pct);
       const w=lerp(seg.p1.screen.w,seg.p2.screen.w,pct)*0.30;if(w>14)drawKart(sx,sy,w,r.color,r.name,Math.sin(t*2+r.phase)*0.4,false,r.spin>0);}}
   if(seg.fog<0.98){ctx.fillStyle=`rgba(255,140,90,${(1-seg.fog)*0.55})`;
     ctx.fillRect(0,seg.p2.screen.y,W,seg.p1.screen.y-seg.p2.screen.y);}
 }
 ctx.restore();
 // particles (item sparkle) around player
 for(const p of particles)text('✦',W/2+p.x*260,H-190-p.y*120,26,p.c);
 // player kart
 const steer=(keys.KeyA||keys.ArrowLeft?-1:0)+(keys.KeyD||keys.ArrowRight?1:0);
 const bounce=state==='race'?Math.sin(t*22)*clamp(player.speed/MAX_SPEED,0,1)*3:0;
 drawKart(W/2+steer*14,H-18+bounce,238,COLORS[0],'',steer,player.boost>0,player.shield>0,true);
 drawHUD(t);
}
function fmtTime(s){const m=Math.floor(s/60),ss=(s%60).toFixed(1).padStart(4,'0');return m+':'+ss;}
function drawHUD(t){const pos=position();
 // top-left lap + position, thumbnail-readable
 rr(18,16,300,118,18,'rgba(18,6,44,.78)');
 text('LAP '+clamp(player.lap,1,3)+' / 3',168,66,46,'#ffd23e');
 text('POSITION  '+pos+' / 8',168,112,34,pos===1?'#2ee6a8':'#fff');
 // top-right time + minimap
 rr(W-318,16,300,118,18,'rgba(18,6,44,.78)');
 text('⏱ '+fmtTime(raceTime),W-168,62,38,'#fff');
 // minimap oval
 ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=7;ctx.beginPath();
 ctx.ellipse(W-168,102,96,20,0,0,TAU);ctx.stroke();
 const dot=(r,c,s)=>{const a=((r.z/trackLen)%1)*TAU-Math.PI/2;
   ctx.fillStyle=c;ctx.beginPath();ctx.arc(W-168+Math.cos(a)*96,102+Math.sin(a)*20,s,0,TAU);ctx.fill();};
 rivals.forEach(r=>dot(r,r.color,5));dot(player,'#ffd23e',8);
 // speed + item slot bottom corners
 rr(18,H-118,196,100,18,'rgba(18,6,44,.78)');
 text(player.item?player.item.icon:'·',116,H-62,52);
 text(player.item?player.item.label:'NO ITEM',116,H-28,17,player.item?'#7df9ff':'#aab');
 rr(W-214,H-118,196,100,18,'rgba(18,6,44,.78)');
 text(String(Math.round(player.speed/MAX_SPEED*148)),W-116,H-58,52,'#ffd23e');
 text('km/h',W-116,H-28,18,'#fff');
 if(player.boost>0)text('🚀 BOOST!',W/2,H-238,34,'#ffb02e');
 if(flashT>0)text(flash,W/2,168,42,'#ffd23e');
 if(state==='menu'){ctx.fillStyle='rgba(16,4,40,.45)';ctx.fillRect(0,0,W,H);
   text('🏎️ COMET COVE',W/2,210,92,'#ffd23e');text('KART CUP',W/2,300,92,'#ff6b4a');
   text('8 karts · 3 laps · item boxes · drift boost — cross the finish first!',W/2,362,30,'#fff');
   text('W drive · A/D steer · SHIFT drift · SPACE use item · click also fires it',W/2,410,25,'#cfe8ff');
   rr(440,520,400,80,40,'#ffb02e');text('▶  START RACE',W/2,574,40,'#38104d');}
 if(state==='grid'){const n=Math.ceil(countdown);
   text('🏁 STARTING GRID — 8 KARTS',W/2,150,44,'#ffd23e');
   text(countdown>0.4?String(n):'GO!',W/2,330,150,n===1?'#2ee6a8':'#fff');
   text('Hold W… first to the item row wins the cove!',W/2,400,28,'#fff');}
 if(paused)text('⏸ PAUSED — P to resume',W/2,H/2,52,'#fff');
 if(state==='done'){ctx.fillStyle='rgba(16,4,40,.55)';ctx.fillRect(0,0,W,H);
   const pos=position();
   text(pos===1?'🏆 YOU WIN THE COMET COVE CUP!':'🏁 FINISH — '+pos+' / 8',W/2,240,62,pos===1?'#ffd23e':'#fff');
   text('Time '+fmtTime(finishedAt)+' · 3 laps complete',W/2,320,34,'#fff');
   const order=[{name:'YOU',color:COLORS[0],p:progressOf(player)},...rivals.map(r=>({name:r.name,color:r.color,p:progressOf(r)}))]
     .sort((a,b)=>b.p-a.p);
   order.forEach((r,i)=>text((i+1)+'.  '+r.name,W/2,380+i*36,28,r.color));
   text('Click or press Enter to race again',W/2,700,24,'#cfe8ff');}
}
// ---------- boot / shots ----------
const q=new URLSearchParams(location.search);shot=q.get('shot');
if(shot){document.getElementById('bar').style.display='none';cv.style.width='100vw';cv.style.height='100vh';document.getElementById('wrap').style.width='100vw';document.body.style.margin='0';}
reset(shot||null);
if(shot==='finish'){/* pose already set */}
let last=performance.now();
function frame(now){const dt=Math.min(0.05,(now-last)/1000);last=now;
 if(!shot)update(dt); else if(flashT>0)flashT=2;
 render();requestAnimationFrame(frame);}
requestAnimationFrame(frame);

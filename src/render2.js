/* ===== render 2: partículas, cámara, HUD, cinemática de supertécnica, escena completa ===== */
var FXCOL={wind:['#f2fdff','#8fe3ff','#3fa9ff'],fire:['#fff3b0','#ffb23c','#ff4a1c'],leaf:['#efffc0','#8dff9f','#19b36b'],shadow:['#f3e6ff','#b98cff','#6a2cff']};
function fxp(o){FXP.push(o);if(FXP.length>900)FXP.shift();}
function spawnTrail(fx,x,y,z){
  var c=FXCOL[fx]||FXCOL.wind,i;
  for(i=0;i<4;i++){
    fxp({k:fx==='leaf'&&i%2?'leaf':fx==='wind'&&i%2?'streak':'dot',x:x+rnd(-4,4),y:y+rnd(-4,4),z:z+rnd(0,6),vx:rnd(-30,30),vy:rnd(-30,30),vz:rnd(10,60),
      life:rnd(.35,.7),max:.7,col:c[Math.floor(Math.random()*3)],size:rnd(3,7),rot:rnd(0,6.3)});
  }
}
function spawnBurst(x,y,z,col,n,sp){
  for(var i=0;i<n;i++){var a=rnd(0,6.283),v=rnd(.2,1)*sp;
    fxp({k:'dot',x:x,y:y,z:z,vx:Math.cos(a)*v,vy:Math.sin(a)*v*0.6,vz:rnd(20,160),life:rnd(.3,.7),max:.7,col:col,size:rnd(2,5),rot:0});}
}
function spawnConfetti(x,y,cols){
  for(var i=0;i<90;i++){fxp({k:'conf',x:x+rnd(-60,60),y:y+rnd(-40,40),z:rnd(40,120),vx:rnd(-90,90),vy:rnd(-60,60),vz:rnd(0,120),
    life:rnd(1.6,2.8),max:2.8,col:cols[i%cols.length],size:rnd(1.4,2.6),rot:rnd(0,6.3)});}
}
function spawnRing(x,y,col){fxp({k:'ring',x:x,y:y,z:0,vx:0,vy:0,vz:0,life:.7,max:.7,col:col,size:95,rot:0});}
function spawnDust(x,y,n){for(var i=0;i<n;i++)fxp({k:'dust',x:x+rnd(-5,5),y:y+rnd(-3,3),z:1,vx:rnd(-25,25),vy:rnd(-10,10),vz:rnd(8,28),life:rnd(.35,.6),max:.6,col:'#d9e8d0',size:rnd(2,4),rot:0});}
function updateFx(dt){
  for(var i=FXP.length-1;i>=0;i--){var p=FXP[i];p.life-=dt;if(p.life<=0){FXP.splice(i,1);continue;}
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
    if(p.k==='conf'){p.vz-=120*dt;if(p.z<0){p.z=0;p.vz=0;p.vx*=.8;}p.rot+=dt*8;}
    else if(p.k==='leaf'){p.vz-=30*dt;p.rot+=dt*5;}
    else if(p.k==='dust'){p.vz*=.96;}
    else if(p.k==='dot'){p.vz-=60*dt;}
  }
}
function drawFx(ctx){
  for(var i=0;i<FXP.length;i++){
    var p=FXP[i],q=PJ(p.x,p.y,p.z),s=SC(p.y),f=p.life/p.max;
    if(q[0]<-40||q[0]>CW+40)continue;
    if(p.k==='ring'){
      var r=(1-f)*p.size;ctx.strokeStyle=p.col;ctx.globalAlpha=f;ctx.lineWidth=3*s;
      ctx.beginPath();ctx.ellipse(SX(p.x,p.y),SY(p.y),r*s,r*s*0.38,0,0,6.3);ctx.stroke();ctx.globalAlpha=1;continue;
    }
    if(p.k==='conf'){ctx.save();ctx.translate(q[0],q[1]);ctx.rotate(p.rot);ctx.fillStyle=p.col;ctx.globalAlpha=Math.min(1,f*2);
      ctx.fillRect(-p.size*s,-p.size*s*0.5,p.size*s*2,p.size*s);ctx.restore();ctx.globalAlpha=1;continue;}
    if(p.k==='leaf'){ctx.save();ctx.translate(q[0],q[1]);ctx.rotate(p.rot);ctx.fillStyle=p.col;ctx.globalAlpha=f;
      ctx.beginPath();ctx.ellipse(0,0,p.size*s*0.9,p.size*s*0.4,0,0,6.3);ctx.fill();ctx.restore();ctx.globalAlpha=1;continue;}
    if(p.k==='streak'){ctx.strokeStyle=p.col;ctx.globalAlpha=f;ctx.lineWidth=1.4*s;ctx.beginPath();ctx.moveTo(q[0],q[1]);ctx.lineTo(q[0]-p.vx*0.1*s-14*s,q[1]+3);ctx.stroke();ctx.globalAlpha=1;continue;}
    var r=p.size*s*(p.k==='dust'?(1.6-f*0.6):f+0.3);
    if(p.k==='dot'){ctx.globalCompositeOperation='lighter';}
    var g=ctx.createRadialGradient(q[0],q[1],0,q[0],q[1],r);g.addColorStop(0,p.col);g.addColorStop(1,p.col+'00');
    ctx.globalAlpha=p.k==='dust'?f*0.5:f;ctx.fillStyle=g;ctx.beginPath();ctx.arc(q[0],q[1],r,0,6.3);ctx.fill();
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  }
}

/* ---------- cámara ---------- */
function updateCam(fr,dt,snap){
  var b=fr.b,vx=(b.x-(cam.lbx===undefined?b.x:cam.lbx))/Math.max(dt,0.001);cam.lbx=b.x;
  cam.vel=(cam.vel||0)*0.9+vx*0.1;
  var tx=clamp(b.x+clamp(cam.vel*0.32,-110,110),190,PL-190);
  if(snap)cam.x=tx;else cam.x+=(tx-cam.x)*(1-Math.exp(-dt*4.2));
  if(cam.shake>0.1){cam.sx=rnd(-1,1)*cam.shake;cam.sy=rnd(-1,1)*cam.shake*0.6;cam.shake*=Math.pow(0.02,dt);}else{cam.sx=0;cam.sy=0;cam.shake=0;}
}

/* ---------- rostro de primer plano (retrato de persona) ---------- */
function mixCol(a,b,k){
  function h(c){c=c.slice(1);if(c.length===3)c=c[0]+c[0]+c[1]+c[1]+c[2]+c[2];return [parseInt(c.substr(0,2),16),parseInt(c.substr(2,2),16),parseInt(c.substr(4,2),16)];}
  var x=h(a),y=h(b);return 'rgb('+x.map(function(v,i){return Math.round(v+(y[i]-v)*k);}).join(',')+')';
}
function drawFace(ctx,p,cx,cy,R,acc,t,kit){
  var skin=p.skin,hair=natHair(p.hair),st=(p.hairStyle|0)%4,look=faceLook(p),i,a;
  var dark=mixCol(skin,'#3a1c10',0.42),brow=mixCol(hair,'#1a0f08',0.35),hi=mixCol(hair,'#ffe9c4',0.3);
  function P(x,y){ctx.moveTo(x*R,y*R);}function L(x,y){ctx.lineTo(x*R,y*R);}
  function C(a1,b1,c1,d1,x,y){ctx.bezierCurveTo(a1*R,b1*R,c1*R,d1*R,x*R,y*R);}
  function Q(a1,b1,x,y){ctx.quadraticCurveTo(a1*R,b1*R,x*R,y*R);}
  function E(x,y,rx,ry){ctx.beginPath();ctx.ellipse(x*R,y*R,rx*R,ry*R,0,0,6.3);}
  function facePath(){
    ctx.beginPath();P(0,-1.05);C(0.55,-1.05,0.84,-0.7,0.84,-0.15);C(0.84,0.32,0.75,0.64,0.52,0.85);C(0.34,1.02,0.18,1.09,0,1.09);
    C(-0.18,1.09,-0.34,1.02,-0.52,0.85);C(-0.75,0.64,-0.84,0.32,-0.84,-0.15);C(-0.84,-0.7,-0.55,-1.05,0,-1.05);ctx.closePath();
  }
  ctx.save();ctx.translate(cx,cy);ctx.lineJoin='round';ctx.lineCap='round';
  /* melena por detrás */
  if(st===3){ctx.fillStyle=mixCol(hair,'#000000',0.18);ctx.beginPath();P(-0.95,-0.45);C(-1.2,0.3,-1.05,0.85,-0.82,1.08);L(0.82,1.08);C(1.05,0.85,1.2,0.3,0.95,-0.45);C(0.6,-1.3,-0.6,-1.3,-0.95,-0.45);ctx.fill();}
  /* camiseta */
  var jg=ctx.createLinearGradient(-R*1.7,0,R*1.7,0);jg.addColorStop(0,mixCol(kit.sh,'#000000',0.35));jg.addColorStop(0.45,kit.sh);jg.addColorStop(1,mixCol(kit.sh,'#000000',0.28));
  ctx.fillStyle=jg;ctx.beginPath();P(-1.8,1.95);C(-1.65,1.45,-1.2,1.36,-0.46,1.16);L(0.46,1.16);C(1.2,1.36,1.65,1.45,1.8,1.95);ctx.closePath();ctx.fill();
  /* cuello */
  ctx.fillStyle=skin;ctx.beginPath();P(-0.4,0.55);L(-0.45,1.2);Q(0,1.5,0.45,1.2);L(0.4,0.55);ctx.closePath();ctx.fill();
  ctx.save();ctx.clip();ctx.fillStyle='rgba(55,20,8,.28)';ctx.beginPath();P(-0.5,0.6);L(0.5,0.6);L(0.5,0.98);Q(0,1.36,-0.5,0.98);ctx.fill();ctx.restore();
  ctx.strokeStyle=kit.st;ctx.lineWidth=R*0.11;ctx.beginPath();P(-0.47,1.17);Q(0,1.56,0.47,1.17);ctx.stroke();
  /* orejas */
  [-1,1].forEach(function(s){ctx.fillStyle=skin;E(s*0.85,0.08,0.13,0.22);ctx.fill();ctx.strokeStyle=dark;ctx.lineWidth=R*0.025;ctx.beginPath();ctx.ellipse(s*0.87*R,0.09*R,0.055*R,0.11*R,0,0,6.3);ctx.stroke();});
  /* cara con volumen */
  ctx.fillStyle=skin;facePath();ctx.fill();
  ctx.save();facePath();ctx.clip();
  var sg=ctx.createRadialGradient(-R*0.22,-R*0.2,R*0.25,0,0,R*1.3);sg.addColorStop(0,'rgba(255,235,210,.16)');sg.addColorStop(0.55,'rgba(120,60,30,0)');sg.addColorStop(1,'rgba(70,25,10,.42)');
  ctx.fillStyle=sg;ctx.fillRect(-R*1.2,-R*1.2,R*2.4,R*2.4);
  ctx.fillStyle='rgba(190,70,55,.10)';E(-0.46,0.36,0.22,0.16);ctx.fill();E(0.46,0.36,0.22,0.16);ctx.fill();
  if(look.beard){
    ctx.globalAlpha=look.beard===1?0.26:0.86;ctx.fillStyle=hair;ctx.beginPath();
    P(-0.9,0.12);C(-0.8,0.9,-0.4,1.18,0,1.18);C(0.4,1.18,0.8,0.9,0.9,0.12);C(0.72,0.5,0.5,0.55,0.32,0.54);
    Q(0,0.44,-0.32,0.54);C(-0.5,0.55,-0.72,0.5,-0.9,0.12);ctx.fill();ctx.globalAlpha=1;
  }
  ctx.restore();
  /* ojos */
  [-1,1].forEach(function(s){
    var x=s*0.36,y=0.02;
    ctx.fillStyle='rgba(80,35,15,.16)';E(x,y-0.02,0.23,0.14);ctx.fill();
    function eye(){ctx.beginPath();P(x-0.17,y+0.005);Q(x,y-0.14,x+0.17,y);Q(x,y+0.11,x-0.17,y+0.005);ctx.closePath();}
    ctx.fillStyle='#f3efea';eye();ctx.fill();
    ctx.save();eye();ctx.clip();
    ctx.fillStyle=look.iris;E(x,y-0.008,0.078,0.078);ctx.fill();ctx.fillStyle='#0c0806';E(x,y-0.008,0.038,0.038);ctx.fill();
    ctx.fillStyle='#ffffff';E(x-0.028,y-0.036,0.02,0.02);ctx.fill();ctx.restore();
    ctx.strokeStyle='#2a160e';ctx.lineWidth=R*0.038;ctx.beginPath();P(x-0.17,y+0.005);Q(x,y-0.14,x+0.17,y);ctx.stroke();
    ctx.strokeStyle='rgba(90,45,25,.45)';ctx.lineWidth=R*0.018;ctx.beginPath();P(x-0.15,y+0.03);Q(x,y+0.11,x+0.15,y+0.025);ctx.stroke();
    ctx.strokeStyle=brow;ctx.lineWidth=R*0.085;ctx.beginPath();P(x-s*0.19,y-0.2);Q(x+s*0.04,y-0.3,x+s*0.23,y-0.21);ctx.stroke();
  });
  /* nariz */
  ctx.strokeStyle='rgba(95,40,22,.5)';ctx.lineWidth=R*0.028;
  ctx.beginPath();P(0.06,0.05);Q(0.09,0.28,0.14,0.39);Q(0.12,0.47,0.02,0.45);ctx.stroke();
  ctx.beginPath();P(-0.13,0.39);Q(-0.11,0.47,-0.03,0.45);ctx.stroke();
  /* boca */
  ctx.fillStyle=mixCol(skin,'#8e2f2b',0.5);ctx.beginPath();P(-0.29,0.68);Q(-0.13,0.6,-0.04,0.635);Q(0,0.65,0.04,0.635);Q(0.13,0.6,0.29,0.67);Q(0,0.86,-0.29,0.68);ctx.fill();
  ctx.strokeStyle='#4a1a14';ctx.lineWidth=R*0.028;ctx.beginPath();P(-0.29,0.68);Q(0,0.715,0.29,0.67);ctx.stroke();
  /* pelo */
  var hg=ctx.createLinearGradient(0,-R*1.35,0,-R*0.3);hg.addColorStop(0,hi);hg.addColorStop(0.55,hair);hg.addColorStop(1,mixCol(hair,'#000000',0.2));
  ctx.fillStyle=hg;
  if(st===0){
    ctx.globalAlpha=0.93;ctx.beginPath();P(-0.86,-0.12);C(-0.95,-0.82,-0.55,-1.11,0,-1.11);C(0.55,-1.11,0.95,-0.82,0.86,-0.12);L(0.76,-0.42);
    C(0.72,-0.68,0.55,-0.73,0.38,-0.74);Q(0,-0.82,-0.38,-0.74);C(-0.55,-0.73,-0.72,-0.68,-0.76,-0.42);ctx.closePath();ctx.fill();ctx.globalAlpha=1;
  }else if(st===1){
    ctx.beginPath();P(-0.86,-0.12);C(-1.04,-0.92,-0.62,-1.32,-0.05,-1.33);C(0.5,-1.45,1.02,-1.0,0.87,-0.12);L(0.77,-0.45);
    C(0.7,-0.72,0.46,-0.78,0.24,-0.77);C(-0.05,-0.76,-0.3,-0.64,-0.52,-0.74);C(-0.7,-0.7,-0.78,-0.5,-0.8,-0.3);ctx.closePath();ctx.fill();
    ctx.strokeStyle=hi;ctx.lineWidth=R*0.03;ctx.globalAlpha=0.55;
    for(i=0;i<5;i++){ctx.beginPath();P(-0.55+i*0.13,-0.78-i*0.01);Q(-0.2+i*0.2,-1.3,0.3+i*0.12,-1.18+i*0.07);ctx.stroke();}
    ctx.globalAlpha=1;
  }else if(st===2){
    ctx.beginPath();P(-0.86,-0.14);C(-0.95,-0.85,-0.55,-1.15,0,-1.15);C(0.55,-1.15,0.95,-0.85,0.86,-0.14);L(0.74,-0.55);Q(0,-0.95,-0.74,-0.55);ctx.closePath();ctx.fill();
    /* rizos pequeños y densos, casi del mismo tono */
    for(var row=0;row<4;row++){var nn=26-row*4,rx=0.88-row*0.17,ry=0.95-row*0.14;
      for(i=0;i<=nn;i++){a=Math.PI*(0.98+row*0.04+i/nn*(1.04-row*0.08));
        ctx.fillStyle=(i+row)%3===0?mixCol(hair,'#000000',0.16):(i+row)%3===1?hair:mixCol(hair,'#ffe9c4',0.09);
        E(Math.cos(a)*rx+((i*7)%3-1)*0.012,-0.2+Math.sin(a)*ry+((i*5)%3-1)*0.014,0.105,0.105);ctx.fill();}}
  }else{
    ctx.beginPath();P(-0.88,0.3);C(-1.08,-0.75,-0.65,-1.22,0,-1.22);C(0.65,-1.22,1.08,-0.75,0.88,0.3);L(0.76,0.05);
    C(0.78,-0.4,0.55,-0.72,0.06,-0.94);C(-0.18,-0.72,-0.6,-0.72,-0.72,-0.34);C(-0.78,-0.15,-0.77,0.1,-0.76,0.18);ctx.closePath();ctx.fill();
    ctx.strokeStyle=hi;ctx.lineWidth=R*0.028;ctx.globalAlpha=0.5;
    for(i=0;i<4;i++){ctx.beginPath();P(0.05,-1.12+i*0.05);Q(-0.6-i*0.05,-0.98+i*0.12,-0.82,-0.35+i*0.14);ctx.stroke();ctx.beginPath();P(0.08,-1.12+i*0.05);Q(0.62+i*0.04,-0.96+i*0.12,0.85,-0.32+i*0.14);ctx.stroke();}
    ctx.globalAlpha=1;
  }
  ctx.restore();
}
function drawCine(ctx,w,t){
  var c=w.cine;if(!c)return;
  var u=c.t/c.dur,p=c.p,T=TEAMS[w.teamIdx[c.team]],K=kitOf(w,p),col=FXCOL[c.fx]||FXCOL.wind,i;
  var ease=function(x){x=clamp(x,0,1);return 1-Math.pow(1-x,3);};
  ctx.save();
  ctx.fillStyle='rgba(4,4,18,'+(Math.min(1,u*5)*0.72)+')';ctx.fillRect(0,0,CW,CH);
  /* líneas de velocidad */
  var cx=CW*0.5,cy=CH*0.52,seed=3;
  ctx.globalCompositeOperation='lighter';
  for(i=0;i<110;i++){
    seed=(seed*16807)%2147483647;var r1=seed/2147483647;seed=(seed*16807)%2147483647;var r2=seed/2147483647;
    var a=i/110*6.283+r1*0.05+t*0.15*(r2-.5),inner=230+r1*190+Math.sin(t*20+i)*18,outer=1100;
    var wd=0.012+r2*0.018;
    ctx.fillStyle=(i%3?col[1]:col[0]);ctx.globalAlpha=0.16+r2*0.22;
    ctx.beginPath();ctx.moveTo(cx+Math.cos(a-wd)*outer,cy+Math.sin(a-wd)*outer);ctx.lineTo(cx+Math.cos(a)*inner,cy+Math.sin(a)*inner);ctx.lineTo(cx+Math.cos(a+wd)*outer,cy+Math.sin(a+wd)*outer);ctx.closePath();ctx.fill();
  }
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  /* franja diagonal */
  var slide=(1-ease(u*3.2))*CW;
  ctx.save();ctx.translate(-slide,0);
  var bg=ctx.createLinearGradient(0,0,CW,0);bg.addColorStop(0,T.c3);bg.addColorStop(0.45,T.c1);bg.addColorStop(1,T.c3);
  ctx.fillStyle=bg;ctx.beginPath();ctx.moveTo(-100,250);ctx.lineTo(CW+100,190);ctx.lineTo(CW+100,470);ctx.lineTo(-100,530);ctx.closePath();ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.9)';ctx.beginPath();ctx.moveTo(-100,244);ctx.lineTo(CW+100,184);ctx.lineTo(CW+100,192);ctx.lineTo(-100,252);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(-100,528);ctx.lineTo(CW+100,468);ctx.lineTo(CW+100,476);ctx.lineTo(-100,536);ctx.closePath();ctx.fill();
  ctx.restore();
  /* retrato */
  var px=(1-ease(u*2.6))*-420+300,sh=Math.sin(t*38)*(u<0.5?2:0);
  ctx.save();ctx.translate(px+sh,0);
  var gg=ctx.createRadialGradient(0,CH*0.5,10,0,CH*0.5,330);
  ctx.globalCompositeOperation='lighter';
  var g2=ctx.createRadialGradient(px*0,CH*0.5,10,0,CH*0.5,300);g2.addColorStop(0,col[1]+'aa');g2.addColorStop(1,col[1]+'00');
  ctx.fillStyle=g2;ctx.beginPath();ctx.arc(0,CH*0.5,300,0,6.3);ctx.fill();ctx.globalCompositeOperation='source-over';
  drawFace(ctx,p,0,CH*0.47,128+u*14,T.acc,t,K);
  ctx.restore();
  /* texto */
  var tx=(1-ease(u*3))*900+CW*0.64;
  ctx.save();ctx.translate(tx,CH*0.5);ctx.transform(1,0,-0.2,1,0,0);
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='700 22px Rajdhani, sans-serif';ctx.fillStyle='#fff';ctx.globalAlpha=0.9;
  ctx.fillText((c.kind==='shot'?'SUPERTÉCNICA · ':'TÉCNICA · ')+p.name.toUpperCase(),0,-74);ctx.globalAlpha=1;
  var fs=c.name.length>12?64:78;
  ctx.font='700 '+Math.round(fs*1.2)+'px Rajdhani, sans-serif';
  ctx.lineWidth=14;ctx.strokeStyle='#0a0a25';ctx.lineJoin='round';ctx.strokeText(c.name.toUpperCase(),0,-6);
  var tg=ctx.createLinearGradient(0,-60,0,40);tg.addColorStop(0,'#fff');tg.addColorStop(0.55,col[0]);tg.addColorStop(1,col[1]);
  ctx.fillStyle=tg;ctx.fillText(c.name.toUpperCase(),0,-6);
  ctx.lineWidth=2;ctx.strokeStyle=col[2];ctx.strokeText(c.name.toUpperCase(),0,-6);
  ctx.font='700 24px Rajdhani, sans-serif';ctx.fillStyle='#fff';
  ctx.fillText(T.name.toUpperCase(),0,70);
  ctx.restore();
  if(u>0.82){ctx.fillStyle='rgba(255,255,255,'+((u-0.82)/0.18*0.9)+')';ctx.fillRect(0,0,CW,CH);}
  ctx.restore();
}

/* ---------- HUD ---------- */
function txt(ctx,s,x,y,size,col,al,font,stroke){
  ctx.font=(font||'700')+' '+size+'px Rajdhani, sans-serif';ctx.textAlign=al||'left';ctx.textBaseline='middle';
  if(stroke){ctx.lineWidth=stroke;ctx.strokeStyle='rgba(0,0,0,.75)';ctx.lineJoin='round';ctx.strokeText(s,x,y);}
  ctx.fillStyle=col;ctx.fillText(s,x,y);
}
function clockText(w){
  var f=clamp(w.clock/w.halfLen,0,1),tot=f*45*60,m=Math.floor(tot/60)+(w.half-1)*45,s=Math.floor(tot%60);
  if(w.timeUp)return (w.half===1?'45':'90')+"+"+Math.max(1,Math.floor(w.extraT/4+1))+"'";
  return (m<10?'0':'')+m+':'+(s<10?'0':'')+s;
}
/* cifras de ancho fijo: cada carácter en su casilla para que marcador y reloj no tiemblen */
function tnum(ctx,s,cx,y,size,col){
  var wd=[],tot=0,i,x;
  for(i=0;i<s.length;i++){wd.push(size*(/[0-9]/.test(s[i])?0.54:0.3));tot+=wd[i];}
  for(i=0,x=cx-tot/2;i<s.length;i++){txt(ctx,s[i],x+wd[i]/2,y,size,col,'center');x+=wd[i];}
}
/* barra de retransmisión: degradado cian → violeta → magenta y línea inferior encendida */
function glowLine(ctx,x,y,w){
  ctx.save();ctx.shadowColor=THEME.color.neon;ctx.shadowBlur=10;ctx.fillStyle=THEME.color.neon;ctx.fillRect(x,y,w,3);ctx.restore();
}
function glassPanel(ctx,x,y,w,h){
  ctx.fillStyle=THEME.color.glass;rr(ctx,x,y,w,h,10);ctx.fill();
  ctx.strokeStyle='rgba(0,212,255,.45)';ctx.lineWidth=1;rr(ctx,x+.5,y+.5,w-1,h-1,10);ctx.stroke();
  glowLine(ctx,x+10,y+h-2,w-20);
}
function drawHUD(ctx,w,fr,ui,t){
  var T0=TEAMS[w.teamIdx[0]],T1=TEAMS[w.teamIdx[1]],C=THEME.color;
  /* marcador */
  var x=26,y=18,bw=560;
  var bg=ctx.createLinearGradient(x,0,x+bw,0);bg.addColorStop(0,C.cyan);bg.addColorStop(0.55,C.violet);bg.addColorStop(1,C.magenta);
  ctx.save();ctx.shadowColor='rgba(0,0,0,.6)';ctx.shadowBlur=18;ctx.shadowOffsetY=6;ctx.fillStyle=bg;rr(ctx,x,y,bw,50,10);ctx.fill();ctx.restore();
  ctx.fillStyle='rgba(5,8,22,.34)';rr(ctx,x,y,bw,50,10);ctx.fill();
  ctx.fillStyle=T0.c1;ctx.fillRect(x+12,y+10,9,30);ctx.fillStyle=T1.c1;ctx.fillRect(x+379,y+10,9,30);
  txt(ctx,T0.short,x+30,y+26,28,'#fff','left',null,3);txt(ctx,T1.short,x+370,y+26,28,'#fff','right',null,3);
  ctx.fillStyle='#fff';rr(ctx,x+128,y+6,144,38,8);ctx.fill();
  tnum(ctx,String(w.score[0]),x+162,y+26,36,C.bg0);
  txt(ctx,'–',x+200,y+25,28,C.bg0,'center');
  tnum(ctx,String(w.score[1]),x+238,y+26,36,C.bg0);
  ctx.fillStyle='rgba(5,8,22,.72)';rr(ctx,x+402,y+6,152,38,8);ctx.fill();
  tnum(ctx,clockText(w),x+462,y+26,28,'#fff');
  txt(ctx,w.half===1?'1T':'2T',x+544,y+26,18,C.neon,'right');
  glowLine(ctx,x+8,y+50,bw-16);
  /* espíritu */
  var tch=!!(typeof touch!=='undefined'&&touch.on);
  var sx=26,sy=tch?104:CH-70,sw=320,sp=w.spirit[0],full=sp>=100;
  glassPanel(ctx,sx,sy-14,sw+24,62);
  txt(ctx,'ESPÍRITU',sx+12,sy+2,16,C.neon,'left');
  if(full)txt(ctx,'¡SUPERTÉCNICA LISTA!  ['+(ui.keyHint||'Q')+']',sx+sw+8,sy+2,16,C.lime,'right');
  ctx.fillStyle='rgba(255,255,255,.12)';rr(ctx,sx+12,sy+14,sw,14,7);ctx.fill();
  var g=ctx.createLinearGradient(sx,0,sx+sw,0);g.addColorStop(0,T0.c3);g.addColorStop(1,T0.acc);
  ctx.fillStyle=g;rr(ctx,sx+12,sy+14,Math.max(8,sw*sp/100),14,7);ctx.fill();
  if(full){ctx.globalCompositeOperation='lighter';ctx.fillStyle='rgba(255,240,160,'+(0.25+0.25*Math.sin(t*10))+')';rr(ctx,sx+12,sy+14,sw,14,7);ctx.fill();ctx.globalCompositeOperation='source-over';}
  ctx.fillStyle='rgba(255,255,255,.12)';rr(ctx,sx+12,sy+33,sw,4,2);ctx.fill();
  ctx.fillStyle=T1.c1;rr(ctx,sx+12,sy+33,Math.max(3,sw*w.spirit[1]/100),4,2);ctx.fill();
  /* resistencia */
  if(w.ctl&&!w.cfg.auto){
    ctx.fillStyle='rgba(255,255,255,.12)';rr(ctx,sx+12,sy+40,sw,3,1.5);ctx.fill();
    ctx.fillStyle=C.lime;rr(ctx,sx+12,sy+40,sw*w.ctl.stam,3,1.5);ctx.fill();
  }
  /* radar */
  var rx=CW-232,ry=tch?34:CH-158,rw=206,rh=132;
  glassPanel(ctx,rx-8,ry-8,rw+16,rh+16);
  ctx.fillStyle='rgba(30,120,60,.55)';ctx.fillRect(rx,ry,rw,rh);
  ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=1;ctx.strokeRect(rx+.5,ry+.5,rw-1,rh-1);
  ctx.beginPath();ctx.moveTo(rx+rw/2,ry);ctx.lineTo(rx+rw/2,ry+rh);ctx.stroke();
  ctx.beginPath();ctx.arc(rx+rw/2,ry+rh/2,rh*0.13,0,6.3);ctx.stroke();
  ctx.strokeRect(rx,ry+rh*(PEN_Y0/PW),rw*(PEN_D/PL),rh*((PEN_Y1-PEN_Y0)/PW));
  ctx.strokeRect(rx+rw-rw*(PEN_D/PL),ry+rh*(PEN_Y0/PW),rw*(PEN_D/PL),rh*((PEN_Y1-PEN_Y0)/PW));
  var vw=cam.viewW||(CW/SN)*0.9;ctx.strokeStyle='rgba(255,255,255,.35)';ctx.strokeRect(rx+(cam.x-vw/2)/PL*rw,ry,vw/PL*rw,rh);
  for(var i=0;i<22;i++){var q=fr.ps[i],pl=w.players[i];
    ctx.fillStyle=pl.team===0?T0.c1:T1.c1;
    ctx.beginPath();ctx.arc(rx+q.x/PL*rw,ry+q.y/PW*rh,i===fr.sel?3.8:2.6,0,6.3);ctx.fill();
    if(i===fr.sel){ctx.strokeStyle='#fff';ctx.lineWidth=1.2;ctx.stroke();}
  }
  ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(rx+fr.b.x/PL*rw,ry+fr.b.y/PW*rh,2.2,0,6.3);ctx.fill();
}
function drawBanner(ctx,ui,t){
  var m=ui.banner;if(!m)return;
  var u=m.t/m.dur,inn=clamp(u*8,0,1),out=clamp((1-u)*8,0,1),a=Math.min(inn,out);
  var ease=1-Math.pow(1-inn,3);
  ctx.save();ctx.globalAlpha=a;
  var cy=m.y||CH*0.32,off=(1-ease)*-500;
  ctx.translate(CW/2+off,cy);
  ctx.transform(1,0,-0.18,1,0,0);
  var big=m.big?1.25:1,wd=m.w||720;
  var bg=ctx.createLinearGradient(-wd/2,0,wd/2,0);bg.addColorStop(0,'rgba(8,10,28,0)');bg.addColorStop(0.15,m.col||'#2fa4ff');bg.addColorStop(0.85,m.col2||m.col||'#2fa4ff');bg.addColorStop(1,'rgba(8,10,28,0)');
  ctx.fillStyle=bg;ctx.globalAlpha=a*0.92;ctx.fillRect(-wd/2,-48*big,wd,96*big);ctx.globalAlpha=a;
  ctx.save();ctx.shadowBlur=14;ctx.shadowColor=ctx.fillStyle=THEME.color.neon;ctx.fillRect(-wd/2+40,-48*big,wd-80,3);ctx.shadowColor=ctx.fillStyle=THEME.color.magenta;ctx.fillRect(-wd/2+40,45*big,wd-80,4);ctx.restore();
  ctx.textAlign='center';ctx.textBaseline='middle';
  var fs=(m.size||56)*big;
  ctx.font='700 '+Math.round(fs*1.2)+'px Rajdhani, sans-serif';ctx.lineJoin='round';
  ctx.lineWidth=10;ctx.strokeStyle='rgba(5,8,24,.85)';ctx.strokeText(m.text,0,m.sub?-8:0);
  ctx.fillStyle='#fff';ctx.fillText(m.text,0,m.sub?-8:0);
  if(m.sub){ctx.font='700 24px Rajdhani, sans-serif';ctx.fillStyle='#fff';ctx.fillText(m.sub,0,32*big);}
  ctx.restore();
}

/* ---------- escena completa ---------- */
function drawScene(ctx,w,fr,t,dt,ui,replay){
  var i,ents=[],p,q;
  var z=cam.zoom;
  ctx.save();
  if(z!==1){ctx.translate(CW/2,CH/2);ctx.scale(z,z);ctx.translate(-CW/2,-CH/2);}
  var glow=ui.crowdGlow||0;
  drawBackdrop(ctx,glow,t);
  drawBoards(ctx,true);
  drawPitch(ctx);
  drawGoal(ctx,0,false);drawGoal(ctx,1,false);drawGoal(ctx,0,true);drawGoal(ctx,1,true);
  var selP=fr.sel>=0?w.players[fr.sel]:null;
  if(selP&&!replay)drawSelect(ctx,w,selP,fr.ps[fr.sel],t,0);   /* anillo */
  drawBallShadow(ctx,fr.b);
  for(i=0;i<22;i++)ents.push({y:fr.ps[i].y,i:i});
  ents.push({y:fr.b.y-0.5,ball:true});
  ents.sort(function(a,b){return a.y-b.y;});
  for(i=0;i<ents.length;i++){
    var e=ents[i];
    if(e.ball)drawBall(ctx,fr.b,t);
    else{p=w.players[e.i];q=fr.ps[e.i];
      var sxp=SX(q.x,q.y);if(sxp<-80||sxp>CW+80)continue;
      drawPlayer(ctx,w,p,q,e.i===fr.sel,t);
      if(!replay&&e.i===fr.sel)drawSelect(ctx,w,p,q,t,q.ch);
    }
  }
  drawFx(ctx);
  drawBoards(ctx,false);
  ctx.restore();
  /* viñeta */
  var vg=ctx.createRadialGradient(CW/2,CH/2,CH*0.45,CW/2,CH/2,CH*0.95);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.38)');
  ctx.fillStyle=vg;ctx.fillRect(0,0,CW,CH);
}

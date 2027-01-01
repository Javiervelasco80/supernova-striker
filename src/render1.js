/* ===== render 1: proyección tipo retransmisión, campo, porterías, jugadores, balón ===== */
var CW=1280,CH=720,SN=2.9,SF=1.95,YT=140,KV=0.285;
var cam={x:PL/2,sx:0,sy:0,shake:0,zoom:1};
var FXP=[];            // partículas
var GK_KITS=[['#f4d03f','#2b2b2b'],['#2ee6a8','#12302a']];

function SC(y){return SF+(SN-SF)*(y/PW);}
function SY(y){var t=y/PW;return YT+KV*PW*(SF*t+0.5*(SN-SF)*t*t)+cam.sy;}
function SX(x,y){return CW/2+(x-cam.x)*SC(y)+cam.sx;}
function PJ(x,y,z){return [SX(x,y),SY(y)-(z||0)*SC(y)*0.95];}

function rr(ctx,x,y,w,h,r){
  ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);ctx.lineTo(x+w,y+h-r);
  ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);ctx.lineTo(x,y+r);
  ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();
}
function poly(ctx,pts){ctx.beginPath();for(var i=0;i<pts.length;i++){var q=PJ(pts[i][0],pts[i][1],pts[i][2]);if(i)ctx.lineTo(q[0],q[1]);else ctx.moveTo(q[0],q[1]);}}

/* ---------- público ---------- */
var crowdCv=null;
function buildCrowd(){
  var c=document.createElement('canvas');c.width=1800;c.height=130;var g=c.getContext('2d');
  var gr=g.createLinearGradient(0,0,0,130);gr.addColorStop(0,'#050816');gr.addColorStop(1,'#141d4a');g.fillStyle=gr;g.fillRect(0,0,1800,130);
  var pal=['#d9534f','#4aa3ff','#f4d03f','#9b6bff','#35c27a','#e9e9f2','#ff9f43','#2b3a67'];
  var seed=7;function r(){seed=(seed*16807)%2147483647;return seed/2147483647;}
  for(var row=0;row<8;row++){
    var y=14+row*15,shade=0.35+row*0.09;
    for(var x=-6;x<1810;x+=9+r()*3){
      var col=pal[Math.floor(r()*pal.length)];
      g.globalAlpha=shade;g.fillStyle=col;g.fillRect(x-3,y+4,7,9);
      g.fillStyle='#e8c9a6';g.beginPath();g.arc(x,y+2,3,0,6.3);g.fill();
    }
  }
  g.globalAlpha=1;crowdCv=c;
}
function drawBackdrop(ctx,glow,t){
  if(!crowdCv)buildCrowd();
  var top=0,h=SY(-44)+4,off=-((cam.x*0.55)%1800);
  ctx.fillStyle=THEME.color.bg0;ctx.fillRect(0,0,CW,h+6);
  ctx.save();ctx.beginPath();ctx.rect(0,0,CW,h);ctx.clip();
  var sc=h/130;
  for(var k=0;k<3;k++){ctx.drawImage(crowdCv,off+k*1800-1800*0,0,1800,130*sc*1.0+0);}
  ctx.restore();
  /* focos */
  var lg=ctx.createRadialGradient(CW*0.2,0,10,CW*0.2,0,380);lg.addColorStop(0,'rgba(232,241,255,.24)');lg.addColorStop(1,'rgba(232,241,255,0)');
  ctx.fillStyle=lg;ctx.fillRect(0,0,CW,h);
  lg=ctx.createRadialGradient(CW*0.8,0,10,CW*0.8,0,380);lg.addColorStop(0,'rgba(232,241,255,.24)');lg.addColorStop(1,'rgba(232,241,255,0)');
  ctx.fillStyle=lg;ctx.fillRect(0,0,CW,h);
  if(glow>0){ctx.fillStyle='rgba(255,255,255,'+(0.08*glow*(0.6+0.4*Math.sin(t*18)))+')';ctx.fillRect(0,0,CW,h);}
}
var ADS=[['SUPERNOVA','#e11d8f'],['KOMETA','#0033ff'],['ESPÍRITU+','#00d4ff','#050816'],['ALBA TECH','#6ce518','#050816'],['TORMENTA','#b5179e'],['LUNA CAFÉ','#6d28d9']];
function drawBoards(ctx,far){
  var y0=far?-44:PW+34,y1=far?-14:PW+66;
  var x0=Math.floor((cam.x-400)/120)*120,x1=cam.x+420,k;
  ctx.save();if(!far)ctx.globalAlpha=0.45;
  for(var x=x0;x<x1;x+=120){
    k=((Math.floor(x/120)%ADS.length)+ADS.length)%ADS.length;
    poly(ctx,[[x,y0],[x+120,y0],[x+120,y1],[x,y1]]);ctx.fillStyle='#0b0e1d';ctx.fill();
    poly(ctx,[[x+3,y0+3],[x+117,y0+3],[x+117,y1-3],[x+3,y1-3]]);ctx.fillStyle=ADS[k][1];ctx.globalAlpha=0.9;ctx.fill();ctx.globalAlpha=1;
    var c=PJ(x+60,(y0+y1)/2,0),s=SC((y0+y1)/2);
    ctx.fillStyle=ADS[k][2]||'#fff';ctx.font='700 '+(11*s)+'px Rajdhani, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(ADS[k][0],c[0],c[1]);
  }
  ctx.restore();
}
function drawPitch(ctx){
  var x,k,i;
  /* hierba base */
  ctx.fillStyle='#1b6b34';ctx.fillRect(0,SY(-44),CW,SY(PW+70)-SY(-44));
  var a=Math.floor((cam.x-460)/75)*75,b=cam.x+480;
  for(x=a;x<b;x+=75){
    k=Math.round(x/75);
    var col=(k&1)?'#23803f':'#1f7539';
    if(x<-30||x>PL+30)col=(k&1)?'#176b32':'#14602c';
    poly(ctx,[[x,-44],[x+75.5,-44],[x+75.5,PW+70],[x,PW+70]]);ctx.fillStyle=col;ctx.fill();
  }
  /* viñeta de profundidad */
  var g=ctx.createLinearGradient(0,SY(-44),0,SY(PW+70));g.addColorStop(0,'rgba(0,20,10,.30)');g.addColorStop(0.35,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.18)');
  ctx.fillStyle=g;ctx.fillRect(0,SY(-44),CW,SY(PW+70)-SY(-44));
  /* líneas */
  ctx.strokeStyle='rgba(255,255,255,.88)';ctx.lineCap='round';
  function L(pts,wd){poly(ctx,pts);ctx.lineWidth=(wd||1.1)*SC(PW/2);ctx.stroke();}
  L([[0,0],[PL,0],[PL,PW],[0,PW],[0,0]]);
  L([[PL/2,0],[PL/2,PW]]);
  var cp=[];for(i=0;i<=48;i++)cp.push([PL/2+Math.cos(i/48*6.2832)*CC_R,PW/2+Math.sin(i/48*6.2832)*CC_R]);L(cp);
  L([[PL/2-1,PW/2],[PL/2+1,PW/2]],3.2);
  [0,1].forEach(function(s){
    var sg=s?-1:1,gx=s?PL:0;
    L([[gx,PEN_Y0],[gx+sg*PEN_D,PEN_Y0],[gx+sg*PEN_D,PEN_Y1],[gx,PEN_Y1]]);
    L([[gx,GA_Y0],[gx+sg*GA_D,GA_Y0],[gx+sg*GA_D,GA_Y1],[gx,GA_Y1]]);
    L([[gx+sg*SPOT-1,GC],[gx+sg*SPOT+1,GC]],3.2);
    var arc=[];for(i=0;i<=24;i++){var an=-0.93+i/24*1.86;arc.push([gx+sg*SPOT+sg*Math.cos(an)*CC_R,GC+Math.sin(an)*CC_R]);}
    L(arc);
  });
  [[0,0,0],[PL,0,Math.PI/2],[PL,PW,Math.PI],[0,PW,Math.PI*1.5]].forEach(function(c){
    var arc=[];for(i=0;i<=8;i++){var an=c[2]+i/8*Math.PI/2;arc.push([c[0]+Math.cos(an)*10,c[1]+Math.sin(an)*10]);}L(arc);
  });
}
/* red de la portería: parte trasera (antes de jugadores) */
function drawGoal(ctx,side,front){
  var gx=side===0?0:PL,dr=side===0?-1:1,d=22,gz=GH,bz=GH-7;
  var A=[gx,GY0,0],B=[gx,GY1,0],C=[gx,GY1,gz],D=[gx,GY0,gz];
  var A2=[gx+dr*d,GY0,0],B2=[gx+dr*d,GY1,0],C2=[gx+dr*d,GY1,bz],D2=[gx+dr*d,GY0,bz];
  if(!front){
    ctx.fillStyle='rgba(235,245,255,.10)';
    poly(ctx,[A2,B2,C2,D2]);ctx.fill();
    poly(ctx,[D,C,C2,D2]);ctx.fill();
    poly(ctx,[A,A2,D2,D]);ctx.fill();poly(ctx,[B,B2,C2,C]);ctx.fill();
    ctx.strokeStyle='rgba(240,248,255,.42)';ctx.lineWidth=0.5*SC(PW/2);
    var i,n=12;
    for(i=1;i<n;i++){var f=i/n;
      var pa=[gx+dr*d,GY0+(GY1-GY0)*f,0],pb=[gx+dr*d,GY0+(GY1-GY0)*f,bz];poly(ctx,[pa,pb]);ctx.stroke();
      var ta=[gx,GY0+(GY1-GY0)*f,gz],tb=[gx+dr*d,GY0+(GY1-GY0)*f,bz];poly(ctx,[ta,tb]);ctx.stroke();}
    for(i=1;i<6;i++){var h=bz*i/6;poly(ctx,[[gx+dr*d,GY0,h],[gx+dr*d,GY1,h]]);ctx.stroke();
      poly(ctx,[[gx,GY0,gz*i/6],[gx+dr*d,GY0,bz*i/6]]);ctx.stroke();poly(ctx,[[gx,GY1,gz*i/6],[gx+dr*d,GY1,bz*i/6]]);ctx.stroke();}
  }else{
    ctx.strokeStyle='#f6f8ff';ctx.lineCap='round';ctx.lineWidth=1.9*SC(PW/2);
    poly(ctx,[A,D,C,B]);ctx.stroke();
    ctx.lineWidth=1.1*SC(PW/2);ctx.strokeStyle='rgba(240,248,255,.7)';
    poly(ctx,[D,D2]);ctx.stroke();poly(ctx,[C,C2]);ctx.stroke();
  }
}

/* ---------- jugadores ---------- */
/* pelo de colores naturales (también para partidas guardadas con los tonos antiguos) */
var NATH={'#1b2a52':'#17120f','#f2c14e':'#c49a55','#3b2f2f':'#3b2618','#d8e8ff':'#d3b273','#1a1111':'#17120f','#e5733b':'#9a4a22','#5a1d1d':'#4a2416','#f7c948':'#c49a55',
  '#14301f':'#1d140e','#7bd389':'#8a5a2e','#3d2b1a':'#3b2618','#c9e265':'#b08a50','#0d0a1a':'#121014','#b39cff':'#6b4226','#2a1844':'#231610','#ffffff':'#d3b273',
  '#1b1b2b':'#17120f','#5a3a22':'#4a2e1a','#c9772b':'#9a4a22','#e5233b':'#8c3518','#7a5cff':'#6b4226','#2fe0a0':'#8a5a2e'};
function natHair(c){return NATH[c]||c;}
/* barba y color de ojos estables por jugador (el jugador de la carrera va sin barba, como en la vista previa) */
function faceLook(p){
  if(!p.name||p.pid==='hero')return {beard:0,iris:'#3a2012'};
  var h=hash(p.name+'b');
  return {beard:h<0.2?2:h<0.45?1:0,iris:['#3a2012','#4a2c14','#2f4f6f','#3f5a32','#3a2012'][Math.floor(hash(p.name+'e')*5)]};
}
function kitOf(w,p){
  var T=TEAMS[w.teamIdx[p.team]];
  if(p.role==='GK'){var g=GK_KITS[p.team];return {sh:g[0],sl:g[0],st:g[1],sho:g[1],sock:g[0],acc:T.acc,glove:'#fff'};}
  return {sh:T.c1,sl:T.c2,st:T.c2,sho:T.c3,sock:T.c1,acc:T.acc,glove:null};
}
function limb(ctx,x0,y0,x1,y1,wd,col){ctx.strokeStyle=col;ctx.lineWidth=wd;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke();}
function hairShape(ctx,p,R,view){
  /* peinados naturales en coordenadas del sprite; centro de cabeza en (0,0) */
  var st=(p.hairStyle|0)%4,i;
  ctx.fillStyle=natHair(p.hair);
  if(view==='back'){ctx.beginPath();ctx.ellipse(0,st===3?0.4:-0.3,R*1.03,R*(st===3?1.25:1.05),0,0,6.3);ctx.fill();}
  ctx.beginPath();
  if(st===3){ctx.moveTo(-R*1.05,R*0.8);ctx.quadraticCurveTo(-R*1.35,-R*1.45,0,-R*1.4);ctx.quadraticCurveTo(R*1.35,-R*1.45,R*1.05,R*0.8);ctx.lineTo(R*0.8,-R*0.35);ctx.quadraticCurveTo(0,-R*0.9,-R*0.8,-R*0.35);}
  else{var top=st===1?1.65:st===2?1.6:1.28;ctx.moveTo(-R*1.03,-R*0.1);ctx.quadraticCurveTo(-R*1.1,-R*top,0,-R*top);ctx.quadraticCurveTo(R*1.1,-R*top,R*1.03,-R*0.1);ctx.lineTo(R*0.75,-R*0.6);ctx.quadraticCurveTo(0,-R*0.85,-R*0.75,-R*0.6);}
  ctx.closePath();ctx.fill();
  if(st===2)for(i=0;i<=6;i++){var a=3.3+i*0.47;ctx.beginPath();ctx.arc(Math.cos(a)*R,Math.sin(a)*R*1.15-R*0.15,R*0.34,0,6.3);ctx.fill();}
}
function drawPlayer(ctx,w,p,f,sel,t){
  var s=SC(f.y),X=SX(f.x,f.y),Y=SY(f.y),K=kitOf(w,p);
  var cosf=Math.cos(f.f),sinf=Math.sin(f.f),fl=cosf>=0?1:-1;
  var view=sinf>0.6?'front':sinf<-0.6?'back':'side';
  var sp=f.sp||0,amp=Math.min(sp/95,1)*0.95;
  var ph=f.ph,an=f.an,jump=0,tilt=0,sprite=0.92*s;
  var GK=p.role==='GK';
  /* sombra */
  ctx.fillStyle='rgba(0,0,0,.30)';ctx.beginPath();ctx.ellipse(X,Y,8*s,3.2*s,0,0,6.3);ctx.fill();
  /* aura */
  if(f.au>0||f.bu>0){
    var ag=ctx.createRadialGradient(X,Y-16*s,2,X,Y-16*s,36*s);ag.addColorStop(0,K.acc+'cc');ag.addColorStop(1,K.acc+'00');
    ctx.globalCompositeOperation='lighter';ctx.fillStyle=ag;ctx.beginPath();ctx.arc(X,Y-14*s,36*s,0,6.3);ctx.fill();ctx.globalCompositeOperation='source-over';
  }
  if(f.ce>0)jump=Math.abs(Math.sin(t*9+p.id))*6;
  if(an===3&&f.at>0)jump=Math.sin((0.35-f.at)/0.35*3.14)*8;
  ctx.save();ctx.translate(X,Y-jump*s);ctx.scale(sprite*(view==='side'?fl:1),sprite);
  var slide=(an===2),dive=(f.dv!==0&&GK),down=(an===5);
  if(slide){ctx.rotate(-1.25*(view==='side'?1:fl));ctx.translate(0,-4);}
  else if(dive){ctx.rotate(f.dv*fl*1.35*(view==='side'?1:1));ctx.translate(0,-6);}
  else if(down){ctx.rotate(-0.4);}
  else ctx.rotate(Math.min(sp/160,1)*0.10);
  var legA=Math.sin(ph)*amp,legB=-legA;
  if(an===1){var kp=1-Math.min(f.at/0.28,1);legA=-0.5+kp*1.9;legB=-0.3;}
  if(sp<8&&an===0){legA=0.05;legB=-0.05;}
  var hip=-14,sh=-23;
  function leg(a,back){
    var kx=Math.sin(a)*6.5,ky=hip+Math.cos(a)*6.5,sa=a<0?a*1.9:a*0.5;
    var fx=kx+Math.sin(sa)*7.5,fy=ky+Math.cos(sa)*7.5;
    if(slide&&!back){kx=8;ky=-9;fx=15;fy=-9;}
    limb(ctx,(view==='side'?0:(back?-1.8:1.8)),hip,kx+(view==='side'?0:(back?-1.8:1.8)),ky,3.6,K.sho);
    limb(ctx,kx+(view==='side'?0:(back?-1.8:1.8)),ky,fx+(view==='side'?0:(back?-1.8:1.8)),fy,2.6,K.sock);
    ctx.fillStyle=back?'#1c1c26':'#0f0f18';ctx.beginPath();ctx.ellipse(fx+(view==='side'?1.4:0)+(view==='side'?0:(back?-1.8:1.8)),fy+0.7,2.9,1.5,0,0,6.3);ctx.fill();
  }
  leg(legB,true);
  /* brazo trasero */
  var armA=Math.sin(ph+3.14)*amp*1.1;
  var up=f.ce>0||(GK&&an===6&&!dive);
  function arm(a,back){
    var ax=(view==='side'?0:(back?-4.2:4.2)),ex,ey;
    if(up){ex=ax+(back?-2:2)+Math.sin(0.5)*1;ey=sh-9.5;}else if(GK&&dive){ex=ax+9;ey=sh-3;}else{ex=ax+Math.sin(armA*(back?-1:1))*8;ey=sh+1.2+Math.cos(armA)*8;}
    limb(ctx,ax,sh+0.8,ex,ey,2.4,back?'#00000022':'#00000000');
    limb(ctx,ax,sh+0.8,(ax+ex)/2,(sh+ey)/2,2.6,K.sl);
    limb(ctx,(ax+ex)/2,(sh+ey)/2,ex,ey,1.9,p.skin);
    if(p.star&&!back)limb(ctx,ax+(ex-ax)*0.24,sh+0.8+(ey-sh-0.8)*0.24,ax+(ex-ax)*0.34,sh+0.8+(ey-sh-0.8)*0.34,2.8,'#ffd23f');
    if(K.glove){ctx.fillStyle=K.glove;ctx.beginPath();ctx.arc(ex,ey,1.9,0,6.3);ctx.fill();}
  }
  if(view!=='front')arm(armA,true);
  /* torso */
  ctx.fillStyle=p.skin;ctx.fillRect(-1.1,sh-2.6,2.2,3);
  ctx.fillStyle=K.sh;rr(ctx,-3.8,sh-0.5,7.6,10,2.4);ctx.fill();
  ctx.fillStyle=K.st;ctx.globalAlpha=0.9;
  if(view==='side'){ctx.fillRect(-0.8,sh-0.4,1.6,9.6);}else{ctx.fillRect(-3.8,sh+3.2,7.6,1.3);}
  ctx.globalAlpha=1;
  ctx.fillStyle=K.sho;rr(ctx,-4,hip-1.2,8,4.4,1.6);ctx.fill();
  if(view==='back'){ctx.fillStyle=K.st;ctx.font='700 4.6px Rajdhani, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(p.num),0,sh+4);}
  leg(legA,false);
  if(view==='front')arm(armA,true);
  arm(-armA,false);
  /* cabeza */
  var hy=-27.8,R=3.1;
  ctx.save();ctx.translate(view==='side'?0.5:0,hy);
  ctx.fillStyle=p.skin;ctx.strokeStyle='rgba(40,15,5,.35)';ctx.lineWidth=0.3;
  ctx.beginPath();ctx.ellipse(0,0,R*0.94,R*1.13,0,0,6.3);ctx.fill();ctx.stroke();
  if(view==='side'){ctx.beginPath();ctx.moveTo(R*0.85,-0.2);ctx.lineTo(R*1.18,0.9);ctx.lineTo(R*0.8,1.1);ctx.fill();}
  hairShape(ctx,p,R,view);
  if(view!=='back'){
    var exs=view==='side'?[1.5]:[-1.15,1.15];
    ctx.fillStyle='#241208';
    exs.forEach(function(x){ctx.beginPath();ctx.ellipse(x,0.1,0.42,0.32,0,0,6.3);ctx.fill();ctx.fillRect(x-0.75,-0.75,1.5,0.32);});
    ctx.fillStyle='rgba(120,40,35,.7)';ctx.fillRect(view==='side'?1:-0.8,1.75,view==='side'?1.3:1.6,0.35);
  }
  ctx.restore();
  ctx.restore();
}
function drawSelect(ctx,w,p,f,t,power){
  var s=SC(f.y),X=SX(f.x,f.y),Y=SY(f.y),T=TEAMS[w.teamIdx[p.team]];
  ctx.strokeStyle='#fff';ctx.lineWidth=2.2;ctx.beginPath();ctx.ellipse(X,Y+1,12*s,4.6*s,0,0,6.3);ctx.stroke();
  ctx.strokeStyle=T.c1;ctx.lineWidth=1.2;ctx.beginPath();ctx.ellipse(X,Y+1,14*s,5.4*s,0,0,6.3);ctx.stroke();
  var ay=Y-40*s-Math.abs(Math.sin(t*5))*4;
  ctx.fillStyle='#fff';ctx.strokeStyle='rgba(0,0,0,.6)';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(X-7,ay-10);ctx.lineTo(X+7,ay-10);ctx.lineTo(X,ay);ctx.closePath();ctx.stroke();ctx.fill();
  ctx.font='700 15px Rajdhani, sans-serif';ctx.textAlign='center';ctx.textBaseline='bottom';
  ctx.lineWidth=4;ctx.strokeStyle='rgba(0,0,0,.7)';ctx.strokeText(p.name,X,ay-12);ctx.fillStyle='#fff';ctx.fillText(p.name,X,ay-12);
  if(power>0.02){
    var bw=64,bx=X-bw/2,by=Y+14*s;
    ctx.fillStyle='rgba(0,0,0,.65)';rr(ctx,bx-2,by-2,bw+4,10,4);ctx.fill();
    var g=ctx.createLinearGradient(bx,0,bx+bw,0);g.addColorStop(0,'#35e08a');g.addColorStop(.6,'#ffd23f');g.addColorStop(1,'#ff4d4d');
    ctx.fillStyle=g;rr(ctx,bx,by,bw*power,6,3);ctx.fill();
  }
}

/* ---------- balón ---------- */
function drawBallShadow(ctx,b){
  var s=SC(b.y),X=SX(b.x,b.y),Y=SY(b.y),k=Math.max(0.4,1-b.z/80);
  ctx.fillStyle='rgba(0,0,0,'+(0.32*k)+')';ctx.beginPath();ctx.ellipse(X,Y,3.6*s*k,1.5*s*k,0,0,6.3);ctx.fill();
}
function drawBall(ctx,b,t){
  var s=SC(b.y),X=SX(b.x,b.y),Y=SY(b.y)-b.z*s*0.95-3.2*s,r=3.4*s;
  if(b.sup){
    var col={wind:'#9fe8ff',fire:'#ff9a3c',leaf:'#7dff9a',shadow:'#c9a6ff'}[b.sup]||'#fff';
    var g=ctx.createRadialGradient(X,Y,2,X,Y,r*5);g.addColorStop(0,col);g.addColorStop(1,col+'00');
    ctx.globalCompositeOperation='lighter';ctx.fillStyle=g;ctx.beginPath();ctx.arc(X,Y,r*5,0,6.3);ctx.fill();ctx.globalCompositeOperation='source-over';
  }
  ctx.save();ctx.translate(X,Y);
  ctx.fillStyle='#fdfdfd';ctx.strokeStyle='#222';ctx.lineWidth=Math.max(1,r*0.14);
  ctx.beginPath();ctx.arc(0,0,r,0,6.3);ctx.fill();ctx.stroke();
  ctx.rotate(b.rot);ctx.fillStyle='#2a2a36';
  ctx.beginPath();for(var i=0;i<5;i++){var a=i/5*6.283-1.57;ctx.lineTo(Math.cos(a)*r*0.42,Math.sin(a)*r*0.42);}ctx.closePath();ctx.fill();
  for(var j=0;j<5;j++){var a2=j/5*6.283-1.57;ctx.beginPath();ctx.arc(Math.cos(a2)*r*0.95,Math.sin(a2)*r*0.95,r*0.28,0,6.3);ctx.fill();}
  ctx.restore();
  ctx.fillStyle='rgba(255,255,255,.55)';ctx.beginPath();ctx.arc(X-r*0.3,Y-r*0.35,r*0.22,0,6.3);ctx.fill();
}

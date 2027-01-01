/* ===== render 3D (Three.js): estadio, jugadores y efectos en 3D; el HUD y las cinemáticas siguen en 2D encima ===== */
/* Nada de THREE a nivel superior: si la librería no carga, el juego usa el render 2D. */
var G3={on:true,ok:null,tried:false,err:'',R:null,S:null,C:null,w:null,pl:[],ball:null,rings:[],stands:[],flash:null,fxG:null,fxS:null,fxC:null,
  geo:null,toon:null,outl:null,tex:{},prs:1,avg:0.0167,slow:0,aniso:4,sc:600,bx:0,by:0,sel:null,selB:null,glow:null,sup:null,v:null};
/* cámara de retransmisión: ángulo de THEME.render.fov y algo más elevada. El punto de mira (tz) se adelanta
   hacia la banda cercana para que por abajo se vea hasta donde se veía con la cámara anterior (20,6°) */
var G3CAM=(function(){var f=THEME.render.fov,t=Math.tan(f*Math.PI/360),k=Math.tan(20.6*Math.PI/360)/t,
  h=277*k*1.08,d=698*k,low=function(H,D,half){return D-H/Math.tan(Math.atan(H/D)+half);},
  tz=420+low(277,698,20.6*Math.PI/360)-low(h,d,f*Math.PI/360);return {fov:f,tz:tz,zc:tz+d,h:h};})();

/* ---------- utilidades ---------- */
function g3m(px,py,pz,rx,ry,rz,sx,sy,sz){
  return new THREE.Matrix4().compose(new THREE.Vector3(px||0,py||0,pz||0),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx||0,ry||0,rz||0)),
    new THREE.Vector3(sx==null?1:sx,sy==null?1:sy,sz==null?1:sz));
}
/* une piezas con color por vértice en una sola malla */
function g3merge(parts,withUV){
  var pos=[],nor=[],col=[],uv=[],i,q=new THREE.Vector3(),n=new THREE.Vector3(),nm=new THREE.Matrix3(),c=new THREE.Color();
  parts.forEach(function(pt){
    var g=pt.g.index?pt.g.toNonIndexed():pt.g,p=g.attributes.position,nn=g.attributes.normal,u=g.attributes.uv;
    nm.getNormalMatrix(pt.m);c.set(pt.c||'#ffffff');
    for(i=0;i<p.count;i++){
      q.fromBufferAttribute(p,i).applyMatrix4(pt.m);pos.push(q.x,q.y,q.z);
      n.fromBufferAttribute(nn,i).applyMatrix3(nm).normalize();nor.push(n.x,n.y,n.z);
      col.push(c.r,c.g,c.b);
      if(withUV&&u)uv.push(u.getX(i),u.getY(i));
    }
  });
  var G=new THREE.BufferGeometry();
  G.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  G.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
  G.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  if(withUV)G.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  return G;
}
function g3cv(w,h){var c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function g3tex(c,rep){var t=new THREE.CanvasTexture(c);t.anisotropy=G3.aniso;if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;}return t;}
function g3rng(seed){var s=seed;return function(){s=(s*16807)%2147483647;return s/2147483647;};}
/* cuadrilátero a,b,c,d (abajo-izq, abajo-der, arriba-der, arriba-izq) en coordenadas de juego [x,y,z] */
function g3quad(a,b,c,d,u,v){
  var P=[a,b,c,a,c,d],UV=[[0,0],[u,0],[u,v],[0,0],[u,v],[0,v]],pos=[],uv=[],i;
  for(i=0;i<6;i++){pos.push(P[i][0],P[i][2],P[i][1]);uv.push(UV[i][0],UV[i][1]);}
  var G=new THREE.BufferGeometry();
  G.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  G.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  return G;
}
function g3geos(){
  if(G3.geo)return G3.geo;
  var g={cyl:new THREE.CylinderGeometry(1,1,1,10),box:new THREE.BoxGeometry(1,1,1),sph:new THREE.SphereGeometry(1,14,10),
    cone:new THREE.ConeGeometry(1,1,7),cap:new THREE.SphereGeometry(1,14,8,0,Math.PI*2,0,Math.PI*0.62),
    blob:new THREE.PlaneGeometry(1,1),ring:new THREE.RingGeometry(0.93,1,48)};
  g.blob.rotateX(-Math.PI/2);g.ring.rotateX(-Math.PI/2);
  G3.geo=g;return g;
}

/* ---------- texturas generadas ---------- */
function g3pitchTex(){
  var Wd=2048,Hd=1352,c=g3cv(Wd,Hd),g=c.getContext('2d'),k=Wd/1350,x,i,r=g3rng(11);
  function X(v){return (v+150)*k;}function Y(v){return (v+90)*k;}
  g.fillStyle='#0e4a30';g.fillRect(0,0,Wd,Hd);
  for(x=-150;x<1200;x+=75){
    var kk=Math.round(x/75),out=(x<-30||x>PL+30);
    g.fillStyle=out?((kk&1)?'#13673d':'#115e38'):((kk&1)?'#22924c':'#1b7e44');
    g.fillRect(X(x),0,75*k+1,Hd);
  }
  for(i=0;i<16000;i++){g.fillStyle=r()<0.5?'rgba(255,255,255,.03)':'rgba(0,30,0,.05)';g.fillRect(r()*Wd,r()*Hd,1+r()*1.5,2+r()*4);}
  var gr=g.createRadialGradient(X(PL/2),Y(PW/2),40,X(PL/2),Y(PW/2),780*k);
  gr.addColorStop(0,'rgba(232,241,255,.09)');gr.addColorStop(1,'rgba(5,8,22,.36)');g.fillStyle=gr;g.fillRect(0,0,Wd,Hd);
  g.strokeStyle='rgba(255,255,255,.93)';g.fillStyle='rgba(255,255,255,.93)';g.lineWidth=1.8*k;g.lineCap='round';g.lineJoin='round';
  function L(pts){g.beginPath();pts.forEach(function(q,j){if(j)g.lineTo(X(q[0]),Y(q[1]));else g.moveTo(X(q[0]),Y(q[1]));});g.stroke();}
  function dot(px,py){g.beginPath();g.arc(X(px),Y(py),2.3*k,0,6.3);g.fill();}
  L([[0,0],[PL,0],[PL,PW],[0,PW],[0,0]]);L([[PL/2,0],[PL/2,PW]]);
  var cp=[];for(i=0;i<=64;i++)cp.push([PL/2+Math.cos(i/64*6.2832)*CC_R,PW/2+Math.sin(i/64*6.2832)*CC_R]);L(cp);dot(PL/2,PW/2);
  [0,1].forEach(function(s){
    var sg=s?-1:1,gx=s?PL:0;
    L([[gx,PEN_Y0],[gx+sg*PEN_D,PEN_Y0],[gx+sg*PEN_D,PEN_Y1],[gx,PEN_Y1]]);
    L([[gx,GA_Y0],[gx+sg*GA_D,GA_Y0],[gx+sg*GA_D,GA_Y1],[gx,GA_Y1]]);
    dot(gx+sg*SPOT,GC);
    var arc=[],an,j;for(j=0;j<=32;j++){an=-0.93+j/32*1.86;arc.push([gx+sg*SPOT+sg*Math.cos(an)*CC_R,GC+Math.sin(an)*CC_R]);}L(arc);
  });
  [[0,0,0],[PL,0,Math.PI/2],[PL,PW,Math.PI],[0,PW,Math.PI*1.5]].forEach(function(cn){
    var arc=[],j;for(j=0;j<=10;j++){var an=cn[2]+j/10*Math.PI/2;arc.push([cn[0]+Math.cos(an)*10,cn[1]+Math.sin(an)*10]);}L(arc);
  });
  return g3tex(c);
}
function g3crowdTex(){
  var c=g3cv(2048,512),g=c.getContext('2d'),r=g3rng(7),row,x;
  var gr=g.createLinearGradient(0,0,0,512);gr.addColorStop(0,'#050816');gr.addColorStop(1,'#141d4a');g.fillStyle=gr;g.fillRect(0,0,2048,512);
  var pal=['#e11d8f','#00d4ff','#6ce518','#6d28d9','#1d4ed8','#e9e9f2','#3b4a85','#3b4a85'],sk=['#e8c9a6','#d9a87e','#b9835c','#f1d7bd'];
  for(row=0;row<14;row++){
    var y=14+row*35,sh=0.5+row*0.035;
    for(x=-8;x<2060;x+=14+r()*6){
      g.globalAlpha=sh;g.fillStyle=pal[Math.floor(r()*pal.length)];g.fillRect(x-6,y+13,13,15);
      g.fillStyle=sk[Math.floor(r()*sk.length)];g.beginPath();g.arc(x,y+8,5.4,0,6.3);g.fill();
    }
    g.globalAlpha=1;g.fillStyle='rgba(6,8,24,.55)';g.fillRect(0,y+28,2048,6);
  }
  g.globalAlpha=1;
  return g3tex(c,true);
}
function g3adsTex(){
  var c=g3cv(4096,64),g=c.getContext('2d'),k=4096/1350,x;
  g.fillStyle=THEME.color.bg0;g.fillRect(0,0,4096,64);
  for(x=-240;x<1200;x+=120){
    var i=((Math.floor(x/120)%ADS.length)+ADS.length)%ADS.length,px=(x+150)*k;
    g.fillStyle=THEME.color.bg0;g.fillRect(px,0,120*k,64);
    g.fillStyle=ADS[i][1];g.globalAlpha=0.92;g.fillRect(px+4,5,120*k-8,54);g.globalAlpha=1;
    g.fillStyle=ADS[i][2]||'#fff';g.font='700 34px Rajdhani, Arial, sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(ADS[i][0],px+60*k,33);
  }
  return g3tex(c);
}
function g3netTex(){
  var c=g3cv(64,64),g=c.getContext('2d');
  g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=3;g.strokeRect(1,1,62,62);
  return g3tex(c,true);
}
function g3ballTex(){
  var c=g3cv(256,128),g=c.getContext('2d');
  g.fillStyle='#fdfdfd';g.fillRect(0,0,256,128);g.fillStyle='#262632';
  [[20,34],[84,34],[148,34],[212,34],[52,96],[116,96],[180,96],[244,96],[128,64]].forEach(function(q){
    g.beginPath();for(var i=0;i<5;i++){var a=i/5*6.283-1.57;g.lineTo(q[0]+Math.cos(a)*15,q[1]+Math.sin(a)*15);}g.closePath();g.fill();
  });
  return g3tex(c);
}
function g3blobTex(){
  var c=g3cv(64,64),g=c.getContext('2d'),gr=g.createRadialGradient(32,32,2,32,32,31);
  gr.addColorStop(0,'rgba(3,7,34,.85)');gr.addColorStop(0.6,'rgba(3,7,34,.45)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);
  return g3tex(c);
}
function g3glowTex(){
  var c=g3cv(64,64),g=c.getContext('2d'),gr=g.createRadialGradient(32,32,1,32,32,31);
  gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(0.35,'rgba(255,255,255,.45)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);
  return g3tex(c);
}
function g3numTex(num,col){
  var c=g3cv(64,64),g=c.getContext('2d');
  g.font='700 46px Rajdhani, Arial, sans-serif';g.textAlign='center';g.textBaseline='middle';
  g.lineWidth=7;g.strokeStyle='rgba(0,0,0,.45)';g.lineJoin='round';g.strokeText(String(num),32,34);
  g.fillStyle=col;g.fillText(String(num),32,34);
  return g3tex(c);
}

/* ---------- puntos (partículas) ---------- */
function g3ptsMat(add,square){
  return new THREE.ShaderMaterial({uniforms:{sc:{value:600}},transparent:true,depthWrite:false,
    blending:add?THREE.AdditiveBlending:THREE.NormalBlending,
    vertexShader:'attribute float size;attribute vec4 col;varying vec4 vC;uniform float sc;void main(){vC=col;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=clamp(size*sc/-mv.z,1.0,256.0);gl_Position=projectionMatrix*mv;}',
    fragmentShader:square?'varying vec4 vC;void main(){gl_FragColor=vC;}':'varying vec4 vC;void main(){float d=length(gl_PointCoord-0.5)*2.0;float a=1.0-smoothstep(0.0,1.0,d);gl_FragColor=vec4(vC.rgb,vC.a*a);}'});
}
function g3pts(n,add,square){
  var g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));
  g.setAttribute('size',new THREE.BufferAttribute(new Float32Array(n),1));
  g.setAttribute('col',new THREE.BufferAttribute(new Float32Array(n*4),4));
  g.setDrawRange(0,0);
  var p=new THREE.Points(g,g3ptsMat(add,square));p.frustumCulled=false;p.n=n;p.k=0;return p;
}

/* ---------- escenario ---------- */
function g3build(S){
  var g=g3geos(),i;
  /* tono de dibujo animado: 3 escalones */
  var gm=new THREE.DataTexture(new Uint8Array([85,85,85,255,170,170,170,255,255,255,255,255]),3,1,THREE.RGBAFormat);
  gm.minFilter=gm.magFilter=THREE.NearestFilter;gm.generateMipmaps=false;gm.needsUpdate=true;
  G3.toon=new THREE.MeshToonMaterial({vertexColors:true,gradientMap:gm});
  G3.gm=gm;
  G3.skin=new THREE.MeshLambertMaterial({vertexColors:true});
  G3.outl=new THREE.MeshBasicMaterial({color:0x0a0a19,side:THREE.BackSide});
  G3.tex.blob=g3blobTex();G3.tex.glow=g3glowTex();
  S.background=new THREE.Color(THEME.color.bg0);
  /* luces */
  S.add(new THREE.HemisphereLight(0xc7d6ff,0x1a2350,0.68));
  var dl=new THREE.DirectionalLight(new THREE.Color(THEME.color.light),0.82);dl.position.set(350,700,900);S.add(dl);
  var rim=new THREE.DirectionalLight(new THREE.Color(THEME.color.cyan),0.34);rim.position.set(-400,300,-600);S.add(rim);
  var rim2=new THREE.DirectionalLight(new THREE.Color(THEME.color.magenta),0.22);rim2.position.set(500,250,-500);S.add(rim2);
  /* suelo oscuro alrededor */
  var apron=new THREE.Mesh(new THREE.PlaneGeometry(4000,3000),new THREE.MeshBasicMaterial({color:0x070b20}));
  apron.rotation.x=-Math.PI/2;apron.position.set(PL/2,-0.6,PW/2);S.add(apron);
  /* césped */
  var pitch=new THREE.Mesh(new THREE.PlaneGeometry(1350,890),g3pitchMat(g3pitchTex()));
  pitch.rotation.x=-Math.PI/2;pitch.position.set(525,0,355);S.add(pitch);
  /* gradas: lado lejano y detrás de cada portería */
  var crowd=g3crowdTex();
  function stand(a,b,c,d,u,v){
    var m=new THREE.MeshBasicMaterial({map:crowd,color:0x8d97c8,side:THREE.DoubleSide});
    var s=new THREE.Mesh(g3quad(a,b,c,d,u,v),m);S.add(s);G3.stands.push(m);return s;
  }
  stand([-260,-56,0],[PL+260,-56,0],[PL+260,-300,230],[-260,-300,230],(PL+520)/700,0.9);
  stand([-90,-56,0],[-90,PW+120,0],[-270,PW+120,150],[-270,-56,150],0.9*(PW+176)/(700*0.9)*0.55,0.9);
  stand([PL+90,PW+120,0],[PL+90,-56,0],[PL+270,-56,150],[PL+270,PW+120,150],0.9*(PW+176)/(700*0.9)*0.55,0.9);
  /* techo oscuro de la grada lejana para cerrar el fondo */
  var top=new THREE.Mesh(g3quad([-300,-300,230],[PL+300,-300,230],[PL+300,-420,330],[-300,-420,330],1,1),new THREE.MeshBasicMaterial({color:0x050816}));S.add(top);
  /* flashes de cámaras entre el público */
  var fl=g3pts(160,true,false);fl.ph=[];
  var r=g3rng(5);
  for(i=0;i<160;i++){
    var u=r(),tt=r(),px=-200+u*(PL+400),sz=-70-tt*200,hy=tt*205+8;
    fl.geometry.attributes.position.setXYZ(i,px,hy,sz);fl.ph.push([r()*6.28,2+r()*5]);
    fl.geometry.attributes.size.setX(i,5);
  }
  fl.geometry.attributes.position.needsUpdate=true;fl.geometry.setDrawRange(0,160);S.add(fl);G3.flash=fl;
  /* vallas publicitarias */
  var ads=g3adsTex();
  var bFar=new THREE.Mesh(g3quad([-150,-30,0],[1200,-30,0],[1200,-30,14],[-150,-30,14],1,1),g3hdr('#ffffff',1.16,{map:ads}));S.add(bFar);
  var bNear=new THREE.Mesh(g3quad([-150,PW+38,0],[1200,PW+38,0],[1200,PW+38,14],[-150,PW+38,14],1,1),g3hdr('#ffffff',1.1,{map:ads,transparent:true,opacity:0.92}));S.add(bNear);
  g3neon(S);
  /* porterías */
  [0,1].forEach(function(side){g3goal(S,side);});
  /* banderines */
  var flagMat=new THREE.MeshBasicMaterial({color:new THREE.Color(THEME.color.lime),side:THREE.DoubleSide});
  [[0,0],[PL,0],[PL,PW],[0,PW]].forEach(function(c){
    var pole=new THREE.Mesh(g.cyl,new THREE.MeshBasicMaterial({color:0xf4f4f4}));pole.scale.set(0.5,13,0.5);pole.position.set(c[0],6.5,c[1]);S.add(pole);
    var fg=new THREE.BufferGeometry();fg.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,-4.5,0,5,-2.2,0],3));
    var fm=new THREE.Mesh(fg,flagMat);fm.position.set(c[0],13,c[1]);S.add(fm);
  });
  /* balón */
  var bm=new THREE.Mesh(new THREE.SphereGeometry(2.8,18,14),new THREE.MeshToonMaterial({map:g3ballTex(),gradientMap:gm}));
  S.add(bm);G3.ball=bm;
  var bs=new THREE.Mesh(g.blob,new THREE.MeshBasicMaterial({map:G3.tex.blob,transparent:true,depthWrite:false,opacity:0.7}));bs.scale.set(10,1,10);bs.position.y=0.2;S.add(bs);G3.ballSh=bs;
  var bg=new THREE.Sprite(new THREE.SpriteMaterial({map:G3.tex.glow,color:0xffffff,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false}));bg.scale.set(40,40,1);bg.visible=false;S.add(bg);G3.bg=bg;
  /* aros de selección y anillos de onda */
  var s1=new THREE.Mesh(g.ring,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.95,depthWrite:false,side:THREE.DoubleSide}));s1.scale.set(9.5,1,9.5);s1.position.y=0.5;S.add(s1);G3.sel=s1;
  var s2=new THREE.Mesh(g.ring,new THREE.MeshBasicMaterial({color:0x2fa4ff,transparent:true,opacity:0.95,depthWrite:false,side:THREE.DoubleSide}));s2.scale.set(11.4,1,11.4);s2.position.y=0.55;S.add(s2);G3.selB=s2;
  for(i=0;i<6;i++){
    var rg=new THREE.Mesh(g.ring,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
    rg.visible=false;S.add(rg);G3.rings.push(rg);
  }
  /* partículas */
  G3.fxG=g3pts(700,true,false);G3.fxS=g3pts(500,false,false);G3.fxC=g3pts(240,false,true);
  S.add(G3.fxG);S.add(G3.fxS);S.add(G3.fxC);
}
function g3goal(S,side){
  var gx=side===0?0:PL,dr=side===0?-1:1,d=22,gz=GH+4,bz=GH-3,g=G3.geo;
  var wm=g3hdr('#f6f8ff',1.1);
  function bar(x1,y1,z1,x2,y2,z2,rad){
    var a=new THREE.Vector3(x1,z1,y1),b=new THREE.Vector3(x2,z2,y2),m=new THREE.Mesh(g.cyl,wm),dir=b.clone().sub(a),len=dir.length();
    m.scale.set(rad,len,rad);m.position.copy(a).add(b).multiplyScalar(0.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());S.add(m);
  }
  bar(gx,GY0,0,gx,GY0,gz,1.3);bar(gx,GY1,0,gx,GY1,gz,1.3);bar(gx,GY0,gz,gx,GY1,gz,1.3);
  bar(gx,GY0,gz,gx+dr*d,GY0,bz,0.7);bar(gx,GY1,gz,gx+dr*d,GY1,bz,0.7);
  bar(gx+dr*d,GY0,bz,gx+dr*d,GY1,bz,0.7);bar(gx+dr*d,GY0,0,gx+dr*d,GY0,bz,0.7);bar(gx+dr*d,GY1,0,gx+dr*d,GY1,bz,0.7);
  var nt=G3.tex.net||(G3.tex.net=g3netTex());
  var nm=new THREE.MeshBasicMaterial({map:nt,color:0xe6f0ff,transparent:true,opacity:0.6,side:THREE.DoubleSide,depthWrite:false});
  var cw=(GY1-GY0)/4,ch=gz/4;
  S.add(new THREE.Mesh(g3quad([gx+dr*d,GY0,0],[gx+dr*d,GY1,0],[gx+dr*d,GY1,bz],[gx+dr*d,GY0,bz],cw,bz/4),nm));
  S.add(new THREE.Mesh(g3quad([gx,GY0,gz],[gx,GY1,gz],[gx+dr*d,GY1,bz],[gx+dr*d,GY0,bz],cw,d/4),nm));
  S.add(new THREE.Mesh(g3quad([gx,GY0,0],[gx+dr*d,GY0,0],[gx+dr*d,GY0,bz],[gx,GY0,gz],d/4,ch),nm));
  S.add(new THREE.Mesh(g3quad([gx,GY1,0],[gx+dr*d,GY1,0],[gx+dr*d,GY1,bz],[gx,GY1,gz],d/4,ch),nm));
}

/* ---------- jugadores: futbolistas con proporciones humanas ---------- */
var G3H=0.84; /* escala del modelo: unas 32 unidades de alto */
function g3lathe(pts,seg){
  return new THREE.LatheGeometry(pts.map(function(q){return new THREE.Vector2(q[0],q[1]);}),seg||12);
}
/* estrecha la mandíbula y ajusta las proporciones de una esfera unidad para que sea un cráneo */
function g3skull(x,y,z,out){
  if(y<0){var k=y*y;z*=1-0.30*k;x*=x>0?(1-0.08*k):(1-0.38*k);}
  out.set(x*2.62,y*3.08,z*2.53);return out;
}
function g3headGeo(){
  var g=new THREE.SphereGeometry(1,28,22),p=g.attributes.position,v=new THREE.Vector3(),i;
  for(i=0;i<p.count;i++){g3skull(p.getX(i),p.getY(i),p.getZ(i),v);p.setXYZ(i,v.x,v.y,v.z);}
  g.computeVertexNormals();return g;
}
/* peinados: 0 rapado, 1 tupé, 2 rizado, 3 media melena */
function g3hairGeo(st){
  var g=new THREE.SphereGeometry(1,30,24),p=g.attributes.position,v=new THREE.Vector3(),i,x,y,z,hl,vis,f,r;
  for(i=0;i<p.count;i++){
    x=p.getX(i);y=p.getY(i);z=p.getZ(i);
    hl=x>0?0.04+0.62*x:0.04+(st===3?0.92:0.54)*x;
    vis=clamp((y-(hl-0.05))/0.1,0,1);
    f=st===0?1.045:st===1?1.10:st===2?1.19:1.12;
    if(st===1)f+=0.3*Math.max(0,y-0.45)*Math.max(0,x+0.3);
    if(st===2)f+=0.09*Math.sin(x*17)*Math.sin(y*19+1)*Math.sin(z*15+2);
    if(st===3&&x<-0.2&&y<0)f+=0.07;
    r=0.84+(f-0.84)*vis;
    g3skull(x*r,y*r,z*r,v);p.setXYZ(i,v.x,v.y,v.z);
  }
  g.computeVertexNormals();return g;
}
function g3bodyGeos(){
  var g=G3.geo;if(g.torso)return g;
  g.torso=g3lathe([[0.01,22.0],[2.75,22.2],[2.66,23.6],[3.1,26.2],[3.66,28.8],[3.84,30.4],[3.45,31.6],[2.2,32.5],[0.01,33.0]],16);
  g.pelvis=g3lathe([[0.01,18.6],[2.2,18.8],[2.98,20.3],[2.82,22.7],[0.01,22.8]],14);
  g.waist=g3lathe([[2.82,22.3],[2.79,23.1]],16);
  g.short=g3lathe([[1.55,-5.5],[1.84,-3.6],[2.0,-1.0],[1.86,0.6],[0.01,1.5]],10);
  g.thigh=g3lathe([[1.18,-9.6],[1.28,-8.2],[1.54,-6.2],[1.6,-4.8]],10);
  g.shinTop=g3lathe([[1.14,-1.3],[1.16,0]],10);
  g.sock=g3lathe([[0.01,-9.35],[0.76,-9.2],[0.8,-8.0],[1.18,-5.4],[1.42,-3.2],[1.2,-1.2]],10);
  g.sockBand=g3lathe([[1.26,-2.0],[1.24,-1.15]],10);
  g.sleeve=g3lathe([[0.01,-3.75],[1.08,-3.65],[1.24,-2.0],[1.36,-0.5],[1.24,0.3],[0.9,0.85],[0.45,1.1],[0.01,1.16]],10);
  g.upArm=g3lathe([[0.86,-6.6],[0.98,-5.2],[1.06,-3.4]],10);
  g.foreArm=g3lathe([[0.01,-6.4],[0.6,-6.3],[0.74,-4.6],[0.99,-1.7],[0.88,0.1]],10);
  g.band=new THREE.CylinderGeometry(1.36,1.3,1.2,12,1,true);
  g.collar=new THREE.TorusGeometry(1.34,0.26,6,16);
  g.head=g3headGeo();g.head.userData.shared=true;
  g.hair=[g3hairGeo(0),g3hairGeo(1),g3hairGeo(2),g3hairGeo(3)];
  g.back=new THREE.CylinderGeometry(3.9,3.02,5,12,1,true,Math.PI*1.5-0.62,1.24);
  return g;
}
function g3mix(a,b,k){var c=new THREE.Color(a).lerp(new THREE.Color(b),k);return '#'+c.getHexString();}
/* cara pintada: el centro de la textura mira hacia delante */
function g3faceTex(skin,hair,beard,iris){
  var key='f'+skin+hair+beard+iris;if(G3.tex[key])return G3.tex[key];
  var c=g3cv(256,128),g=c.getContext('2d'),dark=g3mix(skin,'#3a1c10',0.45),brow=g3mix(hair,'#1a0f08',0.35);
  g.scale(0.5,0.5);
  g.fillStyle=skin;g.fillRect(0,0,512,256);
  function ell(x,y,rx,ry,col,a){g.globalAlpha=a==null?1:a;g.fillStyle=col;g.beginPath();g.ellipse(x,y,rx,ry,0,0,6.3);g.fill();g.globalAlpha=1;}
  ell(212,156,20,14,'#c2503f',0.13);ell(300,156,20,14,'#c2503f',0.13);
  if(beard){
    g.globalAlpha=beard===1?0.28:0.8;g.fillStyle=hair;
    g.beginPath();g.moveTo(186,150);g.quadraticCurveTo(192,226,256,238);g.quadraticCurveTo(320,226,326,150);
    g.quadraticCurveTo(300,178,282,174);g.quadraticCurveTo(256,168,230,174);g.quadraticCurveTo(212,178,186,150);g.fill();g.globalAlpha=1;
  }
  [-1,1].forEach(function(s){
    var x=256+s*31;
    ell(x,128,13,9,dark,0.18);
    ell(x,129,9.5,5,'#f4f1ee');ell(x,129,4.6,4.6,iris);ell(x,129,2.2,2.2,'#0c0806');ell(x-1.5,127.5,1.2,1.2,'#ffffff');
    g.strokeStyle='#2a160e';g.lineWidth=2.6;g.lineCap='round';g.beginPath();g.moveTo(x-10,128);g.quadraticCurveTo(x,120,x+10,127);g.stroke();
    g.strokeStyle=brow;g.lineWidth=5.5;g.beginPath();g.moveTo(x-s*13,116);g.quadraticCurveTo(x+s*1,108,x+s*15,114);g.stroke();
  });
  g.strokeStyle=dark;g.lineWidth=3;g.lineCap='round';
  g.beginPath();g.moveTo(261,132);g.quadraticCurveTo(263,152,266,162);g.quadraticCurveTo(258,170,248,165);g.stroke();
  ell(256,170,11,3,dark,0.35);
  var lip=g3mix(skin,'#8e2f2b',0.5);
  g.fillStyle=lip;g.beginPath();g.moveTo(236,189);g.quadraticCurveTo(248,181,256,184);g.quadraticCurveTo(264,181,276,189);g.quadraticCurveTo(256,201,236,189);g.fill();
  g.strokeStyle='#4a1a14';g.lineWidth=2.4;g.beginPath();g.moveTo(237,189);g.quadraticCurveTo(256,192,275,189);g.stroke();
  return (G3.tex[key]=g3tex(c));
}
function g3rig(w,p){
  var g=g3bodyGeos(),K=kitOf(w,p),root=new THREE.Group(),tilt=new THREE.Group(),fc=new THREE.Group(),mat=G3.skin,R={};
  var skin=p.skin,hair=natHair(p.hair),look=faceLook(p),beard=look.beard,iris=look.iris;
  var boot=['#16171d','#16171d','#f2f2f4','#d8ff3a','#ff5a36'][Math.floor(hash(p.name+'z')*5)];
  function mesh(parts){return new THREE.Mesh(g3merge(parts),mat);}
  root.add(tilt);tilt.add(fc);root.scale.set(G3H*1.1,G3H,G3H*1.1);
  /* sombra */
  var sh=new THREE.Mesh(g.blob,new THREE.MeshBasicMaterial({map:G3.tex.blob,transparent:true,depthWrite:false,opacity:0.8}));sh.scale.set(13,1,13);sh.position.y=0.15;
  /* tronco */
  fc.add(mesh([
    {g:g.torso,m:g3m(0,0,0,0,0,0,0.70,1,1.04),c:K.sh},
    {g:g.pelvis,m:g3m(0,0,0,0,0,0,0.72,1,1),c:K.sho},
    {g:g.waist,m:g3m(0,0,0,0,0,0,0.70,1,1.02),c:K.st},
    {g:g.collar,m:g3m(0,32.85,0,Math.PI/2,0,0,0.9,1,1),c:K.st},
    {g:g.cyl,m:g3m(-0.1,33.6,0,0,0,0,1.28,2.5,1.34),c:skin}]));
  /* piernas */
  function leg(zs){
    var hip=new THREE.Group();hip.position.set(0,20.6,zs*1.72);
    hip.add(mesh([{g:g.short,m:g3m(0,0,0,0,0,0,1.06,1,1.04),c:K.sho},{g:g.thigh,m:g3m(0,0,0,0,0,0,1.07,1,1.07),c:skin}]));
    var kn=new THREE.Group();kn.position.y=-9.6;hip.add(kn);
    kn.add(mesh([{g:g.sph,m:g3m(0,0,0,0,0,0,1.13,1.2,1.13),c:skin},{g:g.shinTop,m:g3m(),c:skin},{g:g.sock,m:g3m(),c:K.sock},{g:g.sockBand,m:g3m(),c:K.st},
      {g:g.sph,m:g3m(0.95,-9.45,0,0,0,0,2.45,1.05,1.15),c:boot},{g:g.box,m:g3m(0.95,-10.3,0,0,0,0,4.2,0.45,1.9),c:'#dfe1e8'}]));
    fc.add(hip);return {hip:hip,kn:kn};
  }
  /* brazos (en el portero, manga larga y guantes) */
  function arm(zs){
    var thk=g3m(0,0,0,0,0,0,1.1,1,1.1);var s=new THREE.Group();s.position.set(0,30.55,zs*3.98);s.rotation.x=-zs*0.11;
    var gk=!!K.glove,up=[{g:g.sleeve,m:thk,c:K.sl},{g:g.upArm,m:thk,c:gk?K.sl:skin}];
    if(p.star&&zs<0)up.push({g:g.band,m:g3m(0,-2.6,0),c:'#ffd23f'});
    s.add(mesh(up));
    var el=new THREE.Group();el.position.y=-6.5;s.add(el);
    el.add(mesh([{g:g.sph,m:g3m(0,0,0,0,0,0,0.92,0.92,0.92),c:gk?K.sl:skin},{g:g.foreArm,m:g3m(0,0,0,0,0,0,1.1,1,1.1),c:gk?K.sl:skin},
      {g:g.sph,m:gk?g3m(0.1,-7.3,0,0,0,0,1.15,1.5,0.95):g3m(0,-7.1,0,0,0,0,0.72,1.15,0.55),c:K.glove||skin}]));
    fc.add(s);return {sh:s,el:el};
  }
  R.legs=[leg(1),leg(-1)];R.arms=[arm(1),arm(-1)];
  /* cabeza */
  var head=new THREE.Group();head.position.y=36.7;fc.add(head);
  head.add(new THREE.Mesh(g.head,new THREE.MeshLambertMaterial({map:g3faceTex(skin,hair,beard,iris)})));
  head.add(mesh([
    {g:g.hair[(p.hairStyle|0)%4],m:g3m(),c:hair},
    {g:g.sph,m:g3m(-0.15,-0.25,2.5,0,0,0,0.55,0.85,0.3),c:skin},{g:g.sph,m:g3m(-0.15,-0.25,-2.5,0,0,0,0.55,0.85,0.3),c:skin},
    {g:g.sph,m:g3m(2.38,-0.72,0,0,0,-0.22,0.36,0.72,0.33),c:skin}]));
  /* dorsal */
  var nk='n'+p.num+K.st,nt=G3.tex[nk]||(G3.tex[nk]=g3numTex(p.num,K.st));
  var nm=new THREE.Mesh(g.back,new THREE.MeshBasicMaterial({map:nt,transparent:true,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  nm.position.y=27.4;nm.scale.set(0.74,1,1.08);nm.userData.shared=true;fc.add(nm);
  /* aura */
  var au=new THREE.Sprite(new THREE.SpriteMaterial({map:G3.tex.glow,color:K.acc,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false}));
  au.position.y=21;au.scale.set(56,56,1);au.visible=false;root.add(au);
  R.root=root;R.tilt=tilt;R.fc=fc;R.head=head;R.aura=au;R.sh=sh;
  return R;
}
function g3players(w){
  var S=G3.S,i;
  G3.pl.forEach(function(R){
    S.remove(R.root);S.remove(R.sh);
    R.root.traverse(function(o){if(o.geometry&&o.geometry!==G3.geo.cyl&&o.geometry!==G3.geo.sph&&o.geometry!==G3.geo.blob&&o.geometry!==G3.geo.head&&o.geometry!==G3.geo.back)o.geometry.dispose();});
  });
  G3.pl=[];
  for(i=0;i<22;i++){var R=g3rig(w,w.players[i]);S.add(R.root);S.add(R.sh);G3.pl.push(R);}
  G3.w=w;
}
function g3pose(R,q,p,t){
  var amp=Math.min(q.sp/95,1)*0.95,an=q.an,GK=p.role==='GK',legA=Math.sin(q.ph)*amp,legB=-legA,jump=0,lean=Math.min(q.sp/160,1)*0.10;
  var slide=(an===2),dive=(q.dv!==0&&GK),down=(an===5),upA=q.ce>0||(GK&&an===6&&!dive);
  if(an===1){var kp=1-Math.min(q.at/0.28,1);legA=-0.5+kp*1.9;legB=-0.3;}
  if(q.sp<8&&an===0){legA=0.05;legB=-0.05;}
  if(q.ce>0)jump=Math.abs(Math.sin(t*9+p.id))*6;
  if(an===3&&q.at>0)jump=Math.sin((0.35-q.at)/0.35*Math.PI)*8;
  var armA=Math.sin(q.ph+Math.PI)*amp*1.1;
  R.root.position.set(q.x,0,q.y);
  R.fc.rotation.set(0,-q.f,-lean);R.fc.position.set(0,jump,0);
  R.tilt.rotation.set(0,0,0);R.tilt.position.set(0,0,0);
  if(slide){R.fc.rotation.z=1.2;R.fc.position.y=3.5;legA=0.3;legB=0.1;}
  else if(dive){R.tilt.rotation.x=q.dv*1.35;R.tilt.position.y=7;legA=0.2;legB=-0.2;}
  else if(down){R.fc.rotation.z=0.55;R.fc.position.y=2;}
  function lp(L,a){L.hip.rotation.z=a;L.kn.rotation.z=(a<0?a*1.9:a*0.5)-a;}
  lp(R.legs[0],legA);lp(R.legs[1],legB);
  var A0=R.arms[0],A1=R.arms[1];
  if(upA){var wv=Math.sin(t*14+p.id)*0.2;A0.sh.rotation.z=2.7+wv;A1.sh.rotation.z=2.7-wv;A0.el.rotation.z=0.25;A1.el.rotation.z=0.25;}
  else if(dive){A0.sh.rotation.z=3.0;A1.sh.rotation.z=3.0;A0.el.rotation.z=0;A1.el.rotation.z=0;}
  else{A0.sh.rotation.z=armA;A1.sh.rotation.z=-armA;A0.el.rotation.z=0.2+amp*0.95;A1.el.rotation.z=0.2+amp*0.95;}
  var k=Math.max(0.5,1-jump/40);R.sh.position.set(q.x,0.15,q.y);R.sh.scale.set(13*k,1,13*k);
  var au=(q.au>0||q.bu>0);R.aura.visible=au;if(au){var s=56+6*Math.sin(t*10+p.id);R.aura.scale.set(s,s,1);}
  return jump;
}

/* ---------- actualización por fotograma ---------- */
var G3COL={};
function g3col(s){return G3COL[s]||(G3COL[s]=new THREE.Color(s));}
function g3camUpdate(by,dt){
  var C=G3.C,P=G3CAM,zm=Math.max(0.8,cam.zoom||1),dz=(P.zc-P.tz)/zm,dh=P.h/zm;
  var sx=(cam.sx||0)*0.35,sy=(cam.sy||0)*0.35;
  /* la cámara sigue también la profundidad del balón para poder acercarse sin perder las bandas */
  var goal=P.tz+((by==null?PW/2:by)-PW/2)*0.25;
  G3.tz=G3.tz==null?goal:G3.tz+(goal-G3.tz)*Math.min(1,(dt||0.016)*3);
  C.position.set(cam.x+sx,dh+sy,G3.tz+dz);C.lookAt(cam.x+sx,0,G3.tz);
  if(C.fov!==P.fov){C.fov=P.fov;C.updateProjectionMatrix();}
  C.updateMatrixWorld();
  var cx=C.position.x-cam.x,dist=Math.sqrt(cx*cx+dh*dh+dz*dz);
  cam.viewW=2*dist*Math.tan(P.fov*Math.PI/360)*(16/9)*0.74;
}
function g3proj(x,y,z){
  var v=G3.v||(G3.v=new THREE.Vector3());v.set(x,z||0,y).project(G3.C);
  return [(v.x*0.5+0.5)*CW,(-v.y*0.5+0.5)*CH];
}
function g3fx(t){
  var i,p,f,nG=0,nS=0,nC=0,nR=0,G=G3.fxG,S=G3.fxS,Cf=G3.fxC,c,tg,n,j;
  for(i=0;i<G3.rings.length;i++)G3.rings[i].visible=false;
  for(i=0;i<FXP.length;i++){
    p=FXP[i];f=p.life/p.max;
    if(p.k==='ring'){
      if(nR<G3.rings.length){var rg=G3.rings[nR++],r=(1-f)*p.size;rg.visible=true;rg.position.set(p.x,0.6,p.y);rg.scale.set(r,1,r);rg.material.opacity=f;rg.material.color.copy(g3col(p.col));}
      continue;
    }
    if(p.k==='dot'||p.k==='streak'){tg=G;n=nG++;}else if(p.k==='conf'){tg=Cf;n=nC++;}else{tg=S;n=nS++;}
    if(n>=tg.n){continue;}
    c=g3col(p.col);
    var pa=tg.geometry.attributes,sz,al;
    if(p.k==='dot'){sz=2*p.size*(f+0.3);al=f;}
    else if(p.k==='streak'){sz=2.2*p.size*(f+0.3);al=f*0.8;}
    else if(p.k==='dust'){sz=2*p.size*(1.6-f*0.6);al=f*0.5;}
    else if(p.k==='leaf'){sz=2*p.size*0.9;al=f;}
    else{sz=p.size*1.6;al=Math.min(1,f*2);}
    pa.position.setXYZ(n,p.x,p.z+(p.k==='dust'?1:0),p.y);pa.size.setX(n,sz);pa.col.setXYZW(n,c.r,c.g,c.b,al);
  }
  [[G,nG],[S,nS],[Cf,nC]].forEach(function(a){
    var tg=a[0],n=Math.min(a[1],tg.n),pa=tg.geometry.attributes;
    pa.position.needsUpdate=true;pa.size.needsUpdate=true;pa.col.needsUpdate=true;tg.geometry.setDrawRange(0,n);
    tg.material.uniforms.sc.value=G3.sc;
  });
}
function g3crowd(t,ui){
  var gl=ui.crowdGlow||0,m=G3.stands,i,v=0.78+0.5*gl*(0.6+0.4*Math.sin(t*18));
  for(i=0;i<m.length;i++)m[i].color.setRGB(v*0.78,v*0.8,v*0.9);
  var fl=G3.flash,pa=fl.geometry.attributes,act=0.25+gl*0.9;
  for(i=0;i<160;i++){
    var ph=fl.ph[i],s=Math.sin(t*ph[1]+ph[0]),a=s>0.93?Math.min(1,(s-0.93)*14*act*3):0;
    pa.col.setXYZW(i,1,1,0.92,a);
  }
  pa.col.needsUpdate=true;fl.material.uniforms.sc.value=G3.sc;
}
function drawSelect3D(ctx,w,p,f,t,power){
  var T=TEAMS[w.teamIdx[p.team]],b=g3proj(f.x,f.y,0),h=g3proj(f.x,f.y,34),sc=Math.max(0.4,(b[1]-h[1])/34);
  var X=h[0],ay=h[1]-6*sc-Math.abs(Math.sin(t*5))*4-8;
  ctx.fillStyle='#fff';ctx.strokeStyle='rgba(0,0,0,.6)';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(X-7,ay-10);ctx.lineTo(X+7,ay-10);ctx.lineTo(X,ay);ctx.closePath();ctx.stroke();ctx.fill();
  ctx.font='700 15px Rajdhani, sans-serif';ctx.textAlign='center';ctx.textBaseline='bottom';
  ctx.lineWidth=4;ctx.strokeStyle='rgba(0,0,0,.7)';ctx.strokeText(p.name,X,ay-12);ctx.fillStyle='#fff';ctx.fillText(p.name,X,ay-12);
  if(power>0.02){
    var bw=64,bx=b[0]-bw/2,by=b[1]+12*sc*0.5+6;
    ctx.fillStyle='rgba(0,0,0,.65)';rr(ctx,bx-2,by-2,bw+4,10,4);ctx.fill();
    var gg=ctx.createLinearGradient(bx,0,bx+bw,0);gg.addColorStop(0,THEME.color.lime);gg.addColorStop(.6,THEME.color.cyan);gg.addColorStop(1,THEME.color.magenta);
    ctx.fillStyle=gg;rr(ctx,bx,by,bw*power,6,3);ctx.fill();
  }
}
function drawScene3D(ctx,w,fr,t,dt,ui,replay){
  var i,R=G3.R,q,p,b=fr.b;
  if(G3.w!==w)g3players(w);
  /* calidad adaptativa: baja la resolución si el equipo no llega a ~35 fps */
  G3.avg=G3.avg*0.96+dt*0.04;
  if(G3.avg>0.03&&G3.prs>0.62&&++G3.slow>90){G3.prs=Math.max(0.6,G3.prs-0.14);G3.slow=0;G3.avg=0.02;gl3Resize();}
  g3camUpdate(fr.b.y,dt);
  for(i=0;i<22;i++){g3pose(G3.pl[i],fr.ps[i],w.players[i],t);}
  /* balón */
  var bm=G3.ball,dx=b.x-G3.bx,dy=b.y-G3.by;
  bm.position.set(b.x,b.z+2.8,b.y);
  var d=Math.sqrt(dx*dx+dy*dy);
  if(d>0.01&&d<40){var ax=new THREE.Vector3(dy,0,-dx).normalize();bm.rotateOnWorldAxis(ax,d/2.8);}
  G3.bx=b.x;G3.by=b.y;
  var k=Math.max(0.4,1-b.z/80);G3.ballSh.position.set(b.x,0.2,b.y);G3.ballSh.scale.set(8*k,1,8*k);G3.ballSh.material.opacity=0.7*k;
  if(b.sup){var bc={wind:'#9fe8ff',fire:'#ff9a3c',leaf:'#7dff9a',shadow:'#c9a6ff'}[b.sup]||'#ffffff';G3.bg.visible=true;G3.bg.material.color.copy(g3col(bc));G3.bg.position.copy(bm.position);var gs=34+5*Math.sin(t*20);G3.bg.scale.set(gs,gs,1);}
  else G3.bg.visible=false;
  /* aros del jugador controlado */
  var selOn=!replay&&fr.sel>=0;
  G3.sel.visible=G3.selB.visible=selOn;
  if(selOn){q=fr.ps[fr.sel];p=w.players[fr.sel];G3.sel.position.set(q.x,0.5,q.y);G3.selB.position.set(q.x,0.55,q.y);G3.selB.material.color.set(TEAMS[w.teamIdx[p.team]].c1);}
  g3fx(t);g3crowd(t,ui);
  g3render(R,G3.S,G3.C);
  ctx.clearRect(0,0,CW,CH);
  if(selOn)drawSelect3D(ctx,w,p,q,t,q.ch);
  var vg=ctx.createRadialGradient(CW/2,CH/2,CH*0.45,CW/2,CH/2,CH*0.95);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.34)');
  ctx.fillStyle=vg;ctx.fillRect(0,0,CW,CH);
}

/* ---------- arranque, tamaño y ajustes ---------- */
function gl3Resize(){
  if(!G3.R)return;
  var st=document.getElementById('stage'),r=st.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,1.75)*G3.prs;
  var w=Math.max(320,Math.round(r.width*dpr)),h=Math.round(w*9/16);
  if(G3.R.domElement.width!==w||G3.R.domElement.height!==h){G3.R.setPixelRatio(1);G3.R.setSize(w,h,false);}
  G3.sc=h/(2*Math.tan(G3CAM.fov*Math.PI/360));
}
function gl3Init(){
  if(G3.tried)return G3.ok;
  G3.tried=true;
  try{
    if(typeof THREE==='undefined')throw new Error('Three.js no se ha cargado');
    var cv=document.getElementById('gl'),R=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:false,powerPreference:'high-performance'});
    G3.R=R;G3.aniso=Math.min(8,R.capabilities.getMaxAnisotropy());
    R.setClearColor(new THREE.Color(THEME.color.bg0),1);
    G3.S=new THREE.Scene();G3.C=new THREE.PerspectiveCamera(G3CAM.fov,16/9,20,4000);
    g3build(G3.S);
    cv.addEventListener('webglcontextlost',function(e){e.preventDefault();G3.ok=false;gfxLabels();});
    cv.addEventListener('webglcontextrestored',function(){G3.ok=true;gfxLabels();});
    gl3Resize();
    G3.ok=true;
  }catch(e){G3.ok=false;G3.err=String(e&&e.message||e);}
  return G3.ok;
}
/* punto único de dibujo: 3D si está activo y disponible; si no, el render 2D de siempre */
function gfxScene(ctx,w,fr,t,dt,ui,replay){
  if(G3.on){
    if(!G3.tried){gl3Init();if(!G3.ok){G3.on=false;gfxLabels();if(typeof toast==='function')toast('No se pudo iniciar el 3D: se usa el modo 2D');}}
    if(G3.on&&G3.ok){drawScene3D(ctx,w,fr,t,dt,ui,replay);return;}
  }
  cam.viewW=0;
  drawScene(ctx,w,fr,t,dt,ui,replay);
}
function gfxLabels(){
  var l='Gráficos: '+(G3.on&&G3.ok!==false?'3D':'2D');
  Array.prototype.forEach.call(document.querySelectorAll('.js-gfx'),function(b){b.textContent=l;});
  document.body.dataset.gfx=(G3.on&&G3.ok!==false&&(G3.ok||!G3.tried))?'3d':'2d';
}
function gfxSet(on){
  if(on&&typeof THREE==='undefined'){on=false;if(typeof toast==='function')toast('El 3D necesita conexión: se usa el modo 2D');}
  if(on&&G3.tried&&!G3.ok){on=false;if(typeof toast==='function')toast('Este navegador no admite 3D');}
  G3.on=!!on;
  try{localStorage.setItem('ss_gfx',G3.on?'3d':'2d');}catch(e){}
  gfxLabels();
}
function gfxToggle(){
  gfxSet(!G3.on);
  if(typeof toast==='function')toast('Gráficos: '+(G3.on?'3D':'2D'));
}
function gfxLoadPrefs(){
  var v='3d';
  try{v=localStorage.getItem('ss_gfx')||'3d';}catch(e){}
  G3.on=(v!=='2d')&&typeof THREE!=='undefined';
  gfxLabels();
}

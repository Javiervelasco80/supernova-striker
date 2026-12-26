/* ===== ui 1: audio, entrada, bucle principal, eventos ===== */
var $=function(id){return document.getElementById(id);};
var CV,CTX,W=null,scr='title',paused=false,muted=false,ui={banner:null,crowdGlow:0,keyHint:'Q',hint:0,mode:''},supBtn=null;
var AC=null,master=null,crowdG=null,lastT=0,acc=0,tt=0,snapCam=true;
var cfg={home:0,away:1,diff:1,half:120,replay:true,mode:'quick'};
var keys={},edge={a1p:false,a2p:false,a3p:false,a4p:false,spp:false,swp:false};
var touch={dx:0,dy:0,sprint:false,shoot:false,on:false},gpad={dx:0,dy:0,sprint:false,shoot:false,prev:{},id:'',fam:'xbox',navDir:null,navT:0};
var inp=emptyInput();

/* ---------- audio ---------- */
function audioInit(){
  if(AC){if(AC.state==='suspended')AC.resume();return;}
  try{
    AC=new (window.AudioContext||window.webkitAudioContext)();
    master=AC.createGain();master.gain.value=muted?0:0.55;master.connect(AC.destination);
    var buf=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate),d=buf.getChannelData(0);
    for(var i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    var src=AC.createBufferSource();src.buffer=buf;src.loop=true;
    var bp=AC.createBiquadFilter();bp.type='bandpass';bp.frequency.value=520;bp.Q.value=0.45;
    crowdG=AC.createGain();crowdG.gain.value=0.05;src.connect(bp);bp.connect(crowdG);crowdG.connect(master);src.start();
    try{musicBoot();}catch(e2){}
  }catch(e){AC=null;}
}
function noiseBurst(dur,vol,freq,q,type){
  if(!AC)return;
  var n=Math.floor(AC.sampleRate*dur),b=AC.createBuffer(1,n,AC.sampleRate),d=b.getChannelData(0);
  for(var i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,2);
  var s=AC.createBufferSource();s.buffer=b;var f=AC.createBiquadFilter();f.type=type||'lowpass';f.frequency.value=freq;f.Q.value=q||1;
  var g=AC.createGain();g.gain.value=vol;s.connect(f);f.connect(g);g.connect(master);s.start();
}
function tone(f0,f1,dur,type,vol,delay){
  if(!AC)return;var t0=AC.currentTime+(delay||0),o=AC.createOscillator(),g=AC.createGain();
  o.type=type||'sine';o.frequency.setValueAtTime(f0,t0);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t0+dur);
  g.gain.setValueAtTime(vol,t0);g.gain.exponentialRampToValueAtTime(0.0008,t0+dur);o.connect(g);g.connect(master);o.start(t0);o.stop(t0+dur+0.02);
}
function sfx(n,v){
  if(!AC||muted)return;v=v||1;
  switch(n){
    case 'kick':noiseBurst(0.09,0.5*v,900,1);tone(160,60,0.1,'sine',0.5*v);break;
    case 'shot':noiseBurst(0.14,0.8*v,1500,1);tone(200,50,0.18,'sine',0.7*v);break;
    case 'whistle':[0,0.16].forEach(function(d){tone(2850,3050,0.14,'triangle',0.22,d);tone(2950,2950,0.14,'sine',0.14,d);});tone(2900,2900,0.3,'triangle',0.2,0.34);break;
    case 'goal':noiseBurst(2.4,0.55,1800,0.7,'bandpass');tone(523,523,0.25,'triangle',0.2);tone(659,659,0.25,'triangle',0.2,0.12);tone(784,784,0.5,'triangle',0.22,0.24);
      if(crowdG){crowdG.gain.cancelScheduledValues(AC.currentTime);crowdG.gain.setValueAtTime(0.3,AC.currentTime);crowdG.gain.linearRampToValueAtTime(0.06,AC.currentTime+3.5);}break;
    case 'super':tone(120,900,0.9,'sawtooth',0.28);tone(60,50,0.6,'sine',0.7,0.8);noiseBurst(0.8,0.4,3000,2,'highpass');break;
    case 'superhit':tone(90,40,0.5,'sine',0.9);noiseBurst(0.35,0.7,2200,1);break;
    case 'save':noiseBurst(0.12,0.6,700,1);tone(140,80,0.12,'sine',0.5);break;
    case 'post':tone(1250,900,0.5,'triangle',0.35);tone(1880,1400,0.3,'sine',0.2);break;
    case 'tackle':noiseBurst(0.1,0.4,500,1);break;
    case 'spirit':tone(660,990,0.18,'triangle',0.2);tone(990,1320,0.25,'triangle',0.2,0.14);break;
    case 'ui':tone(520,780,0.08,'square',0.08);break;
    case 'block':noiseBurst(0.1,0.5,600,1);break;
  }
}
function setMuted(m){muted=m;if(master)master.gain.value=m?0:0.55;var l=m?'Sonido: no':'Sonido: sí';Array.prototype.forEach.call(document.querySelectorAll('.js-snd'),function(b){b.textContent=l;});try{localStorage.setItem('ss_muted',m?'1':'0');}catch(e){}}

/* ---------- entrada: teclado, táctil y mando ---------- */
var KEYS_PREVENT={ArrowUp:1,ArrowDown:1,ArrowLeft:1,ArrowRight:1,Space:1,Tab:1};
var KEYDIR={ArrowUp:'u',ArrowDown:'d',ArrowLeft:'l',ArrowRight:'r',KeyW:'u',KeyS:'d',KeyA:'l',KeyD:'r'};
/* etiquetas por posición del botón (mapeo estándar): 0 abajo, 1 derecha, 2 izquierda, 3 arriba */
var PADLAB={
  xbox:{pass:'A',shoot:'X',lob:'B',thru:'Y',sup:'LT',sw:'LB',sprint:'RB / RT',pause:'Start'},
  ps:{pass:'✕',shoot:'□',lob:'○',thru:'△',sup:'L2',sw:'L1',sprint:'R1 / R2',pause:'Options'},
  nin:{pass:'B',shoot:'Y',lob:'A',thru:'X',sup:'ZL',sw:'L',sprint:'R / ZR',pause:'+'}
};
function padLab(){return PADLAB[gpad.fam]||PADLAB.xbox;}
function setHints(){ui.keyHint=ui.mode==='pad'?padLab().sup:ui.mode==='touch'?'SÚPER':'Q';}
/* El método activo es el último que se ha usado: cambia solo entre teclado, táctil y mando. */
function setMode(m){
  if(ui.mode===m)return;
  ui.mode=m;touch.on=(m==='touch');
  document.body.dataset.input=m;
  if(m!=='touch'){touch.dx=touch.dy=0;touch.sprint=touch.shoot=false;}
  setHints();
}
function skipHint(){
  return ui.mode==='touch'?'Toca cualquier botón para saltar':ui.mode==='pad'?'Pulsa '+padLab().pass+' para saltar':'Pulsa Q o Espacio para saltar';
}
function keyDown(e){
  var c=e.code;
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  setMode('kbd');
  var tg=e.target&&e.target.tagName;
  if(tg==='INPUT'||tg==='TEXTAREA'){if(c==='Escape'||c==='Enter'){e.preventDefault();e.target.blur();}return;}
  var root=navRoot();
  if(root){document.body.dataset.nav='1';if(menuKey(e,root))return;}
  if(scr==='play'&&KEYS_PREVENT[c])e.preventDefault();
  if(e.repeat)return;
  keys[c]=true;audioInit();
  if(scr!=='play')return;
  switch(c){
    case 'Space':case 'KeyJ':edge.a1p=true;break;
    case 'KeyK':edge.a2p=true;break;
    case 'KeyL':edge.a3p=true;break;
    case 'KeyI':edge.a4p=true;break;
    case 'KeyQ':case 'KeyU':edge.spp=true;break;
    case 'KeyE':case 'Tab':edge.swp=true;break;
    case 'KeyP':case 'Escape':togglePause();break;
    case 'KeyM':musicToggle();break;
    case 'KeyG':gfxToggle();break;
    case 'Enter':playContinue();break;
  }
}
function keyUp(e){keys[e.code]=false;}
/* teclas dentro de menús y ventanas: flechas/WASD mueven el foco, Intro/Espacio/J aceptan, Esc/Retroceso/K vuelven */
function menuKey(e,root){
  var c=e.code,d=KEYDIR[c];
  if(d){e.preventDefault();navMove(d);return true;}
  if(c==='Enter'||c==='Space'||c==='KeyJ'){
    if(e.repeat){e.preventDefault();return true;}
    var cur=document.activeElement;
    if(cur&&cur!==document.body&&root.contains(cur)&&(cur.tagName==='BUTTON'||cur.tagName==='A')){
      if(c==='KeyJ'){e.preventDefault();cur.click();}
      return true;
    }
    e.preventDefault();var m=navMain(root);if(m)m.click();return true;
  }
  if(c==='Escape'&&root.id==='o-pause')return false;
  if(c==='KeyP'&&root.id==='o-pause')return false;
  if(c==='Escape'||c==='Backspace'||c==='KeyK'){if(e.repeat)return true;e.preventDefault();navBack(root);return true;}
  if(c==='KeyM'){if(!e.repeat)musicToggle();return true;}
  if(c==='KeyG'){if(!e.repeat)gfxToggle();return true;}
  return false;
}
function getPad(){
  var pads=navigator.getGamepads?navigator.getGamepads():[],best=null,i;
  for(i=0;i<pads.length;i++){var p=pads[i];if(p&&p.connected&&(!best||(p.mapping==='standard'&&best.mapping!=='standard')))best=p;}
  return best;
}
function padFamily(id){
  id=(id||'').toLowerCase();
  if(/054c|dualshock|dualsense|playstation|ps4|ps5/.test(id))return 'ps';
  if(/057e|nintendo|switch|joy-con|pro controller/.test(id))return 'nin';
  return 'xbox';
}
function rumble(ms,strong,weak){
  if(ui.mode!=='pad')return;
  try{var g=getPad(),a=g&&g.vibrationActuator;
    if(a&&a.playEffect)a.playEffect('dual-rumble',{startDelay:0,duration:ms,strongMagnitude:strong,weakMagnitude:weak});}catch(er){}
}
function pollPad(dt){
  gpad.dx=gpad.dy=0;gpad.sprint=false;gpad.shoot=false;
  var g=getPad();
  if(!g)return;
  if(g.id!==gpad.id){gpad.id=g.id;gpad.fam=padFamily(g.id);setHints();}
  var B=function(n){return !!(g.buttons[n]&&g.buttons[n].pressed);};
  var P=gpad.prev,hit={},anyNew=false,n;
  for(n=0;n<17;n++){var now=B(n);hit[n]=now&&!P[n];if(hit[n])anyNew=true;P[n]=now;}
  var rx=g.axes[0]||0,ry=g.axes[1]||0,m=Math.hypot(rx,ry),woke=false;
  if(anyNew||m>0.6){if(ui.mode!=='pad'){setMode('pad');woke=true;audioInit();}}
  if(hit[8])musicToggle();
  var dz=0.2,ax=0,ay=0;
  if(m>dz){var kk=Math.min(1,(m-dz)/(1-dz))/m;ax=rx*kk;ay=ry*kk;}
  if(B(14))ax=-1;if(B(15))ax=1;if(B(12))ay=-1;if(B(13))ay=1;
  var root=navRoot();
  if(root){
    /* menús y ventanas: cruceta o palanca mueven el foco, A acepta, B vuelve */
    if(woke){
      document.body.dataset.nav='1';
      var ac=document.activeElement;if(!(ac&&ac!==document.body&&root.contains(ac)))navFocus(navStart(root));
      gpad.navDir=null;return;
    }
    var dir=B(12)?'u':B(13)?'d':B(14)?'l':B(15)?'r':null;
    if(!dir&&m>0.6)dir=Math.abs(rx)>Math.abs(ry)?(rx<0?'l':'r'):(ry<0?'u':'d');
    if(dir!==gpad.navDir){gpad.navDir=dir;gpad.navT=0.4;if(dir){document.body.dataset.nav='1';navMove(dir);}}
    else if(dir){gpad.navT-=dt;if(gpad.navT<=0){gpad.navT=0.12;navMove(dir);}}
    if(hit[0]){document.body.dataset.nav='1';navActivate(root);}
    else if(hit[1])navBack(root);
    else if(hit[9]){if(root.id==='o-pause')togglePause();else{var mn=navMain(root);if(mn)mn.click();}}
    return;
  }
  gpad.navDir=null;
  if(scr!=='play')return;
  gpad.dx=ax;gpad.dy=ay;
  gpad.sprint=B(5)||B(7);gpad.shoot=B(2);
  if(hit[0])edge.a1p=true;
  if(hit[2])edge.a2p=true;
  if(hit[1])edge.a3p=true;
  if(hit[3])edge.a4p=true;
  if(hit[6])edge.spp=true;
  if(hit[4])edge.swp=true;
  if(hit[9])togglePause();
}
function readInput(){
  var dx=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);
  var dy=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0);
  if(Math.abs(touch.dx)+Math.abs(touch.dy)>Math.abs(dx)+Math.abs(dy)){dx=touch.dx;dy=touch.dy;}
  if(Math.abs(gpad.dx)+Math.abs(gpad.dy)>Math.abs(dx)+Math.abs(dy)){dx=gpad.dx;dy=gpad.dy;}
  inp.dx=dx;inp.dy=dy;
  inp.sprint=!!(keys.ShiftLeft||keys.ShiftRight||touch.sprint||gpad.sprint);
  inp.a2=!!(keys.KeyK||touch.shoot||gpad.shoot);
  inp.a1p=edge.a1p;inp.a2p=edge.a2p;inp.a3p=edge.a3p;inp.a4p=edge.a4p;inp.spp=edge.spp;inp.swp=edge.swp;
}
function clearEdges(){edge.a1p=edge.a2p=edge.a3p=edge.a4p=edge.spp=edge.swp=false;}

/* ---------- mensajes ---------- */
function banner(text,sub,col,dur,opt){
  opt=opt||{};ui.banner={text:text,sub:sub,col:col||'#2fa4ff',col2:opt.col2,dur:dur||1.8,t:0,big:opt.big,y:opt.y,size:opt.size,w:opt.w};
}
function teamCol(t){return TEAMS[W.teamIdx[t]].c1;}
function handleEvents(){
  for(var i=0;i<W.ev.length;i++){
    var e=W.ev[i],b=W.ball;
    switch(e.k){
      case 'kick':sfx(e.kind==='clear'?'tackle':'kick',clamp(e.sp/700,0.4,1));if(e.sp>300)spawnDust(b.x,b.y,3);break;
      case 'shot':sfx('shot',0.7+e.power*0.5);break;
      case 'tackle':sfx('tackle');spawnDust(W.ball.x,W.ball.y,e.ok?8:4);break;
      case 'block':sfx('block');spawnBurst(b.x,b.y,8,'#ffffff',8,90);break;
      case 'save':sfx('save');if(e.big){sfx('superhit');cam.shake=9;spawnBurst(b.x,b.y,14,'#ffe27a',26,200);banner('¡PARADÓN!','',teamCol(e.team),1.3,{size:48});}
        else banner('¡PARADA!','',teamCol(e.team),0.9,{size:40,y:CH*0.26});break;
      case 'post':sfx('post');cam.shake=4;rumble(150,0.5,0.3);banner('¡AL PALO!','', '#ffb23c',1.1,{size:50});break;
      case 'wave':spawnRing(e.x,e.y,TEAMS[W.teamIdx[e.team]].acc);spawnBurst(e.x,e.y,8,TEAMS[W.teamIdx[e.team]].acc,30,240);sfx('superhit');cam.shake=8;rumble(380,0.9,0.5);break;
      case 'super':sfx('super');break;
      case 'gksuper':banner(e.name.toUpperCase(),'¡Supertécnica del portero!',teamCol(e.team),1.8,{size:58,big:true});sfx('superhit');break;
      case 'spiritfull':if(e.team===0){sfx('spirit');if(ui.hint<1)banner('¡ESPÍRITU AL MÁXIMO!','Pulsa '+ui.keyHint+' para tu supertécnica',teamCol(0),2.2,{size:44});}break;
      case 'goal':
        sfx('goal');musicStinger(e.team===0?'goal':'conc');cam.shake=10;ui.crowdGlow=1;rumble(e.team===0?600:260,e.team===0?0.9:0.4,e.team===0?0.7:0.3);
        var T=TEAMS[W.teamIdx[e.team]];
        banner(e.own?'¡GOL EN PROPIA!':'¡GOOOL!',(e.name?e.name+' · ':'')+T.name+" "+e.min+"'",T.c1,3.0,{big:true,size:64,col2:T.c3});
        spawnConfetti(b.x,b.y,[T.c1,T.c2,T.acc,'#ffffff']);
        if(e.sup)spawnBurst(b.x,b.y,10,TEAMS[W.teamIdx[e.team]].acc,60,300);
        break;
      case 'foul':sfx('whistle');banner('¡FALTA!',e.name+' derriba a '+e.vname,'#ff7a45',1.6,{size:50});break;
      case 'restart':
        var m={throw:'SAQUE DE BANDA',corner:'SAQUE DE ESQUINA',goalkick:'SAQUE DE PORTERÍA',freekick:'TIRO LIBRE',penalty:'¡PENALTI!',kickoff:null}[e.type];
        if(e.type==='penalty'){sfx('whistle');banner('¡PENALTI!','Mantén el disparo y suéltalo con calma',teamCol(e.team),2.2,{size:58,big:true});}
        else if(m){banner(m,TEAMS[W.teamIdx[e.team]].name,teamCol(e.team),1.3,{size:40,y:CH*0.26});}
        break;
      case 'timeup':banner('TIEMPO CUMPLIDO','',  '#9db4ff',1.2,{size:40,y:CH*0.26});break;
      case 'halftime':sfx('whistle');showHalf();break;
      case 'fulltime':sfx('whistle');setTimeout(showEnd,600);break;
    }
  }
  W.ev.length=0;
}

/* ---------- bucle ---------- */
function resize(){
  var st=$('stage'),r=st.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);
  var w=Math.max(320,Math.round(r.width*dpr)),h=Math.round(w*9/16);
  if(CV.width!==w||CV.height!==h){CV.width=w;CV.height=h;}
  if(typeof gl3Resize==='function')gl3Resize();
}
function frame(ts){
  requestAnimationFrame(frame);
  var dt=Math.min(0.05,(ts-lastT)/1000||0.016);lastT=ts;tt+=dt;
  CTX.setTransform(CV.width/CW,0,0,CV.width/CW,0,0);
  var where='input';
  try{
    pollPad(dt);
    if(!W||scr!=='play'){return;}
    where='step';
    if(!paused&&(W.state!=='half'&&W.state!=='full')){
      acc+=dt;var n=0;
      while(acc>=DT&&n<5){
        readInput();
        if(W.state==='replay'&&(inp.a1p||inp.a2p||inp.spp)){afterGoal(W);}
        step(W,inp);clearEdges();acc-=DT;n++;
        handleEvents();
      }
      if(acc>DT*5)acc=0;
    }else{clearEdges();handleEvents();}
    where='render';
    if(W)render(dt);
  }catch(e){gameError(e,where);}
}
function render(dt){
  var fr=W.state==='replay'&&W.rp?replayFrame(W):makeFrame(W);
  if(!fr)fr=makeFrame(W);
  var snap=snapCam;snapCam=false;
  var cine=W.state==='cine';
  cam.zoom+=((cine?1.1:1)-cam.zoom)*Math.min(1,dt*6);
  updateCam(fr,dt,snap||W.state==='dead'&&W.stateT<0.05);
  /* efectos continuos */
  if(fr.b.sup)spawnTrail(fr.b.sup,fr.b.x,fr.b.y,fr.b.z);
  for(var i=0;i<22;i++){var q=fr.ps[i];if(q.bu>0&&Math.random()<0.6)fxp({k:'dot',x:q.x,y:q.y,z:rnd(0,18),vx:rnd(-20,20),vy:rnd(-10,10),vz:rnd(10,40),life:.4,max:.4,col:TEAMS[W.teamIdx[W.players[i].team]].acc,size:rnd(3,6),rot:0});}
  if(cine&&W.cine){
    var c=W.cine,p=c.p;
    if(Math.random()<0.8)spawnBurst(p.x,p.y,rnd(2,20),(FXCOL[c.fx]||FXCOL.wind)[Math.floor(rnd(0,3))],2,60);
    if(c.t<0.05)cam.shake=3;
  }
  if(ui.crowdGlow>0)ui.crowdGlow=Math.max(0,ui.crowdGlow-dt*0.3);
  updateFx(dt);
  if(ui.banner){ui.banner.t+=dt;if(ui.banner.t>=ui.banner.dur)ui.banner=null;}
  /* ambiente de la afición */
  if(crowdG&&!muted){var dg=Math.min(W.ball.x,PL-W.ball.x),tgt=0.04+0.05*clamp(1-dg/350,0,1);crowdG.gain.value+=(tgt-crowdG.gain.value)*Math.min(1,dt*0.5);}
  var replay=W.state==='replay';
  if(touch.on&&supBtn)supBtn.classList.toggle('ready',W.spirit[0]>=100&&!replay);
  gfxScene(CTX,W,fr,tt,dt,ui,replay);
  if(replay){
    CTX.fillStyle='rgba(0,0,0,.18)';for(var yy=0;yy<CH;yy+=4)CTX.fillRect(0,yy,CW,1.5);
    CTX.fillStyle='rgba(8,10,24,.85)';rr(CTX,CW/2-170,24,340,46,10);CTX.fill();
    CTX.fillStyle='#ff4d6d';CTX.beginPath();CTX.arc(CW/2-138,47,7,0,6.3);CTX.fill();
    txt(CTX,'REPETICIÓN',CW/2-118,47,28,'#fff','left');
    txt(CTX,skipHint(),CW/2,CH-34,18,'#cfd8ff','center','600',3);
  }else if(cine){drawCine(CTX,W,tt);}
  else drawHUD(CTX,W,fr,ui,tt);
  if(!replay&&!cine&&W.state==='dead'&&ui.hint<1&&W.t<9){drawControlsHint(CTX);}
  drawBanner(CTX,ui,tt);
  if(paused){CTX.fillStyle='rgba(5,8,22,.55)';CTX.fillRect(0,0,CW,CH);}
}
function drawControlsHint(ctx){
  var l,L=padLab();
  if(ui.mode==='touch')l=['Joystick a la izquierda: mover   ·   CORRER: mantén para correr','PASE   ·   TIRO (mantén y suelta)   ·   GLOBO   ·   FILTRO   ·   CAMBIO','SÚPER se ilumina cuando el espíritu está lleno'];
  else if(ui.mode==='pad')l=['Mover: stick izq. / cruceta   ·   Correr: '+L.sprint+'   ·   Cambiar jugador: '+L.sw,
    'Pase: '+L.pass+'   ·   Disparo: '+L.shoot+' (mantén y suelta)   ·   Globo: '+L.lob+'   ·   Filtrado: '+L.thru,
    'Súper (espíritu lleno): '+L.sup+'   ·   Sin balón: '+L.pass+' entrada, '+L.shoot+' barrida   ·   Pausa: '+L.pause];
  else l=['Mover: WASD / flechas   ·   Correr: Shift   ·   Cambiar jugador: E','Pase: J / Espacio   ·   Disparo: K (mantén y suelta)   ·   Globo: L   ·   Filtrado: I','Supertécnica con el espíritu lleno: Q   ·   Sin balón: J = entrada, K = barrida'];
  var h=24+l.length*26,y=CH-h-172;
  ctx.fillStyle='rgba(8,10,24,.78)';rr(ctx,CW/2-480,y,960,h,12);ctx.fill();
  l.forEach(function(s,i){txt(ctx,s,CW/2,y+26+i*26,19,'#e6ecff','center','600');});
}

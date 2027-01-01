/* ===== ui 2: menús, copa, pausa, fin de partido, controles táctiles, arranque ===== */
var cup=null;
var SCREENS=['s-title','s-weekly','s-select','s-controls','s-cup','s-career','s-cnewm','s-cnewp','s-chub','s-cseason'];
function show(id){SCREENS.forEach(function(s){$(s).hidden=(s!==id);});}
function hideAll(){show('none');['o-pause','o-half','o-end','o-report'].forEach(function(s){$(s).hidden=true;});}
function go(name){
  sfx('ui');audioInit();musicScene('menu');
  if(name==='title'){scr='title';W=null;hideAll();show('s-title');document.body.dataset.scr='title';weeklyBadge();}
  else if(name==='weekly'){scr='weekly';W=null;hideAll();show('s-weekly');renderWeekly();document.body.dataset.scr='menu';}
  else if(name==='select'){scr='select';show('s-select');buildSelect();document.body.dataset.scr='menu';}
  else if(name==='controls'){scr='controls';show('s-controls');document.body.dataset.scr='menu';}
  else if(name==='cup'){scr='cup';show('s-cup');renderCup();document.body.dataset.scr='menu';}
  else if(name==='career'){scr='career';show('s-career');renderCareerMenu();document.body.dataset.scr='menu';}
  else if(name==='cnewm'){scr='cnewm';show('s-cnewm');enterNewM();document.body.dataset.scr='menu';}
  else if(name==='cnewp'){scr='cnewp';show('s-cnewp');enterNewP();document.body.dataset.scr='menu';}
  else if(name==='chub'){scr='chub';show('s-chub');renderHub();document.body.dataset.scr='menu';}
  else if(name==='cseason'){scr='cseason';show('s-cseason');renderSeason();document.body.dataset.scr='menu';}
  navAuto();updateInHint();
}
function kitSvg(T,sz){
  return '<svg width="'+sz+'" height="'+sz+'" viewBox="0 0 40 40" aria-hidden="true"><path d="M13 5l-9 5 4 9 4-2v18h16V17l4 2 4-9-9-5c-1 3-4 5-7 5s-6-2-7-5z" fill="'+T.c1+'" stroke="rgba(0,0,0,.5)" stroke-width="1.2"/><path d="M17 5c1 2 3 3 3 3s2-1 3-3" fill="none" stroke="'+T.c2+'" stroke-width="2"/><rect x="18.5" y="11" width="3" height="22" fill="'+T.c2+'" opacity=".85"/></svg>';
}
function bars(T){
  var k=[['VEL','spd'],['TIR','sht'],['PAS','pas'],['DEF','def'],['REG','dri']];
  return k.map(function(a){var v=Math.round(T.prof[a[1]]*100);return '<div class="stat"><span>'+a[0]+'</span><i><b style="width:'+v+'%;background:'+T.c1+'"></b></i><em>'+v+'</em></div>';}).join('');
}
function teamCard(i,group,sel,dis){
  var T=TEAMS[i];
  return '<button class="tcard'+(sel?' on':'')+'" data-g="'+group+'" data-i="'+i+'"'+(dis?' disabled':'')+' style="--tc:'+T.c1+';--tc2:'+T.c3+'">'+
    '<div class="tk">'+kitSvg(T,44)+'<div><strong>'+T.name+'</strong><small>'+T.style+' · '+T.form.split('').join('-')+'</small></div></div>'+
    '<div class="stats">'+bars(T)+'</div>'+
    '<div class="sup"><span>Supertécnica</span><b>'+T.sup+'</b></div></button>';
}
function seg(id,opts,val){
  return '<div class="seg" role="group" id="'+id+'">'+opts.map(function(o){return '<button type="button" data-v="'+o[0]+'" class="'+(String(o[0])===String(val)?'on':'')+'">'+o[1]+'</button>';}).join('')+'</div>';
}
function buildSelect(){
  var cupMode=cfg.mode==='cup';
  $('sel-title').textContent=cupMode?'Copa Supernova':'Partido rápido';
  $('sel-mine').innerHTML=[0,1,2,3].map(function(i){return teamCard(i,'home',i===cfg.home,false);}).join('');
  $('sel-rival-wrap').hidden=cupMode;
  $('sel-rival').innerHTML=[0,1,2,3].map(function(i){return teamCard(i,'away',i===cfg.away,i===cfg.home);}).join('');
  $('opt-diff').innerHTML=seg('seg-diff',DIFFS.map(function(d,i){return [i,d.n];}),cfg.diff);
  $('opt-half').innerHTML=seg('seg-half',[[60,'1 min'],[120,'2 min'],[180,'3 min']],cfg.half);
  $('opt-rep').innerHTML=seg('seg-rep',[[1,'Sí'],[0,'No']],cfg.replay?1:0);
  $('sel-hint').textContent=cupMode?'Juegas contra los otros tres equipos. Gana 3 puntos por victoria.':'Elige tu equipo y el rival.';
}
function selClick(e){
  var c=e.target.closest('.tcard'),sg=e.target.closest('.seg button'),q=null;
  if(c&&!c.disabled){
    var i=+c.dataset.i;q='.tcard[data-g="'+c.dataset.g+'"][data-i="'+i+'"]';
    if(c.dataset.g==='home'){cfg.home=i;if(cfg.away===i)cfg.away=(i+1)%4;}else cfg.away=i;
    sfx('ui');buildSelect();
  }else if(sg){
    var id=sg.parentNode.id,v=sg.dataset.v;q='#'+id+' button[data-v="'+v+'"]';
    if(id==='seg-diff')cfg.diff=+v;else if(id==='seg-half')cfg.half=+v;else if(id==='seg-rep')cfg.replay=v==='1';
    sfx('ui');buildSelect();
    try{localStorage.setItem('ss_cfg',JSON.stringify({diff:cfg.diff,half:cfg.half,replay:cfg.replay}));}catch(er){}
  }else return;
  if(q&&document.body.dataset.nav==='1'){var el=$('s-select').querySelector(q);if(el)navFocus(el);}
}

/* ---------- partido ---------- */
function startMatch(home,away,opt){
  audioInit();
  hideAll();scr='play';paused=false;document.body.dataset.scr='play';musicScene('match');$('btn-quit').textContent='Salir al menú';var tt=$('toast');if(tt){tt.hidden=true;clearTimeout(toastT);}
  W=newWorld(Object.assign({home:home,away:away,diff:cfg.diff,halfLen:cfg.half,auto:false,replay:cfg.replay},opt||{}));
  startKickoff(W,0);
  FXP.length=0;acc=0;snapCam=true;ui.hint=0;ui.banner=null;
  banner(TEAMS[home].short+' vs '+TEAMS[away].short,TEAMS[home].name+' · '+TEAMS[away].name,TEAMS[home].c1,2.6,{size:60,big:true,col2:TEAMS[away].c1});
  sfx('whistle');
}
function startQuick(){cfg.mode='quick';startMatch(cfg.home,cfg.away);}
function togglePause(){
  if(scr!=='play'||!W||W.state==='half'||W.state==='full')return;
  paused=!paused;$('o-pause').hidden=!paused;sfx('ui');if(paused)navAuto();
}
function playContinue(){
  if(!W)return;
  if(W.state==='half'){$('o-half').hidden=true;nextHalf(W);snapCam=true;banner('SEGUNDA PARTE','',teamCol(0),1.6,{size:56});sfx('whistle');}
  else if(W.state==='replay'){afterGoal(W);}
}
function showHalf(){
  var T0=TEAMS[W.teamIdx[0]],T1=TEAMS[W.teamIdx[1]];
  $('half-score').innerHTML='<span style="color:'+T0.c1+'">'+T0.short+'</span> '+W.score[0]+' – '+W.score[1]+' <span style="color:'+T1.c1+'">'+T1.short+'</span>';
  $('o-half').hidden=false;navAuto();
}
function statRow(label,a,b,pct){
  var tot=a+b,pa=tot?a/tot*100:50;
  return '<div class="srow"><b>'+(pct?Math.round(a)+'%':a)+'</b><div class="sbar"><i style="width:'+pa+'%"></i></div><b>'+(pct?Math.round(b)+'%':b)+'</b><span>'+label+'</span></div>';
}
function showEnd(){
  if(!W||W.state!=='full')return;
  var T0=TEAMS[W.teamIdx[0]],T1=TEAMS[W.teamIdx[1]],s=W.stats,r=W.score;
  var res=r[0]>r[1]?'¡VICTORIA!':r[0]<r[1]?'DERROTA':'EMPATE';
  musicEnd(r[0]>r[1]?'win':r[0]<r[1]?'lose':'draw');
  $('end-res').textContent=res;$('end-res').dataset.r=r[0]>r[1]?'w':r[0]<r[1]?'l':'d';
  $('end-score').innerHTML='<span style="color:'+T0.c1+'">'+T0.name+'</span><strong>'+r[0]+' – '+r[1]+'</strong><span style="color:'+T1.c1+'">'+T1.name+'</span>';
  var pt=s[0].poss+s[1].poss||1;
  $('end-stats').innerHTML=statRow('Posesión',s[0].poss/pt*100,s[1].poss/pt*100,true)+statRow('Disparos',s[0].shots,s[1].shots)+statRow('A puerta',s[0].sot,s[1].sot)+
    statRow('Pases completados',s[0].passOk,s[1].passOk)+statRow('Entradas ganadas',s[0].tackles,s[1].tackles)+statRow('Paradas',s[0].saves,s[1].saves)+statRow('Supertécnicas',s[0].supers,s[1].supers);
  $('end-goals').innerHTML=W.goals.length?W.goals.map(function(g){return '<li style="--c:'+TEAMS[W.teamIdx[g.team]].c1+'"><b>'+g.min+"'</b> "+esc(g.name)+(g.sup?' <em>supertécnica</em>':'')+'</li>';}).join(''):'<li class="none">Sin goles</li>';
  var inCup=cfg.mode==='cup'&&cup,inCar=cfg.mode==='career'&&car;
  $('btn-end-next').textContent=inCup?'Ver clasificación':'Revancha';$('btn-end-menu').textContent='Menú';
  if(inCar)careerEnd();else $('end-car').hidden=true;
  if(cfg.mode==='weekly')weeklyEnd();
  $('o-end').hidden=false;navAuto();
}
function endNext(){
  if(cfg.mode==='career'&&car){careerContinue();return;}
  $('o-end').hidden=true;
  if(cfg.mode==='weekly')startWeekly();
  else if(cfg.mode==='cup'&&cup){cupAfterMatch();go('cup');}
  else startMatch(cfg.home,cfg.away);
}

/* ---------- copa ---------- */
function simAuto(h,a){
  var w=newWorld({home:h,away:a,diff:1,halfLen:Math.min(cfg.half,90),auto:true,replay:false});
  startKickoff(w,0);var e=emptyInput(),n=0;
  while(n<90*2*60*4){step(w,e);n++;w.ev.length=0;if(w.state==='half')nextHalf(w);if(w.state==='full')break;}
  return w.score;
}
function newCup(){
  var me=cfg.home,others=[0,1,2,3].filter(function(i){return i!==me;});
  var b=others[0],c=others[1],d=others[2];
  cup={me:me,round:0,rounds:[[[me,b],[c,d]],[[me,c],[b,d]],[[me,d],[b,c]]],table:{},log:[],done:false,pending:null};
  [0,1,2,3].forEach(function(i){cup.table[i]={id:i,pj:0,g:0,e:0,p:0,gf:0,gc:0,pts:0};});
}
function cupRecord(h,a,gh,ga){
  var H=cup.table[h],A=cup.table[a];
  H.pj++;A.pj++;H.gf+=gh;H.gc+=ga;A.gf+=ga;A.gc+=gh;
  if(gh>ga){H.g++;A.p++;H.pts+=3;}else if(gh<ga){A.g++;H.p++;A.pts+=3;}else{H.e++;A.e++;H.pts++;A.pts++;}
  cup.log.push({r:cup.round,h:h,a:a,gh:gh,ga:ga});
}
function cupAfterMatch(){
  var fx=cup.rounds[cup.round],mine=fx[0],other=fx[1];
  cupRecord(mine[0],mine[1],W.score[0],W.score[1]);
  var sc=simAuto(other[0],other[1]);cupRecord(other[0],other[1],sc[0],sc[1]);
  cup.round++;if(cup.round>=3)cup.done=true;
}
function sortedTable(){
  return Object.keys(cup.table).map(function(k){return cup.table[k];}).sort(function(a,b){return b.pts-a.pts||(b.gf-b.gc)-(a.gf-a.gc)||b.gf-a.gf;});
}
function renderCup(){
  if(!cup)newCup();
  var tb=sortedTable(),rows=tb.map(function(r,i){var T=TEAMS[r.id];
    return '<tr class="'+(r.id===cup.me?'me':'')+'"><td>'+(i+1)+'</td><td><span class="dot" style="background:'+T.c1+'"></span>'+T.name+'</td><td>'+r.pj+'</td><td>'+r.g+'</td><td>'+r.e+'</td><td>'+r.p+'</td><td>'+(r.gf-r.gc>0?'+':'')+(r.gf-r.gc)+'</td><td><b>'+r.pts+'</b></td></tr>';}).join('');
  $('cup-table').innerHTML='<thead><tr><th>#</th><th>Equipo</th><th>PJ</th><th>G</th><th>E</th><th>P</th><th>DG</th><th>Pts</th></tr></thead><tbody>'+rows+'</tbody>';
  $('cup-log').innerHTML=cup.log.map(function(l){var H=TEAMS[l.h],A=TEAMS[l.a];return '<li><span>Jornada '+(l.r+1)+'</span> '+H.short+' <b>'+l.gh+' – '+l.ga+'</b> '+A.short+'</li>';}).join('')||'<li class="none">Aún no se ha jugado ninguna jornada.</li>';
  var nb=$('btn-cup-next');
  if(cup.done){
    var champ=tb[0].id,T=TEAMS[champ];
    $('cup-head').innerHTML=champ===cup.me?'<span class="trophy">🏆</span> ¡Campeón de la Copa Supernova!':'Copa terminada · campeón: '+T.name;
    nb.textContent='Nueva copa';
  }else{
    var fx=cup.rounds[cup.round][0];
    $('cup-head').innerHTML='Jornada '+(cup.round+1)+' de 3 · '+TEAMS[fx[0]].name+' vs '+TEAMS[fx[1]].name;
    nb.textContent='Jugar jornada '+(cup.round+1);
  }
}
function cupNext(){
  if(cup.done){cup=null;go('select');return;}
  var fx=cup.rounds[cup.round][0];
  cfg.mode='cup';startMatch(fx[0],fx[1]);
}

/* ---------- navegación de menús (teclado y mando) ---------- */
function navRoot(){
  var ids=['o-report','o-end','o-half','o-pause','s-title','s-weekly','s-select','s-controls','s-cup','s-career','s-cnewm','s-cnewp','s-chub','s-cseason'];
  for(var i=0;i<ids.length;i++){var el=$(ids[i]);if(el&&!el.hidden)return el;}
  return null;
}
function navItems(root){
  return Array.prototype.filter.call(root.querySelectorAll('button,a.btn,input,textarea'),function(b){return !b.disabled&&b.offsetParent!==null;});
}
function navMain(root){return root.querySelector('.btn.main:not([disabled])')||navItems(root)[0]||null;}
function navStart(root){
  if(root.id==='s-select'){var c=root.querySelector('#sel-mine .tcard.on');if(c)return c;}
  if(root.id==='s-title'&&ui.lastTitle){var lt=$(ui.lastTitle);if(lt&&lt.offsetParent!==null)return lt;}
  if(root.id==='s-cnewm'){var c2=root.querySelector('#cm-clubs .tcard.on');if(c2)return c2;}
  if(root.id==='s-cnewp')return navItems(root)[0]||navMain(root);
  return navMain(root);
}
function navFocus(el){
  if(!el)return;
  document.body.dataset.nav='1';
  try{el.focus({preventScroll:true});}catch(er){el.focus();}
  try{el.scrollIntoView({block:'nearest',inline:'nearest'});}catch(er){}
}
function navAuto(){var r=navRoot();if(r&&document.body.dataset.nav==='1')navFocus(navStart(r));}
function navMove(dir){
  var root=navRoot();if(!root)return;
  var items=navItems(root),cur=document.activeElement;
  if(!cur||items.indexOf(cur)<0){navFocus(navStart(root));sfx('ui');return;}
  var cr=cur.getBoundingClientRect(),cx=cr.left+cr.width/2,cy=cr.top+cr.height/2,best=null,bs=1e9;
  for(var i=0;i<items.length;i++){
    var el=items[i];if(el===cur)continue;
    var r=el.getBoundingClientRect(),dx=r.left+r.width/2-cx,dy=r.top+r.height/2-cy,prim,sec;
    /* distancia entre BORDES (no entre centros): con tarjetas anchas el centro engaña */
    var gx=Math.max(0,r.left-cr.right,cr.left-r.right),gy=Math.max(0,r.top-cr.bottom,cr.top-r.bottom);
    if(dir==='l'){if(r.left>=cr.left-3||dx>=-3)continue;prim=gx;sec=gy;}
    else if(dir==='r'){if(r.right<=cr.right+3||dx<=3)continue;prim=gx;sec=gy;}
    else if(dir==='u'){if(r.top>=cr.top-3||dy>=-3)continue;prim=gy;sec=gx;}
    else{if(r.bottom<=cr.bottom+3||dy<=3)continue;prim=gy;sec=gx;}
    var cen=(dir==='l'||dir==='r')?Math.abs(dy):Math.abs(dx);
    var sc=prim+sec*2.5+cen*0.05;if(sc<bs){bs=sc;best=el;}
  }
  if(!best&&(dir==='d'||dir==='u')){var ix=items.indexOf(cur);best=dir==='d'?items[ix+1]:items[ix-1];}
  /* en el título, abajo desde «Partido rápido» va a la primera tarjeta de modo, como cuando el menú era una lista */
  if(dir==='d'&&cur.id==='btn-quick'&&items.indexOf($('btn-weekly'))>=0)best=$('btn-weekly');
  if(best){navFocus(best);sfx('ui');}
}
function navActivate(root){
  var cur=document.activeElement;
  if(cur&&(cur.tagName==='INPUT'||cur.tagName==='TEXTAREA')&&root.contains(cur))return;
  if(cur&&cur!==document.body&&root.contains(cur)&&(cur.tagName==='BUTTON'||cur.tagName==='A'))cur.click();
  else{var m=navMain(root);if(m)m.click();}
}
function navBack(root){
  var id=root.id;
  if(id==='o-pause'){togglePause();return;}
  var map={'o-report':'btn-rep-close','s-weekly':'btn-wk-back','s-select':'btn-sel-back','s-controls':'btn-ctl-back','s-cup':'btn-cup-back','s-career':'btn-car-back','s-cnewm':'btn-cm-back','s-cnewp':'btn-cp-back','s-chub':'btn-ch-exit'};
  if(map[id]){var b=$(map[id]);if(b)b.click();}
}
var toastT=0;
function toast(msg){var t=$('toast');if(!t)return;t.textContent=msg;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(function(){t.hidden=true;},2600);}
function updateInHint(){
  var h=$('in-hint');if(!h)return;
  h.textContent='Juega con teclado, mando o pantalla táctil: el juego se adapta solo al que uses.'+(getPad()?' Mando detectado.':'');
}

/* ---------- táctil ---------- */
function setupTouch(){
  var stage=$('stage'),joy=$('joy'),knob=$('knob'),zone=$('joyzone'),jid=null,cx=0,cy=0,R=52;
  supBtn=document.querySelector('.tbtn[data-a="sup"]');
  function jset(e){var dx=e.clientX-cx,dy=e.clientY-cy,l=Math.hypot(dx,dy);if(l>R){dx=dx/l*R;dy=dy/l*R;}
    knob.style.transform='translate('+dx+'px,'+dy+'px)';touch.dx=dx/R;touch.dy=dy/R;if(Math.hypot(touch.dx,touch.dy)<0.12){touch.dx=touch.dy=0;}}
  /* joystick flotante: la base aparece donde apoyas el pulgar, en la mitad izquierda */
  zone.addEventListener('pointerdown',function(e){
    if(jid!==null)return;
    e.preventDefault();audioInit();jid=e.pointerId;
    try{zone.setPointerCapture(jid);}catch(er){}
    var sr=stage.getBoundingClientRect(),jw=joy.offsetWidth,m=jw/2+8;
    var px=clamp(e.clientX-sr.left,m,sr.width-m),py=clamp(e.clientY-sr.top,m,sr.height-m);
    joy.style.left=(px-jw/2)+'px';joy.style.top=(py-jw/2)+'px';joy.style.bottom='auto';
    cx=sr.left+px;cy=sr.top+py;jset(e);
  });
  zone.addEventListener('pointermove',function(e){if(e.pointerId===jid)jset(e);});
  function jend(e){if(e.pointerId!==jid)return;jid=null;touch.dx=touch.dy=0;knob.style.transform='translate(0,0)';joy.style.left=joy.style.top=joy.style.bottom='';}
  zone.addEventListener('pointerup',jend);zone.addEventListener('pointercancel',jend);
  document.querySelectorAll('.tbtn').forEach(function(b){
    var a=b.dataset.a;
    b.addEventListener('pointerdown',function(e){e.preventDefault();audioInit();
      try{b.setPointerCapture(e.pointerId);}catch(er){}
      b.classList.add('on');
      if(a==='shoot'){touch.shoot=true;edge.a2p=true;}else if(a==='pass')edge.a1p=true;else if(a==='lob')edge.a3p=true;else if(a==='thru')edge.a4p=true;
      else if(a==='sup')edge.spp=true;else if(a==='sw')edge.swp=true;else if(a==='sprint')touch.sprint=true;else if(a==='pause')togglePause();
      if(scr==='play'&&W&&(W.state==='replay'))afterGoal(W);});
    var up=function(){b.classList.remove('on');if(a==='shoot')touch.shoot=false;if(a==='sprint')touch.sprint=false;};
    b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);b.addEventListener('lostpointercapture',up);
  });
}
/* método de entrada: se adapta solo al último que se use */
function initInput(){
  var coarse=!!(window.matchMedia&&matchMedia('(pointer:coarse)').matches);
  setMode(coarse?'touch':'kbd');
  window.addEventListener('pointerdown',function(e){
    setMode(e.pointerType==='touch'||e.pointerType==='pen'?'touch':'kbd');
    document.body.dataset.nav='0';
  },true);
  window.addEventListener('gamepadconnected',function(e){
    gpad.id=e.gamepad.id;gpad.fam=padFamily(e.gamepad.id);setHints();
    toast('Mando conectado');updateInHint();
  });
  window.addEventListener('gamepaddisconnected',function(){
    if(getPad())return;
    toast('Mando desconectado');
    if(ui.mode==='pad')setMode(coarse?'touch':'kbd');
    if(scr==='play'&&W&&!paused&&!navRoot())togglePause();
    updateInHint();
  });
  document.addEventListener('visibilitychange',function(){if(document.hidden&&scr==='play'&&W&&!paused&&!navRoot())togglePause();});
  $('stage').addEventListener('contextmenu',function(e){if(scr==='play')e.preventDefault();});
}

/* ---------- arranque ---------- */
function init(){
  CV=$('cv');CTX=CV.getContext('2d');
  try{var sc=JSON.parse(localStorage.getItem('ss_cfg')||'null');
    if(sc){ /* solo valores que el juego ofrece; si no, se queda el de serie */
      if([0,1,2,3].indexOf(sc.diff)>=0)cfg.diff=sc.diff;
      if([60,120,180].indexOf(sc.half)>=0)cfg.half=sc.half;
      if(typeof sc.replay==='boolean')cfg.replay=sc.replay;
    }
    muted=localStorage.getItem('ss_muted')==='1';}catch(e){}
  setMuted(muted);musicLoadPrefs();gfxLoadPrefs();
  window.addEventListener('resize',resize);resize();
  window.addEventListener('keydown',keyDown);window.addEventListener('keyup',keyUp);
  window.addEventListener('blur',function(){keys={};if(scr==='play'&&W&&!paused&&W.state!=='half'&&W.state!=='full')togglePause();});
  $('s-select').addEventListener('click',selClick);
  $('btn-quick').onclick=function(){cfg.mode='quick';go('select');};
  $('btn-cup').onclick=function(){cfg.mode='cup';cup=null;go('select');};
  $('btn-controls').onclick=function(){go('controls');};
  $('btn-sel-back').onclick=function(){go('title');};
  $('btn-ctl-back').onclick=function(){go('title');};
  $('btn-sel-go').onclick=function(){if(cfg.mode==='cup'){newCup();go('cup');}else startQuick();};
  $('btn-cup-next').onclick=cupNext;
  $('btn-cup-back').onclick=function(){cup=null;go('title');};
  $('btn-resume').onclick=togglePause;
  $('btn-quit').onclick=function(){if(cfg.mode==='career'&&car&&W&&scr==='play'){careerAbandon();return;}paused=false;go('title');};
  Array.prototype.forEach.call(document.querySelectorAll('.js-snd'),function(b){b.onclick=function(){setMuted(!muted);audioInit();};});
  Array.prototype.forEach.call(document.querySelectorAll('.js-mus'),function(b){b.onclick=function(){audioInit();musicSetOn(!MUS.on);};});
  Array.prototype.forEach.call(document.querySelectorAll('.js-gfx'),function(b){b.onclick=function(){gfxToggle();};});
  $('btn-half-go').onclick=playContinue;
  $('btn-end-next').onclick=endNext;
  $('btn-end-menu').onclick=function(){if(cfg.mode==='career'&&car){careerExit();return;}$('o-end').hidden=true;if(cfg.mode==='cup'&&cup){cupAfterMatch();go('cup');}else if(cfg.mode==='weekly')go('weekly');else go('title');};
  $('s-title').addEventListener('click',function(e){var tb=e.target.closest('button');if(tb&&tb.id!=='btn-mute'&&tb.id!=='btn-music'&&tb.id!=='btn-gfx')ui.lastTitle=tb.id;},true);
  setupTouch();initInput();careerInit();extrasInit();
  go('title');
  if(document.fonts&&document.fonts.load){try{document.fonts.load('700 20px Rajdhani');}catch(e){}}
  requestAnimationFrame(function(ts){lastT=ts;frame(ts);});
}
window.addEventListener('DOMContentLoaded',init);

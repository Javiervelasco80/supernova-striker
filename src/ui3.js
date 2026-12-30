/* ===== ui 3: carrera (menú, creación, panel, partidos, temporada y guardado) ===== */
var car=null,carFx=null,carRep=null,carSimF=false,saveWarned=false;
var cst={tab:'inicio',bk:false,del:false,imp:false,ow:false,pick:null};
var cm={name:'',club:0,diff:1,half:120};
var cp={name:'',pos:'FWD',arch:'fin',num:9,sup:'Estrella Fugaz',skin:'#e8b88a',hair:'#c49a55',hs:1,alloc:{},club:0,diff:1,half:120};
var HAIRS=['#17120f','#3b2618','#6b4226','#c49a55','#d3b273','#9a4a22','#8a5a2e','#b9b7b4'];
var SUPNAMES=['Estrella Fugaz','Meteoro Solar','Rayo Carmesí','Nova Eclipse','Tormenta Zafiro','Cometa Alba','Espiral Lunar','Trueno Ámbar'];
var FLAB={'433':'4-3-3','442':'4-4-2','352':'3-5-2','4231':'4-2-3-1'};
var TABS_M=[['inicio','Inicio'],['plantilla','Plantilla'],['tacticas','Tácticas'],['mercado','Mercado'],['liga','Liga'],['historial','Historial']];
var TABS_P=[['inicio','Inicio'],['atributos','Atributos'],['liga','Liga'],['historial','Historial']];
var BASE_C={kind:'x',boost:[0,0,0,0],ramp:0,club:0};
var GATES=[55,38,20,0];

/* ---------- utilidades ---------- */
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function cleanName(s,max){
  s=String(s||'');
  try{s=s.replace(/[^\p{L}\p{N} .'-]/gu,'');}catch(e){s=s.replace(/[^A-Za-z0-9 .'-]/g,'');}
  return s.replace(/\s+/g,' ').trim().slice(0,max);
}
function fm(v){return (Math.round((+v||0)*10)/10).toString().replace('.',',')+' M€';}
function num1(v){return (Math.round((+v||0)*10)/10).toString().replace('.',',');}
function num1f(v){return (Math.round((+v||0)*10)/10).toFixed(1).replace('.',',');}
function pctOf(v,max){return Math.round(clamp((+v||0)/max,0,1)*100);}
function bar(v,max,cls){return '<i class="bar '+(cls||'')+'"><b style="width:'+pctOf(v,max)+'%"></b></i>';}
function randName(){return genName(usedNames(null));}
function carSaveNow(){
  if(!car)return;
  if(!carSave(car)&&!saveWarned){saveWarned=true;toast('Este navegador no deja guardar. Usa «Copia de seguridad».');}
}
function posNow(C){var t=carSorted(C),i;for(i=0;i<t.length;i++)if(t[i].id===C.club)return i+1;return 4;}
function phaseText(C){return C.phase==='league'?'Jornada '+Math.min(6,C.md+1)+' de 6':C.phase==='final'?'Final de Copa':'Terminada';}
function findBy(list,id){for(var i=0;i<list.length;i++)if(list[i].id===id)return list[i];return null;}
function drawFaceTo(cv,H,ti){
  if(!cv)return;
  var T=TEAMS[ti],ctx=cv.getContext('2d');
  ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,140,130);
  drawFace(ctx,{skin:H.skin||'#e8b88a',hair:H.hair||'#222',hairStyle:H.hs||0,star:true},70,58,30,T.acc,0,{sh:T.c1,st:T.c2});
}

/* ---------- menú de carrera ---------- */
function renderCareerMenu(){
  var sv=carLoad(),el=$('car-cont');
  $('car-sub').textContent=sv?'Tienes una carrera guardada. Si empiezas otra la sustituye, y se guarda una copia.':
    carExists()?'Hay una carrera guardada que no se puede leer. Si creas otra, la dañada se guarda aparte en este navegador.':'Elige cómo quieres vivir el fútbol Supernova.';
  if(sv){
    var T=TEAMS[sv.club],who=sv.kind==='manager'?'Mánager '+(sv.mgr&&sv.mgr.name||''):(sv.hero.name||'')+' · '+POSN[sv.hero.pos];
    el.innerHTML='<div class="cpanel hl"><div class="tk">'+kitSvg(T,40)+'<div><strong>'+esc(who)+'</strong><small>'+esc(T.name)+' · Temporada '+(+sv.season||1)+'</small></div></div>'+
      '<div class="row"><button class="btn main" type="button" data-act="cont">Continuar carrera</button><button class="btn sm" type="button" data-act="del">'+(cst.del?'Pulsa otra vez para borrarla':'Borrar')+'</button></div></div>';
  }else el.innerHTML='';
  $('car-bk').hidden=!cst.bk;
  $('car-imp').textContent=cst.imp?'Pulsa otra vez para sustituir tu carrera':'Cargar código';
  $('car-undo').hidden=!carBackupLoad();
}
function clickCareer(el,d){
  var a=d.act;
  if(a==='back'){go('title');return;}
  if(a==='newm'){go('cnewm');return;}
  if(a==='newp'){go('cnewp');return;}
  if(a==='cont'){
    var C=carLoad();if(!C){toast('No se pudo leer la carrera guardada.');renderCareerMenu();return;}
    car=C;cst.tab='inicio';go(C.fired||C.phase==='done'?'cseason':'chub');return;
  }
  if(a==='del'){
    if(!cst.del){cst.del=true;sfx('ui');renderCareerMenu();return;}
    cst.del=false;carClear();car=null;toast('Carrera borrada');renderCareerMenu();return;
  }
  if(a==='bk-toggle'){cst.bk=!cst.bk;cst.imp=false;sfx('ui');renderCareerMenu();if(cst.bk){var t=$('car-code');if(t&&document.body.dataset.nav!=='1')try{t.focus({preventScroll:true});}catch(er){}}return;}
  if(a==='bk-exp'){
    var cur=car||carLoad();
    if(!cur){toast('Aún no tienes ninguna carrera que copiar.');return;}
    var code=carExport(cur),box=$('car-code');box.value=code;
    try{box.focus({preventScroll:true});box.select();}catch(er){}
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(code).then(function(){toast('Código copiado');},function(){toast('Código listo: cópialo con Ctrl+C');});}
    else toast('Código listo: cópialo con Ctrl+C');
    return;
  }
  if(a==='bk-imp'){
    var imp=carImport($('car-code').value);
    if(!imp){cst.imp=false;toast('Ese código no es válido.');renderCareerMenu();return;}
    if(!cst.imp&&carExists()){cst.imp=true;sfx('ui');renderCareerMenu();return;}
    cst.imp=false;if(!carBackup()){toast(CAR_NOCOPY);renderCareerMenu();return;}
    car=imp;carSaveNow();cst.tab='inicio';cst.bk=false;toast('Carrera cargada');go(imp.fired||imp.phase==='done'?'cseason':'chub');return;
  }
  if(a==='bk-undo'){
    cst.imp=false;
    if(!carRestore()){toast('No hay una carrera anterior que recuperar.');return;}
    car=null;sfx('ui');toast('Carrera anterior recuperada');renderCareerMenu();return;
  }
}

/* ---------- sustituir la carrera guardada ---------- */
var CAR_NOCOPY='No se pudo copiar tu carrera. Bórrala en el menú de carrera antes de empezar otra.';
function owReset(screen,act){cst.ow=false;$(screen).querySelector('[data-act="'+act+'"]').textContent='Empezar carrera';}
/* crear una carrera pisa la guardada: se pide pulsar dos veces y antes se guarda una copia */
function owConfirm(el){
  if(!carExists())return true;
  if(!cst.ow){cst.ow=true;el.textContent='Pulsa otra vez para sustituir tu carrera';sfx('ui');return false;}
  cst.ow=false;el.textContent='Empezar carrera';
  if(carBackup())return true;
  toast(CAR_NOCOPY);return false;
}

/* ---------- crear mánager ---------- */
function enterNewM(){
  owReset('s-cnewm','mgo');
  cm.name=randName().slice(0,16);cm.club=0;cm.diff=cfg.diff;cm.half=cfg.half;
  $('cm-name').value=cm.name;renderNewM();
}
function renderNewM(){
  $('cm-clubs').innerHTML=[0,1,2,3].map(function(i){return teamCard(i,'cclub',i===cm.club,false);}).join('');
  $('cm-diff').innerHTML=seg('seg-cm-diff',DIFFS.map(function(d,i){return [i,d.n];}),cm.diff);
  $('cm-half').innerHTML=seg('seg-cm-half',[[60,'1 min'],[120,'2 min'],[180,'3 min']],cm.half);
  var rk=carRanks(BASE_C)[cm.club],pts=[12,9,7,5][rk];
  $('cm-hint').textContent=TEAMS[cm.club].name+': '+(rk+1)+'.º por nivel de plantilla. Objetivo de la directiva: sumar '+pts+' puntos en la liga.';
}
function clickNewM(el,d){
  var a=d.act,id=el.parentNode&&el.parentNode.id;
  if(a==='back'){go('career');return;}
  if(a==='rname'){cm.name=randName().slice(0,16);$('cm-name').value=cm.name;sfx('ui');return;}
  if(a==='mgo'){
    if(!owConfirm(el))return;
    var nm=cleanName($('cm-name').value,16)||'Mánager';
    car=carNewManager(nm,cm.club,cm.diff,cm.half);cst.tab='inicio';carSaveNow();go('chub');toast('Carrera creada: '+TEAMS[car.club].name);return;
  }
  if(d.g==='cclub'){cm.club=+d.i;}
  else if(id==='seg-cm-diff'){cm.diff=+d.v;}
  else if(id==='seg-cm-half'){cm.half=+d.v;}
  else return;
  sfx('ui');renderNewM();
}

/* ---------- crear jugador ---------- */
function cpAttrs(){return carHeroAttrs(cp.pos,cp.arch,cp.alloc);}
function cpLeft(){var s=0;AK.forEach(function(k){s+=cp.alloc[k]||0;});return 8-s;}
function enterNewP(){
  owReset('s-cnewp','pgo');
  cp.name=randName().slice(0,16);cp.sup=SUPNAMES[Math.floor(Math.random()*SUPNAMES.length)];
  cp.pos='FWD';cp.arch='fin';cp.num=9;cp.alloc={};cp.skin=SKINS[1];cp.hair=HAIRS[3];cp.hs=1;cp.club=0;cp.diff=cfg.diff;cp.half=cfg.half;
  $('cp-name').value=cp.name;$('cp-sup').value=cp.sup;renderNewP();
}
function renderNewP(){
  $('cp-skin').innerHTML=SKINS.map(function(c,i){return '<button type="button" class="sw'+(c===cp.skin?' on':'')+'" data-act="skin" data-k="'+i+'" style="background:'+c+'" aria-label="Piel '+(i+1)+'"></button>';}).join('');
  $('cp-hair').innerHTML=HAIRS.map(function(c,i){return '<button type="button" class="sw'+(c===cp.hair?' on':'')+'" data-act="hair" data-k="'+i+'" style="background:'+c+'" aria-label="Pelo '+(i+1)+'"></button>';}).join('');
  $('cp-hs').innerHTML=seg('seg-cp-hs',[[0,'A'],[1,'B'],[2,'C'],[3,'D']],cp.hs);
  $('cp-pos').innerHTML=seg('seg-cp-pos',[['FWD','Delantero'],['MID','Medio'],['DEF','Defensa']],cp.pos);
  $('cp-num').innerHTML=seg('seg-cp-num',[[7,'7'],[9,'9'],[10,'10'],[11,'11']],cp.num);
  $('cp-arch').innerHTML=ARCH.map(function(a){
    var b=Object.keys(a.b).map(function(k){return '+'+a.b[k]+' '+ALAB[k].slice(0,3).toLowerCase();}).join(' · ');
    return '<button type="button" class="ocard'+(a.id===cp.arch?' on':'')+'" data-act="arch" data-k="'+a.id+'"><strong>'+a.n+'</strong><span>'+a.d+'</span><span>'+b+'</span></button>';
  }).join('');
  var at=cpAttrs(),left=cpLeft(),ov=ovrOf(cp.pos,heroSt({a:at}));
  $('cp-pts').textContent=(left===1?'1 punto libre':left+' puntos libres')+' · Media '+ov;
  $('cp-attrs').innerHTML=AK.map(function(k){
    return '<div class="arow"><span>'+ALAB[k]+'</span>'+bar(at[k],99)+'<em>'+at[k]+'</em>'+
      '<button type="button" class="mini" data-act="a-" data-k="'+k+'"'+((cp.alloc[k]||0)<=0?' disabled':'')+' aria-label="Bajar '+ALAB[k]+'">−</button>'+
      '<button type="button" class="mini" data-act="a+" data-k="'+k+'"'+(left<=0||at[k]>=99||(cp.alloc[k]||0)>=8?' disabled':'')+' aria-label="Subir '+ALAB[k]+'">+</button></div>';
  }).join('');
  $('cp-clubs').innerHTML=[0,1,2,3].map(function(i){return teamCard(i,'pclub',i===cp.club,false);}).join('');
  $('cp-diff').innerHTML=seg('seg-cp-diff',DIFFS.map(function(d,i){return [i,d.n];}),cp.diff);
  $('cp-half').innerHTML=seg('seg-cp-half',[[60,'1 min'],[120,'2 min'],[180,'3 min']],cp.half);
  $('cp-hint').textContent='Jugarás en '+TEAMS[cp.club].name+'. Controlas solo a tu jugador; el resto del equipo lo mueve la IA.'+(left>0?(left===1?' Aún te queda 1 punto por repartir.':' Aún te quedan '+left+' puntos por repartir.'):'');
  drawFaceTo($('cp-face'),{skin:cp.skin,hair:cp.hair,hs:cp.hs},cp.club);
}
function clickNewP(el,d){
  var a=d.act,id=el.parentNode&&el.parentNode.id;
  if(a==='back'){go('career');return;}
  if(a==='rname'){cp.name=randName().slice(0,16);$('cp-name').value=cp.name;sfx('ui');return;}
  if(a==='rsup'){cp.sup=SUPNAMES[Math.floor(Math.random()*SUPNAMES.length)];$('cp-sup').value=cp.sup;sfx('ui');return;}
  if(a==='pgo'){
    if(!owConfirm(el))return;
    var nm=cleanName($('cp-name').value,16)||'Novato',sp=cleanName($('cp-sup').value,22)||'Estrella Fugaz';
    car=carNewPlayer({name:nm,pos:cp.pos,arch:cp.arch,num:cp.num,sup:sp,skin:cp.skin,hair:cp.hair,hs:cp.hs,alloc:cp.alloc},cp.club,cp.diff,cp.half);
    cst.tab='inicio';carSaveNow();go('chub');toast('Carrera creada: '+nm);return;
  }
  if(a==='skin'){cp.skin=SKINS[+d.k];}
  else if(a==='hair'){cp.hair=HAIRS[+d.k];}
  else if(a==='arch'){cp.arch=d.k;}
  else if(a==='a+'){if(cpLeft()<=0||(cp.alloc[d.k]||0)>=8)return;cp.alloc[d.k]=(cp.alloc[d.k]||0)+1;}
  else if(a==='a-'){if((cp.alloc[d.k]||0)<=0)return;cp.alloc[d.k]--;}
  else if(d.g==='pclub'){cp.club=+d.i;}
  else if(id==='seg-cp-hs'){cp.hs=+d.v;}
  else if(id==='seg-cp-pos'){cp.pos=d.v;}
  else if(id==='seg-cp-num'){cp.num=+d.v;}
  else if(id==='seg-cp-diff'){cp.diff=+d.v;}
  else if(id==='seg-cp-half'){cp.half=+d.v;}
  else return;
  sfx('ui');renderNewP();
}

/* ---------- panel de la carrera ---------- */
function hubHead(C,T){
  var mgr=C.kind==='manager',st;
  if(mgr)st=[['Presupuesto',fm(C.money)],['Confianza',C.conf+'%'],['Puesto',posNow(C)+'.º']];
  else{var H=C.hero;st=[['Nivel',H.lvl],['Media',carHeroOvr(H)],['Reputación',H.rep]];}
  st.push(['Fase',phaseText(C)]);
  return '<div class="tk">'+kitSvg(T,44)+'<div><strong>'+esc(T.name)+'</strong><small>'+(mgr?'Mánager '+esc(C.mgr.name):esc(C.hero.name)+' · '+POSN[C.hero.pos])+' · Temporada '+C.season+'</small></div></div>'+
    '<div class="cstat">'+st.map(function(s){return '<div><b>'+esc(s[1])+'</b><span>'+s[0]+'</span></div>';}).join('')+'</div>';
}
function renderHub(){
  var C=car;if(!C){go('career');return;}
  if(C.phase==='final'&&!carNext(C)){carFinalSim(C,null);carSaveNow();}
  var T=TEAMS[C.club],nx=carNext(C),tabs=C.kind==='manager'?TABS_M:TABS_P;
  if(!tabs.some(function(t){return t[0]===cst.tab;}))cst.tab='inicio';
  $('ch-head').style.setProperty('--tc',T.c1);
  $('ch-head').innerHTML=hubHead(C,T);
  var pl=$('btn-ch-play'),sm=$('btn-ch-sim');
  if(C.phase==='done'||!nx){pl.textContent='Resumen de temporada';pl.dataset.act='season';sm.hidden=true;}
  else{pl.textContent=nx.fin?'Jugar la final':'Jugar partido';pl.dataset.act='play';sm.hidden=false;sm.textContent=nx.fin?'Simular la final':'Simular';}
  $('ch-tabs').innerHTML=tabs.map(function(t){return '<button type="button" data-act="tab" data-k="'+t[0]+'" class="'+(t[0]===cst.tab?'on':'')+'">'+t[1]+'</button>';}).join('');
  var b;
  if(C.kind==='manager')b={inicio:mInicio,plantilla:mPlantilla,tacticas:mTacticas,mercado:mMercado,liga:tLiga,historial:tHistorial}[cst.tab](C);
  else b={inicio:pInicio,atributos:pAtributos,liga:tLiga,historial:tHistorial}[cst.tab](C);
  $('ch-body').innerHTML=b;
  var cvs=$('ch-body').querySelectorAll('canvas[data-face]');
  for(var i=0;i<cvs.length;i++)drawFaceTo(cvs[i],C.hero,C.club);
}
function nextPanel(C){
  var nx=carNext(C);
  if(!nx)return '<div class="cpanel"><h3>Próximo partido</h3><p>La temporada ha terminado. Abre el resumen para continuar.</p></div>';
  var A=TEAMS[C.club],B=TEAMS[nx.opp],oa=carClubOvr(C,C.club),ob=carClubOvr(C,nx.opp);
  return '<div class="cpanel"><h3>'+(nx.fin?'Final de la Copa Supernova':'Jornada '+(nx.md+1)+' de 6')+'</h3>'+
    '<div class="vs">'+kitSvg(A,30)+'<span>'+A.short+'</span><b>VS</b><span>'+B.short+'</span>'+kitSvg(B,30)+'</div>'+
    '<div class="crow"><span>Rival</span><b>'+esc(B.name)+'</b></div>'+
    '<div class="crow"><span>Estilo rival</span><b>'+esc(B.style)+'</b></div>'+
    '<div class="crow"><span>Nivel · tuyo / rival</span><b>'+Math.round(oa)+' / '+Math.round(ob)+'</b></div>'+
    '<small>'+(nx.home?'Juegas en casa.':'Juegas fuera.')+' Supertécnica rival: '+esc(B.sup)+'.</small></div>';
}
function lastResults(C,n){
  var L=C.log.filter(function(l){return l.h===C.club||l.a===C.club;}).slice(-n).reverse();
  if(!L.length)return '<p>Aún no has jugado ningún partido esta temporada.</p>';
  return '<ul class="log">'+L.map(function(l){
    var H=TEAMS[l.h],A=TEAMS[l.a],mine=l.h===C.club?l.gh:l.ga,opp=l.h===C.club?l.ga:l.gh;
    var r=mine>opp?'<span class="pill ok">V</span>':mine<opp?'<span class="pill no">D</span>':'<span class="pill">E</span>';
    return '<li>'+r+' <span>J'+(l.md+1)+'</span> '+H.short+' <b>'+l.gh+' – '+l.ga+'</b> '+A.short+'</li>';
  }).join('')+'</ul>';
}
function mInicio(C){
  var row=C.table[C.club],need=C.obj.pts,ok=row.pts>=need,tr=TRAINS[C.train];
  return '<div class="cgrid">'+nextPanel(C)+
    '<div class="cpanel"><h3>Directiva</h3><p>'+esc(C.obj.text)+'.</p>'+
    '<div class="crow"><span>Puntos</span><b>'+row.pts+' / '+need+'</b></div>'+bar(row.pts,need,ok?'good':'')+
    '<div class="crow"><span>Confianza</span><b>'+C.conf+'%</b></div>'+bar(C.conf,100,C.conf<30?'':'gold')+
    '<small>Si la confianza llega a 0 te despiden. Ganar la sube; perder la baja.</small></div>'+
    '<div class="cpanel"><h3>Tu temporada</h3>'+
    '<div class="crow"><span>Balance</span><b>'+C.rec.w+' V · '+C.rec.d+' E · '+C.rec.l+' D</b></div>'+
    '<div class="crow"><span>Goles</span><b>'+C.rec.gf+' a favor · '+C.rec.ga+' en contra</b></div>'+
    '<div class="crow"><span>Formación</span><b>'+FLAB[C.form]+' · '+esc(TACS[C.tac].n)+'</b></div>'+
    '<div class="crow"><span>Entrenamiento</span><b>'+esc(tr.n)+'</b></div>'+
    '<div class="crow"><span>Plantilla</span><b>'+C.pool.length+' jugadores</b></div></div>'+
    '<div class="cpanel"><h3>Últimos resultados</h3>'+lastResults(C,4)+'</div></div>';
}
function fitCls(f){return f>=70?'good':f>=40?'gold':'';}
function mPlantilla(C){
  var x=pickXI(C.pool,C.form),inxi={},order={GK:0,DEF:1,MID:2,FWD:3},PL_={0:'Auto',1:'Titular','-1':'Descanso'};
  x.xi.forEach(function(p){inxi[p.id]=1;});
  var list=C.pool.slice().sort(function(a,b){return order[a.pos]-order[b.pos]||ovrOf(b.pos,b.st)-ovrOf(a.pos,a.st);});
  var h='<div class="cpanel"><div class="prow head"><span>#</span><span>Jugador</span><span>Pos</span><span class="hid">Edad</span><span>Media</span><span class="hid">Forma</span><span class="hid">G/A</span><span>Rol</span><span></span></div>';
  list.forEach(function(p){
    h+='<div class="prow"><span>'+p.num+'</span><span class="nm">'+esc(p.name)+(inxi[p.id]?' <span class="pill gold">XI</span>':'')+'</span><span>'+POSS[p.pos]+'</span><span class="hid">'+p.age+'</span><span>'+ovrOf(p.pos,p.st)+'</span>'+
      '<span class="hid">'+bar(p.fit,100,fitCls(p.fit))+'</span><span class="hid">'+p.g+'/'+p.a+'</span>'+
      '<span><button type="button" class="mini" data-act="pin" data-k="'+p.id+'">'+PL_[p.pin||0]+'</button></span>'+
      '<span><button type="button" class="mini" data-act="sell" data-k="'+p.id+'">Vender '+num1(carSellValue(p))+'</button></span></div>';
  });
  return h+'<small>Plantilla '+C.pool.length+'/18. «Titular» obliga a que juegue; «Descanso» lo deja fuera del once. La forma baja al jugar y se recupera en el banquillo.</small></div>';
}
function pitchSvg(C,x){
  var F=FORMS[C.form],RC={GK:'#ffd23f',DEF:'#35c8ff',MID:'#35e08a',FWD:'#ff4d6d'};
  var s='<svg class="pitch" viewBox="0 0 300 190" role="img" aria-label="Alineación"><g fill="none" stroke="rgba(255,255,255,.28)" stroke-width="1.5"><rect x="6" y="6" width="288" height="178"/><line x1="150" y1="6" x2="150" y2="184"/><circle cx="150" cy="95" r="24"/><rect x="6" y="52" width="38" height="86"/><rect x="256" y="52" width="38" height="86"/></g>';
  F.forEach(function(f,i){
    var sl=x.slots[i],p=sl&&sl.p;if(!p)return;
    var cx=26+f[0]/.78*246,cy=20+f[1]*150,oop=!!x.oop[p.id],nm=p.name.split(' ').pop().slice(0,9);
    s+='<circle cx="'+cx.toFixed(1)+'" cy="'+cy.toFixed(1)+'" r="10.5" fill="'+RC[f[2]]+'" stroke="'+(oop?'#ff4d6d':'#06101f')+'" stroke-width="'+(oop?3:1.5)+'"/>'+
      '<text x="'+cx.toFixed(1)+'" y="'+(cy+3.4).toFixed(1)+'" text-anchor="middle" font-size="10" font-weight="700" fill="#06101f" font-family="Rajdhani,sans-serif">'+p.num+'</text>'+
      '<text x="'+cx.toFixed(1)+'" y="'+(cy+22).toFixed(1)+'" text-anchor="middle" font-size="9" font-weight="700" fill="#ffffff" font-family="Rajdhani,sans-serif">'+esc(nm)+'</text>';
  });
  return s+'</svg>';
}
function mTacticas(C){
  var x=pickXI(C.pool,C.form),n=0,avg=0,k;
  x.xi.forEach(function(p){avg+=ovrOf(p.pos,p.st);n++;});avg=n?avg/n:0;
  var oop=Object.keys(x.oop).length;
  return '<div class="cgrid"><div class="cpanel"><h3>Formación</h3>'+seg('seg-form',Object.keys(FLAB).map(function(f){return [f,FLAB[f]];}),C.form)+pitchSvg(C,x)+
    '<div class="crow"><span>Media del once</span><b>'+Math.round(avg)+'</b></div>'+(oop?'<small>'+oop+' jugador'+(oop>1?'es':'')+' fuera de posición (borde rojo): rinden menos.</small>':'<small>Once elegido por media y forma física, respetando tus «Titular» y «Descanso».</small>')+'</div>'+
    '<div class="cpanel"><h3>Estilo de juego</h3><div class="ocards">'+Object.keys(TACS).map(function(t){return '<button type="button" class="ocard'+(C.tac===t?' on':'')+'" data-act="tac" data-k="'+t+'"><strong>'+TACS[t].n+'</strong><span>'+TACS[t].desc+'</span></button>';}).join('')+'</div>'+
    '<h3>Entrenamiento</h3><div class="ocards">'+Object.keys(TRAINS).map(function(t){return '<button type="button" class="ocard'+(C.train===t?' on':'')+'" data-act="train" data-k="'+t+'"><strong>'+TRAINS[t].n+'</strong><span>'+TRAINS[t].d+'</span></button>';}).join('')+'</div></div></div>';
}
function mMercado(C){
  var best={GK:0,DEF:0,MID:0,FWD:0};
  C.pool.forEach(function(p){best[p.pos]=Math.max(best[p.pos],ovrOf(p.pos,p.st));});
  var h='<div class="cpanel"><div class="crow"><span>Presupuesto</span><b>'+fm(C.money)+'</b></div><div class="prow mk head"><span>Pos</span><span>Jugador</span><span class="hid">Edad</span><span>Media</span><span class="hid">Vs. tu mejor</span><span>Precio</span><span></span></div>';
  C.market.forEach(function(p){
    var o=ovrOf(p.pos,p.st),df=o-best[p.pos],can=C.money>=p.price&&C.pool.length<18;
    h+='<div class="prow mk"><span>'+POSS[p.pos]+'</span><span class="nm">'+esc(p.name)+'</span><span class="hid">'+p.age+'</span><span>'+o+'</span><span class="hid"><span class="pill '+(df>0?'ok':'')+'">'+(df>0?'+':df<0?'−':'')+Math.abs(df)+'</span></span><span>'+fm(p.price)+'</span>'+
      '<span><button type="button" class="mini go" data-act="buy" data-k="'+p.id+'"'+(can?'':' disabled')+'>Fichar</button></span></div>';
  });
  return h+'<small>Plantilla '+C.pool.length+'/18. El mercado cambia tras cada partido. Vender te da el 70 % del valor.</small></div>';
}
function leagueTable(C){
  var t=carSorted(C);
  return '<table class="ctab"><thead><tr><th>#</th><th>Equipo</th><th>PJ</th><th>G</th><th>E</th><th>P</th><th>DG</th><th>Pts</th></tr></thead><tbody>'+t.map(function(r,i){
    var T=TEAMS[r.id],dg=r.gf-r.gc;
    return '<tr class="'+(r.id===C.club?'me':'')+'"><td>'+(i+1)+'</td><td><span class="dot" style="background:'+T.c1+'"></span>'+esc(T.name)+'</td><td>'+r.pj+'</td><td>'+r.g+'</td><td>'+r.e+'</td><td>'+r.p+'</td><td>'+(dg>0?'+':'')+dg+'</td><td><b>'+r.pts+'</b></td></tr>';
  }).join('')+'</tbody></table>';
}
function finalPanel(C){
  if(C.final){
    var f=C.final,H=TEAMS[f.h],A=TEAMS[f.a];
    return '<div class="cpanel"><h3>Final de la Copa Supernova</h3><div class="vs"><span>'+H.short+'</span><span>'+f.gh+' – '+f.ga+'</span><span>'+A.short+'</span></div>'+(f.pens?'<small>Penaltis '+f.pens.a+' – '+f.pens.b+'</small>':'')+'<p>Campeón: '+esc(TEAMS[f.win].name)+'</p></div>';
  }
  return '<div class="cpanel"><h3>Final de la Copa Supernova</h3><p>Al acabar las 6 jornadas, los dos primeros de la liga juegan la final.</p></div>';
}
function tLiga(C){
  var sc=Object.keys(C.scorers).map(function(n){return {n:n,t:C.scorers[n].t,g:C.scorers[n].g};}).sort(function(a,b){return b.g-a.g||a.n.localeCompare(b.n);}).slice(0,6);
  var res=C.log.length?'<ul class="log">'+C.log.map(function(l){
    var H=TEAMS[l.h],A=TEAMS[l.a],me=l.h===C.club||l.a===C.club;
    return '<li class="'+(me?'me':'')+'"><span>J'+(l.md+1)+'</span> '+H.short+' <b>'+l.gh+' – '+l.ga+'</b> '+A.short+'</li>';
  }).join('')+'</ul>':'<p>Todavía no hay resultados.</p>';
  return '<div class="cgrid"><div class="cpanel wide"><h3>Clasificación</h3>'+leagueTable(C)+'</div>'+
    '<div class="cpanel"><h3>Resultados</h3>'+res+'</div>'+
    '<div class="cpanel"><h3>Goleadores</h3>'+(sc.length?'<ul class="log">'+sc.map(function(s){return '<li><span class="dot" style="background:'+TEAMS[s.t].c1+'"></span><b>'+esc(s.n)+'</b> · '+s.g+(s.g===1?' gol':' goles')+'</li>';}).join('')+'</ul>':'<p>Aún no hay goles.</p>')+'</div>'+
    '<div class="wide">'+finalPanel(C)+'</div></div>';
}
function tHistorial(C){
  var rows=C.hist.length?'<ul class="log">'+C.hist.slice().reverse().map(function(h){
    return '<li><span>T'+h.s+'</span> <b>'+TEAMS[h.club].short+'</b> · '+h.pos+'.º con '+h.pts+' pts '+(h.league?'<span class="pill gold">Liga</span> ':'')+(h.cup?'<span class="pill gold">Copa</span>':'')+'</li>';
  }).join('')+'</ul>':'<p>Aún no has completado ninguna temporada.</p>';
  var left;
  if(C.kind==='player'){
    var t=C.hero.t,avg=t.apps?t.rs/t.apps:0;
    left='<div class="crow"><span>Partidos</span><b>'+t.apps+'</b></div><div class="crow"><span>Goles</span><b>'+t.g+'</b></div><div class="crow"><span>Asistencias</span><b>'+t.a+'</b></div>'+
      '<div class="crow"><span>Valoración media</span><b>'+(t.apps?num1(avg):'–')+'</b></div><div class="crow"><span>Mejor del partido</span><b>'+t.motm+'</b></div>';
  }else left='<div class="crow"><span>Temporadas completas</span><b>'+C.hist.length+'</b></div><div class="crow"><span>Presupuesto</span><b>'+fm(C.money)+'</b></div><div class="crow"><span>Confianza</span><b>'+C.conf+'%</b></div>';
  return '<div class="cgrid"><div class="cpanel"><h3>'+(C.kind==='player'?'Trayectoria':'Tu etapa como mánager')+'</h3>'+left+
    '<div class="crow"><span>Ligas ganadas</span><b>'+C.titles.liga+'</b></div><div class="crow"><span>Copas ganadas</span><b>'+C.titles.final+'</b></div></div>'+
    '<div class="cpanel"><h3>Temporadas</h3>'+rows+'</div></div>';
}
function pInicio(C){
  var H=C.hero,need=heroNeed(H.lvl),s=H.s,avg=s.apps?s.rs/s.apps:0,gi=GATES.slice();
  var objs=H.obj.map(function(o){
    var v=carObjVal(C,o),done=o.k==='r'?(s.apps>=3&&v>=o.n):v>=o.n;
    return '<div class="crow"><span>'+esc(o.t)+'</span><b>'+(o.k==='r'&&!v?'–':v)+' / '+o.n+(done?' · <span class="pill ok">Hecho</span>':'')+'</b></div>'+bar(o.k==='r'?v:Math.min(v,o.n),o.n,done?'good':'');
  }).join('');
  return '<div class="cgrid">'+nextPanel(C)+
    '<div class="cpanel"><div class="cpf"><canvas class="face" data-face="1" width="280" height="260" aria-label="Tu jugador"></canvas><div><h3>'+esc(H.name)+'</h3><div class="crow"><span>'+POSN[H.pos]+' · '+H.age+' años</span></div><div class="crow"><span>Media</span><b>'+carHeroOvr(H)+'</b></div><div class="crow"><span>Supertécnica</span><b>'+esc(H.sup)+'</b></div></div></div>'+
    '<div class="crow"><span>Nivel '+H.lvl+'</span><b>'+H.xp+' / '+need+' XP</b></div>'+bar(H.xp,need,'gold')+
    (H.pts>0?'<button type="button" class="btn sm main" data-act="gotoattr">Tienes '+H.pts+' punto'+(H.pts>1?'s':'')+' por gastar</button>':'<small>Ganas experiencia con cada partido, más si juegas bien.</small>')+'</div>'+
    '<div class="cpanel"><h3>Objetivos de la temporada</h3>'+objs+'<small>Cumplirlos da experiencia extra y reputación.</small></div>'+
    '<div class="cpanel"><h3>Reputación y temporada</h3><div class="crow"><span>Reputación</span><b>'+H.rep+' / 100</b></div>'+bar(H.rep,100,'gold')+
    '<small>Al final de la temporada te ofrecen fichar los clubes que te consideran a su altura: el mejor pide 55, el segundo 38 y el tercero 20.</small>'+
    '<div class="crow"><span>Partidos · goles · asistencias</span><b>'+s.apps+' · '+s.g+' · '+s.a+'</b></div>'+
    '<div class="crow"><span>Valoración media</span><b>'+(s.apps?num1(avg):'–')+'</b></div></div></div>';
}
function pAtributos(C){
  var H=C.hero,FOC=[['sht','Disparo'],['pas','Pase'],['def','Defensa'],['spd','Velocidad'],['dri','Regate']];
  return '<div class="cgrid"><div class="cpanel"><div class="cpf"><canvas class="face" data-face="1" width="280" height="260" aria-label="Tu jugador"></canvas><div><h3>'+esc(H.name)+'</h3><div class="crow"><span>Media</span><b>'+carHeroOvr(H)+'</b></div><div class="crow"><span>Nivel</span><b>'+H.lvl+'</b></div><div class="crow"><span>Puntos por gastar</span><b>'+H.pts+'</b></div></div></div>'+
    '<div class="attrs">'+AK.map(function(k){return '<div class="arow one"><span>'+ALAB[k]+'</span>'+bar(H.a[k],99)+'<em>'+H.a[k]+'</em><button type="button" class="mini go" data-act="spend" data-k="'+k+'"'+(H.pts<=0||H.a[k]>=99?' disabled':'')+'>+1</button></div>';}).join('')+'</div>'+
    '<small>Subes de nivel con la experiencia de los partidos (2 puntos por nivel, 3 cada 5 niveles).</small></div>'+
    '<div class="cpanel"><h3>Foco de entrenamiento</h3>'+seg('seg-focus',FOC,H.train)+
    '<div class="crow"><span>Progreso hasta +1</span><b>'+H.tp+' / 3 partidos</b></div>'+bar(H.tp,3,'')+
    '<small>Cada 3 partidos el atributo elegido sube un punto, juegues o simules.</small></div></div>';
}

/* ---------- partidos de carrera ---------- */
function startCareerMatch(){
  var fx=carNext(car);if(!fx)return;
  audioInit();hideAll();scr='play';paused=false;document.body.dataset.scr='play';
  W=newWorld(carCfg(car,car.club,fx.opp,true,cfg.replay));startKickoff(W,0);
  cfg.mode='career';carFx=fx;carRep=null;carSimF=false;
  $('btn-quit').textContent='Abandonar y simular';
  FXP.length=0;acc=0;snapCam=true;ui.hint=0;ui.banner=null;
  var A=TEAMS[car.club],B=TEAMS[fx.opp];
  banner(A.short+' vs '+B.short,car.kind==='player'?'Controlas a '+car.hero.name:(fx.fin?'Final de la Copa Supernova':'Jornada '+(fx.md+1)),A.c1,2.6,{size:60,big:true,col2:B.c1});
  sfx('whistle');
}
function careerSim(){
  var fx=carNext(car);if(!fx)return;
  sfx('ui');audioInit();
  var w=carSimMatch(car,car.club,fx.opp,true);
  W=w;carFx=fx;carRep=null;carSimF=true;cfg.mode='career';
  showEnd();
}
function careerAbandon(){
  paused=false;$('o-pause').hidden=true;
  var fx=carFx;if(!fx||!car){go('title');return;}
  go('chub');
  var w=carSimMatch(car,car.club,fx.opp,true);
  W=w;carRep=null;carSimF=true;showEnd();
}
function careerEnd(){
  if(!carRep){carRep=carAfter(car,W,carFx,carSimF);carSaveNow();}
  var r=carRep,C=car,h='<h3>Carrera</h3>';
  if(r.sim)h+='<small>Partido simulado.</small>';
  if(r.pens)h+='<div class="crow"><span>Penaltis</span><b>'+r.pens.me+' – '+r.pens.opp+(r.pens.win?' · ganas la Copa':' · pierdes la final')+'</b></div>';
  if(C.kind==='manager'){
    h+='<div class="crow"><span>Ingresos del partido</span><b>'+(r.money>=0?'+':'')+fm(r.money)+'</b></div>'+
      '<div class="crow"><span>Confianza de la directiva</span><b>'+(r.conf>0?'+':'')+r.conf+' · ahora '+C.conf+'%</b></div>';
  }else if(r.hero){
    var x=r.hero;
    h+='<div class="cpf"><div class="rate">'+num1f(x.rating)+'</div><div><b>Tu valoración'+(x.motm?' · Mejor del partido':'')+'</b><br><small>'+x.g+' gol'+(x.g===1?'':'es')+' · '+x.a+' asist. · '+x.sot+'/'+x.sh+' tiros a puerta · '+x.pok+'/'+x.pas+' pases · '+x.tk+' entradas</small></div></div>'+
      '<div class="crow"><span>Experiencia</span><b>+'+x.xp+' XP'+(x.sim?' (simulado)':'')+'</b></div>';
    if(x.lv>0)h+='<div class="crow"><span>¡Subes a nivel '+x.lvl+'!</span><b>+'+x.pts+' puntos de atributo</b></div>';
    if(x.trained)h+='<div class="crow"><span>Entrenamiento</span><b>+1 '+ALAB[x.trained]+'</b></div>';
  }
  if(r.fired)h+='<div class="crow"><span>La directiva ha perdido la confianza</span><b>Despedido</b></div>';
  else if(r.seasonEnd)h+='<small>La temporada ha terminado: continúa para ver el resumen.</small>';
  var el=$('end-car');el.innerHTML=h;el.hidden=false;
  $('btn-end-next').textContent=(r.seasonEnd||r.fired)?'Resumen de temporada':'Continuar';
  $('btn-end-menu').textContent='Guardar y salir';
}
function careerContinue(){
  $('o-end').hidden=true;W=null;
  var r=carRep;carSimF=false;cst.tab='inicio';
  go(r&&(r.seasonEnd||r.fired)?'cseason':'chub');
}
function careerExit(){$('o-end').hidden=true;W=null;carSimF=false;carSaveNow();go('title');}

/* ---------- fin de temporada ---------- */
function renderSeason(){
  var C=car,e=C&&C.end,T=C&&TEAMS[C.club],b=$('cs-body');
  if(!C){go('career');return;}
  if(C.fired){
    b.innerHTML='<h2>Despedido</h2><div class="cpanel"><p>La confianza de la directiva ha llegado a 0 y te han despedido de '+esc(T.name)+'.'+(e?' Tu última temporada: '+e.pos+'.º con '+e.pts+' puntos.':'')+'</p><p>Puedes empezar una carrera nueva con otro club o con otro enfoque.</p></div>'+
      '<div class="row"><button class="btn main" type="button" data-act="quit">Cerrar esta carrera</button></div>';
    return;
  }
  if(!e){go('chub');return;}
  var mgr=C.kind==='manager',h='';
  h+='<h2>'+(e.league?'¡Campeón de liga!':'Temporada '+e.s+' terminada')+'</h2><p class="hint" style="text-align:center">Terminas '+e.pos+'.º con '+e.pts+' puntos ('+e.gf+' a favor, '+e.gc+' en contra).'+(e.cup?' Y ganas la Copa Supernova.':'')+'</p>';
  h+='<div class="cgrid"><div class="cpanel"><h3>Clasificación final</h3><table class="ctab"><thead><tr><th>#</th><th>Equipo</th><th>PJ</th><th>DG</th><th>Pts</th></tr></thead><tbody>'+e.rows.map(function(r,i){
    var Tt=TEAMS[r.id],dg=r.gf-r.gc;return '<tr class="'+(r.id===C.club?'me':'')+'"><td>'+(i+1)+'</td><td><span class="dot" style="background:'+Tt.c1+'"></span>'+esc(Tt.name)+'</td><td>'+r.pj+'</td><td>'+(dg>0?'+':'')+dg+'</td><td><b>'+r.pts+'</b></td></tr>';}).join('')+'</tbody></table></div>';
  h+=finalPanel(C);
  if(mgr){
    h+='<div class="cpanel"><h3>Directiva</h3><div class="crow"><span>Objetivo</span><b>'+(e.obj.ok?'<span class="pill ok">Cumplido</span>':'<span class="pill no">No cumplido</span>')+'</b></div><p>'+esc(e.obj.text)+' · conseguiste '+e.obj.pts+'.</p>'+
      '<div class="crow"><span>Premios de la temporada</span><b>+'+fm(e.prize)+'</b></div><div class="crow"><span>Presupuesto</span><b>'+fm(C.money)+'</b></div>'+
      '<div class="crow"><span>Confianza</span><b>'+(e.conf>0?'+':'')+e.conf+' · ahora '+C.conf+'%</b></div></div>';
  }else{
    var H=C.hero;
    h+='<div class="cpanel"><h3>Tu temporada</h3><div class="crow"><span>Partidos · goles · asistencias</span><b>'+e.hs.apps+' · '+e.hs.g+' · '+e.hs.a+'</b></div>'+
      '<div class="crow"><span>Valoración media</span><b>'+num1(e.avg)+'</b></div><div class="crow"><span>Mejor del partido</span><b>'+e.hs.motm+' veces</b></div>'+
      '<div class="crow"><span>Reputación</span><b>'+(e.rep>=0?'+':'')+e.rep+' · ahora '+H.rep+'</b></div><div class="crow"><span>Nivel</span><b>'+H.lvl+' · '+(H.pts===1?'1 punto por gastar':H.pts+' puntos por gastar')+'</b></div></div>'+
      '<div class="cpanel"><h3>Objetivos</h3>'+e.obj.map(function(o){return '<div class="crow"><span>'+esc(o.t)+'</span><b>'+o.v+' / '+o.n+' '+(o.done?'<span class="pill ok">Hecho</span>':'<span class="pill no">No</span>')+'</b></div>';}).join('')+
      '<div class="crow"><span>Experiencia por objetivos</span><b>+'+e.xpb+' XP</b></div></div>';
    if(cst.pick==null)cst.pick=C.club;
    var opts=[C.club].concat(e.offers||[]);
    h+='<div class="wide"><div class="cpanel"><h3>'+(e.offers&&e.offers.length?'Tienes ofertas de otros clubes':'Ningún club de nivel superior te ha llamado aún')+'</h3><div class="cards few">'+opts.map(function(i){
      var Tt=TEAMS[i],stay=i===C.club;
      return '<button type="button" class="tcard'+(cst.pick===i?' on':'')+'" data-g="offer" data-i="'+i+'" style="--tc:'+Tt.c1+'"><div class="tk">'+kitSvg(Tt,40)+'<div><strong>'+esc(Tt.name)+'</strong><small>'+(stay?'Seguir en tu club':'Fichar por este club')+' · '+((e.rk[i]||0)+1)+'.º por nivel</small></div></div><div class="sup"><span>Supertécnica del equipo</span><b>'+esc(Tt.sup)+'</b></div></button>';
    }).join('')+'</div><small>Tu reputación decide qué clubes te quieren. Tu supertécnica y tus atributos viajan contigo.</small></div></div>';
  }
  h+='</div><div class="row"><button class="btn main" type="button" data-act="next">Empezar temporada '+(C.season+1)+'</button></div>';
  b.innerHTML=h;
}
function clickSeason(el,d){
  var a=d.act;
  if(d.g==='offer'){cst.pick=+d.i;sfx('ui');renderSeason();return;}
  if(a==='next'){
    if(cst.pick!=null&&cst.pick!==car.club)carSwitchClub(car,cst.pick);
    cst.pick=null;carStartSeason(car);cst.tab='inicio';carSaveNow();go('chub');toast('Temporada '+car.season+' en marcha');return;
  }
  if(a==='quit'){carClear();car=null;cst.pick=null;go('career');}
}
function clickHub(el,d){
  var C=car,a=d.act,k=d.k,id=el.parentNode&&el.parentNode.id,r,p;
  if(a==='tab'){cst.tab=k;sfx('ui');renderHub();return;}
  if(a==='exit'){carSaveNow();go('title');return;}
  if(a==='play'){startCareerMatch();return;}
  if(a==='sim'){careerSim();return;}
  if(a==='season'){go('cseason');return;}
  if(a==='pin'){p=findBy(C.pool,+k);if(!p)return;p.pin=!p.pin?1:p.pin===1?-1:0;}
  else if(a==='sell'){r=carSell(C,+k);toast(r.msg);}
  else if(a==='buy'){r=carBuy(C,+k);toast(r.msg);}
  else if(a==='tac'){C.tac=k;}
  else if(a==='train'){C.train=k;}
  else if(a==='spend'){if(!carSpend(C,k))return;}
  else if(a==='gotoattr'){cst.tab='atributos';}
  else if(!a&&id==='seg-form'){C.form=d.v;}
  else if(!a&&id==='seg-focus'){C.hero.train=d.v;}
  else return;
  sfx('ui');carSaveNow();renderHub();
}

/* ---------- eventos ---------- */
function selFor(el){
  var d=el.dataset;
  if(el.id)return '#'+el.id;
  if(d.act)return '[data-act="'+d.act+'"]'+(d.k!=null?'[data-k="'+d.k+'"]':'');
  if(d.g!=null)return '.tcard[data-g="'+d.g+'"][data-i="'+d.i+'"]';
  if(el.parentNode&&el.parentNode.id&&d.v!=null)return '#'+el.parentNode.id+' button[data-v="'+d.v+'"]';
  return null;
}
function cClick(e){
  var root=e.currentTarget,el=e.target.closest('button');
  if(!el||el.disabled||!root.contains(el))return;
  var sel=selFor(el),d=el.dataset,id=root.id;
  audioInit();
  if(id==='s-career')clickCareer(el,d);
  else if(id==='s-cnewm')clickNewM(el,d);
  else if(id==='s-cnewp')clickNewP(el,d);
  else if(id==='s-chub')clickHub(el,d);
  else if(id==='s-cseason')clickSeason(el,d);
  if(!root.hidden&&document.body.dataset.nav==='1'&&sel){
    var n=root.querySelector(sel);
    if(n)navFocus(n);else navFocus(navStart(root));
  }
}
function careerInit(){
  $('btn-career').onclick=function(){cst.bk=false;cst.del=false;cst.imp=false;go('career');};
  $('car-code').addEventListener('input',function(){if(cst.imp){cst.imp=false;renderCareerMenu();}});
  ['s-career','s-cnewm','s-cnewp','s-chub','s-cseason'].forEach(function(id){$(id).addEventListener('click',cClick);});
  $('cm-name').addEventListener('input',function(){cm.name=cleanName(this.value,16);});
  $('cp-name').addEventListener('input',function(){cp.name=cleanName(this.value,16);});
  $('cp-sup').addEventListener('input',function(){cp.sup=cleanName(this.value,22);});
}

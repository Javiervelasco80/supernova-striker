/* ===== ui 4: reto de la semana, informe de fallos y recuperación ante errores ===== */
var VERSION='7.1';
var REPO_URL='https://github.com/Javiervelasco80/supernova-striker';

/* ---------- reto de la semana ---------- */
var wk={ch:null,team:0,rec:null};
var MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
function weeklyNow(){var ch=weeklyChallenge(Date.now());TEAMS[4]=ch.team;wk.ch=ch;return ch;}
function weeklyRec(){
  if(!wk.rec){try{wk.rec=JSON.parse(localStorage.getItem('ss_weekly')||'null');}catch(e){}}
  if(!wk.rec||typeof wk.rec!=='object')wk.rec={beaten:{}};
  if(!wk.rec.beaten)wk.rec.beaten={};
  return wk.rec;
}
function weekLabel(ch){
  var a=new Date(ch.start),b=new Date(ch.end-864e5);
  return 'Semana del '+a.getUTCDate()+(a.getUTCMonth()!==b.getUTCMonth()?' de '+MESES[a.getUTCMonth()]:'')+' al '+b.getUTCDate()+' de '+MESES[b.getUTCMonth()];
}
function weeklyBadge(){
  var el=$('wk-badge');if(el)el.hidden=weeklyRec().played===weekIndex(Date.now());
}
function renderWeekly(){
  var ch=weeklyNow(),T=ch.team,rec=weeklyRec(),beaten=!!rec.beaten[ch.week],streak=weeklyStreak(rec,ch.week);
  var star=T.roster.filter(function(r){return r[2];})[0];
  $('wk-date').textContent=weekLabel(ch)+' · cambia en '+ch.daysLeft+(ch.daysLeft===1?' día':' días');
  var card=$('wk-rival');card.style.setProperty('--tc',T.c1);
  card.innerHTML='<div class="tk">'+kitSvg(T,44)+'<div><strong>'+T.name+'</strong><small>Equipo invitado · '+T.form.split('').join('-')+'</small></div></div>'+
    '<div class="stats">'+bars(T)+'</div>'+
    '<div class="sup"><span>Estrella</span><b>'+star[0]+'</b></div>'+
    '<div class="sup"><span>Supertécnica</span><b>'+T.sup+'</b></div>';
  $('wk-rules').innerHTML=ch.rules.map(function(r){return '<li><b>'+r.n+'</b><span>'+r.d+'</span></li>';}).join('');
  $('wk-diff').textContent='Dificultad: '+DIFFS[ch.diff].n+' · partes de '+ch.half+' segundos';
  $('wk-state').textContent=(beaten?'✔ Reto superado esta semana':'Gana el partido para superarlo')+(streak?' · racha: '+streak+(streak===1?' semana':' semanas'):'');
  $('wk-mine').innerHTML=[0,1,2,3].map(function(i){return '<button type="button" class="pick'+(i===wk.team?' on':'')+'" aria-pressed="'+(i===wk.team)+'" data-i="'+i+'" style="--tc:'+TEAMS[i].c1+'">'+kitSvg(TEAMS[i],30)+'<span>'+TEAMS[i].name+'</span></button>';}).join('');
  $('btn-wk-go').textContent=beaten?'Jugar otra vez':'Jugar el reto';
}
function startWeekly(){
  var ch=wk.ch||weeklyNow();TEAMS[4]=ch.team;
  cfg.mode='weekly';
  startMatch(wk.team,4,{diff:ch.diff,halfLen:ch.half,mods:ch.mods});
  banner('RETO DE LA SEMANA',ch.rules.map(function(r){return r.n;}).join(' · '),ch.team.c1,3.2,{size:52,big:true,col2:ch.team.c3});
}
function weeklyEnd(){
  var won=W.score[0]>W.score[1],rec=weeklyRecord(weeklyRec(),wk.ch.week,won);
  try{localStorage.setItem('ss_weekly',JSON.stringify(rec));}catch(e){}
  $('end-res').textContent=won?'¡RETO SUPERADO!':'RETO PENDIENTE';
  $('btn-end-next').textContent=won?'Jugar otra vez':'Reintentar';
  if(wk.ch.mods.startScore){
    var li='<li class="none">El rival empezó con '+wk.ch.mods.startScore[1]+' goles de ventaja</li>';
    $('end-goals').innerHTML=(W.goals.length?$('end-goals').innerHTML:'')+li;
  }
}

/* ---------- registro de errores e informe ---------- */
var ERRORS=[],errTimes=[];
function errLoad(){try{var a=JSON.parse(localStorage.getItem('ss_errors')||'[]');ERRORS=Array.isArray(a)?a:[];}catch(e){ERRORS=[];}}
function errLog(msg,stack){
  var e={t:new Date().toISOString().slice(0,19)+'Z',v:VERSION,scr:scr+(W?' / '+W.state:''),msg:String(msg).slice(0,200),
    stack:String(stack||'').split('\n').slice(0,4).join('\n').slice(0,500),n:1};
  var last=ERRORS[ERRORS.length-1];
  if(last&&last.msg===e.msg){last.n=(last.n||1)+1;last.t=e.t;}else ERRORS.push(e);
  if(ERRORS.length>8)ERRORS.shift();
  try{localStorage.setItem('ss_errors',JSON.stringify(ERRORS));}catch(x){}
}
/* si algo revienta en mitad del partido: se anota, se intenta seguir y, si se repite, se vuelve al menú */
function gameError(e,where){
  errLog(e&&e.message||e,e&&e.stack);
  if(window.console)console.error(e);
  var now=Date.now();errTimes=errTimes.filter(function(t){return now-t<3000;});errTimes.push(now);
  if(where==='render'&&G3.on&&errTimes.length>=2){
    G3.on=false;gfxLabels();errTimes=[];toast('Fallo en los gráficos 3D: sigues en modo 2D');return;
  }
  if(errTimes.length>=4){errTimes=[];paused=false;go('title');toast('Algo ha fallado. Pulsa «¿Algo falla?» para ver el informe');}
}
/* solo navegador y sistema, no la cadena completa: el informe puede acabar publicado */
function browserShort(){
  var u=navigator.userAgent||'',b=u.match(/(Edg|EdgA|EdgiOS|OPR|SamsungBrowser|Firefox|FxiOS|CriOS|Chrome)\/(\d+)/),s=u.match(/Version\/(\d+).*Safari/);
  var N={Edg:'Edge',EdgA:'Edge',EdgiOS:'Edge',OPR:'Opera',SamsungBrowser:'Samsung Internet',FxiOS:'Firefox',CriOS:'Chrome'};
  var nav=b?(N[b[1]]||b[1])+' '+b[2]:s?'Safari '+s[1]:'otro';
  var os=/Android/.test(u)?'Android':/iPhone|iPad|iPod/.test(u)?'iOS':/Windows/.test(u)?'Windows':/CrOS/.test(u)?'ChromeOS':/Mac OS X/.test(u)?'macOS':/Linux/.test(u)?'Linux':'otro';
  return nav+' · '+os;
}
function reportText(){
  var d=$('rep-text').value.trim();
  return 'Supernova Striker v'+VERSION+'\n'+
    'Qué ha pasado: '+(d||'(sin descripción)')+'\n'+
    'Gráficos: '+(G3.on?'3D':'2D')+' · control: '+ui.mode+' · ventana: '+window.innerWidth+'x'+window.innerHeight+'\n'+
    'Navegador: '+browserShort()+'\n'+
    'Errores guardados:\n'+(ERRORS.length?ERRORS.map(function(e){return '- '+e.t+' v'+e.v+' ('+e.scr+') '+e.msg+(e.n>1?' x'+e.n:'')+(e.stack?'\n  '+e.stack.replace(/\n/g,'\n  '):'');}).join('\n'):'- ninguno');
}
function reportRefresh(){
  var full=reportText(),d=$('rep-text').value.trim();
  $('rep-full').value=full;
  $('btn-rep-gh').href=REPO_URL+'/issues/new?title='+encodeURIComponent('Fallo: '+(d.slice(0,60)||'sin descripción'))+'&body='+encodeURIComponent(full.slice(0,4000));
}
function reportOpen(){
  $('o-report').hidden=false;
  /* el envío a GitHub solo tiene sentido en la web alojada */
  $('btn-rep-gh').hidden=!/\.github\.io$/.test(location.hostname); /* solo en Pages: ahí es seguro que el repositorio existe */
  $('rep-public').hidden=$('btn-rep-gh').hidden;
  reportRefresh();navAuto();
}
function reportClose(){$('o-report').hidden=true;navAuto();}
function reportCopy(){
  reportRefresh();
  var ta=$('rep-full'),fail=function(){ta.focus();ta.select();toast('Selecciona y copia el texto');};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(ta.value).then(function(){toast('Informe copiado');},fail);
  else fail();
}
window.addEventListener('error',function(ev){if(ev&&ev.message)errLog(ev.message,ev.error&&ev.error.stack);});
window.addEventListener('unhandledrejection',function(ev){var r=ev.reason;errLog(r&&r.message||r,r&&r.stack);});

function extrasInit(){
  errLoad();
  $('btn-weekly').onclick=function(){go('weekly');};
  $('btn-wk-back').onclick=function(){go('title');};
  $('btn-wk-go').onclick=startWeekly;
  $('wk-mine').addEventListener('click',function(e){
    var b=e.target.closest('.pick');if(!b)return;
    wk.team=+b.dataset.i;sfx('ui');renderWeekly();
    if(document.body.dataset.nav==='1'){var el=$('wk-mine').querySelector('.pick[data-i="'+wk.team+'"]');if(el)navFocus(el);}
  });
  $('btn-report').onclick=reportOpen;
  $('btn-rep-close').onclick=reportClose;
  $('btn-rep-copy').onclick=reportCopy;
  $('rep-text').addEventListener('input',reportRefresh);
}

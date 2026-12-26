'use strict';
/* ===== Supernova Striker: lógica (sin DOM) — parte 1: constantes, equipos, mundo ===== */
var PL=1050, PW=680, GY0=265, GY1=415, GC=340, GH=30;
var PEN_D=165, PEN_Y0=138, PEN_Y1=542, GA_D=55, GA_Y0=249, GA_Y1=431, SPOT=110, CC_R=91;
var DT=1/60, GRAV=300, BALL_K=0.8, AIR_K=0.25;

function clamp(v,a,b){return v<a?a:v>b?b:v;}
function hyp(x,y){return Math.sqrt(x*x+y*y);}
function lerp(a,b,t){return a+(b-a)*t;}
function rnd(a,b){return a+Math.random()*(b-a);}
function sgn(v){return v<0?-1:1;}
function angDiff(a,b){var d=a-b;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return d;}
function hash(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return ((h>>>0)%1000)/1000;}
function emit(w,k,o){o=o||{};o.k=k;w.ev.push(o);}
function oppGX(team){return team===0?PL:0;}
function ownGX(team){return team===0?0:PL;}
function dirOf(team){return team===0?1:-1;}

var DIFFS=[
  {n:'Fácil',   spd:.90, react:.55, tack:.55, aim:.60, gk:.78, press:1, sup:0},
  {n:'Normal',  spd:.97, react:.75, tack:.85, aim:.80, gk:.92, press:2, sup:.5},
  {n:'Difícil', spd:1.03,react:.92, tack:1.1, aim:.92, gk:1.02,press:2, sup:.8},
  {n:'Leyenda', spd:1.08,react:1.0, tack:1.35,aim:1.0, gk:1.1, press:3, sup:1}
];

/* Formaciones: [profundidad 0..1 desde la propia portería, lateral 0..1 de arriba a abajo, rol] */
var FORMS={
 '442':[[.03,.5,'GK'],[.22,.14,'DEF'],[.20,.38,'DEF'],[.20,.62,'DEF'],[.22,.86,'DEF'],[.45,.12,'MID'],[.42,.37,'MID'],[.42,.63,'MID'],[.45,.88,'MID'],[.70,.38,'FWD'],[.70,.62,'FWD']],
 '433':[[.03,.5,'GK'],[.22,.14,'DEF'],[.20,.38,'DEF'],[.20,.62,'DEF'],[.22,.86,'DEF'],[.42,.25,'MID'],[.38,.5,'MID'],[.42,.75,'MID'],[.70,.14,'FWD'],[.74,.5,'FWD'],[.70,.86,'FWD']],
 '352':[[.03,.5,'GK'],[.20,.26,'DEF'],[.17,.5,'DEF'],[.20,.74,'DEF'],[.43,.07,'MID'],[.40,.3,'MID'],[.36,.5,'MID'],[.40,.7,'MID'],[.43,.93,'MID'],[.70,.38,'FWD'],[.70,.62,'FWD']],
 '4231':[[.03,.5,'GK'],[.22,.14,'DEF'],[.20,.38,'DEF'],[.20,.62,'DEF'],[.22,.86,'DEF'],[.38,.36,'MID'],[.38,.64,'MID'],[.57,.14,'MID'],[.57,.5,'MID'],[.57,.86,'MID'],[.76,.5,'FWD']]
};

/* Equipos originales. El tercer valor del jugador (1) marca a la estrella. */
var TEAMS=[
 {id:'alba',name:'Halcones del Alba',short:'HAL',form:'433',c1:'#2fa4ff',c2:'#ffffff',c3:'#0b3a8a',acc:'#8fdcff',fx:'wind',
  sup:'Halcón Fugaz',save:'Muro de Viento',style:'Velocidad y bandas',
  hairs:['#17120f','#c49a55','#3b2618','#d3b273'],prof:{spd:.80,sht:.72,pas:.74,def:.64,dri:.78,gk:.74},
  roster:[['Bruno Atlas',1],['Iker Roca',2],['Marco Dueñas',4],['Leo Ribas',5],['Tomás Sierra',3],['Dani Brisa',8],['Hugo Corral',6],['Pablo Lince',14],['Sami Rayo',11],['Aitor Vega',10,1],['Joel Estela',7]]},
 {id:'tormenta',name:'Tormenta Roja',short:'TOR',form:'442',c1:'#e5233b',c2:'#ffd166',c3:'#1a1a22',acc:'#ff8a5c',fx:'fire',
  sup:'Cometa Carmesí',save:'Puño de Magma',style:'Pegada y garra',
  hairs:['#17120f','#9a4a22','#4a2416','#c49a55'],prof:{spd:.72,sht:.82,pas:.68,def:.72,dri:.70,gk:.76},
  roster:[['Mateo Brasa',1],['Raúl Hierro',2],['Cano Peña',5],['Gael Rocas',4],['Iván Cárdeno',3],['Leo Chispa',7],['Rubén Volcán',8],['Álex Ceniza',6],['Nacho Rugido',11],['Rafa Tormenta',9,1],['Dylan Trueno',10]]},
 {id:'jade',name:'Bosque Jade',short:'JAD',form:'352',c1:'#19b36b',c2:'#f4ffe9',c3:'#0d5c3a',acc:'#9bf0b8',fx:'leaf',
  sup:'Espiral Titán',save:'Escudo Roble',style:'Muro y balón largo',
  hairs:['#1d140e','#8a5a2e','#3b2618','#b08a50'],prof:{spd:.70,sht:.70,pas:.72,def:.82,dri:.68,gk:.82},
  roster:[['Olmo Raíz',1],['Bran Pino',4],['Teo Cedro',5],['Eder Musgo',3],['Wen Brote',7],['Kai Liana',8],['Nico Selva',10,1],['Ari Fronda',6],['Sol Helecho',11],['Mika Savia',9],['Dai Bambú',17]]},
 {id:'luna',name:'Luna Negra',short:'LUN',form:'4231',c1:'#8b4cff',c2:'#e6d6ff',c3:'#1b1230',acc:'#c9a6ff',fx:'shadow',
  sup:'Eclipse Total',save:'Agujero Negro',style:'Toque y regate',
  hairs:['#121014','#6b4226','#231610','#d3b273'],prof:{spd:.74,sht:.74,pas:.82,def:.66,dri:.82,gk:.72},
  roster:[['Noa Ónix',1],['Aleix Sombra',2],['Biel Penumbra',5],['Cris Noche',4],['Dídac Velo',3],['Pol Nébula',6],['Jan Cometa',8],['Ona Astral',7],['Eli Ocaso',10],['Mar Brillo',11],['Zoe Eclipse',9,1]]}
];
var SKINS=['#f6d2b0','#e8b88a','#c68c5d','#8d5a3b'];

function mkStats(T,role,name,star){
  var base=T.prof;
  var m={DEF:{spd:0,sht:-.15,pas:0,def:.10,dri:-.08},MID:{spd:0,sht:-.04,pas:.08,def:0,dri:.04},
         FWD:{spd:.03,sht:.10,pas:-.05,def:-.18,dri:.06},GK:{spd:-.1,sht:-.2,pas:-.05,def:0,dri:-.2}}[role];
  var st={};
  ['spd','sht','pas','def','dri'].forEach(function(k){
    var v=base[k]+m[k]+(hash(name+k)-.5)*.14+(star&&k!=='def'?.08:0);
    st[k]=clamp(v,.35,.98);
  });
  st.gk=clamp(base.gk+(hash(name+'g')-.5)*.1,.45,.97);
  return st;
}

function newStats(){return {shots:0,sot:0,passes:0,passOk:0,tackles:0,fouls:0,corners:0,supers:0,poss:0,saves:0};}
/* contadores por jugador (carrera): goles, asistencias, tiros, a puerta, pases, pases buenos, entradas, faltas, paradas, supers */
function newM(){return {g:0,a:0,sh:0,sot:0,pas:0,pok:0,tk:0,fo:0,sv:0,sup:0};}
/* tácticas: d = adelanto de líneas, pr = nº de presionadores, di = juego directo, mod = ajuste de atributos */
var TACS={
  bal:{n:'Equilibrado',d:0,pr:2,di:1,mod:{},desc:'Sin riesgos: líneas medias y dos jugadores que presionan.'},
  pres:{n:'Presión alta',d:.06,pr:3,di:1.1,mod:{def:.02},desc:'Líneas adelantadas y tres jugadores sobre el balón. Deja espacio a la espalda.'},
  cont:{n:'Contraataque',d:-.07,pr:1,di:1.55,mod:{spd:.02},desc:'Línea baja y balones rápidos al ataque. Cede el campo al rival.'},
  pos:{n:'Posesión',d:.03,pr:2,di:.7,mod:{pas:.03,dri:.01},desc:'Pase corto y paciencia. Más control, menos verticalidad.'}
};
function applySquad(p,sq){
  p.name=sq.name;p.num=sq.num;p.star=!!sq.star;
  p.st={spd:sq.st.spd,sht:sq.st.sht,pas:sq.st.pas,def:sq.st.def,dri:sq.st.dri,gk:sq.st.gk==null?.6:sq.st.gk};
  if(sq.skin)p.skin=sq.skin;if(sq.hair)p.hair=sq.hair;if(sq.hs!=null)p.hairStyle=sq.hs;
  if(sq.sup)p.sup=sq.sup;if(sq.pid!=null)p.pid=sq.pid;
}

function newWorld(cfg){
  var w={cfg:cfg,t:0,half:1,halfLen:cfg.halfLen||90,clock:0,timeUp:false,extraT:0,score:[0,0],
    state:'dead',stateT:0,teamIdx:[cfg.home,cfg.away],diff:DIFFS[cfg.diff==null?1:cfg.diff],
    players:[],ball:{x:PL/2,y:PW/2,z:0,vx:0,vy:0,vz:0,px:PL/2,py:PW/2,owner:null,lastTeam:0,lastP:null,rot:0,
      super:null,target:null,kind:'',curve:0,protect:0,gkSkip:0},
    spirit:[0,0],ctl:null,ev:[],stats:[newStats(),newStats()],fr:[],fi:0,goalFi:0,rp:null,cine:null,
    restart:null,poss:0,switchLock:0,goals:[],rank:[[],[]],inp:null,celebT:0,scorer:null,hero:null,heroBias:cfg.heroBias||0,
    tac:[TACS[(cfg.tacs&&cfg.tacs[0])||'bal'],TACS[(cfg.tacs&&cfg.tacs[1])||'bal']]};
  w.mods=cfg.mods||{};w.g=GRAV*(w.mods.grav||1);w.drag=w.mods.drag||1;
  if(w.mods.startScore)w.score=w.mods.startScore.slice();
  for(var t=0;t<2;t++){
    var T=TEAMS[w.teamIdx[t]],F=FORMS[(cfg.forms&&cfg.forms[t])||T.form];
    for(var i=0;i<11;i++){
      var r=T.roster[i],role=F[i][2],star=!!r[2];
      w.players.push({id:t*11+i,team:t,i:i,name:r[0],num:r[1],role:role,star:star,form:[F[i][0],F[i][1]],m:newM(),recvFrom:null,recvT:0,pid:null,sup:null,
        st:mkStats(T,role,r[0],star),x:0,y:0,vx:0,vy:0,face:t===0?0:Math.PI,ph:0,an:0,anT:0,
        tx:0,ty:0,hasBall:false,kickT:0,tackleT:0,tackleCD:0,stunT:0,recT:0,slide:false,tdx:0,tdy:0,tkHit:false,
        thinkT:rnd(0,.4),holdT:0,burst:0,charge:0,stam:1,spr:false,diveT:0,dtx:0,dty:0,force:false,noSave:false,
        celeb:0,aura:0,rank:99,dribDir:null,forceShot:false,
        skin:SKINS[Math.floor(hash(r[0]+'s')*SKINS.length)],
        hair:T.hairs[Math.floor(hash(r[0]+'h')*T.hairs.length)],hairStyle:Math.floor(hash(r[0]+'x')*4)});
      var sq=cfg.squads&&cfg.squads[t]&&cfg.squads[t][i];
      if(sq){var pp=w.players[w.players.length-1];applySquad(pp,sq);
        var md=w.tac[t].mod;for(var k in md)pp.st[k]=clamp(pp.st[k]+md[k],.3,.99);}
    }
  }
  if(w.mods.gkBoost)w.players[11].st.gk=clamp(w.players[11].st.gk*w.mods.gkBoost,0.45,0.99);
  if(cfg.lockSlot!=null)w.hero=w.players[cfg.lockSlot];
  return w;
}

function makeFrame(w){
  var ps=[],i,p,b=w.ball;
  for(i=0;i<22;i++){p=w.players[i];
    ps.push({x:p.x,y:p.y,f:p.face,ph:p.ph,an:p.an,at:p.anT,ce:p.celeb,au:p.aura,sl:p.slide?1:0,
      dv:p.diveT>0?(p.dty<p.y?-1:1):0,ch:p.charge,bu:p.burst,sp:hyp(p.vx,p.vy)});}
  return {ps:ps,b:{x:b.x,y:b.y,z:b.z,rot:b.rot,sup:b.super?b.super.fx:null},sel:w.ctl?w.ctl.id:-1,
    ow:b.owner?b.owner.id:-1};
}
function recordFrame(w){w.fr[w.fi%480]=makeFrame(w);w.fi++;}

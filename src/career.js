/* ===== parte 4: carrera (manager y jugador). Lógica pura, sin DOM ===== */
var CAR_KEY='ss_career_v1';
var POSN={GK:'Portero',DEF:'Defensa',MID:'Centrocampista',FWD:'Delantero'},POSS={GK:'POR',DEF:'DEF',MID:'MED',FWD:'DEL'};
var AK=['spd','sht','pas','def','dri'],ALAB={spd:'Velocidad',sht:'Disparo',pas:'Pase',def:'Defensa',dri:'Regate',gk:'Portería'};
var AI_TAC={alba:'cont',tormenta:'pres',jade:'bal',luna:'pos'};
var TRAINS={
  ata:{n:'Ataque',k:['sht','dri'],d:'Mejora disparo y regate.'},
  cre:{n:'Creación',k:['pas','dri'],d:'Mejora pase y regate.'},
  def:{n:'Defensa',k:['def','gk'],d:'Mejora defensa y portería.'},
  fis:{n:'Físico',k:['spd'],d:'Mejora velocidad y la plantilla se recupera antes.'}
};
var ARCH=[
  {id:'fin',n:'Rematador',d:'Olfato de gol y disparo letal.',b:{sht:12,spd:4,dri:2},pos:'FWD'},
  {id:'reg',n:'Regateador',d:'Imparable en el uno contra uno.',b:{dri:12,spd:6},pos:'FWD'},
  {id:'cre',n:'Creador',d:'Visión de juego y pase preciso.',b:{pas:12,dri:5},pos:'MID'},
  {id:'vel',n:'Velocista',d:'Gana todas las carreras.',b:{spd:14,dri:3},pos:'FWD'},
  {id:'mur',n:'Muro',d:'Roba balones y cierra espacios.',b:{def:14,spd:3,pas:2},pos:'DEF'}
];
var POSMOD={FWD:{sht:4,spd:2,def:-8,dri:2},MID:{pas:4,dri:2,def:0},DEF:{def:6,sht:-6,dri:-2}};
/* jornadas de la liga de cuatro equipos, ida y vuelta: [local, visitante] */
var FIX=[[[0,1],[2,3]],[[0,2],[3,1]],[[0,3],[1,2]],[[1,0],[3,2]],[[2,0],[1,3]],[[3,0],[2,1]]];
var FN=['Aiden','Bruno','Calix','Dante','Eloy','Fausto','Gael','Héctor','Ilan','Jairo','Kaito','Lucho','Mauro','Nilo','Orfeo','Pau','Quim','Ramiro','Saúl','Tadeo','Ulises','Vito','Xavi','Yago','Zeno','Ainara','Berta','Celia','Dana','Elia','Gala','Inés','Jara','Kira','Lía','Mara','Nuria','Olaia','Rita','Sira'];
var LN=['Arce','Bosch','Cárcamo','Dorado','Escalante','Farré','Galán','Heredia','Ibarra','Jover','Lobato','Mata','Nevado','Ocaña','Pardo','Quiroga','Rivero','Sabina','Tarazona','Uriarte','Vidal','Yáñez','Zafra','Alcázar','Brezo','Cortés','Duarte','Elizondo','Fontán','Granado','Hidalgo','Juncal','Lorca','Montés','Olmedo','Prado','Ruano','Salvatierra','Tello','Valdés'];

/* ---------- utilidades de jugador ---------- */
function ovrOf(pos,st){
  var Wt={GK:{gk:.8,def:.1,pas:.1},DEF:{def:.42,spd:.2,pas:.16,dri:.12,sht:.1},MID:{pas:.28,dri:.2,def:.16,sht:.16,spd:.2},FWD:{sht:.34,dri:.24,spd:.24,pas:.12,def:.06}}[pos],s=0,k;
  for(k in Wt)s+=(st[k]||0)*Wt[k];
  return Math.round(s*100);
}
function playerValue(p){
  var o=ovrOf(p.pos,p.st),v=Math.max(.5,Math.pow((o-48)/6,2)*.45),a=p.age,f=a<=22?1.35:a<=26?1.1:a<=29?.9:a<=32?.6:.35;
  return Math.max(.5,Math.round(v*f*2)/2);
}
function fitF(fit){return .88+.12*fit/100;}
function boostSt(st,b){['spd','sht','pas','def','dri','gk'].forEach(function(k){st[k]=clamp(st[k]+b,.3,.99);});return st;}
function lookOf(name,T){return {skin:SKINS[Math.floor(hash(name+'s')*SKINS.length)],hair:T.hairs[Math.floor(hash(name+'h')*T.hairs.length)],hs:Math.floor(hash(name+'x')*4)};}
function rseed(){return Math.random().toString(36).slice(2,8);}
function genName(used){
  var n=0,nm,sd=rseed();
  do{nm=FN[Math.floor(Math.random()*FN.length)]+' '+LN[Math.floor(Math.random()*LN.length)];n++;}while(used[nm]&&n<60);
  used[nm]=1;return nm;
}
function usedNames(C){
  var u={};TEAMS.forEach(function(T){T.roster.forEach(function(r){u[r[0]]=1;});});
  if(C&&C.pool)C.pool.forEach(function(p){u[p.name]=1;});
  if(C&&C.market)C.market.forEach(function(p){u[p.name]=1;});
  if(C&&C.hero)u[C.hero.name]=1;
  return u;
}
function genPlayer(C,pos,ovT,age,T,used,id){
  var name=genName(used),b=ovT/100;
  var st=mkStats({prof:{spd:b,sht:b,pas:b,def:b,dri:b,gk:b}},pos,name,false);
  var lk=lookOf(name,T);
  return {id:id,name:name,num:0,pos:pos,age:age,st:st,fit:100,pin:0,star:false,g:0,a:0,apps:0,skin:lk.skin,hair:lk.hair,hs:lk.hs};
}
function nextNum(pool){var u={};pool.forEach(function(p){u[p.num]=1;});for(var n=12;n<100;n++)if(!u[n])return n;return 99;}
function ageOf(name){return 18+Math.floor(hash(name+'age')*16);}
/* plantilla completa de un club: 11 titulares del club + suplentes generados (2 POR, 5 DEF, 5 MED, 4 DEL) */
function mkPool(ti,C){
  var T=TEAMS[ti],F=FORMS[T.form],pool=[],cnt={GK:0,DEF:0,MID:0,FWD:0},i,used=usedNames(C);
  for(i=0;i<11;i++){
    var r=T.roster[i],role=F[i][2],lk=lookOf(r[0],T);
    pool.push({id:ti*100+i,name:r[0],num:r[1],pos:role,age:ageOf(r[0]),st:mkStats(T,role,r[0],!!r[2]),fit:100,pin:0,star:!!r[2],g:0,a:0,apps:0,skin:lk.skin,hair:lk.hair,hs:lk.hs});
    cnt[role]++;
  }
  var want={GK:2,DEF:5,MID:5,FWD:4},nid=ti*100+11;
  ['GK','DEF','MID','FWD'].forEach(function(pos){
    while(cnt[pos]<want[pos]){
      var ov=Math.round(T.prof.spd*100-6-Math.random()*5);
      var p=genPlayer(C,pos,ov,18+Math.floor(Math.random()*14),T,used,nid++);
      p.num=nextNum(pool);pool.push(p);cnt[pos]++;
    }
  });
  return pool;
}
/* mejor once para una formación respetando decisiones del mánager (fijar / descansar) y la forma física */
function pickXI(pool,formKey){
  var F=FORMS[formKey],need={GK:0,DEF:0,MID:0,FWD:0},used={},by={GK:[],DEF:[],MID:[],FWD:[]},oop={};
  F.forEach(function(s){need[s[2]]++;});
  var score=function(p){return ovrOf(p.pos,p.st)*(.85+.15*p.fit/100)+(p.pin===1?300:0)-(p.pin===-1?300:0);};
  ['GK','DEF','MID','FWD'].forEach(function(pos){
    var c=pool.filter(function(p){return p.pos===pos;}).sort(function(a,b){return score(b)-score(a);});
    for(var n=0;n<need[pos]&&n<c.length;n++){by[pos].push(c[n]);used[c[n].id]=1;}
  });
  ['GK','DEF','MID','FWD'].forEach(function(pos){
    while(by[pos].length<need[pos]){
      var rest=pool.filter(function(p){return !used[p.id];}).sort(function(a,b){return score(b)-score(a);});
      if(!rest.length)break;
      var q=rest[0];used[q.id]=1;oop[q.id]=1;by[pos].push(q);
    }
  });
  var idx={GK:0,DEF:0,MID:0,FWD:0},slots=[],xi=[];
  F.forEach(function(s,i){var p=by[s[2]][idx[s[2]]++];slots.push({p:p,role:s[2]});if(p)xi.push(p);});
  var star=null,bo=-1;xi.forEach(function(p){if(p.pos!=='GK'){var o=ovrOf(p.pos,p.st);if(o>bo){bo=o;star=p;}}});
  return {slots:slots,xi:xi,oop:oop,star:star};
}
function slotOf(p,oopFlag,star,forceStar){
  var f=fitF(p.fit)*(oopFlag?.9:1),st={};
  ['spd','sht','pas','def','dri','gk'].forEach(function(k){st[k]=clamp(p.st[k]*f,.3,.99);});
  return {name:p.name,num:p.num,star:forceStar!=null?forceStar:star,st:st,skin:p.skin,hair:p.hair,hs:p.hs,pid:p.id};
}
function carXI(C){
  var x=pickXI(C.pool,C.form);
  var squad=x.slots.map(function(s){return slotOf(s.p,x.oop[s.p.id],s.p===x.star);});
  return {squad:squad,xi:x.xi,oop:x.oop,star:x.star};
}

/* ---------- el club visto por el motor ---------- */
function carAI(C,ti){
  var T=TEAMS[ti],F=FORMS[T.form],b=C.boost[ti]+C.ramp;
  return {form:T.form,tac:AI_TAC[T.id],squad:T.roster.map(function(r,i){
    var st=boostSt(mkStats(T,F[i][2],r[0],!!r[2]),b),lk=lookOf(r[0],T);
    return {name:r[0],num:r[1],star:!!r[2],st:st,skin:lk.skin,hair:lk.hair,hs:lk.hs,pid:null};
  })};
}
function carHeroSlot(pos,ti){
  var F=FORMS[TEAMS[ti].form],T=TEAMS[ti],i,last=-1,lastNon=-1;
  for(i=0;i<11;i++){if(F[i][2]!==pos)continue;last=i;if(!T.roster[i][2])lastNon=i;}
  return lastNon>=0?lastNon:last;
}
function heroSt(H){
  return {spd:H.a.spd/100,sht:H.a.sht/100,pas:H.a.pas/100,def:H.a.def/100,dri:H.a.dri/100,gk:.5};
}
function carHeroObj(H,ti){
  return {name:H.name,num:H.num,star:true,st:heroSt(H),skin:H.skin,hair:H.hair,hs:H.hs,pid:'hero',sup:H.sup};
}
function carHeroOvr(H){return ovrOf(H.pos,heroSt(H));}
function carSide(C,ti){
  if(ti===C.club){
    if(C.kind==='manager'){var x=carXI(C);C.xi=x.xi.map(function(p){return p.id;});return {squad:x.squad,form:C.form,tac:C.tac};}
    var s=carAI(C,ti),hs=carHeroSlot(C.hero.pos,ti);
    s.squad[hs]=carHeroObj(C.hero,ti);s.slot=hs;return s;
  }
  return carAI(C,ti);
}
/* configuración del motor: el equipo 0 es siempre el del usuario (o el local en simulaciones entre rivales) */
function carCfg(C,t0,t1,human,replay){
  var a=carSide(C,t0),b=carSide(C,t1);
  var cfg={home:t0,away:t1,diff:C.diff,halfLen:human?C.half:Math.min(C.half,90),auto:!human,noSuper:!human,replay:!!replay,
    squads:[a.squad,b.squad],forms:[a.form,b.form],tacs:[a.tac,b.tac]};
  if(C.kind==='player'&&a.slot!=null){cfg.lockSlot=a.slot;cfg.heroBias=38;}
  return cfg;
}
function carSimMatch(C,t0,t1,asUser){
  var w=newWorld(carCfg(C,t0,t1,false,false)),e=emptyInput(),n=0,cap=Math.min(C.half,90)*2*60*4;
  startKickoff(w,0);
  while(n<cap){step(w,e);n++;w.ev.length=0;if(w.state==='half')nextHalf(w);if(w.state==='full')break;}
  return w;
}
function carClubOvr(C,ti){
  var s=0,i;
  if(C.kind==='manager'&&ti===C.club){var x=pickXI(C.pool,C.form);x.xi.forEach(function(p){s+=ovrOf(p.pos,p.st);});return s/Math.max(1,x.xi.length);}
  var sd=carAI(C,ti),F=FORMS[TEAMS[ti].form];
  for(i=0;i<11;i++)s+=ovrOf(F[i][2],sd.squad[i].st);
  return s/11;
}
function carRanks(C){
  var l=[0,1,2,3].map(function(i){return {i:i,o:carClubOvr(C,i)};}).sort(function(a,b){return b.o-a.o;}),r=[];
  l.forEach(function(x,k){r[x.i]=k;});return r;
}

/* ---------- creación ---------- */
function carTable(){return [0,1,2,3].map(function(i){return {id:i,pj:0,g:0,e:0,p:0,gf:0,gc:0,pts:0};});}
function carBase(kind,club,diff,half){
  return {v:1,kind:kind,club:club,diff:diff,half:half,season:1,md:0,phase:'league',table:carTable(),log:[],scorers:{},boost:[0,0,0,0],ramp:0,
    hist:[],titles:{liga:0,final:0},fired:false,final:null,end:null,nid:1000,xi:[],made:Date.now()};
}
function carNewManager(name,club,diff,half){
  var C=carBase('manager',club,diff,half);
  C.mgr={name:name||'Mánager'};C.pool=mkPool(club,C);C.form=TEAMS[club].form;C.tac=AI_TAC[TEAMS[club].id];C.train='fis';
  C.money=15;C.conf=55;C.rec={w:0,d:0,l:0,gf:0,ga:0};C.market=[];
  C.obj=carObjective(C);C.market=carMarket(C,6);
  return C;
}
function carObjective(C){
  var r=carRanks(C)[C.club],pts=[12,9,7,5][r];
  return {pts:pts,text:'Sumar al menos '+pts+' puntos en la liga'};
}
function carHeroAttrs(pos,arch,alloc){
  var a={},A=null,i;
  for(i=0;i<ARCH.length;i++)if(ARCH[i].id===arch)A=ARCH[i];
  AK.forEach(function(k){a[k]=58+((POSMOD[pos]||{})[k]||0)+((A&&A.b[k])||0)+((alloc&&alloc[k])||0);a[k]=clamp(a[k],30,99);});
  return a;
}
function carNewPlayer(spec,club,diff,half){
  var C=carBase('player',club,diff,half);
  C.hero={name:spec.name||'Novato',pos:spec.pos,arch:spec.arch,num:spec.num||9,sup:spec.sup||'Estrella Fugaz',skin:spec.skin,hair:spec.hair,hs:spec.hs,age:18,
    a:carHeroAttrs(spec.pos,spec.arch,spec.alloc),lvl:1,xp:0,pts:0,rep:15,train:'sht',tp:0,
    s:{apps:0,g:0,a:0,rs:0,motm:0,cs:0,tk:0},t:{apps:0,g:0,a:0,rs:0,motm:0,cs:0,tk:0},obj:[]};
  C.rec={w:0,d:0,l:0,gf:0,ga:0};
  C.hero.obj=carHeroObjectives(C);
  return C;
}
function carHeroObjectives(C){
  var H=C.hero,s=C.season,o=[];
  if(H.pos==='FWD')o.push({k:'g',n:Math.min(8,3+Math.floor(s/2)),t:'Marcar {n} goles'},{k:'a',n:2,t:'Dar {n} asistencias'});
  else if(H.pos==='MID')o.push({k:'a',n:Math.min(6,2+Math.floor(s/2)),t:'Dar {n} asistencias'},{k:'g',n:Math.min(4,1+Math.floor(s/3)),t:'Marcar {n} goles'});
  else o.push({k:'cs',n:2,t:'Dejar la portería a cero {n} veces'},{k:'tk',n:Math.min(14,6+s),t:'Ganar {n} entradas'});
  o.push({k:'r',n:6.8,t:'Valoración media de {n} o más'});
  o.forEach(function(x){x.t=x.t.replace('{n}',x.n);x.done=false;});
  return o;
}
function carObjVal(C,o){
  var s=C.hero.s;
  switch(o.k){case 'g':return s.g;case 'a':return s.a;case 'cs':return s.cs;case 'tk':return s.tk;case 'r':return s.apps>=3?Math.round(s.rs/s.apps*10)/10:0;}
  return 0;
}

/* ---------- mercado y plantilla (mánager) ---------- */
function carMarket(C,n){
  var out=[],used=usedNames(C),i,r;
  for(i=0;i<n;i++){
    r=Math.random();var pos=r<.1?'GK':r<.4?'DEF':r<.75?'MID':'FWD';
    var ov=55+Math.random()*21+Math.min(8,(C.season-1)*1.5),age=18+Math.floor(Math.random()*16);
    var p=genPlayer(C,pos,ov,age,TEAMS[Math.floor(Math.random()*4)],used,C.nid++);
    p.price=playerValue(p);out.push(p);
  }
  return out.sort(function(a,b){return b.price-a.price;});
}
var NEEDMAX={GK:1,DEF:4,MID:5,FWD:3};
function carCount(C,pos){return C.pool.filter(function(p){return p.pos===pos;}).length;}
function carBuy(C,id){
  var k,p=null;
  for(k=0;k<C.market.length;k++)if(C.market[k].id===id){p=C.market[k];break;}
  if(!p)return {ok:false,msg:'Ese jugador ya no está en el mercado.'};
  if(C.pool.length>=18)return {ok:false,msg:'Plantilla completa (18). Vende a alguien primero.'};
  if(C.money<p.price)return {ok:false,msg:'No tienes presupuesto: faltan '+(Math.round((p.price-C.money)*2)/2)+' M.'};
  C.money=Math.round((C.money-p.price)*10)/10;
  C.market.splice(k,1);p.num=nextNum(C.pool);p.fit=100;p.pin=0;delete p.price;C.pool.push(p);
  return {ok:true,msg:p.name+' ficha por tu club.'};
}
function carSellValue(p){return Math.max(.5,Math.round(playerValue(p)*.7*2)/2);}
function carSell(C,id){
  var k,p=null;
  for(k=0;k<C.pool.length;k++)if(C.pool[k].id===id){p=C.pool[k];break;}
  if(!p)return {ok:false,msg:'Jugador no encontrado.'};
  if(C.pool.length<=14)return {ok:false,msg:'Necesitas al menos 14 jugadores en la plantilla.'};
  var need={GK:1,DEF:3,MID:3,FWD:2},F=FORMS[C.form],nf={GK:0,DEF:0,MID:0,FWD:0};
  F.forEach(function(s){nf[s[2]]++;});
  if(carCount(C,p.pos)-1<Math.max(need[p.pos],nf[p.pos]))return {ok:false,msg:'Te quedarías sin '+POSN[p.pos].toLowerCase()+'s suficientes para tu formación.'};
  var v=carSellValue(p);C.money=Math.round((C.money+v)*10)/10;C.pool.splice(k,1);
  return {ok:true,msg:p.name+' se marcha por '+v+' M.'};
}

/* ---------- liga ---------- */
function carSorted(C){
  return C.table.slice().sort(function(a,b){return b.pts-a.pts||(b.gf-b.gc)-(a.gf-a.gc)||b.gf-a.gf||a.id-b.id;});
}
function carRecord(C,h,a,gh,ga,tag){
  var H=C.table[h],A=C.table[a];
  H.pj++;A.pj++;H.gf+=gh;H.gc+=ga;A.gf+=ga;A.gc+=gh;
  if(gh>ga){H.g++;A.p++;H.pts+=3;}else if(gh<ga){A.g++;H.p++;A.pts+=3;}else{H.e++;A.e++;H.pts++;A.pts++;}
  C.log.push({md:C.md,h:h,a:a,gh:gh,ga:ga});
}
function carAddScorers(C,w,club0,club1){
  w.goals.forEach(function(g){
    if(g.own||!g.name)return;
    var club=g.team===0?club0:club1,e=Object.prototype.hasOwnProperty.call(C.scorers,g.name)?C.scorers[g.name]:null;
    if(!e)e=C.scorers[g.name]={t:club,g:0};
    e.g++;
  });
}
/* próximo partido del club del usuario (o null si no juega la final) */
function carNext(C){
  var i,fx;
  if(C.phase==='league'){
    fx=FIX[C.md];
    for(i=0;i<fx.length;i++)if(fx[i][0]===C.club||fx[i][1]===C.club)return {h:fx[i][0],a:fx[i][1],md:C.md,fin:false,opp:fx[i][0]===C.club?fx[i][1]:fx[i][0],home:fx[i][0]===C.club};
  }else if(C.phase==='final'){
    var t=carSorted(C);
    if(t[0].id===C.club||t[1].id===C.club)return {h:t[0].id,a:t[1].id,md:6,fin:true,opp:t[0].id===C.club?t[1].id:t[0].id,home:t[0].id===C.club};
  }
  return null;
}
function carPens(oa,ob){
  var pa=clamp(.72+(oa-ob)*.004,.55,.85),pb=clamp(.72+(ob-oa)*.004,.55,.85),a=0,b=0,i;
  for(i=0;i<5;i++){if(Math.random()<pa)a++;if(Math.random()<pb)b++;}
  var n=0;while(a===b&&n<12){if(Math.random()<pa)a++;if(Math.random()<pb)b++;n++;}
  if(a===b){if(Math.random()<.5)a++;else b++;}
  return {a:a,b:b,winner:a>b?0:1};
}

/* ---------- valoración y experiencia del protagonista ---------- */
function rateHero(p,gf,ga){
  var m=p.m,r=6;
  r+=Math.min(m.g,3)*1.0+Math.max(0,m.g-3)*.2;
  r+=Math.min(m.a,3)*.7;
  r+=Math.min(m.sot,4)*.12-Math.min(Math.max(0,m.sh-m.sot),3)*.06;
  if(m.pas>=4)r+=(m.pok/m.pas-.65)*1.4;
  r+=Math.min(m.tk,5)*.18-m.fo*.25+m.sup*.15;
  r+=gf>ga?.4:gf<ga?-.4:0;
  if(p.role==='DEF'){r+=ga===0?.7:-Math.min(.8,ga*.2);}
  else if(p.role==='MID'){r+=ga===0?.2:0;}
  if(m.pas+m.sh+m.tk<2)r-=.6;
  return Math.round(clamp(r,3,10)*10)/10;
}
function heroNeed(lvl){return 100+30*lvl;}
function heroGain(C,w,res,sim){
  var H=C.hero,p=w.hero,m=p.m,gf=w.score[0],ga=w.score[1];
  var rt=rateHero(p,gf,ga),motm=rt>=8.5;
  var xp=Math.round((rt-3)*14+m.g*20+m.a*12+(res==='w'?14:res==='d'?6:0)+(motm?15:0));
  if(sim)xp=Math.round(xp*.6);
  H.xp+=xp;var lv=0,pts=0;
  while(H.xp>=heroNeed(H.lvl)){H.xp-=heroNeed(H.lvl);H.lvl++;lv++;var gp=H.lvl%5===0?3:2;H.pts+=gp;pts+=gp;}
  ['s','t'].forEach(function(k){var s=H[k];s.apps++;s.g+=m.g;s.a+=m.a;s.rs+=rt;s.tk+=m.tk;if(motm)s.motm++;if(ga===0&&p.role!=='FWD')s.cs++;});
  H.tp++;var trained=null;
  if(H.tp>=3){H.tp=0;if(H.a[H.train]<99){H.a[H.train]++;trained=H.train;}}
  return {rating:rt,motm:motm,xp:xp,lv:lv,pts:pts,g:m.g,a:m.a,sh:m.sh,sot:m.sot,tk:m.tk,pas:m.pas,pok:m.pok,trained:trained,sim:!!sim,lvl:H.lvl};
}

/* ---------- final de un partido de carrera ---------- */
function carAfter(C,w,fx,sim){
  var me=C.club,mine=w.score[0],opp=w.score[1],oc=fx.opp;
  var res=mine>opp?'w':mine<opp?'l':'d';
  var gh=fx.h===me?mine:opp,ga=fx.h===me?opp:mine;
  var rep={fx:fx,res:res,mine:mine,opp:opp,goals:w.goals.slice(),fin:!!fx.fin,sim:!!sim,pens:null,seasonEnd:false,fired:false,other:null,money:0,conf:0};
  carAddScorers(C,w,me,oc);
  if(fx.fin){
    var win=res==='w'?me:res==='l'?oc:null;
    if(res==='d'){var pe=carPens(carClubOvr(C,me),carClubOvr(C,oc));rep.pens={me:pe.a,opp:pe.b,win:pe.winner===0};win=pe.winner===0?me:oc;}
    C.final={h:fx.h,a:fx.a,gh:gh,ga:ga,win:win,pens:rep.pens?{a:fx.h===me?rep.pens.me:rep.pens.opp,b:fx.h===me?rep.pens.opp:rep.pens.me}:null};
  }else{
    carRecord(C,fx.h,fx.a,gh,ga);
    C.rec[res==='w'?'w':res==='d'?'d':'l']++;C.rec.gf+=mine;C.rec.ga+=opp;
    var fl=FIX[C.md],i,od=null;
    for(i=0;i<fl.length;i++)if(fl[i][0]!==me&&fl[i][1]!==me)od=fl[i];
    if(od){var ow=carSimMatch(C,od[0],od[1]);carRecord(C,od[0],od[1],ow.score[0],ow.score[1]);carAddScorers(C,ow,od[0],od[1]);
      rep.other={h:od[0],a:od[1],gh:ow.score[0],ga:ow.score[1]};}
  }
  if(C.kind==='manager')carMgrAfter(C,w,rep);
  else rep.hero=heroGain(C,w,res,sim);
  if(fx.fin){carEndSeason(C);rep.seasonEnd=true;}
  else{
    C.md++;
    if(C.md>=6){
      C.phase='final';
      if(!carNext(C))carFinalSim(C,rep);
    }
  }
  if(C.kind==='manager'&&C.conf<=0)C.fired=true;
  rep.fired=!!C.fired;
  return rep;
}
function carFinalSim(C,rep){
  var t=carSorted(C),h=t[0].id,a=t[1].id,w=carSimMatch(C,h,a);
  carAddScorers(C,w,h,a);
  var win=w.score[0]>w.score[1]?h:w.score[0]<w.score[1]?a:null,pens=null;
  if(win==null){var pe=carPens(carClubOvr(C,h),carClubOvr(C,a));pens={a:pe.a,b:pe.b};win=pe.winner===0?h:a;}
  C.final={h:h,a:a,gh:w.score[0],ga:w.score[1],win:win,pens:pens};
  carEndSeason(C);if(rep)rep.seasonEnd=true;
}
function carMgrAfter(C,w,rep){
  var xi=C.xi||[],byId={},me=C.club,res=rep.res,home=rep.fx.home;
  C.pool.forEach(function(p){byId[p.id]=p;});
  w.players.forEach(function(q){if(q.team===0&&q.pid!=null&&byId[q.pid]){byId[q.pid].g+=q.m.g;byId[q.pid].a+=q.m.a;}});
  var tr=TRAINS[C.train];
  C.pool.forEach(function(p){
    var played=xi.indexOf(p.id)>=0;
    if(played){p.apps++;p.fit=Math.max(15,Math.round(p.fit-(14+Math.random()*10)));}
    else p.fit=Math.min(100,p.fit+22);
    if(C.train==='fis')p.fit=Math.min(100,p.fit+8);
    var f=ageF(p.age)*(played?1:.7);
    tr.k.forEach(function(k){if(k==='gk'&&p.pos!=='GK')return;p.st[k]=clamp(p.st[k]+.0035*f*(.7+Math.random()*.6),.3,.99);});
  });
  var inc=(rep.fx.fin?3:1.2)+(home?.4:0)+(res==='w'?2.5:res==='d'?1:0)-1;
  C.money=Math.round((C.money+inc)*10)/10;rep.money=Math.round(inc*10)/10;
  var dc=res==='w'?5:res==='l'?-5:0;
  C.conf=clamp(C.conf+dc,0,100);rep.conf=dc;
  C.market=carMarket(C,6);
}
function ageF(a){return a<=21?1.7:a<=24?1.25:a<=28?.9:a<=31?.45:.15;}

/* ---------- fin de temporada ---------- */
function carEndSeason(C){
  var t=carSorted(C),pos=0,i,row=null;
  for(i=0;i<4;i++)if(t[i].id===C.club){pos=i+1;row=t[i];}
  var league=pos===1,cup=C.final&&C.final.win===C.club;
  var e={s:C.season,pos:pos,pts:row.pts,gf:row.gf,gc:row.gc,league:league,cup:!!cup,rows:t.map(function(r){return {id:r.id,pj:r.pj,pts:r.pts,gf:r.gf,gc:r.gc};}),final:C.final,lines:[],prize:0};
  if(league)C.titles.liga++;if(cup)C.titles.final++;
  if(C.kind==='manager'){
    var prize=[10,6,3,1][pos-1]+(cup?6:0),ok=row.pts>=C.obj.pts;
    prize+=ok?5:0;
    C.money=Math.round((C.money+prize)*10)/10;e.prize=prize;
    var dc=(ok?15:-15)+(league?10:0)+(cup?5:0);
    C.conf=clamp(C.conf+dc,0,100);
    e.obj={ok:ok,text:C.obj.text,pts:row.pts};e.conf=dc;
    if(C.conf<=0)C.fired=true;
  }else{
    var H=C.hero,s=H.s,avg=s.apps?s.rs/s.apps:6;
    e.obj=H.obj.map(function(o){var v=carObjVal(C,o);o.done=v>=o.n;return {t:o.t,done:o.done,v:v,n:o.n};});
    var done=e.obj.filter(function(o){return o.done;}).length;
    var xpb=done*60;H.xp+=xpb;e.xpb=xpb;
    while(H.xp>=heroNeed(H.lvl)){H.xp-=heroNeed(H.lvl);H.lvl++;H.pts+=H.lvl%5===0?3:2;}
    var dr=Math.round((avg-6)*6+s.g*.8+s.a*.5+done*5+(league?8:0)+(cup?6:0));
    H.rep=clamp(H.rep+dr,0,100);e.rep=dr;e.avg=Math.round(avg*10)/10;e.hs=JSON.parse(JSON.stringify(s));
    var rk=carRanks(C),gates=[55,38,20,0];e.offers=[];
    [0,1,2,3].forEach(function(ti){if(ti!==C.club&&H.rep>=gates[rk[ti]])e.offers.push(ti);});
    e.rk=rk;
  }
  C.hist.push({s:C.season,pos:pos,pts:row.pts,league:league,cup:!!cup,club:C.club});
  C.end=e;C.phase='done';
}
function carSwitchClub(C,ti){
  if(C.kind!=='player'||ti===C.club)return false;
  C.club=ti;return true;
}
function carStartSeason(C){
  C.season++;C.md=0;C.phase='league';C.table=carTable();C.log=[];C.scorers={};C.final=null;C.end=null;C.xi=[];
  C.ramp=Math.min(.05,.006*(C.season-1));
  C.boost=C.boost.map(function(b){return clamp(b+rnd(-.012,.012),-.05,.05);});
  C.rec={w:0,d:0,l:0,gf:0,ga:0};
  var k;
  if(C.kind==='manager'){
    C.pool.forEach(function(p){
      p.age++;p.fit=100;p.g=0;p.a=0;p.apps=0;
      ['spd','sht','pas','def','dri','gk'].forEach(function(key){
        if(key==='gk'&&p.pos!=='GK')return;
        var d=p.age<=23?rnd(.004,.03):p.age<=29?rnd(-.006,.012):-rnd(.005,.025);
        p.st[key]=clamp(p.st[key]+d,.3,.99);
      });
    });
    C.obj=carObjective(C);C.market=carMarket(C,6);
  }else{
    var H=C.hero;H.age++;
    if(H.age>=30)for(k=0;k<AK.length;k++)H.a[AK[k]]=Math.max(30,H.a[AK[k]]-(AK[k]==='spd'?2:1));
    H.s={apps:0,g:0,a:0,rs:0,motm:0,cs:0,tk:0};H.obj=carHeroObjectives(C);
  }
}
function carSpend(C,k){
  var H=C.hero;
  if(!H||H.pts<=0||H.a[k]>=99)return false;
  H.a[k]++;H.pts--;return true;
}

/* ---------- limpieza de partidas guardadas o importadas ----------
   Un código de guardado puede venir de cualquiera. Por eso la carrera se reconstruye campo a campo:
   los números solo como números, los textos sin los símbolos < > " ` que sirven para colar HTML y nada de
   campos desconocidos. Si falta algo imprescindible, la partida entera se rechaza.
   OJO: si añades un campo a la carrera, añádelo también aquí (tests/segtest.js lo comprueba). */
function clObj(v){return !!v&&typeof v==='object'&&!Array.isArray(v);}
function clHas(o,k){return typeof k==='string'&&Object.prototype.hasOwnProperty.call(o,k);}
function clIsNum(v){return typeof v==='number'&&isFinite(v);}
function clNum(v,min,max,def){return clIsNum(v)?clamp(v,min,max):def;}
function clInt(v,min,max,def){return clIsNum(v)?clamp(Math.round(v),min,max):def;}
function clTeam(v){return v===0||v===1||v===2||v===3;}
function clText(v,max,def){
  var s=typeof v==='string'?v.replace(/[\u0000-\u001f\u007f<>"`]/g,''):'';
  return s.trim().slice(0,max)||def;
}
function clColor(v,def){return typeof v==='string'&&/^#[0-9a-fA-F]{3,8}$/.test(v)?v:def;}
function clList(v,max,fn){return (Array.isArray(v)?v.slice(-max):[]).map(fn).filter(function(x){return x!==null;});}
/* grupo de números: si falta uno, no vale */
function clNums(v,keys,min,max){
  if(!clObj(v))return null;
  var o={},i;
  for(i=0;i<keys.length;i++){if(!clIsNum(v[keys[i]]))return null;o[keys[i]]=clamp(v[keys[i]],min,max);}
  return o;
}
/* igual, pero lo que falte vale 0 */
function clCounts(v,keys){
  var o={};v=clObj(v)?v:{};
  keys.forEach(function(k){o[k]=clNum(v[k],-1e9,1e9,0);});
  return o;
}
function clPlayer(p){
  var st=clObj(p)&&clNums(p.st,['spd','sht','pas','def','dri','gk'],0,1);
  if(!st||!clHas(POSN,p.pos))return null;
  var o={id:clInt(p.id,0,1e12,0),name:clText(p.name,40,'Jugador'),num:clInt(p.num,0,99,0),pos:p.pos,age:clInt(p.age,10,999,25),st:st,
    fit:clNum(p.fit,0,100,100),pin:p.pin===1||p.pin===-1?p.pin:0,star:!!p.star,g:clInt(p.g,0,1e6,0),a:clInt(p.a,0,1e6,0),apps:clInt(p.apps,0,1e6,0),
    skin:clColor(p.skin,SKINS[1]),hair:clColor(p.hair,'#222222'),hs:clInt(p.hs,0,3,0)};
  if(p.price!==undefined)o.price=clNum(p.price,0,1e6,1);
  return o;
}
var CL_STATS=['apps','g','a','rs','motm','cs','tk'];
function clHero(H){
  if(!clObj(H)||!clHas(POSMOD,H.pos))return null;
  var a=clNums(H.a,AK,0,99),n=clNums(H,['lvl','xp','pts','rep'],0,1e9);
  if(!a||!n||!clObj(H.s)||!clObj(H.t)||!Array.isArray(H.obj))return null;
  var arch=ARCH.some(function(x){return x.id===H.arch;})?H.arch:'fin';
  return {name:clText(H.name,40,'Novato'),pos:H.pos,arch:arch,num:clInt(H.num,0,99,9),sup:clText(H.sup,30,'Estrella Fugaz'),
    skin:clColor(H.skin,SKINS[1]),hair:clColor(H.hair,'#222222'),hs:clInt(H.hs,0,3,1),age:clInt(H.age,10,999,18),
    a:a,lvl:clInt(n.lvl,1,1e6,1),xp:n.xp,pts:clInt(n.pts,0,1e6,0),rep:clNum(n.rep,0,100,15),train:AK.indexOf(H.train)>=0?H.train:'sht',tp:clInt(H.tp,0,3,0),
    s:clCounts(H.s,CL_STATS),t:clCounts(H.t,CL_STATS),
    obj:clList(H.obj,10,function(o){
      return clObj(o)&&['g','a','cs','tk','r'].indexOf(o.k)>=0?{k:o.k,n:clNum(o.n,0,1e4,1),t:clText(o.t,80,'Objetivo'),done:!!o.done}:null;
    })};
}
function clFinal(f){
  if(!clObj(f)||!clTeam(f.h)||!clTeam(f.a)||!clTeam(f.win))return null;
  return {h:f.h,a:f.a,gh:clInt(f.gh,0,999,0),ga:clInt(f.ga,0,999,0),win:f.win,pens:clObj(f.pens)?clCounts(f.pens,['a','b']):null};
}
/* resumen de fin de temporada */
function clEnd(e,mgr){
  if(!clObj(e)||(mgr?!clObj(e.obj):!(Array.isArray(e.obj)&&clObj(e.hs))))return null;
  var o={s:clInt(e.s,1,1e6,1),pos:clInt(e.pos,1,4,4),pts:clInt(e.pts,0,999,0),gf:clInt(e.gf,0,9999,0),gc:clInt(e.gc,0,9999,0),
    league:!!e.league,cup:!!e.cup,final:clFinal(e.final),lines:[],prize:clNum(e.prize,-1e9,1e9,0),
    rows:clList(e.rows,4,function(r){return clObj(r)&&clTeam(r.id)?{id:r.id,pj:clInt(r.pj,0,999,0),pts:clInt(r.pts,0,999,0),gf:clInt(r.gf,0,9999,0),gc:clInt(r.gc,0,9999,0)}:null;})};
  if(mgr){
    o.obj={ok:!!e.obj.ok,text:clText(e.obj.text,80,'Objetivo de la temporada'),pts:clInt(e.obj.pts,0,999,0)};
    o.conf=clNum(e.conf,-1000,1000,0);
  }else{
    o.obj=clList(e.obj,10,function(x){return clObj(x)?{t:clText(x.t,80,'Objetivo'),done:!!x.done,v:clNum(x.v,0,1e6,0),n:clNum(x.n,0,1e6,0)}:null;});
    o.xpb=clNum(e.xpb,0,1e6,0);o.rep=clNum(e.rep,-1000,1000,0);o.avg=clNum(e.avg,0,10,6);o.hs=clCounts(e.hs,CL_STATS);
    o.offers=clList(e.offers,4,function(t){return clTeam(t)?t:null;});
    o.rk=[0,1,2,3].map(function(i){return clInt(Array.isArray(e.rk)?e.rk[i]:i,0,3,i);});
  }
  return o;
}
/* devuelve una copia limpia de la carrera, o null si no es una carrera utilizable */
function carClean(C){
  if(!clObj(C)||C.v!==1||(C.kind!=='manager'&&C.kind!=='player')||!clTeam(C.club))return null;
  if(!Array.isArray(C.table)||C.table.length!==4||!C.table.every(clObj)||!Array.isArray(C.boost))return null;
  if((C.phase!=='league'&&C.phase!=='final'&&C.phase!=='done')||!clIsNum(C.season)||!clIsNum(C.md))return null;
  if(C.phase==='league'&&!(C.md>=0&&C.md<FIX.length&&C.md===Math.floor(C.md)))return null;
  var mgr=C.kind==='manager',scorers={};
  if(clObj(C.scorers))Object.keys(C.scorers).slice(0,300).forEach(function(k){
    var e=C.scorers[k],n=clText(k,40,'');
    if(n&&n!=='__proto__'&&clObj(e)&&clTeam(e.t))scorers[n]={t:e.t,g:clInt(e.g,0,1e6,0)};
  });
  var D={v:1,kind:C.kind,club:C.club,diff:clInt(C.diff,0,DIFFS.length-1,1),half:clInt(C.half,30,600,120),
    season:clInt(C.season,1,1e6,1),md:clInt(C.md,0,FIX.length,0),phase:C.phase,
    table:C.table.map(function(r,i){var o=clCounts(r,['pj','g','e','p','gf','gc','pts']);o.id=i;return o;}),
    log:clList(C.log,100,function(l){return clObj(l)&&clTeam(l.h)&&clTeam(l.a)?{md:clInt(l.md,0,99,0),h:l.h,a:l.a,gh:clInt(l.gh,0,999,0),ga:clInt(l.ga,0,999,0)}:null;}),
    scorers:scorers,boost:[0,1,2,3].map(function(i){return clNum(C.boost[i],-.2,.2,0);}),ramp:clNum(C.ramp,0,.2,0),
    hist:clList(C.hist,500,function(h){return clObj(h)&&clTeam(h.club)?{s:clInt(h.s,1,1e6,1),pos:clInt(h.pos,1,4,4),pts:clInt(h.pts,0,999,0),league:!!h.league,cup:!!h.cup,club:h.club}:null;}),
    titles:clCounts(C.titles,['liga','final']),fired:!!C.fired,final:clFinal(C.final),end:C.end?clEnd(C.end,mgr):null,
    nid:clInt(C.nid,0,1e12,1000),xi:clList(C.xi,40,function(x){return clIsNum(x)?x:null;}),made:clNum(C.made,0,1e15,0),
    rec:clCounts(C.rec,['w','d','l','gf','ga'])};
  if(D.phase==='done'&&!D.end)return null;
  if(mgr){
    if(!clObj(C.mgr)||!Array.isArray(C.pool)||C.pool.length<11||C.pool.length>40||!clHas(FORMS,C.form)||!clHas(TACS,C.tac)||!clHas(TRAINS,C.train)||
      !clIsNum(C.money)||!clIsNum(C.conf)||!clObj(C.obj)||!clIsNum(C.obj.pts))return null;
    D.pool=C.pool.map(clPlayer);
    if(D.pool.indexOf(null)>=0)return null;
    D.mgr={name:clText(C.mgr.name,40,'Mánager')};D.form=C.form;D.tac=C.tac;D.train=C.train;
    D.money=clNum(C.money,-1e9,1e9,0);D.conf=clNum(C.conf,0,100,0);
    D.market=clList(C.market,30,clPlayer);
    var pts=clInt(C.obj.pts,0,99,9);
    D.obj={pts:pts,text:clText(C.obj.text,80,'Sumar al menos '+pts+' puntos en la liga')};
  }else{
    D.hero=clHero(C.hero);
    if(!D.hero)return null;
  }
  return D;
}

/* ---------- guardado ---------- */
var CAR_BAK=CAR_KEY+'_anterior',CAR_BAD=CAR_KEY+'_danada';
function carSave(C){
  try{localStorage.setItem(CAR_KEY,JSON.stringify(C));return true;}catch(e){return false;}
}
function carRead(key){
  try{var s=localStorage.getItem(key);return s?carClean(JSON.parse(s)):null;}catch(e){return null;}
}
function carLoad(){return carRead(CAR_KEY);}
function carBackupLoad(){return carRead(CAR_BAK);}
function carExists(){try{return !!localStorage.getItem(CAR_KEY);}catch(e){return false;}}
/* antes de sustituir la carrera se guarda una copia de la que había; si no se puede leer,
   se aparta sin pisar la copia buena. Devuelve false si había carrera y no se ha podido copiar */
function carBackup(){
  var s;
  try{s=localStorage.getItem(CAR_KEY);}catch(e){return true;}
  if(!s)return true;
  try{localStorage.setItem(carLoad()?CAR_BAK:CAR_BAD,s);return true;}catch(e){return false;}
}
/* recupera la copia; la que estaba en uso pasa a ser la copia, así que se puede deshacer */
function carRestore(){
  var old=carBackupLoad();if(!old)return null;
  try{
    var cur=localStorage.getItem(CAR_KEY),dest=carLoad()?CAR_BAK:CAR_BAD;
    localStorage.setItem(CAR_KEY,JSON.stringify(old));
    if(cur)localStorage.setItem(dest,cur);
  }catch(e){return null;}
  return old;
}
function carValid(C){return !!carClean(C);}
function carClear(){try{localStorage.removeItem(CAR_KEY);}catch(e){}}
function carExport(C){
  var s=JSON.stringify(C);
  try{return 'SS1.'+btoa(unescape(encodeURIComponent(s)));}catch(e){return '';}
}
function carImport(code){
  try{
    code=String(code||'').replace(/\s+/g,'');
    if(code.indexOf('SS1.')!==0||code.length>2e6)return null;
    return carClean(JSON.parse(decodeURIComponent(escape(atob(code.slice(4))))));
  }catch(e){return null;}
}

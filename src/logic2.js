/* ===== parte 2: balón, posesión, pases, tiros, entradas, faltas, saques, supertécnicas, portero ===== */
/* control humano: en la carrera de jugador queda fijo en tu futbolista */
function setCtl(w,p){w.ctl=w.hero?w.hero:p;}
function setOwner(w,p){
  var b=w.ball,got=false;
  if(b.owner)b.owner.hasBall=false;
  if(b.kind==='pass'||b.kind==='lob'||b.kind==='through'||b.kind==='gk'){
    if(b.lastP&&b.lastP.team===p.team&&b.lastP!==p){w.stats[p.team].passOk++;w.spirit[p.team]=Math.min(100,w.spirit[p.team]+3);
      b.lastP.m.pok++;p.recvFrom=b.lastP;p.recvT=w.t;got=true;}
  }
  if(!got)p.recvFrom=null;
  b.owner=p;p.hasBall=true;b.lastTeam=p.team;b.lastP=p;b.target=null;b.super=null;b.curve=0;b.kind='';b.ast=null;
  b.z=0;b.vz=0;w.poss=p.team;
  if(p.team===0&&p.role!=='GK'&&!w.cfg.auto)setCtl(w,p);
  p.charge=0;
}
function releaseBall(w){var b=w.ball;if(b.owner){b.owner.hasBall=false;b.owner=null;}}

function kickBall(w,p,vx,vy,vz,kind,target){
  var b=w.ball,sp=hyp(vx,vy)||1;
  if(kind==='shot'||kind==='head'||kind==='super'){
    var pk=b.kind,pl=b.lastP,c=null;
    if(!b.owner&&(pk==='pass'||pk==='lob'||pk==='through')&&pl&&pl.team===p.team&&pl!==p)c=pl;
    else if(p.recvFrom&&w.t-p.recvT<6)c=p.recvFrom;
    b.ast=c;
  }else if(kind!=='head')b.ast=null;
  releaseBall(w);
  /* sale 12 px por delante, pero nunca ya pasada la línea de fondo: si no, el cruce no se detecta */
  b.x=clamp(p.x+vx/sp*12,0,PL);b.y=p.y+vy/sp*12;b.z=0;
  b.vx=vx;b.vy=vy;b.vz=vz;
  b.lastTeam=p.team;b.lastP=p;b.target=target||null;b.kind=kind;b.curve=0;b.protect=0;b.gkSkip=0;b.super=null;
  p.kickT=0.32;p.an=1;p.anT=0.28;p.face=Math.atan2(vy,vx);p.holdT=0;p.forceShot=false;
  w.poss=p.team;
  emit(w,'kick',{kind:kind,sp:sp});
  if(target&&p.team===0&&target.role!=='GK'&&!w.cfg.auto&&(kind==='pass'||kind==='lob'||kind==='through')){setCtl(w,target);w.switchLock=0.5;}
}

function nearestOppDist(w,p){
  var m=999,i,o;
  for(i=0;i<22;i++){o=w.players[i];if(o.team===p.team)continue;var d=hyp(o.x-p.x,o.y-p.y);if(d<m)m=d;}
  return m;
}
/* distancia mínima de un rival al segmento a->b (solo tramo interior) */
function laneOpen(w,a,tx,ty){
  var dx=tx-a.x,dy=ty-a.y,L2=dx*dx+dy*dy,m=100,i,o;
  if(L2<1)return 100;
  for(i=0;i<22;i++){o=w.players[i];if(o.team===a.team)continue;
    var t=((o.x-a.x)*dx+(o.y-a.y)*dy)/L2;if(t<0.08||t>0.97)continue;
    var d=hyp(o.x-(a.x+dx*t),o.y-(a.y+dy*t));if(d<m)m=d;}
  return m;
}

function doPass(w,p,m,kind,errMul){
  var d,tx=m.x,ty=m.y,dx,dy;
  d=hyp(m.x-p.x,m.y-p.y);
  if(kind==='through'){var t=clamp(d/520,0.3,1.1);tx=m.x+m.vx*t*1.3+dirOf(p.team)*40;ty=m.y+m.vy*t;}
  else{var tt=clamp(d/600,0.2,0.8);tx=m.x+m.vx*tt*0.7;ty=m.y+m.vy*tt*0.7;}
  tx=clamp(tx,6,PL-6);ty=clamp(ty,6,PW-6);
  dx=tx-p.x;dy=ty-p.y;d=hyp(dx,dy);
  var ang=Math.atan2(dy,dx),err=(1-p.st.pas)*0.16*(errMul||1)*(0.6+d/700);
  ang+=(Math.random()+Math.random()-1)*err;
  var vz=0,sp;
  if(kind==='lob'){var T=clamp(0.55+d/520,0.7,1.7)*(GRAV/w.g);vz=w.g*T/2;sp=d*AIR_K/(1-Math.exp(-AIR_K*T));}
  else{var bk=BALL_K*w.drag;sp=clamp(d*bk+190,260,620*w.drag);if(kind==='through')sp=clamp(d*bk+230,300,640*w.drag);}
  w.stats[p.team].passes++;p.m.pas++;
  kickBall(w,p,Math.cos(ang)*sp,Math.sin(ang)*sp,vz,kind,m);
}
function doPassDir(w,p,dx,dy,sp){
  var l=hyp(dx,dy)||1;w.stats[p.team].passes++;p.m.pas++;
  kickBall(w,p,dx/l*sp,dy/l*sp,0,'pass',null);
}

function doShot(w,p,power,aimY,pressure){
  var gx=oppGX(p.team),ty=GC+aimY*58,dx=gx-p.x,dy=ty-p.y,ang=Math.atan2(dy,dx);
  var aim=p.team===1?w.diff.aim:1,acc=p.st.sht;
  var dgs=hyp(gx-p.x,GC-p.y);
  var err=(1-acc*0.85)*(0.05+0.11*power)*(2-aim)*(1+(pressure||0)*0.4)*(0.9+dgs/150)*1.5;
  ang+=(Math.random()+Math.random()-1)*err*1.6;
  var sp=480+560*power*(0.85+0.15*acc);
  var vz=20+rnd(0,35)+(power>0.8&&Math.random()<0.35?70:0);
  var yAt=p.y+Math.tan(ang)*(gx-p.x);
  w.stats[p.team].shots++;p.m.sh++;
  if(Math.cos(ang)*dirOf(p.team)>0&&yAt>GY0-6&&yAt<GY1+6){w.stats[p.team].sot++;p.m.sot++;}
  w.spirit[p.team]=Math.min(100,w.spirit[p.team]+4);
  kickBall(w,p,Math.cos(ang)*sp,Math.sin(ang)*sp,vz,'shot',null);
  emit(w,'shot',{team:p.team,power:power});
}

/* ---------- entradas y faltas ---------- */
function startTackle(w,p,slide,ax,ay){
  if(p.tackleT>0||p.stunT>0||p.recT>0||p.tackleCD>0||p.hasBall||p.role==='GK')return false;
  var b=w.ball,tx=b.x-p.x,ty=b.y-p.y,d=hyp(tx,ty),a;
  if(ax!==undefined&&hyp(ax,ay)>0.3&&d>40)a=Math.atan2(ay,ax);else a=d>1?Math.atan2(ty,tx):p.face;
  p.tackleT=slide?0.5:0.24;p.tackleCD=slide?1.4:0.7;p.slide=!!slide;
  p.tdx=Math.cos(a);p.tdy=Math.sin(a);p.tkHit=false;
  var sp=slide?260:175;p.vx=p.tdx*sp;p.vy=p.tdy*sp;p.face=a;
  p.an=slide?2:7;p.anT=p.tackleT;
  return true;
}
function resolveTackle(w,p){
  var b=w.ball,o=b.owner;
  if(p.tkHit)return;
  var reach=p.slide?25:19;
  if(o&&o.team!==p.team){
    if(hyp(b.x-p.x,b.y-p.y)<reach||hyp(o.x-p.x,o.y-p.y)<reach){
      p.tkHit=true;
      var behind=Math.cos(angDiff(o.face,Math.atan2(p.y-o.y,p.x-o.x)))<-0.2;
      var chance=0.42+0.55*(p.st.def-o.st.dri)+(p.slide?0.08:0)+(behind?0.12:0);
      if(o.burst>0)chance=0;
      if(o.team===1&&!w.cfg.auto)chance-=(w.diff.react-0.75)*0.15;
      if(Math.random()<chance){
        releaseBall(w);
        o.stunT=0.45;o.an=5;o.anT=0.45;
        if(!p.slide){setOwner(w,p);}
        else{b.vx=p.tdx*210+rnd(-30,30);b.vy=p.tdy*210+rnd(-30,30);b.vz=0;b.lastTeam=p.team;b.lastP=p;b.kind='';p.kickT=0.1;}
        w.stats[p.team].tackles++;p.m.tk++;w.spirit[p.team]=Math.min(100,w.spirit[p.team]+7);
        emit(w,'tackle',{team:p.team,ok:true});
      }else{
        var fp=(p.slide?0.5:0.14)*(behind?1.5:1);
        emit(w,'tackle',{team:p.team,ok:false});
        if(Math.random()<fp){awardFoul(w,p,o);return;}
        p.recT=p.slide?0.5:0.15;
      }
    }
  }else if(!o){
    if(hyp(b.x-p.x,b.y-p.y)<reach&&b.z<12){
      p.tkHit=true;
      b.vx=p.tdx*270+rnd(-40,40);b.vy=p.tdy*270+rnd(-40,40);b.lastTeam=p.team;b.lastP=p;b.target=null;b.kind='';
      emit(w,'kick',{kind:'clear',sp:270});
    }
  }
}
function inPenArea(team,x,y){
  if(y<PEN_Y0||y>PEN_Y1)return false;
  return team===0?x<PEN_D:x>PL-PEN_D;
}
function awardFoul(w,fouler,victim){
  w.stats[fouler.team].fouls++;fouler.m.fo++;
  emit(w,'foul',{team:fouler.team,name:fouler.name,vname:victim.name});
  if(inPenArea(fouler.team,victim.x,victim.y)){
    var px=fouler.team===0?SPOT:PL-SPOT;
    startRestart(w,'penalty',victim.team,px,GC);
  }else{
    startRestart(w,'freekick',victim.team,clamp(victim.x,10,PL-10),clamp(victim.y,10,PW-10));
  }
}

/* ---------- reinicios de juego ---------- */
function pickTaker(w,type,team,x,y){
  var c=[],i,p,best=null,bs=-1e9,hr=w.hero;
  for(i=0;i<22;i++){p=w.players[i];if(p.team===team)c.push(p);}
  if(type==='goalkick')return c[0];
  if(hr&&team===0){
    if(type==='penalty'||(type==='freekick'&&hyp(oppGX(0)-x,GC-y)<330)||(type==='corner'&&hr.role==='MID')||(type==='kickoff'&&hr.role==='FWD'))return hr;
  }
  for(i=0;i<c.length;i++){p=c[i];if(p.role==='GK')continue;var d=hyp(p.x-x,p.y-y),s;
    if(type==='kickoff')s=(p.role==='FWD'?1000:0)+p.i;
    else if(type==='corner')s=p.st.pas*200+(p.role==='DEF'?-100:0)-d*0.05;
    else if(type==='penalty')s=p.st.sht*300+(p.star?200:0);
    else if(type==='freekick'){var dg=hyp(oppGX(team)-x,GC-y);s=dg<300?(p.st.sht*250+(p.star?150:0)-d*0.1):-d;}
    else s=-d;
    if(s>bs){bs=s;best=p;}}
  return best;
}
function startRestart(w,type,team,x,y){
  if(w.timeUp&&type!=='kickoff'){
    if(type!=='penalty'){endHalf(w);return;}
  }
  var b=w.ball,i,p;
  releaseBall(w);
  b.x=x;b.y=y;b.px=x;b.py=y;b.z=0;b.vx=b.vy=b.vz=0;b.super=null;b.target=null;b.curve=0;b.kind='';
  w.state='dead';w.stateT=0;w.cine=null;w.poss=team;b.lastTeam=team;
  var wait={kickoff:2.4,penalty:2.8,corner:2.2,goalkick:1.4,freekick:1.8,throw:1.2}[type]||1.4;
  w.restart={type:type,team:team,x:x,y:y,taker:null,wait:wait,wall:[]};
  w.restart.taker=pickTaker(w,type,team,x,y);
  for(i=0;i<22;i++){p=w.players[i];p.tackleT=0;p.stunT=0;p.recT=0;p.burst=0;p.charge=0;p.diveT=0;p.force=false;p.noSave=false;p.holdT=0;p.forceShot=false;p.anT=0;p.an=0;}
  if(type==='freekick'){
    var dteam=1-team,gxx=ownGX(dteam);
    if(hyp(gxx-x,GC-y)<330){
      var cand=[];for(i=0;i<22;i++){p=w.players[i];if(p.team===dteam&&p.role!=='GK')cand.push(p);}
      cand.sort(function(a,c){return hyp(a.x-x,a.y-y)-hyp(c.x-x,c.y-y);});
      w.restart.wall=cand.slice(0,3).map(function(q){return q.id;});
    }
  }
  var tk=w.restart.taker;
  if(!w.cfg.auto){
    if(team===0&&tk.role!=='GK')setCtl(w,tk);
    else{var bp=null,bd=1e9;for(i=0;i<11;i++){p=w.players[i];if(p.role==='GK')continue;var dd=hyp(p.x-x,p.y-y);if(dd<bd){bd=dd;bp=p;}}setCtl(w,bp);}
  }
  emit(w,'restart',{type:type,team:team});
}
function startKickoff(w,team){
  startRestart(w,'kickoff',team,PL/2,PW/2);
  var i,p;
  for(i=0;i<22;i++){p=w.players[i];var t=restartTarget(w,p);p.x=t[0];p.y=t[1];p.vx=p.vy=0;p.face=p.team===0?0:Math.PI;}
  var tk=w.restart.taker;tk.x=PL/2-dirOf(tk.team)*8;tk.y=PW/2;
}

function formTarget(w,p){
  var team=p.team,b=w.ball,f=p.form;
  var bu=team===0?b.x/PL:1-b.x/PL,bv=b.y/PW,atk=w.poss===team,u,v,k;
  if(atk){
    k=p.role==='DEF'?0.5:p.role==='MID'?0.75:0.9;
    u=f[0]+(bu-0.45)*k+(p.role==='FWD'?0.08:p.role==='MID'?0.03:0);
    if(p.role==='FWD')u=Math.max(u,Math.min(0.9,bu+0.10));
    else if(p.role==='MID')u=Math.max(u,Math.min(0.8,bu-0.02));
    v=f[1]+(bv-0.5)*0.20;
  }else{
    k=p.role==='DEF'?0.55:p.role==='MID'?0.6:0.5;
    u=f[0]+(bu-0.5)*k;
    if(p.role==='FWD')u=Math.max(f[0]-0.15+(bu-0.5)*0.4,0.38);
    v=f[1]+(bv-0.5)*0.3;
  }
  var cap=p.role==='DEF'?0.62:p.role==='MID'?0.86:0.94;
  if(p.role!=='GK')u+=w.tac[team].d;
  u=clamp(u,p.role==='GK'?0.02:0.06,cap);
  v=clamp(v,0.04,0.96);
  return team===0?[u*PL,v*PW]:[(1-u)*PL,v*PW];
}
function restartTarget(w,p){
  var R=w.restart,b=w.ball,t=R.type,team=p.team,atk=R.team===team,pos=formTarget(w,p),d,k;
  if(p.role==='GK'){var gx=ownGX(team);return [gx+dirOf(team)*(t==='penalty'&&!atk?4:14),GC];}
  if(t==='kickoff'){
    pos[0]=team===0?Math.min(pos[0],PL/2-16):Math.max(pos[0],PL/2+16);
    if(!atk){d=hyp(pos[0]-PL/2,pos[1]-PW/2);if(d<CC_R+10){k=(CC_R+10)/Math.max(d,1);pos[0]=PL/2+(pos[0]-PL/2)*k;pos[1]=PW/2+(pos[1]-PW/2)*k;
      pos[0]=team===0?Math.min(pos[0],PL/2-16):Math.max(pos[0],PL/2+16);}}
  }else if(t==='corner'){
    var tg=oppGX(R.team),dr=dirOf(R.team),slot=p.i%6;
    var ds=[25,45,70,95,50,110],ys=[300,380,340,255,430,360];
    if(atk){if(p.role==='MID'||p.role==='FWD'){pos=[tg-dr*ds[slot],ys[slot]];}else{pos[0]=team===0?Math.min(pos[0],PL*0.55):Math.max(pos[0],PL*0.45);}}
    else if(p.role==='DEF'||p.role==='MID'){var ds2=[18,30,45,62,82,100],ys2=[300,380,340,260,420,360];pos=[tg-dr*ds2[slot],ys2[slot]];}
  }else if(t==='penalty'){
    var gx2=oppGX(R.team),lx=gx2-dirOf(R.team)*(PEN_D+20);
    if(p!==R.taker){var inside=team===0?(R.team===0?pos[0]>lx:pos[0]>lx):0;
      if(R.team===0){pos[0]=Math.min(pos[0],lx);}else{pos[0]=Math.max(pos[0],lx);}
      if(pos[1]>PEN_Y0-10&&pos[1]<PEN_Y1+10){if(R.team===0)pos[0]=Math.min(pos[0],lx);else pos[0]=Math.max(pos[0],lx);}}
  }else{
    if(t==='freekick'&&R.wall.indexOf(p.id)>=0){
      var gx3=ownGX(team),ux=gx3-R.x,uy=GC-R.y,ul=hyp(ux,uy)||1,wi=R.wall.indexOf(p.id);
      pos=[R.x+ux/ul*95-uy/ul*(wi-1)*11,R.y+uy/ul*95+ux/ul*(wi-1)*11];
    }else if(!atk){
      d=hyp(pos[0]-R.x,pos[1]-R.y);if(d<85){k=85/Math.max(d,1);pos[0]=R.x+(pos[0]-R.x)*k;pos[1]=R.y+(pos[1]-R.y)*k;}
    }
  }
  pos[0]=clamp(pos[0],14,PL-14);pos[1]=clamp(pos[1],14,PW-14);
  return pos;
}
function stepDead(w,inp){
  w.stateT+=DT;
  var R=w.restart,tk=R.taker,b=w.ball,i,p;
  for(i=0;i<22;i++){p=w.players[i];
    if(p.role==='GK'){var t0=restartTarget(w,p);goTo(w,p,t0[0],t0[1],false);}
    else if(p===tk)goTo(w,p,b.x-dirOf(p.team)*4*(R.type==='throw'?0:1),b.y,w.stateT>R.wait*0.5);
    else{var t=restartTarget(w,p);goTo(w,p,t[0],t[1],hyp(t[0]-p.x,t[1]-p.y)>70);}
  }
  movePlayers(w);separate(w);
  var near=hyp(tk.x-b.x,tk.y-b.y)<(R.type==='goalkick'?22:16);
  if((w.stateT>R.wait&&near)||w.stateT>R.wait+6){
    var ty=R.type;
    b.px=b.x;b.py=b.y;setOwner(w,tk);
    w.state='play';b.protect=1.1;
    tk.holdT=(tk===w.ctl&&!w.cfg.auto)?0:rnd(0.5,1.1);
    if(ty==='penalty'){tk.forceShot=true;tk.holdT=tk===w.ctl&&!w.cfg.auto?0:0.5;}
    if(ty==='kickoff'||ty==='throw'||ty==='goalkick')tk.face=tk.team===0?0:Math.PI;
    w.restart=null;w.autoT=0;
  }
  w.stats[0].poss+=0;
}

/* ---------- supertécnicas ---------- */
function startSuper(w,p,kind){
  var team=p.team,T=TEAMS[w.teamIdx[team]];
  w.spirit[team]=0;w.stats[team].supers++;p.m.sup++;
  var name=kind==='shot'?(p.sup||T.sup):kind==='dribble'?'Torbellino':'Barrera Prisma';
  w.cine={t:0,dur:kind==='shot'?1.7:1.05,p:p,kind:kind,name:name,team:team,fx:T.fx,c:T.c1,acc:T.acc};
  w.state='cine';
  emit(w,'super',{kind:kind,team:team,name:name,fx:T.fx});
}
function endCine(w){
  var c=w.cine,p=c.p,b=w.ball;
  w.state='play';
  if(c.kind==='shot'){
    if(!p.hasBall){w.cine=null;return;}
    var gx=oppGX(p.team),gk=w.players[p.team===0?11:0],side=gk.y>GC?-1:1,ty=GC+side*55+rnd(-8,8);
    var dx=gx-p.x,dy=ty-p.y,d=hyp(dx,dy),sp=1250,T=d/sp,ang=Math.atan2(dy,dx);
    var vz=(15+0.5*w.g*T*T)/T;
    w.stats[p.team].shots++;w.stats[p.team].sot++;p.m.sh++;p.m.sot++;
    kickBall(w,p,Math.cos(ang)*sp,Math.sin(ang)*sp,vz,'super',null);
    b.super={team:p.team,fx:c.fx,resolved:false,saved:false};
    p.anT=0.5;
  }else if(c.kind==='dribble'){p.burst=2.2;p.aura=2.2;}
  else{
    var R=95;
    w.players.forEach(function(o){if(o.team!==p.team){var d=hyp(o.x-p.x,o.y-p.y);if(d<R){var a=Math.atan2(o.y-p.y,o.x-p.x);o.vx=Math.cos(a)*300;o.vy=Math.sin(a)*300;o.stunT=1.0;o.an=5;o.anT=1.0;}}});
    if(b.owner&&b.owner.team!==p.team&&hyp(b.owner.x-p.x,b.owner.y-p.y)<R+10)setOwner(w,p);
    else if(!b.owner&&hyp(b.x-p.x,b.y-p.y)<R)setOwner(w,p);
    p.aura=1.2;emit(w,'wave',{x:p.x,y:p.y,team:p.team});
  }
  w.cine=null;
}
function stepCine(w){w.cine.t+=DT;if(w.cine.t>=w.cine.dur)endCine(w);}
function useSpecial(w,p){
  if(w.state!=='play'||w.mods.noSuper||w.spirit[p.team]<100)return false;
  if(p.hasBall){
    var dg=hyp(oppGX(p.team)-p.x,GC-p.y);
    if(dg<470){startSuper(w,p,'shot');return true;}
    startSuper(w,p,'dribble');return true;
  }
  if(w.ball.owner&&w.ball.owner.team!==p.team&&hyp(w.ball.owner.x-p.x,w.ball.owner.y-p.y)<130){startSuper(w,p,'wall');return true;}
  return false;
}

/* ---------- balón ---------- */
function updateBall(w){
  var b=w.ball;
  b.px=b.x;b.py=b.y;
  if(b.protect>0)b.protect-=DT;if(b.gkSkip>0)b.gkSkip-=DT;
  if(b.owner){
    var o=b.owner,d=10+Math.abs(Math.sin(o.ph*1.7))*3;
    b.x=o.x+Math.cos(o.face)*d;b.y=o.y+Math.sin(o.face)*d;b.z=0;b.vx=o.vx;b.vy=o.vy;b.vz=0;
    b.rot+=hyp(o.vx,o.vy)*DT*0.09;return;
  }
  if(b.curve){var s0=hyp(b.vx,b.vy);if(s0>200){b.vx+=-b.vy/s0*b.curve*DT;b.vy+=b.vx/s0*b.curve*DT;}}
  b.x+=b.vx*DT;b.y+=b.vy*DT;
  if(b.z>0||b.vz!==0){
    b.vz-=w.g*DT;b.z+=b.vz*DT;
    if(b.z<=0){b.z=0;if(b.vz<-60)b.vz=-b.vz*0.55;else b.vz=0;}
  }
  var k=b.super?0.05:(b.z>1?AIR_K:BALL_K*w.drag),f=Math.exp(-k*DT);
  b.vx*=f;b.vy*=f;
  var sp=hyp(b.vx,b.vy);
  if(b.super&&sp<700)b.super=null;
  b.rot+=sp*DT*0.09;
  if(sp<4&&b.z===0){b.vx=0;b.vy=0;}
}
function updatePickup(w){
  var b=w.ball,i,p,best=null,bd=1e9;
  if(b.owner)return;
  for(i=0;i<22;i++){p=w.players[i];
    if(p.role==='GK'||p.stunT>0||p.recT>0||p.kickT>0)continue;
    if(b.protect>0&&p.team!==b.lastTeam)continue;
    var d=hyp(b.x-p.x,b.y-p.y),R=13+(b.target===p?4:0)+(p.tackleT>0?6:0);
    if(d<R&&b.z<14&&d<bd){bd=d;best=p;}
  }
  if(best){
    var sp=hyp(b.vx,b.vy);
    if(b.super){
      if(best.team!==b.super.team){best.stunT=0.6;best.vx=b.vx*0.08;best.vy=b.vy*0.08;best.an=5;best.anT=0.6;}
      return;
    }
    if(sp>640&&best.team!==b.lastTeam){
      b.vx*=-0.3+rnd(-.2,.2);b.vy=b.vy*0.3+rnd(-180,180);b.vz=rnd(40,120);b.lastTeam=best.team;b.lastP=best;
      best.kickT=0.25;best.an=1;best.anT=0.2;b.target=null;b.kind='';
      emit(w,'block',{});return;
    }
    setOwner(w,best);return;
  }
  /* remates de cabeza */
  if(b.z>=12&&b.z<34){
    for(i=0;i<22;i++){p=w.players[i];
      if(p.role==='GK'||p.kickT>0||p.stunT>0||p.recT>0)continue;
      if(b.super)continue;
      var dd=hyp(b.x-p.x,b.y-p.y);
      if(dd<14&&dd<bd){bd=dd;best=p;}
    }
    if(best&&bd<14)doHeader(w,best);
  }
}
function doHeader(w,p){
  var b=w.ball,gx=oppGX(p.team),dg=hyp(gx-p.x,GC-p.y),ang,sp,vz,tgt=null,inp=w.inp;
  if(p===w.ctl&&inp&&hyp(inp.dx,inp.dy)>0.3){ang=Math.atan2(inp.dy,inp.dx);sp=380;vz=60;}
  else if(dg<260){ang=Math.atan2(GC+rnd(-50,50)-p.y,gx-p.x);sp=480+rnd(0,160)*p.st.sht;vz=rnd(10,60);
    w.stats[p.team].shots++;w.stats[p.team].sot++;p.m.sh++;p.m.sot++;}
  else{
    var bm=bestPass(w,p,true);
    if(bm&&bm.m){tgt=bm.m;ang=Math.atan2(bm.m.y-p.y,bm.m.x-p.x);}else ang=p.team===0?0:Math.PI;
    sp=320;vz=130;
  }
  ang+=rnd(-.12,.12);
  kickBall(w,p,Math.cos(ang)*sp,Math.sin(ang)*sp,vz,'head',tgt);
  p.an=3;p.anT=0.35;
}

function checkBounds(w){
  var b=w.ball;
  if(b.y<0||b.y>PW){
    var tm=1-b.lastTeam;
    startRestart(w,'throw',tm,clamp(b.x,10,PL-10),b.y<0?2:PW-2);return;
  }
  if(b.x<0&&b.px>=0)crossLine(w,0);
  else if(b.x>PL&&b.px<=PL)crossLine(w,1);
}
function crossLine(w,side){
  var b=w.ball,yAt=b.y,z=b.z,defTeam=side,dr=side===0?1:-1,gx=side===0?0:PL;
  if(yAt>GY0&&yAt<GY1&&z<GH+3){
    if(Math.abs(yAt-GY0)<3.5||Math.abs(yAt-GY1)<3.5){
      b.x=gx+dr*2;b.vx=-b.vx*0.5;b.vy=b.vy*0.6+(yAt<GC?-1:1)*40;releaseBall(w);emit(w,'post',{});return;
    }
    if(z>GH-3){b.x=gx+dr*2;b.vx=-b.vx*0.45;b.vz=-Math.abs(b.vz)*0.4-20;emit(w,'post',{});return;}
    scoreGoal(w,side);return;
  }
  if(b.lastTeam===defTeam){
    w.stats[1-defTeam].corners++;
    startRestart(w,'corner',1-defTeam,side===0?4:PL-4,yAt<GC?4:PW-4);
  }else{
    startRestart(w,'goalkick',defTeam,side===0?GA_D:PL-GA_D,clamp(yAt,GA_Y0,GA_Y1));
  }
}
function scoreGoal(w,side){
  var b=w.ball,scoring=1-side,own=b.lastTeam!==scoring;
  releaseBall(w);
  w.score[scoring]++;
  var sc=own?null:b.lastP;
  w.scorer=sc;w.state='goal';w.stateT=0;w.goalFi=w.fi;w.celebT=0;
  var wasSuper=!!b.super;
  var mins=Math.floor(w.clock/w.halfLen*45)+(w.half-1)*45+1;
  var as=(sc&&b.ast&&b.ast.team===sc.team&&b.ast!==sc)?b.ast:null;
  if(sc){sc.m.g++;if(as)as.m.a++;}
  w.goals.push({team:scoring,name:sc?sc.name:'(en propia)',min:mins,own:own,sup:wasSuper,pid:sc?sc.pid:null,ast:as?as.name:null,apid:as?as.pid:null});
  emit(w,'goal',{team:scoring,name:sc?sc.name:null,own:own,min:mins,sup:wasSuper});
  w.spirit[side]=Math.min(100,w.spirit[side]+0);
  if(sc)sc.celeb=3;
  b.super=null;
}
function stepGoal(w){
  w.stateT+=DT;
  var b=w.ball,i,p,sc=w.scorer;
  b.px=b.x;b.py=b.y;
  b.x+=b.vx*DT;b.y+=b.vy*DT;
  if(b.z>0||b.vz!==0){b.vz-=w.g*DT;b.z+=b.vz*DT;if(b.z<=0){b.z=0;b.vz=b.vz<-40?-b.vz*0.3:0;}}
  b.vx*=Math.exp(-3*DT);b.vy*=Math.exp(-3*DT);
  var side=b.x<PL/2?0:1,gx=side===0?0:PL,dr=side===0?1:-1;
  var depth=(b.x-gx)*(-dr);
  if(depth>24){b.x=gx-dr*24;b.vx=0;}
  b.y=clamp(b.y,GY0+2,GY1-2);if(depth<0&&Math.abs(b.x-gx)<2){}
  b.rot+=hyp(b.vx,b.vy)*DT*0.09;
  for(i=0;i<22;i++){p=w.players[i];
    if(sc&&p===sc){goTo(w,p,PL/2+(side===0?-1:1)*-1*260*0+ (side===0?170:PL-170),p.y<GC?PW*0.2:PW*0.8,true);}
    else if(sc&&p.team===sc.team&&p.role!=='GK'&&w.stateT>0.8){goTo(w,p,sc.x,sc.y,hyp(sc.x-p.x,sc.y-p.y)>60);}
    else{var t=formTarget(w,p);goTo(w,p,t[0],t[1],false,0.5);}
    if(sc&&p.team===sc.team&&p.role!=='GK'&&w.stateT>1.2)p.celeb=Math.max(p.celeb,0.3);
  }
  movePlayers(w);separate(w);
  recordFrame(w);
  var dur=3.0;
  if(w.stateT>dur){
    if(w.cfg.replay&&!w.cfg.auto&&w.fi>240){startReplay(w);}else afterGoal(w);
  }
}
function afterGoal(w){
  var scoring=w.goals[w.goals.length-1].team;
  if(w.mods.golden){releaseBall(w);w.state='full';w.stateT=0;w.restart=null;emit(w,'fulltime',{});return;}
  if(w.timeUp){endHalf(w);return;}
  startKickoff(w,1-scoring);
}
function startReplay(w){
  var gi=w.goalFi,a=Math.max(w.fi-480,gi-230),bb=Math.min(w.fi-1,gi+80);
  w.rp={a:a,b:bb,i:a};w.state='replay';w.stateT=0;
}
function stepReplay(w){
  w.stateT+=DT;w.rp.i+=0.62;
  if(w.rp.i>=w.rp.b)afterGoal(w);
}
function replayFrame(w){return w.fr[Math.floor(w.rp.i)%480];}

function endHalf(w){
  releaseBall(w);
  w.state=w.half===1?'half':'full';w.stateT=0;w.cine=null;w.restart=null;
  emit(w,w.state==='half'?'halftime':'fulltime',{});
}
function nextHalf(w){
  w.half=2;w.clock=0;w.timeUp=false;w.extraT=0;
  startKickoff(w,1);
}

/* ---------- portero ---------- */
function gkUpdate(w,p){
  var b=w.ball,gx=ownGX(p.team),dr=dirOf(p.team),T,i;
  if(p.stunT>0){applyMove(w,p,0,0,false);return;}
  if(p.hasBall){
    applyMove(w,p,0,0,false);p.holdT-=DT;
    if(p.holdT<=0)gkDistribute(w,p);
    return;
  }
  if(p.diveT>0){
    p.diveT-=DT;
    var dx=p.dtx-p.x,dy=p.dty-p.y,d=hyp(dx,dy),sp=p.force?1500:(330+300*p.st.gk);
    if(d>2){var s2=Math.min(sp*DT,d);p.x+=dx/d*s2;p.y+=dy/d*s2;p.vx=dx/d*sp*0.5;p.vy=dy/d*sp*0.5;}
    p.an=6;p.anT=0.2;
    return;
  }
  /* detección de disparo */
  var dirIn=dr;
  if(!b.owner&&b.gkSkip<=0&&(gx-b.x)*b.vx>0&&Math.abs(b.vx)>150&&b.lastTeam!==p.team){
    var t=(gx-b.x)/b.vx;
    if(t>0&&t<1.4){
      var yAt=b.y+b.vy*t,zAt=b.z+b.vz*t-0.5*w.g*t*t;
      if(yAt>GY0-45&&yAt<GY1+45&&zAt<GH+25){
        var react=p.team===1&&!w.cfg.auto?(0.12-0.06*w.diff.react):0.07;
        if(b.super&&!b.super.resolved&&Math.abs(gx-b.x)<190){gkResolveSuper(w,p);}
        if(b.super||!p.dReact){
          if(!p.dReact){p.dReact=react;}
        }
        p.dReact-=DT;
        if(p.dReact<=0||b.super){
          p.dReact=0;p.dtx=gx+dirIn*10;p.dty=clamp(yAt,GY0-4,GY1+4);
          p.diveT=clamp(t+0.1,0.15,0.7);p.force=!!(b.super&&b.super.saved);
          if(b.super&&!b.super.saved)p.dty=clamp(GC-(yAt-GC)*0.6,GY0,GY1);
        }
        p.face=Math.atan2(b.y-p.y,b.x-p.x);
        return;
      }
    }
  }
  p.dReact=0;
  /* balón suelto en el área: salir */
  var inBox=inPenArea(p.team,b.x,b.y);
  if(!b.owner&&inBox&&hyp(b.vx,b.vy)<220&&b.z<20){
    var closer=true,me=hyp(b.x-p.x,b.y-p.y);
    for(i=0;i<22;i++){var q=w.players[i];if(q!==p&&q.role!=='GK'&&hyp(b.x-q.x,b.y-q.y)<me-6){closer=false;break;}}
    if(closer){goTo(w,p,b.x,b.y,true);p.face=Math.atan2(b.y-p.y,b.x-p.x);return;}
  }
  var ddx=b.x-gx,ddy=b.y-GC,dd=hyp(ddx,ddy)||1,depth=clamp(dd*0.14,12,58);
  var tx=gx+ddx/dd*depth,ty=clamp(GC+ddy/dd*depth,GY0-6,GY1+6);
  tx=gx+dirIn*clamp((tx-gx)*dirIn,10,58);
  if(w.state==='dead'&&w.restart&&w.restart.type==='penalty'){tx=gx+dirIn*4;ty=GC;}
  goTo(w,p,tx,ty,false,0.9);
  p.face=Math.atan2(b.y-p.y,b.x-p.x);
}
function gkResolveSuper(w,gk){
  var b=w.ball,T=TEAMS[w.teamIdx[gk.team]],have=w.spirit[gk.team]>=100;
  var pS=0.12+0.38*gk.st.gk+(have?0.5:0);
  if(gk.team===1&&!w.cfg.auto)pS*=w.diff.gk;
  pS=clamp(pS,0.05,0.93);
  b.super.resolved=true;
  if(Math.random()<pS){
    b.super.saved=true;
    if(have){w.spirit[gk.team]=0;emit(w,'gksuper',{team:gk.team,name:T.save,fx:T.fx});}
  }else{b.super.saved=false;gk.noSave=true;}
}
function gkSaves(w){
  var b=w.ball,i,p;
  if(b.owner)return;
  for(i=0;i<22;i++){p=w.players[i];
    if(p.role!=='GK'||p.hasBall||p.kickT>0||p.stunT>0)continue;
    if(b.lastTeam===p.team&&!(b.kind==='pass'||b.kind==='lob'||b.kind==='through'||b.kind==='head'))continue;
    var R=25+12*p.st.gk+(p.diveT>0?12:0)+(p.force?24:0);
    var d=hyp(b.x-p.x,b.y-p.y);
    if(d<R&&b.z<40&&b.gkSkip<=0){
      var sp=hyp(b.vx,b.vy);
      if(b.lastTeam===p.team){setOwner(w,p);p.holdT=rnd(0.6,1.2);continue;}
      if(b.super){
        if(b.super.saved){
          w.stats[p.team].saves++;p.m.sv++;
          if(Math.random()<0.5){setOwner(w,p);p.holdT=rnd(1,1.6);}
          else{b.super=null;b.vx=-b.vx*0.25;b.vy=rnd(-260,260);b.vz=rnd(60,160);b.lastTeam=p.team;b.lastP=p;b.gkSkip=0.3;p.kickT=0.4;}
          emit(w,'save',{team:p.team,big:true});
        }else b.gkSkip=0.4;
        continue;
      }
      if(p.noSave){b.gkSkip=0.3;continue;}
      var pS=clamp(1.08-sp/2300+(p.st.gk-0.7)*0.8,0.15,0.97);
      if(p.team===1&&!w.cfg.auto)pS=clamp(pS*w.diff.gk,0.1,0.97);
      if(Math.random()<pS){
        w.stats[p.team].saves++;p.m.sv++;
        if(sp<520&&b.z<30){setOwner(w,p);p.holdT=rnd(0.8,1.6);}
        else{var sd=(b.y<p.y?-1:1);b.vx=-b.vx*0.3+rnd(-40,40);b.vy=sd*rnd(120,260);b.vz=rnd(40,140);b.lastTeam=p.team;b.lastP=p;p.kickT=0.4;b.gkSkip=0.3;b.kind='';}
        emit(w,'save',{team:p.team,big:false});
      }else b.gkSkip=0.3;
    }
  }
}
function gkDistribute(w,p){
  var bm=bestPass(w,p,false,true),b=w.ball;
  if(bm&&bm.m){
    var d=hyp(bm.m.x-p.x,bm.m.y-p.y);
    doPass(w,p,bm.m,d>330?'lob':'pass',1.2);
  }else{var a=p.team===0?0:Math.PI;kickBall(w,p,Math.cos(a)*520,rnd(-120,120),150,'lob',null);}
  w.ball.kind='gk';
}

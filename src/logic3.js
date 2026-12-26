/* ===== parte 3: movimiento, IA, control humano, bucle ===== */
function applyMove(w,p,dx,dy,spr){
  var m=hyp(dx,dy);if(m>1){dx/=m;dy/=m;m=1;}
  var vmax=(88+32*p.st.spd)*(spr?1.22:1)*(p.burst>0?1.55:1);
  if(p.team===1&&!w.cfg.auto)vmax*=w.diff.spd;
  if(w.mods.spd)vmax*=w.mods.spd;
  if(p.hasBall)vmax*=0.94;
  var acc=(m>0.05?560:900)*DT;
  p.vx+=clamp(dx*vmax-p.vx,-acc,acc);p.vy+=clamp(dy*vmax-p.vy,-acc,acc);
}
function goTo(w,p,tx,ty,spr,slow){
  var dx=tx-p.x,dy=ty-p.y,d=hyp(dx,dy);
  if(d<4){applyMove(w,p,0,0,false);return;}
  var f=clamp(d/30,0.35,1)*(slow||1);
  applyMove(w,p,dx/d*f,dy/d*f,spr);
}
function movePlayers(w){
  var i,p;
  for(i=0;i<22;i++){p=w.players[i];
    if(p.tackleT>0){p.vx*=0.955;p.vy*=0.955;}
    p.x+=p.vx*DT;p.y+=p.vy*DT;
    p.x=clamp(p.x,-18,PL+18);p.y=clamp(p.y,-22,PW+22);
    var sp=hyp(p.vx,p.vy);
    if(p.role!=='GK'&&sp>14&&p.tackleT<=0)p.face+=angDiff(Math.atan2(p.vy,p.vx),p.face)*clamp(DT*14,0,1);
    p.ph+=sp*DT*0.085;
    if(p.kickT>0)p.kickT-=DT;if(p.tackleCD>0)p.tackleCD-=DT;if(p.stunT>0)p.stunT-=DT;
    if(p.recT>0)p.recT-=DT;if(p.burst>0)p.burst-=DT;if(p.aura>0)p.aura-=DT;if(p.celeb>0)p.celeb-=DT;
    if(p.anT>0){p.anT-=DT;if(p.anT<=0)p.an=0;}
    if(p.tackleT>0){p.tackleT-=DT;if(p.tackleT<=0){p.an=0;}}
  }
}
function separate(w){
  var i,j,a,c;
  for(i=0;i<22;i++){a=w.players[i];
    for(j=i+1;j<22;j++){c=w.players[j];
      var dx=c.x-a.x,dy=c.y-a.y;
      if(dx>10||dx<-10||dy>10||dy<-10)continue;
      var d=hyp(dx,dy);
      if(d<9&&d>0.01){var push=(9-d)*0.5,nx=dx/d,ny=dy/d;
        if(a.tackleT<=0){a.x-=nx*push;a.y-=ny*push;}
        if(c.tackleT<=0){c.x+=nx*push;c.y+=ny*push;}}
    }
  }
}
function precompute(w){
  var t,i,p,b=w.ball;
  for(t=0;t<2;t++){
    var list=[];
    for(i=0;i<11;i++){p=w.players[t*11+i];p.rank=99;if(p.role!=='GK')list.push(p);}
    list.sort(function(a,c){return hyp(a.x-b.x,a.y-b.y)-hyp(c.x-b.x,c.y-b.y);});
    list.forEach(function(q,k){q.rank=k;});
    w.rank[t]=list;
  }
  if(b.owner)w.poss=b.owner.team;
}
/* punto de intercepción aproximado del balón para el jugador p */
function interceptPoint(w,p){
  var b=w.ball,sp=(88+32*p.st.spd)*1.15*(w.mods.spd||1),tt,bx,by,k=BALL_K*w.drag;
  for(tt=0;tt<=2.4;tt+=0.12){
    bx=b.x+b.vx/k*(1-Math.exp(-k*tt));by=b.y+b.vy/k*(1-Math.exp(-k*tt));
    if(hyp(bx-p.x,by-p.y)/sp<=tt)return [bx,by];
  }
  return [bx,by];
}
function bestPass(w,p,ignorePress,allowGK){
  var dir=dirOf(p.team),best=null,bs=-1e9,i,m,press=nearestOppDist(w,p);
  var dgoal=hyp(oppGX(p.team)-p.x,GC-p.y);
  for(i=0;i<22;i++){m=w.players[i];
    if(m.team!==p.team||m===p)continue;
    if(m.role==='GK'&&!(allowGK===true&&false))continue;
    var ex=m.x-p.x,ey=m.y-p.y,d=hyp(ex,ey);
    if(d<45||d>520)continue;
    var fwd=ex*dir/PL,lane=laneOpen(w,p,m.x,m.y),recv=nearestOppDist(w,m);
    var sc=fwd*180*w.tac[p.team].di+Math.min(lane,40)*1.6+Math.min(recv,70)*0.9-d*0.05;
    if(w.hero&&m===w.hero)sc+=w.heroBias;
    if(m.role==='FWD'&&hyp(oppGX(p.team)-m.x,GC-m.y)<350)sc+=25;
    if(lane<14)sc-=120;
    sc+=rnd(-12,12);
    if(sc>bs){bs=sc;best=m;}
  }
  return {m:best,score:bs,press:press,dgoal:dgoal};
}
function pickReceiver(w,p,dx,dy,opt){
  var dir=dirOf(p.team),hasDir=hyp(dx,dy)>0.3,best=null,bs=-1e9,i,m;
  if(!hasDir){dx=dir;dy=0;}else{var l=hyp(dx,dy);dx/=l;dy/=l;}
  for(i=0;i<22;i++){m=w.players[i];
    if(m.team!==p.team||m===p||m.role==='GK')continue;
    var ex=m.x-p.x,ey=m.y-p.y,d=hyp(ex,ey);if(d<30)continue;
    var c=(ex*dx+ey*dy)/d;
    if(hasDir&&c<0.2)continue;if(!hasDir&&c<-0.3)continue;
    var lane=laneOpen(w,p,m.x,m.y);
    var sc=c*90-d*(opt==='lob'?0.02:0.09)+Math.min(lane,40)*0.9+Math.min(nearestOppDist(w,m),60)*0.5;
    if(lane<12&&opt!=='lob')sc-=60;
    if(opt==='lob'&&d<140)sc-=80;
    if(opt==='through')sc+=(m.x-p.x)*dir*0.2;
    if(sc>bs){bs=sc;best=m;}
  }
  return best;
}

/* ---------- IA ---------- */
function aiShoot(w,p,power){
  var gk=w.players[p.team===0?11:0],side=gk.y>GC?-1:1;
  var press=nearestOppDist(w,p)<40?1:0;
  doShot(w,p,power,(Math.random()<0.6?side:-side)*rnd(.3,.95),press);
}
function aiCarrier(w,p){
  var team=p.team,dir=dirOf(team),gx=oppGX(team),dgoal=hyp(gx-p.x,GC-p.y),D=w.diff;
  if(p.holdT>0){p.holdT-=DT;applyMove(w,p,0,0,false);return;}
  if(p.forceShot){aiShoot(w,p,0.8);return;}
  p.thinkT-=DT;
  var press=nearestOppDist(w,p);
  if(p.thinkT<=0){
    var react=team===1&&!w.cfg.auto?D.react:0.85;
    p.thinkT=rnd(.22,.45)/Math.max(.4,react);
    if(w.spirit[team]>=100&&!w.mods.noSuper&&dgoal<430&&Math.random()<(team===1?D.sup:0.0)*0.7&&!w.cfg.auto){startSuper(w,p,'shot');return;}
    if(w.spirit[team]>=100&&w.cfg.auto&&!w.cfg.noSuper&&!w.mods.noSuper&&dgoal<430&&Math.random()<0.5){startSuper(w,p,'shot');return;}
    var clear=laneOpen(w,p,gx,GC)>18;
    var sp=dgoal<140?0.65:dgoal<220?0.5:dgoal<300?0.22:dgoal<360?0.06:0;
    if(!clear)sp*=0.4;
    if(Math.random()<sp){aiShoot(w,p,rnd(0.65,1));return;}
    var r=bestPass(w,p),thr=press<42?-30:45;
    if(r.m&&r.score>thr){
      var d=hyp(r.m.x-p.x,r.m.y-p.y),lane=laneOpen(w,p,r.m.x,r.m.y);
      var kind=(lane<14&&d>150)?'lob':(d>330&&Math.random()<0.4)?'lob':(r.m.role==='FWD'&&Math.random()<0.2?'through':'pass');
      doPass(w,p,r.m,kind,team===1&&!w.cfg.auto?(2-D.aim):1);return;
    }
    if(press<30){
      var far=null,bd=-1,i,m;
      for(i=0;i<22;i++){m=w.players[i];if(m.team===team&&m!==p&&m.role!=='GK'&&(m.x-p.x)*dir>bd){bd=(m.x-p.x)*dir;far=m;}}
      if(far){doPass(w,p,far,'lob',1.3);return;}
    }
    /* regate: dirección hacia la portería rival esquivando rivales */
    var vx=gx-p.x,vy=(clamp(GC+(p.y-GC)*0.45,60,PW-60))-p.y,l=hyp(vx,vy)||1;vx/=l;vy/=l;
    var i2,o;
    for(i2=0;i2<22;i2++){o=w.players[i2];if(o.team===team)continue;
      var od=hyp(o.x-p.x,o.y-p.y);
      if(od<55&&((o.x-p.x)*dir>-10)){var wgt=(55-od)/55*1.3;vx-=(o.x-p.x)/od*wgt;vy-=(o.y-p.y)/od*wgt;}}
    var l2=hyp(vx,vy)||1;p.dribDir=[vx/l2,vy/l2];
    if(p.y<30)p.dribDir[1]=Math.abs(p.dribDir[1]);if(p.y>PW-30)p.dribDir[1]=-Math.abs(p.dribDir[1]);
  }
  var dd=p.dribDir||[dir,0];
  applyMove(w,p,dd[0],dd[1],press>85);
}
function aiUpdate(w,p){
  var b=w.ball,team=p.team,D=w.diff,t;
  if(p.role==='GK'){gkUpdate(w,p);return;}
  if(p.stunT>0||p.recT>0){applyMove(w,p,0,0,false);return;}
  if(p.tackleT>0)return;
  if(p.hasBall){aiCarrier(w,p);return;}
  var tm=team===1&&!w.cfg.auto;
  if(!b.owner){
    var chasers=w.poss===team?1:2;
    if(b.target===p||p.rank<chasers){
      var ip=interceptPoint(w,p);goTo(w,p,ip[0],ip[1],true);
      if(hyp(b.x-p.x,b.y-p.y)<24&&b.z<12&&p.tackleCD<=0&&b.lastTeam!==team&&Math.random()<DT*2)startTackle(w,p,false);
      return;
    }
    t=formTarget(w,p);goTo(w,p,t[0],t[1],hyp(t[0]-p.x,t[1]-p.y)>90);return;
  }
  var o=b.owner;
  if(o.team===team){
    t=formTarget(w,p);goTo(w,p,t[0],t[1],hyp(t[0]-p.x,t[1]-p.y)>80);return;
  }
  /* defendiendo */
  var npress=clamp((tm?D.press:2)+(w.tac[team].pr-2),1,4);
  if(p.rank<npress){
    var d=hyp(o.x-p.x,o.y-p.y);
    if(p.rank===0){
      var tx=o.x+o.vx*0.25,ty=o.y+o.vy*0.25;
      goTo(w,p,tx,ty,true);
      if(d<22&&p.tackleCD<=0&&Math.random()<DT*(tm?D.tack:0.9)*3.2){startTackle(w,p,d>17&&Math.random()<0.18);}
    }else{
      var gx=ownGX(team),ux=gx-o.x,uy=GC-o.y,ul=hyp(ux,uy)||1;
      goTo(w,p,o.x+ux/ul*70,o.y+uy/ul*70,true);
    }
    return;
  }
  t=formTarget(w,p);
  if(p.role==='DEF'||p.role==='MID'){
    var m=null,md=110,i,q;
    for(i=0;i<22;i++){q=w.players[i];if(q.team===team||q.role==='GK'||q===o)continue;
      var dm=hyp(q.x-t[0],q.y-t[1]);if(dm<md){md=dm;m=q;}}
    if(m){var gx2=ownGX(team),ux2=gx2-m.x,uy2=GC-m.y,ul2=hyp(ux2,uy2)||1;
      var kk=p.role==='DEF'?0.7:0.4;
      t=[lerp(t[0],m.x+ux2/ul2*16,kk),lerp(t[1],m.y+uy2/ul2*16,kk)];}
  }
  goTo(w,p,t[0],t[1],hyp(t[0]-p.x,t[1]-p.y)>90);
}

/* ---------- control humano ---------- */
function humanUpdate(w,p,inp){
  var dx=inp.dx,dy=inp.dy,m=hyp(dx,dy);
  if(m>1){dx/=m;dy/=m;m=1;}
  var spr=inp.sprint&&p.stam>0.02&&m>0.2;
  if(spr)p.stam=Math.max(0,p.stam-0.30*DT);else p.stam=Math.min(1,p.stam+0.12*DT);
  p.spr=spr;
  if(p.stunT>0||p.recT>0){applyMove(w,p,0,0,false);return;}
  if(p.tackleT>0)return;
  applyMove(w,p,dx,dy,spr);
  if(m>0.2&&p.hasBall)p.face+=angDiff(Math.atan2(dy,dx),p.face)*clamp(DT*10,0,1);
  if(p.hasBall){
    if(p.holdT>0)p.holdT-=DT;
    if(inp.a1p){
      var r=pickReceiver(w,p,inp.dx,inp.dy,'pass');
      if(r)doPass(w,p,r,'pass');else doPassDir(w,p,hyp(inp.dx,inp.dy)>0.3?inp.dx:dirOf(p.team),hyp(inp.dx,inp.dy)>0.3?inp.dy:0,420);
      return;
    }
    if(inp.a3p){
      var r2=pickReceiver(w,p,inp.dx,inp.dy,'lob');
      if(r2)doPass(w,p,r2,'lob');else{var a=hyp(inp.dx,inp.dy)>0.3?Math.atan2(inp.dy,inp.dx):(p.team===0?0:Math.PI);
        w.stats[p.team].passes++;p.m.pas++;kickBall(w,p,Math.cos(a)*470,Math.sin(a)*470,160,'lob',null);}
      return;
    }
    if(inp.a4p){
      var r3=pickReceiver(w,p,inp.dx,inp.dy,'through');
      if(r3)doPass(w,p,r3,'through');else doPassDir(w,p,hyp(inp.dx,inp.dy)>0.3?inp.dx:dirOf(p.team),hyp(inp.dx,inp.dy)>0.3?inp.dy:0,480);
      return;
    }
    if(inp.a2){p.charge=Math.min(1,p.charge+DT/0.8);}
    else if(p.charge>0){
      if(p.charge>0.08){
        var gk=w.players[p.team===0?11:0],aimY;
        if(Math.abs(inp.dy)>0.35)aimY=clamp(inp.dy*1.2,-1,1);
        else aimY=(gk.y>GC?-1:1)*rnd(.4,.85);
        doShot(w,p,p.charge,aimY,nearestOppDist(w,p)<40?1:0);
      }
      p.charge=0;
    }
    if(p.forceShot&&!inp.a2){w.autoT=(w.autoT||0)+DT;if(w.autoT>6){aiShoot(w,p,0.8);}}
    if(inp.spp)useSpecial(w,p);
  }else{
    p.charge=0;
    if(inp.a1p)startTackle(w,p,false,inp.dx,inp.dy);
    else if(inp.a2p)startTackle(w,p,true,inp.dx,inp.dy);
    if(inp.a3p||inp.swp)switchNearest(w,true);
    if(inp.spp)useSpecial(w,p);
  }
}
function switchNearest(w,force){
  if(w.hero)return;
  var R=w.rank[0],b=w.ball;if(!R.length)return;
  var cand=R[0];
  if(w.ctl===cand&&R.length>1&&force)cand=R[1];
  if(cand&&cand!==w.ctl){w.ctl=cand;w.switchLock=0.35;}
}
function autoSwitch(w){
  if(w.cfg.auto){w.ctl=null;return;}
  if(w.hero){w.ctl=w.hero;return;}
  if(w.switchLock>0)w.switchLock-=DT;
  var b=w.ball,c=w.ctl;
  if(c&&c.hasBall)return;
  if(b.owner&&b.owner.team===0&&b.owner.role!=='GK'){w.ctl=b.owner;return;}
  if(b.target&&b.target.team===0&&b.target.role!=='GK'&&!b.owner){w.ctl=b.target;return;}
  if(w.switchLock>0)return;
  var R=w.rank[0];if(!R.length)return;
  var cand=R[0];
  if(!c||c.role==='GK'||(cand!==c&&hyp(cand.x-b.x,cand.y-b.y)<hyp(c.x-b.x,c.y-b.y)-30)){w.ctl=cand;w.switchLock=0.35;}
}

/* ---------- bucle ---------- */
function updatePlayers(w,inp){
  var i,p;
  for(i=0;i<22;i++){p=w.players[i];
    if(p.tackleT>0){resolveTackle(w,p);continue;}
    if(p===w.ctl&&!w.cfg.auto&&p.role!=='GK')humanUpdate(w,p,inp);
    else aiUpdate(w,p);
  }
}
function stepPlay(w,inp){
  var b=w.ball,i;
  w.inp=inp;
  w.clock+=DT;
  if(!w.timeUp&&w.clock>=w.halfLen){w.timeUp=true;w.extraT=0;emit(w,'timeup',{});}
  if(w.timeUp){
    w.extraT+=DT;
    var dg=Math.min(b.x,PL-b.x);
    if((w.extraT>3&&dg>300&&!b.super)||w.extraT>14){endHalf(w);return;}
  }
  precompute(w);
  autoSwitch(w);
  updatePlayers(w,inp);
  if(w.state!=='play')return;
  movePlayers(w);separate(w);
  updateBall(w);
  gkSaves(w);
  updatePickup(w);
  if(w.state==='play')checkBounds(w);
  /* espíritu */
  var t,rate;
  for(t=0;t<2;t++){
    rate=0.9;
    if(w.poss===t){var u=t===0?b.x/PL:1-b.x/PL;if(u>0.5)rate+=1.6;}
    if(w.mods.noSuper){w.spirit[t]=0;continue;}
    var before=w.spirit[t];w.spirit[t]=Math.min(100,before+rate*(w.mods.spirit||1)*DT);
    if(before<100&&w.spirit[t]>=100)emit(w,'spiritfull',{team:t});
  }
  w.stats[w.poss].poss+=DT;
  recordFrame(w);
}
function step(w,inp){
  w.t+=DT;
  switch(w.state){
    case 'play':stepPlay(w,inp);break;
    case 'dead':stepDead(w,inp);break;
    case 'cine':stepCine(w);break;
    case 'goal':stepGoal(w);break;
    case 'replay':stepReplay(w);break;
    default:w.stateT+=DT;
  }
}
function emptyInput(){return {dx:0,dy:0,sprint:false,a1p:false,a2:false,a2p:false,a3p:false,a4p:false,spp:false,swp:false};}

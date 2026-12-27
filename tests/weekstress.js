/* Caza de errores sin navegador: generador semanal (10 años) y partidos IA contra IA con todas las reglas. */
const fs=require('fs'),vm=require('vm'),path=require('path');
const dir=process.env.SRC||__dirname;
/* azar con semilla: si algo falla, SEED=<número> repite los mismos partidos */
const SEED=(+process.env.SEED||Date.now())>>>0;let rs=SEED;
Math.random=()=>{rs=rs+0x6D2B79F5|0;let t=Math.imul(rs^rs>>>15,1|rs);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const code=['logic1.js','logic2.js','logic3.js','career.js','weekly.js'].map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join('\n');
vm.runInThisContext(code+'\nthis.__G={newWorld,step,startKickoff,nextHalf,emptyInput,kickBall,TEAMS,FORMS,PL,PW,weeklyChallenge,weekIndex,weeklyRecord,weeklyStreak,WRULES,WEEK_EPOCH,WEEK_MS};');
const G=__G;let fails=[];const bad=m=>{if(fails.length<40)fails.push(m);};

/* 1. generador */
const base=G.TEAMS.slice(0,4).map(t=>t.name),names=new Set();
for(let k=0;k<520;k++){
  const ms=G.WEEK_EPOCH+k*G.WEEK_MS+3600e3,c=G.weeklyChallenge(ms),t=c.team;
  const c2=G.weeklyChallenge(ms+6*864e5);
  if(JSON.stringify(c.team)!==JSON.stringify(c2.team)||c.week!==c2.week)bad('semana '+k+': cambia dentro de la misma semana');
  if(t.roster.length!==11)bad('semana '+k+': plantilla de '+t.roster.length);
  if(new Set(t.roster.map(r=>r[0])).size!==11)bad('semana '+k+': nombres repetidos');
  if(new Set(t.roster.map(r=>r[1])).size!==11)bad('semana '+k+': dorsales repetidos');
  const stars=t.roster.map((r,i)=>r[2]?i:-1).filter(i=>i>=0);
  if(stars.length!==1||G.FORMS[t.form][stars[0]][2]!=='FWD')bad('semana '+k+': estrella mal colocada');
  if(c.rules.length!==2)bad('semana '+k+': reglas '+c.rules.length);
  if(c.rules[0].no.includes(c.rules[1].id)||c.rules[1].no.includes(c.rules[0].id))bad('semana '+k+': reglas incompatibles '+c.rules.map(r=>r.id));
  if(t.roster.some(r=>/undefined/.test(r[0]))||/undefined/.test(t.name+t.sup+t.save))bad('semana '+k+': texto sin definir');
  if(base.includes(t.name))bad('semana '+k+': nombre de equipo base');
  names.add(t.name);
}
console.log('generador: 520 semanas,',names.size,'nombres de equipo distintos');
if(names.size<300)bad('el generador repite nombres de equipo demasiado pronto: '+names.size);
if(G.weeklyStreak(G.weeklyRecord(G.weeklyRecord({},10,true),11,true),11)!==2)bad('racha mal calculada');

/* golpear junto a la línea de fondo, o ya detrás de ella, hacia fuera: tiene que parar el juego o ser gol */
for(const [x,vx,y] of [[4,-300,60],[G.PL-4,300,60],[-10,-300,60],[4,-300,G.PW/2]]){
  const w=G.newWorld({home:0,away:1,diff:2,halfLen:90,auto:true,replay:false});
  G.startKickoff(w,0);w.state='play';w.restart=null;
  if(w.ball.owner){w.ball.owner.hasBall=false;w.ball.owner=null;}
  const p=w.players.find(q=>q.role!=='GK');p.x=x;p.y=y;
  G.kickBall(w,p,vx,0,0,'shot');G.step(w,G.emptyInput());
  const centre=y===G.PW/2;
  if(w.state!==(centre?'goal':'dead'))bad('línea de fondo x='+x+' y='+(y|0)+': el juego sigue en "'+w.state+'"');
}

/* 2. partidos con cada combinación de reglas */
const R=G.WRULES,combos=[];
for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++)if(!R[i].no.includes(R[j].id)&&!R[j].no.includes(R[i].id))combos.push([R[i],R[j]]);
let played=0,goals=0,minG=99,maxG=0;const per={};
const REP=+(process.env.REP||3);
for(let c=0;c<combos.length;c++)for(let diff=1;diff<=3;diff++)for(let rep=0;rep<REP;rep++){
  const mods={};let half=90;combos[c].forEach(q=>Object.assign(mods,q.mods));if(mods.half){half=mods.half;delete mods.half;}
  const ch=G.weeklyChallenge(G.WEEK_EPOCH+(c*3+diff+rep*31)*G.WEEK_MS);G.TEAMS[4]=ch.team;
  const tag=combos[c].map(r=>r.id).join('+')+' dif'+diff+' #'+rep;
  const w=G.newWorld({home:(c+rep)%4,away:4,diff,halfLen:half,auto:true,replay:false,mods});
  G.startKickoff(w,0);const e=G.emptyInput();let n=0,idle=0,same=0,last='';
  const max=60*60*14;
  try{
    while(n<max){
      G.step(w,e);n++;w.ev.length=0;
      if(w.state==='half')G.nextHalf(w);
      if(w.state==='full')break;
      const b=w.ball;
      if(n%20===0){
        if(!isFinite(b.x+b.y+b.z+b.vx+b.vy+b.vz)){bad(tag+': balón NaN t='+n);break;}
        if(w.players.some(p=>!isFinite(p.x+p.y+p.vx+p.vy))){bad(tag+': jugador NaN t='+n);break;}
        if(b.x<-120||b.x>G.PL+120||b.y<-120||b.y>G.PW+120||b.z<-1){bad(tag+': balón fuera '+[b.x|0,b.y|0,b.z|0]+' estado '+w.state);break;}
        if(w.players.some(p=>p.x<-140||p.x>G.PL+140||p.y<-140||p.y>G.PW+140)){bad(tag+': jugador fuera del campo');break;}
      }
      idle=(w.state==='play'&&!b.owner&&Math.hypot(b.vx,b.vy)<4&&b.z<2)?idle+1:0;
      if(idle>60*8){bad(tag+': balón abandonado 8 s en '+[b.x|0,b.y|0]);break;}
      same=w.state===last?same+1:0;last=w.state;
      if(w.state!=='play'&&same>60*15){bad(tag+': atascado en "'+w.state+'" '+(w.restart?w.restart.type:''));break;}
    }
  }catch(err){bad(tag+': excepción '+err.stack.split('\n').slice(0,3).join(' | '));}
  if(n>=max&&w.state!=='full')bad(tag+': el partido no termina ('+w.state+', mitad '+w.half+')');
  const g=w.score[0]+w.score[1];played++;goals+=g;minG=Math.min(minG,g);maxG=Math.max(maxG,g);
  combos[c].forEach(r=>{per[r.id]=per[r.id]||[0,0];per[r.id][0]+=g;per[r.id][1]++;});
}
console.log('partidos:',played,'combinaciones:',combos.length,'goles/partido',(goals/played).toFixed(2),'min',minG,'max',maxG);
console.log('goles por regla:',Object.entries(per).map(([k,v])=>k+' '+(v[0]/v[1]).toFixed(1)).join(', '));
if(fails.length){console.log('FALLOS ('+fails.length+', semilla '+SEED+'):\n - '+fails.join('\n - '));process.exit(1);}
console.log('TODO OK');

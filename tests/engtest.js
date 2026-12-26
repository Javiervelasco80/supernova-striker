const fs=require('fs'),vm=require('vm');
const code=['logic1.js','logic2.js','logic3.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n');
vm.runInThisContext(code+'\nthis.__G={newWorld,step,startKickoff,nextHalf,emptyInput,TEAMS,TACS,FORMS,mkStats};');
const G=__G;
function run(cfg,inpFn){
  const w=G.newWorld(cfg);G.startKickoff(w,0);const e=G.emptyInput();let n=0;
  while(n<cfg.halfLen*2*60*4){G.step(w,inpFn?inpFn(w):e);n++;w.ev.length=0;if(w.state==='half')G.nextHalf(w);if(w.state==='full')break;}
  return w;
}
// 1) partidos de control: contadores coherentes con las estadísticas de equipo
let ok=true,tot={sh:0,pas:0,pok:0,tk:0,sv:0,g:0,a:0,goals:0,assists:0};
const t0=Date.now();
for(let i=0;i<8;i++){
  const w=run({home:i%4,away:(i+1)%4,diff:1,halfLen:60,auto:true,replay:false});
  for(let t=0;t<2;t++){
    const ps=w.players.filter(p=>p.team===t);
    const sum=k=>ps.reduce((s,p)=>s+p.m[k],0);
    if(sum('sh')!==w.stats[t].shots){ok=false;console.log('shots mismatch',t,sum('sh'),w.stats[t].shots);}
    if(sum('pas')!==w.stats[t].passes){ok=false;console.log('passes mismatch',t,sum('pas'),w.stats[t].passes);}
    if(sum('pok')!==w.stats[t].passOk){ok=false;console.log('passOk mismatch',t,sum('pok'),w.stats[t].passOk);}
    if(sum('tk')!==w.stats[t].tackles){ok=false;console.log('tk mismatch',t,sum('tk'),w.stats[t].tackles);}
    if(sum('sv')!==w.stats[t].saves){ok=false;console.log('saves mismatch',t,sum('sv'),w.stats[t].saves);}
    tot.g+=sum('g');tot.a+=sum('a');
  }
  tot.goals+=w.score[0]+w.score[1];
  const own=w.goals.filter(g=>g.own).length;
  const gm=w.players.reduce((s,p)=>s+p.m.g,0);
  if(gm+own!==w.score[0]+w.score[1]){ok=false;console.log('goal mismatch',gm,own,w.score);}
}
console.log('contadores coherentes:',ok,'| goles',tot.goals,'goles(m)',tot.g,'asistencias',tot.a,'| ms',Date.now()-t0);
// 2) control fijo del protagonista: ctl siempre es el héroe
{
  const sq=[Array.from({length:11},(_,i)=>({name:'J'+i,num:i+1,star:false,st:{spd:.7,sht:.7,pas:.7,def:.7,dri:.7,gk:.6}})),null];
  sq[0][10]={name:'Héroe Prueba',num:99,star:false,pid:'hero',sup:'Impacto Prueba',st:{spd:.8,sht:.8,pas:.7,def:.5,dri:.8,gk:.5}};
  const w=G.newWorld({home:0,away:1,diff:1,halfLen:40,auto:false,replay:false,squads:sq,lockSlot:10,heroBias:40,forms:['433',null],tacs:['pres','cont']});
  G.startKickoff(w,0);const e=G.emptyInput();let bad=0,n=0,heroBall=0;
  while(n<40*2*60*4){
    // el humano intenta cambiar de jugador a menudo
    e.swp=(n%90===0);e.a3p=(n%97===0);
    G.step(w,e);n++;w.ev.length=0;
    if(w.state==='play'||w.state==='dead'){if(w.ctl!==w.hero)bad++;}
    if(w.hero.hasBall)heroBall++;
    if(w.state==='half')G.nextHalf(w);if(w.state==='full')break;
  }
  console.log('ctl fijo (violaciones):',bad,'| héroe',w.hero.name,w.hero.role,'sup',w.hero.sup,'| ticks con balón',heroBall,'| marcador',w.score.join('-'),'| formación local',w.players[1].role+w.players.slice(0,11).map(p=>p.role[0]).join(''));
  console.log('tácticas',w.tac[0].n,w.tac[1].n);
}

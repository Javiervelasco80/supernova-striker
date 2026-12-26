const fs=require('fs'),vm=require('vm');
const code=['logic1.js','logic2.js','logic3.js','career.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n');
vm.runInThisContext(code+'\nthis.__G={newWorld,step,startKickoff,nextHalf,emptyInput,TEAMS,TACS,FORMS,carNewManager,carNewPlayer,carCfg,carNext,carAfter,carSimMatch,carStartSeason,carSorted,carExport,carImport,carValid,carBuy,carSell,carXI,pickXI,carClubOvr,carRanks,carHeroAttrs,carSpend,carSwitchClub,ARCH,ovrOf,carMarket,heroNeed,carHeroOvr,rateHero};');
const G=__G;let fails=0;
const ok=(c,m)=>{if(!c){fails++;console.log('FALLO:',m);}};
function playSim(C){ // el usuario "simula": construimos el partido auto con su equipo y cerramos
  const fx=G.carNext(C);if(!fx)return null;
  const w=G.carSimMatch(C,C.club,fx.opp,true);
  return G.carAfter(C,w,fx,true);
}
function season(C,label){
  let n=0,reps=[];
  while(C.phase!=='done'&&n<20){const fx=G.carNext(C);if(!fx){console.log('sin partido en fase',C.phase);break;}reps.push(playSim(C));n++;}
  ok(C.phase==='done',label+': la temporada termina');
  const t=G.carSorted(C);
  ok(t.every(r=>r.pj===6),label+': cada equipo juega 6 partidos de liga '+t.map(r=>r.pj));
  ok(t.reduce((s,r)=>s+r.gf,0)===t.reduce((s,r)=>s+r.gc,0),label+': goles a favor = en contra');
  ok(t.every(r=>r.pts===r.g*3+r.e&&r.pj===r.g+r.e+r.p),label+': puntos coherentes por equipo');
  ok(C.log.length===12,label+': 12 partidos en el registro '+C.log.length);
  ok(C.final&&C.final.win!=null,label+': hay final con ganador');
  ok(C.end&&C.end.pos>=1&&C.end.pos<=4,label+': resumen de temporada');
  return reps;
}
// ---- Mánager
let t0=Date.now();
let M=G.carNewManager('Javi',2,1,90);
ok(G.carValid(M),'manager válido');
ok(M.pool.length===16,'plantilla de 16: '+M.pool.length);
ok(M.pool.filter(p=>p.pos==='GK').length===2&&M.pool.filter(p=>p.pos==='DEF').length===5&&M.pool.filter(p=>p.pos==='MID').length===5&&M.pool.filter(p=>p.pos==='FWD').length===4,'reparto 2/5/5/4');
for(const f of ['433','442','352','4231']){const x=G.pickXI(M.pool,f);ok(x.xi.length===11&&new Set(x.xi.map(p=>p.id)).size===11,'XI '+f+' de 11 distintos');ok(Object.keys(x.oop).length===0,'XI '+f+' sin jugadores fuera de posición');}
console.log('Ovr clubes',[0,1,2,3].map(i=>G.TEAMS[i].short+' '+G.carClubOvr(M,i).toFixed(1)).join(' | '),'ranks',G.carRanks(M).join(''));
console.log('Objetivo',M.obj.text);
// ajustes del mánager
M.form='4231';M.tac='pres';M.train='ata';
const reps=season(M,'M1');
console.log('Temporada 1 mánager: puesto',M.end.pos,'pts',M.end.pts,'dinero',M.money,'conf',M.conf,'obj',JSON.stringify(M.end.obj),'| final',JSON.stringify(M.final),'| ms',Date.now()-t0);
ok(M.pool.every(p=>p.fit>=15&&p.fit<=100),'fitness en rango');
ok(M.pool.some(p=>p.apps>0),'se anotan partidos jugados');
// mercado y fichajes
M.money=40;const mk=M.market[0];const r1=G.carBuy(M,mk.id);ok(r1.ok,'compra posible: '+r1.msg);ok(M.pool.length===17,'plantilla crece a 17');
const bad=G.carSell(M,M.pool.find(p=>p.pos==='GK').id);ok(bad.ok,'se puede vender un portero si quedan 2: '+bad.msg);
const bad2=G.carSell(M,M.pool.find(p=>p.pos==='GK').id);ok(!bad2.ok,'no se puede vender el último portero');
// guardado
const code1=G.carExport(M);const M2=G.carImport(code1);ok(M2&&M2.pool.length===M.pool.length&&M2.money===M.money,'exportar/importar conserva datos');
ok(G.carImport('basura')===null,'código inválido rechazado');
// segunda temporada
G.carStartSeason(M);ok(M.season===2&&M.phase==='league'&&M.md===0&&M.table.every(r=>r.pj===0),'nueva temporada reinicia la liga');
ok(M.pool.every(p=>p.fit===100),'fitness restaurado');
season(M,'M2');
// ---- Jugador
for(const pos of ['FWD','MID','DEF']){
  const alloc={sht:4,spd:2,dri:2};
  const P=G.carNewPlayer({name:'Héroe '+pos,pos:pos,arch:pos==='DEF'?'mur':pos==='MID'?'cre':'fin',num:9,sup:'Meteoro',skin:'#e8b88a',hair:'#ffcc00',hs:2,alloc:alloc},1,1,90);
  ok(G.carValid(P),'player válido');
  const cfg=G.carCfg(P,P.club,3,true,true);
  ok(cfg.lockSlot!=null&&cfg.squads[0][cfg.lockSlot].pid==='hero','lockSlot apunta al protagonista');
  const role=G.FORMS[G.TEAMS[P.club].form][cfg.lockSlot][2];ok(role===pos,'el protagonista ocupa un puesto de '+pos+' (es '+role+')');
  season(P,'P-'+pos);
  const H=P.hero;
  console.log(pos,'temporada: apps',H.s.apps,'g',H.s.g,'a',H.s.a,'media',(H.s.rs/H.s.apps).toFixed(2),'nivel',H.lvl,'xp',H.xp,'pts',H.pts,'rep',H.rep,'ofertas',JSON.stringify(P.end.offers),'ovr',G.carHeroOvr(H));
  ok(H.s.apps===6||H.s.apps===7,'apps 6 o 7: '+H.s.apps);
  const before=H.a.sht,pts=H.pts;if(pts>0){G.carSpend(P,'sht');ok(H.a.sht===before+1&&H.pts===pts-1,'gastar punto');}
  if(P.end.offers.length){G.carSwitchClub(P,P.end.offers[0]);ok(P.club===P.end.offers[0],'cambio de club');}
  G.carStartSeason(P);const cfg2=G.carCfg(P,P.club,(P.club+1)%4,true,true);ok(cfg2.lockSlot!=null,'sigue habiendo slot tras cambiar de club');
  ok(H.s.apps===0&&H.obj.length>=2,'objetivos renovados');
}
// partido jugado por humano con control fijo y reparto de estadísticas
{
  const P=G.carNewPlayer({name:'Prueba',pos:'FWD',arch:'fin',num:9,sup:'Meteoro',skin:'#e8b88a',hair:'#222',hs:1,alloc:{}},0,1,60);
  const fx=G.carNext(P),cfg=G.carCfg(P,P.club,fx.opp,true,false),w=G.newWorld(cfg);G.startKickoff(w,0);const e=G.emptyInput();let n=0;
  while(n<60*2*60*4){e.dx=Math.sin(n/50);e.dy=Math.cos(n/70);e.a1p=n%40===0;e.a2=(n%200)<30;G.step(w,e);n++;w.ev.length=0;if(w.state==='half')G.nextHalf(w);if(w.state==='full')break;}
  const rep=G.carAfter(P,w,fx,false);
  console.log('Partido humano: resultado',rep.mine+'-'+rep.opp,'rating',rep.hero.rating,'xp',rep.hero.xp,'sim',rep.hero.sim);
  ok(rep.hero.rating>=3&&rep.hero.rating<=10,'rating válido');
}
console.log(fails?('FALLOS: '+fails):'TODO OK','| ms total',Date.now()-t0);

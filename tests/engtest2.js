const fs=require('fs'),vm=require('vm');
const code=['logic1.js','logic2.js','logic3.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n');
vm.runInThisContext(code+'\nthis.__G={newWorld,step,startKickoff,nextHalf,emptyInput,TEAMS};');
const G=__G;
for(const ns of [true,false]) for(const hl of [60,90]){
  let goals=0,N=24,sup=0,t0=Date.now(),dr=0;
  for(let i=0;i<N;i++){
    const w=G.newWorld({home:i%4,away:(i+1+Math.floor(i/4))%4,diff:1,halfLen:hl,auto:true,noSuper:ns,replay:false});
    G.startKickoff(w,0);const e=G.emptyInput();let n=0;
    while(n<hl*2*60*4){G.step(w,e);n++;w.ev.length=0;if(w.state==='half')G.nextHalf(w);if(w.state==='full')break;}
    goals+=w.score[0]+w.score[1];sup+=w.stats[0].supers+w.stats[1].supers;if(w.score[0]===w.score[1])dr++;
  }
  console.log('noSuper',ns,'halfLen',hl,'goles/partido',(goals/N).toFixed(2),'supers/partido',(sup/N).toFixed(2),'empates',dr+'/'+N,'ms/partido',((Date.now()-t0)/N).toFixed(0));
}

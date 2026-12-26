/* ===== música: temas originales generados con Web Audio (sin archivos externos) ===== */
var MUS={on:true,want:'menu',scene:'',cur:null,bus:null,lp:null,vol:null,comp:null,stg:null,dly:null,dsend:null,noise:null,
  timer:0,step:0,next:0,loop:0,layer:1,inten:0.35,endT:0};
function mf(m){return 440*Math.pow(2,(m-69)/12);}
var NOTEI={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
function mn(s){var m=/^([A-G])(#?)(\d)$/.exec(s);return 12*(+m[3]+1)+NOTEI[m[1]]+(m[2]?1:0);}
/* melodía como texto: "E5/4" = mi5 durante 4 semicorcheas, "r/2" = silencio */
function parseMel(str){var ev={},pos=0;str.split(/\s+/).forEach(function(t){if(!t)return;var a=t.split('/'),d=+a[1];if(a[0]!=='r')ev[pos]={m:mn(a[0]),d:d};pos+=d;});return {ev:ev,len:pos};}
function chordOf(c){return [c[0],c[0]+(c[1]==='m'?3:4),c[0]+7];}

/* prog: raíz (nota MIDI del bajo) y modo de cada compás. 8 compases de 16 pasos = 128 pasos por vuelta. */
var MSC={
  /* "Estadio de noche": himno amplio en La menor / Do mayor */
  menu:{kind:'menu',bpm:100,
    prog:[[45,'m'],[41,'M'],[48,'M'],[43,'M'],[45,'m'],[41,'M'],[43,'M'],[43,'M']],
    mel:'E5/4 A5/4 G5/2 E5/2 C5/4  A5/4 F5/4 E5/2 F5/2 C5/4  E5/4 G5/4 C6/4 B5/2 G5/2  B5/4 D6/4 B5/2 G5/2 D5/4 '+
        'E5/4 A5/4 C6/4 B5/2 A5/2  A5/4 C6/4 A5/2 F5/2 A5/4  G5/2 B5/2 D6/4 C6/2 B5/2 A5/4  G5/8 r/4 D5/2 G5/2'},
  /* "Balón de fuego": ritmo directo en Mi menor, con capas que suben con la tensión del partido */
  match:{kind:'match',bpm:138,
    prog:[[40,'m'],[48,'M'],[43,'M'],[50,'M'],[40,'m'],[48,'M'],[50,'M'],[50,'M']],
    mel:'E5/3 G5/1 B5/4 A5/2 G5/2 E5/4  E5/3 G5/1 C6/4 B5/2 G5/2 E5/4  D5/3 G5/1 B5/4 A5/2 G5/2 D5/4  F#5/3 A5/1 D6/4 C#6/2 A5/2 F#5/4 '+
        'B5/3 G5/1 E5/4 G5/2 B5/2 E6/4  C6/3 G5/1 E5/4 G5/2 C6/2 E6/4  D6/4 C#6/2 A5/2 F#5/4 A5/4  D6/2 A5/2 F#5/2 A5/2 D5/4 r/4'}
};
(function(){for(var k in MSC){var p=parseMel(MSC[k].mel);MSC[k].ev=p.ev;MSC[k].len=p.len;}})();

/* ---------- instrumentos ---------- */
function mVoice(bus,type,fr,t,dur,vol,o){
  o=o||{};
  var g=AC.createGain(),a=o.a||0.008,r=o.r||0.07,s=o.s==null?0.65:o.s,f=null,n=o.det?2:1,i,os;
  dur=Math.max(dur,a+0.02);
  g.gain.setValueAtTime(0.0001,t);
  g.gain.linearRampToValueAtTime(vol,t+a);
  g.gain.setTargetAtTime(Math.max(0.0002,vol*s),t+a,o.d||0.09);
  g.gain.setTargetAtTime(0.0001,t+dur,r/3);
  if(o.lp){f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=o.lp;f.Q.value=o.q||0.7;f.connect(g);}
  for(i=0;i<n;i++){
    os=AC.createOscillator();os.type=type;os.frequency.value=fr;
    if(o.det)os.detune.value=i?o.det:-o.det;
    os.connect(f||g);os.start(t);os.stop(t+dur+r*2.2);
  }
  g.connect(bus);
  if(o.send&&MUS.dsend)g.connect(MUS.dsend);
}
function mNoise(bus,t,dur,v,type,fr,q){
  var s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();
  s.buffer=MUS.noise;s.loop=true;f.type=type;f.frequency.value=fr;f.Q.value=q||0.7;
  g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(0.0008,t+dur);
  s.connect(f);f.connect(g);g.connect(bus);s.start(t,Math.random()*0.7,dur+0.03);
}
function mKick(bus,t,v){
  var o=AC.createOscillator(),g=AC.createGain();
  o.type='sine';o.frequency.setValueAtTime(155,t);o.frequency.exponentialRampToValueAtTime(44,t+0.13);
  g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.24);
  o.connect(g);g.connect(bus);o.start(t);o.stop(t+0.26);
}
function mSnare(bus,t,v){
  mNoise(bus,t,0.14,v,'bandpass',1900,0.8);
  var o=AC.createOscillator(),g=AC.createGain();
  o.type='triangle';o.frequency.setValueAtTime(210,t);o.frequency.exponentialRampToValueAtTime(130,t+0.08);
  g.gain.setValueAtTime(v*0.6,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.1);
  o.connect(g);g.connect(bus);o.start(t);o.stop(t+0.12);
}
function mHat(bus,t,v,open){mNoise(bus,t,open?0.09:0.035,v,'highpass',7200,0.6);}

/* ---------- secuenciador ---------- */
function menuStep(sc,st,t){
  var sd=60/sc.bpm/4,bar=st>>4,s=st&15,ch=sc.prog[bar],tn=chordOf(ch),r=ch[0],bus=MUS.bus,lead=(MUS.loop%2===0),e;
  if(s===0){
    tn.forEach(function(m){mVoice(bus,'triangle',mf(m+12),t,sd*15,0.05,{a:0.4,r:0.6,s:0.9,lp:1500});});
    mVoice(bus,'sine',mf(r+24),t,sd*15,0.025,{a:0.5,r:0.6,s:0.9});
  }
  if(s===0)mVoice(bus,'sawtooth',mf(r),t,sd*7,0.15,{lp:520,r:0.08,s:0.8});
  else if(s===8)mVoice(bus,'sawtooth',mf(r),t,sd*5,0.13,{lp:520,r:0.08,s:0.8});
  else if(s===12)mVoice(bus,'sawtooth',mf(r+7),t,sd*2,0.1,{lp:600,r:0.05,s:0.7});
  else if(s===14)mVoice(bus,'sawtooth',mf(r+12),t,sd*2,0.09,{lp:700,r:0.05,s:0.7});
  if(!(s&1)){
    var ix=[0,1,2,3,2,1,2,1][s>>1],pool=[tn[0],tn[1],tn[2],tn[0]+12];
    mVoice(bus,'triangle',mf(pool[ix]+24),t,sd*1.8,lead?0.04:0.06,{a:0.004,r:0.1,s:0.3,d:0.06,send:true});
  }
  if(s===0||s===8)mKick(bus,t,0.5);else if(s===10)mKick(bus,t,0.22);
  if(s===4||s===12)mSnare(bus,t,0.12);
  if(!(s&1))mHat(bus,t,0.04,false);
  e=sc.ev[st];
  if(e&&lead)mVoice(bus,'sawtooth',mf(e.m),t,e.d*sd*0.96,0.085,{a:0.015,r:0.1,s:0.7,lp:3200,det:6,send:true});
}
function matchStep(sc,st,t){
  var sd=60/sc.bpm/4,bar=st>>4,s=st&15,ch=sc.prog[bar],tn=chordOf(ch),r=ch[0],bus=MUS.bus,L=MUS.layer,e;
  /* base: colchón, bajo, bombo y hi-hat */
  if(s===0)tn.forEach(function(m){mVoice(bus,'sawtooth',mf(m+12),t,sd*15,0.03,{a:0.05,r:0.3,s:0.9,lp:900});});
  if(!(s&1)){
    var oct=(s===6||s===14)?12:0;
    mVoice(bus,'sawtooth',mf(r+oct),t,sd*1.7,s===0?0.19:0.16,{lp:430,r:0.05,s:0.7});
  }
  if(!(s&3))mKick(bus,t,0.6);
  if((s&3)===2)mHat(bus,t,0.09,true);
  if(L>=1){
    if(s===4||s===12)mSnare(bus,t,0.25);
    if(s&1)mHat(bus,t,0.04,false);
    var pool=[tn[0],tn[1],tn[2],tn[0]+12],ix=[0,1,2,3,2,1,2,3,0,1,2,3,2,1,2,1][s];
    mVoice(bus,'square',mf(pool[ix]+12),t,sd*1.2,0.038,{a:0.004,r:0.06,s:0.4,d:0.05,lp:3000,send:true});
    if(bar===7&&s>=12)mSnare(bus,t,0.12+(s-12)*0.07);
  }
  if(L>=2){
    if(s===10||s===14)mKick(bus,t,0.3);
    e=sc.ev[st];
    if(e)mVoice(bus,'sawtooth',mf(e.m),t,e.d*sd*0.96,0.085,{a:0.012,r:0.08,s:0.7,lp:3800,det:7,send:true});
  }
}
function mStep(sc,st,t){if(sc.kind==='menu')menuStep(sc,st,t);else matchStep(sc,st,t);}

/* ---------- grafo de audio ---------- */
function musicGraph(){
  if(MUS.comp||!AC||!master)return;
  var d,i,comp,vol,lp,stg,dly,fb,send,dlp;
  MUS.noise=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);d=MUS.noise.getChannelData(0);
  for(i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  comp=AC.createDynamicsCompressor();comp.threshold.value=-16;comp.knee.value=12;comp.ratio.value=4;comp.attack.value=0.005;comp.release.value=0.2;
  comp.connect(master);
  vol=AC.createGain();vol.gain.value=0.5;vol.connect(comp);
  lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=18000;lp.Q.value=0.5;lp.connect(vol);
  stg=AC.createGain();stg.gain.value=0.6;stg.connect(comp);
  dly=AC.createDelay(1.5);dly.delayTime.value=0.44;fb=AC.createGain();fb.gain.value=0.34;send=AC.createGain();send.gain.value=0.3;
  dlp=AC.createBiquadFilter();dlp.type='lowpass';dlp.frequency.value=2600;
  send.connect(dly);dly.connect(dlp);dlp.connect(fb);fb.connect(dly);dlp.connect(lp);
  MUS.comp=comp;MUS.vol=vol;MUS.lp=lp;MUS.stg=stg;MUS.dly=dly;MUS.dsend=send;
}
function musicStopBus(){
  var old=MUS.bus;
  if(old&&AC){
    var now=AC.currentTime;
    try{old.gain.cancelScheduledValues(now);old.gain.setValueAtTime(old.gain.value,now);old.gain.linearRampToValueAtTime(0,now+0.5);}catch(e){}
    setTimeout(function(){try{old.disconnect();}catch(e){}},1200);
  }
  MUS.bus=null;MUS.cur=null;MUS.scene='';
}
function musicApply(){
  if(!AC||!master||!MUS.on)return;
  if(MUS.scene===MUS.want&&(MUS.bus||MUS.want===''))return;
  musicGraph();
  musicStopBus();
  if(!MUS.want)return;
  var now=AC.currentTime,sc=MSC[MUS.want],bus;
  if(!sc)return;
  bus=AC.createGain();bus.gain.setValueAtTime(0,now);bus.gain.linearRampToValueAtTime(1,now+0.35);bus.connect(MUS.lp);
  MUS.bus=bus;MUS.cur=sc;MUS.scene=MUS.want;MUS.step=0;MUS.loop=0;MUS.next=now+0.12;
  MUS.layer=(sc.kind==='match')?(MUS.inten>0.4?1:0):1;
  MUS.dly.delayTime.setValueAtTime(60/sc.bpm*0.75,now);
}
function musicScene(name){
  if(MUS.endT){clearTimeout(MUS.endT);MUS.endT=0;}
  MUS.want=name;
  musicApply();
}
function musicPickLayer(){
  var i=MUS.inten,l=MUS.layer;
  if(l===0&&i>0.4)l=1;else if(l>=1&&i<0.3)l=0;
  if(l===1&&i>0.72)l=2;else if(l===2&&i<0.6)l=1;
  MUS.layer=l;
}
function musicTune(now){
  var f=18000,v=1,i,sp,left,adv;
  if(scr==='play'&&W&&MUS.scene==='match'){
    var s=W.state;
    if(paused){f=650;v=0.4;}
    else if(s==='half'||s==='full'){f=1300;v=0.5;}
    else if(s==='goal'){f=3000;v=0.16;}
    else if(s==='replay'){f=1500;v=0.6;}
    else if(s==='cine'){f=1100;v=0.3;}
    sp=Math.max(W.spirit[0],W.spirit[1])/100;left=1-W.clock/W.halfLen;
    adv=W.poss===0?W.ball.x/PL:1-W.ball.x/PL;
    i=0.3+sp*0.3;
    if(left<0.22)i+=0.18;
    if(adv>0.68)i+=0.14;
    if(W.half===2&&left<0.3&&Math.abs(W.score[0]-W.score[1])<=1)i+=0.1;
    if(isNaN(i))i=0.3;
    MUS.inten=MUS.inten*0.9+Math.min(1,i)*0.1;
  }
  MUS.lp.frequency.setTargetAtTime(f,now,0.12);MUS.vol.gain.setTargetAtTime(0.5*v,now,0.12);
}
function musicTick(){
  if(!AC||!MUS.on||!MUS.cur||!MUS.bus||AC.state!=='running')return;
  try{
    var sc=MUS.cur,sd=60/sc.bpm/4,now=AC.currentTime;
    if(MUS.next<now-0.05)MUS.next=now+0.05;
    if(muted){MUS.next=now+0.1;return;}
    while(MUS.next<now+0.22){
      if((MUS.step&15)===0)musicPickLayer();
      mStep(sc,MUS.step,MUS.next);
      MUS.step++;if(MUS.step>=sc.len){MUS.step=0;MUS.loop++;}
      MUS.next+=sd;
    }
    musicTune(now);
  }catch(e){MUS.on=false;musicStopBus();}
}

/* ---------- fanfarrias ---------- */
function musicStinger(kind,delay){
  if(!AC||!MUS.on||muted||!MUS.stg||AC.state!=='running')return;
  var t=AC.currentTime+(delay||0.03),b=MUS.stg;
  var saw=function(m,o,d,v){mVoice(b,'sawtooth',mf(m),t+o,d,v,{lp:3400,det:6,a:0.01,r:0.08});};
  var chord=function(ms,o,d,v,r){ms.forEach(function(m){mVoice(b,'sawtooth',mf(m),t+o,d,v,{lp:3200,det:7,a:0.012,s:0.8,r:r||0.5});});};
  var soft=function(m,o,d,v){mVoice(b,'triangle',mf(m),t+o,d,v,{lp:1500,a:0.02,r:0.25});};
  if(kind==='goal'){
    saw(67,0,0.13,0.1);saw(71,0.11,0.13,0.1);saw(74,0.22,0.13,0.1);
    chord([55,67,71,74,79],0.34,1.3,0.06,0.6);
    mNoise(b,t+0.34,1.2,0.1,'highpass',5500,0.7);
  }else if(kind==='conc'){
    soft(64,0,0.3,0.1);soft(62,0.28,0.3,0.1);soft(59,0.56,0.9,0.1);
    mVoice(b,'sine',mf(40),t,1.4,0.12,{a:0.05,r:0.5});
  }else if(kind==='win'){
    saw(60,0,0.13,0.1);saw(64,0.12,0.13,0.1);saw(67,0.24,0.13,0.1);saw(72,0.36,0.2,0.1);
    chord([48,60,64,67,72,76],0.36,1.9,0.055,0.8);
    mNoise(b,t+0.36,1.5,0.11,'highpass',5000,0.7);
  }else if(kind==='lose'){
    soft(69,0,0.5,0.1);soft(67,0.5,0.5,0.1);soft(64,1.0,1.4,0.1);
    mVoice(b,'sine',mf(33),t,2.6,0.1,{a:0.2,r:0.8});
  }else if(kind==='draw'){
    [60,67,74].forEach(function(m){mVoice(b,'triangle',mf(m),t,1.2,0.08,{lp:1800,a:0.25,r:0.5});});
    [60,64,67].forEach(function(m){mVoice(b,'triangle',mf(m),t+1.1,1.5,0.08,{lp:1800,a:0.1,r:0.7});});
  }
}
/* al acabar el partido: fanfarria y vuelta suave al tema de menú */
function musicEnd(kind){
  musicStinger(kind,0.1);
  musicScene('');
  MUS.endT=setTimeout(function(){MUS.endT=0;musicScene('menu');},kind==='win'?3000:2600);
}

/* ---------- ajustes ---------- */
function musicLabels(){
  var l=MUS.on?'Música: sí':'Música: no';
  Array.prototype.forEach.call(document.querySelectorAll('.js-mus'),function(b){b.textContent=l;});
}
function musicSetOn(on){
  MUS.on=!!on;
  try{localStorage.setItem('ss_music',MUS.on?'1':'0');}catch(e){}
  musicLabels();
  if(!AC||!master)return;
  if(MUS.on){MUS.scene='';musicApply();}else musicStopBus();
}
function musicToggle(){
  audioInit();
  musicSetOn(!MUS.on);
  if(typeof toast==='function')toast('Música: '+(MUS.on?'sí':'no'));
}
function musicLoadPrefs(){
  try{MUS.on=localStorage.getItem('ss_music')!=='0';}catch(e){}
  musicLabels();
}
/* se llama al crear el contexto de audio (primer gesto del usuario) */
function musicBoot(){
  musicGraph();
  musicApply();
  if(!MUS.timer)MUS.timer=setInterval(musicTick,60);
}
document.addEventListener('visibilitychange',function(){
  if(!AC||!AC.suspend||typeof OfflineAudioContext!=='undefined'&&AC instanceof OfflineAudioContext)return;
  try{if(document.hidden)AC.suspend();else AC.resume();}catch(e){}
});

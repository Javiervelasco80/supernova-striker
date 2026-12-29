/* Reto semanal, informe de fallos y recuperación ante errores (navegador). */
const { chromium } = require('playwright');
const fs=require('fs'),path=require('path');
const HTML=process.env.PAGE||path.join(__dirname,'index.html');
const body=fs.readFileSync(HTML,'utf8');
const full=/^\s*<!doctype/i.test(body)?body:'<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style>:root{color-scheme:light}body{margin:0;font:14px system-ui}[hidden]{display:none!important}</style></head><body>'+body+'</body></html>';
const THREE=process.env.THREE_JS;
let n=0,fails=0;const ok=(c,m)=>{n++;if(!c){fails++;console.log('  FAIL',m);}else console.log('  ok  ',m);};
const wait=(p,ms)=>p.waitForTimeout(ms);
(async()=>{
  const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const errs=[];
  const mk=async(url,ctxOpts={})=>{
    const c=await b.newContext(Object.assign({viewport:{width:1280,height:720}},ctxOpts));
    const p=await c.newPage();
    p.on('pageerror',e=>errs.push(e.message));
    await p.route('**/three.min.js',r=>THREE?r.fulfill({body:fs.readFileSync(THREE),contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'}}):r.continue());
    await p.route('**/fonts.g*/**',r=>r.abort());
    await p.route('https://javiervelasco80.github.io/**',r=>r.fulfill({body:full,contentType:'text/html; charset=utf-8'}));
    await p.goto(url);await wait(p,600);return p;
  };
  const S=p=>p.evaluate(()=>({scr,mode:cfg.mode,state:W&&W.state,teams:W&&W.teamIdx,g3:G3.on,t:W&&W.t}));
  const foc=p=>p.evaluate(()=>{const a=document.activeElement;return a?(a.id||a.className+':'+(a.dataset.i||'')):'';});
  const key=async(p,k)=>{await p.keyboard.press(k);await wait(p,80);};
  const finish=async(p,score)=>{
    await p.evaluate(s=>{W.score=s;W.half=2;W.state='full';emit(W,'fulltime',{});},score);
    await p.waitForFunction(()=>!document.getElementById('o-end').hidden,null,{timeout:15000});
  };
  fs.writeFileSync(path.join(__dirname,'index_t.html'),full);
  const URL='file://'+path.join(__dirname,'index_t.html');

  console.log('A. reto de la semana');
  let p=await mk(URL,{permissions:['clipboard-read','clipboard-write']});
  ok(await p.isVisible('#wk-badge'),'el menú marca el reto como NUEVO');
  await p.click('#btn-weekly');await wait(p,200);
  ok((await S(p)).scr==='weekly','abre la pantalla del reto');
  ok(/^Semana del \d+.* · cambia en \d+ días?$/.test(await p.textContent('#wk-date')),'fecha: '+await p.textContent('#wk-date'));
  ok(await p.locator('#wk-rules li').count()===2,'muestra dos reglas');
  ok(await p.locator('#wk-mine .pick').count()===4,'cuatro equipos para elegir');
  await p.click('#wk-mine .pick[data-i="2"]');await wait(p,100);
  ok(await p.getAttribute('#wk-mine .pick[data-i="2"]','aria-pressed')==='true','marca el equipo elegido');
  await key(p,'ArrowDown');await key(p,'ArrowDown');
  ok(['btn-wk-go','btn-wk-back'].includes(await foc(p)),'con el teclado se llega a los botones: '+await foc(p));
  if(await foc(p)==='btn-wk-back')await key(p,'ArrowRight');
  await key(p,'Enter');await wait(p,900);
  let s=await S(p);
  ok(s.scr==='play'&&s.mode==='weekly','empieza el partido del reto');
  ok(s.teams&&s.teams[0]===2&&s.teams[1]===4,'tu equipo contra el invitado: '+s.teams);
  ok(await p.evaluate(()=>JSON.stringify(W.mods)===JSON.stringify(wk.ch.mods)&&W.halfLen===wk.ch.half),'aplica las reglas de la semana');
  if(THREE)ok(s.g3===true,'gráficos 3D activos con el equipo invitado');
  await wait(p,1500);
  await p.screenshot({path:path.join(__dirname,'wk_play.png')});
  await finish(p,[9,0]);
  ok(await p.textContent('#end-res')==='¡RETO SUPERADO!','victoria: reto superado');
  ok(await p.evaluate(()=>!!JSON.parse(localStorage.getItem('ss_weekly')).beaten[wk.ch.week]),'se guarda el reto superado');
  ok(await p.textContent('#btn-end-next')==='Jugar otra vez','botón "Jugar otra vez"');
  await p.click('#btn-end-next');await wait(p,500);
  s=await S(p);
  ok(s.scr==='play'&&s.teams[1]===4&&s.state!=='full','repite el reto');
  await finish(p,[0,9]);
  ok(await p.textContent('#end-res')==='RETO PENDIENTE'&&await p.textContent('#btn-end-next')==='Reintentar','derrota: permite reintentar');
  await p.click('#btn-end-menu');await wait(p,200);
  ok((await S(p)).scr==='weekly','"Menú" vuelve al reto');
  ok((await p.textContent('#wk-state')).includes('superado esta semana')&&(await p.textContent('#wk-state')).includes('racha: 1 semana'),'recuerda la victoria y la racha');
  await p.click('#btn-wk-back');await wait(p,150);
  ok((await S(p)).scr==='title'&&await p.isHidden('#wk-badge'),'al volver ya no dice NUEVO');
  /* el partido rápido sigue como antes, sin reglas */
  await p.click('#btn-quick');await wait(p,150);await p.click('#btn-sel-go');await wait(p,400);
  ok(await p.evaluate(()=>Object.keys(W.mods).length===0&&W.teamIdx[1]<4),'el partido rápido no hereda las reglas');
  await p.evaluate(()=>go('title'));await wait(p,100);

  console.log('B. informe de fallo');
  await p.click('#btn-report');await wait(p,150);
  ok(await p.isVisible('#o-report'),'abre el informe');
  await p.click('#rep-text');await p.keyboard.type('El balón se atasca wasd',{delay:10});
  ok(await p.inputValue('#rep-text')==='El balón se atasca wasd','se puede escribir sin que se mueva el foco');
  const full1=await p.inputValue('#rep-full');
  ok(/ v\d+\.\d+/.test(full1)&&full1.includes('El balón se atasca')&&full1.includes('Errores guardados:\n- ninguno'),'el informe lleva versión, descripción y errores');
  ok(await p.isHidden('#btn-rep-gh'),'fuera de la web alojada no ofrece enviar a GitHub');
  await p.click('#btn-rep-copy');await wait(p,200);
  ok(await p.evaluate(async()=>(await navigator.clipboard.readText()).includes('El balón se atasca')),'copia el informe');
  await p.click('#btn-rep-close');await wait(p,100);
  ok(await p.isHidden('#o-report')&&(await S(p)).scr==='title','cierra');

  console.log('C. recuperación ante errores');
  await p.click('#btn-quick');await wait(p,150);await p.click('#btn-sel-go');await wait(p,700);
  /* se espera a que ocurra, no un tiempo fijo; si no ocurre, se anota qué estaba haciendo el juego */
  const until=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:20000,polling:200}).catch(()=>{});
  const diag=()=>p.evaluate(()=>new Promise(res=>{let f=0,on=true;const tick=()=>{f++;if(on)requestAnimationFrame(tick);};requestAnimationFrame(tick);
    setTimeout(()=>{on=false;res(JSON.stringify({fps:f,scr,paused,state:W&&W.state,t:W&&+W.t.toFixed(2),g3:G3.on,errores:ERRORS.slice(-3).map(e=>e.msg+' x'+e.n)}));},1000);}));
  if(THREE){
    await p.evaluate(()=>{const r=render;window.render=dt=>{if(G3.on)throw new Error('fallo gráfico de prueba');r(dt);};});
    await until(()=>!G3.on);
    const t0=(await S(p)).t;await until(t=>W&&W.t>t,t0);s=await S(p);
    const goes=s.g3===false&&s.scr==='play'&&s.t>t0;
    ok(goes,'un fallo 3D pasa a 2D y el partido sigue'+(goes?'':' '+await diag()));
    ok(await p.evaluate(()=>localStorage.getItem('ss_gfx')!=='0'&&localStorage.getItem('ss_gfx')!=='2d'),'no cambia la preferencia guardada');
  }
  await p.evaluate(()=>{window.__step=step;window.step=()=>{throw new Error('fallo de simulación de prueba');};});
  await until(()=>scr==='title');s=await S(p);
  ok(s.scr==='title','si el partido se rompe, vuelve al menú en vez de congelarse'+(s.scr==='title'?'':' '+await diag()));
  ok((await p.textContent('#toast')).includes('Algo ha fallado'),'avisa al jugador');
  await p.evaluate(()=>{window.step=window.__step;});
  await p.reload();await wait(p,600);
  await p.click('#btn-report');await wait(p,150);
  ok((await p.inputValue('#rep-full')).includes('fallo de simulación de prueba'),'los errores se conservan para el informe');
  await p.click('#btn-rep-close');

  console.log('D. web alojada');
  const h=await mk('https://javiervelasco80.github.io/supernova-striker/');
  await h.click('#btn-report');await wait(h,150);
  const href=await h.getAttribute('#btn-rep-gh','href');
  ok(await h.isVisible('#btn-rep-gh')&&href.startsWith('https://github.com/Javiervelasco80/supernova-striker/issues/new?title='),'ofrece abrir la incidencia en GitHub');

  console.log('\nErrores de página no controlados:',errs.length?errs:'ninguno');
  await b.close();
  if(fails||errs.length){console.log('FALLOS:',fails,'de',n);process.exit(1);}
  console.log('TODO OK ('+n+' comprobaciones)');
})().catch(e=>{console.error(e);process.exit(1);});

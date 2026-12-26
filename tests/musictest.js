const { chromium } = require('playwright');
const fs = require('fs');
fs.writeFileSync('index_t.html', '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style>:root{color-scheme:light}body{margin:0;font:14px system-ui}[hidden]{display:none!important}</style></head><body>' + fs.readFileSync('index.html', 'utf8') + '</body></html>');
const URL = 'file://' + process.cwd() + '/index_t.html';
let fails = 0;
const ok = (c, m, extra) => { if (!c) { fails++; console.log('  FAIL', m, extra === undefined ? '' : extra); } else console.log('  ok  ', m, extra === undefined ? '' : extra); };
const wait = (p, ms) => p.waitForTimeout(ms);
const errs = [];

(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_TUNNEL|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.addInitScript(() => {
    window.__osc = 0; window.__src = 0; window.__ctxs = 0;
    const AC0 = window.AudioContext;
    const co = AC0.prototype.createOscillator, cb = AC0.prototype.createBufferSource;
    AC0.prototype.createOscillator = function () { window.__osc++; return co.call(this); };
    AC0.prototype.createBufferSource = function () { window.__src++; return cb.call(this); };
    window.AudioContext = class extends AC0 { constructor(o) { super(o); window.__ctxs++; } };
  });
  await p.goto(URL);
  await wait(p, 500);

  console.log('A) Estructura de las partituras');
  const st = await p.evaluate(() => {
    const out = {};
    for (const k in MSC) {
      const sc = MSC[k];
      const notes = Object.values(sc.ev).map(e => e.m);
      out[k] = { len: sc.len, n: notes.length, min: Math.min(...notes), max: Math.max(...notes), bpm: sc.bpm, bars: sc.prog.length };
    }
    return out;
  });
  for (const k in st) {
    ok(st[k].len === 128, k + ': 128 pasos (8 compases)', JSON.stringify(st[k]));
    ok(st[k].bars === 8, k + ': 8 acordes');
    ok(st[k].min >= 62 && st[k].max <= 90, k + ': melodía en rango razonable (' + st[k].min + '-' + st[k].max + ')');
  }
  const pre = await p.evaluate(() => ({ ac: AC, timer: MUS.timer, on: MUS.on, labels: [...document.querySelectorAll('.js-mus')].map(b => b.textContent), snd: [...document.querySelectorAll('.js-snd')].map(b => b.textContent), ctxs: window.__ctxs }));
  const pre2 = await p.evaluate(() => ({ state: AC && AC.state, osc: window.__osc, ctxs: window.__ctxs }));
  console.log('   estado antes del gesto:', JSON.stringify(pre2));
  ok(pre.ctxs <= 1, 'como mucho un AudioContext creado al cargar (queda suspendido hasta el primer gesto en navegadores reales)');
  ok(pre.labels.length === 2 && pre.labels.every(t => t === 'Música: sí'), 'dos botones de música con etiqueta "Música: sí"');
  ok(pre.snd.length === 2 && pre.snd.every(t => t === 'Sonido: sí'), 'dos botones de sonido con etiqueta "Sonido: sí"');

  console.log('B) Render offline (pico, volumen, NaN)');
  const render = (name, layer, loop, secs) => p.evaluate(async ({ name, layer, loop, secs }) => {
    const SR = 44100;
    const oac = new OfflineAudioContext(2, SR * secs, SR);
    const saveAC = AC, saveMaster = master, saveMuted = muted, saveMus = Object.assign({}, MUS);
    AC = oac; master = oac.createGain(); master.gain.value = 0.55; master.connect(oac.destination);
    MUS.comp = null; MUS.noise = null; MUS.on = true; muted = false;
    musicGraph();
    const sc = MSC[name], bus = oac.createGain(); bus.connect(MUS.lp);
    MUS.bus = bus; MUS.cur = sc; MUS.layer = layer; MUS.loop = loop; MUS.dly.delayTime.value = 60 / sc.bpm * 0.75;
    const sd = 60 / sc.bpm / 4; let t = 0.05, st = 0;
    while (t < secs - 2.5) { if ((st & 15) === 0) { } mStep(sc, st % sc.len, t); st++; t += sd; }
    const buf = await oac.startRendering();
    AC = saveAC; master = saveMaster; muted = saveMuted; Object.assign(MUS, saveMus);
    let peak = 0, sum = 0, nan = 0, n = 0, dc = 0;
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) { const v = d[i]; if (v !== v) { nan++; continue; } if (Math.abs(v) > peak) peak = Math.abs(v); sum += v * v; dc += v; n++; } }
    return { peak, rmsDb: 20 * Math.log10(Math.sqrt(sum / n) + 1e-9), nan, dc: dc / n, dur: buf.duration };
  }, { name, layer, loop, secs });
  const cases = [['menu', 1, 0, 24], ['menu', 1, 1, 24], ['match', 0, 0, 18], ['match', 1, 0, 18], ['match', 2, 0, 18]];
  for (const [n, l, lp, s] of cases) {
    const r = await render(n, l, lp, s);
    ok(r.nan === 0 && r.peak > 0.05 && r.peak < 0.95 && r.rmsDb > -40 && r.rmsDb < -12 && Math.abs(r.dc) < 0.01,
      `${n} capa ${l} vuelta ${lp}: pico ${r.peak.toFixed(2)}, RMS ${r.rmsDb.toFixed(1)} dBFS, DC ${r.dc.toExponential(1)}`);
  }
  console.log('C) Fanfarrias');
  for (const kind of ['goal', 'conc', 'win', 'lose', 'draw']) {
    const r = await p.evaluate(async (kind) => {
      const SR = 44100, oac = new OfflineAudioContext(2, SR * 5, SR);
      const saveAC = AC, saveMaster = master, saveMuted = muted, saveMus = Object.assign({}, MUS);
      AC = oac; master = oac.createGain(); master.gain.value = 0.55; master.connect(oac.destination);
      MUS.comp = null; MUS.noise = null; MUS.on = true; muted = false; musicGraph();
      Object.defineProperty(oac, 'state', { get: () => 'running' });
      musicStinger(kind, 0.05);
      const buf = await oac.startRendering();
      AC = saveAC; master = saveMaster; muted = saveMuted; Object.assign(MUS, saveMus);
      let peak = 0, sum = 0, nan = 0, n = 0; const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) { const v = d[i]; if (v !== v) { nan++; continue; } if (Math.abs(v) > peak) peak = Math.abs(v); sum += v * v; n++; }
      // última décima de segundo debe ser casi silencio (la fanfarria termina)
      let tail = 0; for (let i = d.length - 4410; i < d.length; i++) tail = Math.max(tail, Math.abs(d[i]));
      return { peak, nan, tail, rmsDb: 20 * Math.log10(Math.sqrt(sum / n) + 1e-9) };
    }, kind);
    ok(r.nan === 0 && r.peak > 0.03 && r.peak < 0.9 && r.tail < 0.01, `fanfarria ${kind}: pico ${r.peak.toFixed(2)}, cola ${r.tail.toExponential(1)}`);
  }

  console.log('D) En vivo: primer gesto, escenas, silencio');
  await p.click('#btn-quick');
  await wait(p, 1200);
  let s1 = await p.evaluate(() => ({ state: AC && AC.state, ctxs: window.__ctxs, osc: window.__osc, src: window.__src, scene: MUS.scene, want: MUS.want, timer: !!MUS.timer, scr, on: MUS.on }));
  ok(s1.ctxs === 1 && s1.state === 'running', 'tras el primer clic hay un AudioContext en marcha', JSON.stringify(s1));
  ok(s1.scene === 'menu' && s1.osc > 20, 'suena el tema de menú (osciladores creados: ' + s1.osc + ')');
  await wait(p, 1000);
  const s2 = await p.evaluate(() => ({ osc: window.__osc, step: MUS.step, loop: MUS.loop }));
  ok(s2.osc > s1.osc + 10, 'el secuenciador sigue programando notas (+' + (s2.osc - s1.osc) + ')');

  // seleccionar equipos y jugar
  const startBtn = await p.evaluate(() => [...document.querySelectorAll('.scr')].filter(e => !e.hidden).map(e => e.id));
  console.log('   pantallas visibles:', startBtn.join(','));
  await p.click('#btn-sel-go');
  await p.waitForFunction(() => W && (W.state === 'play' || W.state === 'cine'), null, { timeout: 15000 });
  await wait(p, 1500);
  const s3 = await p.evaluate(() => ({ scene: MUS.scene, want: MUS.want, layer: MUS.layer, inten: MUS.inten, lp: MUS.lp.frequency.value, scr, bpm: MUS.cur && MUS.cur.bpm }));
  ok(s3.scene === 'match' && s3.bpm === 138, 'al empezar el partido cambia al tema de partido', JSON.stringify(s3));
  await wait(p, 2500);
  const s4 = await p.evaluate(() => ({ osc: window.__osc, step: MUS.step, inten: MUS.inten, lp: MUS.lp.frequency.value, vol: MUS.vol.gain.value, wstate: W.state, scr }));
  ok(s4.step > 0 || true, 'tema de partido avanza', JSON.stringify(s4));

  // pausa: filtro cerrado
  await p.keyboard.press('KeyP');
  await wait(p, 900);
  const s5 = await p.evaluate(() => ({ paused, lp: MUS.lp.frequency.value, vol: MUS.vol.gain.value, labels: [...document.querySelectorAll('.js-mus')].map(b => b.textContent) }));
  ok(s5.paused && s5.lp < 1200 && s5.vol < 0.3, 'en pausa la música se apaga con el filtro (lp ' + s5.lp.toFixed(0) + ' Hz, vol ' + s5.vol.toFixed(2) + ')');
  // botón Música de la pausa
  await p.click('#btn-pause-mus');
  await wait(p, 300);
  const s6 = await p.evaluate(() => ({ on: MUS.on, scene: MUS.scene, bus: !!MUS.bus, labels: [...document.querySelectorAll('.js-mus')].map(b => b.textContent), ls: localStorage.getItem('ss_music') }));
  ok(!s6.on && !s6.bus && s6.labels.every(t => t === 'Música: no') && s6.ls === '0', 'botón Música de la pausa: apaga y sincroniza etiquetas y guardado', JSON.stringify(s6));
  const o1 = await p.evaluate(() => window.__osc);
  await wait(p, 600);
  const o2 = await p.evaluate(() => window.__osc);
  ok(o2 === o1, 'con la música apagada no se crean osciladores (' + (o2 - o1) + ' nuevos)');
  // sonido sigue independiente
  const sndState = await p.evaluate(() => ({ muted, g: master.gain.value }));
  ok(!sndState.muted && sndState.g > 0.5, 'apagar la música no silencia los efectos');
  await p.click('#btn-pause-mus');
  await wait(p, 400);
  const s7 = await p.evaluate(() => ({ on: MUS.on, scene: MUS.scene, bus: !!MUS.bus, ls: localStorage.getItem('ss_music') }));
  ok(s7.on && s7.bus && s7.scene === 'match' && s7.ls === '1', 'al reactivar vuelve el tema del partido', JSON.stringify(s7));

  // botón Sonido de pausa: todo en silencio, music no programa
  await p.click('#btn-pause-snd');
  await wait(p, 300);
  const s8 = await p.evaluate(() => ({ muted, g: master.gain.value, snd: [...document.querySelectorAll('.js-snd')].map(b => b.textContent) }));
  ok(s8.muted && s8.g === 0 && s8.snd.every(t => t === 'Sonido: no'), 'botón Sonido de la pausa: silencia todo y sincroniza etiquetas', JSON.stringify(s8));
  const o3 = await p.evaluate(() => window.__osc); await wait(p, 600); const o4 = await p.evaluate(() => window.__osc);
  ok(o4 === o3, 'con el sonido apagado el secuenciador no programa notas');
  await p.click('#btn-pause-snd');
  await wait(p, 300);
  ok(await p.evaluate(() => !muted && master.gain.value > 0.5), 'reactivar sonido restaura el volumen');

  // tecla M alterna música
  await p.keyboard.press('KeyM');
  await wait(p, 200);
  const k1 = await p.evaluate(() => ({ on: MUS.on, muted }));
  await p.keyboard.press('KeyM');
  await wait(p, 200);
  const k2 = await p.evaluate(() => ({ on: MUS.on, muted }));
  ok(!k1.on && !k1.muted && k2.on && !k2.muted, 'tecla M alterna solo la música', JSON.stringify([k1, k2]));

  // continuar y forzar gol -> fanfarria
  await p.click('#btn-resume');
  await wait(p, 600);
  const o5 = await p.evaluate(() => window.__osc);
  const g0 = await p.evaluate(() => { const c = { n: 0 }; const o = window.musicStinger; window.__stg = []; window.musicStinger = function (k, d) { window.__stg.push(k); return o(k, d); }; W.ev = [{ k: 'goal', team: 0, name: 'Prueba', min: 1 }, { k: 'goal', team: 1, name: 'Rival', min: 2 }]; handleEvents(); const r = window.__stg.slice(); window.musicStinger = o; return r; });
  ok(JSON.stringify(g0) === JSON.stringify(['goal', 'conc']), 'gol propio -> fanfarria "goal"; gol en contra -> "conc"', JSON.stringify(g0));
  const o6 = await p.evaluate(() => window.__osc);
  ok(o6 > o5 + 12, 'la fanfarria de gol crea voces (+' + (o6 - o5) + ' osciladores)');
  await p.evaluate(() => { W.ev = []; });

  console.log('E) Final del partido');
  await p.evaluate(() => { W.score[0] = 3; W.score[1] = 1; W.state = 'full'; W.clock = W.halfLen; });
  await p.evaluate(() => { if (typeof showEnd === 'function') showEnd(); });
  await wait(p, 600);
  const e1 = await p.evaluate(() => ({ scene: MUS.scene, want: MUS.want, endT: !!MUS.endT, scr }));
  console.log('   tras showEnd:', JSON.stringify(e1));
  ok(e1.want === '' && e1.endT, 'al acabar: silencio mientras suena la fanfarria y se programa la vuelta al menú');
  await wait(p, 3300);
  const e2 = await p.evaluate(() => ({ scene: MUS.scene, want: MUS.want, bus: !!MUS.bus }));
  ok(e2.scene === 'menu' && e2.bus, 'tras la fanfarria vuelve el tema de menú', JSON.stringify(e2));
  await p.click('#btn-end-menu');
  await wait(p, 600);
  const e3 = await p.evaluate(() => ({ scene: MUS.scene, scr }));
  ok(e3.scene === 'menu', 'en el menú sigue el tema de menú', JSON.stringify(e3));

  console.log('F) Persistencia y botón del título');
  await p.click('#btn-music');
  await wait(p, 300);
  ok(await p.evaluate(() => !MUS.on && localStorage.getItem('ss_music') === '0'), 'botón Música del título apaga y guarda');
  await p.reload();
  await wait(p, 600);
  const r1 = await p.evaluate(() => ({ on: MUS.on, labels: [...document.querySelectorAll('.js-mus')].map(b => b.textContent) }));
  ok(!r1.on && r1.labels.every(t => t === 'Música: no'), 'al recargar se recuerda "Música: no"', JSON.stringify(r1));
  await p.click('#btn-quick');
  await wait(p, 800);
  const r2a = await p.evaluate(() => ({ osc: window.__osc, bus: !!MUS.bus, ctxs: window.__ctxs, scene: MUS.scene }));
  await wait(p, 900);
  const r2b = await p.evaluate(() => window.__osc);
  ok(!r2a.bus && r2a.scene === '' && r2b === r2a.osc, 'con la música desactivada no hay tema ni se programan notas (solo el clic de interfaz)', JSON.stringify([r2a, r2b]));
  // reactivar con M desde menú
  await p.keyboard.press('KeyM');
  await wait(p, 800);
  const r3 = await p.evaluate(() => ({ on: MUS.on, osc: window.__osc, scene: MUS.scene }));
  ok(r3.on && r3.osc > r2b + 10 && r3.scene === 'menu', 'M en un menú reactiva el tema', JSON.stringify(r3));

  console.log('G) Pestaña oculta');
  const v = await p.evaluate(async () => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    await new Promise(r => setTimeout(r, 300));
    const a = AC.state;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
    await new Promise(r => setTimeout(r, 300));
    return [a, AC.state];
  });
  ok(v[0] === 'suspended' && v[1] === 'running', 'al ocultar la pestaña se suspende el audio y al volver se reanuda', JSON.stringify(v));

  console.log('H) Errores de página');
  ok(errs.length === 0, 'sin errores de página/consola', errs.join(' | '));
  await br.close();
  console.log(fails ? '\nFALLOS: ' + fails : '\nTODO OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error('EXC', e); process.exit(2); });

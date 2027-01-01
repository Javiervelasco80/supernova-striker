const { chromium } = require('playwright');
const fs = require('fs');
fs.writeFileSync('index_t.html', '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style>:root{color-scheme:light}body{margin:0;font:14px system-ui}[hidden]{display:none!important}</style></head><body>' + fs.readFileSync('index.html', 'utf8') + '</body></html>');
const URL = 'file://' + process.cwd() + '/index_t.html';
const spd = p => p.evaluate(() => Math.hypot(W.ctl.vx, W.ctl.vy));
const maxSpd = p => p.evaluate(() => new Promise(r => { let mx = 0, t = 0; const i = setInterval(() => { mx = Math.max(mx, Math.hypot(W.ctl.vx, W.ctl.vy)); if (++t > 12) { clearInterval(i); r(mx); } }, 50); }));
const errs = [];
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL', m); } else console.log('  ok  ', m); };
const wait = (p, ms) => p.waitForTimeout(ms);
const ready = p => p.waitForFunction(() => W && W.state === 'play', null, { timeout: 15000 }).then(() => wait(p, 300));

const HOOK = () => {
  window.__seen = {};
  const o = window.step;
  window.step = function (w, i) {
    for (const k of ['a1p', 'a2p', 'a3p', 'a4p', 'spp', 'swp', 'a2', 'sprint']) if (i[k]) window.__seen[k] = (window.__seen[k] || 0) + 1;
    if (Math.abs(i.dx) > 0.5) window.__seen.dx = (window.__seen.dx || 0) + 1;
    if (Math.abs(i.dy) > 0.5) window.__seen.dy = (window.__seen.dy || 0) + 1;
    return o(w, i);
  };
};
const PADINIT = () => {
  window.__pad = { connected: false, id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  navigator.getGamepads = () => window.__pad.connected ? [{ connected: true, mapping: 'standard', id: window.__pad.id, axes: window.__pad.axes, buttons: window.__pad.buttons, vibrationActuator: { playEffect: () => { window.__rumble = (window.__rumble || 0) + 1; return Promise.resolve(); } } }] : [null];
};
const focusId = p => p.evaluate(() => { const a = document.activeElement; return a ? (a.id || a.className + ':' + (a.dataset.g || '') + (a.dataset.i || '')) : ''; });
const st = p => p.evaluate(() => ({ scr, mode: ui.mode, input: document.body.dataset.input, paused, touchDisp: getComputedStyle(document.getElementById('touch')).display, nav: document.body.dataset.nav }));
const key = async (p, k, ms = 60) => { await p.keyboard.down(k); await wait(p, ms); await p.keyboard.up(k); await wait(p, 60); };
const pad = async (p, n, ms = 110) => { await p.evaluate(n => { __pad.buttons[n].pressed = true; }, n); await wait(p, ms); await p.evaluate(n => { __pad.buttons[n].pressed = false; }, n); await wait(p, 90); };

(async () => {
  const b = await chromium.launch();

  /* ============ A. SOLO TECLADO ============ */
  console.log('A. teclado');
  let p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', e => errs.push('A ' + e.message));
  await p.goto(URL); await wait(p, 400);
  await p.evaluate(HOOK);
  let s = await st(p);
  ok(s.mode === 'kbd' && s.touchDisp === 'none', 'arranca en modo teclado y sin controles táctiles (' + s.mode + ',' + s.touchDisp + ')');
  await key(p, 'ArrowDown');
  ok(await focusId(p) === 'btn-quick', 'flecha abajo enfoca "Partido rápido": ' + await focusId(p));
  await key(p, 'ArrowDown'); await key(p, 'ArrowRight'); await key(p, 'ArrowRight'); await key(p, 'ArrowRight'); // tarjetas en fila
  ok(await focusId(p) === 'btn-controls', 'navega hasta "Controles" (Reto, Copa, Carrera, Controles): ' + await focusId(p));
  await key(p, 'Enter'); await wait(p, 150);
  ok((await st(p)).scr === 'controls', 'Intro abre Controles');
  await p.screenshot({ path: 'k1_controls.png' });
  await key(p, 'Escape'); await wait(p, 100);
  ok((await st(p)).scr === 'title', 'Esc vuelve al título');
  ok(await focusId(p) === 'btn-controls', 'el foco vuelve al botón desde el que se salió: ' + await focusId(p));
  await key(p, 'ArrowUp'); await key(p, 'ArrowUp'); await key(p, 'ArrowUp'); await key(p, 'ArrowUp');
  ok(await focusId(p) === 'btn-quick', 'sube hasta "Partido rápido": ' + await focusId(p));
  await key(p, 'Enter'); await wait(p, 150);
  ok((await st(p)).scr === 'select', 'Intro (con foco en Partido rápido) abre la selección');
  ok((await focusId(p)).startsWith('tcard on:home0'), 'el foco cae en el equipo elegido: ' + await focusId(p));
  await key(p, 'ArrowRight'); await key(p, 'Enter'); await wait(p, 100);
  ok(await p.evaluate(() => cfg.home) === 1, 'elige el segundo equipo con flecha + Intro');
  ok((await focusId(p)).includes('home1'), 'el foco se conserva tras reconstruir la selección: ' + await focusId(p));
  await key(p, 'ArrowRight'); await key(p, 'ArrowRight'); await key(p, 'ArrowRight');  // hasta el 4º (y no se pasa)
  await key(p, 'ArrowDown');
  ok((await focusId(p)).includes('away'), 'baja a la fila de rivales: ' + await focusId(p));
  await p.screenshot({ path: 'k2_select_focus.png' });
  let guard = 0;
  while ((await focusId(p)) !== 'btn-sel-go' && guard++ < 10) await key(p, 'ArrowDown');
  ok(await focusId(p) === 'btn-sel-go', 'llega a "¡A jugar!" con flechas (' + guard + ' pasos)');
  await key(p, 'Enter'); await ready(p);
  s = await st(p);
  ok(s.scr === 'play' && s.touchDisp === 'none', 'empieza el partido sin controles táctiles');
  await p.keyboard.down('Shift'); await p.keyboard.down('KeyD'); await wait(p, 300);
  await p.waitForFunction(() => Math.hypot(W.ctl.vx, W.ctl.vy) > 60, null, { timeout: 5000 }).catch(() => {});  // según lo rápida que sea la máquina
  const v1 = await spd(p);
  await p.keyboard.up('KeyD'); await p.keyboard.up('Shift');
  ok(v1 > 60, 'WASD + Shift mueve al jugador (velocidad ' + v1.toFixed(0) + ')');
  for (const k of ['KeyJ', 'KeyK', 'KeyL', 'KeyI', 'KeyQ', 'KeyE']) await key(p, k, 40);
  const seen = await p.evaluate(() => __seen);
  ok(seen.a1p && seen.a2p && seen.a3p && seen.a4p && seen.spp && seen.swp && seen.sprint && seen.dx, 'J K L I Q E, Shift y movimiento llegan al juego: ' + JSON.stringify(seen));
  await key(p, 'Escape'); await wait(p, 150);
  s = await st(p);
  ok(s.paused === true, 'Esc pausa');
  ok(await focusId(p) === 'btn-resume', 'el foco cae en "Continuar": ' + await focusId(p));
  await key(p, 'ArrowRight'); ok(await focusId(p) === 'btn-quit', 'flecha derecha → "Salir al menú"');
  await p.screenshot({ path: 'k3_pause.png' });
  await key(p, 'ArrowDown'); ok((await focusId(p)).startsWith('btn-pause-'), 'flecha abajo → botones de sonido/música: ' + await focusId(p));
  await key(p, 'ArrowUp'); await key(p, 'ArrowLeft'); ok(await focusId(p) === 'btn-resume', 'vuelve a "Continuar": ' + await focusId(p));
  await key(p, 'Enter'); await wait(p, 100);
  ok((await st(p)).paused === false, 'Intro en "Continuar" reanuda');
  await key(p, 'KeyP'); await wait(p, 100); await key(p, 'ArrowRight'); await key(p, 'Enter'); await wait(p, 150);
  ok((await st(p)).scr === 'title', 'P, flecha derecha e Intro salen al menú');

  /* ============ B. MANDO ============ */
  console.log('B. mando');
  p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', e => errs.push('B ' + e.message));
  await p.addInitScript(PADINIT);
  await p.goto(URL); await wait(p, 400);
  await p.evaluate(HOOK);
  ok((await st(p)).mode === 'kbd', 'sin mando: modo teclado');
  await p.evaluate(() => { __pad.connected = true; window.dispatchEvent(Object.assign(new Event('gamepadconnected'), { gamepad: { id: __pad.id } })); });
  await wait(p, 200);
  ok(await p.evaluate(() => !document.getElementById('toast').hidden && document.getElementById('toast').textContent), 'aviso "Mando conectado"');
  await pad(p, 0);   // despertar
  s = await st(p);
  ok(s.mode === 'pad' && s.input === 'pad', 'al pulsar un botón pasa a modo mando');
  ok(await focusId(p) === 'btn-quick' && s.scr === 'title', 'despertar el mando enfoca sin aceptar nada: ' + await focusId(p));
  await pad(p, 13); ok(await focusId(p) === 'btn-weekly', 'cruceta abajo mueve el foco: ' + await focusId(p));
  await pad(p, 12); await pad(p, 0); await wait(p, 150);
  ok((await st(p)).scr === 'select', 'A acepta');
  await pad(p, 1); await wait(p, 100);
  ok((await st(p)).scr === 'title', 'B vuelve');
  await pad(p, 9); await wait(p, 150);
  ok((await st(p)).scr === 'select', 'Start acepta el botón principal del menú');
  // palanca izquierda para navegar
  await p.evaluate(() => { __pad.axes[0] = 0.9; }); await wait(p, 120); await p.evaluate(() => { __pad.axes[0] = 0; }); await wait(p, 100);
  ok((await focusId(p)).includes('home1'), 'la palanca mueve el foco entre equipos: ' + await focusId(p));
  guard = 0;
  while ((await focusId(p)) !== 'btn-sel-go' && guard++ < 10) await pad(p, 13);
  ok(await focusId(p) === 'btn-sel-go', 'cruceta llega a "¡A jugar!"');
  await pad(p, 0); await ready(p);
  s = await st(p);
  ok(s.scr === 'play' && s.mode === 'pad' && s.touchDisp === 'none', 'partido con mando, sin controles táctiles');
  await p.evaluate(() => { __pad.axes[0] = 1; __pad.buttons[7].pressed = true; }); await wait(p, 600);
  const v2 = await spd(p);
  await p.evaluate(() => { __pad.axes[0] = 0; __pad.buttons[7].pressed = false; });
  ok(v2 > 60, 'palanca + RT mueven y corren (velocidad ' + v2.toFixed(0) + ')');
  for (const n of [0, 2, 1, 3, 6, 4]) await pad(p, n, 70);
  const seenP = await p.evaluate(() => __seen);
  ok(seenP.a1p && seenP.a2p && seenP.a3p && seenP.a4p && seenP.spp && seenP.swp && seenP.sprint, 'A X B Y LT LB llegan al juego: ' + JSON.stringify(seenP));
  await p.screenshot({ path: 'p1_play_pad.png' });
  await pad(p, 9); await wait(p, 150);
  ok((await st(p)).paused === true, 'Start pausa');
  await pad(p, 15); ok(await focusId(p) === 'btn-quit', 'en la pausa, cruceta derecha → "Salir al menú"');
  await pad(p, 13); ok((await focusId(p)).startsWith('btn-pause-'), 'cruceta abajo → sonido/música: ' + await focusId(p));
  await pad(p, 12); await pad(p, 14); ok(await focusId(p) === 'btn-resume', 'vuelve a "Continuar": ' + await focusId(p));
  await pad(p, 0); await wait(p, 100);
  ok((await st(p)).paused === false, 'A en "Continuar" reanuda');
  await p.evaluate(() => { window.dispatchEvent(new Event('x')); W.score = [1, 0]; });
  await p.evaluate(() => { __pad.id = 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)'; }); await wait(p, 150);
  ok(await p.evaluate(() => gpad.fam === 'ps' && ui.keyHint === 'L2'), 'reconoce mando PlayStation (L2 para la supertécnica)');
  await p.evaluate(() => { __pad.connected = false; window.dispatchEvent(new Event('gamepaddisconnected')); }); await wait(p, 200);
  s = await st(p);
  ok(s.paused === true && s.mode === 'kbd', 'al desconectar el mando, pausa y vuelve a teclado');

  /* ============ C. TÁCTIL ============ */
  console.log('C. táctil');
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const m = await ctx.newPage();
  m.on('pageerror', e => errs.push('C ' + e.message));
  await m.goto(URL); await wait(m, 500);
  await m.evaluate(HOOK);
  s = await st(m);
  ok(s.mode === 'touch' && s.touchDisp === 'none', 'móvil arranca en modo táctil, controles ocultos en el menú');
  await m.tap('#btn-quick'); await wait(m, 200);
  await m.screenshot({ path: 'tc1_select.png' });
  const top = await m.evaluate(() => { const r = document.querySelector('#s-select h2').getBoundingClientRect(); return r.top; });
  ok(top >= 0, 'la selección ya no se corta por arriba (título en y=' + top.toFixed(0) + ')');
  await m.tap('#btn-sel-go'); await ready(m);
  s = await st(m);
  ok(s.scr === 'play' && s.touchDisp === 'block', 'en el partido aparecen los controles táctiles');
  const cdp = await ctx.newCDPSession(m);
  const touchEv = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const r = await m.evaluate(() => { const q = document.getElementById('stage').getBoundingClientRect(); return { l: q.left, t: q.top, w: q.width, h: q.height }; });
  const jx = r.l + r.w * 0.10, jy = r.t + r.h * 0.80;
  await touchEv('touchStart', [{ x: jx, y: jy, id: 1 }]); await wait(m, 80);
  const jl = await m.evaluate(() => document.getElementById('joy').style.left);
  ok(jl !== '', 'el joystick aparece donde apoyas el pulgar (left=' + jl + ')');
  await touchEv('touchMove', [{ x: jx + 55, y: jy, id: 1 }]);
  const v3 = await maxSpd(m), dxv = await m.evaluate(() => touch.dx);
  ok(dxv > 0.7, 'arrastrar a la derecha da dirección (dx=' + dxv.toFixed(2) + ')');
  ok(v3 > 60, 'y mueve al jugador (velocidad ' + v3.toFixed(0) + ')');
  const tb = await (await m.$('.tbtn[data-a="shoot"]')).boundingBox();
  await touchEv('touchStart', [{ x: jx + 55, y: jy, id: 1 }, { x: tb.x + tb.width / 2, y: tb.y + tb.height / 2, id: 2 }]); await wait(m, 200);
  ok(await m.evaluate(() => touch.shoot && touch.dx > 0.5), 'multitoque: mueve con un dedo y mantiene TIRO con otro');
  await m.screenshot({ path: 'tc2_play_touch.png' });
  await touchEv('touchEnd', []); await wait(m, 120);
  ok(await m.evaluate(() => !touch.shoot && touch.dx === 0 && document.getElementById('joy').style.left === ''), 'al soltar, todo vuelve a reposo');
  for (const a of ['pass', 'lob', 'thru', 'sup', 'sw', 'sprint']) { const bb = await (await m.$('.tbtn[data-a="' + a + '"]')).boundingBox(); await m.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await wait(m, 70); }
  const seenT = await m.evaluate(() => __seen);
  ok(seenT.a1p && seenT.a3p && seenT.a4p && seenT.spp && seenT.swp, 'PASE, GLOBO, FILTRO, SÚPER y CAMBIO llegan al juego: ' + JSON.stringify(seenT));
  await m.tap('.tbtn[data-a="pause"]'); await wait(m, 150);
  ok((await st(m)).paused === true, 'el botón II pausa');
  await m.screenshot({ path: 'tc3_pause.png' });
  await m.tap('#btn-resume'); await wait(m, 100);
  ok((await st(m)).paused === false, 'tocar "Continuar" reanuda');

  /* ============ D. HÍBRIDO (portátil con pantalla táctil) ============ */
  console.log('D. híbrido');
  const ctx2 = await b.newContext({ viewport: { width: 1280, height: 720 }, hasTouch: true });
  await ctx2.addInitScript(() => { const mm = window.matchMedia.bind(window); window.matchMedia = q => /pointer:\s*coarse/.test(q) ? { matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q); });
  const h = await ctx2.newPage();
  h.on('pageerror', e => errs.push('D ' + e.message));
  await h.goto(URL); await wait(h, 400);
  ok((await st(h)).mode === 'kbd', 'portátil táctil arranca en teclado');
  await h.tap('#btn-quick'); await wait(h, 150);
  ok((await st(h)).mode === 'touch', 'al tocar la pantalla pasa a táctil');
  await h.keyboard.press('ArrowDown'); await wait(h, 100);
  ok((await st(h)).mode === 'kbd', 'al pulsar una tecla vuelve a teclado');
  await h.tap('#btn-sel-go'); await ready(h);
  s = await st(h);
  ok(s.scr === 'play' && s.mode === 'touch' && s.touchDisp === 'block', 'jugando tras tocar: botones táctiles visibles');
  await h.keyboard.down('KeyD'); await wait(h, 100); await h.keyboard.up('KeyD');
  s = await st(h);
  ok(s.mode === 'kbd' && s.touchDisp === 'none', 'al usar el teclado, los botones táctiles se ocultan');

  await b.close();
  console.log(errs.length ? 'PAGE ERRORS:\n' + errs.join('\n') : 'no page errors');
  console.log(fails ? fails + ' FALLOS' : 'TODO OK');
})();

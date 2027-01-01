const { chromium } = require('playwright');
const fs = require('fs');
fs.writeFileSync('index_t.html', '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style>:root{color-scheme:light}body{margin:0;font:14px system-ui}[hidden]{display:none!important}</style></head><body>' + fs.readFileSync('index.html', 'utf8') + '</body></html>');
const URL = 'file://' + process.cwd() + '/index_t.html';
const errs = [];
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('  FAIL', m); } else console.log('  ok  ', m); };
const wait = (p, ms) => p.waitForTimeout(ms);
const key = async (p, k, ms = 50) => { await p.keyboard.down(k); await wait(p, ms); await p.keyboard.up(k); await wait(p, 50); };
const PADINIT = () => {
  window.__pad = { connected: false, id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  navigator.getGamepads = () => window.__pad.connected ? [{ connected: true, mapping: 'standard', id: window.__pad.id, axes: window.__pad.axes, buttons: window.__pad.buttons, vibrationActuator: null }] : [null];
};
/* el mando se lee una vez por fotograma: se espera a que el juego vea tanto la pulsación como la suelta */
const frames = p => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const pad = async (p, b, ms = 110) => { await p.evaluate(b => { __pad.buttons[b].pressed = true; }, b); await frames(p); await wait(p, ms); await p.evaluate(b => { __pad.buttons[b].pressed = false; }, b); await frames(p); await wait(p, 100); };
const foc = p => p.evaluate(() => { const a = document.activeElement; return a && a !== document.body ? (a.id || a.dataset.act || (a.className + ':' + (a.dataset.g || '') + (a.dataset.i || ''))) + (a.dataset.k ? '|' + a.dataset.k : '') : ''; });
const S = p => p.evaluate(() => ({ scr, tab: cst.tab, car: !!car, kind: car && car.kind, md: car && car.md, phase: car && car.phase, season: car && car.season }));
const click = (p, sel) => p.click(sel);
const act = (p, root, a, k) => p.click('#' + root + ' [data-act="' + a + '"]' + (k != null ? '[data-k="' + k + '"]' : ''));
// avanza un partido de carrera jugado (el motor corre sin esperar al reloj) y muestra el final
const ffMatch = p => p.evaluate(() => {
  const e = emptyInput(); let i = 0;
  paused = false;
  while (i < 60 * 2 * 600 && W.state !== 'full') {
    step(W, e); handleEvents(); i++;
    if (W.state === 'half') { $('o-half').hidden = true; nextHalf(W); }
    if (W.state === 'replay') afterGoal(W);
  }
  return W.state;
});
const waitEnd = p => p.waitForFunction(() => !document.getElementById('o-end').hidden, null, { timeout: 8000 });

(async () => {
  const b = await chromium.launch();
  const mk = async (opts = {}, name = 'X') => {
    const c = await b.newContext(Object.assign({ viewport: { width: 1280, height: 720 } }, opts));
    const p = await c.newPage();
    p.on('pageerror', e => errs.push(name + ' ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(name + ' console: ' + m.text()); });
    await p.addInitScript(PADINIT);
    await p.goto(URL); await wait(p, 350);
    return p;
  };

  /* ===== A. teclado: menú, mánager de principio a fin ===== */
  console.log('A. teclado + mánager');
  let p = await mk({}, 'A');
  ok(await p.evaluate(() => !!document.getElementById('btn-career')), 'el título tiene el botón Carrera');
  await key(p, 'ArrowDown'); await key(p, 'ArrowDown'); await key(p, 'ArrowRight'); await key(p, 'ArrowRight'); // tarjetas en fila
  ok(await foc(p) === 'btn-career', 'flechas llegan a Carrera: ' + await foc(p));
  await key(p, 'Enter'); await wait(p, 150);
  ok((await S(p)).scr === 'career', 'Intro abre el menú de carrera');
  ok(await p.evaluate(() => document.getElementById('car-cont').innerHTML === ''), 'sin partida guardada no hay tarjeta de continuar');
  await key(p, 'Escape'); await wait(p, 100);
  ok((await S(p)).scr === 'title', 'Esc vuelve al título');
  await key(p, 'Enter'); await wait(p, 100);
  ok((await S(p)).scr === 'career', 'Intro (foco en Carrera) reabre el menú');
  ok(/newm/.test(await foc(p)) || await foc(p) === 'newm', 'el foco empieza en Mánager: ' + await foc(p));
  await key(p, 'Enter'); await wait(p, 150);
  ok((await S(p)).scr === 'cnewm', 'Intro en Mánager abre la creación');
  ok((await foc(p)).startsWith('tcard on:cclub0'), 'foco en el club elegido: ' + await foc(p));
  await key(p, 'ArrowRight'); await key(p, 'Enter'); await wait(p, 80);
  ok(await p.evaluate(() => cm.club) === 1, 'elige Tormenta Roja con teclado');
  ok((await foc(p)).includes('cclub1'), 'el foco se conserva al reconstruir: ' + await foc(p));
  // escribir en el nombre: WASD no debe mover el foco ni disparar atajos
  await p.click('#cm-name'); await p.fill('#cm-name', '');
  await p.keyboard.type('Wasd Mei Ra', { delay: 20 });
  ok(await p.inputValue('#cm-name') === 'Wasd Mei Ra', 'se puede escribir WASD y espacios en el nombre: ' + await p.inputValue('#cm-name'));
  ok(await p.evaluate(() => document.activeElement.id) === 'cm-name', 'el foco sigue en el campo mientras se escribe');
  await key(p, 'Enter');
  ok(await p.evaluate(() => document.activeElement === document.body || document.activeElement.id !== 'cm-name'), 'Intro sale del campo de texto');
  ok((await S(p)).scr === 'cnewm', 'sigue en la pantalla de creación');
  // navegar a "Empezar carrera"
  let guard = 0; await key(p, 'ArrowDown');
  while (!(await foc(p)).startsWith('mgo') && guard++ < 14) await key(p, 'ArrowDown');
  ok((await foc(p)).startsWith('mgo'), 'llega a Empezar carrera con flechas (pasos ' + guard + ')');
  await key(p, 'Enter'); await wait(p, 200);
  let s = await S(p);
  ok(s.scr === 'chub' && s.kind === 'manager', 'se crea la carrera y se abre el panel: ' + JSON.stringify(s));
  ok(await p.evaluate(() => car.mgr.name === 'Wasd Mei Ra' && car.club === 1), 'nombre y club correctos');
  ok(await p.evaluate(() => !!localStorage.getItem('ss_career_v1')), 'se guarda automáticamente al crear');
  ok(await foc(p) === 'btn-ch-play', 'el foco empieza en Jugar partido: ' + await foc(p));
  await p.screenshot({ path: 'cu_hub_inicio.png' });
  // recorrer pestañas con ratón y comprobar contenido
  for (const t of ['plantilla', 'tacticas', 'mercado', 'liga', 'historial', 'inicio']) {
    await act(p, 's-chub', 'tab', t); await wait(p, 60);
    const len = await p.evaluate(() => document.getElementById('ch-body').innerText.length);
    ok(len > 60 && (await S(p)).tab === t, 'pestaña ' + t + ' con contenido (' + len + ' caracteres)');
    if (t !== 'inicio') await p.screenshot({ path: 'cu_m_' + t + '.png' });
  }
  // plantilla: fijar, descansar, vender
  await act(p, 's-chub', 'tab', 'plantilla');
  const first = await p.evaluate(() => { const b = document.querySelector('#ch-body [data-act="pin"]'); return +b.dataset.k; });
  await p.click('#ch-body [data-act="pin"][data-k="' + first + '"]');
  ok(await p.evaluate(id => car.pool.find(x => x.id === id).pin, first) === 1, 'Auto → Titular');
  await p.click('#ch-body [data-act="pin"][data-k="' + first + '"]');
  ok(await p.evaluate(id => car.pool.find(x => x.id === id).pin, first) === -1, 'Titular → Descanso');
  await p.click('#ch-body [data-act="pin"][data-k="' + first + '"]');
  ok(await p.evaluate(id => car.pool.find(x => x.id === id).pin, first) === 0, 'Descanso → Auto');
  const money0 = await p.evaluate(() => car.money), n0 = await p.evaluate(() => car.pool.length);
  const sellId = await p.evaluate(() => { const c = car.pool.filter(p => p.pos === 'DEF'); return c[c.length - 1].id; });
  await p.click('#ch-body [data-act="sell"][data-k="' + sellId + '"]'); await wait(p, 50);
  ok(await p.evaluate(() => car.pool.length) === n0 - 1 && await p.evaluate(() => car.money) > money0, 'vender sube el presupuesto y baja la plantilla');
  // mercado: comprar
  await p.evaluate(() => { car.money = 60; });
  await act(p, 's-chub', 'tab', 'mercado');
  const buyId = await p.evaluate(() => car.market[0].id);
  await p.click('#ch-body [data-act="buy"][data-k="' + buyId + '"]'); await wait(p, 50);
  ok(await p.evaluate(id => !!car.pool.find(x => x.id === id), buyId), 'fichar mete al jugador en la plantilla');
  // tácticas
  await act(p, 's-chub', 'tab', 'tacticas');
  await p.click('#seg-form button[data-v="352"]'); await p.click('#ch-body [data-act="tac"][data-k="pres"]'); await p.click('#ch-body [data-act="train"][data-k="ata"]');
  ok(await p.evaluate(() => car.form === '352' && car.tac === 'pres' && car.train === 'ata'), 'formación, estilo y entrenamiento se guardan en la carrera');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('ss_career_v1')).form) === '352', 'y también en el guardado');
  ok(await p.evaluate(() => document.querySelectorAll('#ch-body svg.pitch circle[r="10.5"]').length) === 11, 'el campo muestra 11 jugadores');
  await act(p, 's-chub', 'tab', 'inicio');
  // simular un partido
  await p.click('#btn-ch-sim'); await waitEnd(p);
  ok(await p.evaluate(() => !document.getElementById('end-car').hidden && /Ingresos/.test(document.getElementById('end-car').innerText)), 'tras simular, el final muestra el bloque de carrera del mánager');
  ok(await p.evaluate(() => car.md) === 1 && await p.evaluate(() => car.table.reduce((a, r) => a + r.pj, 0)) === 4, 'avanza la jornada y se registran los dos partidos');
  await p.screenshot({ path: 'cu_end_sim.png' });
  await key(p, 'Enter'); await wait(p, 200);
  s = await S(p);
  ok(s.scr === 'chub' && s.md === 1, 'Continuar vuelve al panel en la jornada 2');
  // jugar un partido de verdad
  await p.click('#btn-ch-play'); await wait(p, 300);
  ok(await p.evaluate(() => scr === 'play' && cfg.mode === 'career' && W.teamIdx[0] === car.club), 'se juega con el club del mánager como equipo 0');
  ok(await p.evaluate(() => W.cfg.forms[0] === car.form && W.tac[0] === TACS[car.tac]), 'el motor usa la formación y el estilo elegidos');
  ok(await p.evaluate(() => document.getElementById('btn-quit').textContent) === 'Abandonar y simular', 'el menú de pausa avisa de que abandonar simula');
  await ffMatch(p); await waitEnd(p);
  ok(await p.evaluate(() => car.md) === 2, 'el partido jugado cuenta (jornada 3)');
  await p.screenshot({ path: 'cu_end_play.png' });
  await p.click('#btn-end-next'); await wait(p, 150);
  ok((await S(p)).scr === 'chub', 'Continuar tras jugar vuelve al panel');
  // abandonar a mitad: se simula
  await p.click('#btn-ch-play'); await wait(p, 300);
  await key(p, 'KeyP'); await wait(p, 100);
  ok(await p.evaluate(() => !document.getElementById('o-pause').hidden), 'la pausa se abre en partido de carrera');
  await p.click('#btn-quit'); await waitEnd(p);
  ok(await p.evaluate(() => car.md) === 3, 'abandonar simula el partido y avanza la jornada');
  await p.click('#btn-end-next'); await wait(p, 150);
  // acabar la temporada simulando
  let safe = 0;
  while ((await S(p)).phase !== 'done' && safe++ < 12) {
    if (await p.evaluate(() => document.getElementById('btn-ch-sim').hidden)) break;
    await p.click('#btn-ch-sim'); await waitEnd(p); await p.click('#btn-end-next'); await wait(p, 120);
  }
  s = await S(p);
  ok(s.scr === 'cseason' || (s.phase === 'done'), 'al acabar la liga (y la final) se abre el resumen: ' + JSON.stringify(s));
  if (s.scr !== 'cseason') { await p.click('#btn-ch-play'); await wait(p, 150); }
  await p.screenshot({ path: 'cu_season_m.png' });
  console.log('   [dbg] cs-body:', (await p.evaluate(() => document.getElementById('cs-body').innerText)).slice(0, 160).replace(/\n/g, ' / '), '| scr', (await S(p)).scr);
  ok(await p.evaluate(() => /clasificación final/i.test(document.getElementById('cs-body').innerText) && /directiva/i.test(document.getElementById('cs-body').innerText)), 'el resumen muestra clasificación y directiva');
  const seasonBefore = await p.evaluate(() => car.season);
  await p.click('#cs-body [data-act="next"]'); await wait(p, 200);
  s = await S(p);
  ok(s.scr === 'chub' && s.season === seasonBefore + 1 && s.md === 0 && s.phase === 'league', 'empieza la temporada siguiente');
  // continuar tras recargar
  await p.reload(); await wait(p, 350);
  await p.click('#btn-career'); await wait(p, 150);
  ok(await p.evaluate(() => /Continuar carrera/i.test(document.getElementById('car-cont').innerText)), 'tras recargar aparece "Continuar carrera"');
  await p.click('#car-cont [data-act="cont"]'); await wait(p, 200);
  s = await S(p);
  ok(s.scr === 'chub' && s.season === seasonBefore + 1 && s.kind === 'manager', 'continuar recupera la carrera guardada: ' + JSON.stringify(s));
  // copia de seguridad
  await p.click('#btn-ch-exit'); await wait(p, 120);
  await p.click('#btn-career'); await wait(p, 100);
  await p.click('[data-act="bk-toggle"]'); await p.click('[data-act="bk-exp"]'); await wait(p, 100);
  const code = await p.inputValue('#car-code');
  ok(/^SS1\./.test(code) && code.length > 200, 'exporta un código SS1. (' + code.length + ' caracteres)');
  await p.click('#car-cont [data-act="del"]'); await p.click('#car-cont [data-act="del"]'); await wait(p, 80);
  ok(await p.evaluate(() => !localStorage.getItem('ss_career_v1')), 'borrar pide doble pulsación y elimina el guardado');
  await p.fill('#car-code', 'SS1.basura'); await p.click('[data-act="bk-imp"]'); await wait(p, 80);
  ok((await S(p)).scr === 'career', 'un código inválido no cambia de pantalla');
  await p.fill('#car-code', code); await p.click('[data-act="bk-imp"]'); await wait(p, 200);
  s = await S(p);
  ok(s.scr === 'chub' && s.season === seasonBefore + 1, 'importar el código restaura la carrera');
  await p.close();

  /* ===== B. jugador: creación, partido con control fijo, atributos, fin de temporada ===== */
  console.log('B. jugador');
  p = await mk({}, 'B');
  await p.click('#btn-career'); await wait(p, 100);
  await p.click('.cmode[data-act="newp"]'); await wait(p, 200);
  ok((await S(p)).scr === 'cnewp', 'abre la creación de jugador');
  await p.screenshot({ path: 'cu_newp.png' });
  await p.fill('#cp-name', 'Kira Valdés'); await p.fill('#cp-sup', 'Nova <b>Test</b>');
  await p.click('#seg-cp-pos button[data-v="MID"]'); await p.click('#cp-arch [data-act="arch"][data-k="cre"]');
  await p.click('#cp-attrs [data-act="a+"][data-k="pas"]'); await p.click('#cp-attrs [data-act="a+"][data-k="pas"]'); await p.click('#cp-attrs [data-act="a+"][data-k="dri"]');
  ok(await p.evaluate(() => cpLeft()) === 5, 'repartir 3 de 8 puntos deja 5 libres');
  for (let i = 0; i < 9; i++) await p.click('#cp-attrs [data-act="a+"][data-k="sht"]', { force: true, timeout: 500 }).catch(() => { });
  ok(await p.evaluate(() => cpLeft()) === 0 && await p.evaluate(() => Object.values(cp.alloc).every(v => v <= 8)), 'no se puede gastar más de 8 puntos en total');
  ok(await p.evaluate(() => [...document.querySelectorAll('#cp-attrs [data-act="a+"]')].every(b => b.disabled)), 'los botones + se desactivan sin puntos');
  await p.click('#cp-attrs [data-act="a-"][data-k="sht"]');
  ok(await p.evaluate(() => cpLeft()) === 1, 'quitar un punto lo devuelve');
  await p.click('#cp-skin [data-k="2"]'); await p.click('#cp-hair [data-k="5"]'); await p.click('#seg-cp-hs button[data-v="3"]'); await p.click('#cp-clubs .tcard[data-i="2"]');
  await p.click('#seg-cp-num button[data-v="10"]');
  await p.screenshot({ path: 'cu_newp2.png' });
  ok(await p.evaluate(() => { const cv = document.getElementById('cp-face'); const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let c = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) c++; return c > 8000; }), 'la vista previa dibuja al jugador');
  await p.click('[data-act="pgo"]'); await wait(p, 250);
  s = await S(p);
  ok(s.scr === 'chub' && s.kind === 'player', 'se crea la carrera de jugador');
  const H = await p.evaluate(() => car.hero);
  ok(H.name === 'Kira Valdés' && H.pos === 'MID' && H.arch === 'cre' && H.num === 10 && await p.evaluate(() => car.club) === 2, 'datos del jugador correctos');
  ok(H.sup === 'Nova bTestb' || !/[<>]/.test(H.sup), 'la supertécnica se sanea (' + H.sup + ')');
  ok(await p.evaluate(() => document.getElementById('ch-body').innerHTML.indexOf('<b>Test</b>') < 0), 'sin HTML inyectado en el panel');
  ok(await p.evaluate(() => car.hero.a.pas === 58 + 4 + 12 + 2 && car.hero.a.dri === 58 + 2 + 5 + 1), 'atributos = base + puesto + estilo + puntos');
  await p.screenshot({ path: 'cu_hub_player.png' });
  for (const t of ['atributos', 'liga', 'historial', 'inicio']) {
    await act(p, 's-chub', 'tab', t); await wait(p, 60);
    ok(await p.evaluate(() => document.getElementById('ch-body').innerText.length) > 60, 'pestaña ' + t + ' con contenido');
    if (t === 'atributos') await p.screenshot({ path: 'cu_p_attr.png' });
  }
  ok(await p.evaluate(() => { const cv = document.querySelector('#ch-body canvas'); return !cv || cv.getContext('2d').getImageData(0, 0, 40, 40).data.length > 0; }), 'el retrato se dibuja');
  // jugar: el control está fijo en el protagonista
  await p.click('#btn-ch-play'); await wait(p, 300);
  ok(await p.evaluate(() => W.hero && W.ctl === W.hero && W.hero.name === 'Kira Valdés' && W.hero.team === 0), 'se controla solo al protagonista');
  ok(await p.evaluate(() => { const r = FORMS[TEAMS[car.club].form][W.cfg.lockSlot][2]; return r === 'MID'; }), 'ocupa un puesto de centrocampista');
  await key(p, 'KeyE'); await wait(p, 100);
  ok(await p.evaluate(() => W.ctl === W.hero), 'cambiar de jugador no le quita el control');
  await ffMatch(p); await waitEnd(p);
  ok(await p.evaluate(() => /valoración/i.test(document.getElementById('end-car').innerText) && /XP/.test(document.getElementById('end-car').innerText)), 'el final muestra valoración y experiencia');
  const r1 = await p.evaluate(() => ({ apps: car.hero.s.apps, xp: car.hero.xp, lvl: car.hero.lvl, md: car.md }));
  ok(r1.apps === 1 && r1.md === 1, 'cuenta como partido jugado: ' + JSON.stringify(r1));
  await p.screenshot({ path: 'cu_end_player.png' });
  await p.click('#btn-end-next'); await wait(p, 150);
  // simular hasta fin de temporada
  safe = 0;
  while ((await S(p)).scr === 'chub' && !(await p.evaluate(() => document.getElementById('btn-ch-sim').hidden)) && safe++ < 10) {
    await p.click('#btn-ch-sim'); await waitEnd(p); await p.click('#btn-end-next'); await wait(p, 120);
  }
  s = await S(p);
  ok(s.scr === 'cseason', 'el fin de temporada abre el resumen del jugador: ' + JSON.stringify(s));
  ok(await p.evaluate(() => car.hero.s.apps >= 6), 'jugó o simuló todos los partidos: ' + await p.evaluate(() => car.hero.s.apps));
  await p.screenshot({ path: 'cu_season_p.png' });
  // dar reputación para forzar ofertas y comprobar la elección
  await p.evaluate(() => { car.hero.rep = 90; car.end.offers = [0, 1]; renderSeason(); });
  const offers = await p.evaluate(() => document.querySelectorAll('#cs-body .tcard').length);
  ok(offers === 3, 'tarjetas: club actual + 2 ofertas (' + offers + ')');
  const target = await p.evaluate(() => car.end.offers[0]);
  await p.click('#cs-body .tcard[data-i="' + target + '"]');
  ok(await p.evaluate(() => cst.pick) === target, 'se elige un club ofertante');
  await p.click('#cs-body [data-act="next"]'); await wait(p, 200);
  ok(await p.evaluate(() => car.club) === target && (await S(p)).season === 2, 'cambia de club y empieza la temporada 2');
  ok(await p.evaluate(() => W === null || true), 'ok');
  // gastar puntos
  await act(p, 's-chub', 'tab', 'atributos');
  const pts = await p.evaluate(() => car.hero.pts);
  if (pts > 0) {
    const before = await p.evaluate(() => car.hero.a.sht);
    await p.click('#ch-body [data-act="spend"][data-k="sht"]');
    ok(await p.evaluate(() => car.hero.a.sht) === before + 1 && await p.evaluate(() => car.hero.pts) === pts - 1, 'gastar un punto sube el atributo');
  } else console.log('  (sin puntos por gastar en esta partida)');
  await p.click('#seg-focus button[data-v="def"]');
  ok(await p.evaluate(() => car.hero.train) === 'def', 'cambia el foco de entrenamiento');
  await p.close();

  /* ===== C. mando ===== */
  console.log('C. mando');
  p = await mk({}, 'C');
  await p.evaluate(() => { __pad.connected = true; }); await wait(p, 200);
  await pad(p, 0); await wait(p, 100); // A despierta el modo mando
  ok(await foc(p) === 'btn-quick', 'el mando enfoca el primer botón: ' + await foc(p));
  await pad(p, 13); await pad(p, 15); await pad(p, 15);
  ok(await foc(p) === 'btn-career', 'cruceta abajo y derecha ×2 llega a Carrera: ' + await foc(p));
  await pad(p, 0); await wait(p, 150);
  ok((await S(p)).scr === 'career', 'A abre Carrera');
  await pad(p, 0); await wait(p, 150);
  ok((await S(p)).scr === 'cnewm', 'A en Mánager abre la creación');
  await pad(p, 1); await wait(p, 120);
  ok((await S(p)).scr === 'career', 'B vuelve atrás');
  await pad(p, 15); await pad(p, 0); await wait(p, 200);
  ok((await S(p)).scr === 'cnewp', 'cruceta derecha + A abre Jugador');
  ok(/^skin/.test(await foc(p)), 'en la creación de jugador el foco empieza en el primer control, no en un campo de texto: ' + await foc(p));
  await p.evaluate(() => document.getElementById('cp-name').focus());
  await pad(p, 0); // A sobre el campo de texto: no debe empezar la carrera ni cambiar de pantalla
  ok((await S(p)).scr === 'cnewp', 'pulsar A sobre un campo de texto no arranca la carrera por error');
  await p.evaluate(() => document.activeElement.blur());
  await pad(p, 13); await pad(p, 0); await wait(p, 120); // baja a otro control y lo pulsa: solo elige
  ok((await S(p)).scr === 'cnewp', 'A sobre un selector solo elige, no avanza');
  await pad(p, 1); await wait(p, 120);
  ok((await S(p)).scr === 'career' && /newm/.test(await foc(p)), 'B vuelve al menú de carrera con el foco en Mánager: ' + await foc(p));
  await pad(p, 0); await wait(p, 200);
  ok((await S(p)).scr === 'cnewm', 'A abre la creación de mánager');
  await pad(p, 9); await wait(p, 250); // Start = acción principal
  s = await S(p);
  ok(s.scr === 'chub' && s.kind === 'manager', 'Start acepta y crea la carrera de mánager: ' + JSON.stringify(s));
  ok(await foc(p) === 'btn-ch-play', 'foco en Jugar partido');
  await pad(p, 13);
  ok((await foc(p)).split('|')[0] === 'tab', 'cruceta abajo desde Jugar partido llega a las pestañas: ' + await foc(p));
  /* en qué pestaña cae el foco depende del ancho de la letra: se comprueba que pasa a la de su derecha */
  const tabs = await p.$$eval('#ch-tabs [data-k]', els => els.map(e => e.dataset.k));
  const next = tabs[tabs.indexOf((await foc(p)).split('|')[1]) + 1];
  await pad(p, 15); await pad(p, 0); await wait(p, 100);
  ok(!!next && (await S(p)).scr === 'chub' && (await S(p)).tab === next, 'derecha + A cambia a la pestaña siguiente (' + next + '): ' + JSON.stringify(await S(p)));
  ok(/tab/.test(await foc(p)), 'el foco se mantiene en la pestaña tras re-pintar: ' + await foc(p));
  await p.evaluate(() => { document.getElementById('btn-ch-sim').focus(); }); await pad(p, 0); await wait(p, 400);
  ok(await p.evaluate(() => !document.getElementById('o-end').hidden), 'A en Simular muestra el resultado');
  await pad(p, 0); await wait(p, 200);
  ok((await S(p)).scr === 'chub' && (await S(p)).md === 1, 'A en Continuar vuelve al panel');
  await pad(p, 1); await wait(p, 200);
  ok((await S(p)).scr === 'title', 'B en el panel guarda y vuelve al título');
  await p.close();

  /* ===== D. táctil ===== */
  console.log('D. táctil');
  p = await mk({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, 'D');
  await p.tap('#btn-career'); await wait(p, 150);
  ok((await S(p)).scr === 'career', 'tocar Carrera abre el menú');
  await p.screenshot({ path: 'cu_t_menu.png' });
  await p.tap('.cmode[data-act="newm"]'); await wait(p, 200);
  await p.screenshot({ path: 'cu_t_newm.png' });
  await p.tap('[data-act="mgo"]'); await wait(p, 250);
  ok((await S(p)).scr === 'chub', 'tocar Empezar carrera abre el panel');
  ok(await p.evaluate(() => getComputedStyle(document.getElementById('touch')).display) === 'none', 'los controles de juego no aparecen en el panel');
  await p.screenshot({ path: 'cu_t_hub.png' });
  await p.tap('#ch-tabs [data-k="plantilla"]'); await wait(p, 100);
  await p.screenshot({ path: 'cu_t_plantilla.png' });
  await p.tap('#btn-ch-play'); await wait(p, 400);
  ok(await p.evaluate(() => getComputedStyle(document.getElementById('touch')).display) === 'block', 'en el partido sí aparecen los controles táctiles');
  await ffMatch(p); await waitEnd(p);
  await p.screenshot({ path: 'cu_t_end.png' });
  await p.tap('#btn-end-next'); await wait(p, 200);
  ok((await S(p)).scr === 'chub', 'el flujo completo funciona con el dedo');
  await p.close();

  /* ===== E. tamaños ===== */
  console.log('E. encaje en pantalla');
  const sizes = [[1280, 720, false], [1366, 650, false], [1024, 600, false], [1920, 1080, false], [844, 390, true], [667, 375, true], [932, 430, true]];
  for (const [w, h, t] of sizes) {
    const pg = await mk({ viewport: { width: w, height: h }, hasTouch: t, isMobile: t }, 'E' + w);
    const res = [];
    for (const [nm, fn] of [
      ['title', () => go('title')], ['career', () => go('career')], ['cnewm', () => go('cnewm')], ['cnewp', () => go('cnewp')],
      ['hub', () => { car = carNewManager('Prueba', 0, 1, 120); cst.tab = 'inicio'; go('chub'); }],
      ['hub-plantilla', () => { cst.tab = 'plantilla'; go('chub'); }],
      ['hub-tacticas', () => { cst.tab = 'tacticas'; go('chub'); }],
      ['hub-liga', () => { cst.tab = 'liga'; go('chub'); }],
    ]) {
      await pg.evaluate(fn); await wait(pg, 60);
      const r = await pg.evaluate(() => {
        const st = document.getElementById('stage').getBoundingClientRect();
        const root = [...document.querySelectorAll('.scr')].find(e => !e.hidden);
        // anchura: nada sobresale por los lados del escenario
        let overW = 0;
        root.querySelectorAll('*').forEach(e => { if (e.offsetParent === null && getComputedStyle(e).position !== 'fixed') return; const b = e.getBoundingClientRect(); if (b.width && (b.right > st.right + 1 && !e.closest('table,.prow,svg'))) overW = Math.max(overW, Math.round(b.right - st.right)); });
        return { top: Math.round(root.firstElementChild.getBoundingClientRect().top - st.top), scrollable: root.scrollHeight > root.clientHeight + 1, overW, hs: root.scrollWidth > root.clientWidth + 1 };
      });
      res.push(nm + (r.top < -1 ? ' CORTE-ARRIBA' + r.top : '') + (r.overW ? ' DESBORDE-X' + r.overW : '') + (r.hs ? ' SCROLL-X' : '') + (r.scrollable ? ' ↕' : ''));
      if (w === 1280 || w === 844) await pg.screenshot({ path: 'cu_fit_' + w + '_' + nm + '.png' });
    }
    console.log('  ' + w + 'x' + h + (t ? ' táctil' : '') + ': ' + res.join(' | '));
    ok(!res.some(x => /CORTE|DESBORDE|SCROLL-X/.test(x)), w + 'x' + h + ' sin cortes ni desbordes');
    await pg.close();
  }

  await b.close();
  console.log('\nErrores de página:', errs.length ? errs : 'ninguno');
  console.log(fails ? ('FALLOS: ' + fails + ' de ' + n) : ('TODO OK (' + n + ' comprobaciones)'));
  process.exit(fails || errs.length ? 1 : 0);
})();

// Pruebas de seguridad: códigos de guardado manipulados, datos guardados estropeados y política de contenido.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), vm = require('vm');
const THREE_FILE = process.env.THREE_JS;

let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('  FAIL', m); } };
const copy = v => JSON.parse(JSON.stringify(v));

/* ================= A. la limpieza, sin navegador ================= */
const code = ['logic1.js', 'logic2.js', 'logic3.js', 'career.js'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
vm.runInThisContext(code + '\nthis.__G={carNewManager,carNewPlayer,carNext,carAfter,carSimMatch,carStartSeason,carSorted,carClean,carBuy,carSell,carSpend,carSwitchClub,carXI,carHeroOvr,carExport,carImport};');
const G = __G;

function playOne(C) {
  const fx = G.carNext(C); if (!fx) return false;
  G.carAfter(C, G.carSimMatch(C, C.club, fx.opp, true), fx, true);
  return true;
}
/* diferencias entre lo guardado y lo que queda tras limpiar: no debe haber ninguna */
function diff(a, b, p, out) {
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    new Set(Object.keys(a).concat(Object.keys(b))).forEach(k => diff(a[k], b[k], p + '.' + k, out));
  } else if (a !== b) out.push(p + ': ' + JSON.stringify(a) + ' → ' + JSON.stringify(b));
  return out;
}
const snaps = [];
const diffs = new Set();
function snap(C) {
  const saved = copy(C), clean = G.carClean(copy(C));
  if (!clean) { diffs.add('partida legítima rechazada: ' + C.kind + ' ' + C.phase + ' t' + C.season); return; }
  diff(saved, copy(clean), '', []).forEach(d => diffs.add(d));
  snaps.push(saved);
}
function seasons(C, extra) {
  for (let s = 0; s < 4; s++) {
    snap(C);
    for (let i = 0; i < 20 && C.phase !== 'done'; i++) { if (!playOne(C)) break; snap(C); if (extra) { extra(C); snap(C); } if (C.fired) return; }
    if (C.kind === 'player' && C.end && C.end.offers.length) G.carSwitchClub(C, C.end.offers[C.end.offers.length - 1]);
    G.carStartSeason(C);
  }
  snap(C);
}
for (let club = 0; club < 2; club++) {
  const M = G.carNewManager(["Ana O'Neill", 'José & Núñez ¡B_1!'][club], club, club * 3, 30);
  seasons(M, C => {
    if (C.money > 10 && C.market && C.market.length) G.carBuy(C, C.market[0].id);
    if (C.pool.length > 17) G.carSell(C, C.pool[C.pool.length - 1].id);
  });
}
['FWD', 'MID', 'DEF'].forEach((pos, i) => {
  const P = G.carNewPlayer({ name: 'Héroe ' + i, pos: pos, arch: pos === 'DEF' ? 'mur' : pos === 'MID' ? 'cre' : 'fin', num: 9, sup: i ? '¡Meteoro!' : '', skin: '#e8b88a', hair: '#ffcc00', hs: 2, alloc: { sht: 4, spd: 2, dri: 2 } }, i, i, 30);
  seasons(P, C => { if (C.hero.pts > 0) G.carSpend(C, 'sht'); });
});
ok(diffs.size === 0, 'la limpieza cambia partidas legítimas:\n    ' + [...diffs].slice(0, 15).join('\n    '));

/* fuzz: cada campo sustituido por basura */
const TAG = '<img src=x onerror="window.__xss=1">';
const norm = p => p.map(k => /^\d+$/.test(k) ? '#' : k);
const key = p => { const q = norm(p); if (q[0] === 'scorers' && q.length > 1) q[1] = '*'; return q.join('.'); };
function walk(v, p, fn) {
  fn(v, p);
  if (v && typeof v === 'object') Object.keys(v).forEach(k => walk(v[k], p.concat(k), fn));
}
const typeOf = v => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
const schema = {};
snaps.forEach(s => walk(s, [], (v, p) => { (schema[key(p)] = schema[key(p)] || new Set()).add(typeOf(v)); }));
const pick = [];
for (const kind of ['manager', 'player']) for (const phase of ['league', 'done']) {
  const c = snaps.filter(s => s.kind === kind && s.phase === phase);
  const best = c.sort((a, b) => JSON.stringify(b).length - JSON.stringify(a).length)[0];
  ok(!!best, 'hay un ejemplo de ' + kind + '/' + phase);
  if (best) pick.push(best);
}
const BAD = [TAG, '"><b>', 'x', null, {}, [], 1e308, -7.5, '__proto__', undefined];
const problems = new Set();
let tried = 0, accepted = 0, played = 0;
const done = new Set();
pick.forEach(base => {
  const paths = [], seen = new Set();
  walk(base, [], (v, p) => { if (p.length && !seen.has(key(p))) { seen.add(key(p)); paths.push(p); } });
  paths.forEach(p => BAD.forEach(bad => {
    const m = copy(base);
    let o = m; p.slice(0, -1).forEach(k => o = o[k]);
    if (bad === undefined) delete o[p[p.length - 1]]; else o[p[p.length - 1]] = bad;
    tried++;
    let c;
    try { c = G.carClean(copy(m)); } catch (e) { problems.add(key(p) + ': la limpieza falla: ' + e.message); return; }
    if (!c) return;
    accepted++;
    walk(c, [], (v, q) => {
      if (typeof v === 'string' && /[<>"`]/.test(v)) problems.add(key(p) + ': queda HTML en ' + key(q));
      if (q.length && /[<>"`]/.test(q[q.length - 1])) problems.add(key(p) + ': queda HTML en el nombre del campo ' + key(q));
      const types = schema[key(q)];
      if (types && v !== null && v !== undefined && !types.has(typeOf(v))) problems.add(key(p) + ' = ' + JSON.stringify(bad) + ': ' + key(q) + ' pasa a ser ' + typeOf(v));
    });
    try {
      G.carSorted(c);
      if (c.kind === 'manager') G.carXI(c); else G.carHeroOvr(c.hero);
      /* jugar un partido es lento: una vez por cada resultado distinto y solo con los valores extremos o ausentes */
      const sig = JSON.stringify(c);
      if ((bad === 1e308 || bad === -7.5 || bad === undefined) && !done.has(sig)) {
        done.add(sig); played++;
        c.half = 30;
        if (c.phase === 'done') G.carStartSeason(c);
        playOne(c);
      }
    } catch (e) { problems.add(key(p) + ' = ' + JSON.stringify(bad) + ': el juego falla: ' + e.message); }
  }));
});
ok(problems.size === 0, 'campos manipulados que pasan:\n    ' + [...problems].slice(0, 15).join('\n    '));
ok(G.carImport('SS1.' + 'A'.repeat(3e6)) === null, 'un código desmesurado se rechaza');
console.log('  A. ' + snaps.length + ' partidas legítimas, ' + tried + ' manipulaciones (' + accepted + ' aceptadas ya limpias, ' + played + ' jugadas)');

/* ================= B y C. en el navegador ================= */
const wait = (p, ms) => p.waitForTimeout(ms);
const wrap = f => '<!doctype html><html lang="es"><head><meta charset="utf-8"><style>[hidden]{display:none!important}</style></head><body>' + f + '</body></html>';

(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errs = [];
  const mk = async (body, three, url = 'https://juego.test/') => {
    const c = await b.newContext({ viewport: { width: 1280, height: 720 } });
    const p = await c.newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
    if (three) await p.route('**/three.min.js', r => r.fulfill({ body: three, contentType: 'application/javascript', headers: { 'Access-Control-Allow-Origin': '*' } }));
    await p.route(url + '**', r => r.fulfill({ body: body, contentType: 'text/html; charset=utf-8' }));
    await p.goto(url); await wait(p, 500);
    return p;
  };

  /* ---- B. la versión 2D sin política de contenido: así se prueba la limpieza por sí sola ---- */
  let p = await mk(wrap(fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8')));
  const injected = () => p.evaluate(() => !!document.querySelector('img[src="x"]') || !!window.__xss);
  const paintAll = () => p.evaluate(() => {
    const found = [], look = where => { if (document.querySelector('img[src="x"]') || window.__xss) found.push(where); };
    cst.tab = 'inicio'; go(car.fired || car.phase === 'done' ? 'cseason' : 'chub'); look('principal');
    if (!car.fired && car.phase !== 'done') {
      for (const t of (car.kind === 'manager' ? ['plantilla', 'tacticas', 'mercado', 'liga', 'historial', 'inicio'] : ['atributos', 'liga', 'historial', 'inicio'])) { cst.tab = t; renderHub(); look(t); }
      careerSim(); look('fin de partido'); document.getElementById('o-end').hidden = true;
    }
    go('career'); look('menú de carrera');
    return found;
  });
  /* control: sin limpiar, el detector sí ve la inyección (si no, la prueba no valdría) */
  await p.evaluate(t => { car = carNewManager('Control', 0, 1, 60); car.season = t; cst.tab = 'inicio'; go('chub'); }, TAG);
  ok(await injected(), 'el control detecta una inyección sin limpiar');
  await p.reload(); await wait(p, 500);

  let painted = 0;
  for (const base of pick) {
    const seen = new Set(), paths = [];
    walk(base, [], (v, q) => { if ((typeof v === 'string' || typeof v === 'number') && !seen.has(key(q))) { seen.add(key(q)); paths.push(q); } });
    for (const q of paths) {
      const m = copy(base);
      m.half = 30;
      let o = m; q.slice(0, -1).forEach(k => o = o[k]); o[q[q.length - 1]] = TAG;
      const save = G.carExport(m);
      const found = await p.evaluate(s => { const i = carImport(s); if (!i) return null; car = i; carSaveNow(); return true; }, save);
      if (!found) continue;
      painted++;
      const where = await paintAll();
      ok(where.length === 0, base.kind + '/' + base.phase + ' ' + key(q) + ' se ejecuta en: ' + where);
    }
  }
  await wait(p, 300);
  ok(!await injected(), 'ningún código manipulado se ha ejecutado');
  ok(errs.length === 0, 'errores al pintar partidas manipuladas: ' + errs.slice(0, 3).join(' | '));
  console.log('  B. ' + painted + ' partidas manipuladas importadas y pintadas');

  /* confirmar antes de sustituir y recuperar la anterior, con clics de verdad */
  errs.length = 0;
  await p.evaluate(() => localStorage.clear()); await p.reload(); await wait(p, 500);
  const codes = await p.evaluate(() => { const a = carNewManager('Carrera A', 0, 1, 60), z = carNewManager('Carrera B', 1, 1, 60); car = a; carSaveNow(); car = null; return { b: carExport(z) }; });
  const stored = () => p.evaluate(() => { const c = carLoad(); return c && c.mgr.name; });
  await p.click('#btn-career'); await wait(p, 150);
  await p.click('[data-act="bk-toggle"]');
  ok(!await p.isVisible('#car-undo'), 'sin copia no aparece «Recuperar la anterior»');
  for (const bad of ['SS1.basura', 'SS1.' + Buffer.from('{"v":1,"kind":"player","club":0,"table":[{},{},{},{}],"boost":[],"hero":{"a":{},"pos":"FWD"}}').toString('base64')]) {
    await p.fill('#car-code', bad); await p.click('#car-imp'); await p.click('#car-imp'); await wait(p, 80);
    ok(await stored() === 'Carrera A' && await p.evaluate(() => scr) === 'career', 'un código inválido o incompleto no toca la carrera');
  }
  await p.fill('#car-code', codes.b); await p.click('#car-imp'); await wait(p, 80);
  ok(await stored() === 'Carrera A' && /otra vez/.test(await p.textContent('#car-imp')), 'la primera pulsación solo pide confirmación');
  await p.fill('#car-code', codes.b + ' '); await wait(p, 50);
  ok(await p.textContent('#car-imp') === 'Cargar código', 'cambiar el código anula la confirmación');
  await p.click('#car-imp'); await p.click('#car-imp'); await wait(p, 200);
  ok(await stored() === 'Carrera B' && await p.evaluate(() => scr) === 'chub', 'la segunda pulsación carga la carrera');
  await p.evaluate(() => go('career')); await p.click('[data-act="bk-toggle"]').catch(() => { });
  if (!await p.isVisible('#car-undo')) await p.click('[data-act="bk-toggle"]');
  await p.click('#car-undo'); await wait(p, 100);
  ok(await stored() === 'Carrera A', 'recupera la carrera anterior');
  await p.click('#car-undo'); await wait(p, 100);
  ok(await stored() === 'Carrera B', 'recuperar otra vez vuelve a la que había');

  /* crear otra carrera: se pide confirmación, se guarda copia y no se pierde ni una dañada */
  const raw = k => p.evaluate(k => localStorage.getItem(k), k);
  const txt = a => p.textContent('[data-act="' + a + '"]');
  const menu = async () => { await p.evaluate(() => go('career')); await wait(p, 80); };
  for (const [open, btn, kind] of [['newm', 'mgo', 'manager'], ['newp', 'pgo', 'player']]) {
    await p.evaluate(() => localStorage.clear()); await menu();
    await p.click('.cmode[data-act="' + open + '"]'); await p.click('[data-act="' + btn + '"]'); await wait(p, 100);
    ok(await p.evaluate(() => scr) === 'chub', kind + ': sin carrera guardada se crea a la primera');
    const first = await raw('ss_career_v1');
    await menu(); await p.click('.cmode[data-act="' + open + '"]'); await p.click('[data-act="' + btn + '"]'); await wait(p, 80);
    ok(await raw('ss_career_v1') === first && /otra vez/.test(await txt(btn)) && await p.evaluate(() => scr) !== 'chub', kind + ': la primera pulsación no sustituye');
    await menu(); await p.click('.cmode[data-act="' + open + '"]'); await wait(p, 80);
    ok(await txt(btn) === 'Empezar carrera', kind + ': salir de la pantalla anula la confirmación');
    await p.click('[data-act="' + btn + '"]'); await p.click('[data-act="' + btn + '"]'); await wait(p, 100);
    ok(await p.evaluate(() => scr) === 'chub' && await raw('ss_career_v1') !== first, kind + ': la segunda pulsación crea la nueva');
    ok(await raw('ss_career_v1_anterior') === first, kind + ': la anterior queda copiada');
  }
  const good = await raw('ss_career_v1_anterior');
  await p.evaluate(() => localStorage.setItem('ss_career_v1', 'dañada{')); await menu();
  ok(/no se puede leer/.test(await p.textContent('#car-sub')), 'avisa de que la carrera guardada no se puede leer');
  await p.click('.cmode[data-act="newm"]'); await p.click('[data-act="mgo"]'); await wait(p, 80);
  ok(await raw('ss_career_v1') === 'dañada{', 'una dañada tampoco se pisa a la primera');
  await p.click('[data-act="mgo"]'); await wait(p, 100);
  ok(await raw('ss_career_v1_danada') === 'dañada{' && await raw('ss_career_v1_anterior') === good, 'la dañada se aparta sin pisar la copia buena');
  await p.evaluate(() => { localStorage.removeItem('ss_career_v1_danada'); localStorage.setItem('ss_career_v1', 'rota{'); }); await menu();
  if (!await p.isVisible('#car-undo')) await p.click('[data-act="bk-toggle"]');
  await p.click('#car-undo'); await wait(p, 100);
  ok(await p.evaluate(() => !!carLoad()) && await raw('ss_career_v1_danada') === 'rota{' && await raw('ss_career_v1_anterior') === good, 'recuperar sobre una dañada no estropea la copia');
  /* sin sitio para la copia no se sustituye nada */
  const before = await raw('ss_career_v1');
  await p.evaluate(() => { const set = Storage.prototype.setItem; window.__set = set; Storage.prototype.setItem = function (k, v) { if (k !== 'ss_career_v1' && /^ss_career/.test(k)) throw new Error('lleno'); return set.call(this, k, v); }; });
  await menu(); await p.click('.cmode[data-act="newm"]'); await p.click('[data-act="mgo"]'); await p.click('[data-act="mgo"]'); await wait(p, 100);
  ok(await raw('ss_career_v1') === before && await p.evaluate(() => scr) !== 'chub', 'si no se puede copiar, no se crea encima');
  await menu(); await p.click('[data-act="bk-toggle"]'); if (!await p.isVisible('#car-code')) await p.click('[data-act="bk-toggle"]');
  await p.fill('#car-code', codes.b); await p.click('#car-imp'); await p.click('#car-imp'); await wait(p, 150);
  ok(await raw('ss_career_v1') === before, 'si no se puede copiar, tampoco se carga un código encima');
  await p.evaluate(() => { Storage.prototype.setItem = window.__set; });
  ok(errs.length === 0, 'errores al sustituir carreras: ' + errs.slice(0, 3).join(' | '));

  /* datos guardados estropeados: el juego arranca y abre los menús */
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('ss_cfg', '{"diff":99,"half":"x","replay":1}'); localStorage.setItem('ss_career_v1', '{"v":1,"kind":"player","club":0,"table":[1,2,3,4],"boost":[],"hero":{"a":{},"pos":"FWD"}}'); });
  await p.reload(); await wait(p, 500);
  ok(await p.evaluate(() => [0, 1, 2, 3].includes(cfg.diff) && [60, 120, 180].includes(cfg.half)), 'ajustes raros: se usan los de serie');
  await p.click('#btn-career'); await wait(p, 100);
  ok(!await p.isVisible('#car-cont [data-act="cont"]'), 'una carrera incompleta guardada no se ofrece');
  await p.click('#btn-car-back'); await p.click('#btn-quick'); await wait(p, 100); await p.click('#btn-sel-go'); await wait(p, 600);
  ok(await p.evaluate(() => scr === 'play' && !!W), 'el partido rápido empieza aunque los datos estén estropeados');
  ok(errs.length === 0, 'errores con datos estropeados: ' + errs.slice(0, 3).join(' | '));
  await p.context().close();

  /* ---- C. la web tal como se publica, con su política de contenido ---- */
  errs.length = 0;
  const page = fs.readFileSync(path.join(__dirname, '..', 'dist', 'index.html'), 'utf8');
  ok(/<meta http-equiv="Content-Security-Policy"/.test(page), 'la web lleva política de contenido');
  ok(!/fonts\.(googleapis|gstatic)\.com/.test(page), 'la web no pide nada a Google');
  const three = THREE_FILE ? fs.readFileSync(THREE_FILE) : null;
  if (!three) console.log('  aviso: sin THREE_JS no se comprueba el 3D');
  p = await mk(page, three || Buffer.from(''));
  const fonts = await p.evaluate(async () => (await Promise.all(['500 16px Rajdhani', '600 16px Rajdhani', '700 16px Rajdhani'].map(f => document.fonts.load(f, 'Aáñ').then(l => l.length > 0, () => false)))));
  ok(fonts.every(Boolean), 'las fuentes propias cargan: ' + fonts);
  const digits = await p.evaluate(async () => { await document.fonts.load('700 100px Rajdhani', '0123456789'); const c = document.createElement('canvas').getContext('2d'); c.font = '700 100px Rajdhani'; return new Set([...'0123456789'].map(d => c.measureText(d).width)).size; });
  ok(digits === 1, 'las cifras tienen todas la misma anchura: ' + digits + ' anchuras distintas');
  await p.click('#btn-quick'); await wait(p, 100); await p.click('#btn-sel-go'); await wait(p, 1500);
  if (three) ok(await p.evaluate(() => typeof THREE !== 'undefined' && G3.on && G3.ok === true), 'el 3D funciona con la comprobación de integridad');
  await p.evaluate(() => go('title')); await p.click('#btn-career'); await wait(p, 100);
  await p.click('.cmode[data-act="newm"]'); await wait(p, 150); await p.click('[data-act="mgo"]'); await wait(p, 200);
  await p.evaluate(() => { for (const t of ['plantilla', 'mercado', 'liga', 'inicio']) { cst.tab = t; renderHub(); } });
  await p.evaluate(() => { go('title'); reportOpen(); });
  ok(await p.evaluate(() => document.getElementById('rep-public').hidden), 'fuera de GitHub Pages no hay aviso de informe público');
  ok(!/Mozilla|AppleWebKit/.test(await p.evaluate(() => reportText())), 'el informe no lleva la cadena completa del navegador');
  await wait(p, 200);
  ok((await p.evaluate(() => window.__csp)).length === 0, 'la política bloquea algo del propio juego: ' + await p.evaluate(() => window.__csp.join(' | ')));
  ok(errs.length === 0, 'errores en la web publicada: ' + errs.slice(0, 3).join(' | '));
  /* y bloquea lo que no es del juego */
  await p.evaluate(() => {
    const s = document.createElement('script'); s.textContent = 'window.__a=1'; document.body.appendChild(s);
    const e = document.createElement('script'); e.src = 'https://otro.test/x.js'; document.body.appendChild(e);
    document.body.insertAdjacentHTML('beforeend', '<img src="x" onerror="window.__b=1">');
  });
  await wait(p, 400);
  ok(await p.evaluate(() => !window.__a && !window.__b && window.__csp.length >= 3), 'la política bloquea código inyectado');
  await p.context().close();

  /* en GitHub Pages sí se avisa de que el informe es público */
  p = await mk(page, three || Buffer.from(''), 'https://ejemplo.github.io/');
  await p.evaluate(() => reportOpen());
  ok(await p.isVisible('#rep-public') && await p.isVisible('#btn-rep-gh'), 'en GitHub Pages se avisa de que el informe es público');
  await p.context().close();

  /* una librería 3D alterada no se ejecuta y el juego sigue en 2D */
  if (three) {
    errs.length = 0;
    p = await mk(page, Buffer.concat([three, Buffer.from('\nwindow.__alterada=1;')]));
    ok(await p.evaluate(() => typeof THREE === 'undefined' && !window.__alterada), 'la librería 3D alterada se rechaza');
    await p.click('#btn-quick'); await wait(p, 100); await p.click('#btn-sel-go'); await wait(p, 600);
    ok(await p.evaluate(() => scr === 'play' && !G3.on), 'sin librería válida se juega en 2D');
    ok(errs.length === 0, 'errores sin librería 3D: ' + errs.slice(0, 3).join(' | '));
  }

  await b.close();
  console.log('segtest: ' + n + ' comprobaciones, ' + fails + ' fallos');
  if (!fails) console.log('TODO OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL', e.stack); process.exit(1); });

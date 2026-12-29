#!/usr/bin/env python3
"""Construye el juego y lo prueba.

Las pruebas OBLIGATORIAS bloquean la publicación. Las DE AVISO (interfaz larga, más
sensibles a la velocidad de la máquina) no la bloquean, pero quedan anotadas.
Sale con código 1 si falla alguna obligatoria. Escribe .work/informe.md.
"""
import glob
import os
import re
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = os.path.join(ROOT, '.work')

# (archivo, texto que debe aparecer en la salida; None = basta con el código de salida)
REQUIRED = [
    ('engtest.js', ['contadores coherentes: true', '(violaciones): 0 ']),
    ('engtest2.js', None),
    ('cartest.js', ['TODO OK']),
    ('weekstress.js', None),
    ('weektest.js', None),
    ('segtest.js', ['TODO OK']),
]
ADVISORY = [
    ('inputtest.js', ['TODO OK']),
    ('cartui.js', ['TODO OK']),
    ('musictest.js', None),
]


def prepare():
    subprocess.run([sys.executable, os.path.join(ROOT, 'build.py')], check=True)
    shutil.rmtree(WORK, ignore_errors=True)
    os.makedirs(WORK)
    for path in glob.glob(os.path.join(ROOT, 'src', '*.js')) + glob.glob(os.path.join(ROOT, 'tests', '*.js')):
        shutil.copy(path, WORK)
    with open(os.path.join(ROOT, 'dist', 'fragment.html'), encoding='utf8') as f:
        fragment = f.read()
    with open(os.path.join(WORK, 'con3d.html'), 'w', encoding='utf8') as f:
        f.write(fragment)
    # las pruebas de interfaz usan el modo 2D: son repetibles y no dependen de la red
    with open(os.path.join(WORK, 'index.html'), 'w', encoding='utf8') as f:
        f.write(re.sub(r'<script src="https://cdnjs[^"]*three[^"]*"[^>]*></script>', '', fragment))


def run(name, expected):
    env = dict(os.environ)
    if name == 'weektest.js':
        env['PAGE'] = os.path.join(WORK, 'con3d.html')
    if name in ('weektest.js', 'segtest.js'):
        three = os.path.join(ROOT, 'node_modules', 'three', 'build', 'three.min.js')
        if os.path.exists(three):
            env.setdefault('THREE_JS', three)
    try:
        p = subprocess.run(['node', name], cwd=WORK, env=env, capture_output=True, text=True, timeout=900)
        out, code = p.stdout + p.stderr, p.returncode
    except subprocess.TimeoutExpired:
        out, code = 'Se ha agotado el tiempo de la prueba', 124
    ok = code == 0 and all(t in out + ' ' for t in (expected or []))
    print(('  ok    ' if ok else '  FALLA ') + name, flush=True)
    detail = ''
    if not ok:
        bad = [l for l in out.splitlines() if re.search(r'FAIL|FALL|Error|mismatch|^ - ', l)]
        detail = '\n'.join((bad or out.splitlines())[-25:])
        print(detail)
    return ok, detail


def main():
    prepare()
    report, broken, warnings = ['# Informe de pruebas', ''], [], []
    for title, tests, bucket in (('Obligatorias', REQUIRED, broken), ('De aviso', ADVISORY, warnings)):
        print(title + ':', flush=True)
        report.append('## ' + title)
        for name, expected in tests:
            ok, detail = run(name, expected)
            report.append(('- ✅ ' if ok else '- ❌ ') + name)
            if not ok:
                bucket.append(name)
                report += ['```', detail[-2000:], '```']
        report.append('')
    with open(os.path.join(WORK, 'informe.md'), 'w', encoding='utf8') as f:
        f.write('\n'.join(report))
    for env_name, text in (('GITHUB_STEP_SUMMARY', '\n'.join(report)), ('GITHUB_OUTPUT', 'avisos=' + ','.join(warnings) + '\n')):
        if os.environ.get(env_name):
            with open(os.environ[env_name], 'a', encoding='utf8') as f:
                f.write(text + '\n')
    print('Obligatorias con fallos:', broken or 'ninguna', '| avisos:', warnings or 'ninguno')
    sys.exit(1 if broken else 0)


if __name__ == '__main__':
    main()

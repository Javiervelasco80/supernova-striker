#!/usr/bin/env python3
"""Une los archivos de src/ en dist/index.html (la web) y dist/fragment.html (solo el contenido)."""
import os
import re

ROOT = os.path.dirname(os.path.abspath(__file__))


def read(name):
    with open(os.path.join(ROOT, 'src', name), encoding='utf8') as f:
        return f.read()


def join(*names):
    return '\n'.join(read(n) for n in names)


fragment = read('template.html')
fragment = fragment.replace('/*LOGIC*/', join('logic1.js', 'logic2.js', 'logic3.js', 'career.js', 'weekly.js'))
fragment = fragment.replace('/*RENDER*/', join('render1.js', 'render2.js', 'render3d.js'))
fragment = fragment.replace('/*UI*/', join('ui1.js', 'music.js', 'ui2.js', 'ui3.js', 'ui4.js'))

# <title> y <meta> del principio van en el <head> de la web
lines = fragment.split('\n')
head = []
while lines and re.match(r'\s*(<title>|<meta )', lines[0]):
    head.append(lines.pop(0))

page = (
    '<!doctype html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n'
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
    + '\n'.join(head) + '\n'
    '<style>:root{color-scheme:light}body{margin:0;font:14px system-ui}[hidden]{display:none!important}</style>\n'
    '</head>\n<body>\n' + '\n'.join(lines) + '\n</body>\n</html>\n'
)

os.makedirs(os.path.join(ROOT, 'dist'), exist_ok=True)
with open(os.path.join(ROOT, 'dist', 'index.html'), 'w', encoding='utf8') as f:
    f.write(page)
with open(os.path.join(ROOT, 'dist', 'fragment.html'), 'w', encoding='utf8') as f:
    f.write(fragment)
print('dist/index.html:', len(page.encode('utf8')), 'bytes')

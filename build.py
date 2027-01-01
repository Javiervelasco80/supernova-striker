#!/usr/bin/env python3
"""Une los archivos de src/ en dist/index.html (la web) y dist/fragment.html (solo el contenido)."""
import base64
import hashlib
import json
import os
import re

ROOT = os.path.dirname(os.path.abspath(__file__))


def read(name):
    with open(os.path.join(ROOT, 'src', name), encoding='utf8') as f:
        return f.read()


def join(*names):
    return '\n'.join(read(n) for n in names)


def b64(data):
    return base64.b64encode(data).decode('ascii')


# las fuentes (licencia OFL, en vendor/fonts) van dentro del juego: nadie tiene que pedírselas a Google
RANGES = {
    'latin': 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,'
             'U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
    'latin-ext': 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,'
                 'U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
}


def font_css():
    css = []
    for family, weight in (('Rajdhani', 500), ('Rajdhani', 600), ('Rajdhani', 700)):
        for subset, rng in RANGES.items():
            name = '%s-%s-%d-normal.woff2' % (family.lower(), subset, weight)
            with open(os.path.join(ROOT, 'vendor', 'fonts', name), 'rb') as f:
                data = b64(f.read())
            css.append("@font-face{font-family:'%s';font-style:normal;font-weight:%d;font-display:swap;"
                       "src:url(data:font/woff2;base64,%s) format('woff2');unicode-range:%s}" % (family, weight, data, rng))
    # Rajdhani no trae cifras tabulares: estas son las mismas cifras con anchura fija, y al ir después
    # sustituyen a las originales solo en U+0030-0039, para que marcador y cronómetro no tiemblen
    for weight in (500, 600, 700):
        with open(os.path.join(ROOT, 'vendor', 'fonts', 'rajdhani-digits-%d.woff2' % weight), 'rb') as f:
            data = b64(f.read())
        css.append("@font-face{font-family:'Rajdhani';font-style:normal;font-weight:%d;font-display:swap;"
                   "src:url(data:font/woff2;base64,%s) format('woff2');unicode-range:U+0030-0039}" % (weight, data))
    return '\n'.join(css)


def policy(page):
    """Política de contenido: solo se ejecutan los scripts del propio juego (por su huella) y Three.js."""
    allowed = ["'sha256-%s'" % b64(hashlib.sha256(code.encode('utf8')).digest())
               for code in re.findall(r'<script>(.*?)</script>', page, re.S)]
    allowed += re.findall(r'<script src="([^"]+)"', page)
    return ("default-src 'none'; script-src %s; style-src 'unsafe-inline'; font-src data:; img-src 'self' data:; "
            "base-uri 'none'; form-action 'none'" % ' '.join(allowed))


# colores y ajustes de imagen en un único sitio: se reparten a la hoja de estilos (--t-*) y al código (THEME)
theme = json.loads(read('theme.json'))
tokens = ':root{%s}' % ''.join('--t-%s:%s;' % item for item in theme['color'].items())
fragment = read('template.html')
fragment = fragment.replace('/*BROADCAST*/', tokens + '\n' + read('broadcast.css'))
fragment = fragment.replace('/*LOGIC*/', join('logic1.js', 'logic2.js', 'logic3.js', 'career.js', 'weekly.js'))
fragment = fragment.replace('/*RENDER*/', 'var THEME=%s;\n' % json.dumps(theme) + join('render1.js', 'render2.js', 'render3d.js', 'render3d_fx.js'))
fragment = fragment.replace('/*UI*/', join('ui1.js', 'music.js', 'ui2.js', 'ui3.js', 'ui4.js', 'broadcast.js'))
fragment = fragment.replace('/*FONTS*/', font_css())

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
# va justo tras el charset: solo protege lo que viene después
page = page.replace('<meta charset="utf-8">\n', '<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="%s">\n' % policy(page), 1)

os.makedirs(os.path.join(ROOT, 'dist'), exist_ok=True)
with open(os.path.join(ROOT, 'dist', 'index.html'), 'w', encoding='utf8') as f:
    f.write(page)
with open(os.path.join(ROOT, 'dist', 'fragment.html'), 'w', encoding='utf8') as f:
    f.write(fragment)
print('dist/index.html:', len(page.encode('utf8')), 'bytes')

#!/bin/sh
# Lo usa el despliegue de Vercel: publica exactamente la web que ya ha pasado las pruebas y está
# en GitHub Pages, no lo que haya en ese momento en la rama main.
set -eu
mkdir -p dist
curl -fsSL --retry 3 https://javiervelasco80.github.io/supernova-striker/ -o dist/index.html
grep -q 'Supernova Striker' dist/index.html
grep -q 'http-equiv="Content-Security-Policy"' dist/index.html

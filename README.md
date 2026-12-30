# Supernova Striker

Juego de fútbol arcade en 3D para el navegador, con supertécnicas, partido rápido, reto de la semana, copa y modo carrera. Equipos, jugadores, técnicas y música son originales.

## Publicarlo (una sola vez)

1. Crea en GitHub un repositorio **público** llamado `supernova-striker` y sube todo lo que hay en esta carpeta, incluida `.github`. Se puede arrastrar en **Add file → Upload files**. En Mac, `.github` está oculta: pulsa `Cmd + Shift + .` para verla.
2. En el repositorio: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. En **Actions → Web y revisión → Run workflow**.

Cuando termine en verde, el juego estará en `https://TU-USUARIO.github.io/supernova-striker/`.

La partida de carrera se guarda en cada web por separado. Para traerla desde otra, usa el código de guardado del modo Carrera.

## Qué se hace solo

| Qué | Cuándo | Coste |
|---|---|---|
| Reto de la semana nuevo (equipo invitado y dos reglas) | cada lunes a las 00:00 UTC, lo calcula el propio juego | gratis |
| Pruebas del juego; solo publica si pasan | en cada cambio y cada lunes | gratis en un repositorio público |
| Incidencia si algo falla | tras esas pruebas | gratis |
| Propuesta de arreglo o contenido hecha por IA | días 1 y 15, **solo si lo activas** | de pago |

Las pruebas encuentran fallos, pero no los arreglan. Para arreglarlos tienes dos caminos:

- **Gratis:** en el juego, pulsa «¿Algo falla?», copia el informe y pégalo en un chat con Claude.
- **Automático (de pago):** en **Settings → Secrets and variables → Actions**, añade `ANTHROPIC_API_KEY` con una clave de [console.anthropic.com](https://console.anthropic.com) (se factura aparte de claude.ai; cada ejecución tiene un tope de 1 USD). Crea la etiqueta `aprobado`. La IA solo lee incidencias **abiertas por ti** que tengan esa etiqueta. El resultado llega como una rama para que la revises; no se publica sola.

Si el fallo lo cuenta un jugador, léelo y abre tú una incidencia copiando el texto: cualquiera puede escribir en un repositorio público, así que la IA no lee las de otras personas.

GitHub pausa las tareas programadas si el repositorio pasa 60 días sin cambios. Se reactivan desde la pestaña Actions.

## Trabajar en local

```
python3 build.py                  # genera dist/index.html
npm install
npx playwright install chromium
python3 tests/run.py              # todas las pruebas
```

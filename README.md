# Nueve · Sudoku

[**Jugar en línea**](https://nueve-sudoku.secrethake2048.chatgpt.site) 

Sudoku en español para jugar con teclado o pantalla táctil. La práctica se guarda en el navegador. Con una cuenta de ChatGPT podés continuar en otro dispositivo y competir con un alias público. El ranking muestra los 100 mejores puntajes y tu posición personal.

![Nueve, partida de dificultad media](docs/nueve.png)

## Juego

- Cinco niveles, de Inicial a Experto. Los 80 tableros base se generan fuera del servidor. Un solucionador comprueba la unicidad y el generador clasifica el tipo de deducción necesario. Cada partida permuta cifras, bandas, filas, columnas y orientación sin alterar la solución única.
- Las flechas mueven la selección. Usá 1–9 para escribir, N para alternar notas, Supr para borrar, Ctrl/Cmd + Z para deshacer y P para pausar.
- El reloj mide el tiempo activo desde la primera entrada. Se guarda con cada jugada y no afecta al Elo.
- El servidor valida los movimientos de cada cuenta, conserva el historial reciente y compara la versión de la partida para evitar aplicar dos veces una jugada.

## Puntuación

Cada jugador arranca en 1000. Es una adaptación de Elo que usa la dificultad como rival fijo. Los niveles valen 700, 900, 1100, 1300 y 1550.

```text
esperado = 1 / (1 + 10 ^ ((dificultad - elo) / 400))
base = max(1, redondear(32 × (1 - esperado)))
cambio = max(-40, base - 8 × errores - 6 × pistas)
```

Un reinicio o cambio de tablero después de la primera entrada y antes de resolverlo cuesta 20 puntos. Deshacer no devuelve puntos. El primer resultado o abandono incorpora el alias al ranking. Los empates se ordenan por victorias y después por alias. La práctica tiene un puntaje independiente.

## Desarrollo

React, TypeScript, Vinext y Cloudflare Workers. Drizzle gestiona las migraciones de la base D1. Sites proporciona los encabezados de identidad en producción. Usá un entorno que impida inyectar esos encabezados desde el cliente si cambiás de proveedor.

Con Node.js 24 y npm, desde la raíz del repositorio, ejecutá en orden lo siguiente. Aplicá la migración local una sola vez por base.

```sh
npm ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_wild_layla_miller.sql
npm run dev -- --hostname 127.0.0.1
```

En desarrollo se simula el inicio de sesión en la interfaz de loopback. No expongas el servidor de prueba a Internet. El sitio desplegado usa la autenticación gestionada por Sites.

```sh
node --test tests/game.test.mjs
npx tsc --noEmit
```

El motor está en [lib/game.ts](lib/game.ts). El generador [scripts/puzzles.mjs](scripts/puzzles.mjs) permite reemplazar el banco de tableros. La [API](app/api/game/route.ts) recibe acciones y calcula el resultado sin aceptar el Elo del cliente. El ranking es recreativo y no intenta detectar el uso de solucionadores externos.

Las fuentes DM Sans y Fraunces se sirven localmente con sus licencias en public/. La ilustración del Fuji se generó para Nueve con ImageGen.

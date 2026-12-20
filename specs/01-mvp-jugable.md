# SPEC 01 — MVP jugable de Arkanoid

> **Estado:** Implementado
> **Depende de:** Ninguna
> **Fecha:** 2026-12-16
> **Objetivo:** Un nivel jugable de Arkanoid en el navegador con pala, bola, bloques que se rompen con animación y sonido, 3 vidas, puntuación y pantallas de victoria y derrota.

## Alcance

**Dentro:**

- Página `index.html` en la raíz con un `<canvas>` de 448×512 px. Se escala con CSS sin perder la proporción.
- Hoja de estilos `style.css` y lógica en `game.js`, un script clásico sin módulos.
- Franja de HUD de 32 px en la parte superior del canvas. La puntuación va a la izquierda y las vidas a la derecha.
- Un único nivel: una cuadrícula de 13×6 bloques de 32×16 px. Cada fila tiene un color, de arriba abajo: `red`, `yellow`, `cyan`, `magenta`, `hotpink`, `green`.
- Bloques de un solo golpe. Cada bloque roto suma 10 puntos.
- Animación de rotura con `EXPLOSION_FRAMES.<color>`, de `EXPLOSION_DURATION` ms (150 ms).
- Pala de 81×7 px controlada con teclado (←/→ y A/D) y con ratón (la pala sigue al cursor en horizontal).
- Bola de 10×10 px. Rebota en las paredes izquierda, derecha y superior (justo debajo del HUD), en la pala y en los bloques.
- El ángulo de rebote en la pala depende del punto de impacto, hasta ±60° respecto a la vertical.
- Velocidad constante de bola y pala en px/s, con movimiento calculado por delta time.
- 3 vidas. Si la bola cae por debajo del canvas, se pierde una vida y la bola vuelve a la pala.
- Estados de juego: `ready`, `playing`, `paused`, `won` y `lost`.
- Sonidos: `ball-bounce.mp3` al rebotar en paredes y pala, `break-sound.mp3` al romper un bloque.

**Fuera de alcance (para futuras specs):**

- Varios niveles o diseños de nivel.
- Bloques grises o bloques de varios golpes.
- Power-ups.
- Récords o cualquier persistencia (localStorage, etc.).
- Aumento de velocidad durante la partida.
- Botón o tecla de silencio.
- Menú o pantalla de título.
- Controles táctiles y adaptación a móvil.

## Modelo de datos

```js
// Constantes (game.js)
const CANVAS_W = 448, CANVAS_H = 512;
const HUD_H = 32;
const COLS = 13, ROWS = 6;
const BRICK_W = 32, BRICK_H = 16;
const BRICKS_X = 16;          // (448 - 13*32) / 2, cuadrícula centrada
const BRICKS_Y = 64;          // primera fila (deja 32 px libres bajo el HUD)
const ROW_COLORS = ['red', 'yellow', 'cyan', 'magenta', 'hotpink', 'green'];
const PADDLE_W = 81, PADDLE_H = 7, PADDLE_Y = 480;
const PADDLE_SPEED = 420;     // px/s
const BALL_SIZE = 10;
const BALL_SPEED = 300;       // px/s, módulo constante del vector velocidad
const MAX_BOUNCE_ANGLE = Math.PI / 3; // 60° respecto a la vertical
const START_LIVES = 3;
const POINTS_PER_BRICK = 10;
const MAX_DT = 1 / 30;        // s, tope del delta time por frame

// Estado del juego
const state = {
  mode: 'ready',              // 'ready' | 'playing' | 'paused' | 'won' | 'lost'
  score: 0,
  lives: START_LIVES,
  paddle: { x: 0, y: PADDLE_Y, w: PADDLE_W, h: PADDLE_H },
  ball:   { x: 0, y: 0, size: BALL_SIZE, vx: 0, vy: 0 },
  bricks: [ /* { x, y, color, alive: true } */ ],
  explosions: [ /* { x, y, color, start: ms } */ ],
  input: { left: false, right: false, mouseX: null },
};
```

Convenciones:

- Coordenadas en píxeles del canvas lógico (448×512), con origen arriba a la izquierda.
- `x, y` es la esquina superior izquierda de cada rectángulo (pala, bola, bloque).
- Velocidades en px/s. Cada frame se multiplican por `dt` en segundos, limitado a `MAX_DT`.
- La posición del ratón se convierte de coordenadas CSS a coordenadas lógicas con `getBoundingClientRect()`.

Transiciones de estado:

| Desde     | Evento                             | Hacia     |
| --------- | ---------------------------------- | --------- |
| `ready`   | Espacio o clic                     | `playing` |
| `playing` | P                                  | `paused`  |
| `paused`  | P                                  | `playing` |
| `playing` | bola cae y quedan vidas            | `ready`   |
| `playing` | bola cae y no quedan vidas         | `lost`    |
| `playing` | no queda ningún bloque con `alive` | `won`     |
| `won` / `lost` | Espacio o clic                | `ready` (partida reiniciada) |

En `ready` la bola permanece centrada sobre la pala y se mueve con ella.

## Plan de implementación

1. Crear `index.html`, `style.css` y un `game.js` vacío. `index.html` carga `assets/spritesheet.js` y después `game.js`, ambos con `<script>` clásico. El canvas mide 448×512, está centrado y tiene `image-rendering: pixelated`. Prueba manual: servir con `npx serve .` y ver el canvas sin errores en consola.
2. En `game.js`, definir las constantes y `state`. Arrancar un bucle con `requestAnimationFrame` y delta time (limitado a `MAX_DT`) desde el callback de `loadSpritesheet`. Dibujar el fondo y el HUD con la puntuación y las vidas. Prueba manual: se ve `0` a la izquierda y 3 vidas a la derecha.
3. Pala: dibujarla con `drawSprite(ctx, 'paddle', …)` y moverla con ←/→, A/D y ratón, limitada a los bordes del canvas. Prueba manual: la pala se mueve con los tres métodos y no sale del canvas.
4. Bola en estado `ready`: dibujarla pegada a la pala y lanzarla hacia arriba con Espacio o clic. Implementar los rebotes en las paredes laterales y superior, y la pérdida de vida al caer. Prueba manual: la bola rebota en las paredes y al caer se resta una vida y vuelve a la pala.
5. Rebote en la pala con el ángulo según el punto de impacto: `offset = (centroBola - centroPala) / (PADDLE_W / 2)` limitado a [-1, 1], ángulo `offset * MAX_BOUNCE_ANGLE`, manteniendo `BALL_SPEED`. Reproducir `ball-bounce.mp3` en paredes y pala. Prueba manual: golpear con los extremos desvía la bola y suena el rebote.
6. Bloques: generar la cuadrícula de 13×6 con `ROW_COLORS` y dibujarla con `drawSprite(ctx, 'block_<color>', …)`. Detectar la colisión AABB entre bola y bloque, invertir el eje con menor solapamiento, romper como máximo un bloque por frame, sumar `POINTS_PER_BRICK` y reproducir `break-sound.mp3`. Prueba manual: los bloques desaparecen al golpearlos y la puntuación sube de 10 en 10.
7. Animación de rotura: al romper un bloque, añadir una entrada a `state.explosions` y dibujar los 4 frames de `EXPLOSION_FRAMES[color]` con `drawFrame` repartidos en `EXPLOSION_DURATION`. Eliminar la entrada al terminar. La explosión no colisiona. Prueba manual: cada bloque roto muestra una animación breve.
8. Estados `paused`, `won` y `lost`: P alterna la pausa. Al acabar las vidas se pasa a `lost` y al no quedar bloques a `won`. Cada estado muestra un mensaje superpuesto en el canvas (`PAUSA`, `¡HAS GANADO!`, `GAME OVER` y la indicación de pulsar Espacio o clic). Espacio o clic en `won`/`lost` reinicia puntuación, vidas y bloques. En `ready` se muestra el mensaje "Pulsa Espacio o haz clic para lanzar". Prueba manual: recorrer todas las transiciones de la tabla.

## Criterios de aceptación

- [x] Al servir la carpeta por HTTP y abrir `index.html`, el juego carga sin errores en consola.
- [x] El proyecto no tiene dependencias externas ni paso de build: solo `index.html`, `style.css`, `game.js` y `assets/`.
- [x] El canvas mide 448×512 lógicos y conserva la proporción al cambiar el tamaño de la ventana.
- [x] Al empezar hay 78 bloques en 6 filas de 13, con los colores red, yellow, cyan, magenta, hotpink y green de arriba abajo.
- [x] El HUD muestra la puntuación `0` y 3 vidas al empezar.
- [x] La pala se mueve con ←/→, con A/D y con el ratón, y nunca sale del canvas.
- [x] En `ready` la bola sigue a la pala. Espacio o clic la lanza hacia arriba.
- [x] La bola rebota en las paredes izquierda, derecha y superior, y suena `ball-bounce.mp3`.
- [x] Golpear la bola con el centro de la pala la devuelve casi vertical. Golpearla con un extremo la desvía hacia ese lado, como mucho 60°.
- [x] Romper un bloque suma exactamente 10 puntos, suena `break-sound.mp3` y se reproduce su animación de 150 ms.
- [x] Un bloque roto no vuelve a colisionar.
- [x] Si la bola cae por debajo del canvas, se resta una vida y la bola vuelve a la pala en `ready`.
- [x] Al perder la tercera vida aparece `GAME OVER`.
- [x] Al romper los 78 bloques aparece `¡HAS GANADO!`.
- [x] Pulsar P durante el juego congela bola y pala y muestra `PAUSA`. Pulsar P de nuevo reanuda la partida.
- [x] En `won` o `lost`, Espacio o clic reinicia con 0 puntos, 3 vidas y 78 bloques.
- [x] La velocidad de la bola es la misma en monitores de 60 Hz y de 144 Hz.
- [x] Si el navegador bloquea el audio, el juego sigue funcionando sin errores no capturados.

## Decisiones

- **Sí:** tres archivos en la raíz (`index.html`, `style.css`, `game.js`). Es suficiente para un MVP y respeta que `loadSpritesheet` resuelve la ruta relativa a la página.
- **No:** módulos ES en `src/`. Es estructura de más para un MVP. Se puede refactorizar en una spec posterior.
- **No:** todo en un único `index.html`. Mezcla responsabilidades sin ganar nada.
- **Sí:** canvas fijo de 448×512 escalado con CSS. Los bloques se dibujan 1:1 respecto al sprite y la cuadrícula queda exacta (13×32 + 2×16 = 448).
- **No:** canvas a pantalla completa. Complica la cuadrícula y la física.
- **Sí:** pala a media escala (81×7) y bola de 10×10. A escala 1:1 la pala ocuparía el 36 % del ancho.
- **Sí:** ángulo de rebote según el punto de impacto en la pala. Da control al jugador.
- **No:** reflexión simple en la pala. El jugador no podría apuntar.
- **Sí:** velocidad constante con delta time, limitado a `MAX_DT`. El juego es igual en cualquier monitor y no da saltos al volver de otra pestaña.
- **No:** aceleración progresiva. Queda para otra spec junto a la dificultad.
- **Sí:** todos los bloques de un golpe y 10 puntos. Es simple y verificable.
- **No:** bloques grises. Además, en `assets/spritesheet.js` `EXPLOSION_FRAMES.gray` apunta a los mismos frames que `red`, y eso habría que revisarlo antes de usarlos.
- **Sí:** HUD dibujado en el canvas con `fillText`. Todo el render está en un único sitio.
- **No:** HUD en HTML. Obliga a sincronizar el DOM con el estado.
- **Sí:** sonido siempre activo. Los errores de `play()` se capturan y se ignoran.
- **No:** tecla de silencio. Queda para otra spec.
- **Sí:** pausa con P. Es barata y útil.
- **No:** menú de título. El estado `ready` cumple esa función en el MVP.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La bola atraviesa un bloque o la pala si se mueve demasiado en un frame (tunneling) | `dt` limitado a `MAX_DT`. Con 300 px/s la bola avanza como mucho 10 px por frame, menos que el alto de un bloque (16 px). |
| La bola queda atrapada rebotando dentro de un bloque o de la pala | Recolocar la bola fuera del rectángulo tras cada colisión. En la pala, forzar `vy < 0`. |
| La bola entra en un bucle casi horizontal entre paredes | El ángulo máximo de 60° respecto a la vertical garantiza siempre componente vertical. |
| El navegador bloquea el audio hasta que haya una interacción | El primer sonido llega después de Espacio o clic. `play()` envuelve el rechazo de la promesa en `.catch()`. |
| Varios sonidos seguidos se cortan entre sí | Reiniciar `currentTime = 0` antes de `play()`, o clonar el `Audio` para cada reproducción. |
| Abrir la página con `file://` hace fallar la carga del spritesheet | Documentado en `CLAUDE.md`: hay que servir la carpeta con `npx serve .` o `python -m http.server`. |

## Qué **no** entra en esta spec

- Varios niveles.
- Bloques grises o de varios golpes.
- Power-ups.
- Récords o persistencia.
- Aumento de velocidad.
- Silencio del sonido.
- Menú de título.
- Controles táctiles o versión móvil.

Cada uno de estos, si llega, irá en su propia spec.

# SPEC 02 — Cinco niveles con velocidad creciente

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-19
> **Objetivo:** Una partida de 5 niveles consecutivos en la que la bola es más rápida en cada nivel.

## Alcance

**Dentro:**

- 5 niveles consecutivos. Todos usan la cuadrícula actual de 13×6 bloques, con los mismos colores.
- Velocidad de bola propia de cada nivel: 300, 340, 380, 420 y 460 px/s. Es constante dentro del nivel.
- Nuevo estado `cleared`, al romper el último bloque de los niveles 1 a 4. Muestra `¡NIVEL N SUPERADO!` y espera a Espacio o clic.
- Al continuar se carga el siguiente nivel con los 78 bloques y la bola en la pala, en `ready`.
- La puntuación y las vidas se conservan al cambiar de nivel.
- Al romper el último bloque del nivel 5 se pasa a `won`, con el mensaje `¡HAS GANADO!` actual.
- Reiniciar desde `won` o `lost` empieza en el nivel 1, con 0 puntos y 3 vidas.
- Indicador `NIVEL N/5` centrado en el HUD.

**Fuera de alcance (para futuras specs):**

- Disposiciones de bloques o colores distintos por nivel.
- Bloques grises o bloques de varios golpes.
- Pala más estrecha en niveles avanzados.
- Aumento de velocidad dentro de un mismo nivel.
- Vidas extra.
- Niveles infinitos o en bucle.
- Selección de nivel o continuar desde el nivel alcanzado.
- Récords o cualquier persistencia.

## Modelo de datos

Todos los cambios van en `game.js`.

```js
// Sustituye a BALL_SPEED. El índice 0 es el nivel 1.
const LEVEL_SPEEDS = [300, 340, 380, 420, 460]; // px/s

const state = {
  mode: 'ready',  // 'ready' | 'playing' | 'paused' | 'cleared' | 'won' | 'lost'
  level: 1,       // nivel actual, de 1 a LEVEL_SPEEDS.length
  // ...el resto no cambia respecto a la SPEC 01
};
```

Convenciones:

- `state.level` empieza en 1, igual que el número que ve el jugador.
- La velocidad actual es `LEVEL_SPEEDS[state.level - 1]`.
- El número total de niveles es `LEVEL_SPEEDS.length`. No se repite el 5 en otra constante.

Transiciones de estado que cambian o se añaden respecto a la SPEC 01:

| Desde | Evento | Hacia |
| --- | --- | --- |
| `playing` | no quedan bloques y `level` es menor que 5 | `cleared` |
| `playing` | no quedan bloques y `level` es 5 | `won` |
| `cleared` | Espacio o clic | `ready` (nivel siguiente, bloques nuevos) |
| `won` / `lost` | Espacio o clic | `ready` (partida reiniciada en el nivel 1) |

En `cleared` la pala queda congelada, la bola no se dibuja y P no hace nada, igual que en `won` y `lost`.

## Plan de implementación

1. Añadir `LEVEL_SPEEDS` y `state.level`, y eliminar `BALL_SPEED`. `launchBall` y `bounceOffPaddle` pasan a usar la velocidad del nivel actual. Prueba manual: el juego se comporta igual que antes. Si se cambia temporalmente el `level` inicial a 5, la bola va claramente más rápida.
2. Dibujar `NIVEL N/5` centrado en `drawHud`, con la misma fuente que los puntos. Prueba manual: se ve `NIVEL 1/5` sin solaparse con los puntos ni con las vidas.
3. Añadir el estado `cleared` con su mensaje y el avance al nivel siguiente. `updateBall` elige entre `cleared` y `won` según el nivel. `onAction` en `cleared` suma 1 a `state.level`, regenera los bloques, vacía las explosiones y vuelve a `ready`. `resetGame` devuelve `state.level` a 1. Prueba manual: superar el nivel 1 y comprobar que el nivel 2 conserva puntos y vidas. Para probar rápido, desde la consola: `state.bricks.forEach((b, i) => { b.alive = i === 0; })` deja un solo bloque.

## Criterios de aceptación

- [x] El juego carga sin errores en consola y empieza en el nivel 1, con la bola a 300 px/s.
- [x] El HUD muestra `NIVEL 1/5` centrado al empezar y se actualiza en cada nivel.
- [x] Con 3900 puntos y 3 vidas, los textos del HUD no se solapan.
- [x] Romper el último bloque de los niveles 1 a 4 muestra `¡NIVEL N SUPERADO!`, donde N es el nivel completado.
- [x] En `cleared` el juego no avanza hasta pulsar Espacio o hacer clic, y pulsar P no tiene efecto.
- [x] Al continuar, aparecen 78 bloques y la bola está sobre la pala, sin lanzar.
- [x] La puntuación y las vidas son las mismas antes y después de cambiar de nivel.
- [x] La velocidad de la bola es 300, 340, 380, 420 y 460 px/s en los niveles 1 a 5, tanto al lanzarla como tras rebotar en la pala.
- [x] Perder una vida mantiene el nivel actual y los bloques ya rotos.
- [x] Romper el último bloque del nivel 5 muestra `¡HAS GANADO!`.
- [x] Completar los 5 niveles da exactamente 3900 puntos.
- [x] Reiniciar desde `GAME OVER` o `¡HAS GANADO!` empieza en el nivel 1, con 0 puntos, 3 vidas y 78 bloques.
- [x] En el nivel 5 la bola no atraviesa la pala ni los bloques.

## Decisiones

- **Sí:** 5 niveles con final. Es una cantidad fácil de equilibrar y verificar.
- **No:** 3 niveles, 10 niveles o un bucle infinito. Dan saltos bruscos, más pruebas o una partida sin victoria.
- **Sí:** la velocidad de la bola es lo único que aumenta la dificultad.
- **No:** disposiciones distintas, bloques grises o pala más estrecha. Se ofrecieron y se descartaron para esta spec.
- **Sí:** niveles visualmente idénticos. El HUD y la velocidad bastan para distinguirlos.
- **No:** rotar los colores de las filas. Es un cambio estético que no afecta a la dificultad.
- **Sí:** subida de 40 px/s por nivel, de 300 a 460. El nivel 1 conserva la velocidad actual y el último es un 53 % más rápido.
- **No:** 300 a 400 ni 240 a 480. La primera sube poco y la segunda cambia el punto de partida actual.
- **Sí:** tabla `LEVEL_SPEEDS` en lugar de una fórmula. Cada nivel se ajusta por separado y la tabla define también cuántos hay.
- **Sí:** mensaje entre niveles con Espacio o clic. Da un respiro y reutiliza `drawOverlay`.
- **No:** avance automático o paso directo. El jugador no controla cuándo empieza el nivel siguiente.
- **Sí:** conservar las vidas. Las 3 vidas son para toda la partida.
- **No:** vida extra por nivel o restaurar a 3. Reducen la dificultad que se quiere aumentar.
- **Sí:** volver al nivel 1 tras `GAME OVER`. Es el mismo reinicio completo que ya existe.
- **No:** continuar desde el nivel alcanzado. Queda fuera de esta spec.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La bola atraviesa la pala a mayor velocidad (tunneling) | A 460 px/s y con `MAX_DT` de 1/30 s, la bola avanza como mucho 15,4 px por frame. La franja de contacto con la pala es de 17 px (7 de pala + 10 de bola). No hay que cambiar la física, pero ningún nivel debe superar los 510 px/s. |
| La bola supera a la pala con teclado en los niveles 4 y 5 | `PADDLE_SPEED` es de 420 px/s y la velocidad horizontal máxima de la bola es de unos 398 px/s (460 × sen 60°). La pala sigue siendo más rápida. |

## Qué **no** entra en esta spec

- Disposiciones o colores distintos por nivel.
- Bloques grises o de varios golpes.
- Pala más estrecha.
- Aumento de velocidad dentro de un nivel.
- Vidas extra.
- Niveles infinitos.
- Selección de nivel o continuar partida.
- Récords o persistencia.

Cada uno de estos, si llega, irá en su propia spec.

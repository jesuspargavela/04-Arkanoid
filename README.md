# Juego de Arkanoid

Un juego de Arkanoid/Breakout para el navegador hecho con HTML, CSS y JavaScript puro: **cero dependencias**, sin paso de build y sin gestor de paquetes.

## Cómo jugar

No hay nada que compilar. Basta con servir la carpeta por HTTP y abrir la página en el navegador:

```
npx serve .
# o bien
python -m http.server
```

> Abrir `index.html` directamente con `file://` puede fallar al cargar el spritesheet. Usa siempre un servidor local.

### Controles

| Acción | Teclas |
| --- | --- |
| Mover la pala | ← / → o A / D, o mover el ratón |
| Lanzar la bola / continuar / reiniciar | Espacio o clic |
| Pausar / reanudar | P |

### Reglas

- La partida tiene **5 niveles** consecutivos con una cuadrícula de 13×6 bloques (78 bloques por nivel).
- La bola va más rápida en cada nivel: 300, 340, 380, 420 y 460 px/s.
- Cada bloque roto suma **10 puntos**. Completar los 5 niveles da 3900 puntos.
- Tienes **3 vidas** para toda la partida. Si la bola cae por debajo de la pala, pierdes una.
- El ángulo de rebote depende del punto de la pala donde golpea la bola, hasta 60°.
- Al superar un nivel aparece `¡NIVEL N SUPERADO!`. Al terminar el quinto, `¡HAS GANADO!`. Si te quedas sin vidas, `GAME OVER`.

## Estructura del proyecto

```
index.html            Página con el <canvas> de 448×512 px
style.css             Centra y escala el canvas manteniendo la proporción
game.js               Toda la lógica del juego (estado, física, dibujo, entrada)
assets/
  spritesheet.js      Coordenadas de los sprites y funciones de dibujo
  spritesheet-breakout.png
  sounds/             Sonidos de rebote y de rotura de bloque
specs/                Especificaciones de cada funcionalidad
```

## Desarrollo guiado por specs

Cada funcionalidad se diseña primero como una spec en `specs/` y solo después se implementa. Se usan dos skills de Claude Code:

- `/spec <descripción>` hace preguntas para aclarar la funcionalidad y escribe `specs/NN-slug.md` en estado `Borrador`.
- `/spec-impl NN-slug` implementa una spec **solo si está en estado `Aprobado`**, en la rama `spec-NN-slug` y paso a paso.

Ciclo de vida de una spec:

```
Borrador → Aprobado (lo cambia una persona) → implementación → Implementado
```

La configuración del flujo está en `specs/.spec-config.yml`.

### Specs actuales

| Spec | Título | Estado |
| --- | --- | --- |
| [01](specs/01-mvp-jugable.md) | MVP jugable de Arkanoid | Implementado |
| [02](specs/02-niveles-velocidad.md) | Cinco niveles con velocidad creciente | Implementado |

### Ideas para futuras specs

Funcionalidades que se dejaron fuera de alcance explícitamente:

- Disposiciones de bloques distintas por nivel.
- Bloques grises o de varios golpes.
- Power-ups y vidas extra.
- Récords guardados entre partidas.
- Botón de silencio.
- Menú o pantalla de título.
- Controles táctiles y versión móvil.

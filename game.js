// Arkanoid — lógica del juego (SPEC 01).
// Script clásico: depende de los globales definidos en assets/spritesheet.js.

// ---------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------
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
// Velocidad de la bola en cada nivel, en px/s (el índice 0 es el nivel 1).
// No superar 510 px/s: la bola podría atravesar la pala en un frame.
const LEVEL_SPEEDS = [300, 340, 380, 420, 460];
const MAX_BOUNCE_ANGLE = Math.PI / 3; // 60° respecto a la vertical
const START_LIVES = 3;
const POINTS_PER_BRICK = 10;
const MAX_DT = 1 / 30;        // s, tope del delta time por frame

// ---------------------------------------------------------------------------
// Estado
// ---------------------------------------------------------------------------
const state = {
  mode: 'ready',              // 'ready' | 'playing' | 'paused' | 'cleared' | 'won' | 'lost'
  level: 1,                   // nivel actual, de 1 a LEVEL_SPEEDS.length
  score: 0,
  lives: START_LIVES,
  paddle: { x: (CANVAS_W - PADDLE_W) / 2, y: PADDLE_Y, w: PADDLE_W, h: PADDLE_H },
  ball:   { x: 0, y: 0, size: BALL_SIZE, vx: 0, vy: 0 },
  bricks: [],                 // { x, y, color, alive: true }
  explosions: [],             // { x, y, color, start: ms }
  input: { left: false, right: false, mouseX: null },
};

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// ---------------------------------------------------------------------------
// Sonido
// ---------------------------------------------------------------------------
const sounds = {
  bounce: new Audio('assets/sounds/ball-bounce.mp3'),
  break: new Audio('assets/sounds/break-sound.mp3'),
};

// Reinicia el sonido para que los golpes seguidos no se pierdan. Si el navegador
// bloquea el audio, el rechazo de play() se ignora y el juego sigue.
function playSound(name) {
  const sound = sounds[name];
  sound.currentTime = 0;
  const result = sound.play();
  if (result) result.catch(() => {});
}

// ---------------------------------------------------------------------------
// Entrada
// ---------------------------------------------------------------------------
const LEFT_KEYS = ['ArrowLeft', 'KeyA'];
const RIGHT_KEYS = ['ArrowRight', 'KeyD'];

window.addEventListener('keydown', (e) => {
  if (LEFT_KEYS.includes(e.code)) state.input.left = true;
  else if (RIGHT_KEYS.includes(e.code)) state.input.right = true;
  else if (e.code === 'Space') { if (!e.repeat) onAction(); }
  else if (e.code === 'KeyP') { if (!e.repeat) togglePause(); }
  else return;
  e.preventDefault();
});

window.addEventListener('keyup', (e) => {
  if (LEFT_KEYS.includes(e.code)) state.input.left = false;
  else if (RIGHT_KEYS.includes(e.code)) state.input.right = false;
});

// Convierte la posición del ratón de coordenadas CSS a coordenadas lógicas del canvas.
canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  state.input.mouseX = (e.clientX - rect.left) * (CANVAS_W / rect.width);
});

canvas.addEventListener('mousedown', () => onAction());

// Espacio o clic: lanza la bola en `ready`, pasa de nivel en `cleared`
// y reinicia la partida en `won` / `lost`.
function onAction() {
  if (state.mode === 'ready') launchBall();
  else if (state.mode === 'cleared') startLevel(state.level + 1);
  else if (state.mode === 'won' || state.mode === 'lost') resetGame();
}

// P alterna entre `playing` y `paused`.
function togglePause() {
  if (state.mode === 'playing') state.mode = 'paused';
  else if (state.mode === 'paused') state.mode = 'playing';
}

// ---------------------------------------------------------------------------
// Actualización
// ---------------------------------------------------------------------------
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function updatePaddle(dt) {
  const paddle = state.paddle;
  const dir = (state.input.right ? 1 : 0) - (state.input.left ? 1 : 0);

  if (dir !== 0) {
    // El teclado tiene prioridad; se olvida la última posición del ratón
    // para que la pala no vuelva a saltar hacia ella.
    paddle.x += dir * PADDLE_SPEED * dt;
    state.input.mouseX = null;
  } else if (state.input.mouseX !== null) {
    paddle.x = state.input.mouseX - paddle.w / 2;
  }

  paddle.x = clamp(paddle.x, 0, CANVAS_W - paddle.w);
}

// Coloca la bola centrada sobre la pala, en reposo.
function attachBallToPaddle() {
  const ball = state.ball, paddle = state.paddle;
  ball.x = paddle.x + paddle.w / 2 - ball.size / 2;
  ball.y = paddle.y - ball.size;
  ball.vx = 0;
  ball.vy = 0;
}

// Módulo del vector velocidad de la bola en el nivel actual.
function ballSpeed() {
  return LEVEL_SPEEDS[state.level - 1];
}

function launchBall() {
  state.ball.vx = 0;
  state.ball.vy = -ballSpeed();
  state.mode = 'playing';
}

function loseLife() {
  state.lives -= 1;
  if (state.lives > 0) {
    state.mode = 'ready';
    attachBallToPaddle();
  } else {
    state.mode = 'lost';
  }
}

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x &&
         a.y < b.y + b.h && a.y + a.h > b.y;
}

// Rebote en la pala: el ángulo depende del punto de impacto.
// Centro → casi vertical; extremos → hasta ±MAX_BOUNCE_ANGLE.
function bounceOffPaddle() {
  const ball = state.ball, paddle = state.paddle;
  if (ball.vy <= 0) return; // solo cuando la bola baja
  if (!overlaps({ x: ball.x, y: ball.y, w: ball.size, h: ball.size }, paddle)) return;

  const ballCenter = ball.x + ball.size / 2;
  const paddleCenter = paddle.x + paddle.w / 2;
  const offset = clamp((ballCenter - paddleCenter) / (paddle.w / 2), -1, 1);
  const angle = offset * MAX_BOUNCE_ANGLE;

  ball.vx = ballSpeed() * Math.sin(angle);
  ball.vy = -ballSpeed() * Math.cos(angle); // siempre hacia arriba
  ball.y = paddle.y - ball.size;           // fuera de la pala
  playSound('bounce');
}

// Cuadrícula de COLS×ROWS bloques, una fila por color de ROW_COLORS.
function createBricks() {
  const bricks = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      bricks.push({
        x: BRICKS_X + col * BRICK_W,
        y: BRICKS_Y + row * BRICK_H,
        color: ROW_COLORS[row],
        alive: true,
      });
    }
  }
  return bricks;
}

// Rompe como máximo un bloque por frame. Invierte el eje de menor solapamiento
// y recoloca la bola fuera del bloque para que no quede atrapada dentro.
function hitBrick(now) {
  const ball = state.ball;
  const b = { x: ball.x, y: ball.y, w: ball.size, h: ball.size };

  for (const brick of state.bricks) {
    if (!brick.alive) continue;
    const r = { x: brick.x, y: brick.y, w: BRICK_W, h: BRICK_H };
    if (!overlaps(b, r)) continue;

    const overlapX = Math.min(b.x + b.w - r.x, r.x + r.w - b.x);
    const overlapY = Math.min(b.y + b.h - r.y, r.y + r.h - b.y);
    const ballCenterX = b.x + b.w / 2, ballCenterY = b.y + b.h / 2;

    if (overlapX < overlapY) {
      if (ballCenterX < r.x + r.w / 2) {
        ball.x = r.x - ball.size;
        ball.vx = -Math.abs(ball.vx);
      } else {
        ball.x = r.x + r.w;
        ball.vx = Math.abs(ball.vx);
      }
    } else {
      if (ballCenterY < r.y + r.h / 2) {
        ball.y = r.y - ball.size;
        ball.vy = -Math.abs(ball.vy);
      } else {
        ball.y = r.y + r.h;
        ball.vy = Math.abs(ball.vy);
      }
    }

    brick.alive = false;
    state.explosions.push({ x: brick.x, y: brick.y, color: brick.color, start: now });
    state.score += POINTS_PER_BRICK;
    playSound('break');
    return;
  }
}

function updateBall(dt, now) {
  const ball = state.ball;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Paredes laterales: se recoloca la bola dentro y se invierte vx.
  if (ball.x < 0) {
    ball.x = 0;
    ball.vx = Math.abs(ball.vx);
    playSound('bounce');
  } else if (ball.x + ball.size > CANVAS_W) {
    ball.x = CANVAS_W - ball.size;
    ball.vx = -Math.abs(ball.vx);
    playSound('bounce');
  }

  // Pared superior: justo debajo del HUD.
  if (ball.y < HUD_H) {
    ball.y = HUD_H;
    ball.vy = Math.abs(ball.vy);
    playSound('bounce');
  }

  hitBrick(now);
  if (state.bricks.every((brick) => !brick.alive)) {
    state.mode = state.level < LEVEL_SPEEDS.length ? 'cleared' : 'won';
    return;
  }

  bounceOffPaddle();

  // La bola cae por debajo del canvas.
  if (ball.y > CANVAS_H) loseLife();
}

// Elimina las explosiones que ya han durado EXPLOSION_DURATION ms.
function updateExplosions(now) {
  state.explosions = state.explosions.filter((ex) => now - ex.start < EXPLOSION_DURATION);
}

// Prepara un nivel: cuadrícula completa y bola en la pala.
// No toca la puntuación ni las vidas, que se conservan entre niveles.
function startLevel(level) {
  state.level = level;
  state.bricks = createBricks();
  state.explosions = [];
  state.mode = 'ready';
  attachBallToPaddle();
}

// Nueva partida: 0 puntos, START_LIVES vidas y nivel 1.
function resetGame() {
  state.score = 0;
  state.lives = START_LIVES;
  startLevel(1);
}

function update(dt, now) {
  updateExplosions(now);

  // La pala y la bola solo se mueven en `ready` y `playing`;
  // en `paused`, `cleared`, `won` y `lost` quedan congeladas.
  if (state.mode === 'ready') {
    updatePaddle(dt);
    attachBallToPaddle();
  } else if (state.mode === 'playing') {
    updatePaddle(dt);
    updateBall(dt, now);
  }
}

// ---------------------------------------------------------------------------
// Dibujo
// ---------------------------------------------------------------------------
function drawHud() {
  ctx.fillStyle = '#222';
  ctx.fillRect(0, 0, CANVAS_W, HUD_H);

  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px monospace';
  ctx.textBaseline = 'middle';

  ctx.textAlign = 'left';
  ctx.fillText(`PUNTOS ${state.score}`, 12, HUD_H / 2);

  ctx.textAlign = 'center';
  ctx.fillText(`NIVEL ${state.level}/${LEVEL_SPEEDS.length}`, CANVAS_W / 2, HUD_H / 2);

  // Vidas: una bola del spritesheet por vida, alineadas a la derecha.
  const lifeSize = 14;
  const lifeGap = 6;
  const livesW = state.lives * lifeSize + Math.max(0, state.lives - 1) * lifeGap;
  const livesX = CANVAS_W - 12 - livesW;
  const lifeY = (HUD_H - lifeSize) / 2;
  for (let i = 0; i < state.lives; i++) {
    drawSprite(ctx, 'ball', livesX + i * (lifeSize + lifeGap), lifeY, lifeSize, lifeSize);
  }

  ctx.textAlign = 'right';
  ctx.fillText('VIDAS', livesX - 10, HUD_H / 2);
}

// Reparte los frames de EXPLOSION_FRAMES[color] a lo largo de EXPLOSION_DURATION.
// Las explosiones solo se dibujan: no colisionan.
function drawExplosions(now) {
  for (const ex of state.explosions) {
    const frames = EXPLOSION_FRAMES[ex.color];
    const progress = (now - ex.start) / EXPLOSION_DURATION;
    const index = clamp(Math.floor(progress * frames.length), 0, frames.length - 1);
    drawFrame(ctx, frames[index], ex.x, ex.y, BRICK_W, BRICK_H);
  }
}

const RESTART_HINT = 'Pulsa Espacio o haz clic para reiniciar';

// Mensaje superpuesto en el área de juego. `dim` oscurece el fondo.
function drawOverlay(title, subtitle, dim) {
  if (dim) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(0, HUD_H, CANVAS_W, CANVAS_H - HUD_H);
  }

  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const centerY = (HUD_H + CANVAS_H) / 2 + 60; // bajo la cuadrícula de bloques

  if (title) {
    ctx.font = 'bold 32px monospace';
    ctx.fillText(title, CANVAS_W / 2, centerY);
  }
  if (subtitle) {
    ctx.font = '14px monospace';
    ctx.fillText(subtitle, CANVAS_W / 2, centerY + (title ? 36 : 0));
  }
}

function drawStateMessage() {
  switch (state.mode) {
    case 'ready':  drawOverlay(null, 'Pulsa Espacio o haz clic para lanzar', false); break;
    case 'paused': drawOverlay('PAUSA', 'Pulsa P para continuar', true); break;
    case 'cleared':
      drawOverlay(`¡NIVEL ${state.level} SUPERADO!`, 'Pulsa Espacio o haz clic para continuar', true);
      break;
    case 'won':    drawOverlay('¡HAS GANADO!', RESTART_HINT, true); break;
    case 'lost':   drawOverlay('GAME OVER', RESTART_HINT, true); break;
  }
}

function draw(now) {
  ctx.fillStyle = '#333';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawHud();

  for (const brick of state.bricks) {
    if (brick.alive) drawSprite(ctx, `block_${brick.color}`, brick.x, brick.y, BRICK_W, BRICK_H);
  }
  drawExplosions(now);

  const p = state.paddle;
  drawSprite(ctx, 'paddle', p.x, p.y, p.w, p.h);

  if (!['cleared', 'won', 'lost'].includes(state.mode)) {
    const b = state.ball;
    drawSprite(ctx, 'ball', b.x, b.y, b.size, b.size);
  }

  drawStateMessage();
}

// ---------------------------------------------------------------------------
// Bucle principal
// ---------------------------------------------------------------------------
let lastTime = null;

function frame(now) {
  const dt = lastTime === null ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);
  lastTime = now;

  update(dt, now);
  draw(now);

  requestAnimationFrame(frame);
}

state.bricks = createBricks();

loadSpritesheet(() => {
  requestAnimationFrame(frame);
});

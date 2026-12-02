// Boot and the game loop: canvas scaling, fixed-step updates, input routing into world
// actions, event-to-sound/particle answers, and the ?shot= staging the screenshots use.

import { FIELD, KEYS, STEP, TOOLS, plotRect, seedRowRect } from './config.js';
import { CROP_ORDER } from './config.js';
import { PHASE_FINAL, PHASE_PLAY, PHASE_SUMMARY, createWorld } from './world.js';
import { createInput, hitButton, hitPlot } from './input.js';
import { SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE, createFx, drawScene } from './render.js';
import { stageShot } from './shots.js';
import { sfx, unlockAudio } from './audio.js';

const BEST_KEY = 'sprout-and-seasons-best';

function loadBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Private mode: the garden still grows, the record just does not keep.
  }
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const shotSeed = Number(params.get('seed')) || 7;

const world = createWorld(shotName ? shotSeed : 20261202 + (Date.now() % 997));
const input = createInput(canvas);
const fx = createFx();

// A small handle for debugging and automated playtests; the game never reads it back.
window.__sprout = { world, ui: null };

const ui = {
  screen: SCREEN_TITLE,
  mouse: input.mouse,
  hoverPlot: -1,
  best: loadBest(),
  bannerT: 0,
};
window.__sprout.ui = ui;

let view = { scale: 1, ox: 0, oy: 0, dpr: 1 };
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  view = {
    scale,
    ox: (window.innerWidth - FIELD.width * scale) / 2,
    oy: (window.innerHeight - FIELD.height * scale) / 2,
    dpr,
  };
  input.setView(scale, view.ox, view.oy);
}
window.addEventListener('resize', resize);
resize();

function bedCentre(index) {
  const r = plotRect(index);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

function answerEvents() {
  const s = world.state;
  for (const event of world.takeEvents()) {
    if (event.plot !== undefined) {
      const c = bedCentre(event.plot);
      if (event.type === 'plant') { fx.puff(c.x, c.y + 18); sfx.plant(); }
      if (event.type === 'water') { fx.droplets(c.x, c.y); sfx.water(); }
      if (event.type === 'harvest') {
        fx.leaves(c.x, c.y - 10);
        fx.floatText(`+${event.coins}`, c.x, c.y - 34, '#d98e04');
        sfx.harvest();
        sfx.coin();
      }
      if (event.type === 'shovel') { fx.puff(c.x, c.y + 14); sfx.shovel(); }
      if (event.type === 'shoo') { fx.poof(c.x + 40, c.y - 20); sfx.shoo(); }
      if (event.type === 'stageup') fx.sparkles(c.x, c.y - 16);
      if (event.type === 'wilt') { fx.poof(c.x, c.y - 10); sfx.wilt(); }
      if (event.type === 'bite') fx.puff(c.x + 40, c.y - 20);
    }
    if (event.type === 'buy') sfx.buy();
    if (event.type === 'tool') sfx.click();
    if (event.type === 'dayend') sfx.dayend();
    if (event.type === 'season') { sfx.season(); ui.bannerT = 0.001; }
    if (event.type === 'rain') {
      sfx.rain();
      for (let i = 0; i < s.plots.length; i += 3) {
        const c = bedCentre(i);
        fx.droplets(c.x, c.y - 20);
      }
    }
  }
}

let lastMessage = null;
function answerMessage() {
  const message = world.state.message;
  if (message && message !== lastMessage) sfx.error();
  lastMessage = message;
}

let finalRecorded = false;
function recordFinal() {
  if (world.state.phase === PHASE_FINAL && !finalRecorded) {
    finalRecorded = true;
    const score = world.finalScore();
    if (score > ui.best) {
      ui.best = score;
      saveBest(score);
    }
    statusLine.textContent = `Year done. Final score ${score}.`;
  }
}

function startGame() {
  unlockAudio();
  ui.screen = SCREEN_PLAY;
  canvas.style.cursor = 'none';
  statusLine.textContent = 'Spring, Day 1. Plant some radishes.';
}

function restart() {
  world.reset(20261202 + (Date.now() % 997));
  finalRecorded = false;
  ui.bannerT = 0;
  statusLine.textContent = 'A new year. Spring, Day 1.';
}

function handleClick(click) {
  unlockAudio();
  const s = world.state;
  if (ui.screen === SCREEN_TITLE) return startGame();
  if (ui.screen === SCREEN_PAUSE) return;
  if (s.phase === PHASE_SUMMARY) {
    world.advanceDay();
    sfx.click();
    statusLine.textContent = `${world.season().name}, Day ${s.day}.`;
    return;
  }
  if (s.phase === PHASE_FINAL) return restart();

  const button = hitButton(click.x, click.y);
  if (button) {
    if (button.kind === 'tool') world.selectTool(button.tool, button.crop);
    else if (button.kind === 'buy') world.buySeed(button.crop);
    else if (button.kind === 'bigcan') world.buyCan();
    else if (button.kind === 'sleep') world.endDay();
    else if (button.kind === 'pause') ui.screen = SCREEN_PAUSE;
    return;
  }
  for (let i = 0; i < CROP_ORDER.length; i += 1) {
    const row = seedRowRect(i);
    if (click.x >= row.x && click.x < row.x + row.w && click.y >= row.y && click.y < row.y + row.h) {
      world.selectTool(TOOLS.plant, CROP_ORDER[i]);
      return;
    }
  }
  const plot = hitPlot(click.x, click.y);
  if (plot >= 0) world.clickPlot(plot);
}

function handleKey(key) {
  const s = world.state;
  if (ui.screen === SCREEN_TITLE) {
    if (key === 'space' || key === 'enter') startGame();
    return;
  }
  if (key === 'p' || key === 'escape') {
    ui.screen = ui.screen === SCREEN_PAUSE ? SCREEN_PLAY : SCREEN_PAUSE;
    return;
  }
  if (ui.screen === SCREEN_PAUSE) return;
  if (s.phase === PHASE_SUMMARY) {
    if (key === 'space' || key === 'enter') {
      world.advanceDay();
      statusLine.textContent = `${world.season().name}, Day ${s.day}.`;
    }
    return;
  }
  if (s.phase === PHASE_FINAL) {
    if (key === 'r' || key === 'enter' || key === 'space') restart();
    return;
  }
  if (key === 'space') return world.endDay();
  const binding = KEYS[key];
  if (binding) world.selectTool(binding.tool, binding.crop);
}

function update(dt) {
  const s = world.state;
  for (const click of input.takeClicks()) handleClick(click);
  for (const key of input.takeKeys()) handleKey(key);
  answerEvents();
  answerMessage();
  recordFinal();
  if (s.message) {
    s.message.t -= dt;
    if (s.message.t <= 0) s.message = null;
  }
  if (s.seasonBanner) {
    ui.bannerT += dt;
    if (ui.bannerT > 2.6) {
      s.seasonBanner = null;
      ui.bannerT = 0;
    }
  }
  ui.hoverPlot = ui.screen === SCREEN_PLAY && s.phase === PHASE_PLAY ? hitPlot(input.mouse.x, input.mouse.y) : -1;
  fx.update(dt);
}

function render(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#2e4a2a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale, view.dpr * view.ox, view.dpr * view.oy);
  drawScene(ctx, world, ui, fx, t);
}

// ---- screenshot staging: stage the scene, freeze a pleasant moment, signal readiness ----
if (shotName) {
  const staged = stageShot(shotName, world, shotSeed);
  ui.screen = staged.screen;
  ui.best = staged.best;
  input.mouse.x = staged.mouse.x;
  input.mouse.y = staged.mouse.y;
  input.mouse.inside = true;
  ui.hoverPlot = hitPlot(staged.mouse.x + 14, staged.mouse.y + 10);
  world.takeEvents();
  for (const burst of staged.bursts) {
    if (burst.kind === 'droplets') fx.droplets(burst.x, burst.y);
    if (burst.kind === 'leaves') fx.leaves(burst.x, burst.y);
    if (burst.kind === 'sparkles') fx.sparkles(burst.x, burst.y);
  }
  for (let i = 0; i < 7; i += 1) fx.update(STEP); // droplets mid-fall, leaves mid-flutter
  let frames = 0;
  const shotLoop = () => {
    render(3.7);
    frames += 1;
    if (frames >= 6) window.__shotReady = true;
    requestAnimationFrame(shotLoop);
  };
  requestAnimationFrame(shotLoop);
} else {
  world.takeEvents(); // the first morning's rain already fell; keep the title card dry
  let last = performance.now();
  let acc = 0;
  let elapsed = 0;
  const loop = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      if (ui.screen !== SCREEN_PAUSE) update(STEP);
      else {
        for (const key of input.takeKeys()) handleKey(key);
        input.takeClicks();
      }
      acc -= STEP;
      elapsed += STEP;
    }
    render(elapsed);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

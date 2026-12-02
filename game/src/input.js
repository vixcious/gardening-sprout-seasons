// Mouse and keyboard, translated into game coordinates, plus the hit tests that turn a click
// into a plot or a button. The rects come from config.js — the same ones render.js draws.

import {
  BIGCAN_BUTTON, CROP_ORDER, FIELD, GRID, KEYS, PAUSE_BUTTON, SLEEP_BUTTON, TOOL_BUTTONS,
  TOOL_BUTTON_H, TOOL_BUTTON_Y, buyButtonRect, plotRect,
} from './config.js';

function inside(x, y, rect) {
  return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
}

export function hitPlot(x, y) {
  for (let i = 0; i < GRID.cols * GRID.rows; i += 1) {
    if (inside(x, y, plotRect(i))) return i;
  }
  return -1;
}

export function hitButton(x, y) {
  for (const button of TOOL_BUTTONS) {
    if (inside(x, y, { x: button.x, y: TOOL_BUTTON_Y, w: button.w, h: TOOL_BUTTON_H })) {
      return { kind: 'tool', tool: button.tool, crop: button.crop ?? null, id: button.id };
    }
  }
  for (let i = 0; i < CROP_ORDER.length; i += 1) {
    if (inside(x, y, buyButtonRect(i))) return { kind: 'buy', crop: CROP_ORDER[i] };
  }
  if (inside(x, y, BIGCAN_BUTTON)) return { kind: 'bigcan' };
  if (inside(x, y, SLEEP_BUTTON)) return { kind: 'sleep' };
  if (inside(x, y, PAUSE_BUTTON)) return { kind: 'pause' };
  return null;
}

export function createInput(canvas) {
  const input = {
    mouse: { x: FIELD.width / 2, y: FIELD.height / 2, down: false, inside: false },
    clicks: [],
    keys: [],
    view: { scale: 1, ox: 0, oy: 0 },
    setView(scale, ox, oy) {
      input.view = { scale, ox, oy };
    },
    takeClicks() {
      const out = input.clicks.slice();
      input.clicks.length = 0;
      return out;
    },
    takeKeys() {
      const out = input.keys.slice();
      input.keys.length = 0;
      return out;
    },
  };

  function toGame(event) {
    const rect = canvas.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    return {
      x: (px - input.view.ox) / input.view.scale,
      y: (py - input.view.oy) / input.view.scale,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toGame(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.inside = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toGame(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    input.mouse.inside = true; // touch taps have no hover move first
    input.clicks.push({ x: p.x, y: p.y });
  });
  window.addEventListener('pointerup', () => {
    input.mouse.down = false;
  });
  canvas.addEventListener('pointerleave', () => {
    input.mouse.inside = false;
  });
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'spacebar') {
      input.keys.push('space');
      event.preventDefault();
      return;
    }
    if (key === 'p' || key === 'enter' || key === 'escape') {
      input.keys.push(key);
      return;
    }
    if (KEYS[key]) input.keys.push(key);
  });

  return input;
}

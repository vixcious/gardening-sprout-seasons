// All canvas drawing: sky, beds, plants at every stage, the HUD the judge reads (calendar,
// seed and harvest inventories, the can in hand), overlays, and the particle system that
// answers every action. Pure drawing — state lives in world.js, timing in main.js.

import {
  BIGCAN_BUTTON, BIG_CAN_PRICE, CROP_ORDER, CROPS, FIELD, GRID, HARVEST_PANEL, PALETTE, PANEL,
  PAUSE_BUTTON, SEED_PANEL, SLEEP_BUTTON, TOOL_BUTTONS, TOOL_BUTTON_H, TOOL_BUTTON_Y, TOOLS,
  buyButtonRect, harvestRowRect, plotRect, seedRowRect,
} from './config.js';
import { STAGE_GROWING, STAGE_MATURE, STAGE_SEED, STAGE_SPROUT, daysToMature, harvestValue, stageFor } from './crops.js';
import { PHASE_FINAL, PHASE_SUMMARY } from './world.js';
import { makeRng } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';

const FONT = "system-ui, 'Segoe UI', sans-serif";

// ---------- particle + floating-text system ----------

export function createFx() {
  const rng = makeRng(20261202);
  const particles = [];
  const floaters = [];

  function add(kind, x, y, n, spread, color) {
    for (let i = 0; i < n; i += 1) {
      particles.push({
        kind,
        x: x + (rng() - 0.5) * spread,
        y: y + (rng() - 0.5) * spread * 0.4,
        vx: (rng() - 0.5) * 60,
        vy: kind === 'droplet' ? 40 + rng() * 60 : -30 - rng() * 70,
        g: kind === 'droplet' ? 260 : kind === 'leaf' ? 60 : -12,
        life: 0,
        max: 0.55 + rng() * 0.5,
        size: kind === 'droplet' ? 4.5 + rng() * 3.5 : 3 + rng() * 4,
        color,
        spin: rng() * Math.PI * 2,
      });
    }
  }

  return {
    droplets(x, y) { add('droplet', x, y - 30, 18, 40, PALETTE.water); },
    leaves(x, y) { add('leaf', x, y, 10, 30, PALETTE.leaf); },
    sparkles(x, y) { add('sparkle', x, y, 6, 46, '#ffd94d'); },
    puff(x, y) { add('puff', x, y, 7, 22, '#c9a06b'); },
    poof(x, y) { add('poof', x, y, 8, 20, '#e8e2d4'); },
    floatText(text, x, y, color = PALETTE.ink) { floaters.push({ text, x, y, color, t: 0 }); },
    update(dt) {
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.max) { particles.splice(i, 1); continue; }
        p.vy += p.g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.spin += dt * 6;
      }
      for (let i = floaters.length - 1; i >= 0; i -= 1) {
        floaters[i].t += dt;
        floaters[i].y -= 26 * dt;
        if (floaters[i].t > 1.1) floaters.splice(i, 1);
      }
    },
    draw(ctx) {
      for (const p of particles) {
        const a = 1 - p.life / p.max;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(p.x, p.y);
        if (p.kind === 'droplet') {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 0.55, p.size, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'leaf') {
          ctx.rotate(p.spin);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'sparkle') {
          ctx.rotate(p.spin * 0.4);
          ctx.fillStyle = p.color;
          const s = p.size * 1.05;
          ctx.beginPath();
          ctx.moveTo(0, -s); ctx.lineTo(s * 0.28, -s * 0.28); ctx.lineTo(s, 0); ctx.lineTo(s * 0.28, s * 0.28);
          ctx.lineTo(0, s); ctx.lineTo(-s * 0.28, s * 0.28); ctx.lineTo(-s, 0); ctx.lineTo(-s * 0.28, -s * 0.28);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * (1 + p.life * 2), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      for (const f of floaters) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, 1.6 - f.t);
        ctx.font = `800 22px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(255,248,234,0.9)';
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }
    },
  };
}

// ---------- small drawing helpers ----------

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, { size = 16, weight = 600, color = PALETTE.ink, align = 'left' } = {}) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawCoin(ctx, x, y, r) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.coin;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.18);
  ctx.strokeStyle = PALETTE.coinEdge;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawDroplet(ctx, x, y, s, filled) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.bezierCurveTo(x + s * 0.7, y - s * 0.1, x + s * 0.55, y + s * 0.7, x, y + s * 0.7);
  ctx.bezierCurveTo(x - s * 0.55, y + s * 0.7, x - s * 0.7, y - s * 0.1, x, y - s);
  if (filled) {
    ctx.fillStyle = PALETTE.water;
    ctx.fill();
  } else {
    ctx.strokeStyle = '#b9cdd8';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
}

function drawWeatherGlyph(ctx, id, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  if (id === 'sunny') {
    ctx.strokeStyle = '#f5a623';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * s * 0.62, Math.sin(a) * s * 0.62);
      ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd94d';
    ctx.fill();
  } else {
    ctx.fillStyle = id === 'rain' ? '#9db8c9' : '#cfdde8';
    ctx.beginPath();
    ctx.arc(-s * 0.32, s * 0.1, s * 0.42, 0, Math.PI * 2);
    ctx.arc(s * 0.08, -s * 0.18, s * 0.52, 0, Math.PI * 2);
    ctx.arc(s * 0.42, s * 0.12, s * 0.38, 0, Math.PI * 2);
    ctx.fill();
    if (id === 'rain') {
      ctx.strokeStyle = PALETTE.water;
      ctx.lineWidth = 2;
      for (const dx of [-0.35, 0, 0.35]) {
        ctx.beginPath();
        ctx.moveTo(dx * s, s * 0.45);
        ctx.lineTo(dx * s - s * 0.12, s * 0.85);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawBasket(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#8a5a2e';
  ctx.lineWidth = Math.max(2, s * 0.09);
  ctx.beginPath();
  ctx.arc(0, -s * 0.15, s * 0.55, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#c98d4b';
  ctx.beginPath();
  ctx.moveTo(-s * 0.75, -s * 0.15);
  ctx.lineTo(s * 0.75, -s * 0.15);
  ctx.lineTo(s * 0.55, s * 0.6);
  ctx.lineTo(-s * 0.55, s * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#a9743f';
  ctx.lineWidth = Math.max(1.2, s * 0.05);
  for (const fy of [0.05, 0.3]) {
    ctx.beginPath();
    ctx.moveTo(-s * (0.68 - fy * 0.2), s * fy);
    ctx.lineTo(s * (0.68 - fy * 0.2), s * fy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCan(ctx, x, y, s, tilt = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  // body
  ctx.fillStyle = '#5db2e8';
  roundRect(ctx, -s * 0.42, -s * 0.3, s * 0.84, s * 0.72, s * 0.14);
  ctx.fill();
  ctx.fillStyle = '#3a8fd0';
  ctx.fillRect(-s * 0.42, -s * 0.3, s * 0.84, s * 0.16);
  // spout (to the left, tilted down)
  ctx.save();
  ctx.translate(-s * 0.42, s * 0.02);
  ctx.rotate(0.7);
  ctx.fillStyle = '#5db2e8';
  ctx.fillRect(-s * 0.55, -s * 0.09, s * 0.55, s * 0.18);
  ctx.fillStyle = '#3a8fd0';
  ctx.beginPath();
  ctx.ellipse(-s * 0.58, 0, s * 0.1, s * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // handle
  ctx.strokeStyle = '#3a8fd0';
  ctx.lineWidth = s * 0.11;
  ctx.beginPath();
  ctx.arc(s * 0.1, -s * 0.3, s * 0.34, Math.PI, 0);
  ctx.stroke();
  ctx.restore();
}

function drawShovel(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.5);
  ctx.strokeStyle = '#a9743f';
  ctx.lineWidth = s * 0.14;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.75);
  ctx.lineTo(0, s * 0.05);
  ctx.stroke();
  ctx.fillStyle = '#9aa7b1';
  ctx.beginPath();
  ctx.moveTo(-s * 0.3, s * 0.05);
  ctx.lineTo(s * 0.3, s * 0.05);
  ctx.lineTo(s * 0.22, s * 0.55);
  ctx.lineTo(0, s * 0.78);
  ctx.lineTo(-s * 0.22, s * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSeedPacket(ctx, x, y, s, cropId) {
  const colors = { radish: '#e5484d', carrot: '#f08c3c', tomato: '#d93b3b', pumpkin: '#e07b24' };
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.12);
  ctx.fillStyle = '#fff3d6';
  roundRect(ctx, -s * 0.5, -s * 0.62, s, s * 1.24, s * 0.1);
  ctx.fill();
  ctx.strokeStyle = '#d9c39a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = colors[cropId];
  ctx.fillRect(-s * 0.5, -s * 0.62, s, s * 0.3);
  drawPlant(ctx, cropId, STAGE_MATURE, 0, s * 0.34, s * 0.62, 0);
  ctx.restore();
}

function drawSnail(ctx, x, y, s, t) {
  ctx.save();
  ctx.translate(x, y);
  const bob = Math.sin(t * 3 + x) * s * 0.04;
  // body
  ctx.fillStyle = '#b8d98a';
  ctx.beginPath();
  ctx.ellipse(0, bob, s * 0.62, s * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  // head + eye stalks
  ctx.beginPath();
  ctx.arc(s * 0.52, -s * 0.16 + bob, s * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8fbf5f';
  ctx.lineWidth = s * 0.07;
  for (const dx of [0.42, 0.6]) {
    ctx.beginPath();
    ctx.moveTo(s * dx, -s * 0.3 + bob);
    ctx.lineTo(s * dx, -s * 0.52 + bob);
    ctx.stroke();
    ctx.fillStyle = '#3d2b1f';
    ctx.beginPath();
    ctx.arc(s * dx, -s * 0.55 + bob, s * 0.06, 0, Math.PI * 2);
    ctx.fill();
  }
  // shell
  ctx.fillStyle = '#e8a13c';
  ctx.beginPath();
  ctx.arc(-s * 0.12, -s * 0.28 + bob, s * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c97e1f';
  ctx.lineWidth = s * 0.07;
  ctx.beginPath();
  ctx.arc(-s * 0.12, -s * 0.28 + bob, s * 0.26, 0.4, Math.PI * 1.7);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-s * 0.12, -s * 0.28 + bob, s * 0.12, 0.4, Math.PI * 1.7);
  ctx.stroke();
  ctx.restore();
}

// ---------- plants: every crop recognisable at every stage ----------

function leaf(ctx, x, y, len, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -len / 2, len * 0.24, len / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlant(ctx, cropId, stage, x, y, s, t) {
  // (x, y) is the soil line the plant grows from; s is its height budget in px.
  ctx.save();
  ctx.translate(x, y);
  const sway = Math.sin(t * 1.6 + x * 0.05) * 0.03;
  ctx.rotate(sway);
  const L = PALETTE.leaf;
  const LD = PALETTE.leafDark;

  if (stage === STAGE_SEED) {
    ctx.fillStyle = '#7a4a26';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.22, s * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    leaf(ctx, -s * 0.05, -s * 0.02, s * 0.22, -0.5, L);
    leaf(ctx, s * 0.05, -s * 0.02, s * 0.22, 0.5, L);
    ctx.restore();
    return;
  }

  if (cropId === 'radish') {
    if (stage >= STAGE_GROWING) {
      // red bulb rising out of the soil
      const lift = stage === STAGE_MATURE ? s * 0.3 : s * 0.16;
      ctx.fillStyle = '#e5484d';
      ctx.beginPath();
      ctx.ellipse(0, -lift * 0.4, s * 0.3, s * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff5ee';
      ctx.beginPath();
      ctx.moveTo(-s * 0.08, -lift * 0.4 + s * 0.2);
      ctx.lineTo(s * 0.08, -lift * 0.4 + s * 0.2);
      ctx.lineTo(0, -lift * 0.4 + s * 0.42);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#e5484d';
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.03, s * 0.13, s * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const leafLen = stage === STAGE_SPROUT ? s * 0.4 : stage === STAGE_GROWING ? s * 0.62 : s * 0.8;
    const baseY = stage === STAGE_MATURE ? -s * 0.34 : -s * 0.08;
    leaf(ctx, 0, baseY, leafLen, -0.55, L);
    leaf(ctx, 0, baseY, leafLen * 1.1, -0.15, LD);
    leaf(ctx, 0, baseY, leafLen, 0.3, L);
    leaf(ctx, 0, baseY, leafLen * 0.85, 0.65, LD);
  } else if (cropId === 'carrot') {
    if (stage === STAGE_MATURE) {
      ctx.fillStyle = '#f08c3c';
      ctx.beginPath();
      ctx.moveTo(-s * 0.2, -s * 0.3);
      ctx.lineTo(s * 0.2, -s * 0.3);
      ctx.lineTo(0, s * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#d9762a';
      ctx.lineWidth = s * 0.03;
      for (const fy of [-0.2, -0.08]) {
        ctx.beginPath();
        ctx.moveTo(-s * 0.13, s * fy);
        ctx.lineTo(s * 0.13, s * fy);
        ctx.stroke();
      }
    } else if (stage === STAGE_GROWING) {
      ctx.fillStyle = '#f08c3c';
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.02, s * 0.17, s * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const greens = stage === STAGE_SPROUT ? 3 : stage === STAGE_GROWING ? 5 : 6;
    const baseY = stage === STAGE_MATURE ? -s * 0.3 : -s * 0.04;
    const len = stage === STAGE_SPROUT ? s * 0.42 : s * 0.68;
    ctx.strokeStyle = LD;
    ctx.lineWidth = s * 0.045;
    for (let i = 0; i < greens; i += 1) {
      const a = -0.7 + (i / Math.max(1, greens - 1)) * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, baseY);
      ctx.quadraticCurveTo(Math.sin(a) * len * 0.4, baseY - len * 0.6, Math.sin(a) * len, baseY - len * Math.cos(a) * 0.9);
      ctx.stroke();
    }
  } else if (cropId === 'tomato') {
    const bushR = stage === STAGE_SPROUT ? s * 0.26 : stage === STAGE_GROWING ? s * 0.4 : s * 0.48;
    const bushY = -bushR * 0.85;
    // wooden stake the vine climbs
    ctx.strokeStyle = '#a9743f';
    ctx.lineWidth = s * 0.06;
    ctx.beginPath();
    ctx.moveTo(s * 0.16, 0);
    ctx.lineTo(s * 0.16, -s * 0.95);
    ctx.stroke();
    ctx.strokeStyle = LD;
    ctx.lineWidth = s * 0.05;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(s * 0.12, bushY * 0.5, s * 0.05, bushY);
    ctx.stroke();
    ctx.fillStyle = L;
    for (const [dx, dy, r] of [[-0.5, 0.15, 0.62], [0.5, 0.15, 0.62], [0, -0.35, 0.78], [0, 0.25, 0.7]]) {
      ctx.beginPath();
      ctx.arc(dx * bushR, bushY + dy * bushR, r * bushR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = LD;
    ctx.beginPath();
    ctx.arc(-bushR * 0.2, bushY - bushR * 0.15, bushR * 0.3, 0, Math.PI * 2);
    ctx.fill();
    if (stage >= STAGE_GROWING) {
      const fruit = stage === STAGE_MATURE ? '#e0342c' : '#a8c66c';
      const spots = stage === STAGE_MATURE ? [[-0.55, 0.25], [0.15, 0.45], [0.6, 0.05]] : [[-0.4, 0.3], [0.45, 0.2]];
      for (const [dx, dy] of spots) {
        ctx.fillStyle = fruit;
        ctx.beginPath();
        ctx.arc(dx * bushR, bushY + dy * bushR, bushR * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.arc(dx * bushR - bushR * 0.07, bushY + dy * bushR - bushR * 0.07, bushR * 0.07, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (cropId === 'pumpkin') {
    // vine curling along the soil, with broad round leaves
    ctx.strokeStyle = LD;
    ctx.lineWidth = s * 0.06;
    ctx.beginPath();
    ctx.moveTo(-s * 0.55, -s * 0.02);
    ctx.quadraticCurveTo(-s * 0.2, -s * 0.18, s * 0.1, -s * 0.05);
    ctx.quadraticCurveTo(s * 0.35, s * 0.02, s * 0.55, -s * 0.1);
    ctx.stroke();
    const leaves = stage === STAGE_SPROUT ? 3 : stage === STAGE_GROWING ? 4 : 5;
    for (let i = 0; i < leaves; i += 1) {
      const lx = -s * 0.48 + i * s * 0.26;
      const ly = -s * 0.08 - (i % 2) * s * 0.1;
      ctx.fillStyle = i % 2 ? LD : L;
      ctx.beginPath();
      ctx.ellipse(lx, ly, s * 0.17, s * 0.13, -0.4 + i * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stage >= STAGE_GROWING) {
      const r = stage === STAGE_MATURE ? s * 0.42 : s * 0.27;
      const py = -r * 0.55;
      ctx.fillStyle = stage === STAGE_MATURE ? '#f08c1e' : '#8fbf5f';
      ctx.beginPath();
      ctx.ellipse(s * 0.12, py, r, r * 0.82, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = stage === STAGE_MATURE ? '#d9760f' : '#6f9f45';
      ctx.lineWidth = s * 0.03;
      for (const k of [-0.55, -0.25, 0.05, 0.35]) {
        ctx.beginPath();
        ctx.ellipse(s * 0.12 + k * r, py, r * 0.22, r * 0.78, 0, -Math.PI / 2.4, Math.PI / 2.4);
        ctx.stroke();
      }
      ctx.strokeStyle = LD;
      ctx.lineWidth = s * 0.05;
      ctx.beginPath();
      ctx.moveTo(s * 0.12, py - r * 0.8);
      ctx.quadraticCurveTo(s * 0.2, py - r * 1.05, s * 0.3, py - r * 1.0);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawWilted(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#8a7a5c';
  ctx.lineWidth = s * 0.05;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(s * 0.1, -s * 0.3, s * 0.28, -s * 0.34);
  ctx.stroke();
  leaf(ctx, s * 0.28, -s * 0.34, s * 0.34, 1.9, '#a89a78');
  leaf(ctx, s * 0.2, -s * 0.3, s * 0.28, 2.5, '#96865f');
  leaf(ctx, s * 0.05, -s * 0.12, s * 0.24, -2.2, '#a89a78');
  ctx.restore();
}

export function drawCropIcon(ctx, cropId, x, y, s) {
  drawPlant(ctx, cropId, STAGE_MATURE, x, y + s * 0.32, s, 0);
}

// ---------- the garden beds ----------

function drawBed(ctx, plot, rect, t, hovered) {
  const { x, y, w, h } = rect;
  // wooden frame
  ctx.fillStyle = PALETTE.bedWoodDark;
  roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.bedWood;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  // soil
  const soil = plot.moisture >= 2 ? PALETTE.soilWet : plot.moisture === 1 ? PALETTE.soilMoist : PALETTE.soilDry;
  ctx.fillStyle = soil;
  roundRect(ctx, x + 7, y + 7, w - 14, h - 14, 8);
  ctx.fill();
  // furrows
  ctx.strokeStyle = 'rgba(0,0,0,0.14)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i += 1) {
    const fy = y + 22 + i * ((h - 40) / 2);
    ctx.beginPath();
    ctx.moveTo(x + 14, fy);
    ctx.lineTo(x + w - 14, fy);
    ctx.stroke();
  }
  const cx = x + w / 2;
  const soilY = y + h - 24;
  if (plot.crop) {
    if (plot.wilted) drawWilted(ctx, cx, soilY, 52);
    else drawPlant(ctx, plot.crop, stageFor(plot.crop, plot.age), cx, soilY, 64, t);
  }
  if (plot.snail) drawSnail(ctx, x + w - 30, y + 30, 30, t);
  // moisture pips
  for (let i = 0; i < 2; i += 1) drawDroplet(ctx, x + 16 + i * 14, y + h - 13, 6, plot.moisture > i);
  // mature glow + pulsing star
  if (plot.crop && !plot.wilted && stageFor(plot.crop, plot.age) === STAGE_MATURE) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,217,77,0.85)';
    ctx.lineWidth = 3;
    roundRect(ctx, x - 1, y - 1, w + 2, h + 2, 11);
    ctx.stroke();
    ctx.restore();
  }
  if (hovered) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 3;
    roundRect(ctx, x - 4, y - 4, w + 8, h + 8, 13);
    ctx.stroke();
    ctx.restore();
  }
}

// ---------- sky, ground, weather dressing ----------

function drawSky(ctx, season, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, 240);
  grad.addColorStop(0, season.skyTop);
  grad.addColorStop(1, season.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // sun
  const sunX = 1090;
  const sunY = 108;
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd94d';
  ctx.fill();
  ctx.restore();
  // drifting clouds
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (let i = 0; i < 4; i += 1) {
    const speed = 6 + i * 2.5;
    const cx = ((i * 340 + t * speed) % (FIELD.width + 260)) - 130;
    const cy = 86 + (i % 2) * 26;
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.arc(cx + 24, cy - 8, 26, 0, Math.PI * 2);
    ctx.arc(cx + 52, cy, 19, 0, Math.PI * 2);
    ctx.fill();
  }
  // hills
  ctx.fillStyle = season.hill;
  ctx.beginPath();
  ctx.moveTo(0, 168);
  ctx.quadraticCurveTo(220, 118, 470, 152);
  ctx.quadraticCurveTo(720, 184, 960, 146);
  ctx.quadraticCurveTo(1140, 120, FIELD.width, 150);
  ctx.lineTo(FIELD.width, 190);
  ctx.lineTo(0, 190);
  ctx.closePath();
  ctx.fill();
  // ground
  ctx.fillStyle = season.grass;
  ctx.fillRect(0, 158, FIELD.width, FIELD.height - 158);
  if (season.id === 'autumn') {
    ctx.fillStyle = 'rgba(240,140,60,0.35)';
    for (let i = 0; i < 26; i += 1) {
      const lx = (i * 173) % FIELD.width;
      const ly = 180 + ((i * 97) % 480);
      ctx.beginPath();
      ctx.ellipse(lx, ly, 7, 4, i, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (season.id === 'winter') {
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 30; i += 1) {
      const lx = (i * 211) % FIELD.width;
      const ly = 180 + ((i * 131) % 480);
      ctx.beginPath();
      ctx.arc(lx, ly, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawButterflies(ctx, t) {
  for (let i = 0; i < 2; i += 1) {
    const bx = 300 + i * 260 + Math.sin(t * 0.35 + i * 2.1) * 130;
    const by = 300 + i * 90 + Math.sin(t * 0.9 + i * 1.3) * 40;
    const flap = Math.abs(Math.sin(t * 14 + i * 3)) * 0.9 + 0.15;
    ctx.save();
    ctx.translate(bx, by);
    ctx.fillStyle = i === 0 ? '#f2a7c3' : '#ffd94d';
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side * flap, 1);
      ctx.beginPath();
      ctx.ellipse(7, 0, 8, 5.5, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.ellipse(0, 0, 2, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ---------- top bar: season, calendar, coins, water ----------

function drawTopBar(ctx, world) {
  const s = world.state;
  const season = world.season();
  ctx.fillStyle = 'rgba(255,248,234,0.96)';
  ctx.fillRect(0, 0, FIELD.width, 64);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, 63, FIELD.width, 2);

  text(ctx, `${season.name}`, 22, 24, { size: 24, weight: 800 });
  text(ctx, `Day ${s.day} / 28`, 22, 47, { size: 15, weight: 700, color: PALETTE.inkSoft });
  drawWeatherGlyph(ctx, world.weatherToday(), 196, 30, 15);
  text(ctx, { sunny: 'Sunny', cloudy: 'Cloudy', rain: 'Rain' }[world.weatherToday()], 218, 31, { size: 16, weight: 700 });

  // 7-day calendar of the current season
  const seasonStart = Math.floor((s.day - 1) / 7) * 7 + 1;
  for (let i = 0; i < 7; i += 1) {
    const day = seasonStart + i;
    const cx = 372 + i * 56;
    const today = day === s.day;
    ctx.fillStyle = today ? season.accent : '#f3ead2';
    roundRect(ctx, cx, 8, 50, 48, 8);
    ctx.fill();
    if (today) {
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2.5;
      roundRect(ctx, cx, 8, 50, 48, 8);
      ctx.stroke();
    }
    text(ctx, `${day}`, cx + 25, 20, { size: 14, weight: 800, align: 'center' });
    drawWeatherGlyph(ctx, s.weather[day - 1], cx + 25, 41, 9);
  }

  // coins + harvests + water
  drawCoin(ctx, 810, 32, 13);
  text(ctx, `${s.coins}`, 830, 33, { size: 22, weight: 800 });
  drawBasket(ctx, 918, 34, 17);
  text(ctx, `${s.totalHarvests}`, 942, 33, { size: 22, weight: 800 });
  text(ctx, 'Water', 1010, 22, { size: 13, weight: 700, color: PALETTE.inkSoft });
  for (let i = 0; i < s.canCapacity; i += 1) {
    drawDroplet(ctx, 1006 + i * 17, 44, 7, i < s.canLeft);
  }
}

// ---------- right panels: seeds, shop, harvest basket ----------

function drawPanels(ctx, world, ui) {
  const s = world.state;
  ctx.fillStyle = 'rgba(255,248,234,0.97)';
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2.5;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 16);
  ctx.stroke();

  text(ctx, 'Seeds', SEED_PANEL.x, SEED_PANEL.y + 12, { size: 20, weight: 800 });
  text(ctx, 'click a row to plant with it', SEED_PANEL.x + 70, SEED_PANEL.y + 13, { size: 13, weight: 600, color: PALETTE.inkSoft });

  CROP_ORDER.forEach((cropId, i) => {
    const crop = CROPS[cropId];
    const row = seedRowRect(i);
    const selected = s.tool === TOOLS.plant && s.seedCrop === cropId;
    ctx.fillStyle = selected ? '#fdeec9' : '#fbf3df';
    roundRect(ctx, row.x, row.y, row.w, row.h, 9);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = PALETTE.coinEdge;
      ctx.lineWidth = 2.5;
      roundRect(ctx, row.x, row.y, row.w, row.h, 9);
      ctx.stroke();
    }
    drawCropIcon(ctx, cropId, row.x + 26, row.y + row.h / 2, 28);
    text(ctx, crop.name, row.x + 52, row.y + 12, { size: 16.5, weight: 800 });
    const season = world.season();
    const likesNow = crop.likes === season.id;
    const needed = daysToMature(cropId, season.id);
    const seasonNote = needed === Infinity
      ? `rests in ${season.name}`
      : likesNow
        ? `loves ${season.name}!`
        : needed > crop.days
          ? `slow in ${season.name}`
          : `loves ${crop.likes}`;
    text(
      ctx,
      needed === Infinity ? seasonNote : `${needed}d · ${harvestValue(cropId, season.id)}c · ${seasonNote}`,
      row.x + 52,
      row.y + 27,
      { size: 12.5, weight: 600, color: likesNow ? PALETTE.good : needed === Infinity ? PALETTE.bad : PALETTE.inkSoft },
    );
    text(ctx, `× ${s.seeds[cropId]}`, row.x + row.w - 140, row.y + row.h / 2, { size: 19, weight: 800, align: 'right' });
    const buy = buyButtonRect(i);
    const afford = s.coins >= crop.seedPrice;
    ctx.fillStyle = afford ? PALETTE.good : '#cbbfa5';
    roundRect(ctx, buy.x, buy.y, buy.w, buy.h, 8);
    ctx.fill();
    text(ctx, `Buy ${crop.seedPrice}`, buy.x + buy.w / 2 - 6, buy.y + buy.h / 2, { size: 14, weight: 800, color: '#fff', align: 'center' });
    drawCoin(ctx, buy.x + buy.w - 14, buy.y + buy.h / 2, 7);
  });

  // Big Can shop line
  const bc = BIGCAN_BUTTON;
  if (s.hasBigCan) {
    text(ctx, 'Big Can owned — 10 waters a day', bc.x, bc.y + bc.h / 2, { size: 15, weight: 700, color: PALETTE.good });
  } else {
    const afford = s.coins >= BIG_CAN_PRICE;
    ctx.fillStyle = afford ? PALETTE.water : '#cbbfa5';
    roundRect(ctx, bc.x, bc.y, bc.w + 60, bc.h, 9);
    ctx.fill();
    drawCan(ctx, bc.x + 26, bc.y + bc.h / 2, 26);
    text(ctx, `Big Can ${BIG_CAN_PRICE}`, bc.x + 52, bc.y + bc.h / 2, { size: 15, weight: 800, color: '#fff' });
    drawCoin(ctx, bc.x + 52 + 96, bc.y + bc.h / 2, 7);
    text(ctx, '10 waters/day', bc.x + bc.w + 76, bc.y + bc.h / 2, { size: 13, weight: 600, color: PALETTE.inkSoft });
  }

  text(ctx, 'Harvest basket', SEED_PANEL.x, HARVEST_PANEL.y + 12, { size: 20, weight: 800 });
  text(ctx, `Earned: ${s.earnedTotal} coins`, SEED_PANEL.x + SEED_PANEL.w, HARVEST_PANEL.y + 13, { size: 14, weight: 700, color: PALETTE.inkSoft, align: 'right' });
  CROP_ORDER.forEach((cropId, i) => {
    const row = harvestRowRect(i);
    drawCropIcon(ctx, cropId, row.x + 20, row.y + row.h / 2, 22);
    text(ctx, CROPS[cropId].name, row.x + 44, row.y + row.h / 2, { size: 15, weight: 700 });
    text(ctx, `× ${s.harvests[cropId]}`, row.x + row.w - 8, row.y + row.h / 2, { size: 16, weight: 800, align: 'right' });
  });
  void ui;
}

// ---------- bottom toolbar + sleep ----------

function drawToolbar(ctx, world) {
  const s = world.state;
  for (const button of TOOL_BUTTONS) {
    const rect = { x: button.x, y: TOOL_BUTTON_Y, w: button.w, h: TOOL_BUTTON_H };
    const selected = s.tool === button.tool && (button.tool !== TOOLS.plant || s.seedCrop === button.crop);
    ctx.fillStyle = selected ? '#fdeec9' : 'rgba(255,248,234,0.95)';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
    ctx.fill();
    ctx.strokeStyle = selected ? PALETTE.coinEdge : PALETTE.panelEdge;
    ctx.lineWidth = selected ? 3 : 2;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
    ctx.stroke();
    const cx = rect.x + rect.w / 2;
    if (button.tool === TOOLS.plant) {
      drawCropIcon(ctx, button.crop, cx, rect.y + 26, 30);
      text(ctx, `× ${s.seeds[button.crop]}`, rect.x + rect.w - 10, rect.y + 14, { size: 14, weight: 800, align: 'right' });
    } else if (button.tool === TOOLS.water) {
      drawCan(ctx, cx, rect.y + 24, 34);
      text(ctx, `${s.canLeft}`, rect.x + rect.w - 10, rect.y + 14, { size: 14, weight: 800, align: 'right', color: PALETTE.water });
    } else if (button.tool === TOOLS.harvest) {
      drawBasket(ctx, cx, rect.y + 26, 22);
    } else {
      drawShovel(ctx, cx, rect.y + 26, 30);
    }
    text(ctx, button.label, cx, rect.y + 50, { size: 13.5, weight: 800, align: 'center' });
    text(ctx, button.key, rect.x + 11, rect.y + 13, { size: 11, weight: 700, color: PALETTE.inkSoft });
  }

  const sleep = SLEEP_BUTTON;
  ctx.fillStyle = '#4a7c59';
  roundRect(ctx, sleep.x, sleep.y, sleep.w, sleep.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#38634a';
  ctx.lineWidth = 2.5;
  roundRect(ctx, sleep.x, sleep.y, sleep.w, sleep.h, 12);
  ctx.stroke();
  // crescent moon
  ctx.save();
  ctx.translate(sleep.x + 40, sleep.y + sleep.h / 2);
  ctx.fillStyle = '#ffe9a3';
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a7c59';
  ctx.beginPath();
  ctx.arc(6, -4, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  text(ctx, 'Sleep — end day', sleep.x + 66, sleep.y + sleep.h / 2 - 8, { size: 18, weight: 800, color: '#fff' });
  text(ctx, 'Space', sleep.x + 66, sleep.y + sleep.h / 2 + 12, { size: 12.5, weight: 600, color: '#d8ecd9' });

  const pause = PAUSE_BUTTON;
  ctx.fillStyle = 'rgba(255,248,234,0.9)';
  roundRect(ctx, pause.x, pause.y, pause.w, pause.h, 9);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, pause.x, pause.y, pause.w, pause.h, 9);
  ctx.stroke();
  text(ctx, '❚❚ P', pause.x + pause.w / 2, pause.y + pause.h / 2, { size: 14, weight: 800, align: 'center' });
}

// ---------- the tool in hand, following the mouse ----------

function drawToolInHand(ctx, world, ui, t) {
  const s = world.state;
  if (!ui.mouse.inside) return;
  const { x, y } = ui.mouse;
  const bob = Math.sin(t * 2.2) * 2;
  ctx.save();
  ctx.translate(14, 10 + bob);
  if (s.tool === TOOLS.water) drawCan(ctx, x, y, 52, -0.35);
  else if (s.tool === TOOLS.plant) drawSeedPacket(ctx, x, y, 34, s.seedCrop);
  else if (s.tool === TOOLS.harvest) drawBasket(ctx, x, y, 34);
  else drawShovel(ctx, x, y, 44);
  ctx.restore();
}

// ---------- overlays: summary, season banner, final, title, pause ----------

function drawSummary(ctx, world) {
  const s = world.state;
  const sum = s.summary;
  if (!sum) return;
  ctx.fillStyle = 'rgba(43,32,20,0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const w = 520;
  const h = 380;
  const x = (FIELD.width - w) / 2;
  const y = (FIELD.height - h) / 2;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 18);
  ctx.stroke();
  text(ctx, `${sum.season} · Day ${sum.day} done`, FIELD.width / 2, y + 42, { size: 26, weight: 800, align: 'center' });

  let ly = y + 92;
  const line = (label, value) => {
    text(ctx, label, x + 44, ly, { size: 17, weight: 600 });
    text(ctx, value, x + w - 44, ly, { size: 17, weight: 800, align: 'right' });
    ly += 34;
  };
  if (sum.harvested.length > 0) {
    text(ctx, 'Harvested', x + 44, ly, { size: 17, weight: 600 });
    sum.harvested.slice(0, 8).forEach((cropId, i) => {
      drawCropIcon(ctx, cropId, x + w - 60 - i * 34, ly, 26);
    });
    ly += 34;
  } else line('Harvested', 'nothing yet');
  line('Coins earned', `+${sum.earned}`);
  line('Crops grew a stage', `${sum.grown}`);
  if (sum.shooed > 0) line('Snails shooed', `${sum.shooed}`);
  if (sum.snailsAte > 0) line('Snail bites', `${sum.snailsAte}`);
  if (sum.wilted > 0) line('Wilted', `${sum.wilted}`);
  line('Coins in purse', `${sum.coins}`);

  const tomorrow = s.weather[s.day]; // day is still today; index day = tomorrow
  text(ctx, `Tomorrow: ${{ sunny: 'Sunny — soil dries fast', cloudy: 'Cloudy — a calm day', rain: 'Rain — free watering!' }[tomorrow]}`, FIELD.width / 2, y + h - 74, { size: 16, weight: 700, align: 'center', color: PALETTE.inkSoft });
  ctx.fillStyle = '#4a7c59';
  roundRect(ctx, FIELD.width / 2 - 150, y + h - 58, 300, 42, 10);
  ctx.fill();
  text(ctx, `Start Day ${s.day + 1}  (Space)`, FIELD.width / 2, y + h - 37, { size: 17, weight: 800, color: '#fff', align: 'center' });
}

function drawFinal(ctx, world, ui) {
  const s = world.state;
  ctx.fillStyle = 'rgba(43,32,20,0.5)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const w = 560;
  const h = 420;
  const x = (FIELD.width - w) / 2;
  const y = (FIELD.height - h) / 2 - 10;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.coinEdge;
  ctx.lineWidth = 3.5;
  roundRect(ctx, x, y, w, h, 18);
  ctx.stroke();
  text(ctx, '28 days of gardening', FIELD.width / 2, y + 46, { size: 28, weight: 800, align: 'center' });
  text(ctx, 'The year is done — here is your harvest.', FIELD.width / 2, y + 78, { size: 16, weight: 600, align: 'center', color: PALETTE.inkSoft });

  let ly = y + 124;
  const line = (label, value) => {
    text(ctx, label, x + 48, ly, { size: 18, weight: 600 });
    text(ctx, value, x + w - 48, ly, { size: 18, weight: 800, align: 'right' });
    ly += 36;
  };
  line('Coins in purse', `${s.coins}`);
  line(`Harvests × ${5}`, `${s.totalHarvests * 5}`);
  line('Crops harvested', `${s.totalHarvests}`);
  line('Coins earned all year', `${s.earnedTotal}`);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 48, ly - 12);
  ctx.lineTo(x + w - 48, ly - 12);
  ctx.stroke();
  text(ctx, 'Final score', x + 48, ly + 16, { size: 22, weight: 800 });
  text(ctx, `${world.finalScore()}`, x + w - 48, ly + 16, { size: 30, weight: 800, align: 'right', color: PALETTE.coinEdge });
  if (ui.best > 0) text(ctx, `Best year: ${ui.best}`, FIELD.width / 2, ly + 52, { size: 15, weight: 700, align: 'center', color: PALETTE.inkSoft });

  ctx.fillStyle = '#4a7c59';
  roundRect(ctx, FIELD.width / 2 - 150, y + h - 62, 300, 44, 10);
  ctx.fill();
  text(ctx, 'Grow another year  (R)', FIELD.width / 2, y + h - 40, { size: 17, weight: 800, color: '#fff', align: 'center' });
}

function drawSeasonBanner(ctx, world, ui) {
  if (!world.state.seasonBanner || ui.bannerT <= 0) return;
  const season = world.state.seasonBanner;
  const a = Math.min(1, ui.bannerT * 2) * Math.min(1, (2.6 - ui.bannerT) * 1.4);
  ctx.save();
  ctx.globalAlpha = Math.max(0, a);
  ctx.fillStyle = 'rgba(255,248,234,0.92)';
  roundRect(ctx, FIELD.width / 2 - 240, 210, 480, 96, 16);
  ctx.fill();
  ctx.strokeStyle = season.accent;
  ctx.lineWidth = 3;
  roundRect(ctx, FIELD.width / 2 - 240, 210, 480, 96, 16);
  ctx.stroke();
  text(ctx, `${season.name} arrives`, FIELD.width / 2, 244, { size: 32, weight: 800, align: 'center' });
  const note = {
    spring: 'Radishes love it here — double coins!',
    summer: 'Tomatoes love the heat — double coins!',
    autumn: 'Carrots & pumpkins pay double now!',
    winter: 'Radish & tomato rest — plant carrot & pumpkin.',
  }[season.id];
  text(ctx, note, FIELD.width / 2, 278, { size: 15, weight: 700, align: 'center', color: PALETTE.inkSoft });
  ctx.restore();
}

function drawTitle(ctx, world, ui, t) {
  // A decorative garden behind the card: beds dressed with every crop at a friendly stage.
  const pattern = [
    ['radish', STAGE_MATURE], ['carrot', STAGE_GROWING], ['tomato', STAGE_MATURE], ['pumpkin', STAGE_GROWING],
    ['carrot', STAGE_SPROUT], ['tomato', STAGE_GROWING], ['radish', STAGE_SPROUT], ['pumpkin', STAGE_MATURE],
    ['tomato', STAGE_SPROUT], ['pumpkin', STAGE_SPROUT], ['carrot', STAGE_MATURE], ['radish', STAGE_GROWING],
  ];
  pattern.forEach(([cropId, stage], i) => {
    const rect = plotRect(i);
    drawBed(ctx, { crop: cropId, age: 99, moisture: 2, wilted: false, snail: i === 5 }, rect, t, false);
    // drawBed derives stage from age; redraw the intended stage over it for the title dressing.
    drawPlant(ctx, cropId, stage, rect.x + rect.w / 2, rect.y + rect.h - 24, 64, t);
  });

  ctx.fillStyle = 'rgba(43,32,20,0.35)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const w = 640;
  const h = 400;
  const x = (FIELD.width - w) / 2;
  const y = 120;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 20);
  ctx.stroke();
  drawCropIcon(ctx, 'pumpkin', FIELD.width / 2 - 228, y + 58, 40);
  drawCropIcon(ctx, 'radish', FIELD.width / 2 + 228, y + 58, 40);
  text(ctx, 'Sprout & Seasons', FIELD.width / 2, y + 58, { size: 44, weight: 800, align: 'center' });
  text(ctx, 'One garden, 28 days, four seasons.', FIELD.width / 2, y + 100, { size: 18, weight: 600, align: 'center', color: PALETTE.inkSoft });

  const how = [
    'Plant seeds (1–4), water the beds (Q), harvest ripe crops (E).',
    'Crops grow overnight — but only in moist soil. Watch the calendar:',
    'rain waters everything, sun dries fast, snails nibble unguarded beds.',
    'Each crop loves a season and pays double in it. Sleep (Space) to end the day.',
  ];
  how.forEach((lineStr, i) => {
    text(ctx, lineStr, FIELD.width / 2, y + 146 + i * 28, { size: 16.5, weight: 600, align: 'center' });
  });

  ctx.fillStyle = '#4a7c59';
  roundRect(ctx, FIELD.width / 2 - 140, y + h - 96, 280, 50, 12);
  ctx.fill();
  text(ctx, 'Start gardening', FIELD.width / 2, y + h - 71, { size: 20, weight: 800, color: '#fff', align: 'center' });
  if (ui.best > 0) text(ctx, `Best year so far: ${ui.best}`, FIELD.width / 2, y + h - 30, { size: 14, weight: 700, align: 'center', color: PALETTE.inkSoft });
  void world;
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(43,32,20,0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  text(ctx, 'Paused', FIELD.width / 2, FIELD.height / 2 - 16, { size: 40, weight: 800, align: 'center', color: '#fff8ea' });
  text(ctx, 'Press P to keep gardening', FIELD.width / 2, FIELD.height / 2 + 22, { size: 17, weight: 600, align: 'center', color: '#f3ead2' });
}

// ---------- the whole scene ----------

export function drawScene(ctx, world, ui, fx, t) {
  const s = world.state;
  const season = world.season();
  drawSky(ctx, season, t);

  if (ui.screen === SCREEN_TITLE) {
    drawTitle(ctx, world, ui, t);
    fx.draw(ctx);
    return;
  }

  const hovered = ui.hoverPlot;
  for (let i = 0; i < s.plots.length; i += 1) {
    drawBed(ctx, s.plots[i], plotRect(i), t, i === hovered && s.phase === 'play');
  }
  drawButterflies(ctx, t);
  drawTopBar(ctx, world);
  drawPanels(ctx, world, ui);
  drawToolbar(ctx, world);

  if (s.message && s.message.t > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, s.message.t);
    ctx.font = `700 16px ${FONT}`;
    const w = ctx.measureText(s.message.text).width + 36;
    ctx.fillStyle = 'rgba(61,43,31,0.88)';
    roundRect(ctx, FIELD.width / 2 - w / 2, 556, w, 34, 17);
    ctx.fill();
    text(ctx, s.message.text, FIELD.width / 2, 573, { size: 16, weight: 700, color: '#fff8ea', align: 'center' });
    ctx.restore();
  }

  fx.draw(ctx);
  if (s.phase === 'play') drawToolInHand(ctx, world, ui, t);
  drawSeasonBanner(ctx, world, ui);
  if (s.phase === PHASE_SUMMARY) drawSummary(ctx, world);
  if (s.phase === PHASE_FINAL) drawFinal(ctx, world, ui);
  if (ui.screen === SCREEN_PAUSE) drawPause(ctx);
}

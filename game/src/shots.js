// The screenshot scenes behind ?shot=cover|spring|harvest|final. Each one plays the real rules
// forward from a fresh world with a gardener autopilot (shoo snails, harvest ripe beds, water
// the dry ones, plant on a stagger so ages differ), so every frame is a garden a player could
// really have grown — and the same seed always grows the same frame.

import { CROP_ORDER, CROPS, DAYS_TOTAL, TOOLS, plotRect } from './config.js';
import { growthRate, harvestValue, isMature, seasonOf } from './crops.js';
import { PHASE_FINAL, PHASE_PLAY } from './world.js';
import { SCREEN_PLAY } from './render.js';

// What a crop is worth per day of bed time if planted today: liked-season bonus at maturity,
// seed cost paid back, hated-season stalls, and whether it can still finish before Day 28.
function cropScore(world, cropId) {
  const s = world.state;
  const crop = CROPS[cropId];
  const rate = growthRate(cropId, world.season().id);
  if (rate === 0) return -1;
  const effectiveDays = Math.ceil(crop.days / rate);
  if (s.day + effectiveDays > DAYS_TOTAL + 1) return -1;
  const maturitySeason = seasonOf(Math.min(DAYS_TOTAL, s.day + effectiveDays)).id;
  return (harvestValue(cropId, maturitySeason) - crop.seedPrice) / effectiveDays;
}

// Crops ranked best-first for planting today. A crop already filling many beds ranks lower,
// so the garden mixes schedules instead of marching in lockstep.
function rankedCrops(world) {
  const s = world.state;
  const growing = {};
  for (const plot of s.plots) if (plot.crop) growing[plot.crop] = (growing[plot.crop] ?? 0) + 1;
  const ranked = CROP_ORDER
    .map((cropId) => ({ cropId, score: cropScore(world, cropId) - 1.2 * (growing[cropId] ?? 0), growing: growing[cropId] ?? 0 }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);
  // Cap any one crop at three beds while alternatives exist, so schedules stay mixed.
  const capped = ranked.filter((entry) => entry.growing < 3);
  return (capped.length > 0 ? capped : ranked).map((entry) => entry.cropId);
}

function bestCrop(world) {
  return rankedCrops(world)[0] ?? null;
}

function shooSnails(world) {
  const s = world.state;
  world.selectTool(TOOLS.water);
  s.plots.forEach((plot, i) => {
    if (plot.snail) world.clickPlot(i);
  });
}

function harvestRipe(world, keepStanding = 0) {
  const s = world.state;
  world.selectTool(TOOLS.harvest);
  const ripe = s.plots
    .map((plot, i) => (plot.crop && !plot.wilted && isMature(plot.crop, plot.age) ? i : -1))
    .filter((i) => i >= 0);
  // Keep the most photogenic ripe beds standing for the camera: pumpkins first, then tomatoes.
  const keepOrder = { pumpkin: 0, tomato: 1, carrot: 2, radish: 3 };
  const sorted = [...ripe].sort((a, b) => keepOrder[s.plots[a].crop] - keepOrder[s.plots[b].crop]);
  const keep = new Set(sorted.slice(0, keepStanding));
  for (const i of ripe) if (!keep.has(i)) world.clickPlot(i);
}

function waterBeds(world, reserve = 0) {
  const s = world.state;
  world.selectTool(TOOLS.water);
  const planted = s.plots
    .map((plot, i) => (plot.crop && !plot.wilted ? i : -1))
    .filter((i) => i >= 0)
    .sort((a, b) => s.plots[a].moisture - s.plots[b].moisture);
  for (const target of [1, 2]) {
    for (const i of planted) {
      if (s.canLeft <= reserve) return;
      if (s.plots[i].moisture < target) world.clickPlot(i);
    }
  }
}

function plantBeds(world, limit) {
  const s = world.state;
  // Clear wilted beds first so they can be replanted.
  world.selectTool(TOOLS.shovel);
  s.plots.forEach((plot, i) => {
    if (plot.wilted) world.clickPlot(i);
  });
  let planted = 0;
  for (let i = 0; i < s.plots.length && planted < limit; i += 1) {
    if (s.plots[i].crop) continue;
    // Best-ranked crop we can actually sow: seed in hand, or affordable at the shop.
    const cropId = rankedCrops(world).find((id) => s.seeds[id] > 0 || s.coins >= CROPS[id].seedPrice);
    if (!cropId) return;
    if (s.seeds[cropId] <= 0) world.buySeed(cropId);
    world.selectTool(TOOLS.plant, cropId);
    world.clickPlot(i);
    planted += 1;
  }
}

function shop(world) {
  const s = world.state;
  if (!s.hasBigCan && s.coins >= 70) world.buyCan();
  // Keep at least one seed of every plantable crop in the drawer while the purse allows.
  for (const cropId of CROP_ORDER) {
    if (cropScore(world, cropId) > 0 && s.seeds[cropId] < 1 && s.coins > CROPS[cropId].seedPrice + 12) {
      world.buySeed(cropId);
    }
  }
  const cropId = bestCrop(world);
  if (cropId && s.seeds[cropId] < 2 && s.coins > CROPS[cropId].seedPrice + 10) world.buySeed(cropId);
}

function playDay(world, { plantLimit = 2, keepStanding = 0 } = {}) {
  shooSnails(world);
  harvestRipe(world, keepStanding);
  plantBeds(world, plantLimit);
  waterBeds(world);
  shop(world);
}

function runToDay(world, targetDay) {
  const s = world.state;
  while (s.day < targetDay && s.phase === PHASE_PLAY) {
    const empty = s.plots.filter((p) => !p.crop).length;
    // Fill the garden fast at first, then keep a two-a-day stagger so ages stay mixed.
    playDay(world, { plantLimit: s.day === 1 ? 5 : empty > 5 ? 3 : 2 });
    world.endDay();
    if (s.phase !== PHASE_FINAL) world.advanceDay();
  }
}

function bedCentre(index) {
  const r = plotRect(index);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

function findBed(world, predicate) {
  const s = world.state;
  for (let i = 0; i < s.plots.length; i += 1) if (predicate(s.plots[i], i)) return i;
  return -1;
}

function stageCover(world) {
  runToDay(world, 12);
  const s = world.state;
  shooSnails(world);
  harvestRipe(world, 2); // two ripe beds stay standing for the camera
  plantBeds(world, 2); // fresh seed mounds for stage 0
  waterBeds(world, 2);
  shop(world);
  // The can in hand, mid-pour over a growing bed.
  let target = findBed(world, (p) => p.crop === 'tomato' && !isMature(p.crop, p.age));
  if (target < 0) target = findBed(world, (p) => p.crop && !isMature(p.crop, p.age));
  if (target < 0) target = 5;
  world.selectTool(TOOLS.water);
  const c = bedCentre(target);
  const bursts = [{ kind: 'droplets', x: c.x - 56, y: c.y + 2 }];
  s.plots.forEach((plot, i) => {
    if (plot.crop && isMature(plot.crop, plot.age)) {
      const p = bedCentre(i);
      bursts.push({ kind: 'sparkles', x: p.x, y: p.y - 14 });
    }
  });
  return { screen: SCREEN_PLAY, mouse: { x: c.x - 26, y: c.y - 30 }, bursts, best: 0 };
}

function stageSpring(world) {
  runToDay(world, 3);
  const s = world.state;
  harvestRipe(world, 1); // one ripe radish stays; the rest become coins and fresh mounds
  plantBeds(world, 3);
  waterBeds(world);
  let target = findBed(world, (p) => p.crop && p.age > 0 && !isMature(p.crop, p.age));
  if (target < 0) target = findBed(world, (p) => p.crop);
  if (target < 0) target = 1;
  world.selectTool(TOOLS.water);
  const c = bedCentre(target);
  void s;
  return { screen: SCREEN_PLAY, mouse: { x: c.x - 26, y: c.y - 30 }, bursts: [{ kind: 'droplets', x: c.x - 56, y: c.y + 2 }], best: 0 };
}

function stageHarvest(world) {
  runToDay(world, 19);
  const s = world.state;
  shooSnails(world);
  harvestRipe(world, 4); // pumpkins and tomatoes stay ripe for the camera
  plantBeds(world, 4); // refill the harvested beds so the garden stays lush
  waterBeds(world, 2);
  shop(world);
  let target = findBed(world, (p) => p.crop === 'pumpkin' && isMature(p.crop, p.age));
  if (target < 0) target = findBed(world, (p) => p.crop && isMature(p.crop, p.age));
  if (target < 0) target = 6;
  world.selectTool(TOOLS.harvest);
  const c = bedCentre(target);
  const bursts = [{ kind: 'leaves', x: c.x, y: c.y - 10 }];
  s.plots.forEach((plot, i) => {
    if (plot.crop && isMature(plot.crop, plot.age) && i !== target) {
      const p = bedCentre(i);
      bursts.push({ kind: 'sparkles', x: p.x, y: p.y - 14 });
    }
  });
  return { screen: SCREEN_PLAY, mouse: { x: c.x - 20, y: c.y - 24 }, bursts, best: 0 };
}

function stageFinal(world) {
  const s = world.state;
  while (s.phase === PHASE_PLAY) {
    playDay(world, { plantLimit: s.day === 1 ? 4 : 2 });
    world.endDay();
    if (s.phase !== PHASE_FINAL) world.advanceDay();
  }
  return { screen: SCREEN_PLAY, mouse: { x: 640, y: 640 }, bursts: [], best: world.finalScore() };
}

export function stageShot(name, world, seed) {
  world.reset(seed);
  if (name === 'spring') return stageSpring(world);
  if (name === 'harvest') return stageHarvest(world);
  if (name === 'final') return stageFinal(world);
  return stageCover(world);
}

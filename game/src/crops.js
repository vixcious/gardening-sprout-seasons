// Crop rules: how a crop's age maps to its growth stage, what a season does to it, and what a
// harvest pays. Pure functions over the table in config.js — world.js applies them at day end.

import { CROPS, SEASONS } from './config.js';

export const STAGE_SEED = 0;
export const STAGE_SPROUT = 1;
export const STAGE_GROWING = 2;
export const STAGE_MATURE = 3;

// Age (in days of growth) -> visible stage. Age 0 is the seed mound; the last day lands on
// mature; the days between spread over sprout and growing so every crop shows all four stages.
export function stageFor(cropId, age) {
  const crop = CROPS[cropId];
  if (age <= 0) return STAGE_SEED;
  if (age >= crop.days) return STAGE_MATURE;
  if (crop.days <= 1) return STAGE_MATURE;
  return 1 + Math.floor(((age - 1) * 2) / Math.max(1, crop.days - 1));
}

export function isMature(cropId, age) {
  return stageFor(cropId, age) === STAGE_MATURE;
}

// How much a crop grows in a season: 0 in a hated season, half speed in its slow season, else 1.
export function growthRate(cropId, seasonId) {
  const crop = CROPS[cropId];
  if (crop.hates === seasonId) return 0;
  if (crop.slowIn === seasonId) return 0.5;
  return 1;
}

// Coins a harvest pays: double in the crop's liked season.
export function harvestValue(cropId, seasonId) {
  const crop = CROPS[cropId];
  return crop.likes === seasonId ? crop.coins * 2 : crop.coins;
}

// Days a crop planted today needs in this season (Infinity when it rests all season).
export function daysToMature(cropId, seasonId) {
  const rate = growthRate(cropId, seasonId);
  if (rate === 0) return Infinity;
  return Math.ceil(CROPS[cropId].days / rate);
}

export function seasonOf(day) {
  const index = Math.min(SEASONS.length - 1, Math.floor((day - 1) / 7));
  return SEASONS[index];
}

// The age a snail leaves behind after eating one stage: back to the start of the previous stage.
export function ageAfterSnailBite(cropId, age) {
  const crop = CROPS[cropId];
  const stage = stageFor(cropId, age);
  if (stage === STAGE_SEED) return 0;
  // Walk down to the first age of the stage below.
  let a = age;
  while (a > 0 && stageFor(cropId, a) >= stage) a -= 0.5;
  return Math.max(0, a);
}

// The garden's rules and state: 28 days across four seasons, 12 beds, seeds, water, snails and
// coins. Actions return through an event queue so main.js can answer with particles and sound.
// Everything random draws from one seeded rng, so a seed always grows the same garden.

import {
  BIG_CAN_CAPACITY, BIG_CAN_PRICE, CAN_CAPACITY, CROP_ORDER, CROPS, DAYS_TOTAL, GRID,
  HARVEST_BONUS, SNAILS_FROM_DAY, START_COINS, START_SEEDS, TOOLS,
} from './config.js';
import { ageAfterSnailBite, growthRate, harvestValue, isMature, seasonOf, stageFor } from './crops.js';
import { makeRng, rngInt } from './random.js';

export const PHASE_PLAY = 'play';
export const PHASE_SUMMARY = 'summary';
export const PHASE_FINAL = 'final';

function emptyPlot() {
  return { crop: null, age: 0, moisture: 0, dryDays: 0, wilted: false, snail: false };
}

function makeWeather(rng) {
  const days = [];
  for (let d = 0; d < DAYS_TOTAL; d += 1) {
    const roll = rng();
    days.push(roll < 0.4 ? 'sunny' : roll < 0.75 ? 'cloudy' : 'rain');
  }
  return days;
}

export function createWorld(seed) {
  const world = {
    state: null,
    events: [],
    reset,
    selectTool,
    clickPlot,
    buySeed,
    buyCan,
    endDay,
    advanceDay,
    takeEvents,
    weatherToday,
    season,
    finalScore,
  };

  function reset(newSeed) {
    const rng = makeRng(newSeed);
    world.state = {
      seed: newSeed,
      rng,
      day: 1,
      phase: PHASE_PLAY,
      weather: makeWeather(rng),
      coins: START_COINS,
      seeds: { ...START_SEEDS },
      harvests: { radish: 0, carrot: 0, tomato: 0, pumpkin: 0 },
      totalHarvests: 0,
      earnedTotal: 0,
      canLeft: CAN_CAPACITY,
      canCapacity: CAN_CAPACITY,
      hasBigCan: false,
      plots: Array.from({ length: GRID.cols * GRID.rows }, emptyPlot),
      tool: TOOLS.plant,
      seedCrop: 'radish',
      message: null,
      summary: null,
      seasonBanner: null,
      dayStats: freshDayStats(),
      stats: { planted: 0, watered: 0, shooed: 0, snailsAte: 0, wilted: 0 },
    };
    world.events.length = 0;
    morning();
  }

  function freshDayStats() {
    return { harvested: [], earned: 0, grown: 0, wilted: 0, snailsAte: 0, shooed: 0 };
  }

  function emit(event) {
    world.events.push(event);
  }

  function say(text) {
    world.state.message = { text, t: 2.4 };
  }

  function weatherToday() {
    return world.state.weather[world.state.day - 1];
  }

  function season() {
    return seasonOf(world.state.day);
  }

  function finalScore() {
    const s = world.state;
    return s.coins + s.totalHarvests * HARVEST_BONUS;
  }

  // Morning: the can refills at the well, rain soaks every bed, snails wander in from day 4.
  function morning() {
    const s = world.state;
    s.canLeft = s.canCapacity;
    if (weatherToday() === 'rain') {
      for (const plot of s.plots) plot.moisture = 2;
      emit({ type: 'rain' });
    }
    if (s.day >= SNAILS_FROM_DAY) {
      const candidates = s.plots
        .map((plot, i) => (plot.crop && !plot.wilted && !plot.snail ? i : -1))
        .filter((i) => i >= 0);
      const count = Math.min(candidates.length, 1 + rngInt(s.rng, 2));
      for (let n = 0; n < count; n += 1) {
        const pick = candidates.splice(rngInt(s.rng, candidates.length), 1)[0];
        s.plots[pick].snail = true;
        emit({ type: 'snail', plot: pick });
      }
    }
  }

  function selectTool(tool, crop) {
    const s = world.state;
    s.tool = tool;
    if (crop) s.seedCrop = crop;
    emit({ type: 'tool' });
  }

  function clickPlot(index) {
    const s = world.state;
    if (s.phase !== PHASE_PLAY) return;
    const plot = s.plots[index];

    // A click on a snail always shoos it first, whatever is in hand.
    if (plot.snail) {
      plot.snail = false;
      s.stats.shooed += 1;
      s.dayStats.shooed += 1;
      emit({ type: 'shoo', plot: index });
      return;
    }

    if (s.tool === TOOLS.plant) {
      if (plot.crop) return say('That bed is taken — harvest or shovel it first.');
      if (s.seeds[s.seedCrop] <= 0) return say(`No ${CROPS[s.seedCrop].name} seeds left — buy some on the right.`);
      plot.crop = s.seedCrop;
      plot.age = 0;
      plot.dryDays = 0;
      plot.wilted = false;
      s.seeds[s.seedCrop] -= 1;
      s.stats.planted += 1;
      emit({ type: 'plant', plot: index, crop: s.seedCrop });
      return;
    }

    if (s.tool === TOOLS.water) {
      if (plot.moisture >= 2) return say('That soil is soaked already.');
      if (s.canLeft <= 0) return say('The can is empty — sleep and it refills at the well.');
      plot.moisture += 1;
      plot.dryDays = 0;
      s.canLeft -= 1;
      s.stats.watered += 1;
      emit({ type: 'water', plot: index });
      return;
    }

    if (s.tool === TOOLS.harvest) {
      if (!plot.crop) return say('Nothing to harvest in that bed.');
      if (plot.wilted) return say('That crop wilted — clear it with the shovel.');
      if (!isMature(plot.crop, plot.age)) return say(`${CROPS[plot.crop].name} is not ripe yet.`);
      const value = harvestValue(plot.crop, season().id);
      s.coins += value;
      s.earnedTotal += value;
      s.harvests[plot.crop] += 1;
      s.totalHarvests += 1;
      s.dayStats.harvested.push(plot.crop);
      s.dayStats.earned += value;
      emit({ type: 'harvest', plot: index, crop: plot.crop, coins: value });
      plot.crop = null;
      plot.age = 0;
      plot.dryDays = 0;
      return;
    }

    if (s.tool === TOOLS.shovel) {
      if (!plot.crop) return say('That bed is already empty.');
      emit({ type: 'shovel', plot: index, crop: plot.crop });
      plot.crop = null;
      plot.age = 0;
      plot.dryDays = 0;
      plot.wilted = false;
    }
  }

  function buySeed(cropId) {
    const s = world.state;
    if (s.phase !== PHASE_PLAY) return;
    const price = CROPS[cropId].seedPrice;
    if (s.coins < price) return say(`A ${CROPS[cropId].name} seed costs ${price} coins.`);
    s.coins -= price;
    s.seeds[cropId] += 1;
    emit({ type: 'buy', crop: cropId });
  }

  function buyCan() {
    const s = world.state;
    if (s.phase !== PHASE_PLAY || s.hasBigCan) return;
    if (s.coins < BIG_CAN_PRICE) return say(`The Big Can costs ${BIG_CAN_PRICE} coins.`);
    s.coins -= BIG_CAN_PRICE;
    s.hasBigCan = true;
    s.canCapacity = BIG_CAN_CAPACITY;
    s.canLeft = BIG_CAN_CAPACITY;
    emit({ type: 'buy', can: true });
  }

  // Night: snails nibble, watered crops grow, dry crops wilt, the soil dries.
  function endDay() {
    const s = world.state;
    if (s.phase !== PHASE_PLAY) return;
    const seasonId = season().id;
    const dryStep = weatherToday() === 'sunny' ? 2 : 1;

    for (let i = 0; i < s.plots.length; i += 1) {
      const plot = s.plots[i];
      if (plot.crop && !plot.wilted) {
        if (plot.snail && !isMature(plot.crop, plot.age)) {
          plot.age = ageAfterSnailBite(plot.crop, plot.age);
          s.stats.snailsAte += 1;
          s.dayStats.snailsAte += 1;
          emit({ type: 'bite', plot: i });
        }
        if (plot.moisture >= 1) {
          const rate = growthRate(plot.crop, seasonId);
          if (rate > 0) {
            const before = stageFor(plot.crop, plot.age);
            plot.age += rate;
            if (stageFor(plot.crop, plot.age) > before) {
              s.dayStats.grown += 1;
              emit({ type: 'stageup', plot: i, crop: plot.crop });
            }
          }
          plot.dryDays = 0;
        } else if (!isMature(plot.crop, plot.age)) {
          plot.dryDays += 1;
          if (plot.dryDays >= 2) {
            plot.wilted = true;
            s.stats.wilted += 1;
            s.dayStats.wilted += 1;
            emit({ type: 'wilt', plot: i, crop: plot.crop });
          }
        }
      }
      plot.moisture = Math.max(0, plot.moisture - dryStep);
    }

    s.summary = {
      day: s.day,
      season: season().name,
      harvested: [...s.dayStats.harvested],
      earned: s.dayStats.earned,
      grown: s.dayStats.grown,
      wilted: s.dayStats.wilted,
      snailsAte: s.dayStats.snailsAte,
      shooed: s.dayStats.shooed,
      coins: s.coins,
    };
    s.phase = s.day >= DAYS_TOTAL ? PHASE_FINAL : PHASE_SUMMARY;
    emit({ type: 'dayend' });
  }

  function advanceDay() {
    const s = world.state;
    if (s.phase !== PHASE_SUMMARY) return;
    const before = season().id;
    s.day += 1;
    s.dayStats = freshDayStats();
    s.summary = null;
    s.phase = PHASE_PLAY;
    const after = season();
    s.seasonBanner = after.id !== before ? after : null;
    if (s.seasonBanner) emit({ type: 'season', season: after });
    morning();
  }

  function takeEvents() {
    const out = world.events.slice();
    world.events.length = 0;
    return out;
  }

  reset(seed);
  return world;
}

export { CROP_ORDER };

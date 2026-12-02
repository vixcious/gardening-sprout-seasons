// Sprout & Seasons — every number the game runs on, in one place: the field, the plot grid,
// the crop table, the seasons, prices and the keys. Layout rects live here too so render.js
// draws exactly the buttons input.js hit-tests.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const DAYS_TOTAL = 28;
export const DAYS_PER_SEASON = 7;

export const SEASONS = [
  { id: 'spring', name: 'Spring', skyTop: '#bfe8ff', skyBottom: '#fdf3d8', hill: '#9fd08a', grass: '#a8d98d', accent: '#f2a7c3' },
  { id: 'summer', name: 'Summer', skyTop: '#7ec8f7', skyBottom: '#e8f9ff', hill: '#7cc46a', grass: '#8fd07a', accent: '#ffd94d' },
  { id: 'autumn', name: 'Autumn', skyTop: '#a8d4f0', skyBottom: '#ffe9c9', hill: '#c9a35f', grass: '#cdb26e', accent: '#f08c3c' },
  { id: 'winter', name: 'Winter', skyTop: '#cfe4f5', skyBottom: '#f4f9ff', hill: '#dcebf5', grass: '#e8f2f8', accent: '#7fb2d9' },
];

// The 12 garden beds: 4 columns x 3 rows.
export const GRID = { cols: 4, rows: 3, x: 52, y: 168, plotW: 158, plotH: 116, gapX: 14, gapY: 14 };

export function plotRect(index) {
  const col = index % GRID.cols;
  const row = Math.floor(index / GRID.cols);
  return {
    x: GRID.x + col * (GRID.plotW + GRID.gapX),
    y: GRID.y + row * (GRID.plotH + GRID.gapY),
    w: GRID.plotW,
    h: GRID.plotH,
  };
}

// Crop table: days to mature, coins at harvest, seed price, and the seasons it loves/hates.
// A liked-season harvest pays double; in a hated season the crop does not grow that day
// (pumpkin in spring grows at half speed instead of stopping).
export const CROPS = {
  radish: { id: 'radish', name: 'Radish', days: 2, coins: 6, seedPrice: 3, likes: 'spring', hates: 'winter', slowIn: null },
  carrot: { id: 'carrot', name: 'Carrot', days: 3, coins: 12, seedPrice: 5, likes: 'autumn', hates: null, slowIn: null },
  tomato: { id: 'tomato', name: 'Tomato', days: 5, coins: 25, seedPrice: 8, likes: 'summer', hates: 'winter', slowIn: null },
  pumpkin: { id: 'pumpkin', name: 'Pumpkin', days: 7, coins: 45, seedPrice: 12, likes: 'autumn', hates: null, slowIn: 'spring' },
};
export const CROP_ORDER = ['radish', 'carrot', 'tomato', 'pumpkin'];

export const START_COINS = 30;
export const START_SEEDS = { radish: 4, carrot: 2, tomato: 0, pumpkin: 0 };
export const CAN_CAPACITY = 6;
export const BIG_CAN_CAPACITY = 10;
export const BIG_CAN_PRICE = 40;
export const HARVEST_BONUS = 5; // final-score points per harvested crop
export const SNAILS_FROM_DAY = 4;

// Weather ids: sunny dries the soil an extra step at day end; rain waters every bed in the morning.
export const WEATHER = {
  sunny: { id: 'sunny', name: 'Sunny' },
  cloudy: { id: 'cloudy', name: 'Cloudy' },
  rain: { id: 'rain', name: 'Rain' },
};

export const TOOLS = { plant: 'plant', water: 'water', harvest: 'harvest', shovel: 'shovel' };

// ---- Layout: the rects render.js draws and input.js tests ----

export const TOPBAR = { x: 0, y: 0, w: FIELD.width, h: 64 };
export const CALENDAR = { x: 372, y: 8, cellW: 52, cellH: 48, gap: 4 };
export const PANEL = { x: 768, y: 150, w: 464, h: 408 };
export const SEED_PANEL = { x: PANEL.x + 16, y: PANEL.y + 14, w: PANEL.w - 32, rowH: 46 };
export const HARVEST_PANEL = { x: PANEL.x + 16, y: PANEL.y + 232, w: PANEL.w - 32, rowH: 34 };
export const TOOLBAR = { x: 52, y: 592, h: 104 };

export function seedRowRect(i) {
  return { x: SEED_PANEL.x, y: SEED_PANEL.y + 30 + i * SEED_PANEL.rowH, w: SEED_PANEL.w, h: SEED_PANEL.rowH - 6 };
}
export function buyButtonRect(i) {
  const row = seedRowRect(i);
  return { x: row.x + row.w - 108, y: row.y + 4, w: 100, h: row.h - 8 };
}
export function harvestRowRect(i) {
  return { x: HARVEST_PANEL.x, y: HARVEST_PANEL.y + 30 + i * HARVEST_PANEL.rowH, w: HARVEST_PANEL.w, h: HARVEST_PANEL.rowH - 4 };
}

export const TOOL_BUTTONS = [
  { id: 'seed-radish', tool: TOOLS.plant, crop: 'radish', label: 'Radish', key: '1', x: 52, w: 118 },
  { id: 'seed-carrot', tool: TOOLS.plant, crop: 'carrot', label: 'Carrot', key: '2', x: 178, w: 118 },
  { id: 'seed-tomato', tool: TOOLS.plant, crop: 'tomato', label: 'Tomato', key: '3', x: 304, w: 118 },
  { id: 'seed-pumpkin', tool: TOOLS.plant, crop: 'pumpkin', label: 'Pumpkin', key: '4', x: 430, w: 118 },
  { id: 'water', tool: TOOLS.water, label: 'Water', key: 'Q', x: 564, w: 118 },
  { id: 'harvest', tool: TOOLS.harvest, label: 'Harvest', key: 'E', x: 690, w: 118 },
  { id: 'shovel', tool: TOOLS.shovel, label: 'Shovel', key: 'R', x: 816, w: 118 },
];
export const TOOL_BUTTON_Y = 604;
export const TOOL_BUTTON_H = 64;
export const SLEEP_BUTTON = { x: 952, y: 604, w: 276, h: 64 };
export const BIGCAN_BUTTON = { x: PANEL.x + 16, y: PANEL.y + 356, w: 200, h: 40 };
export const PAUSE_BUTTON = { x: 1188, y: 76, w: 64, h: 36 };

export const KEYS = {
  '1': { tool: TOOLS.plant, crop: 'radish' },
  '2': { tool: TOOLS.plant, crop: 'carrot' },
  '3': { tool: TOOLS.plant, crop: 'tomato' },
  '4': { tool: TOOLS.plant, crop: 'pumpkin' },
  q: { tool: TOOLS.water },
  e: { tool: TOOLS.harvest },
  r: { tool: TOOLS.shovel },
};

export const PALETTE = {
  ink: '#3d2b1f',
  inkSoft: '#6b543f',
  panel: '#fff8ea',
  panelEdge: '#d9c39a',
  soilDry: '#b98a5e',
  soilMoist: '#8a5a33',
  soilWet: '#6e4525',
  bedWood: '#a9743f',
  bedWoodDark: '#8a5a2e',
  coin: '#f7b731',
  coinEdge: '#d98e04',
  water: '#3aa7e0',
  leaf: '#4caf50',
  leafDark: '#2e7d32',
  good: '#43a047',
  bad: '#c62828',
};

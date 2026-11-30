// Senja Rimba — every tuning number and colour in one place.
// The world is a fixed 2400x1600 clearing; the camera follows the survivor and
// the renderer paints a 1280x720 view of it, so no rule below depends on the
// size of the browser window.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day lasts this long; the first DAY_FRACTION of it is daylight. */
export const DAY_LENGTH = 180;
export const DAY_FRACTION = 0.62;

export const PLAYER = {
  radius: 16,
  speed: 235,
  maxHp: 100,
  maxHunger: 100,
  /** Hunger lost per second; an empty stomach starts eating health instead. */
  hungerDrain: 0.42,
  starveDps: 2,
  /** Health regained per second while warm by a lit campfire. */
  firesideRegen: 1.5,
  /** Health regained per second while resting by the tent at night. */
  tentRegen: 3,
  gatherRange: 56,
  /** Seconds of chopping or picking per hit. */
  gatherTime: 0.9,
  invulnerable: 0.8,
};

export const AXE = {
  range: 72,
  /** Half-angle of the swing arc, in radians. */
  arc: 1.05,
  damage: 14,
  cooldown: 0.45,
};

export const WOLF = {
  radius: 15,
  hp: 45,
  speed: 200,
  damage: 9,
  biteCooldown: 1.1,
  biteRange: 30,
  /** Wolves will not step inside this distance of a lit campfire. */
  fireKeepOut: 150,
  /** How many wolves the first night brings; one more joins each night after. */
  firstNight: 2,
  maxPack: 5,
};

/** What each build costs and what it is good for. */
export const BUILD = {
  campfire: { wood: 6, stone: 4, light: 175, label: 'Campfire' },
  wall: { wood: 5, stone: 0, hp: 60, label: 'Palisade' },
  tent: { wood: 10, stone: 3, label: 'Tent' },
};

/** Food values: hunger restored, then health restored (negative hurts). */
export const FOOD = {
  berry: { hunger: 30, hp: 4 },
  meat: { hunger: 12, hp: -4 },
  cooked: { hunger: 50, hp: 12 },
};

/** How the world is first stocked, all placed by the seeded random. */
export const STOCK = {
  trees: 26,
  rocks: 14,
  bushes: 12,
  /** Nothing spawns inside this radius of the player's start. */
  spawnClear: 220,
  /** The pond's centre and radii; nothing spawns in the water. */
  pond: { x: 1880, y: 1180, rx: 280, ry: 160 },
};

export const PALETTE = {
  backdrop: '#0c1420',
  grass: '#4a7c3a',
  grassDark: '#3e6b31',
  grassLight: '#578a45',
  dirt: '#8a6b45',
  dirtDark: '#77592f',
  pond: '#3f7fa8',
  pondDeep: '#2e6390',
  sand: '#c9b078',
  treeTrunk: '#6b4a2b',
  treeLeaf: '#2e6b2f',
  treeLeafLight: '#3f8a3a',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  bush: '#2f7a33',
  berry: '#d9394f',
  flower: '#e8b4d0',
  playerTunic: '#c98a3d',
  playerSkin: '#e8b98a',
  playerHair: '#3a2a1a',
  wolf: '#7a7f8a',
  wolfDark: '#565b66',
  wolfEye: '#ff5340',
  fireCore: '#ffd23e',
  fireMid: '#ff8c2e',
  fireEdge: '#e5482e',
  wallWood: '#9a6b38',
  wallWoodDark: '#7a5228',
  tentCloth: '#b8573f',
  tentClothDark: '#93402c',
  night: '#060a24',
  hudPanel: 'rgba(12, 18, 28, 0.72)',
  hudText: '#f2ead8',
  hudMuted: '#b8b39a',
  hpGood: '#58c96b',
  hpLow: '#e5482e',
  hunger: '#f2a93b',
  panel: '#1d2733',
  panelEdge: '#3a4a5c',
  text: '#f2ead8',
  muted: '#9aa78f',
  gold: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'senja-rimba.best';

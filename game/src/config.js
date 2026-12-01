// config.js — every tuning constant for Ember Grove in one place.

// World
export const WORLD_W = 2600;
export const WORLD_H = 1900;
export const TILE_PATCH = 190; // size of the soft meadow colour patches

// Time
export const DAY_LENGTH = 160; // seconds per full day/night cycle
export const START_TOD = 0.3; // time of day the game opens at (morning)
export const DAWN_END = 0.32;
export const DUSK_START = 0.7;
export const NIGHT_START = 0.86;

// Player
export const PLAYER_RADIUS = 13;
export const PLAYER_SPEED = 158;
export const MAX_HEALTH = 100;
export const MAX_HUNGER = 100;

// Hunger / health economy (per second unless noted)
export const HUNGER_DRAIN = 0.5;
export const HUNGER_DRAIN_NIGHT_MULT = 1.5;
export const HUNGER_DRAIN_RAIN_MULT = 1.25;
export const STARVE_HEALTH_DRAIN = 2.2;
export const TENT_HEAL_RATE = 1.6; // health per second near your tent
export const TENT_HEAL_RADIUS = 78;

// Food values
export const BERRY_HUNGER = 16;
export const STEW_HUNGER = 55;
export const STEW_HEALTH = 18;

// Gathering
export const GATHER_RANGE = 56;
export const GATHER_TIME = 0.7; // seconds per gather channel
export const NODE_YIELDS = {
  tree: { item: 'wood', amount: 2, charges: 3 },
  rock: { item: 'stone', amount: 2, charges: 3 },
  bush: { item: 'berry', amount: 2, charges: 2 },
  grass: { item: 'fiber', amount: 1, charges: 1 },
};
export const REGROW_TIME = { tree: 45, rock: 60, bush: 25, grass: 12 };

// World generation counts
export const GEN_COUNTS = { tree: 95, rock: 26, bush: 32, grass: 130, flower: 90 };
export const SPAWN_CLEARING = 110; // no nodes this close to spawn

// Buildings
export const CAMPFIRE_LIGHT_RADIUS = 128;
export const CAMPFIRE_COOK_RADIUS = 84;
export const PLAYER_GLOW_RADIUS = 52;

// Creatures
export const RABBIT_COUNT = 5;
export const FOX_BITE_DAMAGE = 11;
export const FOX_BITE_COOLDOWN = 1.3;
export const FOX_STALK_SPEED = 122;
export const FOX_WANDER_SPEED = 46;
export const FOX_FLEE_TIME = 2.5;
export const FOX_MAX = 5;

// Weather
export const RAIN_CHANCE = 0.35; // per day, from the seeded RNG

// Palette — warm, soft, healing
export const COLORS = {
  grassA: '#7fae5f',
  grassB: '#74a357',
  grassPatch: '#86b468',
  meadowLight: '#93bd72',
  pond: '#5f9ea8',
  pondDeep: '#4d8a96',
  pondEdge: '#a8c69a',
  treeDark: '#3e6b35',
  treeMid: '#4d8142',
  treeLight: '#639654',
  trunk: '#7a5a3d',
  rock: '#9a9a92',
  rockDark: '#7c7c74',
  bush: '#4f7f43',
  berry: '#c14b6e',
  tent: '#e8b04b',
  tentDark: '#cf9433',
  wall: '#a9804f',
  wallDark: '#8a683e',
  playerBody: '#f2e3c6',
  playerHair: '#6e4a2f',
  playerScarf: '#d96f4e',
  fox: '#d97b3f',
  foxDark: '#b85f2a',
  rabbit: '#e8e4da',
  night: '#101433',
  rainTint: 'rgba(70, 90, 120, 0.16)',
};

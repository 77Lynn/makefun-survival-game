// items.js — item definitions, the inventory model and crafting recipes.

export const ITEMS = {
  wood: { name: 'Wood', color: '#a9804f' },
  stone: { name: 'Stone', color: '#9a9a92' },
  berry: { name: 'Berries', color: '#c14b6e' },
  fiber: { name: 'Fiber', color: '#7fae5f' },
  stew: { name: 'Berry Stew', color: '#d96f4e' },
  campfire: { name: 'Campfire', color: '#e07840' },
  tent: { name: 'Tent', color: '#e8b04b' },
  wall: { name: 'Wooden Wall', color: '#8a683e' },
};

// The order the HUD inventory bar shows.
export const ITEM_ORDER = ['wood', 'stone', 'berry', 'fiber', 'stew', 'campfire', 'tent', 'wall'];

// Items that are buildings once placed.
export const BUILDING_ITEMS = ['campfire', 'tent', 'wall'];

export class Inventory {
  constructor() {
    this.counts = {};
    for (const id of ITEM_ORDER) this.counts[id] = 0;
  }

  add(id, n = 1) {
    this.counts[id] = (this.counts[id] ?? 0) + n;
  }

  remove(id, n = 1) {
    if (!this.has(id, n)) return false;
    this.counts[id] -= n;
    return true;
  }

  has(id, n = 1) {
    return (this.counts[id] ?? 0) >= n;
  }

  count(id) {
    return this.counts[id] ?? 0;
  }
}

// Crafting recipes. `needsFire` recipes must be made beside a lit campfire.
// `building: true` recipes yield a carried building placed later with F.
export const RECIPES = [
  {
    id: 'campfire',
    name: 'Campfire',
    gives: 'campfire',
    building: true,
    cost: { wood: 5, stone: 3 },
    blurb: 'Light, warmth, cooks stew, foxes keep away',
  },
  {
    id: 'tent',
    name: 'Tent',
    gives: 'tent',
    building: true,
    cost: { wood: 8, fiber: 6 },
    blurb: 'Rest beside it to slowly mend',
  },
  {
    id: 'wall',
    name: 'Wooden Wall',
    gives: 'wall',
    building: true,
    cost: { wood: 4 },
    blurb: 'Blocks foxes — and you',
  },
  {
    id: 'stew',
    name: 'Berry Stew',
    gives: 'stew',
    building: false,
    needsFire: true,
    cost: { berry: 3, fiber: 2 },
    blurb: 'Big meal: +55 hunger, +18 health (R to eat)',
  },
];

export function canCraft(inv, recipe, nearFire) {
  if (recipe.needsFire && !nearFire) return false;
  return Object.entries(recipe.cost).every(([id, n]) => inv.has(id, n));
}

// Attempts the craft; on success consumes the cost, adds the yield and
// returns the recipe, otherwise returns null and changes nothing.
export function craft(inv, recipe, nearFire) {
  if (!canCraft(inv, recipe, nearFire)) return null;
  for (const [id, n] of Object.entries(recipe.cost)) inv.remove(id, n);
  inv.add(recipe.gives, 1);
  return recipe;
}

export function costText(recipe) {
  return Object.entries(recipe.cost)
    .map(([id, n]) => `${n} ${ITEMS[id].name}`)
    .join(' + ');
}

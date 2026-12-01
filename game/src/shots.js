// shots.js — deterministic screenshot scenes.
// With ?shot=<name>&seed=<n> the game stages a fixed scene and freezes
// player input (input.enabled = false) so the maker's screenshots are
// reproducible: same seed, same camp, same fox, every time.

import { CAMPFIRE_COOK_RADIUS } from './config.js';
import { makeBuilding } from './buildings.js';
import { nearestNode } from './world.js';

export function getShotConfig() {
  const params = new URLSearchParams(window.location.search);
  const name = params.get('shot');
  const seedRaw = parseInt(params.get('seed') ?? '1', 10);
  return {
    name,
    seed: Number.isFinite(seedRaw) ? seedRaw : 1,
    active: name !== null,
  };
}

// Places the camp used by the start / build / night scenes: a campfire
// just west of spawn, a tent north-east, two walls guarding the south.
function stageCamp(G) {
  const s = G.world.spawn;
  const fire = makeBuilding('campfire', s.x - 58, s.y + 16);
  const tent = makeBuilding('tent', s.x + 74, s.y - 52);
  const wallA = makeBuilding('wall', s.x - 30, s.y + 84);
  const wallB = makeBuilding('wall', s.x + 26, s.y + 88);
  G.buildings.push(fire, tent, wallA, wallB);
  return fire;
}

function stockInventory(G, amounts) {
  for (const [id, n] of Object.entries(amounts)) G.inv.add(id, n);
}

// Stages a scene on a freshly built game state G (see main.js).
export function stageShot(G, name) {
  const s = G.world.spawn;
  switch (name) {
    case 'start': {
      // Title screen over a dawn camp.
      stageCamp(G);
      G.tod = 0.3;
      G.state = 'title';
      G.player.x = s.x + 6;
      G.player.y = s.y + 30;
      break;
    }
    case 'gather': {
      // Midday: mid-gather at a berry bush, rabbit hopping by.
      G.tod = 0.45;
      G.state = 'playing';
      stockInventory(G, { wood: 6, stone: 4, berry: 3, fiber: 2 });
      const bush = nearestNode(G.world, s.x, s.y, 900);
      if (bush) {
        G.player.x = bush.x - 30;
        G.player.y = bush.y + 16;
        G.player.face = 1;
        G.player.gatherTarget = bush;
        G.player.gatherProgress = 0.55;
      }
      const rabbit = G.creatures.rabbits[0];
      if (rabbit) {
        rabbit.x = G.player.x + 88;
        rabbit.y = G.player.y + 30;
      }
      break;
    }
    case 'build': {
      // Golden late afternoon at a finished little camp.
      const fire = stageCamp(G);
      G.tod = 0.68;
      G.state = 'playing';
      stockInventory(G, { wood: 7, stone: 5, berry: 6, fiber: 4, stew: 1 });
      G.player.x = fire.x + 44;
      G.player.y = fire.y + 20;
      G.player.face = -1;
      G.nearFire = true;
      break;
    }
    case 'night': {
      // Deep night of day 2: firelight, fireflies, a fox at the edge.
      const fire = stageCamp(G);
      G.tod = 0.93;
      G.day = 2;
      G.state = 'playing';
      stockInventory(G, { wood: 3, stone: 2, berry: 2, fiber: 1 });
      G.player.x = fire.x + 30;
      G.player.y = fire.y + 24;
      G.player.hunger = 46;
      G.player.health = 82;
      G.nearFire = true;
      const fox = G.creatures.foxes[0];
      if (fox) {
        // Just outside the light, watching the camp.
        fox.x = fire.x + CAMPFIRE_COOK_RADIUS + 92;
        fox.y = fire.y + 52;
        fox.face = -1;
      }
      break;
    }
    default:
      break;
  }
}

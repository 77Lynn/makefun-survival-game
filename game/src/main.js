// main.js — Ember Grove's wiring: game state, the loop, camera,
// interactions (gather / craft / build / eat) and the render pipeline.

import {
  DAY_LENGTH,
  START_TOD,
  CAMPFIRE_COOK_RADIUS,
  TENT_HEAL_RADIUS,
  TENT_HEAL_RATE,
  PLAYER_GLOW_RADIUS,
  BERRY_HUNGER,
  STEW_HUNGER,
  STEW_HEALTH,
  MAX_HEALTH,
  MAX_HUNGER,
  GATHER_RANGE,
} from './config.js';
import { attachInput, input, wasPressed, endFrame } from './input.js';
import { unlockAudio, sfx } from './audio.js';
import { createWorld, updateWorld, drawGround, drawNode, nodeIsFlat, nodeAt } from './world.js';
import { createPlayer, updatePlayer, drawPlayer, startGather, gatherCandidate } from './player.js';
import { Inventory, RECIPES, craft, ITEMS, ITEM_ORDER, BUILDING_ITEMS } from './items.js';
import {
  makeBuilding,
  updateBuildings,
  buildingBlockedAt,
  canPlace,
  firesInRange,
  lightPoints,
  drawBuilding,
  drawPlacementGhost,
} from './buildings.js';
import { createCreatures, updateCreatures, ensureFoxCount, drawRabbit, drawFox } from './creatures.js';
import { createWeather, updateWeather, darknessAt, goldenAt, isNightAt, drawAmbient, drawRain, drawNightOverlay } from './weather.js';
import { drawHUD, drawFloaters, drawTitleScreen, drawGameOverScreen, craftRowRects, drawCenterOverlay } from './hud.js';
import { getShotConfig, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const view = { w: window.innerWidth, h: window.innerHeight };
const DPR = Math.min(2, window.devicePixelRatio || 1);

function resize() {
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = Math.floor(view.w * DPR);
  canvas.height = Math.floor(view.h * DPR);
}
window.addEventListener('resize', resize);
resize();
attachInput(canvas);

// ---------- game state ----------

function createGame(seed) {
  const world = createWorld(seed);
  const G = {
    seed,
    state: 'title', // 'title' | 'playing' | 'gameover'
    world,
    player: createPlayer(world.spawn.x, world.spawn.y),
    inv: new Inventory(),
    buildings: [],
    creatures: createCreatures(world, seed),
    weather: createWeather(seed),
    day: 1,
    tod: START_TOD,
    elapsed: 0,
    floaters: [],
    stats: { gathered: 0, crafted: 0 },
    score: 0,
    craftOpen: false,
    paused: false,
    placement: null, // null | { type }
    nearFire: false,
    shotMode: false,
    cam: { x: 0, y: 0 },
  };
  ensureFoxCount(G.creatures, world, 1);
  return G;
}

const shotConfig = getShotConfig();
let G = createGame(shotConfig.seed);
if (shotConfig.active) {
  G.shotMode = true;
  input.enabled = false;
  stageShot(G, shotConfig.name);
}

// Losing the window mid-night should never cost a run: auto-pause.
window.addEventListener('blur', () => {
  if (G.state === 'playing' && !G.shotMode) G.paused = true;
});

function addFloater(x, y, text) {
  G.floaters.push({ x, y, text, t: 0, life: 1.15 });
}

// ---------- interactions ----------

function mouseWorld() {
  return { x: input.mouseX + G.cam.x, y: input.mouseY + G.cam.y };
}

function inventorySlotAt(mx, my) {
  const slot = 52;
  const totalW = ITEM_ORDER.length * slot + (ITEM_ORDER.length - 1) * 6;
  const ix = (view.w - totalW) / 2;
  const iy = view.h - slot - 14;
  for (let i = 0; i < ITEM_ORDER.length; i++) {
    const x = ix + i * (slot + 6);
    if (mx >= x && mx <= x + slot && my >= iy && my <= iy + slot) return ITEM_ORDER[i];
  }
  return null;
}

function tryCraft(index) {
  const recipe = RECIPES[index];
  if (!recipe) return;
  if (craft(G.inv, recipe, G.nearFire)) {
    G.stats.crafted++;
    sfx.craft();
    addFloater(G.player.x, G.player.y - 26, `Crafted ${recipe.name}!`);
  } else {
    sfx.error();
  }
}

function enterPlacement(type) {
  if (G.inv.count(type) <= 0) return;
  G.placement = { type };
}

function tryPlace(wx, wy) {
  const type = G.placement.type;
  if (!canPlace(G.world, G.buildings, type, wx, wy)) {
    sfx.error();
    return;
  }
  G.buildings.push(makeBuilding(type, wx, wy));
  G.inv.remove(type, 1);
  sfx.place();
  addFloater(wx, wy - 20, `${ITEMS[type].name} placed`);
  if (G.inv.count(type) <= 0) G.placement = null;
}

function handleInteractions() {
  const p = G.player;

  if (G.state === 'title') {
    if (wasPressed('Enter') || input.clicked) {
      unlockAudio();
      G.state = 'playing';
    }
    return;
  }
  if (G.state === 'gameover') {
    if (wasPressed('Enter')) {
      const seed = G.seed;
      G = createGame(seed);
      G.state = 'playing';
    }
    return;
  }

  // --- pause: P toggles; while paused nothing else takes input ---
  if (wasPressed('KeyP')) {
    G.paused = !G.paused;
    return;
  }
  if (G.paused) return;

  // --- placement mode ---
  if (G.placement) {
    if (wasPressed('Escape') || input.rightClicked) {
      G.placement = null;
      return;
    }
    if (input.clicked || wasPressed('KeyF')) {
      const w = mouseWorld();
      tryPlace(w.x, w.y);
      return;
    }
  }

  // --- craft panel ---
  if (wasPressed('KeyC')) {
    G.craftOpen = !G.craftOpen;
    return;
  }
  if (G.craftOpen) {
    if (wasPressed('Escape')) {
      G.craftOpen = false;
      return;
    }
    for (let i = 0; i < RECIPES.length; i++) {
      if (wasPressed(`Digit${i + 1}`)) tryCraft(i);
    }
    if (input.clicked) {
      const rects = craftRowRects(view);
      for (let i = 0; i < rects.length; i++) {
        const r = rects[i];
        if (input.mouseX >= r.x && input.mouseX <= r.x + r.w && input.mouseY >= r.y && input.mouseY <= r.y + r.h) {
          tryCraft(i);
          break;
        }
      }
    }
    return; // the panel holds focus while open
  }

  // --- enter placement with F (first carried building) ---
  if (wasPressed('KeyF')) {
    const type = BUILDING_ITEMS.find((id) => G.inv.count(id) > 0);
    if (type) enterPlacement(type);
    return;
  }

  // --- click an inventory building slot to place that type ---
  if (input.clicked) {
    const slotId = inventorySlotAt(input.mouseX, input.mouseY);
    if (slotId && BUILDING_ITEMS.includes(slotId) && G.inv.count(slotId) > 0) {
      enterPlacement(slotId);
      return;
    }
  }

  // --- gathering: E, or click a nearby node ---
  if (wasPressed('KeyE')) {
    const node = gatherCandidate(G.world, p);
    if (node) startGather(p, node);
  } else if (input.clicked) {
    const w = mouseWorld();
    const node = nodeAt(G.world, w.x, w.y);
    if (node && node.charges > 0 && Math.hypot(node.x - p.x, node.y - p.y) <= GATHER_RANGE + node.r * 0.4) {
      startGather(p, node);
    }
  }

  // --- eating ---
  if (wasPressed('KeyQ') && G.inv.remove('berry', 1)) {
    p.hunger = Math.min(MAX_HUNGER, p.hunger + BERRY_HUNGER);
    sfx.eat();
    addFloater(p.x, p.y - 26, `+${BERRY_HUNGER} food`);
  }
  if (wasPressed('KeyR') && G.inv.remove('stew', 1)) {
    p.hunger = Math.min(MAX_HUNGER, p.hunger + STEW_HUNGER);
    p.health = Math.min(MAX_HEALTH, p.health + STEW_HEALTH);
    sfx.eat();
    addFloater(p.x, p.y - 26, 'Warm stew…');
  }
}

// ---------- update ----------

function update(dt) {
  G.elapsed += dt;
  updateBuildings(G.buildings, dt);
  for (const f of G.floaters) f.t += dt;
  G.floaters = G.floaters.filter((f) => f.t < f.life);

  if (G.shotMode || G.state !== 'playing') return;

  // time of day + day rollover
  const prevTod = G.tod;
  G.tod += dt / DAY_LENGTH;
  if (G.tod >= 1) {
    G.tod -= 1;
    G.day++;
    ensureFoxCount(G.creatures, G.world, G.day);
  }
  void prevTod;

  updateWorld(G.world, dt);
  updateWeather(G.weather, dt, G.day, G.seed);
  G.nearFire = firesInRange(G.buildings, G.player.x, G.player.y, CAMPFIRE_COOK_RADIUS);

  const blockedAt = buildingBlockedAt(G.buildings);
  updatePlayer(G.player, dt, {
    world: G.world,
    blockedAt,
    isNight: isNightAt(G.tod),
    raining: G.weather.raining,
    onGather: (node, def) => {
      G.inv.add(def.item, def.amount);
      G.stats.gathered += def.amount;
      sfx.pickup();
      addFloater(node.x, node.y - 24, `+${def.amount} ${ITEMS[def.item].name}`);
    },
  });

  // tent rest
  const nearTent = G.buildings.some(
    (b) => b.type === 'tent' && Math.hypot(b.x - G.player.x, b.y - G.player.y) < TENT_HEAL_RADIUS,
  );
  if (nearTent && !G.player.dead) {
    G.player.health = Math.min(MAX_HEALTH, G.player.health + TENT_HEAL_RATE * dt);
  }

  updateCreatures(G.creatures, dt, {
    world: G.world,
    buildings: G.buildings,
    blockedAt,
    player: G.player,
    isNight: isNightAt(G.tod),
    onBite: () => addFloater(G.player.x, G.player.y - 30, 'Bitten!'),
  });

  if (G.player.dead) {
    G.score = G.day * 25 + G.stats.crafted * 5 + G.stats.gathered;
    G.state = 'gameover';
  }
}

// ---------- render ----------

function computeCamera() {
  const w = G.world.w;
  const h = G.world.h;
  G.cam.x = view.w >= w ? (w - view.w) / 2 : Math.max(0, Math.min(w - view.w, G.player.x - view.w / 2));
  G.cam.y = view.h >= h ? (h - view.h) / 2 : Math.max(0, Math.min(h - view.h, G.player.y - view.h / 2));
}

function render() {
  const t = G.elapsed;
  computeCamera();
  const cam = G.cam;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, view.w, view.h);

  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  drawGround(ctx, G.world, cam, view);
  for (const n of G.world.nodes) if (nodeIsFlat(n)) drawNode(ctx, n, t);

  // gather candidate highlight
  if (G.state === 'playing' && !G.shotMode) {
    const cand = gatherCandidate(G.world, G.player);
    if (cand && !G.player.gatherTarget) {
      ctx.strokeStyle = 'rgba(255, 248, 214, 0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(cand.x, cand.y, cand.r + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // y-sorted entities
  const drawables = [];
  for (const n of G.world.nodes) {
    if (!nodeIsFlat(n)) drawables.push({ y: n.y, draw: () => drawNode(ctx, n, t) });
  }
  for (const b of G.buildings) drawables.push({ y: b.y, draw: () => drawBuilding(ctx, b, t) });
  for (const r of G.creatures.rabbits) drawables.push({ y: r.y, draw: () => drawRabbit(ctx, r, t) });
  for (const f of G.creatures.foxes) drawables.push({ y: f.y, draw: () => drawFox(ctx, f, t) });
  drawables.push({ y: G.player.y, draw: () => drawPlayer(ctx, G.player, t) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  // placement ghost
  if (G.placement && G.state === 'playing') {
    const w = mouseWorld();
    drawPlacementGhost(ctx, G.placement.type, w.x, w.y, canPlace(G.world, G.buildings, G.placement.type, w.x, w.y), t);
  }

  const darkness = darknessAt(G.tod);
  drawAmbient(ctx, G.weather, cam, view, darkness);
  drawFloaters(ctx, G.floaters);
  ctx.restore();

  // golden-hour warmth
  const golden = goldenAt(G.tod);
  if (golden > 0.02) {
    ctx.fillStyle = `rgba(255, 170, 60, ${0.1 * golden})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }

  // night: darkness with firelight cut out, plus the player's own glow
  const lights = lightPoints(G.buildings);
  lights.push({ x: G.player.x, y: G.player.y - 6, r: PLAYER_GLOW_RADIUS });
  drawNightOverlay(ctx, view, cam, darkness, lights);

  // night vignette
  if (darkness > 0.05) {
    const g = ctx.createRadialGradient(view.w / 2, view.h / 2, Math.min(view.w, view.h) * 0.42, view.w / 2, view.h / 2, Math.max(view.w, view.h) * 0.75);
    g.addColorStop(0, 'rgba(6, 6, 18, 0)');
    g.addColorStop(1, `rgba(6, 6, 18, ${0.38 * darkness})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, view.w, view.h);
  }

  drawRain(ctx, G.weather, view);

  if (G.state === 'title') {
    drawHUD(ctx, G, view);
    drawTitleScreen(ctx, view);
  } else if (G.state === 'gameover') {
    drawHUD(ctx, G, view);
    drawGameOverScreen(ctx, G, view);
  } else {
    drawHUD(ctx, G, view);
    if (G.paused) {
      drawCenterOverlay(ctx, view, '⏸ Paused', [
        'The grove waits for you.',
        '',
        'Press P to keep surviving',
      ]);
    }
  }
}

// ---------- loop ----------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!G.shotMode) handleInteractions();
  if (!G.paused) update(dt);
  render();
  endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

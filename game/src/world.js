// world.js — world generation (seeded), resource nodes, regrowth,
// collision queries and all terrain drawing for Ember Grove.

import {
  WORLD_W,
  WORLD_H,
  GEN_COUNTS,
  SPAWN_CLEARING,
  NODE_YIELDS,
  REGROW_TIME,
  COLORS,
} from './config.js';
import { makeRng, randRange, chance } from './random.js';

export function createWorld(seed) {
  const rng = makeRng(seed);
  const spawn = { x: WORLD_W / 2, y: WORLD_H / 2 };

  // A pond in the south-west meadow, away from spawn.
  const pond = { x: WORLD_W * 0.3, y: WORLD_H * 0.68, rx: 265, ry: 175 };

  const nodes = [];
  const inPond = (x, y, pad = 26) => {
    const dx = (x - pond.x) / (pond.rx + pad);
    const dy = (y - pond.y) / (pond.ry + pad);
    return dx * dx + dy * dy < 1;
  };
  const clearOfSpawn = (x, y) => Math.hypot(x - spawn.x, y - spawn.y) > SPAWN_CLEARING;
  const farFromNodes = (x, y, d) => nodes.every((n) => Math.hypot(n.x - x, n.y - y) > d);

  const place = (kind, count, minGap) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard++ < count * 60) {
      const x = randRange(rng, 50, WORLD_W - 50);
      const y = randRange(rng, 60, WORLD_H - 40);
      if (inPond(x, y) || !clearOfSpawn(x, y)) continue;
      if (!farFromNodes(x, y, minGap)) continue;
      const def = NODE_YIELDS[kind];
      nodes.push({
        kind,
        x,
        y,
        r: kind === 'tree' ? 30 : kind === 'rock' ? 20 : kind === 'bush' ? 22 : 14,
        charges: def ? def.charges : 1,
        maxCharges: def ? def.charges : 1,
        regrowT: 0,
        sway: rng() * Math.PI * 2,
        variant: rng(),
      });
      placed++;
    }
  };

  place('tree', GEN_COUNTS.tree, 64);
  place('rock', GEN_COUNTS.rock, 90);
  place('bush', GEN_COUNTS.bush, 80);
  place('grass', GEN_COUNTS.grass, 30);

  // Flowers are pure decoration, drawn flat on the ground.
  const flowers = [];
  for (let i = 0; i < GEN_COUNTS.flower; i++) {
    const x = randRange(rng, 40, WORLD_W - 40);
    const y = randRange(rng, 40, WORLD_H - 30);
    if (inPond(x, y, 4)) continue;
    flowers.push({ x, y, hue: ['#e8e4da', '#e5a3b4', '#f2cf6b', '#b49ae0'][i % 4], sway: rng() * 6 });
  }

  // Soft meadow colour patches, pre-rolled so the ground is stable.
  const patches = [];
  for (let i = 0; i < 260; i++) {
    patches.push({
      x: rng() * WORLD_W,
      y: rng() * WORLD_H,
      r: randRange(rng, 60, 190),
      light: chance(rng, 0.5),
    });
  }

  return { seed, spawn, pond, nodes, flowers, patches, w: WORLD_W, h: WORLD_H };
}

export function updateWorld(world, dt) {
  for (const n of world.nodes) {
    if (n.charges < n.maxCharges) {
      n.regrowT -= dt;
      if (n.regrowT <= 0) {
        n.charges++;
        n.regrowT = REGROW_TIME[n.kind];
      }
    }
  }
}

export function nodeYield(node) {
  return NODE_YIELDS[node.kind] ?? null;
}

// Nearest gatherable node to a point, or null.
export function nearestNode(world, x, y, range) {
  let best = null;
  let bestD = range;
  for (const n of world.nodes) {
    if (n.charges <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

// The node whose body contains a point (for mouse clicks), or null.
export function nodeAt(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const n of world.nodes) {
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < n.r + 14 && d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

export function inPond(world, x, y, pad = 0) {
  const p = world.pond;
  const dx = (x - p.x) / (p.rx + pad);
  const dy = (y - p.y) / (p.ry + pad);
  return dx * dx + dy * dy < 1;
}

// Does a circle at (x, y) with radius r collide with terrain or nodes?
// Buildings are checked separately in buildings.js.
export function terrainBlocked(world, x, y, r) {
  if (x < r || y < r || x > world.w - r || y > world.h - r) return true;
  if (inPond(world, x, y, -6)) return true;
  for (const n of world.nodes) {
    if (n.kind === 'tree' && Math.hypot(n.x - x, n.y - y) < r + 8) return true;
    if (n.kind === 'rock' && Math.hypot(n.x - x, n.y - y) < r + 13) return true;
  }
  return false;
}

// Try to move a circle from (x, y) by (dx, dy), sliding along obstacles.
export function moveCircle(world, extraBlocked, x, y, dx, dy, r) {
  const blocked = (nx, ny) => terrainBlocked(world, nx, ny, r) || (extraBlocked && extraBlocked(nx, ny, r));
  let nx = x + dx;
  let ny = y + dy;
  if (blocked(nx, ny)) {
    if (!blocked(nx, y)) ny = y;
    else if (!blocked(x, ny)) nx = x;
    else {
      nx = x;
      ny = y;
    }
  }
  return { x: nx, y: ny };
}

// ---------- drawing ----------

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function drawGround(ctx, world, cam, view) {
  ctx.fillStyle = COLORS.grassA;
  ctx.fillRect(cam.x, cam.y, view.w, view.h);
  // meadow patches
  for (const p of world.patches) {
    if (p.x + p.r < cam.x || p.x - p.r > cam.x + view.w || p.y + p.r < cam.y || p.y - p.r > cam.y + view.h) continue;
    ctx.fillStyle = p.light ? COLORS.grassPatch : COLORS.grassB;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r, p.r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // pond with a sandy-grass rim
  const p = world.pond;
  ctx.fillStyle = COLORS.pondEdge;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, p.rx + 14, p.ry + 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.pond;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.pondDeep;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.ellipse(p.x - 20, p.y + 12, p.rx * 0.62, p.ry * 0.58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // flowers, flat on the grass
  for (const f of world.flowers) {
    if (f.x < cam.x - 10 || f.x > cam.x + view.w + 10 || f.y < cam.y - 10 || f.y > cam.y + view.h + 10) continue;
    ctx.fillStyle = f.hue;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + f.sway;
      ctx.beginPath();
      ctx.arc(f.x + Math.cos(a) * 3, f.y + Math.sin(a) * 3, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    circle(ctx, f.x, f.y, 1.6, '#f2cf6b');
  }

  // world border: a soft darker treeline edge
  ctx.strokeStyle = 'rgba(46, 84, 40, 0.55)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, world.w - 10, world.h - 10);
}

// Draws one resource node. `t` is elapsed seconds for gentle swaying.
export function drawNode(ctx, n, t) {
  const depleted = n.charges <= 0;
  ctx.save();
  if (depleted) ctx.globalAlpha = 0.45;
  // soft shadow
  ctx.fillStyle = 'rgba(30, 50, 25, 0.18)';
  ctx.beginPath();
  ctx.ellipse(n.x, n.y + 4, n.r * 0.8, n.r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();

  if (n.kind === 'tree') {
    ctx.fillStyle = COLORS.trunk;
    ctx.fillRect(n.x - 4, n.y - 12, 8, 16);
    const sway = Math.sin(t * 0.8 + n.sway) * 2;
    const layers = [
      [0, -34, 26, COLORS.treeDark],
      [-13, -22, 20, COLORS.treeMid],
      [13, -22, 20, COLORS.treeMid],
      [0, -26, 19, COLORS.treeLight],
    ];
    for (const [ox, oy, r, c] of layers) circle(ctx, n.x + ox + sway, n.y + oy, r, c);
  } else if (n.kind === 'rock') {
    ctx.fillStyle = COLORS.rockDark;
    ctx.beginPath();
    ctx.ellipse(n.x, n.y, 21, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.rock;
    ctx.beginPath();
    ctx.ellipse(n.x - 3, n.y - 4, 15, 11, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(n.x - 7, n.y - 8, 5, 3, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (n.kind === 'bush') {
    circle(ctx, n.x - 10, n.y - 4, 14, COLORS.bush);
    circle(ctx, n.x + 10, n.y - 4, 14, COLORS.bush);
    circle(ctx, n.x, n.y - 12, 16, '#5c8a4e');
    if (!depleted) {
      ctx.fillStyle = COLORS.berry;
      const spots = [[-9, -12], [6, -18], [11, -4], [-2, -6], [-13, -3]];
      for (const [ox, oy] of spots) circle(ctx, n.x + ox, n.y + oy, 3.2, COLORS.berry);
    }
  } else if (n.kind === 'grass') {
    ctx.strokeStyle = depleted ? '#8aa86e' : '#5f9147';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      const bend = Math.sin(t * 1.4 + n.sway + i) * 2.5;
      ctx.beginPath();
      ctx.moveTo(n.x + i * 5, n.y + 3);
      ctx.quadraticCurveTo(n.x + i * 5 + bend, n.y - 6, n.x + i * 6 + bend * 1.6, n.y - 13 - Math.abs(i));
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Is this node drawn in the ground pass (flat) or the sorted entity pass?
export function nodeIsFlat(n) {
  return n.kind === 'grass';
}

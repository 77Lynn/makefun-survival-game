// creatures.js — rabbits (daytime charm) and foxes (the threat).
// Fox AI: wander by day; stalk the player at night, but never enter a
// campfire's light; bite on contact, then flee for a few seconds.

import {
  RABBIT_COUNT,
  FOX_BITE_DAMAGE,
  FOX_BITE_COOLDOWN,
  FOX_STALK_SPEED,
  FOX_WANDER_SPEED,
  FOX_FLEE_TIME,
  FOX_MAX,
  CAMPFIRE_LIGHT_RADIUS,
  COLORS,
} from './config.js';
import { makeRng, randRange } from './random.js';
import { moveCircle } from './world.js';
import { hurtPlayer } from './player.js';

export function createCreatures(world, seed) {
  const rng = makeRng(seed * 7 + 13);
  const rabbits = [];
  for (let i = 0; i < RABBIT_COUNT; i++) {
    rabbits.push({
      kind: 'rabbit',
      x: randRange(rng, 120, world.w - 120),
      y: randRange(rng, 120, world.h - 120),
      r: 10,
      dirX: 0,
      dirY: 0,
      hopT: randRange(rng, 0, 2),
      hopPhase: rng() * 6,
      face: 1,
    });
  }
  const foxes = [];
  foxes.push(makeFox(world, rng));
  return { rabbits, foxes, rng };
}

function makeFox(world, rng) {
  // Foxes slip in from the treeline.
  const side = Math.floor(rng() * 4);
  const pos = [
    { x: 70, y: randRange(rng, 100, world.h - 100) },
    { x: world.w - 70, y: randRange(rng, 100, world.h - 100) },
    { x: randRange(rng, 100, world.w - 100), y: 70 },
    { x: randRange(rng, 100, world.w - 100), y: world.h - 70 },
  ][side];
  return {
    kind: 'fox',
    ...pos,
    r: 13,
    dirX: 0,
    dirY: 0,
    wanderT: 0,
    fleeT: 0,
    biteCd: 0,
    face: 1,
    walkPhase: rng() * 6,
  };
}

// Grow the pack as the days pass: one more fox each new day, up to FOX_MAX.
export function ensureFoxCount(creatures, world, day) {
  const target = Math.min(1 + Math.floor(day / 1), FOX_MAX);
  while (creatures.foxes.length < target) {
    creatures.foxes.push(makeFox(world, creatures.rng));
  }
}

function insideFirelight(buildings, x, y, margin = 6) {
  return buildings.some(
    (b) => b.type === 'campfire' && Math.hypot(b.x - x, b.y - y) < CAMPFIRE_LIGHT_RADIUS - margin,
  );
}

// env = { world, buildings, blockedAt, player, isNight, onBite() }
export function updateCreatures(creatures, dt, env) {
  const { world, player } = env;

  for (const rab of creatures.rabbits) {
    rab.hopT -= dt;
    const awayFromPlayer = Math.hypot(rab.x - player.x, rab.y - player.y);
    if (rab.hopT <= 0) {
      if (awayFromPlayer < 90) {
        // startled — hop away
        const d = Math.max(1, awayFromPlayer);
        rab.dirX = (rab.x - player.x) / d;
        rab.dirY = (rab.y - player.y) / d;
        rab.hopT = 0.42;
      } else {
        const a = creatures.rng() * Math.PI * 2;
        rab.dirX = Math.cos(a);
        rab.dirY = Math.sin(a);
        rab.hopT = randRange(creatures.rng, 0.5, 2.6);
      }
      if (rab.dirX !== 0) rab.face = Math.sign(rab.dirX);
    }
    const hopping = rab.hopT > 0.25 || awayFromPlayer < 90;
    const speed = hopping ? 62 : 0;
    if (speed > 0) {
      const moved = moveCircle(world, env.blockedAt, rab.x, rab.y, rab.dirX * speed * dt, rab.dirY * speed * dt, rab.r);
      rab.x = moved.x;
      rab.y = moved.y;
      rab.hopPhase += dt * 13;
    }
  }

  for (const fox of creatures.foxes) {
    fox.biteCd = Math.max(0, fox.biteCd - dt);
    fox.wanderT -= dt;
    let speed = FOX_WANDER_SPEED;
    let tx = fox.x + fox.dirX * 40;
    let ty = fox.y + fox.dirY * 40;

    if (fox.fleeT > 0) {
      fox.fleeT -= dt;
      const d = Math.max(1, Math.hypot(fox.x - player.x, fox.y - player.y));
      fox.dirX = (fox.x - player.x) / d;
      fox.dirY = (fox.y - player.y) / d;
      speed = FOX_STALK_SPEED * 1.25;
      tx = fox.x + fox.dirX * 60;
      ty = fox.y + fox.dirY * 60;
    } else if (env.isNight) {
      // Stalk — but the firelight is a wall the fox will not cross.
      const playerLit = insideFirelight(env.buildings, player.x, player.y, -30);
      if (playerLit) {
        // Pace at the edge of the light, watching.
        let nearestFire = null;
        let nd = Infinity;
        for (const b of env.buildings) {
          if (b.type !== 'campfire') continue;
          const d = Math.hypot(b.x - fox.x, b.y - fox.y);
          if (d < nd) {
            nd = d;
            nearestFire = b;
          }
        }
        if (nearestFire) {
          const d = Math.max(1, Math.hypot(fox.x - nearestFire.x, fox.y - nearestFire.y));
          const edgeX = nearestFire.x + ((fox.x - nearestFire.x) / d) * (CAMPFIRE_LIGHT_RADIUS + 26);
          const edgeY = nearestFire.y + ((fox.y - nearestFire.y) / d) * (CAMPFIRE_LIGHT_RADIUS + 26);
          tx = edgeX + Math.sin(fox.walkPhase * 0.35) * 22;
          ty = edgeY + Math.cos(fox.walkPhase * 0.3) * 14;
          speed = FOX_STALK_SPEED * 0.55;
        }
      } else {
        tx = player.x;
        ty = player.y;
        speed = FOX_STALK_SPEED;
        // Bite!
        const d = Math.hypot(fox.x - player.x, fox.y - player.y);
        if (d < fox.r + player.r + 4 && fox.biteCd <= 0) {
          hurtPlayer(player, FOX_BITE_DAMAGE, fox.x, fox.y);
          fox.biteCd = FOX_BITE_COOLDOWN;
          fox.fleeT = FOX_FLEE_TIME;
          env.onBite?.();
        }
      }
    } else if (fox.wanderT <= 0) {
      const a = creatures.rng() * Math.PI * 2;
      fox.dirX = Math.cos(a);
      fox.dirY = Math.sin(a);
      fox.wanderT = randRange(creatures.rng, 1.5, 4);
    }

    const dx = tx - fox.x;
    const dy = ty - fox.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 4) {
      const vx = (dx / dist) * speed;
      const vy = (dy / dist) * speed;
      const next = moveCircle(world, env.blockedAt, fox.x, fox.y, vx * dt, vy * dt, fox.r);
      // A fox that would step into firelight stops at the edge instead.
      if (env.isNight && insideFirelight(env.buildings, next.x, next.y)) {
        // hold position this frame
      } else {
        if (Math.abs(vx) > 4) fox.face = Math.sign(vx);
        fox.walkPhase += dt * (speed / 9);
        fox.x = next.x;
        fox.y = next.y;
      }
    }
  }
}

// ---------- drawing ----------

export function drawRabbit(ctx, rab, t) {
  const hop = Math.abs(Math.sin(rab.hopPhase)) * 4;
  const y = rab.y - hop;
  ctx.fillStyle = 'rgba(30, 50, 25, 0.18)';
  ctx.beginPath();
  ctx.ellipse(rab.x, rab.y + 7, 10, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.rabbit;
  ctx.beginPath();
  ctx.ellipse(rab.x, y, 10, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(rab.x + rab.face * 8, y - 4, 5.4, 0, Math.PI * 2);
  ctx.fill();
  // ears
  ctx.strokeStyle = COLORS.rabbit;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(rab.x + rab.face * 6, y - 8);
  ctx.lineTo(rab.x + rab.face * 4, y - 16);
  ctx.moveTo(rab.x + rab.face * 9, y - 8);
  ctx.lineTo(rab.x + rab.face * 9, y - 15);
  ctx.stroke();
  ctx.fillStyle = '#33302a';
  ctx.beginPath();
  ctx.arc(rab.x + rab.face * 10.5, y - 4.5, 1.2, 0, Math.PI * 2);
  ctx.fill();
}

export function drawFox(ctx, fox, t) {
  const bob = Math.abs(Math.sin(fox.walkPhase)) * 2;
  const y = fox.y - bob;
  ctx.fillStyle = 'rgba(30, 50, 25, 0.22)';
  ctx.beginPath();
  ctx.ellipse(fox.x, fox.y + 9, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // tail
  ctx.strokeStyle = COLORS.foxDark;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(fox.x - fox.face * 12, y - 2);
  ctx.quadraticCurveTo(fox.x - fox.face * 22, y - 8, fox.x - fox.face * 24, y - 2 + Math.sin(t * 3 + fox.walkPhase) * 2);
  ctx.stroke();
  ctx.strokeStyle = '#f2e3c6';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(fox.x - fox.face * 22, y - 7);
  ctx.lineTo(fox.x - fox.face * 24, y - 2 + Math.sin(t * 3 + fox.walkPhase) * 2);
  ctx.stroke();
  // body
  ctx.fillStyle = COLORS.fox;
  ctx.beginPath();
  ctx.ellipse(fox.x, y - 3, 14, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // legs
  ctx.fillStyle = COLORS.foxDark;
  const lp = Math.sin(fox.walkPhase * 2) * 3;
  ctx.fillRect(fox.x - 9, y + 2, 4, 8 + Math.max(0, lp));
  ctx.fillRect(fox.x + 5, y + 2, 4, 8 + Math.max(0, -lp));
  // head
  ctx.fillStyle = COLORS.fox;
  ctx.beginPath();
  ctx.arc(fox.x + fox.face * 13, y - 8, 7, 0, Math.PI * 2);
  ctx.fill();
  // snout
  ctx.fillStyle = '#f2e3c6';
  ctx.beginPath();
  ctx.moveTo(fox.x + fox.face * 16, y - 10);
  ctx.lineTo(fox.x + fox.face * 23, y - 6.5);
  ctx.lineTo(fox.x + fox.face * 16, y - 4);
  ctx.closePath();
  ctx.fill();
  // ears
  ctx.fillStyle = COLORS.foxDark;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(fox.x + fox.face * 13 + s * 4 - 2.6, y - 13);
    ctx.lineTo(fox.x + fox.face * 13 + s * 4, y - 19);
    ctx.lineTo(fox.x + fox.face * 13 + s * 4 + 2.6, y - 13);
    ctx.closePath();
    ctx.fill();
  }
  // eye — glints in the dark
  ctx.fillStyle = '#2a1c10';
  ctx.beginPath();
  ctx.arc(fox.x + fox.face * 15.5, y - 8.5, 1.5, 0, Math.PI * 2);
  ctx.fill();
}

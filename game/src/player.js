// player.js — the camper: movement, health/hunger, and the gather channel.

import {
  PLAYER_RADIUS,
  PLAYER_SPEED,
  MAX_HEALTH,
  MAX_HUNGER,
  HUNGER_DRAIN,
  HUNGER_DRAIN_NIGHT_MULT,
  HUNGER_DRAIN_RAIN_MULT,
  STARVE_HEALTH_DRAIN,
  GATHER_RANGE,
  GATHER_TIME,
  COLORS,
} from './config.js';
import { moveAxes } from './input.js';
import { moveCircle, nearestNode, nodeYield } from './world.js';
import { sfx } from './audio.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    r: PLAYER_RADIUS,
    vx: 0,
    vy: 0,
    face: 1, // 1 = right, -1 = left
    walkPhase: 0,
    moving: false,
    health: MAX_HEALTH,
    hunger: MAX_HUNGER,
    gatherTarget: null,
    gatherProgress: 0,
    knockX: 0,
    knockY: 0,
    hurtFlash: 0,
    dead: false,
  };
}

export function startGather(player, node) {
  if (!node || node.charges <= 0) return false;
  player.gatherTarget = node;
  player.gatherProgress = 0;
  return true;
}

export function cancelGather(player) {
  player.gatherTarget = null;
  player.gatherProgress = 0;
}

// Updates the player. `env` = { world, blockedAt(x,y,r), isNight, raining,
// onGather(node, yieldDef) } — onGather fires when a channel completes.
// Returns nothing; read player.dead for game over.
export function updatePlayer(player, dt, env) {
  const { world } = env;

  // --- movement (cancels gathering) ---
  const axes = moveAxes();
  player.moving = axes.x !== 0 || axes.y !== 0;
  if (player.moving) {
    cancelGather(player);
    player.face = axes.x !== 0 ? Math.sign(axes.x) : player.face;
    player.walkPhase += dt * 11;
  }
  let dx = axes.x * PLAYER_SPEED * dt + player.knockX * dt;
  let dy = axes.y * PLAYER_SPEED * dt + player.knockY * dt;
  const moved = moveCircle(world, env.blockedAt, player.x, player.y, dx, dy, player.r);
  player.x = moved.x;
  player.y = moved.y;
  // knockback decays fast
  player.knockX *= Math.pow(0.0001, dt);
  player.knockY *= Math.pow(0.0001, dt);
  if (Math.abs(player.knockX) < 1) player.knockX = 0;
  if (Math.abs(player.knockY) < 1) player.knockY = 0;
  player.hurtFlash = Math.max(0, player.hurtFlash - dt * 2.4);

  // --- gathering channel ---
  if (player.gatherTarget) {
    const n = player.gatherTarget;
    const d = Math.hypot(n.x - player.x, n.y - player.y);
    if (n.charges <= 0 || d > GATHER_RANGE + n.r * 0.4) {
      cancelGather(player);
    } else {
      player.face = n.x >= player.x ? 1 : -1;
      player.gatherProgress += dt / GATHER_TIME;
      if (player.gatherProgress >= 1) {
        const def = nodeYield(n);
        n.charges--;
        n.regrowT = 20; // regrowth timer starts; world steps it per kind
        player.gatherTarget = null;
        player.gatherProgress = 0;
        if (def) env.onGather(n, def);
      }
    }
  }

  // --- hunger & health ---
  let drain = HUNGER_DRAIN;
  if (env.isNight) drain *= HUNGER_DRAIN_NIGHT_MULT;
  if (env.raining) drain *= HUNGER_DRAIN_RAIN_MULT;
  player.hunger = Math.max(0, player.hunger - drain * dt);
  if (player.hunger <= 0) {
    player.health = Math.max(0, player.health - STARVE_HEALTH_DRAIN * dt);
  }
  if (player.health <= 0) player.dead = true;
}

export function hurtPlayer(player, amount, fromX, fromY) {
  player.health = Math.max(0, player.health - amount);
  const d = Math.max(1, Math.hypot(player.x - fromX, player.y - fromY));
  player.knockX = ((player.x - fromX) / d) * 300;
  player.knockY = ((player.y - fromY) / d) * 300;
  player.hurtFlash = 1;
  cancelGather(player);
  if (player.health <= 0) player.dead = true;
  sfx.bite();
}

// The node E should target right now (nearest in range), or null.
export function gatherCandidate(world, player) {
  return nearestNode(world, player.x, player.y, GATHER_RANGE + 18);
}

export function drawPlayer(ctx, p, t) {
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3 : Math.sin(t * 2) * 0.8;
  const y = p.y - bob;

  // shadow
  ctx.fillStyle = 'rgba(30, 50, 25, 0.22)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 12, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // legs
  ctx.fillStyle = '#5b6e8c';
  const legSwing = p.moving ? Math.sin(p.walkPhase) * 5 : 0;
  ctx.fillRect(p.x - 7, y + 6, 5.5, 9 + Math.max(0, legSwing));
  ctx.fillRect(p.x + 2, y + 6, 5.5, 9 + Math.max(0, -legSwing));

  // body — cream sweater
  ctx.fillStyle = COLORS.playerBody;
  ctx.beginPath();
  ctx.roundRect(p.x - 10, y - 8, 20, 17, 7);
  ctx.fill();
  // scarf
  ctx.fillStyle = COLORS.playerScarf;
  ctx.beginPath();
  ctx.roundRect(p.x - 10, y - 9, 20, 6, 3);
  ctx.fill();
  ctx.fillRect(p.x + (p.face > 0 ? 5 : -11), y - 4, 6, 9);

  // head
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath();
  ctx.arc(p.x, y - 17, 8.5, 0, Math.PI * 2);
  ctx.fill();
  // hair cap
  ctx.fillStyle = COLORS.playerHair;
  ctx.beginPath();
  ctx.arc(p.x, y - 19.5, 8.5, Math.PI * 1.02, Math.PI * 1.98);
  ctx.fill();
  // eyes
  ctx.fillStyle = '#33302a';
  ctx.beginPath();
  ctx.arc(p.x + p.face * 3.4 - 2.6, y - 16.5, 1.3, 0, Math.PI * 2);
  ctx.arc(p.x + p.face * 3.4 + 2.6, y - 16.5, 1.3, 0, Math.PI * 2);
  ctx.fill();

  // hurt flash
  if (p.hurtFlash > 0) {
    ctx.fillStyle = `rgba(214, 48, 49, ${0.35 * p.hurtFlash})`;
    ctx.beginPath();
    ctx.arc(p.x, y - 6, 22, 0, Math.PI * 2);
    ctx.fill();
  }

  // gather progress ring
  if (p.gatherTarget) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(p.x, y - 34, 9, -Math.PI / 2, -Math.PI / 2 + p.gatherProgress * Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(60, 90, 50, 0.9)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(p.x, y - 34, 9, 0, Math.PI * 2);
    ctx.stroke();
  }
}

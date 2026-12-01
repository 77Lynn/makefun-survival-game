// buildings.js — placed structures: campfire, tent and wooden wall.
// Owns placement validation, building collision and all structure drawing.

import { CAMPFIRE_LIGHT_RADIUS, COLORS } from './config.js';
import { inPond } from './world.js';

export const BUILDING_DEFS = {
  campfire: { r: 15, blocks: true, blockR: 11 },
  tent: { r: 24, blocks: true, blockR: 19 },
  wall: { r: 17, blocks: true, blockR: 15 },
};

export function makeBuilding(type, x, y) {
  return { type, x, y, r: BUILDING_DEFS[type].r, age: Math.random() * 10 };
}

export function updateBuildings(buildings, dt) {
  for (const b of buildings) b.age += dt;
}

// Collision predicate compatible with world.moveCircle's extraBlocked.
export function buildingBlockedAt(buildings) {
  return (x, y, r) =>
    buildings.some((b) => {
      const def = BUILDING_DEFS[b.type];
      return def.blocks && Math.hypot(b.x - x, b.y - y) < r + def.blockR;
    });
}

// Can a building of `type` be placed at (x, y)?
export function canPlace(world, buildings, type, x, y) {
  if (x < 30 || y < 30 || x > world.w - 30 || y > world.h - 30) return false;
  if (inPond(world, x, y, 6)) return false;
  for (const n of world.nodes) {
    if (n.kind === 'tree' && Math.hypot(n.x - x, n.y - y) < 30) return false;
    if (n.kind === 'rock' && Math.hypot(n.x - x, n.y - y) < 28) return false;
  }
  for (const b of buildings) {
    if (Math.hypot(b.x - x, b.y - y) < b.r + BUILDING_DEFS[type].r + 4) return false;
  }
  return true;
}

export function firesInRange(buildings, x, y, radius) {
  return buildings.some((b) => b.type === 'campfire' && Math.hypot(b.x - x, b.y - y) < radius);
}

// All lit points for the night lighting pass: { x, y, r }.
export function lightPoints(buildings) {
  const pts = [];
  for (const b of buildings) {
    if (b.type === 'campfire') pts.push({ x: b.x, y: b.y - 6, r: CAMPFIRE_LIGHT_RADIUS });
  }
  return pts;
}

// ---------- drawing ----------

function drawCampfire(ctx, b, t) {
  // stone ring
  ctx.fillStyle = '#8a8a80';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * 14, b.y + Math.sin(a) * 6, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // logs
  ctx.strokeStyle = '#6e4a2f';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(b.x - 9, b.y + 3);
  ctx.lineTo(b.x + 9, b.y - 2);
  ctx.moveTo(b.x - 9, b.y - 2);
  ctx.lineTo(b.x + 9, b.y + 3);
  ctx.stroke();
  // flames — three layered teardrops with a gentle flicker
  const flick = Math.sin(t * 11 + b.age * 3) * 1.6 + Math.sin(t * 23 + b.age) * 0.8;
  const flame = (w, h, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(b.x - w, b.y + 1);
    ctx.quadraticCurveTo(b.x - w * 0.7, b.y - h * 0.5, b.x + flick * 0.4, b.y - h);
    ctx.quadraticCurveTo(b.x + w * 0.7, b.y - h * 0.5, b.x + w, b.y + 1);
    ctx.quadraticCurveTo(b.x, b.y + 4, b.x - w, b.y + 1);
    ctx.fill();
  };
  flame(9, 24 + flick, '#e07840');
  flame(6, 17 - flick * 0.5, '#f2a541');
  flame(3.2, 10, '#f7d774');
  // embers
  ctx.fillStyle = 'rgba(247, 215, 116, 0.85)';
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.7 + i * 0.37 + b.age) % 1;
    ctx.globalAlpha = 1 - ph;
    ctx.beginPath();
    ctx.arc(b.x + Math.sin(ph * 9 + i * 2) * 5, b.y - 8 - ph * 26, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTent(ctx, b) {
  ctx.fillStyle = 'rgba(30, 50, 25, 0.2)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 12, 27, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // tent body — a warm canvas triangle with a darker door
  ctx.fillStyle = COLORS.tent;
  ctx.beginPath();
  ctx.moveTo(b.x - 26, b.y + 12);
  ctx.lineTo(b.x, b.y - 24);
  ctx.lineTo(b.x + 26, b.y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.tentDark;
  ctx.beginPath();
  ctx.moveTo(b.x - 9, b.y + 12);
  ctx.lineTo(b.x, b.y - 9);
  ctx.lineTo(b.x + 9, b.y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a683e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(b.x, b.y - 24);
  ctx.lineTo(b.x, b.y - 29);
  ctx.stroke();
  ctx.fillStyle = COLORS.playerScarf;
  ctx.beginPath();
  ctx.moveTo(b.x, b.y - 29);
  ctx.lineTo(b.x + 9, b.y - 26);
  ctx.lineTo(b.x, b.y - 23);
  ctx.closePath();
  ctx.fill();
}

function drawWall(ctx, b) {
  ctx.fillStyle = 'rgba(30, 50, 25, 0.2)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 9, 19, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.wall;
  ctx.beginPath();
  ctx.roundRect(b.x - 18, b.y - 12, 36, 20, 4);
  ctx.fill();
  ctx.fillStyle = COLORS.wallDark;
  ctx.fillRect(b.x - 18, b.y - 3, 36, 3);
  ctx.fillRect(b.x - 18, b.y + 4, 36, 3);
  ctx.fillStyle = '#77572f';
  ctx.fillRect(b.x - 15, b.y - 15, 5, 26);
  ctx.fillRect(b.x + 10, b.y - 15, 5, 26);
}

export function drawBuilding(ctx, b, t) {
  if (b.type === 'campfire') drawCampfire(ctx, b, t);
  else if (b.type === 'tent') drawTent(ctx, b);
  else if (b.type === 'wall') drawWall(ctx, b);
}

// Ghost preview while placing: green when valid, red when not.
export function drawPlacementGhost(ctx, type, x, y, valid, t) {
  ctx.save();
  ctx.globalAlpha = 0.55;
  const ghost = { type, x, y, r: BUILDING_DEFS[type].r, age: 0 };
  drawBuilding(ctx, ghost, t);
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = valid ? '#7dd87d' : '#e05252';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.arc(x, y, BUILDING_DEFS[type].r + 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

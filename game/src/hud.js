// hud.js — every screen-space drawing: status bars, the day clock,
// inventory, the craft panel, hints, floaters and the title / game-over /
// pause overlays. The HUD is drawn in the same rounded, warm style as the
// world so the whole game reads as one piece.

import { MAX_HEALTH, MAX_HUNGER } from './config.js';
import { ITEMS, ITEM_ORDER, RECIPES, canCraft, costText } from './items.js';

const PANEL = 'rgba(38, 34, 26, 0.72)';
const PANEL_EDGE = 'rgba(255, 244, 214, 0.35)';
const CREAM = '#fdf6e0';
const SOFT = '#e8dcbc';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PANEL;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, bg = 'rgba(20, 18, 12, 0.55)') {
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    ctx.fill();
  }
}

function heartIcon(ctx, x, y, s) {
  ctx.fillStyle = '#e05252';
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.15, y + s * 0.15, x - s * 0.55, y - s * 0.85, x, y - s * 0.2);
  ctx.bezierCurveTo(x + s * 0.55, y - s * 0.85, x + s * 1.15, y + s * 0.15, x, y + s * 0.9);
  ctx.fill();
}

function drumstickIcon(ctx, x, y, s) {
  ctx.fillStyle = '#d98a4b';
  ctx.beginPath();
  ctx.ellipse(x - s * 0.15, y - s * 0.15, s * 0.62, s * 0.5, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f2e3c6';
  ctx.lineWidth = s * 0.34;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + s * 0.25, y + s * 0.2);
  ctx.lineTo(x + s * 0.62, y + s * 0.6);
  ctx.stroke();
}

// A tiny drawn icon per item id, centred on (x, y) in a ~22px box.
export function drawItemIcon(ctx, id, x, y) {
  ctx.save();
  ctx.translate(x, y);
  const c = ITEMS[id].color;
  if (id === 'wood') {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.roundRect(-10, -4.5, 20, 9, 4.5);
    ctx.fill();
    ctx.fillStyle = '#cfa96f';
    ctx.beginPath();
    ctx.arc(7.5, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'stone') {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(0, 1, 9.5, 7.5, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.ellipse(-3, -2, 4, 2.4, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'berry') {
    ctx.fillStyle = c;
    for (const [ox, oy] of [[-4.5, 2], [4.5, 2], [0, -4.5]]) {
      ctx.beginPath();
      ctx.arc(ox, oy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#4f7f43';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.quadraticCurveTo(1, -11, 5, -11);
    ctx.stroke();
  } else if (id === 'fiber') {
    ctx.strokeStyle = c;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (const ox of [-6, 0, 6]) {
      ctx.beginPath();
      ctx.moveTo(x * 0 + ox, 8);
      ctx.quadraticCurveTo(ox + 2, 0, ox - 1, -9);
      ctx.stroke();
    }
  } else if (id === 'stew') {
    ctx.fillStyle = '#8a5a36';
    ctx.beginPath();
    ctx.roundRect(-10, -2, 20, 9, 4);
    ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(0, -2.5, 9.5, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7fae5f';
    ctx.beginPath();
    ctx.arc(-3, -3, 1.8, 0, Math.PI * 2);
    ctx.arc(3.5, -2, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'campfire') {
    ctx.fillStyle = '#e07840';
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.quadraticCurveTo(6, -2, 4, 4);
    ctx.quadraticCurveTo(2, 8, 0, 8);
    ctx.quadraticCurveTo(-2, 8, -4, 4);
    ctx.quadraticCurveTo(-6, -2, 0, -10);
    ctx.fill();
    ctx.fillStyle = '#f7d774';
    ctx.beginPath();
    ctx.arc(0, 3, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6e4a2f';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-8, 9);
    ctx.lineTo(8, 9);
    ctx.stroke();
  } else if (id === 'tent') {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(-11, 8);
    ctx.lineTo(0, -9);
    ctx.lineTo(11, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8a5a36';
    ctx.beginPath();
    ctx.moveTo(-4, 8);
    ctx.lineTo(0, -2);
    ctx.lineTo(4, 8);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'wall') {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.roundRect(-11, -6, 22, 12, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(-11, -1, 22, 2.4);
  }
  ctx.restore();
}

function drawClock(ctx, x, y, tod) {
  // circular day clock: a little dial with a sun by day, moon by night
  ctx.fillStyle = PANEL;
  ctx.beginPath();
  ctx.arc(x, y, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  const a = -Math.PI / 2 + tod * Math.PI * 2;
  const night = tod > 0.8 || tod < 0.22;
  ctx.fillStyle = night ? '#e8e4da' : '#f7d774';
  ctx.beginPath();
  ctx.arc(x + Math.cos(a) * 12.5, y + Math.sin(a) * 12.5, night ? 4.6 : 5.6, 0, Math.PI * 2);
  ctx.fill();
  if (night) {
    ctx.fillStyle = PANEL;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 12.5 + 2.4, y + Math.sin(a) * 12.5 - 1.4, 4.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawHUD(ctx, G, view) {
  const p = G.player;

  // status panel, top-left
  panel(ctx, 14, 14, 232, 64, 12);
  heartIcon(ctx, 36, 33, 9);
  bar(ctx, 56, 25, 150, 13, p.health / MAX_HEALTH, p.health < 30 ? '#e05252' : '#7fc95e');
  ctx.fillStyle = CREAM;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${Math.ceil(p.health)}`, 212, 36);
  drumstickIcon(ctx, 35, 57, 9);
  bar(ctx, 56, 49, 150, 13, p.hunger / MAX_HUNGER, p.hunger < 30 ? '#e08a3c' : '#e8b04b');
  ctx.fillText(`${Math.ceil(p.hunger)}`, 212, 60);

  // day + clock, top-right
  panel(ctx, view.w - 148, 14, 134, 52, 12);
  ctx.fillStyle = CREAM;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`Day ${G.day}`, view.w - 128, 47);
  drawClock(ctx, view.w - 40, 40, G.tod);
  if (G.weather.raining) {
    ctx.fillStyle = SOFT;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('🌧 rain', view.w - 128, 82);
  }

  // inventory bar, bottom-centre
  const slot = 52;
  const totalW = ITEM_ORDER.length * slot + (ITEM_ORDER.length - 1) * 6;
  const ix = (view.w - totalW) / 2;
  const iy = view.h - slot - 14;
  panel(ctx, ix - 10, iy - 8, totalW + 20, slot + 16, 14);
  ITEM_ORDER.forEach((id, i) => {
    const x = ix + i * (slot + 6);
    const carried = ['campfire', 'tent', 'wall'].includes(id);
    ctx.fillStyle = carried && G.placement?.type === id ? 'rgba(247, 215, 116, 0.35)' : 'rgba(255, 248, 224, 0.13)';
    ctx.beginPath();
    ctx.roundRect(x, iy, slot, slot, 10);
    ctx.fill();
    drawItemIcon(ctx, id, x + slot / 2, iy + 20);
    ctx.fillStyle = CREAM;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${G.inv.count(id)}`, x + slot / 2, iy + 45);
    ctx.textAlign = 'left';
  });

  // hint line, bottom-left
  ctx.fillStyle = 'rgba(30, 28, 20, 0.55)';
  ctx.font = '12.5px system-ui, sans-serif';
  const hint = G.placement
    ? 'Click or F to place · Esc to cancel'
    : 'WASD move · E gather · Q berry · R stew · C craft · F build';
  const wHint = ctx.measureText(hint).width + 20;
  ctx.beginPath();
  ctx.roundRect(14, view.h - 34, wHint, 22, 8);
  ctx.fill();
  ctx.fillStyle = SOFT;
  ctx.fillText(hint, 24, view.h - 19);

  if (G.craftOpen) drawCraftPanel(ctx, G, view);
}

// The craft panel: recipe rows; returns nothing, hit-testing lives in
// main.js via craftRowRects so clicks and drawing never disagree.
export function craftRowRects(view) {
  const w = 400;
  const h = 66 + RECIPES.length * 56;
  const x = (view.w - w) / 2;
  const y = (view.h - h) / 2;
  return RECIPES.map((_, i) => ({ x: x + 14, y: y + 52 + i * 56, w: w - 28, h: 48 }));
}

export function drawCraftPanel(ctx, G, view) {
  const w = 400;
  const h = 66 + RECIPES.length * 56;
  const x = (view.w - w) / 2;
  const y = (view.h - h) / 2;
  panel(ctx, x, y, w, h, 16);
  ctx.fillStyle = CREAM;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🔨 Crafting', view.w / 2, y + 32);
  ctx.textAlign = 'left';
  const rects = craftRowRects(view);
  RECIPES.forEach((recipe, i) => {
    const r = rects[i];
    const ok = canCraft(G.inv, recipe, G.nearFire);
    ctx.fillStyle = ok ? 'rgba(255, 248, 224, 0.16)' : 'rgba(255, 248, 224, 0.06)';
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 9);
    ctx.fill();
    drawItemIcon(ctx, recipe.gives, r.x + 24, r.y + 24);
    ctx.fillStyle = ok ? CREAM : 'rgba(232, 220, 188, 0.55)';
    ctx.font = 'bold 14.5px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${recipe.name}`, r.x + 48, r.y + 21);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = ok ? SOFT : 'rgba(232, 220, 188, 0.5)';
    const needFire = recipe.needsFire && !G.nearFire;
    ctx.fillText(needFire ? `${costText(recipe)} · needs a campfire` : `${costText(recipe)} · ${recipe.blurb}`, r.x + 48, r.y + 39);
  });
  ctx.fillStyle = SOFT;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Click a row or press 1–4 · C or Esc to close', view.w / 2, y + h - 10);
  ctx.textAlign = 'left';
}

// World-space pickup floaters ("+1 Wood"), rising and fading.
export function drawFloaters(ctx, floaters) {
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of floaters) {
    ctx.fillStyle = `rgba(253, 246, 224, ${Math.max(0, 1 - f.t / f.life)})`;
    ctx.strokeStyle = `rgba(40, 60, 30, ${0.6 * Math.max(0, 1 - f.t / f.life)})`;
    ctx.lineWidth = 3;
    const y = f.y - f.t * 34;
    ctx.strokeText(f.text, f.x, y);
    ctx.fillText(f.text, f.x, y);
  }
  ctx.textAlign = 'left';
}

// A centred dim + panel used by the title, game-over and pause screens.
export function drawCenterOverlay(ctx, view, title, lines, accent = '#f7d774') {
  ctx.fillStyle = 'rgba(16, 22, 14, 0.52)';
  ctx.fillRect(0, 0, view.w, view.h);
  const w = 520;
  const h = 118 + lines.length * 27;
  const x = (view.w - w) / 2;
  const y = (view.h - h) / 2;
  panel(ctx, x, y, w, h, 20);
  ctx.fillStyle = accent;
  ctx.font = 'bold 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, view.w / 2, y + 66);
  ctx.fillStyle = CREAM;
  ctx.font = '15.5px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, view.w / 2, y + 104 + i * 27);
  });
  ctx.textAlign = 'left';
}

export function drawTitleScreen(ctx, view) {
  drawCenterOverlay(ctx, view, '🌲 Ember Grove', [
    'A cozy forest survival — gather by day, keep the fire lit by night.',
    '',
    'WASD / arrows — move        E — gather        Q — eat a berry',
    'R — eat stew        C — craft        F — place a building',
    'Foxes stalk after dark. They will not cross the firelight.',
    '',
    'Click or press Enter to begin',
  ]);
}

export function drawGameOverScreen(ctx, G, view) {
  drawCenterOverlay(
    ctx,
    view,
    'The Grove Goes Quiet',
    [
      `You survived ${G.day} day${G.day === 1 ? '' : 's'} in Ember Grove.`,
      `Gathered ${G.stats.gathered} resources · crafted ${G.stats.crafted} items`,
      `Score: ${G.score}`,
      '',
      'Press Enter to try again',
    ],
    '#e08a6b',
  );
}

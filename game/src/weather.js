// weather.js — the day/night light curve, per-day rain, fireflies and
// falling leaves. Also owns the night-lighting render pass.

import { RAIN_CHANCE, COLORS } from './config.js';
import { streamFor, randRange } from './random.js';

// Darkness (0 = full day, ~0.8 = deep night) for a time-of-day fraction.
// Keyframes: night → dawn → day → dusk → night.
const LIGHT_KEYS = [
  [0.0, 0.8],
  [0.18, 0.8],
  [0.3, 0.0],
  [0.68, 0.0],
  [0.8, 0.55],
  [0.88, 0.8],
  [1.0, 0.8],
];

export function darknessAt(tod) {
  for (let i = 0; i < LIGHT_KEYS.length - 1; i++) {
    const [t0, v0] = LIGHT_KEYS[i];
    const [t1, v1] = LIGHT_KEYS[i + 1];
    if (tod >= t0 && tod <= t1) {
      const f = (tod - t0) / Math.max(0.0001, t1 - t0);
      return v0 + (v1 - v0) * f;
    }
  }
  return 0.8;
}

export function isNightAt(tod) {
  return darknessAt(tod) > 0.35;
}

// Warm tint for dawn/dusk (0 = none, 1 = full golden).
export function goldenAt(tod) {
  const bump = (center, width) => Math.max(0, 1 - Math.abs(tod - center) / width);
  return Math.max(bump(0.27, 0.07), bump(0.74, 0.08));
}

export function rainOnDay(seed, day) {
  const rng = streamFor(seed, 101);
  let rain = false;
  for (let d = 1; d <= day; d++) rain = rng() < RAIN_CHANCE;
  return rain;
}

export function createWeather(seed) {
  const rng = streamFor(seed, 777);
  const fireflies = [];
  for (let i = 0; i < 42; i++) {
    fireflies.push({
      x: randRange(rng, 60, 2540),
      y: randRange(rng, 60, 1840),
      ph: rng() * Math.PI * 2,
      sp: randRange(rng, 0.4, 1.1),
    });
  }
  const leaves = [];
  for (let i = 0; i < 26; i++) {
    leaves.push({
      x: rng() * 2600,
      y: rng() * 1900,
      ph: rng() * Math.PI * 2,
      sp: randRange(rng, 6, 15),
    });
  }
  const raindrops = [];
  for (let i = 0; i < 130; i++) {
    raindrops.push({ x: rng(), y: rng(), sp: randRange(rng, 620, 900), len: randRange(rng, 9, 17) });
  }
  return { fireflies, leaves, raindrops, raining: false, t: 0 };
}

export function updateWeather(weather, dt, day, seed) {
  weather.t += dt;
  weather.raining = rainOnDay(seed, day);
  for (const f of weather.fireflies) {
    f.x += Math.sin(weather.t * f.sp + f.ph) * 7 * dt;
    f.y += Math.cos(weather.t * f.sp * 0.8 + f.ph) * 5 * dt;
  }
  for (const l of weather.leaves) {
    l.y += l.sp * dt;
    l.x += Math.sin(weather.t * 0.9 + l.ph) * 12 * dt;
    if (l.y > 1920) {
      l.y = -20;
      l.x = (l.x + 317) % 2600;
    }
  }
}

// Ambient particles that live above the ground but under the HUD.
export function drawAmbient(ctx, weather, cam, view, darkness) {
  // falling leaves by day
  if (darkness < 0.5) {
    ctx.fillStyle = 'rgba(196, 141, 74, 0.7)';
    for (const l of weather.leaves) {
      if (l.x < cam.x - 8 || l.x > cam.x + view.w + 8 || l.y < cam.y - 8 || l.y > cam.y + view.h + 8) continue;
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(Math.sin(weather.t + l.ph) * 0.9);
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.4, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  // fireflies by night
  if (darkness > 0.3) {
    for (const f of weather.fireflies) {
      if (f.x < cam.x - 8 || f.x > cam.x + view.w + 8 || f.y < cam.y - 8 || f.y > cam.y + view.h + 8) continue;
      const glow = 0.35 + 0.65 * Math.abs(Math.sin(weather.t * 1.6 + f.ph));
      ctx.fillStyle = `rgba(247, 231, 140, ${0.75 * glow * Math.min(1, darkness)})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawRain(ctx, weather, view) {
  if (!weather.raining) return;
  ctx.fillStyle = COLORS.rainTint;
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.strokeStyle = 'rgba(210, 228, 244, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (const d of weather.raindrops) {
    const x = ((d.x * view.w + weather.t * 60) % (view.w + 40)) - 20;
    const y = (d.y * view.h + weather.t * d.sp) % (view.h + 30);
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y + d.len);
  }
  ctx.stroke();
}

// The night pass: a darkness layer with soft holes cut where the light
// is (campfires + a small glow around the player), drawn in screen space.
// `lights` are world-space { x, y, r }; cam/view convert them.
export function drawNightOverlay(ctx, view, cam, darkness, lights) {
  if (darkness <= 0.01) return;
  const off = drawNightOverlay._canvas ?? (drawNightOverlay._canvas = document.createElement('canvas'));
  if (off.width !== view.w || off.height !== view.h) {
    off.width = view.w;
    off.height = view.h;
  }
  const octx = off.getContext('2d');
  octx.clearRect(0, 0, view.w, view.h);
  octx.fillStyle = COLORS.night;
  octx.globalAlpha = darkness;
  octx.fillRect(0, 0, view.w, view.h);
  octx.globalAlpha = 1;
  octx.globalCompositeOperation = 'destination-out';
  for (const l of lights) {
    const sx = l.x - cam.x;
    const sy = l.y - cam.y;
    const g = octx.createRadialGradient(sx, sy, l.r * 0.15, sx, sy, l.r);
    g.addColorStop(0, 'rgba(0,0,0,0.95)');
    g.addColorStop(0.65, 'rgba(0,0,0,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = g;
    octx.beginPath();
    octx.arc(sx, sy, l.r, 0, Math.PI * 2);
    octx.fill();
  }
  octx.globalCompositeOperation = 'source-over';
  ctx.drawImage(off, 0, 0);

  // warm tint pooled inside each light
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const l of lights) {
    const sx = l.x - cam.x;
    const sy = l.y - cam.y;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, l.r);
    g.addColorStop(0, `rgba(255, 166, 66, ${0.13 * darkness + 0.04})`);
    g.addColorStop(1, 'rgba(255, 166, 66, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, l.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

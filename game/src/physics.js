// physics.js — stone motion on the sheet: ice friction, handle curl that
// grows as the stone slows, sweeping that cuts both, and equal-mass
// elastic collisions with a little spin handed over. Pure and headless:
// the game, the AI, the trajectory preview and selftest.mjs all run this
// exact code, so what is previewed is what happens.

import { PHYS, STONE_R, HACK_X, CENTER_Y, BACK_X, SIDE_TOP, SIDE_BOT, ICE } from './config.js';

let nextId = 1;
export function makeStone(team, x, y) {
  return { id: nextId++, team, x, y, vx: 0, vy: 0, spin: 0, curl: 0,
           angle: 0, moving: false, out: false, touched: false, delivered: false };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

// A release from the hack: aimAngle is radians off the centre line
// (positive = toward the bottom of the sheet), weight is release speed,
// curl is the handle in [-1, 1] (sign = bend direction, size = amount).
export function releaseStone(team, aimAngle, weight, curl) {
  const s = makeStone(team, HACK_X, CENTER_Y);
  s.vx = Math.cos(aimAngle) * weight;
  s.vy = Math.sin(aimAngle) * weight;
  s.curl = curl;
  s.spin = curl * 2.2;
  s.moving = true;
  s.delivered = true;
  return s;
}

export function speedOf(s) { return Math.hypot(s.vx, s.vy); }
export function anyMoving(stones) { return stones.some((s) => s.moving && !s.out); }

// Lateral curl acceleration for a stone at a given speed. Sweeping is the
// honest cause in the caption: it multiplies this down (straighter line)
// and multiplies friction down too (longer run).
export function curlAccel(stone, speed, sweeping) {
  const grow = PHYS.curlRefSpeed / (speed + 55);   // bends more as it slows
  const a = stone.curl * PHYS.curlBase * grow;
  return sweeping ? a * PHYS.sweepCurl : a;
}
export function frictionDecel(sweeping) {
  return PHYS.friction * (sweeping ? PHYS.sweepFriction : 1);
}

// Advance every stone by dt. opts.sweepId marks the stone being swept.
// Returns collision events [{a, b, impact}] for sound and takeout calls.
export function stepStones(stones, dt, opts = {}) {
  const events = [];
  for (const s of stones) {
    if (!s.moving || s.out) continue;
    const speed = speedOf(s);
    if (speed < PHYS.restSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    const sweeping = opts.sweepId === s.id;
    const ux = s.vx / speed, uy = s.vy / speed;
    // Curl acts perpendicular to travel, to the handle side.
    const lat = curlAccel(s, speed, sweeping);
    s.vx += -uy * lat * dt;
    s.vy += ux * lat * dt;
    // Friction opposes travel and can stop the stone dead.
    const ns = Math.max(0, speed - frictionDecel(sweeping) * dt);
    const sp2 = speedOf(s) || 1;
    s.vx = s.vx / sp2 * ns; s.vy = s.vy / sp2 * ns;
    s.x += s.vx * dt; s.y += s.vy * dt;
    s.angle += s.spin * dt;
    s.spin *= Math.max(0, 1 - PHYS.spinDecay * dt);
    if (ns <= PHYS.restSpeed) { s.vx = 0; s.vy = 0; s.moving = false; }
    // Out of play: fully past the back line, over a side line, or off the
    // delivery end. Removed stones never come back (FGZ aside, in rules).
    if (s.x - STONE_R > BACK_X || s.y - STONE_R < SIDE_TOP - 26 ||
        s.y + STONE_R > SIDE_BOT + 26 || s.x + STONE_R < ICE.x) {
      s.out = true; s.moving = false; s.vx = 0; s.vy = 0;
    }
  }
  // Collisions: equal masses, so the normal velocity components swap
  // (scaled by restitution) and momentum is conserved.
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy, min = STONE_R * 2;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      const push = (min - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const van = a.vx * nx + a.vy * ny, vbn = b.vx * nx + b.vy * ny;
      if (van - vbn <= 0) continue;               // already separating
      const e = PHYS.restitution;
      const van2 = ((1 - e) * van + (1 + e) * vbn) / 2;
      const vbn2 = ((1 + e) * van + (1 - e) * vbn) / 2;
      a.vx += (van2 - van) * nx; a.vy += (van2 - van) * ny;
      b.vx += (vbn2 - vbn) * nx; b.vy += (vbn2 - vbn) * ny;
      // A struck stone takes a little of the striker's handle.
      const give = (a.spin - b.spin) * PHYS.spinTransfer;
      a.spin -= give; b.spin += give;
      b.curl = Math.max(-1, Math.min(1, b.spin / 2.2));
      a.touched = true; b.touched = true;
      if (speedOf(a) >= PHYS.restSpeed) a.moving = true;
      if (speedOf(b) >= PHYS.restSpeed) b.moving = true;
      events.push({ a: a.id, b: b.id, impact: van - vbn });
    }
  }
  return events;
}

// Run a whole delivery to rest on a clone. Used by the AI to judge
// candidate shots, by the aim preview to draw an honest line, and by
// selftest.mjs to measure sweeping. The input stones are not touched.
export function simulateShot(stones, delivered, opts = {}) {
  const sim = cloneStones(stones);
  const shot = { ...delivered };
  sim.push(shot);
  const path = [{ x: shot.x, y: shot.y }];
  const dt = 1 / 240;
  let collisions = 0, t = 0;
  while (anyMoving(sim) && t < 30) {
    const ev = stepStones(sim, dt, { sweepId: opts.sweep ? shot.id : -1 });
    collisions += ev.length;
    t += dt;
    if (path.length === 0 || Math.hypot(shot.x - path[path.length - 1].x,
        shot.y - path[path.length - 1].y) > 14) path.push({ x: shot.x, y: shot.y });
  }
  return { stones: sim.filter((s) => !s.out), all: sim, shot, path, collisions, time: t };
}

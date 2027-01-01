// ai.js — the teal skip. It does not cheat: it builds candidate draws,
// guards and takeouts, plays each one out with the real physics on a
// clone of the sheet, scores the position that results, and calls the
// best. Difficulty is how many candidates it weighs and how much release
// error creeps in afterwards.

import { CALLS, HOUSE, HACK_X, CENTER_Y, DIFFICULTIES } from './config.js';
import { releaseStone, simulateShot } from './physics.js';
import { scoreEnd, distToButton, inHouse, inFreeGuardZone, otherTeam,
         freeGuardViolation } from './rules.js';

const angleTo = (x, y) => Math.atan2(y - CENTER_Y, x - HACK_X);

// How good a resting position is for `team`: projected score first, then
// shot rock, stones in the house, guards standing, and closeness.
export function evaluate(stones, team) {
  const foe = otherTeam(team);
  const proj = scoreEnd(stones);
  let v = 0;
  if (proj.scorer === team) v += proj.points * 10;
  else if (proj.scorer === foe) v -= proj.points * 10;
  const live = stones.filter((s) => !s.out);
  const best = (t) => Math.min(...live.filter((s) => s.team === t)
    .map(distToButton), Infinity);
  const mine = best(team), theirs = best(foe);
  if (mine < theirs) v += 4; else if (theirs < mine) v -= 4;
  v += Math.max(-3, Math.min(3, (theirs - mine) / 45));
  for (const s of live) {
    if (inHouse(s)) v += s.team === team ? 0.7 : -0.7;
    else if (inFreeGuardZone(s)) v += s.team === team ? 1.1 : -1.1;
  }
  return v;
}

function candidates(stones, team, limit) {
  const list = [];
  const foe = otherTeam(team);
  // Draws: at the button and either side of it, both handles.
  for (const dy of [-46, -22, 0, 22, 46]) {
    for (const curl of [-0.6, 0.6]) {
      list.push({ call: 'draw', aimAngle: angleTo(HOUSE.x, HOUSE.y + dy) - curl * 0.035,
                  weight: 256, curl });
    }
  }
  list.push({ call: 'draw', aimAngle: 0, weight: 248, curl: 0 });
  list.push({ call: 'draw', aimAngle: 0, weight: 264, curl: 0 });
  // Guards: centre and corner, in front of the house.
  for (const dy of [-58, 0, 58]) {
    list.push({ call: 'guard', aimAngle: angleTo(552, CENTER_Y + dy),
                weight: 214, curl: dy === 0 ? 0.25 : Math.sign(dy) * 0.4 });
  }
  // Takeouts: every opponent stone in or near the house, two weights.
  const targets = stones.filter((s) => s.team === foe && !s.out &&
    distToButton(s) < HOUSE.r + 70);
  for (const t of targets) {
    for (const weight of [368, 424]) {
      list.push({ call: 'takeout', aimAngle: angleTo(t.x, t.y), weight, curl: 0.12 });
      list.push({ call: 'takeout', aimAngle: angleTo(t.x, t.y - 10), weight, curl: -0.12 });
    }
  }
  // Freeze / tap draws onto an opponent stone when one sits shot.
  for (const t of targets.slice(0, 2)) {
    list.push({ call: 'draw', aimAngle: angleTo(t.x - 20, t.y), weight: 282, curl: 0.2 });
  }
  // Interleave by call so a small candidate budget (ROOKIE) still
  // considers draws, guards and takeouts, never draws alone.
  const cap = Math.max(limit, 3);
  const byCall = { draw: [], guard: [], takeout: [] };
  for (const c of list) byCall[c.call].push(c);
  const mixed = [];
  while (mixed.length < cap &&
      (byCall.draw.length || byCall.guard.length || byCall.takeout.length)) {
    for (const k of ['draw', 'guard', 'takeout']) {
      if (byCall[k].length && mixed.length < cap) mixed.push(byCall[k].shift());
    }
  }
  return mixed;
}

// Choose and return a shot {call, aimAngle, weight, curl, value, why}.
export function chooseShot({ stones, team, deliveryIndex, difficulty = 1, rng }) {
  const diff = DIFFICULTIES[difficulty] || DIFFICULTIES[1];
  let best = null;
  for (const c of candidates(stones, team, diff.candidates)) {
    const stone = releaseStone(team, c.aimAngle, c.weight, c.curl);
    const res = simulateShot(stones, stone, { sweep: rng.next() < diff.sweepChance });
    let value = evaluate(res.stones, team);
    // A weaker skip misjudges which candidate is best (ROOKIE only;
    // CLUB/PRO rank exactly, choiceNoise 0).
    if (diff.choiceNoise) value += rng.jitter(diff.choiceNoise);
    // Late in an end, removing their shot rock beats freezing onto it:
    // a tap can leave the rock counting, a takeout cannot.
    const foeShot = stones.some((s) => s.team !== team && inHouse(s));
    if (c.call === 'takeout' && foeShot && deliveryIndex >= 6) value += 1.5;
    // A free-guard-zone foul wastes the stone: never call it on purpose.
    if (freeGuardViolation({ deliveryIndex, thrower: team, before: stones,
        after: res.all, deliveredId: stone.id })) value -= 60;
    if (!best || value > best.value) best = { ...c, value };
  }
  // Release error, smaller for stronger skips.
  best.weight += rng.jitter(diff.noise);
  best.aimAngle += rng.jitter(diff.noise * 0.00045);
  best.why = best.call === 'takeout' ? 'remove the shot rock'
    : best.call === 'guard' ? 'guard the house' : 'draw to the button';
  return best;
}

export { CALLS };

// selftest.mjs — headless proof that every claim on the poster is wired:
// sweeping really holds the line (farther + straighter, numbers printed),
// weight bands land where the meter says, scoring/hammer/FGZ/hog rules
// hold, the AI calls sensibly, and the HUD really draws END/HAMMER/SCORE.
// Run: node selftest.mjs

import { CALLS, HOUSE, CENTER_Y, HACK_X } from './game/src/config.js';
import { makeStone, releaseStone, simulateShot, stepStones } from './game/src/physics.js';
import { scoreEnd, nextHammer, hogViolation, freeGuardViolation,
         applyFreeGuardRestore, distToButton, inHouse } from './game/src/rules.js';
import { chooseShot } from './game/src/ai.js';
import { newMatch, setCall, throwStone, updateMatch } from './game/src/match.js';
import { stagedState } from './game/src/staging.js';
import { drawSheet } from './game/src/render-sheet.js';
import { drawBackground, drawHud } from './game/src/render-hud.js';
import { makeRng } from './game/src/rng.js';

let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => {
  if (cond) { pass++; console.log(`  PASS ${name} ${extra}`); }
  else { fail++; console.log(`  FAIL ${name} ${extra}`); }
};
const stoneAt = (team, x, y) => makeStone(team, x, y);
const drawWeight = (CALLS.draw.band[0] + CALLS.draw.band[1]) / 2;

console.log('— weight bands & physics —');
ok('bands ordered guard < draw < takeout',
  CALLS.guard.band[1] < CALLS.draw.band[0] && CALLS.draw.band[1] < CALLS.takeout.band[0]);
{
  const res = simulateShot([], releaseStone('crimson', 0, drawWeight, 0));
  ok('draw-band weight stops in the house near the button',
    inHouse(res.shot) && distToButton(res.shot) < 60,
    `(stopped ${distToButton(res.shot).toFixed(1)}px from button)`);
}
{
  const gw = (CALLS.guard.band[0] + CALLS.guard.band[1]) / 2;
  const res = simulateShot([], releaseStone('crimson', 0, gw, 0));
  ok('guard-band weight stops in front of the house',
    res.shot.x > 302 && distToButton(res.shot) > HOUSE.r,
    `(stopped x=${res.shot.x.toFixed(0)})`);
}
{
  const target = stoneAt('teal', HOUSE.x, HOUSE.y);
  const tw = (CALLS.takeout.band[0] + CALLS.takeout.band[1]) / 2;
  const res = simulateShot([target], releaseStone('crimson', 0, tw, 0));
  const t = res.all.find((s) => s.id === target.id);
  ok('takeout-band weight removes the target from the house',
    res.collisions >= 1 && (t.out || !inHouse(t)),
    `(target ended x=${t.x.toFixed(0)} out=${t.out})`);
}
{
  // The caption claim, measured: same stone, same handle, swept vs not.
  const plain = simulateShot([], releaseStone('crimson', 0, drawWeight, 0.8));
  const swept = simulateShot([], releaseStone('crimson', 0, drawWeight, 0.8), { sweep: true });
  const dev = (r) => Math.abs(r.shot.y - CENTER_Y);
  console.log(`  sweep measure: no-sweep x=${plain.shot.x.toFixed(1)} dev=${dev(plain).toFixed(1)}px; ` +
    `swept x=${swept.shot.x.toFixed(1)} dev=${dev(swept).toFixed(1)}px`);
  ok('swept stone runs farther', swept.shot.x > plain.shot.x + 20);
  ok('swept stone deviates less (holds the line)', dev(swept) < dev(plain) - 8);
  ok('curl bends the stone off the centre line', dev(plain) > 25);
}
{
  // Collision: equal masses, momentum conserved, target takes the pace.
  const a = releaseStone('crimson', 0, 300, 0); a.x = 600; a.y = CENTER_Y;
  const b = stoneAt('teal', 640, CENTER_Y);
  const before = a.vx + b.vx;
  for (let i = 0; i < 240 && b.vx === 0; i++) stepStones([a, b], 1 / 240);
  ok('collision transfers momentum to the struck stone',
    b.vx > 200 && Math.abs((a.vx + b.vx) - before) < 30,
    `(striker vx=${a.vx.toFixed(0)}, struck vx=${b.vx.toFixed(0)})`);
}

console.log('— rules —');
{
  const stones = [stoneAt('crimson', HOUSE.x + 10, HOUSE.y),
    stoneAt('crimson', HOUSE.x - 30, HOUSE.y + 10),
    stoneAt('teal', HOUSE.x + 55, HOUSE.y),
    stoneAt('teal', 560, CENTER_Y)];
  const r = scoreEnd(stones);
  ok('scoring: only closest team, count inside opponent best',
    r.scorer === 'crimson' && r.points === 2, `(${r.scorer} ${r.points})`);
  ok('blank end when house is empty',
    scoreEnd([stoneAt('teal', 560, CENTER_Y)]).scorer === null);
  ok('hammer passes to non-scorer', nextHammer('crimson', 'crimson') === 'teal');
  ok('blank end keeps hammer', nextHammer('teal', null) === 'teal');
}
{
  const short = releaseStone('crimson', 0, 120, 0);
  const res = simulateShot([], short);
  ok('hog rule: short and untouched is a violation', hogViolation(res.shot));
  const touched = { ...res.shot, touched: true };
  ok('hog rule: touched stone may stay short', !hogViolation(touched));
}
{
  const guard = stoneAt('teal', 560, CENTER_Y);
  const before = [guard];
  const tw = (CALLS.takeout.band[0] + CALLS.takeout.band[1]) / 2;
  const shot = releaseStone('crimson', 0, tw, 0);
  const res = simulateShot(before, shot);
  const foul = freeGuardViolation({ deliveryIndex: 2, thrower: 'crimson',
    before, after: res.all, deliveredId: shot.id });
  ok('FGZ: taking out a protected guard is a foul', !!foul);
  const restored = applyFreeGuardRestore(before, shot.id);
  ok('FGZ remedy restores guard, removes delivered stone',
    restored.length === 1 && restored[0].x === 560);
  ok('FGZ lifts after the first four deliveries',
    !freeGuardViolation({ deliveryIndex: 5, thrower: 'crimson',
      before, after: res.all, deliveredId: shot.id }));
}

console.log('— AI —');
{
  const empty = chooseShot({ stones: [], team: 'teal', deliveryIndex: 0,
    difficulty: 1, rng: makeRng(7) });
  ok('AI draws when the house is empty', empty.call === 'draw', `(${empty.call})`);
  const shotRock = [stoneAt('crimson', HOUSE.x, HOUSE.y)];
  const reply = chooseShot({ stones: shotRock, team: 'teal', deliveryIndex: 9,
    difficulty: 2, rng: makeRng(11) });
  ok('AI takes out an open shot rock late in the end',
    reply.call === 'takeout', `(${reply.call} w=${reply.weight.toFixed(0)})`);
}

console.log('— match flow —');
{
  const s = newMatch(42);
  ok('match starts end 1, AI leads (player holds hammer)',
    s.end === 1 && s.hammer === 'crimson' && s.phase === 'ai');
  for (let i = 0; i < 60 * 40 && s.phase !== 'aim'; i++) updateMatch(s, 1 / 60);
  ok('AI delivery completes and turn reaches the player', s.phase === 'aim',
    `(stones on sheet: ${s.stones.length})`);
  setCall(s, 'draw');
  throwStone(s);
  let swept = false;
  for (let i = 0; i < 60 * 30 && s.phase === 'slide'; i++) {
    s.sweepHeld = true;
    updateMatch(s, 1 / 60);
    if (s.trail.length > 4) swept = true;
  }
  ok('player throw slides, sweeps with a brush trail, and resolves',
    swept && s.phase !== 'slide', `(delivery now ${s.delivery})`);
}

console.log('— render smoke —');
{
  const texts = [];
  const grad = { addColorStop() {} };
  const ctx = new Proxy({}, {
    get: (t, p) => {
      if (p === 'fillText') return (txt) => texts.push(String(txt));
      if (p === 'measureText') return (txt) => ({ width: String(txt).length * 9 });
      if (p === 'createLinearGradient' || p === 'createRadialGradient') return () => grad;
      if (p in t) return t[p];
      return () => {};
    },
    set: (t, p, v) => { t[p] = v; return true; },
  });
  let threw = null;
  try {
    for (const n of [1, 2, 3, 4]) {
      const s = stagedState(n);
      drawBackground(ctx); drawSheet(ctx, s); drawHud(ctx, s);
    }
  } catch (e) { threw = e; }
  ok('all four staged scenes render without error', !threw, threw ? String(threw) : '');
  for (const word of ['END', 'HAMMER', 'SCORE', 'SCOREBOARD', 'SWEEP',
      'SWEEPING HOLDS THE LINE', 'HOUSE', 'GUARD', 'DRAW', 'TAKEOUT']) {
    ok(`HUD/sheet draws "${word}"`, texts.some((t) => t.includes(word)));
  }
  ok('cover shows both teams and a brush trail', (() => {
    const s = stagedState(1);
    return s.stones.some((v) => v.team === 'crimson') &&
      s.stones.some((v) => v.team === 'teal') && s.trail.length > 10 && s.sweeping;
  })());
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

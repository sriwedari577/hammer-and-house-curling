// selftest.mjs — headless proof that every claim on the poster is wired:
// sweeping really holds the line (farther + straighter, numbers printed),
// weight bands land where the meter says, scoring/hammer/FGZ/hog rules
// hold, the AI calls sensibly, and the HUD really draws END/HAMMER/SCORE.
// Run: node selftest.mjs

import { CALLS, HOUSE, CENTER_Y, HACK_X, ICE, DIFFICULTIES } from './game/src/config.js';
import { makeStone, releaseStone, simulateShot, stepStones } from './game/src/physics.js';
import { scoreEnd, nextHammer, hogViolation, freeGuardViolation,
         applyFreeGuardRestore, distToButton, inHouse,
         inFreeGuardZone } from './game/src/rules.js';
import { chooseShot } from './game/src/ai.js';
import { newMatch, setCall, throwStone, updateMatch, stonesLeft } from './game/src/match.js';
import { stagedState } from './game/src/staging.js';
import { drawSheet } from './game/src/render-sheet.js';
import { drawBackground, drawHud, captionPrompt } from './game/src/render-hud.js';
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

console.log('— revision regressions —');
{
  // Slide pacing: a draw's wall-clock slide is brisk (~3.5s, not ~4.7s)
  // and the stone still stops where the physics says (in the house).
  const s = newMatch(123);
  for (let i = 0; i < 60 * 40 && s.phase !== 'aim'; i++) updateMatch(s, 1 / 60);
  setCall(s, 'draw'); s.curl = 0; s.weight = 256; s.aimAngle = 0;
  const thrown = throwStone(s);
  let frames = 0;
  while (s.phase === 'slide' && frames < 60 * 30) { updateMatch(s, 1 / 60); frames++; }
  const secs = frames / 60;
  ok('draw slide takes a brisk 2.5-4.0s of wall time', secs > 2.5 && secs < 4.0,
    `(${secs.toFixed(2)}s)`);
  ok('paced slide still stops in the house', inHouse(thrown),
    `(x=${thrown.x.toFixed(0)})`);
}
{
  // A new player starts against ROOKIE; CLUB stays as strong as before.
  const s = newMatch(5);
  ok('default difficulty is ROOKIE, CLUB unchanged (noise 7)',
    DIFFICULTIES[s.difficulty].name === 'ROOKIE' && DIFFICULTIES[1].noise === 7);
}
{
  // FGZ: a guard shifted within the zone is legal; removed from the
  // zone (into the house, or out of play) is a foul.
  const guard = stoneAt('teal', 560, CENTER_Y);
  const shifted = { ...guard, x: 515, y: CENTER_Y + 45 };
  ok('FGZ: guard shifted within the zone is not a foul',
    !freeGuardViolation({ deliveryIndex: 2, thrower: 'crimson',
      before: [guard], after: [shifted], deliveredId: 9999 }));
  const intoHouse = { ...guard, x: 665, y: CENTER_Y };
  const outOfPlay = { ...guard, x: 880, y: CENTER_Y, out: true };
  ok('FGZ: guard driven into the house or out is a foul',
    !!freeGuardViolation({ deliveryIndex: 2, thrower: 'crimson',
      before: [guard], after: [intoHouse], deliveredId: 9999 }) &&
    !!freeGuardViolation({ deliveryIndex: 2, thrower: 'crimson',
      before: [guard], after: [outOfPlay], deliveredId: 9999 }));
}
{
  // Help overlay freezes physics, timers and the clock.
  const s = newMatch(43);
  s.aiTimer = 0; updateMatch(s, 1 / 60);          // AI stone away
  const stone = s.stones[0], x0 = stone.x, t0 = s.time;
  s.help = true;
  for (let i = 0; i < 120; i++) updateMatch(s, 1 / 60);
  ok('help overlay pauses the slide and the clock',
    stone.x === x0 && s.time === t0 && s.phase === 'slide');
  s.help = false;
  for (let i = 0; i < 60 * 30 && s.phase === 'slide'; i++) updateMatch(s, 1 / 60);
  ok('closing help resumes play', s.phase === 'aim');
}
{
  // stonesLeft: the sliding stone has been delivered, so it is not left.
  const s = newMatch(42);
  const beforeThrow = stonesLeft(s, 'teal');
  s.aiTimer = 0; updateMatch(s, 1 / 60);
  ok('stonesLeft drops for the team whose stone is sliding',
    beforeThrow === 6 && s.phase === 'slide' &&
    stonesLeft(s, 'teal') === 5 && stonesLeft(s, 'crimson') === 6,
    `(teal ${stonesLeft(s, 'teal')}, crimson ${stonesLeft(s, 'crimson')})`);
}
{
  // The player's own shot call is restored on their turn, not the AI's.
  const s = newMatch(77);
  s.playerCall = s.aiShot.call === 'guard' ? 'draw' : 'guard';
  const want = s.playerCall;
  for (let i = 0; i < 60 * 40 && s.phase !== 'aim'; i++) updateMatch(s, 1 / 60);
  ok('player shot call restored after the AI delivery', s.call === want,
    `(call ${s.call})`);
}
{
  // HUD honesty on the AI turn + extra-end scoreboard + FGZ tint = rule.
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
  const s = newMatch(44);                          // AI to throw
  s.weight = 213; s.curl = -0.9;                   // stale player settings
  s.aiShot = { ...s.aiShot, weight: 431, curl: 0.6, call: 'takeout' };
  s.call = 'takeout';
  drawHud(ctx, s);
  ok('HUD meters show the AI shot, not stale player values',
    texts.includes('431') && texts.includes('AI WEIGHT') &&
    !texts.includes('213') && !texts.includes('UP 0.9'));
  ok('caption prompt is contextual (no SPACE THROW on AI turn)',
    texts.includes('AI TO THROW') && !texts.includes('SPACE THROW'));
  texts.length = 0;
  const x = newMatch(45);
  x.end = 9; x.phase = 'aim';
  x.endScores = Array.from({ length: 9 }, (_, i) =>
    i === 8 ? { crimson: 2, teal: 0 } : { crimson: 1, teal: 1 });
  x.score = { crimson: 10, teal: 8 };
  drawHud(ctx, x);
  ok('scoreboard gains a column for the extra end',
    texts.includes('9') && texts.includes('TOT'));
  const sheet = await import('./game/src/render-sheet.js');
  let agree = typeof sheet.fgzTintContains === 'function', checked = 0;
  if (agree) {
    for (let gx = 280; gx <= 760; gx += 20) {
      // Grid extends past the ice top/bottom: tint and rule must agree
      // there too, not only where a live stone can rest.
      for (let gy = ICE.y - 72; gy <= ICE.y + ICE.h + 72; gy += 36) {
        if (Math.abs(Math.hypot(gx - HOUSE.x, gy - HOUSE.y) - 133) < 3) continue;
        checked++;
        if (inFreeGuardZone(stoneAt('teal', gx, gy)) !== sheet.fgzTintContains(gx, gy)) {
          agree = false;
        }
      }
    }
  }
  ok('FGZ gold tint matches the rule zone across the sheet', agree,
    `(${checked} grid points)`);
}

{
  // Wheel weight is frozen while help is open, like every other input.
  globalThis.window = { addEventListener() {} };
  const { attachInput } = await import('./game/src/input.js');
  const handlers = {};
  const canvas = { width: 1280, height: 720,
    addEventListener: (name, fn) => { handlers[name] = fn; },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) };
  const s = newMatch(46);
  s.phase = 'aim'; s.weight = 256; s.help = true;
  const previewBefore = s.preview = [{ x: 1, y: 2 }];
  attachInput(canvas, { state: s });
  handlers.wheel({ deltaY: -100, preventDefault() {} });
  ok('wheel while help open changes neither weight nor preview',
    s.weight === 256 && s.preview === previewBefore);
  s.help = false;
  handlers.wheel({ deltaY: -100, preventDefault() {} });
  ok('wheel with help closed still sets weight', s.weight === 260,
    `(weight ${s.weight})`);
  delete globalThis.window;
}
{
  // End-of-match caption: SPACE FINISH once the last end decides it,
  // SPACE NEXT END while tied (extra end) or ends remain; a blank end
  // keeps the hammer and the sub-caption must say so.
  const fin = { phase: 'score', end: 8, delivery: 12, hammer: 'teal',
    score: { crimson: 8, teal: 4 } };
  ok('caption prompt is SPACE FINISH after a decided final end',
    captionPrompt(fin) === 'SPACE FINISH', `(${captionPrompt(fin)})`);
  ok('caption prompt stays SPACE NEXT END when tied / ends remain',
    captionPrompt({ ...fin, score: { crimson: 4, teal: 4 } }) === 'SPACE NEXT END' &&
    captionPrompt({ ...fin, end: 7 }) === 'SPACE NEXT END' &&
    captionPrompt({ ...fin, end: 9, score: { crimson: 5, teal: 5 } }) === 'SPACE NEXT END');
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
  const blank = newMatch(47);
  blank.phase = 'score'; blank.end = 3; blank.banner = 'BLANK END';
  blank.endScores = [{ crimson: 1, teal: 0 }, { crimson: 0, teal: 1 },
    { crimson: 0, teal: 0 }];
  blank.score = { crimson: 1, teal: 1 };
  drawHud(ctx, blank);
  ok('blank-end sub-caption says hammer stays, not non-scorer',
    texts.includes('BLANK END — HAMMER STAYS') &&
    !texts.includes('HAMMER TO NON-SCORER'));
  texts.length = 0;
  blank.endScores[2] = { crimson: 2, teal: 0 }; blank.score.crimson = 3;
  drawHud(ctx, blank);
  ok('scored-end sub-caption still says hammer to non-scorer',
    texts.includes('HAMMER TO NON-SCORER'));
}
{
  // Slide rumble freezes with help/pause, same as the physics.
  const audio = await import('./game/src/audio.js');
  const f = audio.slideAudioState;
  ok('audio sliding is false while help or paused, true in play',
    typeof f === 'function' &&
    f({ phase: 'slide', help: true, paused: false, sweeping: true }, 300).sliding === false &&
    f({ phase: 'slide', help: false, paused: true, sweeping: true }, 300).sliding === false &&
    f({ phase: 'slide', help: false, paused: false, sweeping: false }, 300).sliding === true);
}
{
  // Scoreboard current-end highlight is exactly one column wide, even
  // when extra ends shrink colW below the old fixed 24px.
  const rects = [];
  const grad = { addColorStop() {} };
  const ctx = new Proxy({}, {
    get: (t, p) => {
      if (p === 'roundRect') return (x, y, w, h) => rects.push({ x, y, w, h });
      if (p === 'measureText') return (txt) => ({ width: String(txt).length * 9 });
      if (p === 'createLinearGradient' || p === 'createRadialGradient') return () => grad;
      if (p in t) return t[p];
      return () => {};
    },
    set: (t, p, v) => { t[p] = v; return true; },
  });
  const s = newMatch(48);
  s.end = 10; s.phase = 'aim';
  s.endScores = Array.from({ length: 10 }, () => ({ crimson: 1, teal: 0 }));
  s.score = { crimson: 10, teal: 0 };
  drawHud(ctx, s);
  const hl = rects.filter((r) => r.h === 22 && (r.y === 162 || r.y === 184));
  ok('scoreboard highlight width equals shrunken colW at end 10',
    hl.length === 2 && hl.every((r) => r.w === 22),
    `(widths ${hl.map((r) => r.w).join(',')})`);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

// match.js — the match state machine: ends, deliveries, hammer, the
// player's shot call, the AI's turn, sweeping and the brush trail, and
// applying the rules when a delivery comes to rest. Rendering reads this
// state; input.js mutates the aim fields; physics.js moves the stones.

import { CALLS, ENDS, STONES_PER_TEAM, DIFFICULTIES, DEFAULT_DIFFICULTY,
         SLIDE_TIME_SCALE, TEE_X, CENTER_Y, HACK_X } from './config.js';
import { releaseStone, stepStones, anyMoving, simulateShot, cloneStones, speedOf } from './physics.js';
import { scoreEnd, nextHammer, hogViolation, freeGuardViolation,
         applyFreeGuardRestore, throwerFor, otherTeam } from './rules.js';
import { chooseShot } from './ai.js';
import { makeRng } from './rng.js';

export function newMatch(seed = Date.now() % 2147483647) {
  const state = {
    rng: makeRng(seed), stones: [], end: 1, hammer: 'crimson',
    delivery: 0, phase: 'aim', score: { crimson: 0, teal: 0 },
    endScores: [], call: 'draw', playerCall: 'draw', aimAngle: 0, weight: 256, curl: 0.55,
    sweeping: false, sweepHeld: false, trail: [], banner: '', message: '',
    difficulty: DEFAULT_DIFFICULTY, paused: false, help: false, muted: false,
    counting: [], aiTimer: 0, aiShot: null, aiSweeps: false,
    deliveredId: -1, preStones: [], preview: [], events: [], time: 0,
    lastCall: '', winner: null,
  };
  beginDelivery(state);
  return state;
}

export const thrower = (state) => throwerFor(state.delivery, state.hammer);
export const isPlayerTurn = (state) => thrower(state) === 'crimson';
// Stones not yet delivered. The stone currently sliding has been
// delivered, so it no longer counts as left; the stone about to be
// thrown (aim / AI turn) still does.
export function stonesLeft(state, team) {
  const thrown = Math.floor(state.delivery / 2) +
    ((state.delivery % 2 === 1 && throwerFor(0, state.hammer) === team) ? 1 : 0) +
    (state.phase === 'slide' && thrower(state) === team ? 1 : 0);
  return Math.max(0, STONES_PER_TEAM - thrown);
}
export const totalDeliveries = () => STONES_PER_TEAM * 2;

// Point the aim at what the call wants: guard front, button, or the
// opponent's shot rock for a takeout. Weight snaps to the band's middle.
export function setCall(state, call) {
  state.call = call;
  state.playerCall = call;   // the player's own call, restored next turn
  const c = CALLS[call];
  state.weight = (c.band[0] + c.band[1]) / 2;
  let tx = c.aimX, ty = CENTER_Y;
  if (call === 'takeout') {
    const foes = state.stones.filter((s) => s.team === 'teal' && !s.out);
    if (foes.length) {
      const t = foes.reduce((a, b) =>
        Math.hypot(a.x - TEE_X, a.y - CENTER_Y) < Math.hypot(b.x - TEE_X, b.y - CENTER_Y) ? a : b);
      tx = t.x; ty = t.y;
    }
  }
  state.aimAngle = Math.atan2(ty - CENTER_Y, tx - HACK_X);
  refreshPreview(state);
}

// Honest trajectory preview: the real physics, run on a clone.
export function refreshPreview(state) {
  if (state.phase !== 'aim') { state.preview = []; return; }
  const ghost = releaseStone('crimson', state.aimAngle, state.weight, state.curl);
  state.preview = simulateShot(state.stones, ghost).path;
}

function beginDelivery(state) {
  state.trail = state.trail.filter((t) => t.a > 0.25);
  state.counting = [];
  if (isPlayerTurn(state)) {
    state.phase = 'aim';
    setCall(state, state.playerCall || 'draw');
    state.message = 'Your stone — call it, aim, throw.';
  } else {
    state.phase = 'ai';
    state.aiTimer = 0.85;
    state.aiShot = chooseShot({ stones: state.stones, team: 'teal',
      deliveryIndex: state.delivery, difficulty: state.difficulty, rng: state.rng });
    state.call = state.aiShot.call;
    state.message = `AI calls ${CALLS[state.aiShot.call].label} — ${state.aiShot.why}.`;
  }
}

export function throwStone(state) {
  const team = thrower(state);
  const shot = team === 'crimson'
    ? { aimAngle: state.aimAngle, weight: state.weight, curl: state.curl, call: state.call }
    : state.aiShot;
  state.preStones = cloneStones(state.stones);
  const stone = releaseStone(team, shot.aimAngle, shot.weight, shot.curl);
  state.stones.push(stone);
  state.deliveredId = stone.id;
  state.lastCall = shot.call;
  state.aiSweeps = team === 'teal' &&
    state.rng.next() < DIFFICULTIES[state.difficulty].sweepChance;
  state.phase = 'slide';
  state.preview = [];
  state.events.push({ type: 'release' });
  state.message = team === 'crimson'
    ? `${CALLS[shot.call].label} away — hold S or mouse to sweep!`
    : `AI ${CALLS[shot.call].label} away${state.aiSweeps ? ' — sweeping!' : ''}`;
  return stone;
}

function finishDelivery(state) {
  const delivered = state.stones.find((s) => s.id === state.deliveredId);
  const team = thrower(state);
  const foul = freeGuardViolation({ deliveryIndex: state.delivery, thrower: team,
    before: state.preStones, after: state.stones, deliveredId: state.deliveredId });
  if (foul) {
    state.stones = applyFreeGuardRestore(state.preStones, state.deliveredId);
    state.banner = 'FREE GUARD ZONE!';
    state.message = 'Guard restored, delivered stone removed.';
    state.events.push({ type: 'foul' });
  } else if (delivered && hogViolation(delivered)) {
    delivered.out = true;
    state.banner = 'HOGGED — REMOVED';
    state.message = 'Short of the hog line and touched nothing.';
    state.events.push({ type: 'foul' });
  } else {
    state.banner = '';
  }
  state.stones = state.stones.filter((s) => !s.out);
  state.delivery++;
  if (state.delivery >= totalDeliveries()) { finishEnd(state); return; }
  beginDelivery(state);
}

function finishEnd(state) {
  const res = scoreEnd(state.stones);
  const row = { crimson: 0, teal: 0 };
  if (res.scorer) { row[res.scorer] = res.points; state.score[res.scorer] += res.points; }
  state.endScores[state.end - 1] = row;
  state.counting = res.counting;
  state.phase = 'score';
  state.banner = res.scorer
    ? `${res.scorer === 'crimson' ? 'YOU SCORE' : 'AI SCORES'} ${res.points}`
    : 'BLANK END';
  const decided = state.end >= ENDS && state.score.crimson !== state.score.teal;
  state.message = decided
    ? 'Match decided. Space to finish.'
    : res.scorer
      ? `Hammer passes to ${otherTeam(res.scorer) === 'crimson' ? 'you' : 'the AI'}. Space for the next end.`
      : 'No score — hammer stays. Space for the next end.';
  state.pendingHammer = nextHammer(state.hammer, res.scorer);
  state.events.push({ type: 'score', points: res.points });
}

export function advanceAfterScore(state) {
  const tied = state.score.crimson === state.score.teal;
  if (state.end >= ENDS && !tied) {
    state.phase = 'over';
    state.winner = state.score.crimson > state.score.teal ? 'crimson' : 'teal';
    state.banner = state.winner === 'crimson' ? 'YOU WIN THE MATCH!' : 'AI WINS THE MATCH';
    state.message = `Final ${state.score.crimson}–${state.score.teal}. Press R to play again.`;
    return;
  }
  state.end++;
  state.hammer = state.pendingHammer ?? state.hammer;
  state.delivery = 0;
  state.stones = [];
  state.trail = [];
  state.banner = state.end > ENDS ? 'EXTRA END' : '';
  beginDelivery(state);
}

// One frame of match time. dt is clamped by the caller.
export function updateMatch(state, dt) {
  // Pause and the help overlay both freeze the match outright: no
  // physics, no AI timer, no trail fade, no clock.
  if (state.paused || state.help) { state.sweeping = false; return; }
  state.time += dt;
  for (const t of state.trail) t.a -= dt * 0.55;
  state.trail = state.trail.filter((t) => t.a > 0);
  if (state.phase === 'ai') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) throwStone(state);
    return;
  }
  if (state.phase !== 'slide') { state.sweeping = false; return; }
  const delivered = state.stones.find((s) => s.id === state.deliveredId);
  const mine = thrower(state) === 'crimson';
  state.sweeping = !!(delivered && delivered.moving &&
    (mine ? state.sweepHeld : state.aiSweeps && delivered.x < TEE_X));
  // Substep so fast takeouts never tunnel through a stone. Physics time
  // runs at SLIDE_TIME_SCALE for pacing; where stones stop is unchanged.
  const pdt = dt * SLIDE_TIME_SCALE;
  const steps = Math.max(1, Math.ceil(pdt / (1 / 240)));
  for (let i = 0; i < steps; i++) {
    const ev = stepStones(state.stones, pdt / steps,
      { sweepId: state.sweeping ? state.deliveredId : -1 });
    for (const e of ev) state.events.push({ type: 'click', impact: e.impact });
  }
  if (state.sweeping && delivered) {
    // Brush marks either side of the running stone: the visible trail.
    const sp = speedOf(delivered) || 1;
    const px = -delivered.vy / sp, py = delivered.vx / sp;
    const wiggle = Math.sin(state.time * 46) * 7;
    state.trail.push({ x: delivered.x + px * (24 + wiggle), y: delivered.y + py * (24 + wiggle), a: 0.95 });
    state.trail.push({ x: delivered.x - px * (24 - wiggle), y: delivered.y - py * (24 - wiggle), a: 0.95 });
    if (state.trail.length > 340) state.trail.splice(0, state.trail.length - 340);
    state.events.push({ type: 'sweep' });
  }
  if (!anyMoving(state.stones)) finishDelivery(state);
}

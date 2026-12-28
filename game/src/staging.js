// staging.js — deterministic screenshot scenes (?shot=1..4), each built
// from a real match state and the real physics: the cover's brush trail
// is the path a swept stone actually took in simulation, the aim shot's
// dotted line is the live preview, and the scoreboard sums its rows.

import { HOUSE, CENTER_Y } from './config.js';
import { makeStone, releaseStone, simulateShot } from './physics.js';
import { newMatch, setCall, refreshPreview } from './match.js';

function place(state, team, x, y, angle = 0.4) {
  const s = makeStone(team, x, y);
  s.angle = angle;
  state.stones.push(s);
  return s;
}
function setRows(state, rows) {
  state.endScores = rows.map(([c, t]) => ({ crimson: c, teal: t }));
  state.score = { crimson: rows.reduce((a, r) => a + r[0], 0),
                  teal: rows.reduce((a, r) => a + r[1], 0) };
}

// Trail marks along a simulated path, fading behind the stone.
function trailAlong(state, path, upto) {
  const pts = path.slice(0, upto + 1);
  pts.forEach((p, i) => {
    const a = 0.25 + 0.7 * (i / Math.max(1, pts.length - 1));
    const wiggle = Math.sin(i * 1.7) * 7;
    state.trail.push({ x: p.x, y: p.y - 25 - wiggle, a });
    state.trail.push({ x: p.x, y: p.y + 25 + wiggle, a });
  });
}

function coverShot() {
  const s = newMatch(2901);
  s.end = 5; s.hammer = 'crimson'; s.delivery = 7; s.phase = 'slide';
  setRows(s, [[2, 0], [0, 1], [1, 0], [1, 2]]);
  place(s, 'teal', HOUSE.x + 14, HOUSE.y - 16, 0.9);      // shot rock
  place(s, 'crimson', HOUSE.x - 34, HOUSE.y + 30, 2.1);
  place(s, 'crimson', HOUSE.x + 44, HOUSE.y + 42, 1.2);
  place(s, 'teal', HOUSE.x - 62, HOUSE.y + 52, 2.8);
  place(s, 'teal', 562, CENTER_Y - 64, 0.3);              // guard
  place(s, 'teal', HOUSE.x - 88, HOUSE.y - 58, 1.5);
  place(s, 'crimson', HOUSE.x + 70, HOUSE.y - 66, 0.4);
  // A swept takeout-weight stone, caught mid-run on its real path.
  const ghost = releaseStone('crimson', -0.012, 398, 0.55);
  const sim = simulateShot([], ghost, { sweep: true });
  const idx = sim.path.findIndex((p) => p.x > 478);
  const at = sim.path[Math.max(1, idx)];
  const runner = place(s, 'crimson', at.x, at.y, 0.8);
  runner.moving = true; runner.vx = 300; runner.vy = -6;
  s.deliveredId = runner.id;
  s.sweeping = true; s.call = 'takeout'; s.weight = 398; s.curl = 0.55;
  trailAlong(s, sim.path, Math.max(1, idx));
  s.message = 'End 5, hammer yours — takeout weight, brush down, line held.';
  return s;
}

function aimShot() {
  const s = newMatch(2902);
  s.end = 3; s.hammer = 'teal'; s.delivery = 4;
  setRows(s, [[1, 0], [1, 2]]);
  place(s, 'teal', HOUSE.x + 20, HOUSE.y + 24, 1.1);
  place(s, 'crimson', 574, CENTER_Y - 58, 0.5);
  place(s, 'teal', HOUSE.x - 70, HOUSE.y - 44, 2.4);
  s.phase = 'aim';
  setCall(s, 'draw');
  s.curl = 0.6; s.weight = 258; s.aimAngle = -0.038;
  refreshPreview(s);
  s.message = 'Draw called: weight in the blue band, handle set to bend in.';
  return s;
}

function takeoutShot() {
  const s = newMatch(2903);
  s.end = 6; s.hammer = 'crimson'; s.delivery = 9; s.phase = 'slide';
  setRows(s, [[2, 0], [0, 1], [1, 0], [1, 2], [0, 2]]);
  const target = place(s, 'teal', HOUSE.x - 6, HOUSE.y - 26, 0.7);
  target.moving = true; target.vx = 210; target.vy = -84;
  const striker = place(s, 'crimson', HOUSE.x - 40, HOUSE.y - 12, 1.9);
  striker.moving = true; striker.vx = 96; striker.vy = 30;
  place(s, 'crimson', HOUSE.x + 52, HOUSE.y + 38, 2.6);
  place(s, 'teal', 566, CENTER_Y + 62, 0.2);
  s.deliveredId = striker.id;
  s.sweeping = true; s.call = 'takeout'; s.weight = 412; s.curl = 0.4;
  s.banner = 'TAKEOUT!';
  const ghost = releaseStone('crimson', -0.02, 412, 0.4);
  const sim = simulateShot([], ghost, { sweep: true });
  trailAlong(s, sim.path.filter((p) => p.x < HOUSE.x - 60),
    sim.path.filter((p) => p.x < HOUSE.x - 60).length - 1);
  s.message = 'Contact! Their shot rock is leaving the house.';
  return s;
}

function scoreShot() {
  const s = newMatch(2904);
  s.end = 8; s.hammer = 'teal'; s.delivery = 12; s.phase = 'score';
  setRows(s, [[1, 0], [0, 2], [2, 0], [0, 1], [1, 0], [0, 1], [2, 0], [2, 0]]);
  const a = place(s, 'crimson', HOUSE.x + 8, HOUSE.y - 10, 0.6);
  const b = place(s, 'crimson', HOUSE.x - 38, HOUSE.y + 26, 2.2);
  place(s, 'teal', HOUSE.x + 66, HOUSE.y + 30, 1.4);
  place(s, 'teal', 578, CENTER_Y - 66, 0.9);
  place(s, 'crimson', 604, CENTER_Y + 74, 2.9);
  s.counting = [a.id, b.id];
  s.call = 'draw'; s.weight = 254; s.curl = 0.5;
  s.banner = 'YOU SCORE 2';
  s.message = 'Two counting stones ringed in gold — hammer stays with the AI.';
  return s;
}

export function stagedState(shot) {
  return { 1: coverShot, 2: aimShot, 3: takeoutShot, 4: scoreShot }[shot]?.() || null;
}

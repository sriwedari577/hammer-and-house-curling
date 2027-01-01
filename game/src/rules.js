// rules.js — the scoring and legality rules of an end, as pure functions:
// who scores and how many, who holds the hammer next, the hog line, and
// the free-guard-zone. match.js applies them; selftest.mjs proves them.

import { HOUSE, STONE_R, HOG_X, FREE_GUARD_DELIVERIES, FGZ, ICE } from './config.js';

export const otherTeam = (team) => (team === 'crimson' ? 'teal' : 'crimson');
export const distToButton = (s) => Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y);
export const inHouse = (s) => !s.out && distToButton(s) <= HOUSE.r + STONE_R * 0.5;

// A guard sits in the free guard zone: past the hog line, in front of the
// tee line, on the ice (the tint's y bounds), and not touching the house.
// The y bound cannot change a live stone's verdict: physics marks a stone
// out at y < 169 or y > 547, inside the ice's 164..552 span.
export function inFreeGuardZone(s) {
  return !s.out && s.x > FGZ.x0 && s.x < FGZ.x1 &&
    s.y >= ICE.y && s.y <= ICE.y + ICE.h && distToButton(s) > FGZ.clearR;
}

// Only the team with the stone closest to the button scores, one point for
// each of its stones in the house closer than the opponent's best. No
// stone in the house at all is a blank end.
export function scoreEnd(stones) {
  const live = stones.filter((s) => inHouse(s));
  if (!live.length) return { scorer: null, points: 0, counting: [] };
  const best = { crimson: Infinity, teal: Infinity };
  for (const s of live) best[s.team] = Math.min(best[s.team], distToButton(s));
  const scorer = best.crimson < best.teal ? 'crimson' : 'teal';
  const counting = live.filter((s) => s.team === scorer &&
    distToButton(s) < best[otherTeam(scorer)]);
  return { scorer, points: counting.length, counting: counting.map((s) => s.id) };
}

// Hammer (last stone) goes to the team that did not score; a blank end
// leaves the hammer where it was.
export function nextHammer(hammer, scorer) {
  return scorer ? otherTeam(scorer) : hammer;
}

// Hog line: a delivered stone that stops short of the hog line without
// touching another stone is removed from play.
export function hogViolation(delivered) {
  return !delivered.out && delivered.x < HOG_X && !delivered.touched;
}

// Free guard zone: during the first four deliveries, an opponent guard
// may not be removed from the zone (out of play, back past the hog line,
// or into the house). A guard merely shifted within the zone is legal
// and play stands. On a foul every stone is restored to where it lay
// before the delivery and the delivered stone is removed.
export function freeGuardViolation({ deliveryIndex, thrower, before, after, deliveredId }) {
  if (deliveryIndex >= FREE_GUARD_DELIVERIES) return null;
  const afterById = new Map(after.map((s) => [s.id, s]));
  for (const pre of before) {
    if (pre.team === thrower || !inFreeGuardZone(pre)) continue;
    const now = afterById.get(pre.id);
    if (!now || now.out || !inFreeGuardZone(now)) {
      return { guardId: pre.id, deliveredId };
    }
  }
  return null;
}

// Apply the FGZ remedy: restore the pre-delivery layout, drop the
// delivered stone. Returns a fresh stone list.
export function applyFreeGuardRestore(before, deliveredId) {
  return before.map((s) => ({ ...s, vx: 0, vy: 0, moving: false }))
    .filter((s) => s.id !== deliveredId);
}

// Stones remaining to throw, and whose turn delivery n belongs to: the
// non-hammer team leads off and the hammer team throws last.
export function throwerFor(deliveryIndex, hammer) {
  const first = otherTeam(hammer);
  return deliveryIndex % 2 === 0 ? first : hammer;
}

// config.js — every constant of Hammer & House in one place: canvas, sheet
// geometry, stone physics, shot-call weight bands, teams and colours.
// The sheet is drawn top-down and horizontal: hack on the left, house right.

export const VIEW = { w: 1280, h: 720 };

// Outer frame: a solid margin of background on every edge, artwork inset.
export const FRAME = { x: 16, y: 14, w: 1248, h: 692 };
export const TOPBAR = { x: 16, y: 14, w: 1248, h: 80 };
export const SHEET = { x: 16, y: 106, w: 884, h: 504 };   // boards + ice
export const PANEL = { x: 912, y: 106, w: 352, h: 504 };  // HUD column
export const CAPTION = { x: 16, y: 622, w: 1248, h: 84 };

// Ice playing surface inside the boards.
export const ICE = { x: 40, y: 164, w: 836, h: 388 };
export const CENTER_Y = ICE.y + ICE.h / 2;        // 358, the centre line
export const HACK_X = 108;                        // delivery point
export const HOG_X = 302;                         // hog line
export const TEE_X = 724;                         // tee line through the button
export const BACK_X = 852;                        // back line behind the house
export const HOUSE = { x: TEE_X, y: CENTER_Y, r: 116 };
export const RINGS = [116, 80, 44, 15];           // 12ft, 8ft, 4ft, button
export const SIDE_TOP = ICE.y + 14;
export const SIDE_BOT = ICE.y + ICE.h - 14;

export const STONE_R = 17;
export const ENDS = 8;
export const STONES_PER_TEAM = 6;                 // 12 stones an end
export const FREE_GUARD_DELIVERIES = 4;           // FGZ protects first 4
// Free guard zone geometry, shared by rules.js (legality) and
// render-sheet.js (the gold tint) so the picture is the rule: a stone
// centre between hog and tee lines, farther than clearR from the button.
export const FGZ = { x0: HOG_X, x1: TEE_X, clearR: HOUSE.r + STONE_R };
// Slide pacing: physics time runs this fast while a stone slides, so a
// draw takes ~3.5s of wall time instead of ~4.7s. Spatial physics (where
// stones stop, sweep effect, preview, AI simulation) is unchanged.
export const SLIDE_TIME_SCALE = 1.35;

// Physics, in pixels and seconds. Friction is a constant deceleration;
// curl is a lateral acceleration that grows as the stone slows, which is
// why a curling stone bends most near the end of its run.
export const PHYS = {
  friction: 52,          // px/s^2 of ice drag
  curlBase: 25,          // lateral accel scale at full handle
  curlRefSpeed: 150,     // speed where the curl factor is ~1
  restitution: 0.94,     // stone-on-stone bounciness
  spinTransfer: 0.10,    // fraction of spin handed over in a collision
  spinDecay: 0.25,       // 1/s
  restSpeed: 10,          // below this a stone is at rest
  sweepFriction: 0.88,   // sweeping multiplies friction by this (<1: farther)
  sweepCurl: 0.32,       // sweeping multiplies curl accel by this (straighter)
};

// Shot calls and their honest weight bands (release speed, px/s). A draw
// band stone released at the hack with no handle stops in the house; a
// guard band stone stops in front of it; a takeout band stone arrives
// with enough pace to remove a stone from the house. selftest.mjs proves
// all three against the real physics.
export const CALLS = {
  guard:   { label: 'GUARD',   key: '1', band: [196, 230], aimX: 548 },
  draw:    { label: 'DRAW',    key: '2', band: [240, 272], aimX: TEE_X },
  takeout: { label: 'TAKEOUT', key: '3', band: [332, 452], aimX: TEE_X },
};
export const WEIGHT_RANGE = [170, 470];

export const TEAMS = {
  crimson: { name: 'YOU · CRIMSON', short: 'YOU', main: '#c22430', dark: '#7e1420', light: '#ff7a6b' },
  teal:    { name: 'AI · TEAL',     short: 'AI',  main: '#0e7c86', dark: '#084e56', light: '#4fd8d2' },
};

export const COL = {
  bg: '#0b1c2c', frame: '#10283d', panel: '#132f47', panelEdge: '#2b5878',
  ice: '#dceef5', iceShade: '#c4dfec', line: '#7fa8bf', hog: '#c22430',
  ringBlue: '#2b6cb0', ringRed: '#c22430', ringWhite: '#f4fafc',
  granite: '#8d99a4', graniteDark: '#5d6a75',
  ink: '#f2f8fb', muted: '#a9c6d8', gold: '#f2b544', good: '#57d38c',
  board: '#1d425f', boardAlt: '#265273',
};

// Difficulty is release error (noise), how many candidate shots the skip
// weighs, how often it sweeps, and judgment error (choiceNoise: how far
// its ranking of candidates can stray from the true best). A new player
// starts against ROOKIE; CLUB is one T press away, PRO two.
export const DIFFICULTIES = [
  { name: 'ROOKIE', noise: 22, candidates: 5,  sweepChance: 0.15, choiceNoise: 9 },
  { name: 'CLUB',   noise: 7,  candidates: 26, sweepChance: 0.55, choiceNoise: 0 },
  { name: 'PRO',    noise: 3,  candidates: 44, sweepChance: 0.85, choiceNoise: 0 },
];
export const DEFAULT_DIFFICULTY = 0;              // ROOKIE for a new player

export const TITLE = 'HAMMER & HOUSE';
export const SUBTITLE = '8 ENDS · 12 STONES AN END · SWEEPING HOLDS THE LINE';
export const RINK = 'GULLHARBOUR FROSTLINE RINK';
export const CAPTION_LINE = 'SWEEPING HOLDS THE LINE — LESS CURL, LONGER RUN';

// Shot-call buttons in the HUD panel; render-hud draws them, input clicks them.
export const CALL_RECTS = ['guard', 'draw', 'takeout'].map((call, i) => ({
  call, x: PANEL.x + 16 + i * 108, y: 234, w: 100, h: 50,
}));
export const DIFF_RECT = { x: PANEL.x + 16, y: 486, w: 150, h: 36 };

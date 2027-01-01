// render-sheet.js — draws the rink from above: boards with fictional
// Gullharbour ads, pebbled ice, hog/tee/back lines, the house rings, the
// hack, brooms and the skip, then stones, brush trail and aim preview.

import { SHEET, ICE, HOUSE, RINGS, HACK_X, HOG_X, TEE_X, BACK_X, CENTER_Y,
         STONE_R, COL, TEAMS, RINK, FGZ } from './config.js';

export function label(ctx, text, x, y, size, color = COL.ink, align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

// Is a stone centre at (x, y) on the gold tint? Same FGZ geometry the
// tint is drawn from and rules.js judges by; selftest grids the sheet
// and checks tint and rule agree everywhere.
export function fgzTintContains(x, y) {
  return x > FGZ.x0 && x < FGZ.x1 && y >= ICE.y && y <= ICE.y + ICE.h &&
    Math.hypot(x - HOUSE.x, y - HOUSE.y) > FGZ.clearR;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

const ADS_TOP = ['GULLHARBOUR FROSTLINE', 'SEAL & SONS BROOMS', 'NORTH PIER COFFEE'];
const ADS_BOT = ['FROSTLINE RINK · EST. 1962', 'HARBOUR LIGHTS HOTEL', 'KEG & KEEL TAVERN'];

function drawBoards(ctx) {
  ctx.fillStyle = COL.board;
  rr(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 18); ctx.fill();
  ctx.strokeStyle = COL.panelEdge; ctx.lineWidth = 3; ctx.stroke();
  const seg = SHEET.w / 3;
  ADS_TOP.forEach((ad, i) => {
    ctx.fillStyle = i % 2 ? COL.boardAlt : COL.board;
    ctx.fillRect(SHEET.x + i * seg + 4, SHEET.y + 6, seg - 8, 44);
    label(ctx, ad, SHEET.x + i * seg + seg / 2, SHEET.y + 29, 19,
      i === 1 ? COL.gold : COL.ink, 'center', 800);
  });
  ADS_BOT.forEach((ad, i) => {
    ctx.fillStyle = i % 2 ? COL.board : COL.boardAlt;
    ctx.fillRect(SHEET.x + i * seg + 4, SHEET.y + SHEET.h - 50, seg - 8, 44);
    label(ctx, ad, SHEET.x + i * seg + seg / 2, SHEET.y + SHEET.h - 27, 19,
      i === 0 ? COL.gold : COL.ink, 'center', 800);
  });
  // Rink lamps: soft pools of light over the sheet.
  for (const lx of [180, 458, 736]) {
    const g = ctx.createRadialGradient(lx, CENTER_Y, 10, lx, CENTER_Y, 250);
    g.addColorStop(0, 'rgba(255,244,200,0.16)');
    g.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = g;
    ctx.fillRect(lx - 250, ICE.y, 500, ICE.h);
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(lx, SHEET.y + 58, 5, 0, 7); ctx.fill();
  }
}

function drawIce(ctx) {
  const g = ctx.createLinearGradient(ICE.x, ICE.y, ICE.x, ICE.y + ICE.h);
  g.addColorStop(0, COL.ice); g.addColorStop(0.5, '#eef7fb'); g.addColorStop(1, COL.iceShade);
  ctx.fillStyle = g;
  rr(ctx, ICE.x, ICE.y, ICE.w, ICE.h, 10); ctx.fill();
  // Pebble: deterministic speckle so staged shots never flicker.
  ctx.fillStyle = 'rgba(120,165,190,0.35)';
  for (let i = 0; i < 260; i++) {
    const x = ICE.x + ((i * 173) % ICE.w), y = ICE.y + ((i * 97) % ICE.h);
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.strokeStyle = COL.line; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(ICE.x + 8, CENTER_Y); ctx.lineTo(ICE.x + ICE.w - 8, CENTER_Y); ctx.stroke();
  // Hog line (red), tee line, back line.
  ctx.strokeStyle = COL.hog; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(HOG_X, ICE.y + 6); ctx.lineTo(HOG_X, ICE.y + ICE.h - 6); ctx.stroke();
  label(ctx, 'HOG', HOG_X - 8, ICE.y + 22, 17, COL.hog, 'right', 800);
  ctx.strokeStyle = COL.line; ctx.lineWidth = 3;
  for (const x of [TEE_X, BACK_X]) {
    ctx.beginPath(); ctx.moveTo(x, ICE.y + 6); ctx.lineTo(x, ICE.y + ICE.h - 6); ctx.stroke();
  }
  label(ctx, 'TEE', TEE_X, ICE.y + ICE.h - 20, 17, '#4a7089', 'center', 800);
  label(ctx, 'BACK', BACK_X - 6, ICE.y + 22, 17, '#4a7089', 'right', 800);
  // Free-guard-zone tint: exactly the rule zone from config FGZ — the
  // hog-to-tee strip with a clearR disc cut out around the button, so a
  // guard centre on gold is protected and one off gold is not.
  ctx.fillStyle = 'rgba(242,181,68,0.10)';
  ctx.beginPath();
  ctx.rect(FGZ.x0, ICE.y, FGZ.x1 - FGZ.x0, ICE.h);
  ctx.arc(HOUSE.x, HOUSE.y, FGZ.clearR, 0, 7);
  ctx.fill('evenodd');
  label(ctx, 'FREE GUARD ZONE', (HOG_X + TEE_X - HOUSE.r) / 2, ICE.y + ICE.h - 20,
    17, '#9a7414', 'center', 800);
}

function drawHouse(ctx) {
  const fills = [COL.ringBlue, COL.ringWhite, COL.ringRed, COL.ringWhite];
  RINGS.forEach((r, i) => {
    ctx.fillStyle = fills[i];
    ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(40,80,110,0.45)'; ctx.lineWidth = 2; ctx.stroke();
  });
  ctx.fillStyle = COL.hog;
  ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, 4, 0, 7); ctx.fill();
  label(ctx, 'HOUSE', HOUSE.x, HOUSE.y - HOUSE.r - 16, 18, '#33566e', 'center', 800);
}

function drawHackAndProps(ctx) {
  // The hack: two footholds the thrower pushes from.
  ctx.fillStyle = '#33566e';
  rr(ctx, HACK_X - 26, CENTER_Y - 30, 16, 24, 4); ctx.fill();
  rr(ctx, HACK_X - 26, CENTER_Y + 6, 16, 24, 4); ctx.fill();
  label(ctx, 'HACK', HACK_X - 18, CENTER_Y + 52, 17, '#4a7089', 'center', 800);
  // Broom rack against the near boards.
  for (let i = 0; i < 3; i++) {
    const x = 150 + i * 26;
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x, ICE.y + ICE.h - 8); ctx.lineTo(x + 14, ICE.y + ICE.h - 52); ctx.stroke();
    ctx.fillStyle = i === 1 ? COL.gold : '#c22430';
    rr(ctx, x + 6, ICE.y + ICE.h - 62, 18, 13, 3); ctx.fill();
  }
  // The skip, standing behind the house with a broom on the button line.
  const sx = HOUSE.x + 126, sy = CENTER_Y - 118;
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(sx - 6, sy + 44); ctx.lineTo(sx - 34, sy + 92); ctx.stroke();
  ctx.fillStyle = COL.gold; rr(ctx, sx - 46, sy + 88, 24, 13, 3); ctx.fill();
  ctx.fillStyle = '#173a52'; rr(ctx, sx - 11, sy + 8, 22, 40, 9); ctx.fill();   // coat
  ctx.fillStyle = '#e8b98d';
  ctx.beginPath(); ctx.arc(sx, sy - 4, 11, 0, 7); ctx.fill();                    // head
  ctx.fillStyle = '#c22430'; rr(ctx, sx - 12, sy - 17, 24, 9, 4); ctx.fill();    // hat
  label(ctx, 'SKIP', sx, sy - 30, 17, '#33566e', 'center', 800);
}

export function drawStone(ctx, s, opts = {}) {
  const team = TEAMS[s.team];
  ctx.fillStyle = 'rgba(30,60,85,0.30)';
  ctx.beginPath(); ctx.ellipse(s.x + 3, s.y + 5, STONE_R, STONE_R * 0.82, 0, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, STONE_R + 2);
  g.addColorStop(0, '#c3ced6'); g.addColorStop(0.65, COL.granite); g.addColorStop(1, COL.graniteDark);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R, 0, 7); ctx.fill();
  ctx.strokeStyle = '#43525d'; ctx.lineWidth = 2; ctx.stroke();
  // Coloured handle, turned by the stone's spin angle.
  ctx.save();
  ctx.translate(s.x, s.y); ctx.rotate(s.angle || 0);
  ctx.fillStyle = team.main;
  rr(ctx, -11, -5, 22, 10, 5); ctx.fill();
  ctx.fillStyle = team.light;
  rr(ctx, -11, -5, 22, 4, 2); ctx.fill();
  ctx.restore();
  if (opts.ring) {
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R + 6, 0, 7); ctx.stroke();
  }
}

function drawTrail(ctx, state) {
  // Brush marks: pale streaks either side of the swept stone's line.
  for (const t of state.trail) {
    ctx.fillStyle = `rgba(255,255,255,${0.75 * t.a})`;
    ctx.beginPath(); ctx.ellipse(t.x, t.y, 16, 4.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = `rgba(140,195,225,${0.55 * t.a})`;
    ctx.beginPath(); ctx.ellipse(t.x, t.y, 10, 2.5, 0, 0, 7); ctx.fill();
  }
  if (state.sweeping) {
    const s = state.stones.find((v) => v.id === state.deliveredId);
    if (s) label(ctx, 'SWEEP!', s.x, s.y - 42, 24, '#b35c00', 'center', 900);
  }
}

function drawAim(ctx, state) {
  if (state.phase !== 'aim') return;
  ctx.fillStyle = 'rgba(194,36,48,0.85)';
  for (let i = 1; i < state.preview.length; i++) {
    const p = state.preview[i];
    ctx.beginPath(); ctx.arc(p.x, p.y, i % 3 === 0 ? 5 : 3.5, 0, 7); ctx.fill();
  }
  const ghost = { team: 'crimson', x: HACK_X, y: CENTER_Y, angle: state.curl };
  drawStone(ctx, ghost, { ring: true });
  label(ctx, 'YOUR STONE', HACK_X, CENTER_Y - 44, 18, COL.hog, 'center', 800);
}

export function drawSheet(ctx, state) {
  drawBoards(ctx);
  drawIce(ctx);
  drawHouse(ctx);
  drawHackAndProps(ctx);
  drawTrail(ctx, state);
  for (const s of state.stones) {
    if (!s.out) drawStone(ctx, s, { ring: state.counting.includes(s.id) });
  }
  drawAim(ctx, state);
  if (state.banner) {
    ctx.fillStyle = 'rgba(11,28,44,0.82)';
    rr(ctx, SHEET.x + 242, CENTER_Y - 128, 400, 58, 14); ctx.fill();
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 3; ctx.stroke();
    label(ctx, state.banner, SHEET.x + 442, CENTER_Y - 98, 34, COL.gold, 'center', 900);
  }
}

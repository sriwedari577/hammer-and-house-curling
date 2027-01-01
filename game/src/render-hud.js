// render-hud.js — everything around the sheet: title bar with END,
// HAMMER and SCORE, the 8-end scoreboard, shot-call buttons, weight /
// curl / sweep meters, stones remaining, difficulty, and the caption
// strip whose claim the physics and selftest both back up.

import { VIEW, TOPBAR, PANEL, CAPTION, COL, TEAMS, CALLS, CALL_RECTS,
         DIFF_RECT, WEIGHT_RANGE, TITLE, SUBTITLE, CAPTION_LINE, ENDS,
         DIFFICULTIES, STONES_PER_TEAM } from './config.js';
import { label } from './render-sheet.js';
import { thrower, stonesLeft } from './match.js';

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
const IN = PANEL.x + 16, INW = PANEL.w - 32;

function chip(ctx, x, w, name, value, color) {
  ctx.fillStyle = COL.panel; rr(ctx, x, 24, w, 60, 12); ctx.fill();
  ctx.strokeStyle = COL.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  label(ctx, name, x + w / 2, 42, 17, COL.muted, 'center', 800);
  label(ctx, value, x + w / 2, 68, 27, color, 'center', 900);
}

function drawTopbar(ctx, state) {
  ctx.fillStyle = COL.frame; rr(ctx, TOPBAR.x, TOPBAR.y, TOPBAR.w, TOPBAR.h, 14); ctx.fill();
  label(ctx, TITLE, 34, 42, 38, COL.ink, 'left', 900);
  label(ctx, SUBTITLE, 36, 74, 18, COL.gold, 'left', 800);
  const endText = state.end > ENDS ? `EXTRA ${state.end}` : `${state.end} / ${ENDS}`;
  chip(ctx, 700, 150, 'END', endText, COL.ink);
  chip(ctx, 862, 190, 'HAMMER', TEAMS[state.hammer].short,
    state.hammer === 'crimson' ? TEAMS.crimson.light : TEAMS.teal.light);
  chip(ctx, 1064, 184, 'SCORE', `${state.score.crimson} – ${state.score.teal}`, COL.gold);
}

function drawScoreboard(ctx, state) {
  label(ctx, 'SCOREBOARD', IN, 128, 20, COL.gold, 'left', 900);
  label(ctx, state.end > ENDS ? 'EXTRA END' : `END ${state.end}`, IN + INW, 128, 18, COL.muted, 'right', 800);
  // One column per end played, growing past 8 for extra ends; columns
  // narrow so the board always fits the panel.
  const nEnds = Math.max(ENDS, state.end, state.endScores.length);
  const x0 = IN, y0 = 140, labelW = 54, rowH = 22;
  const colW = Math.min(27, Math.floor((INW - labelW - 44) / nEnds));
  const cols = [...Array(nEnds).keys()].map((i) => String(i + 1)).concat('TOT');
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  rr(ctx, x0, y0, labelW + colW * nEnds + 44, rowH * 3, 8); ctx.fill();
  cols.forEach((c, i) => {
    const x = x0 + labelW + i * colW + (i === nEnds ? 8 : 0);
    label(ctx, c, x + colW / 2, y0 + rowH / 2, 19, COL.muted, 'center', 800);
  });
  ['crimson', 'teal'].forEach((team, r) => {
    const y = y0 + rowH * (r + 1) + rowH / 2;
    label(ctx, TEAMS[team].short, x0 + 6, y, 18,
      team === 'crimson' ? TEAMS.crimson.light : TEAMS.teal.light, 'left', 900);
    for (let e = 0; e < nEnds; e++) {
      const v = state.endScores[e] ? state.endScores[e][team] : null;
      const x = x0 + labelW + e * colW + colW / 2;
      if (e + 1 === state.end) {
        ctx.fillStyle = 'rgba(242,181,68,0.25)';
        rr(ctx, x - colW / 2, y - 11, colW, 22, 5); ctx.fill();
      }
      label(ctx, v === null ? '·' : String(v), x, y, 18, COL.ink, 'center', 800);
    }
    label(ctx, String(state.score[team]), x0 + labelW + nEnds * colW + 30, y, 20, COL.gold, 'center', 900);
  });
}

function drawCalls(ctx, state) {
  label(ctx, 'SHOT CALL', IN, 224, 20, COL.gold, 'left', 900);
  const turnText = state.phase === 'score' ? 'END COMPLETE'
    : state.phase === 'over' ? 'MATCH OVER'
    : state.phase === 'slide'
      ? (thrower(state) === 'crimson' ? 'YOUR STONE' : 'AI STONE')
      : thrower(state) === 'crimson' ? 'YOUR THROW' : 'AI THROW';
  label(ctx, turnText, IN + INW, 224, 18, COL.muted, 'right', 800);
  for (const r of CALL_RECTS) {
    const active = state.call === r.call;
    ctx.fillStyle = active ? COL.gold : COL.panel;
    rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill();
    ctx.strokeStyle = active ? '#fff3d6' : COL.panelEdge; ctx.lineWidth = 2; ctx.stroke();
    label(ctx, CALLS[r.call].label, r.x + r.w / 2, r.y + 19, 19,
      active ? '#3a2a00' : COL.ink, 'center', 900);
    label(ctx, `KEY ${CALLS[r.call].key}`, r.x + r.w / 2, r.y + 40, 18,
      active ? '#6b5200' : COL.muted, 'center', 700);
  }
}

function meterShell(ctx, y, name, valueText) {
  label(ctx, name, IN, y, 19, COL.ink, 'left', 900);
  label(ctx, valueText, IN + INW, y, 18, COL.gold, 'right', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  rr(ctx, IN, y + 12, INW, 22, 8); ctx.fill();
  return y + 12;
}

// Whose release the meters describe right now: the AI's called shot on
// the AI's turn (never the player's stale settings), the player's own
// while aiming or while their stone runs, and nobody's between ends.
export function meterValues(state) {
  if (state.phase === 'score' || state.phase === 'over') return null;
  if (thrower(state) === 'teal' && state.aiShot) {
    return { weight: state.aiShot.weight, curl: state.aiShot.curl, owner: 'AI' };
  }
  return { weight: state.weight, curl: state.curl, owner: 'YOU' };
}

function drawMeters(ctx, state) {
  const mv = meterValues(state);
  // Weight, with the three call bands painted where they truly lie.
  const [lo, hi] = WEIGHT_RANGE;
  const frac = (w) => (w - lo) / (hi - lo);
  const bandCols = { guard: '#57d38c', draw: '#4fb3e8', takeout: '#ff7a6b' };
  let y = meterShell(ctx, 302, mv && mv.owner === 'AI' ? 'AI WEIGHT' : 'WEIGHT',
    mv ? `${Math.round(mv.weight)}` : '—');
  for (const [name, c] of Object.entries(CALLS)) {
    ctx.fillStyle = bandCols[name];
    const x = IN + frac(c.band[0]) * INW;
    rr(ctx, x, y + 3, (frac(c.band[1]) - frac(c.band[0])) * INW, 16, 5); ctx.fill();
  }
  if (mv) {
    const nx = IN + frac(mv.weight) * INW;
    ctx.fillStyle = '#ffffff'; rr(ctx, nx - 3, y - 3, 6, 28, 3); ctx.fill();
  }
  label(ctx, 'GUARD', IN + 34, y + 37, 18, bandCols.guard, 'center', 800);
  label(ctx, 'DRAW', IN + 126, y + 37, 18, bandCols.draw, 'center', 800);
  label(ctx, 'TAKEOUT', IN + frac(392) * INW, y + 37, 18, bandCols.takeout, 'center', 800);
  // Curl handle, -1 (bend up) to +1 (bend down).
  y = meterShell(ctx, 376, mv && mv.owner === 'AI' ? 'AI CURL' : 'CURL',
    !mv ? '—' : mv.curl === 0 ? 'STRAIGHT'
    : `${mv.curl < 0 ? 'UP' : 'DOWN'} ${Math.abs(mv.curl).toFixed(1)}`);
  ctx.fillStyle = '#4fb3e8';
  const cx = IN + INW / 2, cw = (mv ? mv.curl : 0) * INW / 2;
  rr(ctx, Math.min(cx, cx + cw), y + 3, Math.abs(cw), 16, 5); ctx.fill();
  ctx.fillStyle = '#ffffff'; rr(ctx, cx - 2, y - 2, 4, 26, 2); ctx.fill();
  // Sweep: lit while the brush is down and the line is being held. The
  // prompt only asks for S when it is the player's stone to sweep.
  const sweepText = state.sweeping ? 'BRUSH DOWN!'
    : !mv ? '—'
    : mv.owner === 'AI' ? (state.phase === 'slide' ? 'AI RUNNING' : 'AI TO THROW')
    : 'HOLD S';
  y = meterShell(ctx, 436, 'SWEEP', sweepText);
  if (state.sweeping) {
    ctx.fillStyle = COL.gold; rr(ctx, IN + 3, y + 3, INW - 6, 16, 6); ctx.fill();
    label(ctx, 'LESS CURL · LONGER RUN', IN + INW / 2, y + 11, 16, '#3a2a00', 'center', 900);
  }
}

function drawPanelFoot(ctx, state) {
  // Difficulty button + hammer note.
  ctx.fillStyle = COL.panel; rr(ctx, DIFF_RECT.x, DIFF_RECT.y, DIFF_RECT.w, DIFF_RECT.h, 9); ctx.fill();
  ctx.strokeStyle = COL.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  label(ctx, `AI: ${DIFFICULTIES[state.difficulty].name} (T)`,
    DIFF_RECT.x + DIFF_RECT.w / 2, DIFF_RECT.y + 19, 17, COL.ink, 'center', 800);
  label(ctx, `HAMMER: ${TEAMS[state.hammer].short}`, IN + INW, DIFF_RECT.y + 19,
    18, COL.gold, 'right', 900);
  // Stones remaining as pips, both teams.
  let y = 544;
  for (const team of ['crimson', 'teal']) {
    label(ctx, TEAMS[team].short, IN, y, 18,
      team === 'crimson' ? TEAMS.crimson.light : TEAMS.teal.light, 'left', 900);
    for (let i = 0; i < STONES_PER_TEAM; i++) {
      ctx.fillStyle = i < stonesLeft(state, team) ? TEAMS[team].main : 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.arc(IN + 62 + i * 30, y, 11, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    label(ctx, `${stonesLeft(state, team)} LEFT`, IN + INW, y, 17, COL.muted, 'right', 800);
    y += 30;
  }
  label(ctx, '1/2/3 call · aim · Q/E curl · wheel', IN, 592, 18, COL.muted, 'left', 700);
}

function wrap(ctx, text, x, y, maxW, size, color) {
  ctx.font = `700 ${size}px "Trebuchet MS", Verdana, sans-serif`;
  const words = text.split(' ');
  let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + ' ' + w).width > maxW && line) {
      label(ctx, line, x, yy, size, color, 'left', 700);
      line = w; yy += size + 5;
    } else line = line ? line + ' ' + w : w;
  }
  if (line) label(ctx, line, x, yy, size, color, 'left', 700);
}

// The caption's action prompt, honest per phase: SPACE THROW only when
// space really throws the player's stone, and after the last end SPACE
// finishes the match instead of starting an end that does not exist
// (a tied score still earns the extra end, mirroring advanceAfterScore).
export function captionPrompt(state) {
  if (state.phase === 'aim') return 'SPACE THROW';
  if (state.phase === 'ai') return 'AI TO THROW';
  if (state.phase === 'slide') {
    return thrower(state) === 'crimson' ? 'SWEEP! HOLD S' : 'AI STONE RUNNING';
  }
  if (state.phase === 'score') {
    const decided = state.end >= ENDS && state.score.crimson !== state.score.teal;
    return decided ? 'SPACE FINISH' : 'SPACE NEXT END';
  }
  return 'R PLAY AGAIN';
}

// The caption's sub-line, honest per phase: a blank end keeps the
// hammer where it was, so it must not claim it passes to a non-scorer.
function captionSub(state) {
  if (state.phase === 'aim' ||
      (state.phase === 'slide' && thrower(state) === 'crimson')) {
    return 'HOLD S / MOUSE = SWEEP';
  }
  if (state.phase === 'score') {
    const row = state.endScores[state.end - 1];
    return row && row.crimson === 0 && row.teal === 0
      ? 'BLANK END — HAMMER STAYS' : 'HAMMER TO NON-SCORER';
  }
  return 'T = CHANGE AI LEVEL';
}

function drawCaption(ctx, state) {
  ctx.fillStyle = COL.frame; rr(ctx, CAPTION.x, CAPTION.y, CAPTION.w, CAPTION.h, 14); ctx.fill();
  ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; ctx.stroke();
  label(ctx, CAPTION_LINE, 36, CAPTION.y + 28, 29, COL.gold, 'left', 900);
  wrap(ctx, state.message || 'Call the shot, set the weight, sweep it home.',
    36, CAPTION.y + 60, 900, 19, COL.ink);
  label(ctx, captionPrompt(state), CAPTION.x + CAPTION.w - 20, CAPTION.y + 28, 22, COL.ink, 'right', 900);
  label(ctx, captionSub(state), CAPTION.x + CAPTION.w - 20, CAPTION.y + 58, 18, COL.muted, 'right', 800);
}

function drawHelp(ctx, state) {
  if (!state.help && !state.paused) return;
  ctx.fillStyle = 'rgba(8,22,36,0.88)';
  rr(ctx, 300, 150, 680, 420, 18); ctx.fill();
  ctx.strokeStyle = COL.gold; ctx.lineWidth = 3; ctx.stroke();
  label(ctx, state.paused && !state.help ? 'PAUSED' : 'HOW TO PLAY', 640, 196, 36, COL.gold, 'center', 900);
  const lines = [
    '1 / 2 / 3 or click — call GUARD, DRAW or TAKEOUT',
    'Mouse or ↑ ↓ — aim · Q/E — curl handle · wheel / W/S — weight',
    'SPACE or click the sheet — throw the stone',
    'Hold S or mouse while it runs — sweep: less curl, longer run',
    'Only the closest team scores; hammer goes to the non-scorer.',
    'First 4 stones: opponent guards in the gold zone are protected.',
    'Short of the hog line untouched = removed. P pause · R restart',
    'H help (pauses) · M mute · T AI difficulty (starts ROOKIE)',
  ];
  lines.forEach((l, i) => label(ctx, l, 640, 252 + i * 40, 20, COL.ink, 'center', 700));
}

export function drawHud(ctx, state) {
  ctx.fillStyle = COL.panel; rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 16); ctx.fill();
  ctx.strokeStyle = COL.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  drawTopbar(ctx, state);
  drawScoreboard(ctx, state);
  drawCalls(ctx, state);
  drawMeters(ctx, state);
  drawPanelFoot(ctx, state);
  drawCaption(ctx, state);
  drawHelp(ctx, state);
}

export function drawBackground(ctx) {
  ctx.fillStyle = COL.bg;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

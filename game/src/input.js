// input.js — keyboard and mouse: shot calls on 1/2/3 or a click, aim with
// the mouse or arrows, handle on Q/E (or A/D), weight on the wheel, W/S
// or a vertical drag, throw on Space or a click on the sheet, and sweep
// by holding S or the mouse while your stone runs. P pause, R restart,
// H help, M mute, T difficulty.

import { CALL_RECTS, DIFF_RECT, WEIGHT_RANGE, HACK_X, CENTER_Y, SHEET } from './config.js';
import { setCall, throwStone, advanceAfterScore, refreshPreview, newMatch } from './match.js';
import { initAudio, setMuted } from './audio.js';

const clampWeight = (w) => Math.max(WEIGHT_RANGE[0], Math.min(WEIGHT_RANGE[1], w));

export function attachInput(canvas, holder) {
  const state = () => holder.state;
  let dragY = null;

  const toGame = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * canvas.width / r.width,
             y: (e.clientY - r.top) * canvas.height / r.height };
  };
  const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

  canvas.addEventListener('mousemove', (e) => {
    const s = state(), p = toGame(e);
    if (s.help) return;                 // help overlay freezes play
    if (s.phase === 'aim' && p.x > HACK_X + 60 && p.x < SHEET.x + SHEET.w) {
      s.aimAngle = Math.max(-0.30, Math.min(0.30,
        Math.atan2(p.y - CENTER_Y, p.x - HACK_X)));
      refreshPreview(s);
    }
    if (dragY !== null && s.phase === 'aim') {
      s.weight = clampWeight(s.weight + (dragY - p.y) * 0.9);
      dragY = p.y;
      refreshPreview(s);
    }
  });

  canvas.addEventListener('mousedown', (e) => {
    initAudio();
    const s = state(), p = toGame(e);
    if (s.help) return;                 // help overlay freezes play
    for (const r of CALL_RECTS) {
      if (inRect(p, r) && s.phase === 'aim') { setCall(s, r.call); return; }
    }
    if (inRect(p, DIFF_RECT)) { s.difficulty = (s.difficulty + 1) % 3; return; }
    if (s.phase === 'score') { advanceAfterScore(s); return; }
    if (s.phase === 'aim' && e.shiftKey) { dragY = p.y; return; }
    if (s.phase === 'aim' && p.x < SHEET.x + SHEET.w) {
      throwStone(s);
      s.sweepHeld = true;               // keep holding to sweep the shot
      return;
    }
    if (s.phase === 'slide') s.sweepHeld = true;
  });
  window.addEventListener('mouseup', () => { state().sweepHeld = false; dragY = null; });

  canvas.addEventListener('wheel', (e) => {
    const s = state();
    if (s.help) return;                 // help overlay freezes play
    if (s.phase !== 'aim') return;
    e.preventDefault();
    s.weight = clampWeight(s.weight - Math.sign(e.deltaY) * 4);
    refreshPreview(s);
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    initAudio();
    const s = state(), k = e.key.toLowerCase();
    if (k === 'h') s.help = !s.help;
    else if (s.help) return;            // help overlay freezes play
    else if (k === 'p') s.paused = !s.paused;
    else if (k === 'm') { s.muted = !s.muted; setMuted(s.muted); }
    else if (k === 't') s.difficulty = (s.difficulty + 1) % 3;
    else if (k === 'r') holder.state = newMatch();
    else if (s.phase === 'score' && (k === ' ' || k === 'enter')) advanceAfterScore(s);
    else if (s.phase === 'aim') {
      if (k === '1') setCall(s, 'guard');
      else if (k === '2') setCall(s, 'draw');
      else if (k === '3') setCall(s, 'takeout');
      else if (k === 'q' || k === 'a') { s.curl = Math.max(-1, s.curl - 0.1); refreshPreview(s); }
      else if (k === 'e' || k === 'd') { s.curl = Math.min(1, s.curl + 0.1); refreshPreview(s); }
      else if (k === 'w') { s.weight = clampWeight(s.weight + 4); refreshPreview(s); }
      else if (k === 's') { s.weight = clampWeight(s.weight - 4); refreshPreview(s); }
      else if (k === 'arrowup') { s.aimAngle -= 0.006; refreshPreview(s); }
      else if (k === 'arrowdown') { s.aimAngle += 0.006; refreshPreview(s); }
      else if (k === ' ') { e.preventDefault(); throwStone(s); }
    } else if (s.phase === 'slide' && k === 's') {
      s.sweepHeld = true;
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key.toLowerCase() === 's') state().sweepHeld = false;
  });
}

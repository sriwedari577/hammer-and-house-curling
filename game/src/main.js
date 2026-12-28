// main.js — boots Hammer & House: canvas, match, input, the frame loop,
// and sound events drained from the match. ?shot=1..4 renders one staged
// deterministic scene instead of playing (see staging.js).

import { VIEW } from './config.js';
import { newMatch, updateMatch } from './match.js';
import { drawSheet } from './render-sheet.js';
import { drawBackground, drawHud } from './render-hud.js';
import { attachInput } from './input.js';
import { stagedState } from './staging.js';
import { updateAudio, playClick, playChime, playRelease } from './audio.js';
import { speedOf } from './physics.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.w;
canvas.height = VIEW.h;
const ctx = canvas.getContext('2d');

const shot = Number(new URLSearchParams(location.search).get('shot'));
const staged = stagedState(shot);
const holder = { state: staged || newMatch() };
if (!staged) attachInput(canvas, holder);

function draw() {
  drawBackground(ctx);
  drawSheet(ctx, holder.state);
  drawHud(ctx, holder.state);
}

if (staged) {
  draw();
  requestAnimationFrame(draw);   // one more paint once fonts settle
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const s = holder.state;
    updateMatch(s, dt);
    for (const e of s.events.splice(0)) {
      if (e.type === 'click') playClick(e.impact);
      else if (e.type === 'score') playChime(e.points);
      else if (e.type === 'release') playRelease();
    }
    const delivered = s.stones.find((v) => v.id === s.deliveredId);
    updateAudio({ sliding: s.phase === 'slide',
      speed: delivered ? speedOf(delivered) : 0, sweeping: s.sweeping });
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

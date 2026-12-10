// input.js — keyboard only, turn-based. Arrows, WASD and vi-keys all move;
// bumping a foe strikes it. No mouse, no timers: the mountain waits for you.

const MOVES = {
  ArrowUp:[0,-1], ArrowDown:[0,1], ArrowLeft:[-1,0], ArrowRight:[1,0],
  w:[0,-1], s:[0,1], a:[-1,0], d:[1,0],
  k:[0,-1], j:[0,1], h:[-1,0], l:[1,0],
  y:[-1,-1], u:[1,-1], b:[-1,1], n:[1,1],
};

export function keyToAction(event) {
  const key = event.key;
  if (MOVES[key]) return { type:'move', dx:MOVES[key][0], dy:MOVES[key][1] };
  if (key === '.' || key === ' ') return { type:'brace' };
  if (key === 'f') return { type:'use' };
  if (key === 'e') return { type:'eat' };
  if (key === 'x') return { type:'drop' };
  if (key === 'g') return { type:'take' };
  if (key === '1' || key === '2' || key === '3') return { type:'slot', slot:+key - 1 };
  if (key === 'Escape') return { type:'cancel' };
  if (key === 'R') return { type:'restart' };
  if (key === 'N') return { type:'next-seed' };
  return null;
}

'use strict';
/* Sunspear Kickoff - keyboard and mouse input.
   One job: turn raw events into a held-keys state the game can poll. */

const Input = (() => {
  const held = new Set();
  let pressed = new Set();   // keys that went down since the last poll
  let anyKeyAt = -99;        // seconds, for the attract-mode timer
  let now = 0;

  const TRACKED = new Set([
    'arrowup', 'arrowdown', 'arrowleft', 'arrowright',
    'w', 'a', 's', 'd', 'j', 'k', 'l', 'shift', 'enter', ' ',
  ]);

  function norm(e) {
    let k = e.key.toLowerCase();
    if (k === ' ') k = ' ';
    return k;
  }

  function attach(target) {
    target.addEventListener('keydown', (e) => {
      const k = norm(e);
      if (TRACKED.has(k)) e.preventDefault();
      if (!held.has(k)) pressed.add(k);
      held.add(k);
      anyKeyAt = now;
    });
    target.addEventListener('keyup', (e) => held.delete(norm(e)));
    target.addEventListener('mousedown', () => { anyKeyAt = now; });
    target.addEventListener('blur', () => { held.clear(); pressed.clear(); });
  }

  // Movement axes from either the arrows or WASD.
  function axis() {
    let x = 0, y = 0;
    if (held.has('arrowleft') || held.has('a')) x -= 1;
    if (held.has('arrowright') || held.has('d')) x += 1;
    if (held.has('arrowup') || held.has('w')) y -= 1;
    if (held.has('arrowdown') || held.has('s')) y += 1;
    if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y };
  }

  function tick(t) {
    now = t;
    const p = pressed;
    pressed = new Set();
    return p;
  }

  return {
    attach, axis, tick,
    down: (k) => held.has(k),
    idleFor: (t) => t - anyKeyAt,
    poke: (t) => { anyKeyAt = t; },
  };
})();

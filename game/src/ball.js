'use strict';
/* Sunspear Kickoff - the ball.
   One job: ball physics (roll, friction, height on shots) and drawing
   a ball that stays readable at speed, with a shadow on the grass. */

const Ball = (() => {
  const b = {
    x: PITCH.cx, y: PITCH.cy, z: 0,       // z = height above the grass
    vx: 0, vy: 0, vz: 0,
    owner: null,                            // player dribbling it, or null
    lastTouch: null,                        // team key of the last touch
    trail: [],                              // recent positions, for the pass read
  };

  function reset(x, y) {
    b.x = x; b.y = y; b.z = 0;
    b.vx = 0; b.vy = 0; b.vz = 0;
    b.owner = null; b.trail.length = 0;
  }

  function kick(dx, dy, speed, lift, byTeam) {
    const len = Math.hypot(dx, dy) || 1;
    b.vx = (dx / len) * speed;
    b.vy = (dy / len) * speed;
    b.vz = lift;
    b.owner = null;
    b.lastTouch = byTeam;
  }

  function speed() { return Math.hypot(b.vx, b.vy); }

  // Returns 'left' or 'right' when the ball fully crosses a goal line
  // inside the mouth, 'out-x' or 'out-y' for other boundary exits, or
  // null while play continues. The match file decides what happens.
  function step(dt) {
    if (b.owner) {
      const o = b.owner;
      const fx = o.x + o.faceX * (PLAYER.r + BALL.r + 2);
      const fy = o.y + o.faceY * (PLAYER.r + BALL.r + 2);
      b.x += (fx - b.x) * Math.min(1, dt * 18);
      b.y += (fy - b.y) * Math.min(1, dt * 18);
      b.vx = o.vx; b.vy = o.vy; b.z = 0; b.vz = 0;
    } else {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const f = Math.exp(-BALL.friction * dt);
      b.vx *= f; b.vy *= f;
      if (b.z > 0 || b.vz > 0) {
        b.vz -= 1500 * dt;
        b.z = Math.max(0, b.z + b.vz * dt);
        if (b.z === 0) b.vz = Math.abs(b.vz) > 130 ? -b.vz * 0.42 : 0; // a bounce, then it settles
      }
    }
    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 14) b.trail.shift();

    // Inside a goal mouth the net catches the ball: it dies against
    // the back netting instead of rolling away through the stands.
    const inMouth = Math.abs(b.y - PITCH.cy) < GOAL.mouth / 2 - 2;
    if (inMouth && b.x < PITCH.x && b.x > PITCH.x - GOAL.depth) {
      b.vx *= Math.exp(-9 * dt); b.vy *= Math.exp(-9 * dt);
      if (b.x < PITCH.x - GOAL.depth + BALL.r) { b.x = PITCH.x - GOAL.depth + BALL.r; b.vx = Math.abs(b.vx) * 0.2; }
    }
    if (inMouth && b.x > PITCH.right && b.x < PITCH.right + GOAL.depth) {
      b.vx *= Math.exp(-9 * dt); b.vy *= Math.exp(-9 * dt);
      if (b.x > PITCH.right + GOAL.depth - BALL.r) { b.x = PITCH.right + GOAL.depth - BALL.r; b.vx = -Math.abs(b.vx) * 0.2; }
    }
    if (b.x < PITCH.x - 4) return inMouth ? 'goal-left' : 'out-left';
    if (b.x > PITCH.right + 4) return inMouth ? 'goal-right' : 'out-right';
    if (b.y < PITCH.y - 2) { b.y = PITCH.y - 2; return 'out-top'; }
    if (b.y > PITCH.bottom + 2) { b.y = PITCH.bottom + 2; return 'out-bottom'; }
    // Posts: a hard little bounce off the woodwork.
    for (const gx of [PITCH.x, PITCH.right]) {
      for (const gy of [PITCH.cy - GOAL.mouth / 2, PITCH.cy + GOAL.mouth / 2]) {
        const d = Math.hypot(b.x - gx, b.y - gy);
        if (d < GOAL.postR + BALL.r && d > 0.01) {
          const nx = (b.x - gx) / d, ny = (b.y - gy) / d;
          const dot = b.vx * nx + b.vy * ny;
          if (dot < 0) { b.vx -= 1.6 * dot * nx; b.vy -= 1.6 * dot * ny; }
        }
      }
    }
    return null;
  }

  function draw(ctx) {
    // Motion trail: a fading ribbon so a fast pass reads as a pass.
    if (!b.owner && speed() > 190) {
      for (let i = 0; i < b.trail.length; i++) {
        const p = b.trail[i];
        ctx.fillStyle = `rgba(255,255,255,${(i / b.trail.length) * 0.16})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, BALL.r * (0.4 + i / b.trail.length * 0.5), 0, 6.29); ctx.fill();
      }
    }
    // Shadow stays on the grass; the ball itself rises.
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath(); ctx.ellipse(b.x, b.y + 4, BALL.r * 1.05, BALL.r * 0.5, 0, 0, 6.29); ctx.fill();
    const lift = b.z * 0.55;
    const r = BALL.r * (1 + b.z / 260);
    const gy = b.y - lift;
    const grad = ctx.createRadialGradient(b.x - r * 0.35, gy - r * 0.4, r * 0.2, b.x, gy, r * 1.15);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(1, '#c9ced4');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(b.x, gy, r, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#20303c';
    const spin = (b.x + b.y) * 0.05;
    for (let i = 0; i < 5; i++) {
      const a = spin + (i / 5) * 6.283;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * r * 0.58, gy + Math.sin(a) * r * 0.58, r * 0.21, 0, 6.29);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(32,48,60,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(b.x, gy, r, 0, 6.29); ctx.stroke();
  }

  return { state: b, reset, kick, step, draw, speed };
})();

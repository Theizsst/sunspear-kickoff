'use strict';
/* Sunspear Kickoff - the stadium and the pitch.
   One job: draw everything that does not move - stands, crowd, grass,
   line markings, goals - plus the crowd's reaction animation. */

const Pitch = (() => {
  // The crowd is a fixed grid of dots; each has a colour, a phase and a
  // bounce so the stands shimmer and, on a goal, jump together.
  const crowd = [];
  let excitement = 0; // 0 calm .. 1 bouncing off the seats

  function buildCrowd() {
    crowd.length = 0;
    const palette = ['#e8e3d9', '#c94f42', '#f6a609', '#17a2b8', '#5b7fa6', '#e7b7c8', '#8a9a5b', '#f0ead8'];
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const band = (x0, y0, x1, y1) => {
      for (let y = y0; y < y1; y += 11) {
        for (let x = x0; x < x1; x += 11) {
          if (rnd() < 0.12) continue; // empty seats
          crowd.push({ x: x + rnd() * 5, y: y + rnd() * 5, c: palette[(rnd() * palette.length) | 0], ph: rnd() * 6.28 });
        }
      }
    };
    band(24, 18, VIEW.w - 24, 92);              // north stand
    band(24, VIEW.h - 92, VIEW.w - 24, VIEW.h - 18); // south stand
    band(24, 100, 118, VIEW.h - 100);           // west stand
    band(VIEW.w - 118, 100, VIEW.w - 24, VIEW.h - 100); // east stand
  }

  function drawCrowd(ctx, t) {
    ctx.fillStyle = '#26303a';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.fillStyle = '#1b232c';
    ctx.fillRect(14, 10, VIEW.w - 28, 88);
    ctx.fillRect(14, VIEW.h - 98, VIEW.w - 28, 88);
    ctx.fillRect(14, 100, 100, VIEW.h - 200);
    ctx.fillRect(VIEW.w - 114, 100, 100, VIEW.h - 200);
    const jump = excitement * 3.2;
    for (const s of crowd) {
      const bob = Math.sin(t * (2 + excitement * 5) + s.ph) * (0.7 + jump);
      ctx.fillStyle = s.c;
      ctx.fillRect(s.x, s.y + bob, 4.6, 4.6);
    }
    // Ad boards: original house brands only.
    ctx.fillStyle = '#10161c';
    ctx.fillRect(PITCH.x - 34, PITCH.y - 26, PITCH.w + 68, 16);
    ctx.fillRect(PITCH.x - 34, PITCH.bottom + 10, PITCH.w + 68, 16);
    ctx.fillStyle = '#f6a609';
    ctx.font = 'bold 11px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SUNSPEAR KICKOFF  ·  PLAYED OFFLINE  ·  EST. 2026', PITCH.cx, PITCH.y - 14);
    ctx.fillStyle = '#17a2b8';
    ctx.fillText('MOONBAY COLA  ·  TASTE THE NIGHT TIDE', PITCH.cx, PITCH.bottom + 22);
  }

  function drawGrass(ctx) {
    const stripes = 12;
    const sw = PITCH.w / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 ? '#3e9e4f' : '#359547';
      ctx.fillRect(PITCH.x + i * sw, PITCH.y, sw + 1, PITCH.h);
    }
    // A soft vignette so the middle of the park reads brightest.
    const g = ctx.createRadialGradient(PITCH.cx, PITCH.cy, 180, PITCH.cx, PITCH.cy, 720);
    g.addColorStop(0, 'rgba(255,255,255,0.07)');
    g.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = g;
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  }

  function line(ctx, x0, y0, x1, y1) {
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }

  function drawMarkings(ctx) {
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    line(ctx, PITCH.cx, PITCH.y, PITCH.cx, PITCH.bottom);            // halfway
    ctx.beginPath(); ctx.arc(PITCH.cx, PITCH.cy, 62, 0, 6.29); ctx.stroke(); // centre circle
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath(); ctx.arc(PITCH.cx, PITCH.cy, 3.4, 0, 6.29); ctx.fill();
    const boxW = 118, boxH = 268, smallW = 46, smallH = 132;
    for (const dir of [-1, 1]) {
      const gx = dir < 0 ? PITCH.x : PITCH.right;
      const bx = dir < 0 ? PITCH.x : PITCH.right - boxW;
      ctx.strokeRect(bx, PITCH.cy - boxH / 2, boxW, boxH);           // penalty box
      const sx = dir < 0 ? PITCH.x : PITCH.right - smallW;
      ctx.strokeRect(sx, PITCH.cy - smallH / 2, smallW, smallH);     // six-yard box
      const px = dir < 0 ? PITCH.x + 82 : PITCH.right - 82;
      ctx.beginPath(); ctx.arc(px, PITCH.cy, 3.2, 0, 6.29); ctx.fill(); // penalty spot
      ctx.beginPath(); // penalty arc: the short way, opening into the pitch
      if (dir < 0) ctx.arc(px, PITCH.cy, 62, -0.93, 0.93);
      else ctx.arc(px, PITCH.cy, 62, Math.PI - 0.93, Math.PI + 0.93);
      ctx.stroke();
      void gx;
    }
    // Corner arcs.
    for (const [cx, cy, a0] of [[PITCH.x, PITCH.y, 0], [PITCH.right, PITCH.y, Math.PI / 2],
                                [PITCH.right, PITCH.bottom, Math.PI], [PITCH.x, PITCH.bottom, -Math.PI / 2]]) {
      ctx.beginPath(); ctx.arc(cx, cy, 12, a0, a0 + Math.PI / 2); ctx.stroke();
    }
  }

  function drawGoals(ctx) {
    for (const dir of [-1, 1]) {
      const gx = dir < 0 ? PITCH.x : PITCH.right;
      const x0 = dir < 0 ? gx - GOAL.depth : gx;
      // net
      ctx.fillStyle = 'rgba(240,244,246,0.30)';
      ctx.fillRect(x0, PITCH.cy - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const yy = PITCH.cy - GOAL.mouth / 2 + (GOAL.mouth / 4) * i;
        line(ctx, x0, yy, x0 + GOAL.depth, yy);
      }
      // frame and posts
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(x0, PITCH.cy - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
      ctx.fillStyle = '#ffffff';
      for (const yy of [PITCH.cy - GOAL.mouth / 2, PITCH.cy + GOAL.mouth / 2]) {
        ctx.beginPath(); ctx.arc(gx, yy, GOAL.postR, 0, 6.29); ctx.fill();
      }
    }
  }

  function draw(ctx, t) {
    drawCrowd(ctx, t);
    drawGrass(ctx);
    drawGoals(ctx);
    drawMarkings(ctx);
  }

  buildCrowd();
  return {
    draw,
    setExcitement: (v) => { excitement = Math.max(0, Math.min(1, v)); },
    getExcitement: () => excitement,
  };
})();

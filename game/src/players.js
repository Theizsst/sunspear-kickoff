'use strict';
/* Sunspear Kickoff - the players.
   One job: movement, stamina, the human's controls, and the CPU's
   decisions - dribbling, passing, pressing, shooting, goalkeeping. */

const GameStats = {
  shots: { home: 0, away: 0 },
  possession: { home: 0, away: 0 },
  reset() {
    this.shots.home = 0; this.shots.away = 0;
    this.possession.home = 0; this.possession.away = 0;
  },
};

const Players = (() => {
  const all = [];
  let active = null;       // the human-controlled home player
  let charge = 0;          // 0..1 shot charge while K is held
  let charging = false;
  let noPickup = 0;        // grace seconds after a kick before a steal reads
  let lastKicker = null;

  function spotFor(teamKey, spot) {
    const t = TEAM[teamKey];
    const x = t.attacks > 0
      ? PITCH.x + spot.x * PITCH.w
      : PITCH.right - spot.x * PITCH.w;
    return { x, y: PITCH.y + spot.y * PITCH.h };
  }

  function build() {
    all.length = 0;
    for (const key of ['home', 'away']) {
      FORMATION.forEach((spot, i) => {
        const p = spotFor(key, spot);
        all.push({
          team: key, idx: i, role: spot.role, number: i + 1,
          x: p.x, y: p.y, vx: 0, vy: 0,
          faceX: TEAM[key].attacks, faceY: 0,
          homeX: p.x, homeY: p.y,
          stamina: PLAYER.staminaMax,
          cooldown: 0, decideAt: Math.random() * 0.4,
          diveT: 0,
        });
      });
    }
    active = all.find((p) => p.team === 'home' && p.role === 'fwd');
    charge = 0; charging = false; noPickup = 0; lastKicker = null;
  }

  function kickoffPositions(kickTeam) {
    for (const p of all) {
      // The team without the kickoff waits outside the centre circle.
      let hx = p.homeX, hy = p.homeY;
      if (p.team !== kickTeam) {
        const d = Math.hypot(hx - PITCH.cx, hy - PITCH.cy);
        if (d < 78) {
          const push = (78 - d) / (d || 1);
          hx += (hx - PITCH.cx) * push; hy += (hy - PITCH.cy) * push;
        }
      }
      p.x = hx; p.y = hy; p.vx = 0; p.vy = 0;
      p.faceX = TEAM[p.team].attacks; p.faceY = 0;
      p.stamina = Math.min(PLAYER.staminaMax, p.stamina + 30);
    }
    const taker = all
      .filter((p) => p.team === kickTeam && p.role !== 'gk')
      .sort((a, b) => Math.hypot(a.x - PITCH.cx, a.y - PITCH.cy) - Math.hypot(b.x - PITCH.cx, b.y - PITCH.cy))[0];
    taker.x = PITCH.cx - TEAM[kickTeam].attacks * 14;
    taker.y = PITCH.cy;
    Ball.state.owner = taker;
    Ball.reset(PITCH.cx, PITCH.cy);
    Ball.state.owner = taker;
    if (kickTeam === 'home') active = taker;
  }

  const mates = (p) => all.filter((q) => q.team === p.team && q !== p);
  const foes = (p) => all.filter((q) => q.team !== p.team);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const goalX = (teamKey) => (TEAM[teamKey].attacks > 0 ? PITCH.right : PITCH.x);
  const ownGoalX = (teamKey) => (TEAM[teamKey].attacks > 0 ? PITCH.x : PITCH.right);

  function moveToward(p, tx, ty, dt, speedCap) {
    const dx = tx - p.x, dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 2) { p.vx *= 0.8; p.vy *= 0.8; return; }
    const sp = Math.min(speedCap, d * 4);
    const want = (dx / d) * sp, wantY = (dy / d) * sp;
    const k = Math.min(1, (PLAYER.accel * dt) / (Math.hypot(want - p.vx, wantY - p.vy) + 1));
    p.vx += (want - p.vx) * k;
    p.vy += (wantY - p.vy) * k;
    if (Math.abs(p.vx) + Math.abs(p.vy) > 4) {
      const l = Math.hypot(p.vx, p.vy);
      p.faceX = p.vx / l; p.faceY = p.vy / l;
    }
  }

  function openness(p) {
    let best = 1e9;
    for (const f of foes(p)) best = Math.min(best, dist(p, f));
    return best;
  }

  function passTarget(p) {
    let best = null, bestScore = -1e9;
    for (const m of mates(p)) {
      if (m.role === 'gk' && Math.random() < 0.7) continue;
      const d = dist(p, m);
      if (d < 26) continue;
      const forward = (m.x - p.x) * TEAM[p.team].attacks;
      const score = openness(m) * 1.6 + forward * 0.55 - d * 0.22 + Math.random() * 14;
      if (score > bestScore) { bestScore = score; best = m; }
    }
    return best;
  }

  function doPass(p) {
    const target = passTarget(p);
    if (!target) return false;
    // Lead the receiver: aim where he will be when the ball arrives.
    const d = dist(p, target);
    const flight = d / BALL.passSpeed;
    const ax = target.x + target.vx * flight * 0.85;
    const ay = target.y + target.vy * flight * 0.85;
    Ball.kick(ax - p.x, ay - p.y, BALL.passSpeed + d * 0.35, 0, p.team);
    Sound.thump(0.3);
    afterKick(p);
    return true;
  }

  function doShoot(p, power) {
    const gx = goalX(p.team);
    const gk = foes(p).find((q) => q.role === 'gk');
    // Aim at the corner further from the keeper.
    const corner = gk && gk.y < PITCH.cy ? 1 : -1;
    const ty = PITCH.cy + corner * (GOAL.mouth / 2 - 16) + (Math.random() * 14 - 7);
    Ball.kick(gx - p.x, ty - p.y, 430 + (BALL.maxShot - 430) * power, 40 + power * 235, p.team);
    Sound.thump(0.5 + power * 0.5);
    GameStats.shots[p.team] += 1;
    afterKick(p);
  }

  function doClear(p) { // a defender's big boot upfield
    const gx = goalX(p.team);
    Ball.kick(gx - p.x, (Math.random() * 120 - 60), 560, 300, p.team);
    Sound.thump(0.7);
    afterKick(p);
  }

  function afterKick(p) {
    p.cooldown = 0.45;
    noPickup = 0.22;
    lastKicker = p;
    if (p.team === 'home') { charging = false; charge = 0; }
  }

  // --- CPU decisions -------------------------------------------------
  function cpuThink(p, dt) {
    p.decideAt -= dt;
    const ball = Ball.state;
    const iOwn = ball.owner === p;
    const mateOwns = ball.owner && ball.owner.team === p.team;
    const foeOwns = ball.owner && ball.owner.team !== p.team;

    if (p.role === 'gk') return gkThink(p, dt);

    if (iOwn) {
      const gx = goalX(p.team);
      const dGoal = Math.hypot(gx - p.x, PITCH.cy - p.y);
      const pressure = openness(p);
      if (p.decideAt <= 0) {
        p.decideAt = 0.28 + Math.random() * 0.2;
        // Shooting comes first: an attacker in range who passes the
        // moment a defender steps up never tests the keeper at all.
        if (dGoal < 345 && Math.random() < 0.82) { doShoot(p, 0.55 + Math.random() * 0.45); return; }
        if (pressure < 38 && Math.random() < 0.5) { doPass(p); return; }
        if (p.x * TEAM[p.team].attacks < ownGoalX(p.team) * TEAM[p.team].attacks && Math.random() < 0.3) { doClear(p); return; }
      }
      // Dribble at the goal, veering away from the nearest marker,
      // with a burst of pace while a presser is close enough to lunge.
      let tx = gx, ty = PITCH.cy + Math.sin(p.x * 0.01 + p.idx) * 60;
      const near = foes(p).sort((a, b) => dist(p, a) - dist(p, b))[0];
      let pace = PLAYER.dribble * (p.stamina > 25 ? 1.06 : 0.9);
      if (near && dist(p, near) < 66) {
        ty += (p.y < near.y ? -84 : 84);
        if (dist(p, near) < 46) pace *= 1.24;
      }
      moveToward(p, tx, ty, dt, pace);
      return;
    }

    if (mateOwns) {
      // Support: hold shape, shifted toward the ball, keep a lane open.
      const tx = p.homeX + (ball.x - PITCH.cx) * 0.30;
      const ty = p.homeY + (ball.y - PITCH.cy) * 0.22;
      moveToward(p, tx, ty, dt, PLAYER.walk * 0.82);
      return;
    }

    if (foeOwns) {
      const carrier = ball.owner;
      const rank = all.filter((q) => q.team === p.team && q.role !== 'gk')
        .sort((a, b) => dist(a, carrier) - dist(b, carrier)).indexOf(p);
      if (rank === 0) {
        moveToward(p, carrier.x, carrier.y, dt, PLAYER.walk * 0.99); // press the carrier
        if (dist(p, carrier) < PLAYER.tackleRange && p.cooldown <= 0) tryTackle(p, carrier);
      } else if (rank === 1) {
        // Second man: stand between the carrier and our goal.
        const gx = ownGoalX(p.team);
        moveToward(p, carrier.x + (gx - carrier.x) * 0.24, carrier.y + (PITCH.cy - carrier.y) * 0.24, dt, PLAYER.walk);
      } else {
        const tx = p.homeX + (ball.x - PITCH.cx) * 0.22;
        const ty = p.homeY + (ball.y - PITCH.cy) * 0.18;
        moveToward(p, tx, ty, dt, PLAYER.walk * 0.85);
      }
      return;
    }

    // Loose ball: the nearest outfielder hunts it, the rest hold shape.
    const hunters = all.filter((q) => q.team === p.team && q.role !== 'gk')
      .sort((a, b) => dist(a, ball) - dist(b, ball));
    if (hunters[0] === p || hunters[1] === p) {
      moveToward(p, ball.x + ball.vx * 0.22, ball.y + ball.vy * 0.22, dt, PLAYER.walk * 1.05);
    } else {
      moveToward(p, p.homeX, p.homeY, dt, PLAYER.walk * 0.7);
    }
  }

  function gkThink(p, dt) {
    const ball = Ball.state;
    if (ball.owner === p) {
      p.decideAt -= dt;
      if (p.decideAt <= 0) { doClear(p); p.decideAt = 1; }
      return;
    }
    const gx = ownGoalX(p.team);
    const lineX = gx + (gx < PITCH.cx ? 16 : -16);
    const trackY = PITCH.cy + (ball.y - PITCH.cy) * 0.62;
    const clampedY = Math.max(PITCH.cy - GOAL.mouth / 2 + 8, Math.min(PITCH.cy + GOAL.mouth / 2 - 8, trackY));
    // A fast ball coming at our goal: dive at its line.
    const towardUs = (gx < PITCH.cx && ball.vx < -260) || (gx > PITCH.cx && ball.vx > 260);
    if (towardUs && Math.abs(ball.x - gx) < 210 && ball.z < 90) {
      moveToward(p, lineX, ball.y + ball.vy * 0.14, dt, PLAYER.walk * 2.1);
      p.diveT = 0.3;
    } else if (!ball.owner && Math.abs(ball.x - gx) < 100 && Ball.speed() < 160) {
      moveToward(p, ball.x, ball.y, dt, PLAYER.walk * 1.1); // come and collect it
    } else {
      moveToward(p, lineX, clampedY, dt, PLAYER.walk * 1.15);
    }
    p.decideAt = 0.9;
  }

  function tryTackle(p, carrier) {
    p.cooldown = 0.85;
    const reach = dist(p, carrier);
    const chance = reach < 13 ? 0.7 : 0.42;
    if (Math.random() < chance) {
      Ball.state.owner = p;
      Ball.state.lastTouch = p.team;
      carrier.cooldown = 0.5;
      if (p.team === 'home') active = p;
    }
  }

  // --- Human control ---------------------------------------------------
  function humanThink(p, dt, pressed) {
    const ax = Input.axis();
    const sprinting = Input.down('shift') && p.stamina > 1 && (ax.x !== 0 || ax.y !== 0);
    if (sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
    else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
    const hasBall = Ball.state.owner === p;
    let cap = hasBall ? PLAYER.dribble : PLAYER.walk;
    if (sprinting) cap *= PLAYER.sprintBoost;
    if (p.stamina < 18) cap *= 0.86;

    if (ax.x !== 0 || ax.y !== 0) {
      moveToward(p, p.x + ax.x * 60, p.y + ax.y * 60, dt, cap);
      p.faceX = ax.x; p.faceY = ax.y;
      const l = Math.hypot(p.faceX, p.faceY) || 1;
      p.faceX /= l; p.faceY /= l;
    } else {
      p.vx *= Math.exp(-8 * dt); p.vy *= Math.exp(-8 * dt);
      const b = Ball.state;
      const l = Math.hypot(b.x - p.x, b.y - p.y) || 1;
      p.faceX = (b.x - p.x) / l; p.faceY = (b.y - p.y) / l;
    }

    if (hasBall && p.cooldown <= 0) {
      if (pressed.has('j') || pressed.has(' ')) doPass(p);
      if (Input.down('k')) { charging = true; charge = Math.min(1, charge + dt / 0.7); }
      if (charging && !Input.down('k')) doShoot(p, Math.max(0.18, charge));
    } else if (!hasBall) {
      charging = false; charge = 0;
      // J near the carrier is a tackle; L (or J far away) switches man.
      if (pressed.has('j')) {
        const carrier = Ball.state.owner;
        if (carrier && carrier.team !== 'home' && dist(p, carrier) < PLAYER.tackleRange + 6 && p.cooldown <= 0) {
          tryTackle(p, carrier);
        } else {
          switchActive(1);
        }
      }
      if (pressed.has('l')) switchActive(1);
    }
  }

  function switchActive(dir) {
    const out = all.filter((p) => p.team === 'home' && p.role !== 'gk')
      .sort((a, b) => dist(a, Ball.state) - dist(b, Ball.state));
    const i = out.indexOf(active);
    active = out[(i + dir + out.length) % out.length] || out[0];
  }

  function autoSwitch() {
    if (!active || Ball.state.owner === active) return;
    if (Ball.state.owner && Ball.state.owner.team === 'home') {
      active = Ball.state.owner;
      return;
    }
    const best = all.filter((p) => p.team === 'home' && p.role !== 'gk')
      .sort((a, b) => dist(a, Ball.state) - dist(b, Ball.state))[0];
    if (best && best !== active && dist(best, Ball.state) < dist(active, Ball.state) - 26) active = best;
  }

  // --- Frame update ----------------------------------------------------
  function step(dt, pressed, humanPlays) {
    if (noPickup > 0) noPickup -= dt;
    for (const p of all) {
      if (p.cooldown > 0) p.cooldown -= dt;
      if (p.diveT > 0) p.diveT -= dt;
      const isHuman = humanPlays && p === active;
      if (isHuman) humanThink(p, dt, pressed);
      else cpuThink(p, dt);
      if (!isHuman && p.team === 'home' && !humanPlays) { /* demo mode: CPU runs both */ }
      // Integrate and keep everyone on the park (keepers may step a
      // few pixels past the line to reach a ball on it).
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const xPad = p.role === 'gk' ? 24 : PLAYER.r;
      p.x = Math.min(Math.max(p.x, PITCH.x - xPad + PLAYER.r), PITCH.right + xPad - PLAYER.r);
      const yPad = p.role === 'gk' ? 4 : PLAYER.r;
      p.y = Math.min(Math.max(p.y, PITCH.y + yPad), PITCH.bottom - yPad);
      // Soft separation so players never stack into one blob.
      for (const q of all) {
        if (q === p) continue;
        const dx = p.x - q.x, dy = p.y - q.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < PLAYER.r * 2 - 2) {
          const push = (PLAYER.r * 2 - 2 - d) * 0.5;
          p.x += (dx / d) * push; p.y += (dy / d) * push;
        }
      }
      // Non-sprint stamina drifts back for the CPU too.
      if (!(isHuman && Input.down('shift'))) {
        p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * 0.6 * dt);
      }
    }
    // Pickups: a free ball finds a boot when it is slow, or when it is
    // travelling at the player, who traps it. A fast ball moving past
    // a keeper is parried instead of caught.
    const b = Ball.state;
    if (!b.owner && noPickup <= 0 && b.z < 26) {
      let best = null, bestD = 1e9;
      for (const p of all) {
        const d = dist(p, b);
        if (d < bestD) { bestD = d; best = p; }
      }
      if (best && bestD < PLAYER.r + BALL.r + 3) {
        const sp = Ball.speed();
        const toward = sp < 1 ? 1
          : ((best.x - b.x) * b.vx + (best.y - b.y) * b.vy) / (sp * Math.max(1, bestD));
        const catchable = sp < 320 || (sp < 700 && toward > 0.55);
        if (catchable) {
          b.owner = best;
          b.lastTouch = best.team;
          if (best.team === 'home') active = best;
        } else if (best.role === 'gk') {
          Ball.kick(TEAM[best.team].attacks, (Math.random() - 0.5) * 1.4, 330, 120, best.team);
          Sound.thump(0.5);
          noPickup = 0.3; lastKicker = best;
        }
      }
    }
    autoSwitch();
    if (b.lastTouch) GameStats.possession[b.lastTouch] += dt;
  }

  // --- Drawing -----------------------------------------------------------
  function drawPlayer(ctx, p, t) {
    const kit = TEAM[p.team];
    const isGk = p.role === 'gk';
    const shirt = isGk ? kit.gkShirt : kit.shirt;
    const runBob = Math.hypot(p.vx, p.vy) > 12 ? Math.sin(t * 16 + p.idx * 1.7) * 1.4 : 0;
    const fx = p.faceX, fy = p.faceY;
    const px = -fy, py = fx; // the player's left-right axis
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 10, 13, 5.4, 0, 0, 6.29); ctx.fill();
    // boots, either side of the facing line, trading places as he runs
    ctx.fillStyle = '#1c262e';
    ctx.beginPath(); ctx.arc(p.x + px * 6.5 + fx * runBob, p.y + py * 6.5 + fy * runBob, 3.6, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(p.x - px * 6.5 - fx * runBob, p.y - py * 6.5 - fy * runBob, 3.6, 0, 6.29); ctx.fill();
    // shorts: a crescent at the back of the body disc
    ctx.fillStyle = kit.shorts;
    ctx.beginPath(); ctx.arc(p.x - fx * 3.4, p.y - fy * 3.4, PLAYER.r - 1.5, 0, 6.29); ctx.fill();
    // sleeves at the shoulders
    ctx.fillStyle = kit.sleeve;
    ctx.beginPath(); ctx.arc(p.x + px * 10.6 + fx * 2, p.y + py * 10.6 + fy * 2, 4.4, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(p.x - px * 10.6 + fx * 2, p.y - py * 10.6 + fy * 2, 4.4, 0, 6.29); ctx.fill();
    // shirt over the front of the disc
    ctx.fillStyle = shirt;
    ctx.beginPath(); ctx.arc(p.x + fx * 2.2, p.y + fy * 2.2, PLAYER.r - 1.5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(p.x + fx * 2.2, p.y + fy * 2.2, PLAYER.r - 1.5, 0, 6.29); ctx.stroke();
    // shirt number on the back, behind the head
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.font = 'bold 9px Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x - fx * 6.4, p.y - fy * 6.4);
    // head: a hair cap with a crescent of face toward the facing line
    ctx.fillStyle = '#33241a';
    ctx.beginPath(); ctx.arc(p.x + fx * 1.8, p.y + fy * 1.8, 4.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#e8b98d';
    ctx.beginPath(); ctx.arc(p.x + fx * 3.4, p.y + fy * 3.4, 3.4, 0, 6.29); ctx.fill();
    // The human's player wears a marker ring.
    if (p === active && Match.humanPlays) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y + 12 + Math.sin(t * 5) * 1.5, 5, 0, 6.29); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x - 5, p.y + 16 + Math.sin(t * 5) * 1.5);
      ctx.lineTo(p.x + 5, p.y + 16 + Math.sin(t * 5) * 1.5);
      ctx.lineTo(p.x, p.y + 21 + Math.sin(t * 5) * 1.5);
      ctx.closePath();
      ctx.fillStyle = '#ffffff'; ctx.fill();
    }
    // A diving keeper stretches out.
    if (p.diveT > 0) {
      ctx.strokeStyle = shirt;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + p.faceX * 20, p.y + p.faceY * 20);
      ctx.stroke();
    }
  }

  function draw(ctx, t) {
    const sorted = [...all].sort((a, b) => a.y - b.y);
    for (const p of sorted) drawPlayer(ctx, p, t);
  }

  return {
    build, kickoffPositions, step, draw,
    get all() { return all; },
    get active() { return active; },
    get charge() { return charging ? charge : 0; },
    setScenePlayer(team, idx, x, y, faceX, faceY) {
      const p = all.find((q) => q.team === team && q.idx === idx);
      if (p) { p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.faceX = faceX; p.faceY = faceY; }
      return p;
    },
  };
})();

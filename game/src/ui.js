'use strict';
/* Sunspear Kickoff - everything drawn over the pitch.
   One job: the scoreboard, the clock, stamina and shot-charge meters,
   the GOAL celebration with confetti, and the title / full-time
   panels. Canvas only, so the game needs no image files. */

const UI = (() => {
  const confetti = [];
  let bannerT = 0;       // seconds the GOAL banner has left
  let bannerTeam = 'home';

  function celebrate(team) {
    bannerTeam = team;
    bannerT = MATCH.goalCelebration;
    confetti.length = 0;
    const colours = ['#f6a609', '#17a2b8', '#ffffff', '#e84393', '#8e44ad'];
    for (let i = 0; i < 170; i++) {
      confetti.push({
        x: PITCH.cx + (Math.random() - 0.5) * 560,
        y: PITCH.y - 30 - Math.random() * 190,
        vx: (Math.random() - 0.5) * 36,
        vy: 55 + Math.random() * 95,
        rot: Math.random() * 6.28,
        vr: (Math.random() - 0.5) * 7,
        c: colours[(Math.random() * colours.length) | 0],
        w: 5 + Math.random() * 5,
      });
    }
  }

  function stepConfetti(dt) {
    if (bannerT > 0) bannerT -= dt;
    for (const p of confetti) {
      p.x += p.vx * dt + Math.sin(p.y * 0.05) * 14 * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.y > PITCH.bottom + 8) p.y = PITCH.bottom + 8;
    }
  }

  function panel(ctx, x, y, w, h, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.stroke();
  }

  function drawScoreboard(ctx) {
    const w = 356, x = (VIEW.w - w) / 2, y = 26;
    panel(ctx, x, y, w, 52, 'rgba(13,20,27,0.88)');
    ctx.textBaseline = 'middle';
    // team chips
    for (const [key, cx] of [['home', x + 30], ['away', x + w - 30]]) {
      ctx.fillStyle = TEAM[key].shirt;
      ctx.beginPath(); ctx.roundRect(cx - 17, y + 10, 34, 14, 3); ctx.fill();
      ctx.fillStyle = TEAM[key].gkShirt;
      ctx.beginPath(); ctx.roundRect(cx - 17, y + 28, 34, 5, 2); ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `${TEAM.home.short}  ${Match.score.home} - ${Match.score.away}  ${TEAM.away.short}`,
      VIEW.w / 2, y + 20,
    );
    ctx.font = 'bold 13px Verdana, sans-serif';
    ctx.fillStyle = '#ffd34d';
    const label = Match.state === 'fulltime' ? 'FULL TIME' : Match.clockText();
    ctx.fillText(label, VIEW.w / 2, y + 40);
  }

  function drawMeters(ctx) {
    if (!Match.humanPlays || Match.state !== 'play') return;
    const p = Players.active;
    if (!p) return;
    const x = 26, y = VIEW.h - 44;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 10px Verdana, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('STAMINA', x, y - 8);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.roundRect(x, y, 130, 9, 4); ctx.fill();
    ctx.fillStyle = p.stamina > 25 ? '#7ed957' : '#e74c3c';
    ctx.beginPath(); ctx.roundRect(x, y, 130 * (p.stamina / PLAYER.staminaMax), 9, 4); ctx.fill();
    const charge = Players.charge;
    if (charge > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillText('SHOT POWER', x, y + 16);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.roundRect(x, y + 24, 130, 9, 4); ctx.fill();
      ctx.fillStyle = '#ffd34d';
      ctx.beginPath(); ctx.roundRect(x, y + 24, 130 * charge, 9, 4); ctx.fill();
    }
  }

  function drawBanner(ctx, t) {
    if (bannerT <= 0) return;
    const pop = Math.min(1, (MATCH.goalCelebration - bannerT) * 5);
    const scale = 0.7 + 0.3 * pop;
    ctx.save();
    ctx.translate(VIEW.w / 2, 196);
    ctx.scale(scale, scale);
    ctx.font = 'bold 64px Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(13,20,27,0.85)';
    const word = 'GOAL!';
    ctx.strokeText(word, 0, 0);
    ctx.fillStyle = TEAM[bannerTeam].shirt;
    ctx.fillText(word, 0, 0);
    ctx.font = 'bold 19px Verdana, sans-serif';
    ctx.lineWidth = 6;
    const sub = `${TEAM[bannerTeam].name} SCORE`;
    ctx.strokeText(sub, 0, 52);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(sub, 0, 52);
    ctx.restore();
    void t;
  }

  function drawConfetti(ctx) {
    for (const p of confetti) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.w / 2, -2, p.w, 4);
      ctx.restore();
    }
  }

  function drawTitle(ctx, t) {
    panel(ctx, VIEW.w / 2 - 305, 128, 610, 158, 'rgba(13,20,27,0.82)');
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f6a609';
    ctx.font = 'bold 46px Verdana, sans-serif';
    ctx.fillText('SUNSPEAR KICKOFF', VIEW.w / 2, 172);
    ctx.fillStyle = '#ffffff';
    ctx.font = '15px Verdana, sans-serif';
    ctx.fillText('A complete little football match: pass, press, shoot, score.', VIEW.w / 2, 216);
    // The prompt pulses but never fully vanishes, so it reads in any
    // still frame of the title screen as well as in motion.
    ctx.save();
    ctx.globalAlpha = 0.68 + 0.32 * (0.5 + 0.5 * Math.sin(t * 3.4));
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 17px Verdana, sans-serif';
    ctx.fillText('PRESS ENTER TO PLAY', VIEW.w / 2, 252);
    ctx.restore();
    panel(ctx, VIEW.w / 2 - 305, VIEW.h - 118, 610, 62, 'rgba(13,20,27,0.78)');
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '13px Verdana, sans-serif';
    ctx.fillText('Move: WASD or arrows   ·   Pass: J   ·   Shoot: hold and release K   ·   Sprint: Shift   ·   Switch: L',
      VIEW.w / 2, VIEW.h - 100);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '12px Verdana, sans-serif';
    ctx.fillText('Ninety minutes on the clock, compressed into three and a half real ones.', VIEW.w / 2, VIEW.h - 76);
  }

  function drawFullTime(ctx) {
    // The panel is sized from the score line itself: full team names
    // at this size measure wider than a fixed panel, so measure first
    // and let the panel grow to fit with margins on both sides.
    const s = Match.score;
    const scoreLine = `${TEAM.home.name} ${s.home} - ${s.away} ${TEAM.away.name}`;
    ctx.font = 'bold 34px Verdana, sans-serif';
    const need = ctx.measureText(scoreLine).width + 72;
    const w = Math.max(520, need);
    panel(ctx, VIEW.w / 2 - w / 2, 150, w, 240, 'rgba(13,20,27,0.90)');
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 30px Verdana, sans-serif';
    ctx.fillText('FULL TIME', VIEW.w / 2, 192);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px Verdana, sans-serif';
    ctx.fillText(scoreLine, VIEW.w / 2, 244);
    const winner = s.home === s.away ? 'Honours even at the whistle.'
      : `${TEAM[s.home > s.away ? 'home' : 'away'].name} take the match.`;
    ctx.font = '16px Verdana, sans-serif';
    ctx.fillStyle = '#f6a609';
    ctx.fillText(winner, VIEW.w / 2, 282);
    const ph = Math.round(100 * GameStats.possession.home / Math.max(1, GameStats.possession.home + GameStats.possession.away));
    ctx.font = '14px Verdana, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillText(`Shots: ${GameStats.shots.home} - ${GameStats.shots.away}    ·    Possession: ${ph}% - ${100 - ph}%`, VIEW.w / 2, 322);
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 15px Verdana, sans-serif';
    ctx.fillText('PRESS ENTER FOR THE TITLE SCREEN', VIEW.w / 2, 360);
  }

  function drawRestartTag(ctx) {
    if (Match.state !== 'restart' || !Match.restartFor) return;
    const { kind, team } = Match.restartFor;
    ctx.font = 'bold 15px Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const label = `${kind.toUpperCase()} · ${TEAM[team].name}`;
    const w = ctx.measureText(label).width + 30;
    panel(ctx, VIEW.w / 2 - w / 2, 92, w, 30, 'rgba(13,20,27,0.85)');
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, VIEW.w / 2, 108);
  }

  function draw(ctx, t, dt) {
    stepConfetti(dt);
    drawConfetti(ctx);
    drawScoreboard(ctx);
    drawMeters(ctx);
    drawBanner(ctx, t);
    drawRestartTag(ctx);
    if (Match.state === 'title' && !Match.shotScene) drawTitle(ctx, t);
    if (Match.state === 'title' && Match.shotScene === 'start') drawTitle(ctx, t);
    if (Match.state === 'fulltime') drawFullTime(ctx);
  }

  return { draw, celebrate };
})();

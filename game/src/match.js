'use strict';
/* Sunspear Kickoff - the match itself.
   One job: the state machine (title, kickoff, play, goal, restarts,
   full time), the clock, the score, and the composed screenshot
   scenes. Everything else is delegated to the other files. */

const Match = (() => {
  const M = {
    state: 'title',        // title | kickoff | play | goal | restart | fulltime
    timer: 0,              // seconds left in the current timed state
    clockSec: 0,           // match clock, in match seconds (0..5400)
    score: { home: 0, away: 0 },
    humanPlays: false,     // false on the title screen (attract mode)
    demo: false,
    lastScorer: null,
    restartFor: null,      // {kind, team} while a restart is being set
    time: 0,
  };

  const params = new URLSearchParams(location.search);
  const shotScene = params.get('shot');
  M.demo = params.get('demo') === '1';

  function clockText() {
    const total = Math.min(MATCH.lengthMinutes * 60, Math.floor(M.clockSec));
    const mm = String(Math.floor(total / 60)).padStart(2, '0');
    const ss = String(total % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  function startMatch() {
    M.score.home = 0; M.score.away = 0;
    M.clockSec = 0;
    GameStats.reset();
    kickoff('home');
    Sound.whistle(false);
  }

  function kickoff(team) {
    Players.kickoffPositions(team);
    M.state = 'kickoff';
    M.timer = MATCH.kickoffPause;
  }

  function goalScored(side) {
    // side: which goal the ball entered. The other team scores.
    const scorer = side === 'goal-left' ? 'away' : 'home';
    M.score[scorer] += 1;
    M.lastScorer = scorer;
    M.state = 'goal';
    M.timer = MATCH.goalCelebration;
    Pitch.setExcitement(1);
    Sound.goalRoar();
    UI.celebrate(scorer);
  }

  function restart(kind, team, x, y) {
    M.state = 'restart';
    M.timer = MATCH.restartPause;
    M.restartFor = { kind, team };
    // Put the ball down and give it to the nearest taker of that team.
    Ball.reset(x, y);
    const taker = Players.all
      .filter((p) => p.team === team && p.role !== 'gk')
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    if (taker) {
      taker.x = x - TEAM[team].attacks * 6; taker.y = y;
      taker.vx = 0; taker.vy = 0;
      Ball.state.owner = taker;
    }
  }

  function handleOut(event) {
    const b = Ball.state;
    const lastTouch = b.lastTouch || 'home';
    const other = lastTouch === 'home' ? 'away' : 'home';
    if (event === 'out-top' || event === 'out-bottom') {
      const y = event === 'out-top' ? PITCH.y + 6 : PITCH.bottom - 6;
      restart('Throw-in', other, Math.min(Math.max(b.x, PITCH.x + 20), PITCH.right - 20), y);
    } else if (event === 'out-left' || event === 'out-right') {
      const leftSide = event === 'out-left';
      // Home defends the left goal. Attacker put it out: goal kick.
      // Defender put it out: corner at that end.
      const defending = leftSide ? 'home' : 'away';
      const gx = leftSide ? PITCH.x : PITCH.right;
      if (lastTouch === defending) {
        const cy = b.y < PITCH.cy ? PITCH.y + 8 : PITCH.bottom - 8;
        restart('Corner', other, gx + (leftSide ? 8 : -8), cy);
      } else {
        restart('Goal kick', defending, gx + (leftSide ? 74 : -74), PITCH.cy);
      }
    }
  }

  function fullTime() {
    M.state = 'fulltime';
    Pitch.setExcitement(0.55);
    Sound.whistle(true);
    Sound.setCrowd(0.4);
  }

  function step(dt, pressed) {
    M.time += dt;
    Sound.tick(dt);
    // Excitement drifts down; a ball near either box raises it.
    const b = Ball.state;
    const nearBox = Math.min(Math.abs(b.x - PITCH.x), Math.abs(b.x - PITCH.right)) < 190;
    const target = M.state === 'goal' ? 1 : nearBox && M.state === 'play' ? 0.45 : 0.16;
    Pitch.setExcitement(Pitch.getExcitement() + (target - Pitch.getExcitement()) * Math.min(1, dt * 1.4));
    Sound.setCrowd(M.state === 'goal' ? 0.8 : nearBox ? 0.34 : 0.2);

    if (pressed.has('enter')) {
      if (M.state === 'title') { M.humanPlays = true; startMatch(); }
      else if (M.state === 'fulltime') { M.state = 'title'; M.humanPlays = false; }
    }

    switch (M.state) {
      case 'title': {
        // The attract match plays by the same rules as a real one:
        // a goal or an out ball resets to a kickoff, so the demo can
        // run forever without the ball ever leaving the park.
        Players.step(dt, pressed, false);
        const ev = Ball.step(dt);
        if (ev === 'goal-left' || ev === 'goal-right') {
          M.lastScorer = ev === 'goal-left' ? 'away' : 'home';
          Pitch.setExcitement(1);
          UI.celebrate(M.lastScorer);
          kickoff(M.lastScorer === 'home' ? 'away' : 'home');
          M.state = 'title'; // kickoff() arms its own state; the demo stays on the title card
        } else if (ev) {
          kickoff(Math.random() < 0.5 ? 'home' : 'away');
          M.state = 'title';
        }
        break;
      }
      case 'kickoff': {
        M.timer -= dt;
        if (M.timer <= 0) { M.state = 'play'; Sound.whistle(false); }
        break;
      }
      case 'play': {
        M.clockSec += dt * (MATCH.lengthMinutes * 60) / MATCH.realSeconds;
        Players.step(dt, pressed, M.humanPlays);
        const event = Ball.step(dt);
        if (event === 'goal-left' || event === 'goal-right') goalScored(event);
        else if (event) handleOut(event);
        if (M.clockSec >= MATCH.lengthMinutes * 60) fullTime();
        break;
      }
      case 'goal': {
        M.timer -= dt;
        Players.step(dt, pressed, false); // players drift and celebrate on their own
        Ball.step(dt);
        if (M.timer <= 0) {
          const conceder = M.lastScorer === 'home' ? 'away' : 'home';
          if (M.clockSec >= MATCH.lengthMinutes * 60) fullTime();
          else kickoff(conceder);
        }
        break;
      }
      case 'restart': {
        M.timer -= dt;
        if (M.timer <= 0) {
          M.state = 'play';
          // The taker knocks it into play himself.
          const taker = Ball.state.owner;
          if (taker) {
            Ball.kick(TEAM[taker.team].attacks, (PITCH.cy - taker.y) * 0.004, 300, 60, taker.team);
          }
        }
        break;
      }
      case 'fulltime': {
        Players.step(dt, pressed, false);
        Ball.step(dt);
        break;
      }
      default: break;
    }
  }

  // --- Composed scenes for the screenshots ---------------------------
  // Each scene sets a frozen, readable match moment; the render loop
  // keeps the crowd and confetti alive around it.
  function composeScene(name) {
    Players.build();
    M.humanPlays = false;
    const B = Ball.state;
    if (name === 'start') {
      M.state = 'title';
      Players.kickoffPositions('home');
      M.clockSec = 0;
    } else if (name === 'play') {
      M.state = 'play';
      M.score.home = 1; M.score.away = 0;
      M.clockSec = 37 * 60 + 24;
      GameStats.shots.home = 4; GameStats.shots.away = 2;
      GameStats.possession.home = 34 * 60; GameStats.possession.away = 26 * 60;
      // A Moonbay attack breaking down the right, Sunspear pressing.
      const carrier = Players.setScenePlayer('away', 5, 838, 330, -1, 0.1);
      Ball.reset(818, 334);
      B.owner = carrier; B.lastTouch = 'away';
      Players.setScenePlayer('home', 3, 782, 296, 0.8, 0.3);
      Players.setScenePlayer('home', 4, 760, 392, 0.9, -0.2);
      Players.setScenePlayer('home', 5, 700, 340, 1, 0);
      Players.setScenePlayer('away', 3, 880, 262, -1, 0.2);
      Players.setScenePlayer('away', 4, 905, 420, -1, -0.1);
      Players.setScenePlayer('home', 0, 178, 380, 1, 0);
      Players.setScenePlayer('away', 0, 1102, 420, -1, 0);
    } else if (name === 'goal') {
      M.state = 'goal';
      M.timer = 99;
      M.score.home = 2; M.score.away = 1;
      M.clockSec = 78 * 60 + 10;
      M.lastScorer = 'home';
      GameStats.shots.home = 7; GameStats.shots.away = 5;
      GameStats.possession.home = 46 * 60; GameStats.possession.away = 40 * 60;
      Ball.reset(PITCH.right + 14, PITCH.cy - 18); // inside the Moonbay net
      Players.setScenePlayer('home', 5, 1008, 360, 1, -0.2); // the scorer, arms to the crowd
      Players.setScenePlayer('home', 4, 962, 300, 0.7, 0.4);
      Players.setScenePlayer('home', 3, 930, 452, 0.8, -0.3);
      Players.setScenePlayer('away', 0, 1096, 452, -0.4, 0.6); // the beaten keeper
      Players.setScenePlayer('away', 1, 1018, 268, -1, 0.2);
      Players.setScenePlayer('away', 2, 1026, 512, -1, -0.2);
      Pitch.setExcitement(1);
      UI.celebrate('home');
    } else if (name === 'end') {
      M.state = 'fulltime';
      M.score.home = 2; M.score.away = 1;
      M.clockSec = MATCH.lengthMinutes * 60;
      GameStats.shots.home = 8; GameStats.shots.away = 6;
      GameStats.possession.home = 49 * 60; GameStats.possession.away = 41 * 60;
      Players.kickoffPositions('home');
      Ball.reset(PITCH.cx, PITCH.cy);
    }
  }

  return {
    step, composeScene, clockText,
    get state() { return M.state; },
    get score() { return M.score; },
    get humanPlays() { return M.humanPlays; },
    get timer() { return M.timer; },
    get restartFor() { return M.restartFor; },
    get lastScorer() { return M.lastScorer; },
    get shotScene() { return shotScene; },
    get demo() { return M.demo; },
  };
})();

'use strict';
/* Sunspear Kickoff - boot and the frame loop.
   One job: wire the files together, run the simulation on a fixed
   step so the game plays the same on every machine, and draw each
   frame in the right order: pitch, ball, players, overlays. */

(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  Players.build();
  if (Match.shotScene) Match.composeScene(Match.shotScene);
  else Players.kickoffPositions('home');

  Input.attach(window);
  const unlockAudio = () => Sound.unlock();
  window.addEventListener('keydown', unlockAudio, { once: true });
  window.addEventListener('mousedown', unlockAudio, { once: true });
  if (Match.demo) Match.composeScene('start');

  const STEP = 1 / 60;
  let acc = 0;
  let last = performance.now();
  let elapsed = 0;

  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25; // a background tab must not teleport the match
    acc += dt;
    const pressed = Input.tick(elapsed);
    let steps = 0;
    // Screenshot scenes are composed frames: the simulation stays
    // frozen so each scene shows exactly the moment it describes,
    // while the crowd and confetti keep animating around it.
    const frozen = Boolean(Match.shotScene);
    while (acc >= STEP && steps < 5) {
      if (!frozen) Match.step(STEP, steps === 0 ? pressed : new Set());
      elapsed += STEP;
      acc -= STEP;
      steps++;
    }
    if (steps === 5) acc = 0;

    Pitch.draw(ctx, elapsed);
    Ball.draw(ctx);
    Players.draw(ctx, elapsed);
    UI.draw(ctx, elapsed, dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

# sunspear-kickoff

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Theizsst/sunspear-kickoff/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Theizsst/sunspear-kickoff/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Sunspear Kickoff is a complete little soccer game that plays offline in a desktop browser from its own files: two teams of six on a marked pitch with two goals, a scoreboard and a running clock, and a match that ends. You run Sunspear (amber) against Moonbay (teal) with the keyboard: dribble, pass with a lead so the receiver runs onto it, press the carrier, tackle, sprint on a stamina meter, and shoot by holding K to charge — a full-power shot lifts, and the ball's shadow stays on the grass so the rise reads. The CPU passes around pressure, presses in twos, and its keeper tracks the ball, collects what he can reach and parries what he cannot. Goals set off confetti and a jumping crowd; throw-ins, corners and goal kicks are all given; at full time a panel shows the score, the shots and the possession split. The title screen runs an endless CPU-versus-CPU attract match behind it. Every sound is synthesized live with WebAudio — whistle, boot thumps, a crowd bed that swells near the boxes and roars at a goal — so the game needs no asset files and no network at all.

The source is split by job under `game/src/`: `config.js` (every shared number), `input.js` (keys), `audio.js` (the synthesized sound), `pitch.js` (stadium, crowd, markings, goals), `ball.js` (ball physics and its readable-at-speed drawing), `players.js` (movement, stamina, the human's controls and the CPU's decisions), `match.js` (states, clock, restarts, the composed screenshot scenes) and `ui.js` (scoreboard, meters, banners, panels). To play a frozen screenshot scene, open the game with `?shot=start`, `?shot=play`, `?shot=goal` or `?shot=end`. The `main.ts` program at the root only delivers the game: it copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the kit library.

## Run it

```sh
node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=theizsst&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>

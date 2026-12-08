'use strict';
/* Sunspear Kickoff - shared constants.
   One job: every number the other files agree on lives here. */

const VIEW = { w: 1280, h: 800 };

// The pitch rectangle inside the stadium, in canvas pixels.
const PITCH = { x: 150, y: 116, w: 980, h: 568 };
PITCH.right = PITCH.x + PITCH.w;
PITCH.bottom = PITCH.y + PITCH.h;
PITCH.cx = PITCH.x + PITCH.w / 2;
PITCH.cy = PITCH.y + PITCH.h / 2;

const GOAL = { mouth: 148, depth: 30, postR: 4 }; // mouth = opening height in px

const MATCH = {
  lengthMinutes: 90,      // a full match on the scoreboard clock
  realSeconds: 216,       // ...played over this many real seconds
  kickoffPause: 1.4,      // seconds of stillness after a kickoff whistle
  goalCelebration: 3.2,   // seconds the crowd gets to celebrate a goal
  restartPause: 1.1,      // seconds to set a throw-in, corner or goal kick
};

const TEAM = {
  home: {
    name: 'SUNSPEAR', short: 'SUN', shirt: '#f6a609', sleeve: '#d98c00',
    shorts: '#20303c', socks: '#f6a609', gkShirt: '#8e44ad', attacks: 1,
  },
  away: {
    name: 'MOONBAY', short: 'MOO', shirt: '#17a2b8', sleeve: '#0f7d90',
    shorts: '#f2f2f2', socks: '#17a2b8', gkShirt: '#e84393', attacks: -1,
  },
};

// Formation spots as fractions of the pitch (x from own goal, y across).
// Each team is mirrored by its attacking direction when placed.
const FORMATION = [
  { role: 'gk',  x: 0.045, y: 0.50 },
  { role: 'def', x: 0.22,  y: 0.24 },
  { role: 'def', x: 0.22,  y: 0.76 },
  { role: 'mid', x: 0.42,  y: 0.38 },
  { role: 'mid', x: 0.42,  y: 0.64 },
  { role: 'fwd', x: 0.485, y: 0.50 },
];

const PLAYER = {
  r: 12,
  walk: 148,        // px per second, top speed without the ball
  dribble: 143,     // px per second while carrying the ball
  sprintBoost: 1.45,
  accel: 900,
  staminaMax: 100,
  staminaDrain: 26, // per second while sprinting
  staminaRegen: 15, // per second while not sprinting
  tackleRange: 17,
};

const BALL = {
  r: 7,
  friction: 1.55,   // velocity halving pressure per second on the grass
  maxShot: 860,     // px per second for a full-power shot
  passSpeed: 430,
};

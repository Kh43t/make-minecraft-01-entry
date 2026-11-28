// Tuning numbers, the block set and the little shared vocabulary of Updrift Isles.
// Nothing here draws or simulates: it is the one place a rule's number lives.

export const GAME_TITLE = 'Updrift Isles';
export const GAME_TAGLINE = 'Build between the floor and the ceiling of the sky.';

// The world is a square column of cells: WORLD_SIZE across in x and z, from Y_FLOOR to Y_CEIL in y.
// The lower isles sit around sea level, the sky isles hang from SKY_FLOOR, and the gap between them
// is the drift: open air a flipped body falls up through.
export const WORLD_SIZE = 48;
export const CENTRE = WORLD_SIZE / 2;
export const Y_FLOOR = -10;
export const Y_CEIL = 26;
export const SKY_FLOOR = 12;

export const STEP = 1 / 60;
export const GRAVITY = 26;
export const JUMP_SPEED = 8.8;
export const MOVE_SPEED = 5.6;
export const GROUND_ACCEL = 60;
export const AIR_ACCEL = 24;
export const GROUND_DRAG = 16;
export const AIR_DRAG = 2.4;
export const MAX_FALL_SPEED = 26;
export const FLIP_REFILL = 0.42;
export const REACH = 6.4;

export const PLAYER_HALF_WIDTH = 0.32;
export const PLAYER_HALF_HEIGHT = 0.86;
export const PLAYER_EYE = 0.5;

export const SHARD_TOTAL = 9;
export const START_LIVES = 3;
export const VOID_Y_LOW = -24;
export const VOID_Y_HIGH = 46;
export const BEST_KEY = 'updrift-isles.best';

export const HOTBAR = ['moss', 'slate', 'ember', 'drift', 'rime'];

// Every block is the game's own: a solid cell with a face colour and a little glow. `soft` jitter
// keeps a wall of one kind from reading as flat paint when the sun rakes across it.
export const BLOCKS = {
  moss: { name: 'Moss', color: 0x63bd72, emissive: 0x0d2412, soft: 0.10, placeable: true },
  slate: { name: 'Slate', color: 0x707c8f, emissive: 0x070a10, soft: 0.08, placeable: true },
  ember: { name: 'Ember', color: 0xf3a33f, emissive: 0x9a4c0d, soft: 0.05, placeable: true },
  drift: { name: 'Drift', color: 0xd6e0ee, emissive: 0x1b2536, soft: 0.06, placeable: true },
  rime: { name: 'Rime', color: 0xa693f2, emissive: 0x3b2a7a, soft: 0.05, placeable: true },
};

export const START_INVENTORY = { moss: 18, slate: 10, ember: 4, drift: 10, rime: 2 };

export const PALETTE = {
  lowerTop: 0x63bd72,
  lowerStone: 0x707c8f,
  lowerVein: 0xf3a33f,
  skyShell: 0xd6e0ee,
  skyVein: 0xa693f2,
  shard: 0x8ff0ff,
  shardGlow: 0xffe9a8,
  playerCoat: 0x2f9e83,
  playerTrim: 0xf6d08a,
  playerVisor: 0x20364d,
  sun: 0xffd9a0,
};

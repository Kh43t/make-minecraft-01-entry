// The run's rules: the shard goal, the drift meter that pays for a flip, mining and building, the
// three lives lost to the void, and the win and fail states. The world holds the blocks; this file
// holds what they mean.
import {
  BEST_KEY,
  BLOCKS,
  FLIP_REFILL,
  HOTBAR,
  SHARD_TOTAL,
  START_INVENTORY,
  START_LIVES,
} from './config.js';
import { pickCell, targetCell } from './aim.js';
import {
  cellTouchesPlayer,
  createPlayer,
  eyePosition,
  flipGravity,
  isOutOfWorld,
  resetPlayer,
  stepPlayer,
} from './player.js';
import { World } from './world.js';

export const MODE = {
  TITLE: 'title',
  PLAY: 'play',
  PAUSED: 'paused',
  WON: 'won',
  LOST: 'lost',
};

function readBest() {
  try {
    const value = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

function writeBest(seconds) {
  try {
    window.localStorage.setItem(BEST_KEY, String(Math.floor(seconds)));
  } catch {
    // Storage can be denied; the best time then lasts for this visit only.
  }
}

export function createGame(seed) {
  const game = {
    seed,
    world: new World(seed),
    player: null,
    mode: MODE.TITLE,
    time: 0,
    lives: START_LIVES,
    shards: 0,
    total: SHARD_TOTAL,
    inventory: { ...START_INVENTORY },
    selected: 0,
    aim: null,
    hover: null,
    message: '',
    messageTimer: 0,
    hurtFlash: 0,
    mineLock: 0,
    events: [],
    best: readBest(),
    stats: { mined: 0, placed: 0, flips: 0, respawns: 0 },
  };
  game.player = createPlayer(game.world.spawn);
  game.selected = 0;
  return game;
}

/** The block the selected hotbar slot places, or null. */
export function selectedBlock(game) {
  return HOTBAR[game.selected] ?? HOTBAR[0];
}

export function say(game, text, seconds = 2.6) {
  game.message = text;
  game.messageTimer = seconds;
}

/** Start a fresh run from the same seed: the isles are whole again. */
export function startRun(game) {
  game.world = new World(game.seed);
  game.player = createPlayer(game.world.spawn);
  game.time = 0;
  game.lives = START_LIVES;
  game.shards = 0;
  game.inventory = { ...START_INVENTORY };
  game.selected = 0;
  game.aim = null;
  game.hover = null;
  game.message = '';
  game.messageTimer = 0;
  game.hurtFlash = 0;
  game.mineLock = 0;
  game.stats = { mined: 0, placed: 0, flips: 0, respawns: 0 };
  game.mode = MODE.PLAY;
  game.events.push({ type: 'start' });
  say(game, 'Mine the ember, follow the shards. F flips your weight.', 4);
}

export function togglePause(game) {
  if (game.mode === MODE.PLAY) game.mode = MODE.PAUSED;
  else if (game.mode === MODE.PAUSED) game.mode = MODE.PLAY;
}

function finish(game) {
  if (game.mode !== MODE.PLAY) return;
  game.mode = MODE.WON;
  const seconds = game.time;
  if (game.best === 0 || seconds < game.best) {
    game.best = seconds;
    writeBest(seconds);
  }
  game.events.push({ type: 'won' });
}

function loseLife(game) {
  game.lives -= 1;
  game.stats.respawns += 1;
  game.hurtFlash = 1;
  if (game.lives <= 0) {
    game.mode = MODE.LOST;
    game.events.push({ type: 'lost' });
    return;
  }
  resetPlayer(game.player, game.world.spawn);
  game.player.pos.y += 0.1;
  game.hurtFlash = 1;
  game.events.push({ type: 'hurt' });
  say(game, `The void took a life. ${game.lives} left.`, 3);
}

function mine(game) {
  const pick = game.aim;
  if (!pick) return;
  const type = game.world.get(pick.x, pick.y, pick.z);
  if (!type) return;
  game.world.remove(pick.x, pick.y, pick.z);
  if (BLOCKS[type]?.placeable) game.inventory[type] = (game.inventory[type] ?? 0) + 1;
  game.stats.mined += 1;
  game.mineLock = 0.12;
  game.events.push({ type: 'mine', block: type, x: pick.x, y: pick.y, z: pick.z });
}

function build(game) {
  const hover = game.hover;
  if (!hover) return;
  const type = selectedBlock(game);
  if (!type) return;
  if ((game.inventory[type] ?? 0) <= 0) {
    say(game, `No ${BLOCKS[type].name} left. Mine some.`, 1.8);
    return;
  }
  const { x, y, z } = hover;
  if (game.world.isSolid(x, y, z)) return;
  if (cellTouchesPlayer(game.player, x, y, z)) {
    say(game, 'No room to build there.', 1.6);
    return;
  }
  game.world.set(x, y, z, type);
  game.inventory[type] -= 1;
  game.stats.placed += 1;
  game.mineLock = 0.1;
  game.events.push({ type: 'place', block: type, x, y, z });
}

/** One fixed update: aim, requests, physics, shards, void. */
export function updateGame(game, dt, controls, viewDirection) {
  game.messageTimer = Math.max(0, game.messageTimer - dt);
  game.hurtFlash = Math.max(0, game.hurtFlash - dt * 2.4);
  game.mineLock = Math.max(0, game.mineLock - dt);
  if (game.mode !== MODE.PLAY) {
    game.aim = null;
    game.hover = null;
    return;
  }
  game.time += dt;

  const eye = eyePosition(game.player);
  const pick = pickCell(game.world, eye, viewDirection);
  game.aim = pick;
  game.hover = pick ? targetCell(pick) : null;

  if (controls.flip) {
    if (game.player.flipCharge >= 0.995) {
      flipGravity(game.player);
      game.stats.flips += 1;
      game.events.push({ type: 'flip', x: game.player.pos.x, y: game.player.pos.y, z: game.player.pos.z });
      say(game, game.player.gravity === 1 ? 'Weight back down.' : 'Weight let go — drifting up!', 2.2);
    } else {
      say(game, 'Drift is still building. Stand on something.', 1.4);
    }
  }

  if (controls.slot !== undefined && controls.slot >= 0) {
    game.selected = Math.min(HOTBAR.length - 1, controls.slot);
  }
  const wheel = controls.wheel ?? 0;
  if (wheel !== 0) {
    game.selected = (game.selected + (wheel > 0 ? 1 : -1) + HOTBAR.length) % HOTBAR.length;
  }

  if (controls.mine && game.mineLock <= 0) mine(game);
  if (controls.place && game.mineLock <= 0) build(game);

  const forward = controls.forward ?? 0;
  const right = controls.right ?? 0;
  const yaw = controls.yaw ?? 0;
  const wish = {
    x: -Math.sin(yaw) * forward + Math.cos(yaw) * right,
    z: -Math.cos(yaw) * forward - Math.sin(yaw) * right,
  };
  stepPlayer(game.player, game.world, dt, wish, controls.jump ?? false);

  if (game.player.grounded) {
    game.player.flipCharge = Math.min(1, game.player.flipCharge + FLIP_REFILL * dt);
  }

  const shard = game.world.shardNear(game.player.pos.x, game.player.pos.y, game.player.pos.z);
  if (shard) {
    shard.taken = true;
    game.shards += 1;
    game.events.push({ type: 'shard', x: shard.x, y: shard.y, z: shard.z });
    if (game.shards >= game.total) finish(game);
    else say(game, `Shard ${game.shards} of ${game.total}.`, 2);
  }

  if (isOutOfWorld(game.player)) loseLife(game);
}

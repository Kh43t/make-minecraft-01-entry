// The staged scenes behind ?shot=start|play|build|end&seed=N. Each one builds the real world and
// the real state, then aims the camera at what that moment is about; the screenshot is a render of
// the same code path a player sees, never a painted picture.
import { MODE, say, startRun } from './game.js';
import { CENTRE, PLAYER_HALF_HEIGHT, SKY_FLOOR } from './config.js';
import { createRig } from './camera.js';

const HH = PLAYER_HALF_HEIGHT;

function markShards(game, count) {
  for (let i = 0; i < game.world.shards.length && i < count; i += 1) game.world.shards[i].taken = true;
  game.shards = count;
}

function dressInventory(game, dose) {
  Object.assign(game.inventory, dose);
}

function stampBridge(world, startX, y, z, length, type) {
  for (let i = 0; i < length; i += 1) world.set(startX + i, y, z, type);
  world.dirty = true;
}

/** The title card's vista: the lower isle low in frame, the sky isles hanging above it. */
export function titleView() {
  return {
    pos: { x: CENTRE + 0.5, y: 3.0, z: CENTRE + 27 },
    target: { x: CENTRE - 1, y: 16, z: CENTRE - 12 },
  };
}

/** Walk a sky isle's rim outward at one row and return the first air cell past its blocks. */
function skyEdge(world, island, z) {
  const row = Math.round(z);
  for (let x = Math.round(island.cx) + 2; x < 44; x += 1) {
    if (!world.has(x, island.base, row) && world.has(x - 1, island.base, row)) return { x, z: row };
  }
  return null;
}

export function stageShot(name, { game }) {
  startRun(game);
  game.mode = MODE.PLAY;
  game.message = '';
  game.messageTimer = 0;
  game.events.length = 0;
  game.view = null;
  const world = game.world;

  if (name === 'start' || name === undefined || name === '') {
    game.mode = MODE.TITLE;
    game.player.pos.y = world.spawn.y + HH;
    game.view = titleView();
    return;
  }

  if (name === 'play') {
    const player = game.player;
    // Off a sky isle's rim, a body that has just let its weight go and is rushing up at it.
    const island = world.skyIsles[0] ?? { cx: CENTRE, cz: CENTRE, base: SKY_FLOOR, radius: 5 };
    player.pos.x = island.cx;
    player.pos.y = island.base - 4.0;
    player.pos.z = island.cz + island.radius + 2.5;
    player.vel.x = 0.6;
    player.vel.y = -9.5;
    player.vel.z = -0.4;
    player.gravity = -1;
    player.flipSpin = 1;
    player.flipCharge = 0.44;
    player.grounded = false;
    player.facing = 0.35;
    game.time = 74;
    game.lives = 2;
    markShards(game, 3);
    dressInventory(game, { moss: 21, slate: 15, ember: 6, drift: 12, rime: 3 });
    // A little building below, so the shot shows mining and placing really happened.
    const groundY = world.surfaceTop(Math.round(player.pos.x) - 3, Math.round(player.pos.z) + 2);
    if (groundY !== null) {
      stampBridge(world, Math.round(player.pos.x) - 4, groundY + 1, Math.round(player.pos.z) + 2, 3, 'moss');
      stampBridge(world, Math.round(player.pos.x) - 4, groundY + 2, Math.round(player.pos.z) + 2, 2, 'slate');
      world.set(Math.round(player.pos.x) - 2, groundY + 3, Math.round(player.pos.z) + 2, 'ember');
    }
    world.dirty = true;
    game.events.push({ type: 'flip', x: player.pos.x, y: player.pos.y, z: player.pos.z });
    say(game, 'Weight let go — drifting up!', 3.2);
    // The camera hangs below and behind the drifter, looking up the way they are falling.
    game.view = {
      pos: { x: player.pos.x + 3.0, y: player.pos.y - 2.4, z: player.pos.z + 4.6 },
      target: { x: player.pos.x - 0.6, y: player.pos.y + 1.6, z: player.pos.z - 1.2 },
    };
    return;
  }

  if (name === 'build') {
    const player = game.player;
    // Stand on the underside of a sky isle's rim and lay a drift bridge out past its edge.
    const island = world.skyIsles[3] ?? world.skyIsles[0];
    let edge = island ? skyEdge(world, island, island.cz) : null;
    if (!edge && island) edge = skyEdge(world, island, island.cz + 2);
    const base = island ? island.base : SKY_FLOOR;
    const edgeX = edge ? edge.x : 32;
    const edgeZ = edge ? edge.z : 24;
    const bridgeLength = 5;
    stampBridge(world, edgeX, base, edgeZ, bridgeLength, 'drift');
    world.set(edgeX + bridgeLength - 1, base, edgeZ, 'rime');
    world.set(edgeX + 1, base - 1, edgeZ + 2, 'ember');
    world.dirty = true;

    player.pos.x = edgeX + bridgeLength - 0.5;
    player.pos.y = base - HH - 0.02;
    player.pos.z = edgeZ + 0.5;
    player.vel.x = 0;
    player.vel.y = 0;
    player.vel.z = 0;
    player.gravity = -1;
    player.flipSpin = 1;
    player.flipCharge = 1;
    player.grounded = true;
    player.facing = Math.PI / 2;
    game.time = 128;
    game.lives = 3;
    markShards(game, 5);
    dressInventory(game, { moss: 9, slate: 7, ember: 2, drift: 14, rime: 4 });
    game.selected = 3;
    say(game, 'Building against the sky.', 3.2);
    game.view = {
      pos: { x: player.pos.x + 2.2, y: player.pos.y - 3.0, z: player.pos.z + 6.2 },
      target: { x: player.pos.x - 1.6, y: player.pos.y + 1.4, z: player.pos.z },
    };
    return;
  }

  if (name === 'end' || name === 'win') {
    markShards(game, game.world.shards.length);
    game.mode = MODE.WON;
    game.time = 194;
    game.lives = 2;
    game.best = 194;
    game.selected = 2;
    game.view = {
      pos: { x: CENTRE - 2, y: 20, z: CENTRE - 33 },
      target: { x: CENTRE, y: 8, z: CENTRE + 2 },
    };
    return;
  }

  // Unknown scene names fall back to the title card.
  game.mode = MODE.TITLE;
  game.view = titleView();
}

// The drifter: a body with a gravity direction instead of a fixed down. The same collision code
// runs whichever way it falls, so a flip needs no special cases: the feet point along gravity and
// the ceiling becomes the floor.
import {
  AIR_ACCEL,
  AIR_DRAG,
  GRAVITY,
  GROUND_ACCEL,
  GROUND_DRAG,
  JUMP_SPEED,
  MAX_FALL_SPEED,
  MOVE_SPEED,
  PLAYER_EYE,
  PLAYER_HALF_HEIGHT,
  PLAYER_HALF_WIDTH,
  VOID_Y_HIGH,
  VOID_Y_LOW,
} from './config.js';

const HW = PLAYER_HALF_WIDTH;
const HH = PLAYER_HALF_HEIGHT;
const EPS = 1e-4;

export function createPlayer(spawn) {
  const player = {
    pos: { x: spawn.x, y: spawn.y + HH + 0.05, z: spawn.z },
    vel: { x: 0, y: 0, z: 0 },
    gravity: 1,
    grounded: true,
    flipCharge: 1,
    flipSpin: 0,
    facing: 0,
    stepPhase: 0,
    spawn: { ...spawn },
  };
  return player;
}

export function resetPlayer(player, spawn = player.spawn) {
  player.pos.x = spawn.x;
  player.pos.y = spawn.y + HH + 0.05;
  player.pos.z = spawn.z;
  player.vel.x = 0;
  player.vel.y = 0;
  player.vel.z = 0;
  player.gravity = 1;
  player.grounded = true;
  player.flipCharge = 1;
  player.flipSpin = 0;
  player.stepPhase = 0;
}

export function flipGravity(player) {
  player.gravity *= -1;
  player.grounded = false;
  player.flipCharge = 0;
  // A small shove in the new down, so the flip reads as a launch and not a stumble.
  player.vel.y = -player.gravity * 3.4;
  player.vel.x *= 0.4;
  player.vel.z *= 0.4;
}

export function eyePosition(player) {
  return {
    x: player.pos.x,
    y: player.pos.y + player.gravity * PLAYER_EYE,
    z: player.pos.z,
  };
}

export function isOutOfWorld(player) {
  return player.pos.y < VOID_Y_LOW || player.pos.y > VOID_Y_HIGH;
}

/** Whether a whole cell would overlap the player's body: a placed block may not swallow them. */
export function cellTouchesPlayer(player, x, y, z) {
  return (
    x + 1 > player.pos.x - HW &&
    x < player.pos.x + HW &&
    y + 1 > player.pos.y - HH &&
    y < player.pos.y + HH &&
    z + 1 > player.pos.z - HW &&
    z < player.pos.z + HW
  );
}

function approach(value, target, maxDelta) {
  if (value < target) return Math.min(target, value + maxDelta);
  if (value > target) return Math.max(target, value - maxDelta);
  return value;
}

function forEachOverlap(player, fx, fy, fz) {
  const x0 = Math.floor(player.pos.x - HW + EPS);
  const x1 = Math.floor(player.pos.x + HW - EPS);
  const y0 = Math.floor(player.pos.y - HH + EPS);
  const y1 = Math.floor(player.pos.y + HH - EPS);
  const z0 = Math.floor(player.pos.z - HW + EPS);
  const z1 = Math.floor(player.pos.z + HW - EPS);
  for (let x = x0; x <= x1; x += 1) {
    for (let y = y0; y <= y1; y += 1) {
      for (let z = z0; z <= z1; z += 1) if (fx(x, y, z, fy, fz)) return true;
    }
  }
  return false;
}

function collideX(player, world) {
  if (player.vel.x === 0) return;
  const x0 = Math.floor(player.pos.x - HW + EPS);
  const x1 = Math.floor(player.pos.x + HW - EPS);
  const z0 = Math.floor(player.pos.z - HW + EPS);
  const z1 = Math.floor(player.pos.z + HW - EPS);
  const y0 = Math.floor(player.pos.y - HH + EPS);
  const y1 = Math.floor(player.pos.y + HH - EPS);
  const cellX = player.vel.x > 0 ? x1 : x0;
  for (let y = y0; y <= y1; y += 1) {
    for (let z = z0; z <= z1; z += 1) {
      if (!world.isSolid(cellX, y, z)) continue;
      player.pos.x = player.vel.x > 0 ? cellX - HW - EPS : cellX + 1 + HW + EPS;
      player.vel.x = 0;
      return;
    }
  }
}

function collideZ(player, world) {
  if (player.vel.z === 0) return;
  const x0 = Math.floor(player.pos.x - HW + EPS);
  const x1 = Math.floor(player.pos.x + HW - EPS);
  const z0 = Math.floor(player.pos.z - HW + EPS);
  const z1 = Math.floor(player.pos.z + HW - EPS);
  const y0 = Math.floor(player.pos.y - HH + EPS);
  const y1 = Math.floor(player.pos.y + HH - EPS);
  const cellZ = player.vel.z > 0 ? z1 : z0;
  for (let x = x0; x <= x1; x += 1) {
    for (let y = y0; y <= y1; y += 1) {
      if (!world.isSolid(x, y, cellZ)) continue;
      player.pos.z = player.vel.z > 0 ? cellZ - HW - EPS : cellZ + 1 + HW + EPS;
      player.vel.z = 0;
      return;
    }
  }
}

function collideY(player, world) {
  if (player.vel.y === 0) return;
  const x0 = Math.floor(player.pos.x - HW + EPS);
  const x1 = Math.floor(player.pos.x + HW - EPS);
  const z0 = Math.floor(player.pos.z - HW + EPS);
  const z1 = Math.floor(player.pos.z + HW - EPS);
  const feet = player.vel.y < 0 ? player.pos.y - HH : player.pos.y + HH;
  const cellY = Math.floor(feet);
  for (let x = x0; x <= x1; x += 1) {
    for (let z = z0; z <= z1; z += 1) {
      if (!world.isSolid(x, cellY, z)) continue;
      if (player.vel.y < 0) {
        player.pos.y = cellY + 1 + HH + EPS;
        if (player.gravity === 1) player.grounded = true;
      } else {
        player.pos.y = cellY - HH - EPS;
        if (player.gravity === -1) player.grounded = true;
      }
      player.vel.y = 0;
      return;
    }
  }
}

/** Is there ground just past the feet, in the direction gravity pulls? */
function groundedProbe(player, world) {
  const reach = 0.06;
  const edge = player.gravity === 1 ? player.pos.y - HH - reach : player.pos.y + HH + reach;
  const cellY = Math.floor(edge);
  const x0 = Math.floor(player.pos.x - HW + EPS);
  const x1 = Math.floor(player.pos.x + HW - EPS);
  const z0 = Math.floor(player.pos.z - HW + EPS);
  const z1 = Math.floor(player.pos.z + HW - EPS);
  for (let x = x0; x <= x1; x += 1) {
    for (let z = z0; z <= z1; z += 1) if (world.isSolid(x, cellY, z)) return true;
  }
  return false;
}

/**
 * One fixed physics step. `wish` is the world-space direction the player wants to walk, already
 * turned from the camera's yaw, and `jump` is the one-frame jump request.
 */
export function stepPlayer(player, world, dt, wish, jump) {
  let wx = wish.x;
  let wz = wish.z;
  const length = Math.hypot(wx, wz);
  if (length > 1) {
    wx /= length;
    wz /= length;
  }
  const targetX = wx * MOVE_SPEED;
  const targetZ = wz * MOVE_SPEED;
  const accel = player.grounded ? GROUND_ACCEL : AIR_ACCEL;
  const hasInput = length > 0.01;
  player.vel.x = approach(player.vel.x, targetX, (hasInput ? accel : player.grounded ? GROUND_DRAG : AIR_DRAG) * dt * (hasInput ? 1 : 1));
  player.vel.z = approach(player.vel.z, targetZ, (hasInput ? accel : player.grounded ? GROUND_DRAG : AIR_DRAG) * dt * (hasInput ? 1 : 1));

  if (jump && player.grounded) {
    player.vel.y = -player.gravity * JUMP_SPEED;
    player.grounded = false;
  }

  // gravity is 1 for weight down and -1 for weight up, so the pull is subtracted from the climb.
  player.vel.y -= player.gravity * GRAVITY * dt;
  player.vel.y = Math.max(-MAX_FALL_SPEED, Math.min(MAX_FALL_SPEED, player.vel.y));

  player.pos.x += player.vel.x * dt;
  collideX(player, world);
  player.pos.z += player.vel.z * dt;
  collideZ(player, world);
  player.pos.y += player.vel.y * dt;
  collideY(player, world);

  if (player.grounded && player.vel.y === 0 && !groundedProbe(player, world)) player.grounded = false;
  if (!player.grounded && Math.abs(player.vel.y) < 0.4 && groundedProbe(player, world) && !jump) player.grounded = true;

  const speed = Math.hypot(player.vel.x, player.vel.z);
  if (speed > 0.4) {
    player.facing = Math.atan2(player.vel.x, player.vel.z);
    player.stepPhase += dt * speed * 1.9;
  }

  const spinTarget = player.gravity === -1 ? 1 : 0;
  player.flipSpin = approach(player.flipSpin, spinTarget, dt * 4.2);
  player.standing = player.grounded;
}

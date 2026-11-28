// The third-person rig: a yaw and pitch the mouse turns, an over-the-shoulder position that follows
// the drifter, and the aim point the crosshair is pinned to. Kept free of three.js so the rules and
// the screenshots can ask for the same direction the renderer draws.
import { PLAYER_EYE } from './config.js';

const DISTANCE = 4.8;
const LOOK_AHEAD = 7;
const SHOULDER = 1.0;
const LIFT = 0.5;
const MIN_PITCH = -1.3;
const MAX_PITCH = 1.3;

export function createRig(yaw = 0.45, pitch = 0.22) {
  return { yaw, pitch, distance: DISTANCE, shoulder: SHOULDER, lift: LIFT };
}

/** Turn the rig by mouse movement, in pixels. */
export function look(rig, dx, dy, sensitivity = 0.0026) {
  rig.yaw -= dx * sensitivity;
  rig.pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, rig.pitch + dy * sensitivity));
}

export function directionOf(rig) {
  const cos = Math.cos(rig.pitch);
  return { x: -Math.sin(rig.yaw) * cos, y: Math.sin(rig.pitch), z: -Math.cos(rig.yaw) * cos };
}

/** The aim point a few units ahead of the eye: the crosshair is drawn where this projects. */
export function aimPoint(player, rig, ahead = 5) {
  const eye = {
    x: player.pos.x,
    y: player.pos.y + player.gravity * PLAYER_EYE,
    z: player.pos.z,
  };
  const dir = directionOf(rig);
  return { x: eye.x + dir.x * ahead, y: eye.y + dir.y * ahead, z: eye.z + dir.z * ahead };
}

/** Where the camera sits and what it watches, for a player body. */
export function cameraPose(player, rig) {
  const eye = {
    x: player.pos.x,
    y: player.pos.y + player.gravity * PLAYER_EYE,
    z: player.pos.z,
  };
  const dir = directionOf(rig);
  const right = { x: Math.cos(rig.yaw), y: 0, z: -Math.sin(rig.yaw) };
  const pos = {
    x: eye.x - dir.x * rig.distance + right.x * rig.shoulder,
    y: eye.y - dir.y * rig.distance + rig.lift,
    z: eye.z - dir.z * rig.distance + right.z * rig.shoulder,
  };
  const target = {
    x: eye.x + dir.x * LOOK_AHEAD,
    y: eye.y + dir.y * LOOK_AHEAD,
    z: eye.z + dir.z * LOOK_AHEAD,
  };
  return { pos, target, eye, dir, right };
}

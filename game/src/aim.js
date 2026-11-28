// Where the crosshair is pointing: a short ray march through the voxel grid from the drifter's
// eye. Mining takes the cell it lands in; building takes the neighbouring cell on the face it
// struck, which is also what the outline box shows.
import { REACH } from './config.js';

const STEP_LENGTH = 0.03;

const faceNormal = (fromX, fromY, fromZ, hitX, hitY, hitZ) => ({
  x: fromX - hitX,
  y: fromY - hitY,
  z: fromZ - hitZ,
});

/**
 * March along `direction` from `origin` until a solid cell is hit within `reach` units.
 * Returns { x, y, z, normal, distance } for the struck cell, or null when the ray meets only air.
 */
export function pickCell(world, origin, direction, reach = REACH) {
  let lastX = Math.floor(origin.x);
  let lastY = Math.floor(origin.y);
  let lastZ = Math.floor(origin.z);
  if (world.isSolid(lastX, lastY, lastZ)) {
    return { x: lastX, y: lastY, z: lastZ, normal: { x: 0, y: 1, z: 0 }, distance: 0 };
  }
  const steps = Math.ceil(reach / STEP_LENGTH);
  for (let i = 1; i <= steps; i += 1) {
    const travelled = i * STEP_LENGTH;
    const x = origin.x + direction.x * travelled;
    const y = origin.y + direction.y * travelled;
    const z = origin.z + direction.z * travelled;
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    const cz = Math.floor(z);
    if (cx === lastX && cy === lastY && cz === lastZ) continue;
    if (world.isSolid(cx, cy, cz)) {
      return { x: cx, y: cy, z: cz, normal: faceNormal(lastX, lastY, lastZ, cx, cy, cz), distance: travelled };
    }
    lastX = cx;
    lastY = cy;
    lastZ = cz;
  }
  return null;
}

/** The cell a new block would fill, from a pick's struck face. */
export function targetCell(pick) {
  return { x: pick.x + pick.normal.x, y: pick.y + pick.normal.y, z: pick.z + pick.normal.z };
}

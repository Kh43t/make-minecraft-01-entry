// Seeded randomness and smooth value noise. The seed alone decides every hill, vein, shard and
// cloud cluster, so ?seed=N always builds the same isles and the same staged screenshot.
import { WORLD_SIZE } from './config.js';

/** A mulberry32 generator: fast, uniform enough for scenery, the same numbers on every machine. */
export function createRandom(seed) {
  let state = (seed >>> 0) || 0x1a2b3c4d;
  return function random() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (t) => t * t * (3 - 2 * t);

/**
 * A tileable value-noise field in [0, 1): a 256 by 256 table of random heights, read with
 * smooth bilinear interpolation. The field is consulted with world coordinates scaled by the
 * caller, which is how the isles get big soft bays and small hard crags at once.
 */
export function createNoise(seed, tableSize = 256) {
  const random = createRandom(seed ^ 0x9e3779b9);
  const values = new Float32Array(tableSize * tableSize);
  for (let i = 0; i < values.length; i += 1) values[i] = random();
  const mask = tableSize - 1;
  const at = (x, z) => values[((x & mask) * tableSize) + (z & mask)];
  return function noise(x, z) {
    const x0 = Math.floor(x);
    const z0 = Math.floor(z);
    const fx = smooth(x - x0);
    const fz = smooth(z - z0);
    const a = at(x0, z0);
    const b = at(x0 + 1, z0);
    const c = at(x0, z0 + 1);
    const d = at(x0 + 1, z0 + 1);
    const top = a + (b - a) * fx;
    const bottom = c + (d - c) * fx;
    return top + (bottom - top) * fz;
  };
}

/** A few octaves of noise, each half the weight of the one before it. */
export function fbm(noise, x, z, octaves = 3) {
  let sum = 0;
  let amplitude = 1;
  let total = 0;
  for (let i = 0; i < octaves; i += 1) {
    sum += noise(x, z) * amplitude;
    total += amplitude;
    amplitude *= 0.5;
    x *= 2.03;
    z *= 2.03;
  }
  return sum / total;
}

/** A random point in a ring around the world's middle, in cell coordinates. */
export function ringPoint(random, centre, inner, outer, maxTries = 40) {
  for (let i = 0; i < maxTries; i += 1) {
    const angle = random() * Math.PI * 2;
    const radius = inner + random() * (outer - inner);
    const x = Math.round(centre + Math.cos(angle) * radius);
    const z = Math.round(centre + Math.sin(angle) * radius);
    if (x > 2 && z > 2 && x < WORLD_SIZE - 3 && z < WORLD_SIZE - 3) return [x, z];
  }
  return [Math.round(centre), Math.round(centre)];
}

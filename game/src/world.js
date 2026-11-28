// The isles themselves: two layers of voxel terrain, generated from a seed, plus the shards the
// run is scored on. The lower isles are moss and slate with ember spires; the sky isles hang from
// SKY_FLOOR and are drift and rime, so the two halves read as different places even from afar.
//
// A cell is one unit cube at integer (x, y, z). Air is a missing key, which keeps the store dense
// and lets the renderer rebuild its instance buffers from whatever survived mining and building.
import { SKY_FLOOR, WORLD_SIZE, Y_CEIL, Y_FLOOR } from './config.js';
import { createNoise, createRandom, fbm, ringPoint } from './random.js';

const CENTRE = WORLD_SIZE / 2;

// The sky isles: five separate shelves, not one lid over the world. Each hangs with a staggered
// underside (the floor a flipped drifter lands on) and a keel of drift blocks under its middle, so
// the drift is a real archipelago to fall up into and daylight reaches the lower isles beneath it.
const SKY_ISLES = [
  { angle: 0.28, dist: 9.2, radius: 5.8, rise: 0 },
  { angle: 1.62, dist: 12.4, radius: 4.4, rise: 3 },
  { angle: 2.72, dist: 3.8, radius: 5.2, rise: 1 },
  { angle: 4.05, dist: 10.6, radius: 6.1, rise: 2 },
  { angle: 5.26, dist: 8.4, radius: 4.0, rise: 4 }
];

export class World {
  constructor(seed = 1) {
    this.seed = (seed >>> 0) || 1;
    this.cells = new Map();
    this.shards = [];
    this.skyIsles = [];
    this.spawn = { x: CENTRE + 0.5, y: 3, z: CENTRE + 0.5 };
    this.dirty = true;
    this.generate();
  }

  static key(x, y, z) {
    return `${x},${y},${z}`;
  }

  get(x, y, z) {
    return this.cells.get(World.key(x, y, z)) ?? null;
  }

  has(x, y, z) {
    return this.cells.has(World.key(x, y, z));
  }

  set(x, y, z, type) {
    if (y < Y_FLOOR || y > Y_CEIL) return;
    this.cells.set(World.key(x, y, z), type);
    this.dirty = true;
  }

  remove(x, y, z) {
    const key = World.key(x, y, z);
    if (!this.cells.delete(key)) return null;
    this.dirty = true;
    return key;
  }

  isSolid(x, y, z) {
    return this.cells.has(World.key(x, y, z));
  }

  /** The highest solid cell in a column, or null when the column is all air. */
  surfaceTop(x, z) {
    for (let y = Y_CEIL; y > Y_FLOOR; y -= 1) if (this.has(x, y, z)) return y;
    return null;
  }

  /** The lowest solid cell of the sky isles above a column, or null. */
  skyUnderside(x, z) {
    for (let y = SKY_FLOOR - 8; y <= Y_CEIL; y += 1) if (this.has(x, y, z)) return y;
    return null;
  }

  generate() {
    const noise = createNoise(this.seed);
    const random = createRandom(this.seed ^ 0x51f15e);
    this.buildLowerIsles(noise);
    this.buildSkyIsles(noise, random);
    this.buildSpawnShelf();
    this.buildSpawnPad();
    const towers = this.buildEmberSpires(random);
    this.scatterShards(random, towers);
    this.dirty = true;
  }

  buildLowerIsles(noise) {
    for (let x = 0; x < WORLD_SIZE; x += 1) {
      for (let z = 0; z < WORLD_SIZE; z += 1) {
        const dx = x + 0.5 - CENTRE;
        const dz = z + 0.5 - CENTRE;
        const r = Math.hypot(dx, dz);
        const edge = 17.8 + 3.6 * noise(x * 0.12 + 4.1, z * 0.12 + 9.3);
        if (r > edge) continue;
        // A few open chimneys near the middle make the isles worth wandering, without cutting the
        // spawn platform out from under the player.
        if (r > 7 && noise(x * 0.41 + 21.7, z * 0.41 + 31.3) > 0.945) continue;
        const rim = Math.min(1, Math.max(0, (r - (edge - 3)) / 3));
        const rise = fbm(noise, x * 0.17, z * 0.17, 3);
        const top = Math.round(1.5 + (rise - 0.5) * 4 - rim * 2);
        const depth = 3 + Math.round(noise(x * 0.33 + 7.1, z * 0.33 + 11.9) * 2.5);
        const bottom = top - depth;
        for (let y = bottom + 1; y <= top; y += 1) {
          let type = y === top ? 'moss' : 'slate';
          if (type === 'slate' && noise(x * 0.55 + 51.3, z * 0.55 + 61.7) > 0.875) type = 'ember';
          this.set(x, y, z, type);
        }
        if (noise(x * 0.5 + 81.1, z * 0.5 + 91.7) > 0.72) this.set(x, bottom, z, 'slate');
      }
    }
  }

  buildSkyIsles(noise, random) {
    this.skyIsles = [];
    for (const spec of SKY_ISLES) {
      const angle = spec.angle + (random() - 0.5) * 0.36;
      const dist = spec.dist + (random() - 0.5) * 2.2;
      const radius = spec.radius + (random() - 0.5) * 1.2;
      const base = SKY_FLOOR + Math.round(spec.rise + (random() - 0.5));
      const cx = CENTRE + Math.cos(angle) * dist;
      const cz = CENTRE + Math.sin(angle) * dist;
      const island = { cx, cz, radius, base, bottoms: [] };
      const span = Math.ceil(radius + 3);

      for (let x = Math.floor(cx) - span; x <= Math.ceil(cx) + span; x += 1) {
        for (let z = Math.floor(cz) - span; z <= Math.ceil(cz) + span; z += 1) {
          if (x < 0 || z < 0 || x >= WORLD_SIZE || z >= WORLD_SIZE) continue;
          const dx = x + 0.5 - cx;
          const dz = z + 0.5 - cz;
          const r = Math.hypot(dx, dz);
          const edge = radius + (noise(x * 0.29 + angle * 10, z * 0.29 + angle * 7) - 0.5) * 2.6;
          if (r > edge) continue;

          const middle = 1 - r / edge;
          const crown = Math.round(1 + fbm(noise, x * 0.19 + 41.3, z * 0.19 + 67.9, 3) * 3.4 * middle);
          const keel = Math.round(middle * middle * (1 + noise(x * 0.47 + 9.1, z * 0.47 + 3.7) * 3.4));
          const bottom = base - keel;
          const top = base + crown;
          for (let y = bottom; y <= top; y += 1) {
            const vein = y !== bottom && noise(x * 0.63 + 71.9, z * 0.63 + 91.3) > 0.78;
            this.set(x, y, z, vein ? 'rime' : 'drift');
          }
          // A few thin pendants hang off the flat rim: something to bump into, mine and build from.
          if (keel === 0 && noise(x * 0.5 + 31.7, z * 0.5 + 43.1) > 0.82) this.set(x, bottom - 1, z, 'drift');
          island.bottoms.push({ x, y: bottom, z });
        }
      }
      this.skyIsles.push(island);
    }
  }

  /**
   * A small shelf directly over the spawn pad. Every seed's sky isles are drawn from noise, and one
   * can miss the column above the pad; this guarantees the first flip of a run has somewhere to
   * land, so the twist teaches itself instead of dropping a new drifter into the void. Its rime
   * underside is the landmark you look for on the way back up.
   */
  buildSpawnShelf() {
    const base = SKY_FLOOR + 1;
    for (let y = base; y <= base + 2; y += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        for (let dz = -2; dz <= 2; dz += 1) {
          const corner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
          if (corner && y === base) continue;
          this.set(CENTRE + dx, y, CENTRE + dz, y === base ? 'rime' : 'drift');
        }
      }
    }
  }

  buildSpawnPad() {
    const cx = CENTRE;
    const cz = CENTRE;
    for (let dx = -2; dx <= 2; dx += 1) {
      for (let dz = -2; dz <= 2; dz += 1) {
        const x = cx + dx;
        const z = cz + dz;
        for (let y = -1; y <= 1; y += 1) this.set(x, y, z, 'slate');
        this.set(x, 2, z, 'moss');
      }
    }
    // Four ember marks at the pad's corners: the anchor a returning drifter aims for.
    for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) {
      this.set(cx + dx, 3, cz + dz, 'ember');
      this.set(cx + dx, 4, cz + dz, 'ember');
    }
    this.spawn = { x: cx + 0.5, y: 3, z: cz + 0.5 };
  }

  buildEmberSpires(random) {
    const towers = [];
    for (let i = 0; i < 3; i += 1) {
      const [x, z] = ringPoint(random, CENTRE, 9, 15);
      const top = this.surfaceTop(x, z);
      if (top === null) continue;
      const height = 4 + Math.floor(random() * 3);
      for (let h = 1; h <= height; h += 1) {
        this.set(x, top + h, z, h === height ? 'ember' : 'slate');
      }
      towers.push({ x, z, top: top + height });
    }
    return towers;
  }

  addShard(x, y, z) {
    this.shards.push({ id: this.shards.length, x: x + 0.5, y, z: z + 0.5, taken: false });
  }

  scatterShards(random, towers) {
    // Three shards crown the ember spires: climbing is the lower isles' own puzzle.
    for (const tower of towers) this.addShard(tower.x, tower.top + 1.55, tower.z);
    // Two more sit out on the moss, where the ground starts to break away.
    for (let i = towers.length; i < 5; i += 1) {
      const [x, z] = ringPoint(random, CENTRE, 11, 16);
      const top = this.surfaceTop(x, z);
      if (top === null) continue;
      this.addShard(x, top + 1.55, z);
    }
    // Four hang just under the sky isles' undersides, reachable only upside down.
    const undersides = [];
    for (const island of this.skyIsles) for (const cell of island.bottoms) undersides.push(cell);
    let placed = 0;
    for (let tries = 0; tries < 800 && placed < 4 && undersides.length > 0; tries += 1) {
      const cell = undersides[Math.floor(random() * undersides.length)];
      if (this.has(cell.x, cell.y - 1, cell.z)) continue;
      const pointX = cell.x + 0.5;
      const pointZ = cell.z + 0.5;
      if (this.shards.some((s) => Math.hypot(s.x - pointX, s.z - pointZ) < 4)) continue;
      this.addShard(cell.x, cell.y - 1.35, cell.z);
      placed += 1;
    }
  }

  /** A shard within reach of a body centre, if one is still uncollected. */
  shardNear(x, y, z, radius = 1.15) {
    for (const shard of this.shards) {
      if (shard.taken) continue;
      const dx = shard.x - x;
      const dy = shard.y - y;
      const dz = shard.z - z;
      if (dx * dx + dy * dy + dz * dz < radius * radius) return shard;
    }
    return null;
  }
}

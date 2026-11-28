// Everything the player sees: the block instancing, the twilight sky, the drifter model, the shard
// crystals, mining dust and the placement outline. It reads the world and the rules, and never
// changes them: world.dirty is the only signal it acts on.
import * as THREE from '../vendor/three.module.min.js';
import { BLOCKS, PALETTE, WORLD_SIZE } from './config.js';
import { cameraPose } from './camera.js';
import { createRandom } from './random.js';

const INSTANCE_CAP = 8192;
const PARTICLE_CAP = 260;
const CLOUD_CAP = 200;
const CENTRE = WORLD_SIZE / 2;

const hex = (value) => new THREE.Color(value);

function blockHash(x, y, z) {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x6a5f8a, 70, 165);

  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.08, 320);
  camera.up.set(0, 1, 0);

  // ------------------------------------------------------------- light
  const hemi = new THREE.HemisphereLight(0xbcd4ff, 0x6e5666, 1.08);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffd9a0, 2.05);
  sun.position.set(38, 46, 20);
  sun.target.position.set(CENTRE, 5, CENTRE);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -32;
  sun.shadow.camera.right = 32;
  sun.shadow.camera.top = 34;
  sun.shadow.camera.bottom = -34;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 150;
  sun.shadow.bias = -0.0007;
  scene.add(sun);
  scene.add(sun.target);
  // The fill comes from below on purpose: it is what lights the underside of the sky isles, the
  // surface a flipped drifter walks on, so the other half of the world reads as solid ground.
  const fill = new THREE.DirectionalLight(0xa8c0ff, 0.95);
  fill.position.set(-24, -30, -18);
  scene.add(fill);

  // ------------------------------------------------------------- sky dressing
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(11, 48),
    new THREE.MeshBasicMaterial({ color: PALETTE.sun, transparent: true, opacity: 0.92, depthWrite: false }),
  );
  sunDisc.position.set(70, 40, -110);
  scene.add(sunDisc);
  const sunHalo = new THREE.Mesh(
    new THREE.CircleGeometry(24, 48),
    new THREE.MeshBasicMaterial({ color: 0xffb066, transparent: true, opacity: 0.14, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  sunHalo.position.copy(sunDisc.position);
  sunHalo.position.z -= 0.5;
  scene.add(sunHalo);

  const starPositions = new Float32Array(340 * 3);
  const starRandom = createRandom(0x51a7);
  for (let i = 0; i < 340; i += 1) {
    const angle = starRandom() * Math.PI * 2;
    const radius = 110 + starRandom() * 70;
    starPositions[i * 3] = CENTRE + Math.cos(angle) * radius;
    starPositions[i * 3 + 1] = 30 + starRandom() * 90;
    starPositions[i * 3 + 2] = CENTRE + Math.sin(angle) * radius;
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(
    starGeometry,
    new THREE.PointsMaterial({ color: 0xdfe9ff, size: 0.9, transparent: true, opacity: 0.75, depthWrite: false, sizeAttenuation: true }),
  );
  scene.add(stars);

  // Clouds are box clusters drifting around the play space: a hint that the isles are afloat.
  const cloudMaterial = new THREE.MeshLambertMaterial({ color: 0xfbf3ff, emissive: 0x4a4066, transparent: true, opacity: 0.9 });
  const clouds = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), cloudMaterial, CLOUD_CAP);
  clouds.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  clouds.frustumCulled = false;
  const cloudRandom = createRandom(0xc10d);
  const cloudDummy = new THREE.Object3D();
  let cloudCount = 0;
  const cloudSpots = [];
  for (let cluster = 0; cluster < 22 && cloudCount < CLOUD_CAP; cluster += 1) {
    const angle = cloudRandom() * Math.PI * 2;
    const radius = 27 + cloudRandom() * 32;
    const cx = CENTRE + Math.cos(angle) * radius;
    const cz = CENTRE + Math.sin(angle) * radius;
    const cy = -16 + cloudRandom() * 40;
    const puffs = 4 + Math.floor(cloudRandom() * 5);
    for (let p = 0; p < puffs && cloudCount < CLOUD_CAP; p += 1) {
      const sx = 2.4 + cloudRandom() * 4.4;
      const sy = 1.4 + cloudRandom() * 1.8;
      const sz = 2.0 + cloudRandom() * 3.4;
      cloudDummy.position.set(cx + (cloudRandom() - 0.5) * 7, cy + (cloudRandom() - 0.5) * 2.4, cz + (cloudRandom() - 0.5) * 7);
      cloudDummy.scale.set(sx, sy, sz);
      cloudDummy.rotation.set(0, cloudRandom() * Math.PI, 0);
      cloudDummy.updateMatrix();
      clouds.setMatrixAt(cloudCount, cloudDummy.matrix);
      cloudCount += 1;
    }
    cloudSpots.push({ x: cx, z: cz, phase: cloudRandom() * Math.PI * 2 });
  }
  clouds.count = cloudCount;
  scene.add(clouds);

  // ------------------------------------------------------------- blocks
  const blockGeometry = new THREE.BoxGeometry(1, 1, 1);
  const meshes = {};
  for (const [type, def] of Object.entries(BLOCKS)) {
    const material = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(def.emissive),
    });
    const mesh = new THREE.InstancedMesh(blockGeometry, material, INSTANCE_CAP);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.setColorAt(0, new THREE.Color(def.color));
    scene.add(mesh);
    meshes[type] = { mesh, base: new THREE.Color(def.color), soft: def.soft };
  }

  const matrixDummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const counts = {};
  for (const type of Object.keys(BLOCKS)) counts[type] = 0;

  function syncWorld(world) {
    for (const type of Object.keys(BLOCKS)) counts[type] = 0;
    for (const [key, type] of world.cells) {
      const entry = meshes[type];
      if (!entry || !BLOCKS[type]) continue;
      const index = counts[type];
      if (index >= INSTANCE_CAP) continue;
      const parts = key.split(',');
      const x = Number(parts[0]);
      const y = Number(parts[1]);
      const z = Number(parts[2]);
      matrixDummy.position.set(x + 0.5, y + 0.5, z + 0.5);
      matrixDummy.rotation.set(0, 0, 0);
      matrixDummy.scale.set(1, 1, 1);
      matrixDummy.updateMatrix();
      entry.mesh.setMatrixAt(index, matrixDummy.matrix);
      const shade = (blockHash(x, y, z) - 0.5) * entry.soft * 2;
      tint.copy(entry.base).offsetHSL(0, 0, shade);
      entry.mesh.setColorAt(index, tint);
      counts[type] = index + 1;
    }
    for (const type of Object.keys(BLOCKS)) {
      const entry = meshes[type];
      entry.mesh.count = counts[type];
      entry.mesh.instanceMatrix.needsUpdate = true;
      if (entry.mesh.instanceColor) entry.mesh.instanceColor.needsUpdate = true;
    }
    world.dirty = false;
  }

  // ------------------------------------------------------------- shards
  const shardGroup = new THREE.Group();
  scene.add(shardGroup);
  const shardCoreGeometry = new THREE.OctahedronGeometry(0.36, 0);
  const shardHaloGeometry = new THREE.OctahedronGeometry(0.62, 0);
  const shardCoreMaterial = new THREE.MeshBasicMaterial({ color: PALETTE.shard });
  const shardHaloMaterial = new THREE.MeshBasicMaterial({
    color: PALETTE.shardGlow,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const shardMeshes = [];
  let shardsRef = null;

  function syncShards(world) {
    shardGroup.clear();
    shardsRef = world.shards;
    shardMeshes.length = 0;
    for (const shard of world.shards) {
      const group = new THREE.Group();
      const core = new THREE.Mesh(shardCoreGeometry, shardCoreMaterial);
      const halo = new THREE.Mesh(shardHaloGeometry, shardHaloMaterial);
      group.add(core, halo);
      group.position.set(shard.x, shard.y, shard.z);
      shardGroup.add(group);
      shardMeshes.push({ shard, group, core, halo });
    }
  }

  // ------------------------------------------------------------- player
  const playerGroup = new THREE.Group();
  scene.add(playerGroup);
  const coat = new THREE.MeshLambertMaterial({ color: PALETTE.playerCoat });
  const trim = new THREE.MeshLambertMaterial({ color: PALETTE.playerTrim });
  const dark = new THREE.MeshLambertMaterial({ color: 0x1c2433 });
  const skin = new THREE.MeshLambertMaterial({ color: 0xd9b28a });
  const visor = new THREE.MeshLambertMaterial({ color: PALETTE.playerVisor, emissive: 0x0a1b2a });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.6, 0.34), coat);
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.32), dark);
  hips.position.y = -0.34;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.44), skin);
  head.position.y = 0.55;
  const visorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.13, 0.05), visor);
  visorMesh.position.set(0, 0.58, 0.22);
  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.38), trim);
  scarf.position.y = 0.32;
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.44, 0.16), trim);
  pack.position.set(0, 0.0, -0.26);
  playerGroup.add(torso, hips, head, visorMesh, scarf, pack);

  const limbs = { legs: [], arms: [] };
  for (const side of [-1, 1]) {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.15, -0.36, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 0.22), dark);
    leg.position.y = -0.24;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.1, 0.28), trim);
    shoe.position.set(0, -0.5, 0.03);
    legPivot.add(leg, shoe);
    playerGroup.add(legPivot);
    limbs.legs.push(legPivot);

    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.39, 0.22, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.2), coat);
    arm.position.y = -0.24;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.12, 0.21), skin);
    hand.position.y = -0.52;
    armPivot.add(arm, hand);
    playerGroup.add(armPivot);
    limbs.arms.push(armPivot);
  }

  const yawQuat = new THREE.Quaternion();
  const flipQuat = new THREE.Quaternion();
  const upAxis = new THREE.Vector3(0, 1, 0);
  const flipAxis = new THREE.Vector3(0, 0, 1);

  // ------------------------------------------------------------- outlines
  const outlineMaterial = new THREE.LineBasicMaterial({ color: 0xfff1c9, transparent: true, opacity: 0.85 });
  const outlineGeometry = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004));
  const placeOutline = new THREE.LineSegments(outlineGeometry, outlineMaterial);
  placeOutline.visible = false;
  scene.add(placeOutline);

  const aimMaterial = new THREE.LineBasicMaterial({ color: 0xffa96b, transparent: true, opacity: 0.7 });
  const aimOutline = new THREE.LineSegments(outlineGeometry, aimMaterial);
  aimOutline.visible = false;
  scene.add(aimOutline);

  // ------------------------------------------------------------- particles
  const particleMaterial = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x0a0a12 });
  const particleMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), particleMaterial, PARTICLE_CAP);
  particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  particleMesh.frustumCulled = false;
  particleMesh.count = PARTICLE_CAP;
  particleMesh.setColorAt(0, new THREE.Color(0xffffff));
  scene.add(particleMesh);
  const particles = [];
  for (let i = 0; i < PARTICLE_CAP; i += 1) {
    particles.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 1, color: new THREE.Color() });
  }
  let particleCursor = 0;
  const particleDummy = new THREE.Object3D();

  function burst(x, y, z, colorValue, count, spread = 3.2) {
    for (let n = 0; n < count; n += 1) {
      const p = particles[particleCursor];
      particleCursor = (particleCursor + 1) % PARTICLE_CAP;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.6;
      p.y = y + (Math.random() - 0.5) * 0.6;
      p.z = z + (Math.random() - 0.5) * 0.6;
      p.vx = (Math.random() - 0.5) * spread;
      p.vy = (Math.random() - 0.2) * spread;
      p.vz = (Math.random() - 0.5) * spread;
      p.life = 0.5 + Math.random() * 0.55;
      p.max = p.life;
      p.size = 0.7 + Math.random() * 1.1;
      p.color.set(colorValue);
      particleMesh.setColorAt(particles.indexOf(p), p.color);
    }
    if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;
  }

  function updateParticles(dt) {
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      if (!p.active) {
        particleDummy.scale.set(0, 0, 0);
        particleDummy.position.set(0, -999, 0);
        particleDummy.updateMatrix();
        particleMesh.setMatrixAt(i, particleDummy.matrix);
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        particleDummy.scale.set(0, 0, 0);
        particleDummy.position.set(0, -999, 0);
      } else {
        p.vy -= 15 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        particleDummy.position.set(p.x, p.y, p.z);
        const scale = p.size * Math.min(1, p.life / p.max * 2);
        particleDummy.scale.set(scale, scale, scale);
        particleDummy.rotation.set(p.life * 4, p.life * 6, 0);
      }
      particleDummy.updateMatrix();
      particleMesh.setMatrixAt(i, particleDummy.matrix);
    }
    particleMesh.instanceMatrix.needsUpdate = true;
  }

  // ------------------------------------------------------------- shot helpers
  function handleEvents(events) {
    for (const event of events) {
      if (event.type === 'mine') {
        const color = BLOCKS[event.block]?.color ?? 0xffffff;
        burst(event.x + 0.5, event.y + 0.5, event.z + 0.5, color, 9, 3.4);
      } else if (event.type === 'place') {
        const color = BLOCKS[event.block]?.color ?? 0xffffff;
        burst(event.x + 0.5, event.y + 0.5, event.z + 0.5, color, 5, 2.2);
      } else if (event.type === 'flip') {
        burst(event.x, event.y, event.z, 0x9df3ff, 16, 4.6);
        burst(event.x, event.y, event.z, 0xffd9a0, 10, 3.4);
      } else if (event.type === 'shard') {
        burst(event.x, event.y, event.z, PALETTE.shard, 18, 4.4);
        burst(event.x, event.y, event.z, PALETTE.shardGlow, 12, 3.2);
      }
    }
  }

  let elapsed = 0;

  /** Crystal spin, drift and dust, without touching the renderer: shots simulate a beat of it. */
  function simulate(dt = 1 / 60) {
    elapsed += dt;
    for (const entry of shardMeshes) {
      entry.group.visible = !entry.shard.taken;
      if (entry.shard.taken) continue;
      entry.group.position.y = entry.shard.y + Math.sin(elapsed * 2 + entry.shard.id) * 0.12;
      entry.core.rotation.y += dt * 1.4;
      entry.core.rotation.x = 0.35;
      entry.halo.rotation.y -= dt * 0.8;
      entry.halo.rotation.z += dt * 0.5;
      const pulse = 1 + Math.sin(elapsed * 3 + entry.shard.id) * 0.12;
      entry.halo.scale.setScalar(pulse);
    }
    updateParticles(dt);
  }

  function draw(game, rig, dt = 1 / 60) {
    const world = game.world;
    if (world.dirty) syncWorld(world);
    if (shardsRef !== world.shards) syncShards(world);
    simulate(dt);

    const player = game.player;
    playerGroup.position.set(player.pos.x, player.pos.y, player.pos.z);
    yawQuat.setFromAxisAngle(upAxis, player.facing);
    flipQuat.setFromAxisAngle(flipAxis, Math.PI * player.flipSpin);
    playerGroup.quaternion.copy(yawQuat).multiply(flipQuat);

    const speed = Math.hypot(player.vel.x, player.vel.z);
    const stride = Math.sin(player.stepPhase * 2.2) * Math.min(1, speed / 4) * 0.55;
    limbs.legs[0].rotation.x = stride;
    limbs.legs[1].rotation.x = -stride;
    limbs.arms[0].rotation.x = -stride * 0.8;
    limbs.arms[1].rotation.x = stride * 0.8;
    if (!player.grounded) {
      limbs.legs[0].rotation.x = 0.35;
      limbs.legs[1].rotation.x = -0.35;
      limbs.arms[0].rotation.x = -0.7;
      limbs.arms[1].rotation.x = -0.7;
    }

    // A staged scene may hand over a fixed camera; live play always follows the rig.
    const pose = game.view ?? cameraPose(player, rig);
    camera.position.set(pose.pos.x, pose.pos.y, pose.pos.z);
    camera.lookAt(pose.target.x, pose.target.y, pose.target.z);
    camera.updateMatrixWorld();

    if (game.hover) {
      placeOutline.position.set(game.hover.x + 0.5, game.hover.y + 0.5, game.hover.z + 0.5);
      placeOutline.visible = true;
    } else {
      placeOutline.visible = false;
    }
    if (game.aim) {
      aimOutline.position.set(game.aim.x + 0.5, game.aim.y + 0.5, game.aim.z + 0.5);
      aimOutline.visible = true;
    } else {
      aimOutline.visible = false;
    }

    stars.material.opacity = 0.55 + Math.sin(elapsed * 0.5) * 0.08;
    sunDisc.lookAt(camera.position);
    sunHalo.lookAt(camera.position);
    clouds.rotation.y = Math.sin(elapsed * 0.02) * 0.03;

    renderer.render(scene, camera);
  }

  /** Where a world point lands on the canvas, in CSS pixels. */
  function project(point) {
    if (!point) return null;
    const vector = new THREE.Vector3(point.x, point.y, point.z).project(camera);
    return {
      x: (vector.x * 0.5 + 0.5) * canvas.clientWidth,
      y: (-vector.y * 0.5 + 0.5) * canvas.clientHeight,
      visible: vector.z > -1 && vector.z < 1,
    };
  }

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  return {
    scene,
    camera,
    renderer,
    draw,
    handleEvents,
    project,
    resize,
    syncWorld,
    syncShards,
    simulate,
  };
}

// Boot and the one loop. ?seed=N fixes the isles; ?shot=start|play|build|end stages a scene,
// paints it a few times and raises window.__shotReady for a screenshot. Otherwise the loop reads
// input, advances the rules in fixed 1/60 s steps and draws whatever is there.
import { STEP } from './config.js';
import { MODE, createGame, startRun, togglePause, updateGame } from './game.js';
import { createRenderer } from './render.js';
import { aimPoint, createRig, directionOf, look } from './camera.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { play } from './sound.js';
import { stageShot, titleView } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 1000000);

const canvas = document.getElementById('game');
const game = createGame(seed);
const renderer = createRenderer(canvas);
const hud = createHud(document);
const rig = createRig();

// The title card watches the isles from far off; play pulls the camera in behind the drifter.
const titleRig = createRig(0.72, 0.06);

const CUES = {
  mine: 'mine',
  place: 'place',
  flip: 'flip',
  shard: 'shard',
  hurt: 'hurt',
  won: 'won',
  lost: 'lost',
  start: 'start',
};

function pumpEvents() {
  renderer.handleEvents(game.events);
  for (const event of game.events) {
    const cue = CUES[event.type];
    if (cue) play(cue);
  }
  game.events.length = 0;
}

function beginRun() {
  startRun(game);
  Object.assign(rig, createRig());
  play('start');
}

// ---------------------------------------------------------------- staged screenshot
function runShot() {
  stageShot(shotName, { game, rig });
  hud.render(game);
  pumpEvents();
  // Let shard spin and the burst of a staged flip play out before the frame is kept.
  for (let i = 0; i < 20; i += 1) renderer.simulate(1 / 60);
  let painted = 0;
  function paint() {
    hud.render(game);
    renderer.draw(game, rig, 1 / 60);
    // A staged scene owns the camera, so the reticle sits where it is drawn: dead centre.
    const canvasBox = canvas.getBoundingClientRect();
    hud.placeCrosshair({ x: canvasBox.width / 2, y: canvasBox.height / 2, visible: game.mode === MODE.PLAY });
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

// ---------------------------------------------------------------- live game
function runLive() {
  const input = createInput(canvas);
  const titleCard = document.getElementById('title-screen');
  const endCard = document.getElementById('end-screen');
  titleCard.addEventListener('click', () => {
    beginRun();
    input.lock();
  });
  endCard.addEventListener('click', () => {
    beginRun();
    input.lock();
  });

  let last = performance.now();
  let accumulator = 0;
  let lastShards = game.shards;

  function startOrRestart() {
    if (game.mode === MODE.TITLE || game.mode === MODE.WON || game.mode === MODE.LOST) {
      beginRun();
      input.lock();
      return true;
    }
    return false;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    const controls = input.read();

    if (startOrRestart()) {
      lastShards = game.shards;
    } else if (game.mode === MODE.PAUSED) {
      if (controls.pause || controls.confirm) togglePause(game);
    } else if (game.mode === MODE.PLAY) {
      if (controls.pause) togglePause(game);
      if (controls.lookX !== 0 || controls.lookY !== 0) look(rig, controls.lookX, controls.lookY);
      if (game.mode === MODE.PLAY) {
        accumulator += dt;
        let steps = 0;
        while (accumulator >= STEP && steps < 8) {
          updateGame(game, STEP, controls, directionOf(rig));
          accumulator -= STEP;
          steps += 1;
          controls.jump = false;
          controls.flip = false;
          controls.mine = false;
          controls.place = false;
          controls.wheel = 0;
          controls.slot = -1;
        }
        if (steps === 0) accumulator = Math.min(accumulator, STEP);
      }
    }

    pumpEvents();
    hud.render(game);
    if (game.shards > lastShards) {
      const count = document.getElementById('shard-count');
      count.classList.remove('bump');
      void count.offsetWidth;
      count.classList.add('bump');
    }
    lastShards = game.shards;

    game.view = game.mode === MODE.TITLE ? titleView() : null;
    renderer.draw(game, game.mode === MODE.TITLE ? titleRig : rig, dt);
    if (game.mode === MODE.PLAY) hud.placeCrosshair(renderer.project(aimPoint(game.player, rig)));
    else hud.placeCrosshair(null);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.mode === MODE.PLAY) game.mode = MODE.PAUSED;
  });

  hud.render(game);
  requestAnimationFrame(frame);
}

if (shotName) runShot();
else runLive();

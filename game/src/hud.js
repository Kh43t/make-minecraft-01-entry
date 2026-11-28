// The HUD and the screens around the world: shard count, lives, clock, drift meter, hotbar,
// crosshair, the title card and the two endings. All of it is DOM over the canvas, so a screenshot
// catches it exactly as a player sees it.
import { BLOCKS, GAME_TITLE, HOTBAR } from './config.js';
import { MODE } from './game.js';

const pad = (n) => String(Math.floor(n)).padStart(2, '0');
export function clockText(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${pad(whole % 60)}`;
}

export function createHud(document) {
  const el = (id) => document.getElementById(id);
  const hud = {
    root: el('hud'),
    shards: el('shard-count'),
    shardTotal: el('shard-total'),
    lives: el('lives'),
    clock: el('clock'),
    best: el('best-time'),
    hotbar: el('hotbar'),
    flipFill: el('flip-fill'),
    flipLabel: el('flip-label'),
    message: el('message'),
    crosshair: el('crosshair'),
    hurt: el('hurt-flash'),
    title: el('title-screen'),
    end: el('end-screen'),
    endTitle: el('end-title'),
    endBody: el('end-body'),
    endTime: el('end-time'),
    endHint: el('end-hint'),
    pause: el('pause-screen'),
    slots: [],
  };

  for (let i = 0; i < HOTBAR.length; i += 1) {
    const type = HOTBAR[i];
    const slot = document.createElement('div');
    slot.className = 'slot';
    const swatch = document.createElement('span');
    swatch.className = 'swatch';
    swatch.style.background = `#${BLOCKS[type].color.toString(16).padStart(6, '0')}`;
    const key = document.createElement('span');
    key.className = 'key';
    key.textContent = String(i + 1);
    const count = document.createElement('span');
    count.className = 'count';
    count.textContent = '0';
    const label = document.createElement('span');
    label.className = 'slot-name';
    label.textContent = BLOCKS[type].name;
    slot.append(key, swatch, count, label);
    hud.hotbar.append(slot);
    hud.slots.push({ slot, count });
  }

  hud.shardTotal.textContent = String(9);
  for (let i = 0; i < 3; i += 1) {
    const pip = document.createElement('span');
    pip.className = 'pip';
    pip.textContent = '◆';
    hud.lives.append(pip);
  }

  hud.render = (game) => {
    hud.shards.textContent = String(game.shards);
    hud.shardTotal.textContent = String(game.total);
    hud.clock.textContent = clockText(game.time);
    hud.best.textContent = game.best > 0 ? clockText(game.best) : '—';

    const pips = hud.lives.children;
    for (let i = 0; i < pips.length; i += 1) pips[i].classList.toggle('spent', i >= game.lives);

    for (let i = 0; i < hud.slots.length; i += 1) {
      const type = HOTBAR[i];
      hud.slots[i].count.textContent = String(game.inventory[type] ?? 0);
      hud.slots[i].slot.classList.toggle('active', i === game.selected);
      hud.slots[i].slot.classList.toggle('empty', (game.inventory[type] ?? 0) <= 0);
    }

    hud.flipFill.style.width = `${Math.round(game.player.flipCharge * 100)}%`;
    hud.flipFill.classList.toggle('ready', game.player.flipCharge >= 0.995);
    hud.flipLabel.textContent = game.player.gravity === -1 ? 'DRIFTING UP' : 'DRIFT';

    const showMessage = game.messageTimer > 0 && game.message;
    hud.message.textContent = showMessage ? game.message : '';
    hud.message.classList.toggle('show', Boolean(showMessage));

    hud.hurt.style.opacity = String(Math.min(0.6, game.hurtFlash * 0.5));

    const playing = game.mode === MODE.PLAY;
    hud.root.classList.toggle('hidden', !playing);
    hud.title.classList.toggle('hidden', game.mode !== MODE.TITLE);
    hud.pause.classList.toggle('hidden', game.mode !== MODE.PAUSED);
    hud.end.classList.toggle('hidden', game.mode !== MODE.WON && game.mode !== MODE.LOST);

    if (game.mode === MODE.WON) {
      hud.end.classList.add('won');
      hud.endTitle.textContent = 'Isles Restored';
      hud.endBody.textContent = `You gathered every shard of ${GAME_TITLE}.`;
      hud.endTime.textContent = clockText(game.time);
      hud.endHint.textContent = game.best === game.time ? 'A new best drift. Press R for another.' : 'Press R to drift again.';
    } else if (game.mode === MODE.LOST) {
      hud.end.classList.remove('won');
      hud.endTitle.textContent = 'Lost to the Sky';
      hud.endBody.textContent = 'The void took your last life. The isles wait whole again.';
      hud.endTime.textContent = `${game.shards} / ${game.total} shards`;
      hud.endHint.textContent = 'Press R to try the drift again.';
    }
  };

  /** Put the crosshair where the aim point projects, not always dead centre. */
  hud.placeCrosshair = (point) => {
    if (!point || !point.visible) {
      hud.crosshair.style.opacity = '0';
      return;
    }
    hud.crosshair.style.opacity = '1';
    hud.crosshair.style.transform = `translate(${point.x}px, ${point.y}px) translate(-50%, -50%)`;
  };

  return hud;
}

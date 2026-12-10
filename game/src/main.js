// main.js — game state and turn loop. One @ crosses nine seeded regions,
// settles the seed's quest at the summit, then walks home through a pass
// that has changed behind them. Death ends the run; there is no reload
// but a new run. Modules: rng (seed), world (pass), gear (carry choices),
// combat (telegraphed intent), render (ASCII + panels), input, shots.

import { makeRng, seedFromUrl } from './rng.js';
import { buildWorld, applyReturnChange, GATE_X, W, H } from './world.js';
import { GEAR, DANGERS, CARRY_LIMIT, hasGear } from './gear.js';
import { makeFoe, dist, incomingDamage, strikeDamage } from './combat.js';
import { render } from './render.js';
import { keyToAction } from './input.js';
import { applyShot } from './shots.js';

let game;

function newGame(seed) {
  const world = buildWorld(seed);
  for (const region of world.regions) {
    region.foeObjs = region.foes.map(makeFoe);
  }
  if (world.quest.id === 'beast') {
    const summit = world.regions[8];
    summit.foeObjs.push(makeFoe({ kind:'beast', x:summit.questTile.x, y:summit.questTile.y }));
  }
  const start = world.regions[0];
  game = {
    world, seed, turn: 0, kills: 0, phase: 'outward', questDone: false,
    over: null, endText: '', banner: '', log: [], pendingSwap: null, pendingDrop: false,
    shrineHp: 4,
    player: { x:2, y:start.westY, hp:12, maxHp:12, focus:0, herbs:1, gear:[], braced:false },
    region: start,
  };
  log(`Seed ${seed}. ${world.quest.title}. East (>) through nine regions — and remember the clue.`);
  log('Walk onto gear to take it. You can carry only 3 pieces.');
  return game;
}

function log(msg) { game.log.push(msg); if (game.log.length > 30) game.log.shift(); }
const foeAt = (x, y) => game.region.foeObjs.find((f) => f.hp > 0 && f.x === x && f.y === y);
const itemAt = (x, y) => game.region.items.find((i) => i.x === x && i.y === y);

function settleQuest(how) {
  if (game.questDone) return;
  game.questDone = true;
  game.phase = 'return';
  const rng = makeRng(game.seed + 999);
  for (const region of game.world.regions) {
    applyReturnChange(region, rng);
    // Fresh foes from the change join the live list.
    for (const spec of region.foes.splice(region.foeObjs.length)) {
      region.foeObjs.push(makeFoe(spec));
    }
  }
  const home = game.world.regions[0];
  home.grid[home.westY][0] = '<';
  game.banner = '⚠ THE PASS HAS CHANGED BEHIND YOU — get home west!';
  log(how);
  log(game.world.quest.done);
}

function die(cause) {
  game.over = 'lose';
  game.endText = `${cause} Your run ends in Region ${game.region.index + 1} (${game.region.name}), ` +
    `${game.questDone ? 'with the quest settled but home unreached' : 'the quest unsettled'}. Death is final — the mountain keeps what it takes.`;
}

function hurt(amount, cause) {
  if (amount <= 0) return;
  game.player.hp -= amount;
  log(`${cause} — ${amount} damage. HP ${Math.max(0, game.player.hp)}/${game.player.maxHp}.`);
  if (game.player.hp <= 0) die(cause + '.');
}

function crossRegion(dir) {
  const next = game.world.regions[game.region.index + dir];
  if (!next) return false;
  game.region = next;
  game.player.x = dir > 0 ? 1 : W - 2;
  game.player.y = dir > 0 ? next.westY : next.eastY;
  game.banner = `Region ${next.index + 1}/9 — ${next.name}` +
    (next.changed ? ` · CHANGED: ${next.returnChange.label}` : '');
  log(`You enter Region ${next.index + 1}/9, ${next.name}.` +
    (next.changed ? ` ${next.returnChange.text.replace('%s', next.hazardGlyph).replace('~s', next.hazardGlyph)}` : ''));
  return true;
}

function takeItem(item) {
  const p = game.player;
  if (item.kind === 'herb') {
    p.herbs++; game.region.items = game.region.items.filter((i) => i !== item);
    log('You pick a mountain herb (+). Press e to eat it (+4 HP).');
  } else if (item.kind === 'clue') {
    log(game.world.clue);
  } else if (item.kind === 'gear') {
    if (p.gear.includes(item.gearId)) { log(`You already carry the ${GEAR[item.gearId].name}.`); return; }
    if (p.gear.length < CARRY_LIMIT) {
      p.gear.push(item.gearId);
      game.region.items = game.region.items.filter((i) => i !== item);
      log(`Taken: ${GEAR[item.gearId].name} (${p.gear.length}/${CARRY_LIMIT}). It opens ${DANGERS[GEAR[item.gearId].opens].name}.`);
    } else {
      game.pendingSwap = item;
      game.banner = `Pack full (${CARRY_LIMIT}/${CARRY_LIMIT})! Press 1/2/3 to swap out a piece for the ${GEAR[item.gearId].name}, or Esc to leave it.`;
      log(`Your pack is full. The ${GEAR[item.gearId].name} would open ${DANGERS[GEAR[item.gearId].opens].name} — what will you leave behind?`);
    }
  }
}

function strikeFoe(foe) {
  const p = game.player;
  const dmg = strikeDamage(p, foe, game.region.grid);
  if (p.focus >= 2) { p.focus -= 2; log('Your banked Focus drives the blow home.'); }
  foe.hp -= dmg;
  if (foe.hp <= 0) {
    game.kills++;
    log(`You strike the ${foe.name} for ${dmg} — it falls.`);
    if (foe.kind === 'beast') settleQuest('The summit beast crashes down the scree, driven from the pass.');
  } else {
    log(`You strike the ${foe.name} for ${dmg} (it has ${foe.hp} HP left).`);
    if (foe.kind === 'beast' && foe.hp <= 4) {
      foe.hp = 0; game.kills++;
      settleQuest('Wounded, the summit beast flees over the ridge. Driven out!');
    }
  }
}

function tryMove(dx, dy) {
  const p = game.player, r = game.region;
  const nx = p.x + dx, ny = p.y + dy;
  if (nx < 0 || ny < 0 || nx >= W || ny >= H) return false;
  const foe = foeAt(nx, ny);
  if (foe) { strikeFoe(foe); return true; }
  const ch = r.grid[ny][nx];

  if (ch === '>' ) { crossRegion(1); return true; }
  if (ch === '<') {
    if (r.index === 0 && game.questDone) {
      game.over = 'win';
      game.endText = `You step off the trail in Region 1 with the quest settled: ${game.world.quest.title.toLowerCase()}, done. ` +
        `The changed pass is behind you and the village lights are ahead.`;
      return true;
    }
    crossRegion(-1); return true;
  }
  if (ch === '*') { // relic
    p.x = nx; p.y = ny; r.grid[ny][nx] = '.';
    settleQuest('You lift the Star Relic (*) from the shrine. It is warm, and heavier than it looks.');
    return true;
  }
  if (ch === '†') { // curse-shrine: strike it down
    game.shrineHp -= 2;
    log(game.shrineHp > 0
      ? `You strike the curse-shrine (†). It cracks (${game.shrineHp} HP left) and whispers back.`
      : 'The curse-shrine shatters.');
    if (game.shrineHp <= 0) { r.grid[ny][nx] = '.'; settleQuest('The curse breaks like ice on a lake.'); }
    return true;
  }
  if (nx === GATE_X && r.danger && !r.opened) {
    const need = DANGERS[r.danger].needs;
    if (ny !== r.gateY) { log(`${DANGERS[r.danger].name} bars the whole pass here — the crossing is where the path meets it.`); return false; }
    if (!hasGear(p, need)) {
      log(`Blocked by ${DANGERS[r.danger].name}. You need the ${GEAR[need].name} — it lies somewhere west of here.`);
      return false;
    }
    r.opened = true;
    log(GEAR[need].verb + ' The crossing stays open behind you.');
  } else if (ch === '#') {
    return false;
  } else if (r.danger && ch === DANGERS[r.danger].glyph && nx === GATE_X && ny !== r.gateY) {
    log(`${DANGERS[r.danger].name} is impassable except at the path crossing.`);
    return false;
  }
  p.x = nx; p.y = ny;
  // Return-journey hazard tiles bite unless you kept the right gear.
  if (r.changed && ch === r.hazardGlyph && ch !== '~') {
    if (hasGear(p, r.returnChange.needs)) {
      if (!r.hazardWarned) { log(`The ${GEAR[r.returnChange.needs].name} sees you safely through the ${r.returnChange.label.toLowerCase()}.`); r.hazardWarned = true; }
    } else {
      hurt(1, `The changed pass (${r.returnChange.label.toLowerCase()}) tears at you; the ${GEAR[r.returnChange.needs].name} would have helped`);
    }
  } else if (r.changed && r.returnChange.id === 'flood' && ch === '~' && !hasGear(p, 'rope')) {
    hurt(1, 'Floodwater drags you off your feet; a rope would have held you');
  }
  const item = itemAt(nx, ny);
  if (item) takeItem(item);
  return true;
}

function useGear() {
  const p = game.player, r = game.region;
  const near = r.foeObjs.filter((f) => f.hp > 0 && dist(f, p) <= 2);
  const wraith = near.find((f) => f.kind === 'wraith');
  const beastOrWolf = near.find((f) => f.kind === 'beast' || f.kind === 'wolf');
  if (wraith && hasGear(p, 'salt')) {
    wraith.hp = 0; game.kills++;
    p.gear = p.gear.filter((g) => g !== 'salt');
    log('You fling salt over the curse-wraith. It unravels with a sigh. (Salt pouch spent.)');
    return true;
  }
  if (beastOrWolf && hasGear(p, 'beads')) {
    const wasBeast = beastOrWolf.kind === 'beast';
    beastOrWolf.hp = 0; game.kills++;
    log(`Beads clicking, you face the ${beastOrWolf.name} down. It backs away and flees.`);
    if (wasBeast) settleQuest('Calmed by the prayer beads, the summit beast leaves the pass for good.');
    return true;
  }
  if (hasGear(p, 'salt') && r.index === 8 && game.world.quest.id === 'curse' && !game.questDone &&
      Math.abs(p.x - r.questTile.x) + Math.abs(p.y - r.questTile.y) <= 2) {
    p.gear = p.gear.filter((g) => g !== 'salt');
    r.grid[r.questTile.y][r.questTile.x] = '.';
    settleQuest('You pour salt over the curse-shrine. It hisses, cracks, and goes quiet.');
    return true;
  }
  if (hasGear(p, 'lantern') && near.length) {
    let flared = 0;
    for (const f of near) if (f.state === 'windup') { f.state = 'exposed'; flared++; }
    log(flared ? 'You flare the lantern — winding-up foes flinch, EXPOSED!' : 'Lantern-light steadies you. No foe was winding up.');
    return true;
  }
  log('No gear answers this moment. (Salt banishes wraiths, beads calm beasts, lantern flares winding foes.)');
  return false;
}

function foesTurn() {
  const p = game.player, r = game.region;
  for (const foe of r.foeObjs) {
    if (foe.hp <= 0 || game.over) continue;
    if (foe.state === 'windup') {
      const dmg = incomingDamage(foe, p, r.grid, p.braced);
      if (foe.tx === p.x && foe.ty === p.y) {
        if (dmg > 0) hurt(dmg, `The ${foe.name}'s ${foe.kind === 'wolf' ? 'lunge' : 'blow'} lands`);
        else log(`Your brace turns the ${foe.name}'s blow aside entirely.`);
        if (foe.kind === 'goat' && !game.over) {
          const kx = p.x + Math.sign(p.x - foe.x), ky = p.y + Math.sign(p.y - foe.y);
          if (r.grid[ky]?.[kx] === '#') hurt(1, 'The goat slams you into rock');
          else if (r.grid[ky]?.[kx] && r.grid[ky][kx] !== '#') { p.x = kx; p.y = ky; log('The goat knocks you back a step.'); }
        }
      } else {
        log(`The ${foe.name} strikes the empty ! tile — EXPOSED next turn (+1 damage taken).`);
      }
      foe.state = 'exposed';
    } else if (foe.state === 'exposed') {
      foe.state = 'stalk';
    } else { // stalk: wind up if close, else close in
      const d = dist(foe, p);
      const wolfLine = foe.kind === 'wolf' && (foe.x === p.x || foe.y === p.y) && d <= 3 &&
        r.grid[p.y][p.x] !== '~';
      if (d === 1 || wolfLine) {
        foe.state = 'windup'; foe.tx = p.x; foe.ty = p.y;
        log(`⚠ The ${foe.name} winds up — it will hit your tile (!) for ${foe.dmg} next turn. Strike, brace (.), step aside, or use gear (f).`);
      } else if (d <= 8) {
        const steps = [[Math.sign(p.x - foe.x), 0], [0, Math.sign(p.y - foe.y)],
                       [Math.sign(p.x - foe.x), Math.sign(p.y - foe.y)]];
        for (const [dx, dy] of steps) {
          if (!dx && !dy) continue;
          const nx = foe.x + dx, ny = foe.y + dy;
          const ch = r.grid[ny]?.[nx];
          if (ch && ch !== '#' && ch !== '<' && ch !== '>' && nx !== GATE_X &&
              !foeAt(nx, ny) && !(nx === p.x && ny === p.y)) { foe.x = nx; foe.y = ny; break; }
        }
      }
    }
  }
  p.braced = false;
}

function act(action) {
  if (!action) return;
  if (action.type === 'restart') { newGame(game.seed); render(game); return; }
  if (action.type === 'next-seed') { newGame(game.seed + 1); render(game); return; }
  if (game.over) return;
  const p = game.player;
  let spent = false;

  if (game.pendingSwap) {
    if (action.type === 'slot' && p.gear[action.slot]) {
      const dropped = p.gear[action.slot];
      p.gear[action.slot] = game.pendingSwap.gearId;
      game.region.items = game.region.items.filter((i) => i !== game.pendingSwap);
      game.region.items.push({ kind:'gear', gearId:dropped, x:p.x, y:p.y });
      log(`Swapped: left the ${GEAR[dropped].name}, took the ${GEAR[game.pendingSwap.gearId].name}. Choose well — the way home wants the ${GEAR[game.world.keepGear].name}.`);
      game.pendingSwap = null; game.banner = '';
      spent = true;
    } else if (action.type === 'cancel') {
      log(`You leave the ${GEAR[game.pendingSwap.gearId].name} where it lies.`);
      game.pendingSwap = null; game.banner = '';
    } else { render(game); return; }
  } else if (game.pendingDrop) {
    if (action.type === 'slot' && p.gear[action.slot]) {
      const dropped = p.gear.splice(action.slot, 1)[0];
      game.region.items.push({ kind:'gear', gearId:dropped, x:p.x, y:p.y });
      log(`Dropped the ${GEAR[dropped].name}. It will wait here.`);
      spent = true;
    }
    game.pendingDrop = false; game.banner = '';
  } else if (action.type === 'move') {
    spent = tryMove(action.dx, action.dy);
  } else if (action.type === 'brace') {
    p.braced = true;
    p.focus = Math.min(3, p.focus + 1);
    log(`You brace. Next blow −2 damage, and Focus rises to ${p.focus} (2 Focus = +1 strike).`);
    spent = true;
  } else if (action.type === 'use') {
    spent = useGear();
  } else if (action.type === 'eat') {
    if (p.herbs > 0 && p.hp < p.maxHp) {
      p.herbs--; p.hp = Math.min(p.maxHp, p.hp + 4);
      log(`You eat a mountain herb. HP ${p.hp}/${p.maxHp}.`);
      spent = true;
    } else log(p.herbs ? 'Already at full HP.' : 'No herbs left. Look for + on the trail.');
  } else if (action.type === 'drop') {
    if (p.gear.length) {
      game.pendingDrop = true;
      game.banner = 'Drop which? Press 1/2/3, or Esc to keep everything.';
    } else log('You carry nothing to drop.');
  } else if (action.type === 'take') {
    const item = itemAt(p.x, p.y);
    if (item) { takeItem(item); spent = true; } else log('Nothing here to take.');
  }

  if (spent && !game.over) { game.turn++; foesTurn(); }
  render(game);
}

// --- boot -----------------------------------------------------------------
const seed = seedFromUrl();
newGame(seed);
const shot = new URLSearchParams(location.search).get('shot');
if (shot) applyShot(game, shot, { settleQuest, log, render });
render(game);
if (shot) window.__shotReady = true;

document.addEventListener('keydown', (event) => {
  const action = keyToAction(event);
  if (action) { event.preventDefault(); act(action); }
});

// Exposed for local play-testing in the console; harmless in play.
window.__game = () => game;

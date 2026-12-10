// world.js — builds the seeded mountain: nine connected regions in a pass,
// one quest, one true clue, danger gates, scattered gear and foes.
// Region 1 is the trailhead; region 9 is the summit where the quest waits.
// Exits: '<' west, '>' east. Walking off an exit crosses to the next region.

import { makeRng } from './rng.js';
import { GEAR, DANGERS, RETURN_CHANGES } from './gear.js';

export const W = 30;
export const H = 16;
export const GATE_X = 21;

export const REGION_NAMES = [
  'Trailhead Pines', 'Goat Steps', 'Whispering Shelf', 'The Long Traverse',
  'Meltwater Flats', 'Raven Crags', 'The Shoulder', 'Last Camp', 'The Summit',
];

export const QUESTS = [
  { id:'relic', title:'Recover the relic', glyph:'*',
    goal:'Take the Star Relic (*) from the summit shrine in Region 9, then walk home to Region 1.',
    done:'The Star Relic is yours. Now get home — the pass will not be the same.' },
  { id:'curse', title:'Break the curse', glyph:'†',
    goal:'Break the curse-shrine (†) in Region 9 — strike it, or use salt/beads beside it — then walk home.',
    done:'The shrine cracks and the curse breaks. Now get home — the pass will not be the same.' },
  { id:'beast', title:'Drive out the beast', glyph:'B',
    goal:'Drive the summit beast (B) from Region 9 — wound it or calm it with prayer beads — then walk home.',
    done:'The beast flees over the ridge. Now get home — the pass will not be the same.' },
];

const FOE_KINDS_BY_REGION = [
  ['wolf'], ['wolf','goat'], ['bandit','wolf'], ['goat','bandit'],
  ['wraith','wolf'], ['bandit','goat'], ['wraith','bandit'], ['wolf','wraith'],
  ['bandit','wraith'],
];

function blankGrid() {
  const g = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) row.push(x === 0 || x === W - 1 || y === 0 || y === H - 1 ? '#' : '.');
    g.push(row);
  }
  return g;
}

function buildRegion(rng, index, quest) {
  const grid = blankGrid();
  const midY = 7 + rng.int(-1, 1);
  // Carve a wandering main path west->east first; dressing never blocks it.
  const path = new Set();
  let y = midY;
  for (let x = 0; x < W; x++) {
    path.add(x + ',' + y);
    if (x > 2 && x < W - 3 && rng.chance(0.3)) y = Math.max(2, Math.min(H - 3, y + rng.pick([-1, 1])));
  }
  const gateY = [...path].filter((k) => k.startsWith(GATE_X + ',')).map((k) => +k.split(',')[1])[0] ?? midY;
  // Dressing: pines T (cover), high ground ^ (strike bonus), streams ~ (slow, safe), rock #.
  const dress = [['T', 26], ['#', 16], ['^', 9], ['~', 7]];
  for (const [ch, n] of dress) {
    for (let i = 0; i < n; i++) {
      const x = rng.int(1, W - 2), yy = rng.int(1, H - 2);
      if (!path.has(x + ',' + yy) && x !== GATE_X) grid[yy][x] = ch;
    }
  }
  // Exits on the path row at each edge.
  const westY = [...path].filter((k) => k.startsWith('0,')).map((k) => +k.split(',')[1])[0];
  const eastY = [...path].filter((k) => k.startsWith((W - 1) + ',')).map((k) => +k.split(',')[1])[0];
  if (index > 0) grid[westY][0] = '<';
  if (index < 8) grid[eastY][W - 1] = '>';

  // Danger gate: regions 2..8 each bar the pass with one danger.
  let danger = null;
  if (index >= 1 && index <= 7) {
    danger = rng.pick(Object.keys(DANGERS));
    for (let yy = 1; yy < H - 1; yy++) grid[yy][GATE_X] = DANGERS[danger].glyph;
    grid[gateY][GATE_X] = DANGERS[danger].glyph; // the one gate tile
  }

  const free = (westOnly) => {
    for (let tries = 0; tries < 200; tries++) {
      const x = westOnly ? rng.int(2, GATE_X - 3) : rng.int(2, W - 3);
      const yy = rng.int(1, H - 2);
      if (grid[yy][x] === '.' && !path.has(x + ',' + yy)) return { x, y: yy };
      if (grid[yy][x] === '.' && tries > 120) return { x, y: yy };
    }
    return { x: 3, y: 3 };
  };

  const items = [];
  if (danger) {
    // The gear this gate wants lies west of it — plus one tempting extra.
    const need = DANGERS[danger].needs;
    items.push({ kind:'gear', gearId:need, ...free(true) });
    const extra = rng.pick(Object.keys(GEAR).filter((g) => g !== need));
    items.push({ kind:'gear', gearId:extra, ...free(true) });
  }
  if (index === 0) {
    items.push({ kind:'gear', gearId:'rope', x:5, y:midY - 2 });
    items.push({ kind:'gear', gearId:'lantern', x:5, y:midY + 2 });
    items.push({ kind:'clue', x:8, y:midY });
  }
  if (rng.chance(0.75)) items.push({ kind:'herb', ...free(false) });

  const foes = [];
  const kinds = FOE_KINDS_BY_REGION[index];
  const count = index === 0 ? 1 : rng.int(2, 3);
  for (let i = 0; i < count; i++) {
    const spot = free(false);
    foes.push({ kind: kinds[i % kinds.length], x: spot.x, y: spot.y });
  }

  let questTile = null;
  if (index === 8) {
    questTile = { x: W - 4, y: midY };
    grid[midY][W - 4] = quest.glyph === 'B' ? '.' : quest.glyph;
    // A small shrine clearing so the summit reads at a glance.
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const x = W - 4 + dx, yy = midY + dy;
      if (x > 0 && x < W - 1 && yy > 0 && yy < H - 1 && grid[yy][x] !== '>') grid[yy][x] = '.';
    }
    grid[midY][W - 4] = quest.glyph === 'B' ? '.' : quest.glyph;
  }

  return {
    index, name: REGION_NAMES[index], grid, items, foes, danger,
    gateY, westY, eastY, questTile, opened: false, changed: false,
    returnChange: null,
  };
}

export function buildWorld(seed) {
  const rng = makeRng(seed);
  const quest = QUESTS[seed % QUESTS.length];
  const regions = [];
  for (let i = 0; i < 9; i++) regions.push(buildRegion(rng, i, quest));
  // The return journey: every region except the summit changes behind you.
  for (let i = 0; i < 8; i++) regions[i].returnChange = rng.pick(RETURN_CHANGES);
  // The true clue names the quest and the gear the way home will want.
  const homeRegion = regions[4];
  const keepGear = homeRegion.returnChange.needs;
  const clue =
    `True clue: ${quest.title.toLowerCase()} in Region 9, east through every gate. ` +
    `On the way home Region 5 turns ${homeRegion.returnChange.label.toLowerCase()} — keep the ${GEAR[keepGear].name}.`;
  return { seed, quest, regions, clue, keepGear };
}

// Apply the return-journey change to one region: hazard tiles spread over the
// old path, the shortcut is rubble, and fresh foes move in. Called for all
// regions the moment the quest is settled.
export function applyReturnChange(region, rng) {
  if (region.changed || !region.returnChange) return;
  region.changed = true;
  const ch = region.returnChange;
  const hazardGlyph = { avalanche:'%', flood:'~', mist:'%', dark:'░', beasts:'&' }[ch.id];
  let placed = 0;
  for (let tries = 0; tries < 300 && placed < 26; tries++) {
    const x = rng.int(2, W - 3), y = rng.int(1, H - 2);
    if (region.grid[y][x] === '.' && x !== GATE_X) { region.grid[y][x] = hazardGlyph; placed++; }
  }
  region.hazardGlyph = hazardGlyph;
  // Fresh foes hunt the changed pass.
  const kinds = ch.id === 'beasts' ? ['wolf', 'wolf'] : ch.id === 'mist' ? ['wraith'] : ['wolf', 'bandit'];
  for (const kind of kinds) {
    for (let tries = 0; tries < 100; tries++) {
      const x = rng.int(3, W - 4), y = rng.int(2, H - 3);
      if (region.grid[y][x] === '.') { region.foes.push({ kind, x, y, fresh: true }); break; }
    }
  }
}

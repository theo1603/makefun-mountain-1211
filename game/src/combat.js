// combat.js — foes with telegraphed intent. This is the tactical core:
// every foe alternates STALK (closes in) -> WINDUP (shows the exact tile it
// will hit, marked !, and the damage) -> STRIKE. Because the blow is priced
// and placed before it lands, an ordinary encounter is a real choice:
// strike first, brace and bank Focus, step off the ! tile to leave the foe
// EXPOSED (+1 damage taken next turn), use gear, or retreat onto terrain
// (pines halve the blow, high ground adds +1 to your strike, streams block
// lunges). Nothing here is hidden dice: damage numbers are exact.

export const FOES = {
  wolf:   { glyph:'w', name:'wolf',   hp:4, dmg:3, move:'lunge',  blurb:'lunges in a straight line' },
  goat:   { glyph:'g', name:'crag goat', hp:5, dmg:2, move:'charge', blurb:'charges; knockback into rock hurts' },
  bandit: { glyph:'b', name:'bandit', hp:6, dmg:3, move:'slash',  blurb:'slashes the tile you stand on' },
  wraith: { glyph:'W', name:'curse-wraith', hp:4, dmg:4, move:'chill', blurb:'chills through armour; salt banishes it' },
  beast:  { glyph:'B', name:'summit beast', hp:10, dmg:4, move:'maul', blurb:'the quest beast; beads calm it' },
};

export function makeFoe(spec) {
  const def = FOES[spec.kind];
  return {
    kind: spec.kind, glyph: def.glyph, name: def.name,
    x: spec.x, y: spec.y, hp: def.hp, maxHp: def.hp, dmg: def.dmg,
    state: 'stalk',        // stalk | windup | exposed
    tx: -1, ty: -1,        // telegraphed target tile while winding up
    fresh: !!spec.fresh,
  };
}

export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// Terrain modifiers, shared by combat pricing and the encounter panel.
export function terrainAt(grid, x, y) {
  const ch = grid[y]?.[x];
  if (ch === 'T') return { id:'pines', label:'pines (cover: blows halved)' };
  if (ch === '^') return { id:'high', label:'high ground (your strike +1)' };
  if (ch === '~') return { id:'stream', label:'stream (lunges cannot cross)' };
  return { id:'open', label:'open ground' };
}

// Exact damage a telegraphed blow would do to the player right now.
export function incomingDamage(foe, player, grid, braced) {
  if (foe.state !== 'windup' || foe.tx !== player.x || foe.ty !== player.y) return 0;
  let dmg = foe.dmg;
  const t = terrainAt(grid, player.x, player.y).id;
  if (t === 'pines') dmg = Math.ceil(dmg / 2);
  if (braced) dmg = Math.max(0, dmg - 2);
  return dmg;
}

// Your strike damage against a foe, with terrain and exposure priced in.
export function strikeDamage(player, foe, grid) {
  let dmg = 2;
  if (terrainAt(grid, player.x, player.y).id === 'high') dmg += 1;
  if (foe.state === 'exposed') dmg += 1;
  if (player.focus >= 2) dmg += 1; // banked Focus from bracing
  return dmg;
}

// The priced options shown in the encounter panel for the nearest threat.
// Each line names the key, the gain and the cost — the choice is the game.
export function encounterOptions(game) {
  const { player, region } = game;
  const foes = region.foeObjs.filter((f) => f.hp > 0);
  const threat = foes
    .filter((f) => f.state === 'windup')
    .sort((a, b) => dist(a, player) - dist(b, player))[0];
  const nearest = [...foes].sort((a, b) => dist(a, player) - dist(b, player))[0];
  const focus = nearest;
  if (!focus || dist(focus, player) > 4) return null;

  const opts = [];
  const sd = strikeDamage(player, focus, region.grid);
  if (dist(focus, player) === 1) {
    opts.push({ key:'move into it', text:`STRIKE the ${focus.name} for ${sd}` +
      (sd >= focus.hp ? ' — that kills it before it lands' : ` (it has ${focus.hp} HP)`) +
      (player.focus >= 2 ? ', spending your Focus' : '') });
  } else {
    opts.push({ key:'move toward it', text:`close in to strike the ${focus.name} for ${sd} (it has ${focus.hp} HP)` });
  }
  if (threat) {
    const raw = incomingDamage(threat, player, region.grid, false);
    const braced = incomingDamage(threat, player, region.grid, true);
    opts.push({ key:'. brace', text:`BRACE: take ${braced} instead of ${raw}, and bank +1 Focus` });
    opts.push({ key:'step aside', text:`STEP OFF the ! tile: take 0, and the ${threat.name} is EXPOSED (+1 damage) next turn` });
  } else {
    opts.push({ key:'. brace', text:'BRACE: bank +1 Focus (2 Focus = +1 strike) and halve the next blow' });
  }
  if (player.gear.includes('salt') && foes.some((f) => f.kind === 'wraith')) {
    opts.push({ key:'f use salt', text:'USE SALT: banish the curse-wraith outright — but the pouch is spent' });
  } else if (player.gear.includes('beads') && foes.some((f) => f.kind === 'beast' || f.kind === 'wolf')) {
    opts.push({ key:'f use beads', text:'USE BEADS: calm the beast/wolf so it flees — beads are kept' });
  } else if (player.gear.includes('lantern')) {
    opts.push({ key:'f use lantern', text:'USE LANTERN: flare it — adjacent foes lose their windup' });
  }
  const t = terrainAt(region.grid, player.x, player.y);
  opts.push({ key:'retreat', text:`RETREAT: T pines halve blows, ^ +1 strike, ~ blocks lunges (you: ${t.label})` });
  return { focus, threat, opts };
}

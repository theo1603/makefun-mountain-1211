// shots.js — deterministic screenshot scenes (?shot=start|encounter|return|end).
// Each sets up a real, playable state that shows one part of the brief:
// the panel (seed/region/quest/clue/gear), an ordinary encounter with a
// priced choice, the changed pass on the way home, and the run's end.

export function applyShot(game, name, api) {
  const p = game.player;
  if (name === 'start') {
    // Trailhead: rope taken, lantern and the clue still on the ground.
    p.gear = ['rope'];
    game.region.items = game.region.items.filter(
      (i) => !(i.kind === 'gear' && i.gearId === 'rope'));
    p.x = 7; p.y = game.region.westY;
    game.banner = 'Region 1/9 — Trailhead Pines · take gear, read the clue (?), head east (>)';
    game.log = [
      `Seed ${game.seed}. ${game.world.quest.title}. East (>) through nine regions.`,
      'Taken: rope (1/3). It opens a chasm. The lantern (L) and clue (?) wait nearby.',
    ];
  } else if (name === 'encounter') {
    // An ordinary fight in Region 3: a wolf mid-lunge, priced options shown.
    const r = game.world.regions[2];
    game.region = r;
    p.x = 13; p.y = 8; p.hp = 9; p.focus = 1; p.herbs = 2;
    p.gear = ['rope', 'pick', 'salt'];
    r.grid[8][13] = '.'; r.grid[8][12] = 'T'; r.grid[7][14] = '^';
    const wolf = r.foeObjs[0];
    Object.assign(wolf, { kind:'wolf', glyph:'w', name:'wolf', x:14, y:8, hp:4, maxHp:4, dmg:3, state:'windup', tx:13, ty:8 });
    const bandit = r.foeObjs[1] || wolf;
    if (bandit !== wolf) Object.assign(bandit, { kind:'bandit', glyph:'b', name:'bandit', x:16, y:6, hp:6, maxHp:6, dmg:3, state:'stalk' });
    for (const f of r.foeObjs.slice(2)) f.hp = 0;
    game.turn = 41;
    game.banner = 'Region 3/9 — Whispering Shelf · the wolf telegraphs its lunge (!)';
    game.log = [
      '⚠ The wolf winds up — it will hit your tile (!) for 3 next turn.',
      'Pines (T) west halve blows; high ground (^) north-east adds +1 strike.',
    ];
  } else if (name === 'return') {
    // Quest settled; Region 5 has changed behind you and fresh foes hunt it.
    p.gear = ['rope', 'pick', game.world.keepGear].filter((g, i, a) => a.indexOf(g) === i);
    if (p.gear.length < 3) p.gear.push('lantern');
    api.settleQuest('The quest is settled at the summit.');
    const r = game.world.regions[4];
    game.region = r;
    p.x = 14; p.y = r.westY; p.hp = 8; p.focus = 2; p.herbs = 1;
    if (r.grid[p.y][p.x] === '#') r.grid[p.y][p.x] = '.';
    game.turn = 132;
    game.banner = `⚠ THE PASS HAS CHANGED — Region 5/9 is now ${r.returnChange.label}. Get home west (<)!`;
    game.log = [
      game.world.quest.done,
      `Region 5/9, Meltwater Flats: ${r.returnChange.text.replace('%s', r.hazardGlyph).replace('~s', r.hazardGlyph)}`,
    ];
  } else if (name === 'end') {
    p.gear = ['rope', 'pick', game.world.keepGear].filter((g, i, a) => a.indexOf(g) === i);
    game.questDone = true; game.phase = 'return';
    game.turn = 187; game.kills = 9; p.hp = 5;
    game.over = 'win';
    game.endText = `You step off the trail in Region 1 with the quest settled: ${game.world.quest.title.toLowerCase()}, done. ` +
      'The changed pass is behind you and the village lights are ahead.';
    game.banner = '';
    game.log = ['Home. The mountain lets you go — this time.'];
  }
}

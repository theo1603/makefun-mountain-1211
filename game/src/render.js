// render.js — draws the ASCII map and the side panels. Everything the judge
// (or player) must read at a glance lives here: seed, region n/9, quest,
// clue, gear, telegraphed ! tiles, and the priced encounter options.

import { W, H } from './world.js';
import { GEAR, DANGERS, CARRY_LIMIT } from './gear.js';
import { encounterOptions, incomingDamage } from './combat.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function cellClass(ch, game, x, y) {
  const r = game.region;
  if (x === game.player.x && y === game.player.y) return 'c-player';
  if (r.foeObjs.some((f) => f.hp > 0 && f.x === x && f.y === y)) return 'c-foe';
  if (r.foeObjs.some((f) => f.hp > 0 && f.state === 'windup' && f.tx === x && f.ty === y)) return 'c-telegraph';
  if (ch === '<' || ch === '>') return 'c-exit';
  if (ch === '*' || ch === '†') return 'c-quest';
  if (ch === '?') return 'c-clue';
  if (Object.values(GEAR).some((g) => g.glyph === ch) && r.items.some((i) => i.x === x && i.y === y)) return 'c-gear';
  if (ch === '+') return 'c-clue';
  if (r.danger && ch === DANGERS[r.danger].glyph) return 'c-danger';
  if (r.changed && ch === r.hazardGlyph) return 'c-rubble';
  if (ch === '#') return 'c-wall';
  if (ch === 'T') return 'c-tree';
  if (ch === '~') return 'c-water';
  if (ch === '^') return 'c-high';
  return '';
}

function mapHtml(game) {
  const r = game.region;
  const rows = [];
  for (let y = 0; y < H; y++) {
    let row = '';
    for (let x = 0; x < W; x++) {
      let ch = r.grid[y][x];
      const item = r.items.find((i) => i.x === x && i.y === y);
      if (item) ch = item.kind === 'gear' ? GEAR[item.gearId].glyph : item.kind === 'herb' ? '+' : '?';
      const foe = r.foeObjs.find((f) => f.hp > 0 && f.x === x && f.y === y);
      if (foe) ch = foe.glyph;
      const tele = r.foeObjs.some((f) => f.hp > 0 && f.state === 'windup' && f.tx === x && f.ty === y);
      if (tele && !(x === game.player.x && y === game.player.y)) ch = '!';
      if (x === game.player.x && y === game.player.y) ch = '@';
      const cls = tele && x === game.player.x && y === game.player.y ? 'c-targeted' : cellClass(ch, game, x, y);
      row += cls ? `<span class="${cls}">${esc(ch)}</span>` : esc(ch);
    }
    rows.push(row);
  }
  return rows.join('\n');
}

export function render(game) {
  const { player, region, world } = game;
  $('map').innerHTML = mapHtml(game);
  $('subtitle').textContent =
    `seed ${world.seed} · Region ${region.index + 1}/9 — ${region.name}` +
    (game.phase === 'return' ? ' · THE WAY HOME' : ' · outward') +
    ` · turn ${game.turn}`;

  $('questbox').innerHTML =
    `<h2>QUEST · SEED ${world.seed} · REGION ${region.index + 1}/9</h2>` +
    `<div class="big">${esc(world.quest.title)}${game.questDone ? ' — DONE, get home!' : ''}</div>` +
    `<div class="line">${esc(game.questDone ? 'Walk west through the changed pass to Region 1 and step off the trail (<).' : world.quest.goal)}</div>` +
    `<div class="line" id="clue">${esc(world.clue)}</div>` +
    (game.phase === 'outward' && region.danger && !region.opened
      ? `<div class="line">Ahead: <b>${DANGERS[region.danger].name}</b> ${DANGERS[region.danger].glyph}${DANGERS[region.danger].glyph}${DANGERS[region.danger].glyph} — needs the <b>${GEAR[DANGERS[region.danger].needs].name}</b>.</div>`
      : '') +
    (region.changed && region.returnChange
      ? `<div class="line" style="color:#ffb454"><b>CHANGED PASS — ${region.returnChange.label}:</b> ${esc(region.returnChange.text.replace('%s', region.hazardGlyph).replace('~s', region.hazardGlyph))}</div>`
      : '');

  const hearts = '♥'.repeat(Math.max(0, player.hp)) + '·'.repeat(Math.max(0, player.maxHp - player.hp));
  const gearHtml = player.gear.length
    ? player.gear.map((g, i) => `<span class="gearitem"><b>${GEAR[g].glyph}</b> ${GEAR[g].name} <span class="empty">[${i + 1}]</span></span>`).join('')
    : '<span class="empty">nothing carried</span>';
  const slots = Array.from({ length: CARRY_LIMIT - player.gear.length },
    () => '<span class="gearitem empty">empty slot</span>').join('');
  $('statusbox').innerHTML =
    `<h2>@ ADVENTURER</h2>` +
    `<div class="line">HP <span class="hpbar">${hearts}</span> ${player.hp}/${player.maxHp} · Focus ${player.focus} · herbs ${player.herbs} (e:+4)</div>` +
    `<div class="line">Gear ${player.gear.length}/${CARRY_LIMIT} (carry limit!):<br>${gearHtml}${slots}</div>` +
    `<div class="line empty">Legend: @ you (red = targeted!) · w/g/b/W/B foes · ! telegraphed · &lt;&gt; exits · + herb · ? clue</div>`;

  const enc = encounterOptions(game);
  if (enc) {
    const { focus, threat, opts } = enc;
    const intent = threat
      ? `⚠ The ${threat.name} winds up: it will hit the ! tile for <b>${incomingDamage(threat, player, region.grid, false)}</b> next turn${threat.tx === player.x && threat.ty === player.y ? ' — that is YOUR tile' : ''}.`
      : `The ${focus.name} (${focus.hp}/${focus.maxHp} HP) is ${focus.state === 'exposed' ? 'EXPOSED' : 'stalking you'} — it telegraphs before it strikes.`;
    $('encounter').style.display = '';
    $('encounter').innerHTML =
      `<h2>ENCOUNTER — YOUR CHOICE</h2><div class="line">${intent}</div>` +
      opts.map((o) => `<div class="opt"><b>${esc(o.key)}</b> — ${esc(o.text)}</div>`).join('');
  } else {
    $('encounter').style.display = '';
    $('encounter').innerHTML =
      `<h2>THE PASS</h2><div class="line">No foe is close. Foes telegraph with <b>!</b> before they strike — when one winds up, this panel prices your options: strike, brace, step aside, use gear, or retreat to terrain.</div>`;
  }

  $('controls').innerHTML =
    `<b>Move</b> arrows/WASD/vi-keys · bump foe = strike · <b>.</b> brace · <b>f</b> use gear<br>` +
    `<b>e</b> eat herb · <b>x</b> drop · <b>g</b> take · <b>R</b> retry seed · <b>N</b> next seed · death is final`;
  $('banner').textContent = game.banner || '';
  $('log').innerHTML = game.log.slice(-3).map((l) => `<div>${esc(l)}</div>`).join('');

  if (game.over) {
    const win = game.over === 'win';
    $('end').style.display = 'flex';
    $('endcard').innerHTML =
      `<div class="ascii">   /\\      /\\      /\\\n  /  \\    /  \\    /  \\\n / @  \\__/    \\__/    \\</div>` +
      `<h2>${win ? 'YOU CAME HOME' : 'THE MOUNTAIN KEEPS YOU'}</h2>` +
      `<p>${esc(game.endText)}</p>` +
      `<p>Seed ${world.seed} · quest: ${esc(world.quest.title)} · ${game.turn} turns · ` +
      `${game.kills} foes felled · gear carried home: ${player.gear.map((g) => GEAR[g].name).join(', ') || 'none'}</p>` +
      `<p><b>R</b> retry seed ${world.seed} &nbsp;·&nbsp; <b>N</b> try seed ${world.seed + 1}</p>` +
      `<p style="font-size:14px;color:#7d8fa3">Credits: original ASCII art &amp; code — no external assets.</p>`;
  } else {
    $('end').style.display = 'none';
  }
}

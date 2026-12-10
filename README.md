# makefun-mountain-1211

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/theo1603/makefun-mountain-1211/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/theo1603/makefun-mountain-1211/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# When the Mountain Calls — an ASCII roguelike

One `@` adventurer crosses a seeded mountain pass of **nine connected regions**, one keyboard turn at a time. Each seed sets a single quest — recover the Star Relic, break the curse-shrine, or drive out the summit beast — in Region 9. Then you walk home through a pass that has changed behind you. Death ends the run.

## The tactical core: telegraphed intent

Foes never hit you by surprise. Every wolf, crag goat, bandit and curse-wraith cycles **stalk → windup → strike**: while winding up it marks the exact tile it will hit (`!`, or your `@` turns red) and the panel prices the blow. That makes every ordinary encounter a real choice, with exact numbers:

- **Strike first** — bump the foe; kill it before the blow lands, or don't.
- **Brace (`.`)** — take 2 less damage and bank Focus; 2 Focus makes your next strike +1.
- **Step off the `!` tile** — take 0, and the foe is EXPOSED (+1 damage taken) next turn.
- **Use gear (`f`)** — salt banishes a curse-wraith (pouch spent), prayer beads calm a wolf or the beast, a lantern flare breaks every adjacent windup.
- **Retreat to terrain** — pines `T` halve blows, high ground `^` adds +1 to your strike, streams `~` block wolf lunges. A goat's charge knocks you back, and into rock it hurts.

## Seed, quest, clue, gear

- `?seed=N` in the URL rebuilds the same mountain every time: quest, gates, foes and gear are all seeded. The panel always names the seed, region n/9, quest, clue and carried gear.
- A **true clue** (`?` on the trail, always in the panel) names the quest and warns which gear the way home will want. Believe it.
- Regions 2–8 each bar the pass with one danger — chasm `:`, pitch dark `░`, curse-mist `%`, icefall `=`, beast-den `&` — and only its gear opens the crossing: rope, lantern, salt pouch, iron pick, prayer beads. The needed gear lies west of its gate, beside one tempting extra.
- **You can carry only 3 of the 5 pieces.** Every pickup past that is a swap decision: which future danger are you willing to face bare-handed? Dropped gear waits where you left it.

## The return journey

Settling the quest changes every region behind you — avalanche rubble, floodwater, curse-mist, storm dark or waking beasts, each with fresh foes hunting the path. Hazard ground bites for 1 HP a step unless you kept the gear the clue told you to keep. Reach Region 1 and step off the trail (`<`) to come home; die anywhere and the mountain keeps you.

## Controls

| Key | Action |
|---|---|
| Arrows / WASD / vi-keys `h j k l y u b n` | Move (bump a foe to strike; bump the shrine to break it) |
| `.` or Space | Brace |
| `f` | Use gear (salt / beads / lantern) |
| `e` | Eat a herb (+4 HP) |
| `x` then `1`–`3` | Drop gear |
| `g` | Take what you stand on |
| `1`–`3` / `Esc` | Swap gear when your pack is full / leave it |
| `R` / `N` | Retry this seed / next seed |

## Run it

Static files, no network, no libraries. Serve the folder and open it:

```
node serve.ts        # then open http://localhost:8080/?seed=1
```

Or open `game/index.html` directly in a desktop browser. Screenshot scenes: `?shot=start|encounter|return|end&seed=1`.

## Source layout

- `game/src/rng.js` — seeded RNG; one integer seed builds the whole pass.
- `game/src/world.js` — nine regions, quest, true clue, danger gates, return-journey changes.
- `game/src/gear.js` — the five gear pieces, the dangers they answer, the carry limit.
- `game/src/combat.js` — telegraphed foe intent and the priced encounter options.
- `game/src/render.js` — ASCII map and side panels.
- `game/src/input.js` — keyboard mapping.
- `game/src/shots.js` — deterministic screenshot scenes.
- `game/src/main.js` — game state and turn loop.

## Credits

Original ASCII art and code, drawn in text — no external assets, no libraries. Built for the make.fun bounty "When the Mountain Calls: The ASCII Roguelike".

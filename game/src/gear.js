// gear.js — the five pieces of gear and the five dangers they answer.
// You can carry only CARRY_LIMIT pieces, so every pickup is a choice about
// which future danger you are willing to face bare-handed. The clue names
// the gear the return journey will want; believe it.

export const CARRY_LIMIT = 3;

export const GEAR = {
  rope:   { id:'rope',   glyph:'r', name:'rope',         opens:'chasm',      verb:'You knot the rope and swing across the chasm.' },
  lantern:{ id:'lantern',glyph:'L', name:'lantern',      opens:'dark',       verb:'Lantern-light pushes the dark back, step by step.' },
  salt:   { id:'salt',   glyph:'s', name:'salt pouch',   opens:'curse-mist', verb:'You scatter salt; the curse-mist recoils and thins.' },
  pick:   { id:'pick',   glyph:'p', name:'iron pick',    opens:'icefall',    verb:'Pick, kick, pick — you climb the icefall.' },
  beads:  { id:'beads',  glyph:'o', name:'prayer beads', opens:'beast-den',  verb:'Beads clicking, you walk calmly through the den.' },
};

// A danger is a wall across the pass with one gate tile. Only its gear opens it.
export const DANGERS = {
  'chasm':      { glyph:':', name:'a chasm',      needs:'rope' },
  'dark':       { glyph:'░', name:'pitch dark',   needs:'lantern' },
  'curse-mist': { glyph:'%', name:'curse-mist',   needs:'salt' },
  'icefall':    { glyph:'=', name:'an icefall',   needs:'pick' },
  'beast-den':  { glyph:'&', name:'a beast-den',  needs:'beads' },
};

// What the pass becomes on the way back, region by region (seeded pick).
export const RETURN_CHANGES = [
  { id:'avalanche', label:'AVALANCHE', needs:'pick',
    text:'An avalanche has buried the old path. Rubble %s blocks the shortcut; the iron pick digs through.' },
  { id:'flood', label:'FLOOD', needs:'rope',
    text:'Meltwater floods the low ground. Deep water ~s drags at you; a rope keeps your footing.' },
  { id:'mist', label:'CURSE-MIST', needs:'salt',
    text:'Curse-mist has rolled down behind you. Salt keeps it off your skin.' },
  { id:'dark', label:'DARK', needs:'lantern',
    text:'Storm cloud has swallowed the light. Without a lantern every step is a guess.' },
  { id:'beasts', label:'BEASTS', needs:'beads',
    text:'The beasts are awake and hunting the path. Prayer beads keep them at bay.' },
];

export const gearName = (id) => GEAR[id].name;
export const hasGear = (player, id) => player.gear.includes(id);

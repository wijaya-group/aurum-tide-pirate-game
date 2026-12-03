// The charted sea of AURUM TIDE: islands, ports, treasure marks, a storm cell
// and a whirlpool, all placed from the seed so the same seed charts the same sea.

import { WORLD_W, WORLD_H } from './config.js';
import { int, range } from './random.js';

const ISLAND_NAMES = ['Turtle Cay', 'Skull Rock', 'Palm Haven', 'Dead Man’s Isle', 'Coral Bay', 'Gull Roost'];

export function buildWorld(seedRng) {
  const rng = seedRng;
  const islands = [];
  const spots = [
    { x: 480, y: 420 }, { x: 1450, y: 320 }, { x: 2450, y: 480 },
    { x: 700, y: 1500 }, { x: 1750, y: 1750 }, { x: 2650, y: 1650 },
    { x: 1150, y: 950 },
  ];
  for (let i = 0; i < spots.length; i++) {
    const s = spots[i];
    const palms = [];
    const palmCount = int(rng, 3, 6);
    for (let p = 0; p < palmCount; p++) {
      palms.push({ dx: range(rng, -70, 70), dy: range(rng, -45, 45), lean: range(rng, -0.5, 0.5), s: range(rng, 0.7, 1.3) });
    }
    islands.push({
      x: s.x + range(rng, -40, 40), y: s.y + range(rng, -30, 30),
      rx: range(rng, 95, 150), ry: range(rng, 70, 105),
      name: ISLAND_NAMES[i % ISLAND_NAMES.length], palms,
    });
  }

  const ports = [
    { x: 320, y: 1980, name: 'Port Royal' },
    { x: 2880, y: 2050, name: 'Tortuga' },
  ];

  // Two treasure marks: the X the captain is hunting.
  const treasures = [
    { x: 2150, y: 900, found: false },
    { x: 950, y: 2050, found: false },
  ];

  const storm = { x: 2300, y: 1250, r: 165, vx: -6, vy: 4 };
  const whirlpool = { x: 1500, y: 1250, r: 120, spin: 1.6 };

  // Drifting supply barrels: sail over one to restock cannonballs.
  // Re-roll any barrel that beached itself on an island, so every barrel
  // stays reachable in open water.
  const barrels = [];
  for (let i = 0; i < 6; i++) {
    let bx = range(rng, 300, WORLD_W - 300);
    let by = range(rng, 300, WORLD_H - 300);
    let guard = 0;
    while (landAt(bx, by) && guard < 20) {
      bx = range(rng, 300, WORLD_W - 300);
      by = range(rng, 300, WORLD_H - 300);
      guard++;
    }
    barrels.push({ x: bx, y: by, bob: rng() * Math.PI * 2 });
  }

  function landAt(x, y) {
    for (const isle of islands) {
      const dx = (x - isle.x) / isle.rx;
      const dy = (y - isle.y) / isle.ry;
      if (dx * dx + dy * dy < 1) return isle;
    }
    return null;
  }

  return { islands, ports, treasures, storm, whirlpool, barrels, landAt };
}

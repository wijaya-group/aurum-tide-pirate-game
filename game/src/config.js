// AURUM TIDE — tuning, palette and world constants. One place for every number
// the rest of the game reads, so the design can be retuned without touching logic.

// View the game renders into (fixed logical size; CSS scales it to the window).
export const VIEW_W = 1280;
export const VIEW_H = 720;
// The charted sea the camera roams over.
export const WORLD_W = 3200;
export const WORLD_H = 2400;

export const PALETTE = {
  seaDeep: '#0a4d66',
  seaShallow: '#0e7d8c',
  seaFoam: '#bfe8dd',
  sand: '#e8cf96',
  palm: '#2e7d4f',
  rock: '#6b6257',
  gold: '#f2c14e',
  goldDark: '#a67c1a',
  parchment: '#f3e2b8',
  parchmentDark: '#d9c48f',
  ink: '#2b1d08',
  hull: '#5a3a1e',
  hullDark: '#3c2612',
  sailGold: '#ffd94d',
  sailCream: '#f7ead0',
  sailRed: '#c0392b',
  sailNavy: '#e8e4d8',
  enemyHull: '#1c2733',
  storm: '#3a4a5a',
  arc: 'rgba(242, 193, 78, 0.30)',
  arcEdge: '#f2c14e',
};

// Ship handling and combat tuning.
export const TUNING = {
  heroBaseSpeed: 165, // px/s at full sail running with the wind
  heroTurn: 1.55, // rad/s at full speed
  heroMaxHull: 100,
  heroAmmo: 24,
  cannonRange: 430,
  cannonBallSpeed: 540,
  cannonReload: 1.6, // seconds, before the gunner bonus
  cannonVolley: 3, // balls per broadside
  cannonSpread: 0.16, // radians between the outer balls of a volley
  cannonDamage: 9,
  hitRadius: 34, // how close a ball must pass to strike a hull
  enemyFireRange: 430,
  stormDamage: 2, // hull per second inside the storm cell
  whirlpoolPull: 90, // px/s pull toward the whirlpool centre
  dockRadius: 110,
  treasureRadius: 48,
  barrelRadius: 40,
  scoreHit: 25,
  scoreSink: 500,
  scoreTreasure: 500,
  scoreDock: 100,
};

// Crew the captain sails with: name, role and starting mood.
export const CREW_NAMES = [
  ['Mira "Storm-Eye" Vane', 'Gunner', 'Cheery'],
  ['Tomas "One-Ear" Pike', 'Gunner', 'Steady'],
  ['Ada "Quickfingers" Noor', 'Gunner', 'Singing'],
  ['Bram "Old Salt" Kett', 'Gunner', 'Grumbling'],
  ['Sef "Topmast" Ibarra', 'Gunner', 'Steady'],
  ['Lena "Fairwind" Marsh', 'Sailor', 'Cheery'],
  ['Joss "Ropeburn" Hale', 'Sailor', 'Steady'],
  ['Nia "Starboard" Cole', 'Sailor', 'Singing'],
  ['Finn "Gull" Okafor', 'Sailor', 'Steady'],
  ['Petra "Keel" Anders', 'Sailor', 'Cheery'],
  ['Doc "Sawbones" Reyes', 'Surgeon', 'Steady'],
  ['Cookie "Galley" Boone', 'Cook', 'Singing'],
];

// Cargo types: weight in lb per unit and sale price in gold at a port.
export const CARGO_TYPES = {
  rum: { label: 'Rum', weight: 6, price: 12 },
  spice: { label: 'Spice', weight: 4, price: 25 },
  silk: { label: 'Silk', weight: 2, price: 40 },
  gold: { label: 'Gold bars', weight: 10, price: 90 },
};

// Enemy kinds: silhouette, toughness and temper.
export const SHIP_KINDS = {
  hero: { name: 'Golden Corsair', hull: 100, speed: 165, sail: 'gold', flag: 'skull' },
  raider: { name: 'Red Raider', hull: 40, speed: 185, sail: 'red', flag: 'skull' },
  frigate: { name: 'Navy Frigate', hull: 90, speed: 118, sail: 'navy', flag: 'cross' },
};

// Crew and cargo for AURUM TIDE: the people below deck and the hold they fill.
// The tradeoff is the game: cargo weight trades against speed, and every
// gunner on the guns is a sailor off the sails.

import { CREW_NAMES, CARGO_TYPES } from './config.js';

// Build the twelve-strong crew from the seed's roster.
export function buildCrew() {
  return CREW_NAMES.map(([name, role, mood]) => ({ name, role, mood }));
}

export function countRole(crew, role) {
  return crew.filter((c) => c.role === role).length;
}

// The hold: units of each cargo type the ship carries.
export class CargoHold {
  constructor() {
    this.rum = 6;
    this.spice = 4;
    this.silk = 2;
    this.gold = 0;
  }

  weight() {
    let total = 0;
    for (const key of Object.keys(CARGO_TYPES)) total += this[key] * CARGO_TYPES[key].weight;
    return total;
  }

  value() {
    let total = 0;
    for (const key of Object.keys(CARGO_TYPES)) total += this[key] * CARGO_TYPES[key].price;
    return total;
  }

  add(kind, n) {
    if (!(kind in CARGO_TYPES)) return;
    this[kind] = (this[kind] || 0) + n;
  }
}

// The speed-vs-guns tradeoff, as numbers the panel shows:
// heavy cargo slows the ship; gunners reload faster; sailors turn her quicker.
export function tradeoffs(crew, cargo) {
  const gunners = countRole(crew, 'Gunner');
  const sailors = countRole(crew, 'Sailor');
  const weight = cargo.weight();
  return {
    gunners,
    sailors,
    weight,
    // Every 60 lb of cargo costs about 1 knot of speed.
    speedPenalty: Math.min(0.45, weight / 400),
    // Each gunner past the first two shaves reload time.
    reloadSeconds: Math.max(0.8, 1.6 - Math.max(0, gunners - 2) * 0.12),
    // Sailors past four sharpen the turn.
    turnBonus: Math.max(0, sailors - 4) * 0.04,
  };
}

// Cheer the crew when gold comes in; grumble when the hull is hurting.
export function refreshMoods(crew, hullFraction, goldGained) {
  for (const c of crew) {
    if (goldGained && c.mood !== 'Singing') c.mood = 'Cheery';
    else if (hullFraction < 0.4 && c.role !== 'Surgeon') c.mood = 'Grumbling';
    else if (hullFraction > 0.8 && c.mood === 'Grumbling') c.mood = 'Steady';
  }
}

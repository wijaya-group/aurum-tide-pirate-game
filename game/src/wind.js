// Wind for AURUM TIDE: a living breeze that drifts, gusts, and decides how fast
// any sail can run. Sailing with the wind is fast; beating against it is slow.

import { range } from './random.js';

// Compass points for the HUD readout, clockwise from north.
const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
  'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];

// How much of the ship's speed the wind allows at a given point of sail.
// rel is the angle between the ship's heading and the direction the wind
// blows TOWARD: 0 is running dead downwind (fastest), PI is in irons.
export function sailFactor(rel) {
  const c = Math.cos(rel);
  return 0.32 + 0.68 * (0.5 + 0.5 * c);
}

export class Wind {
  constructor(rng) {
    // angle: the direction the wind blows TOWARD, in radians.
    this.angle = range(rng, 0, Math.PI * 2);
    this.speed = range(rng, 10, 16); // knots
    this.gustPhase = rng() * Math.PI * 2;
    this.shiftTimer = 0;
    this.time = 0;
  }

  update(dt) {
    this.time += dt;
    // Slow veer: the breeze wanders a few degrees every handful of seconds.
    // This drift is deliberately unseeded — the staged shots set the wind
    // themselves after construction, so live play stays changeable.
    this.shiftTimer += dt;
    if (this.shiftTimer > 7) {
      this.shiftTimer = 0;
      this.angle += range(Math.random, -0.12, 0.12);
      this.speed = Math.max(6, Math.min(22, this.speed + range(Math.random, -2, 2)));
    }
  }

  // Current gust multiplier: 0.88 in a lull, 1.14 in a gust.
  gust() {
    return 1 + 0.13 * Math.sin(this.time * 0.45 + this.gustPhase);
  }

  knots() {
    return Math.round(this.speed * this.gust());
  }

  // Compass point the wind blows FROM (what a sailor reports).
  fromPoint() {
    const from = (this.angle + Math.PI) % (Math.PI * 2);
    return COMPASS[Math.round((from / (Math.PI * 2)) * 16) % 16];
  }

  // Unit vector the wind blows toward.
  vector() {
    return { x: Math.cos(this.angle), y: Math.sin(this.angle) };
  }
}

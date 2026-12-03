// Cannons for AURUM TIDE: the firing arc drawn on the water, the volley in
// flight, the splash, the smoke, and the gold burst when a hull goes down.

import { TUNING } from './config.js';

// Where a broadside can reach from a ship at an aim angle: a wedge of water
// showing range and spread, drawn by the renderer.
export function arcFor(ship, aimAngle) {
  return {
    x: ship.x, y: ship.y,
    angle: aimAngle,
    range: TUNING.cannonRange,
    spread: TUNING.cannonSpread * 2.4,
  };
}

// Which broadside faces the aim: 'port' when the aim is to the ship's left.
export function broadsideFor(ship, aimAngle) {
  let rel = aimAngle - ship.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  return rel > 0 ? 'port' : 'starboard';
}

export class CannonFire {
  constructor() {
    this.balls = []; // {x, y, vx, vy, life, from, damage}
    this.particles = []; // {x, y, vx, vy, life, maxLife, kind: 'smoke'|'splash'|'gold'|'spark'}
    this.shake = 0; // screen shake, decays
  }

  // Fire a three-ball broadside from a ship toward an aim angle.
  fire(ship, aimAngle, from, damage) {
    const side = broadsideFor(ship, aimAngle);
    const sideAngle = ship.heading + (side === 'port' ? Math.PI / 2 : -Math.PI / 2);
    const muzzleX = ship.x + Math.cos(sideAngle) * 26;
    const muzzleY = ship.y + Math.sin(sideAngle) * 26;
    for (let i = -1; i <= 1; i++) {
      const a = aimAngle + i * TUNING.cannonSpread;
      this.balls.push({
        x: muzzleX, y: muzzleY,
        vx: Math.cos(a) * TUNING.cannonBallSpeed,
        vy: Math.sin(a) * TUNING.cannonBallSpeed,
        life: TUNING.cannonRange / TUNING.cannonBallSpeed,
        from, damage,
      });
    }
    // Muzzle smoke puffs from the ship's side.
    for (let i = 0; i < 4; i++) {
      this.particles.push({
        x: muzzleX, y: muzzleY,
        vx: Math.cos(sideAngle) * (20 + i * 12), vy: Math.sin(sideAngle) * (20 + i * 12),
        life: 0.9, maxLife: 0.9, kind: 'smoke',
      });
    }
    if (from === 'hero') this.shake = Math.max(this.shake, 7);
  }

  // A hull going down throws gold into the air.
  goldBurst(x, y, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 160;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        life: 1.1 + Math.random() * 0.5, maxLife: 1.4, kind: 'gold',
      });
    }
    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 50, y: y + (Math.random() - 0.5) * 30,
        vx: 0, vy: -20, life: 1.4, maxLife: 1.4, kind: 'smoke',
      });
    }
  }

  splash(x, y) {
    for (let i = 0; i < 5; i++) {
      this.particles.push({
        x, y, vx: (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 60,
        life: 0.6, maxLife: 0.6, kind: 'splash',
      });
    }
  }

  // Move balls and particles; resolve hits against ships.
  // onHit(ship, ball) is called for every ball that strikes a hull.
  update(dt, ships, onHit) {
    for (const b of this.balls) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0) this.splash(b.x, b.y);
      for (const ship of ships) {
        if (ship.sunk || ship.kind === b.from) continue;
        if (Math.hypot(b.x - ship.x, b.y - ship.y) < TUNING.hitRadius) {
          b.life = 0;
          onHit(ship, b);
        }
      }
    }
    this.balls = this.balls.filter((b) => b.life > 0);
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.kind === 'gold' ? 160 * dt : -10 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    this.shake = Math.max(0, this.shake - dt * 22);
  }
}

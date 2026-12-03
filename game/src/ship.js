// Ships for AURUM TIDE: the golden hero corsair and the enemy sails that hunt
// her. One class, two temperaments — the hero answers the helm, the enemies
// answer a simple hunting instinct: close in, hold a broadside, and fire.

import { WORLD_W, WORLD_H, TUNING, SHIP_KINDS } from './config.js';
import { sailFactor } from './wind.js';

function clampAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class Ship {
  constructor(kind, x, y, heading) {
    const spec = SHIP_KINDS[kind];
    this.kind = kind;
    this.name = spec.name;
    this.x = x;
    this.y = y;
    this.heading = heading;
    this.speed = 0;
    this.baseSpeed = spec.speed;
    this.hull = spec.hull;
    this.maxHull = spec.hull;
    this.heel = 0; // visual lean, radians
    this.sailTrim = 1; // 0.55 reefed, 1 full sail
    this.reload = 0; // seconds until the hero's guns are ready
    this.sunk = false;
    this.sinkT = 0; // seconds since the hull gave way
    this.wakeT = 0;
    this.holdDistance = 300; // enemies keep about this far off
    this.fireTimer = 2 + Math.random() * 2;
  }

  // The hero answers the helm. input: {helm -1..1, trim -1..1}.
  // cargoPenalty: 0..1 fraction of speed lost to a heavy hold.
  updateHero(dt, input, wind, world, cargoPenalty) {
    if (this.sunk) {
      this.sinkT += dt;
      this.speed = Math.max(0, this.speed - 30 * dt);
      return;
    }
    const rel = clampAngle(this.heading - wind.angle);
    const windPush = sailFactor(rel) * wind.gust();
    const target = this.baseSpeed * windPush * this.sailTrim * (1 - cargoPenalty);
    this.speed += (target - this.speed) * Math.min(1, dt * 1.4);
    const turnAuthority = 0.35 + 0.65 * Math.min(1, this.speed / this.baseSpeed);
    this.heading += input.helm * TUNING.heroTurn * turnAuthority * dt;
    this.sailTrim = Math.max(0.55, Math.min(1, this.sailTrim + input.trim * dt * 0.6));
    this.heel += ((input.helm * 0.16 + Math.sin(wind.time * 0.8) * 0.03) - this.heel) * Math.min(1, dt * 3);
    this.move(dt, world);
    this.reload = Math.max(0, this.reload - dt);
  }

  // An enemy sail: chase the hero, hold a broadside distance, fire when close.
  // Returns 'fire' with an aim angle when her guns speak, else null.
  updateEnemy(dt, hero, wind, world) {
    if (this.sunk) {
      this.sinkT += dt;
      return null;
    }
    const dx = hero.x - this.x;
    const dy = hero.y - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    const bearingToHero = Math.atan2(dy, dx);
    // Steer: close in from far away, hold a broadside off at fighting range.
    let desired = bearingToHero;
    if (dist < this.holdDistance * 0.8) desired = bearingToHero + Math.PI * 0.55;
    else if (dist < this.holdDistance * 1.25) desired = bearingToHero + Math.PI / 2;
    const turn = clampAngle(desired - this.heading);
    this.heading += Math.max(-1, Math.min(1, turn * 2)) * 0.9 * dt;
    const rel = clampAngle(this.heading - wind.angle);
    const target = this.baseSpeed * sailFactor(rel) * wind.gust();
    this.speed += (target - this.speed) * Math.min(1, dt * 1.2);
    this.heel += ((Math.max(-1, Math.min(1, turn)) * 0.12) - this.heel) * Math.min(1, dt * 3);
    this.move(dt, world);
    this.fireTimer -= dt;
    if (this.fireTimer <= 0 && dist < TUNING.enemyFireRange && !hero.sunk) {
      this.fireTimer = this.kind === 'frigate' ? 3.6 : 2.8;
      return bearingToHero;
    }
    return null;
  }

  move(dt, world) {
    this.x += Math.cos(this.heading) * this.speed * dt;
    this.y += Math.sin(this.heading) * this.speed * dt;
    // Stay inside the charted sea.
    this.x = Math.max(60, Math.min(WORLD_W - 60, this.x));
    this.y = Math.max(60, Math.min(WORLD_H - 60, this.y));
    // Islands are solid ground: bounce off and lose way.
    const isle = world.landAt(this.x, this.y);
    if (isle) {
      const dx = (this.x - isle.x) / isle.rx;
      const dy = (this.y - isle.y) / isle.ry;
      const push = Math.atan2(dy, dx);
      this.x = isle.x + Math.cos(push) * (isle.rx + 12);
      this.y = isle.y + Math.sin(push) * (isle.ry + 12);
      this.heading = push + Math.PI / 2;
      this.speed *= 0.45;
    }
    this.wakeT += dt;
  }

  takeHit(damage) {
    if (this.sunk) return false;
    this.hull -= damage;
    if (this.hull <= 0) {
      this.hull = 0;
      this.sunk = true;
      this.sinkT = 0;
      return true;
    }
    return false;
  }
}

export function makeHero(x, y, heading) {
  return new Ship('hero', x, y, heading);
}

export function makeEnemy(kind, x, y, heading) {
  return new Ship(kind, x, y, heading);
}

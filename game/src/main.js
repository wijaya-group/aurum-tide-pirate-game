// AURUM TIDE — The Golden Corsair: the game loop. A golden-age pirate captain
// sails a charted sea, fights enemy sails with broadsides, and digs up the
// treasure X — wind at her back, cargo in her hold, crew on the guns.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, TUNING } from './config.js';
import { mulberry32, hashSeed, range } from './random.js';
import { Wind } from './wind.js';
import { buildWorld } from './world.js';
import { makeHero, makeEnemy } from './ship.js';
import { CannonFire, broadsideFor } from './cannons.js';
import { buildCrew, CargoHold, tradeoffs, refreshMoods } from './crew.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { parseQuery, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const { shot, seed } = parseQuery();

// ---- game state ----

function freshGame() {
  const rng = mulberry32(hashSeed(`aurum-tide-${seed}`));
  const world = buildWorld(rng);
  const wind = new Wind(rng);
  const hero = makeHero(1250, 1250, -0.6);
  const enemies = [
    makeEnemy('raider', 2100, 800, 2.6),
    makeEnemy('frigate', 900, 1900, -1.2),
  ];
  return {
    mode: 'title',
    time: 0,
    seed,
    wind,
    world,
    hero,
    enemies,
    cannons: new CannonFire(),
    crew: buildCrew(),
    cargo: new CargoHold(),
    gold: 120,
    ammo: TUNING.heroAmmo,
    score: 0,
    panelOpen: false,
    banner: null,
    objective: 'SAIL TO THE X — TREASURE AHEAD',
    cam: { x: 0, y: 0 },
    aimAngle: 0,
    mouse: input.mouse,
    stagedVolleys: [],
    respawnTimer: 45,
    statusTimer: 0,
    stats: { fired: 0, hits: 0, sunk: 0, treasures: 0 },
  };
}

let game = freshGame();
if (shot) stageShot(game, shot);

// Exposed for play-testing and debugging: the live game, nothing else.
window.__aurum = { game, version: 'aurum-tide-1' };

// ---- helpers ----

function setBanner(game, text, sub, seconds) {
  game.banner = { text, sub, t: seconds };
}

function nearestUnfoundTreasure(game) {
  return game.world.treasures.find((t) => !t.found);
}

function spawnEnemy(game) {
  const kind = Math.random() < 0.55 ? 'raider' : 'frigate';
  const edge = Math.floor(Math.random() * 4);
  let x = 300;
  let y = 300;
  if (edge === 0) { x = range(Math.random, 200, WORLD_W - 200); y = 200; }
  if (edge === 1) { x = range(Math.random, 200, WORLD_W - 200); y = WORLD_H - 200; }
  if (edge === 2) { x = 200; y = range(Math.random, 200, WORLD_H - 200); }
  if (edge === 3) { x = WORLD_W - 200; y = range(Math.random, 200, WORLD_H - 200); }
  const e = makeEnemy(kind, x, y, Math.atan2(game.hero.y - y, game.hero.x - x));
  game.enemies.push(e);
  return e;
}

function fireBroadside(game) {
  const hero = game.hero;
  const t = tradeoffs(game.crew, game.cargo);
  if (hero.reload > 0 || game.ammo < TUNING.cannonVolley || hero.sunk) return;
  game.ammo -= TUNING.cannonVolley;
  hero.reload = t.reloadSeconds;
  game.cannons.fire(hero, game.aimAngle, 'hero', TUNING.cannonDamage);
  game.stats.fired += 1;
}

function onCannonHit(game, ship, ball) {
  const sunk = ship.takeHit(ball.damage);
  game.stats.hits += 1;
  game.score += TUNING.scoreHit;
  if (ball.from === 'hero') game.cannons.splash(ship.x, ship.y);
  if (sunk) {
    game.stats.sunk += 1;
    game.score += TUNING.scoreSink;
    const bounty = ship.kind === 'frigate' ? 180 : 120;
    game.gold += bounty;
    game.cannons.goldBurst(ship.x, ship.y, 30);
    // A sunk ship spills cargo into the sea.
    game.cargo.add('rum', 3);
    game.cargo.add('spice', 2);
    refreshMoods(game.crew, ship.hull / ship.maxHull, true);
    setBanner(game, `${ship.name.toUpperCase()} SUNK!`, `+${TUNING.scoreSink} score  •  +${bounty} gold  •  cargo salvaged`, 3);
  } else if (ship.kind === 'hero') {
    refreshMoods(game.crew, ship.hull / ship.maxHull, false);
    if (ship.hull <= 0) {
      game.mode = 'over';
    }
  }
}

// ---- per-frame update ----

function update(dt) {
  const hero = game.hero;
  game.time += dt;
  game.wind.update(dt);
  // The storm cell drifts across the chart.
  const storm = game.world.storm;
  storm.x += storm.vx * dt;
  storm.y += storm.vy * dt;
  if (storm.x < 300 || storm.x > WORLD_W - 300) storm.vx *= -1;
  if (storm.y < 300 || storm.y > WORLD_H - 300) storm.vy *= -1;

  if (game.mode === 'title') {
    // Attract mode: the corsair ghosts across the sea behind the title.
    hero.heading += 0.12 * dt;
    hero.speed = 90;
    hero.x += Math.cos(hero.heading) * hero.speed * dt;
    hero.y += Math.sin(hero.heading) * hero.speed * dt;
    if (hero.x < 200 || hero.x > WORLD_W - 200) hero.heading += Math.PI / 2;
    if (hero.y < 200 || hero.y > WORLD_H - 200) hero.heading += Math.PI / 2;
    game.cannons.update(dt, [], () => {});
    updateCamera(dt);
    return;
  }

  // Staged volleys (screenshot moments fire on a beat).
  for (const v of game.stagedVolleys) {
    if (game.time >= v.at && !v.done) {
      v.done = true;
      const fromShip = v.from === 'hero' ? hero : game.enemies[0];
      if (!fromShip.sunk) game.cannons.fire(fromShip, v.angle, v.from, v.from === 'hero' ? TUNING.cannonDamage : 6);
    }
  }
  game.stagedVolleys = game.stagedVolleys.filter((v) => !v.done);

  // Helm, trim and guns.
  const t = tradeoffs(game.crew, game.cargo);
  const turnBonus = 1 + t.turnBonus;
  const helmInput = { helm: input.helm() * turnBonus, trim: input.trim() };
  hero.updateHero(dt, helmInput, game.wind, game.world, t.speedPenalty);
  if ((input.wasPressed('Space') || input.consumeClick()) && game.mode === 'play') fireBroadside(game);
  if (input.wasPressed('KeyC') || input.wasPressed('Tab')) game.panelOpen = !game.panelOpen;

  // Aim follows the mouse: the cannon arc points where the captain looks.
  const wx = game.cam.x + input.mouse.sx;
  const wy = game.cam.y + input.mouse.sy;
  game.aimAngle = Math.atan2(wy - hero.y, wx - hero.x);

  // Enemies hunt, hold a broadside, and fire back.
  for (const e of game.enemies) {
    const aim = e.updateEnemy(dt, hero, game.wind, game.world);
    if (aim !== null) {
      game.cannons.fire(e, aim, e.kind, e.kind === 'frigate' ? 10 : 6);
    }
  }
  game.enemies = game.enemies.filter((e) => !e.sunk || e.sinkT < 4);
  game.respawnTimer -= dt;
  if (game.respawnTimer <= 0 && game.enemies.filter((e) => !e.sunk).length < 3) {
    spawnEnemy(game);
    game.respawnTimer = 45;
  }

  // Cannonballs, smoke and gold in the air.
  game.cannons.update(dt, [hero, ...game.enemies], (ship, ball) => onCannonHit(game, ship, ball));

  // The storm hurts and slows any ship caught inside it.
  const inStorm = Math.hypot(hero.x - storm.x, hero.y - storm.y) < storm.r;
  if (inStorm && !hero.sunk) {
    hero.hull -= TUNING.stormDamage * dt;
    hero.speed *= 1 - 0.4 * dt;
    if (hero.hull <= 0) {
      hero.hull = 0;
      hero.sunk = true;
      game.mode = 'over';
    }
  }
  // The whirlpool drags ships toward its heart.
  const wp = game.world.whirlpool;
  const wdx = wp.x - hero.x;
  const wdy = wp.y - hero.y;
  const wdist = Math.hypot(wdx, wdy);
  if (wdist < wp.r * 1.6 && !hero.sunk) {
    const pull = TUNING.whirlpoolPull * (1 - wdist / (wp.r * 1.6)) * dt;
    hero.x += (wdx / (wdist || 1)) * pull;
    hero.y += (wdy / (wdist || 1)) * pull;
    hero.heading += 0.4 * dt;
    if (wdist < 30) {
      hero.hull -= 5 * dt;
      if (hero.hull <= 0) {
        hero.hull = 0;
        hero.sunk = true;
        game.mode = 'over';
      }
    }
  }

  // Dig up the treasure X.
  const treasure = nearestUnfoundTreasure(game);
  if (treasure && Math.hypot(hero.x - treasure.x, hero.y - treasure.y) < TUNING.treasureRadius) {
    treasure.found = true;
    game.stats.treasures += 1;
    game.gold += 300;
    game.score += TUNING.scoreTreasure;
    game.cannons.goldBurst(treasure.x, treasure.y, 46);
    refreshMoods(game.crew, hero.hull / hero.maxHull, true);
    setBanner(game, 'TREASURE CLAIMED!', '+300 gold  •  +500 score', 3.5);
    game.objective = game.world.treasures.some((x) => !x.found)
      ? 'ONE MORE X ON THE CHART'
      : 'ALL TREASURE FOUND — SELL AT PORT';
  }

  // Dock at a port: sell the hold, patch the hull.
  for (const port of game.world.ports) {
    if (Math.hypot(hero.x - port.x, hero.y - port.y) < TUNING.dockRadius) {
      const value = game.cargo.value();
      if (value > 0 || hero.hull < hero.maxHull) {
        game.gold += value;
        game.score += TUNING.scoreDock;
        hero.hull = Math.min(hero.maxHull, hero.hull + 25);
        game.cargo = new CargoHold();
        game.cargo.rum = 0; game.cargo.spice = 0; game.cargo.silk = 0; game.cargo.gold = 0;
        refreshMoods(game.crew, hero.hull / hero.maxHull, value > 0);
        setBanner(game, `DOCKED AT ${port.name.toUpperCase()}`, `Sold cargo for ${value} gold  •  hull patched  •  +100 score`, 3.5);
        game.objective = 'SAIL TO THE X — TREASURE AHEAD';
      }
      break;
    }
  }

  // Drift over a barrel to restock powder and shot.
  for (const b of game.world.barrels) {
    if (Math.hypot(hero.x - b.x, hero.y - b.y) < TUNING.barrelRadius) {
      game.ammo += 6;
      game.score += 10;
      b.x = 200 + Math.random() * (WORLD_W - 400);
      b.y = 200 + Math.random() * (WORLD_H - 400);
      setBanner(game, 'SUPPLY BARREL!', '+6 cannonballs', 2);
    }
  }

  // Victory: a legend is made when every treasure X on the chart is dug up.
  if (game.stats.treasures >= game.world.treasures.length && game.mode === 'play') {
    game.mode = 'win';
  }

  if (game.banner) {
    game.banner.t -= dt;
    if (game.banner.t <= 0) game.banner = null;
  }
  updateCamera(dt);

  // Screen-reader status, throttled to twice a second.
  game.statusTimer -= dt;
  if (game.statusTimer <= 0) {
    game.statusTimer = 0.5;
    statusEl.textContent = `Gold ${game.gold}, hull ${Math.round(hero.hull)}, score ${game.score}, wind ${game.wind.fromPoint()} ${game.wind.knots()} knots.`;
  }
}

function updateCamera(dt) {
  const hero = game.hero;
  const tx = Math.max(0, Math.min(WORLD_W - VIEW_W, hero.x - VIEW_W / 2));
  const ty = Math.max(0, Math.min(WORLD_H - VIEW_H, hero.y - VIEW_H / 2));
  game.cam.x += (tx - game.cam.x) * Math.min(1, dt * 4);
  game.cam.y += (ty - game.cam.y) * Math.min(1, dt * 4);
}

// ---- main loop ----

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (game.mode === 'title' && (input.wasPressed('Enter') || input.consumeClick())) {
    game.mode = 'play';
    setBanner(game, 'SET SAIL!', 'Find the X — mind the wind', 3);
  }
  if (input.wasPressed('KeyR') && game.mode !== 'title') {
    const keepShot = shot;
    game = freshGame();
    if (keepShot) stageShot(game, keepShot);
    window.__aurum.game = game;
  }
  update(dt);
  renderer.draw(game);
  input.endFrame();
  requestAnimationFrame(frame);
}

// Centre the camera on the hero before the first frame.
game.cam.x = Math.max(0, Math.min(WORLD_W - VIEW_W, game.hero.x - VIEW_W / 2));
game.cam.y = Math.max(0, Math.min(WORLD_H - VIEW_H, game.hero.y - VIEW_H / 2));
requestAnimationFrame(frame);

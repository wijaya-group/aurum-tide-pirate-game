// Shot staging for AURUM TIDE: each screenshot is a real render of the live
// game, staged by placing the ships, the wind and the numbers where the shot
// needs them — then the simulation runs on, so balls fly and gold bursts.

import { TUNING } from './config.js';

// Read ?shot=cover&seed=1 from the page URL; defaults to live play.
export function parseQuery() {
  const q = new URLSearchParams(window.location.search);
  return { shot: q.get('shot') || '', seed: Number(q.get('seed') || '1') };
}

// Stage one of the four screenshot moments on a live game object.
export function stageShot(game, name) {
  const hero = game.hero;
  const wind = game.wind;
  game.mode = 'play';
  game.panelOpen = false;
  game.banner = null;

  if (name === 'cover') {
    // Sailing: golden ship under full sail, island and treasure X ahead,
    // an enemy sail far on the horizon, wind on the beam.
    hero.x = 1250; hero.y = 1180; hero.heading = -0.55; hero.speed = 150;
    hero.hull = 96; hero.sailTrim = 1;
    wind.angle = -0.9; wind.speed = 14;
    game.enemies[0].x = 1950; game.enemies[0].y = 1000; game.enemies[0].heading = 2.6;
    game.enemies[1].x = 800; game.enemies[1].y = 1500; game.enemies[1].heading = -1.2;
    game.gold = 340; game.ammo = 24; game.score = 1250;
    game.objective = 'SAIL TO THE X — TREASURE AHEAD';
  } else if (name === 'battle') {
    // Battle: the red raider close off the starboard bow, guns already hot.
    hero.x = 1480; hero.y = 1200; hero.heading = 0.25; hero.speed = 120;
    hero.hull = 78; hero.sailTrim = 1;
    wind.angle = 0.6; wind.speed = 16;
    const raider = game.enemies[0];
    raider.x = 1800; raider.y = 1450; raider.heading = 2.8; raider.hull = 22;
    const frigate = game.enemies[1];
    frigate.x = 2100; frigate.y = 1400; frigate.heading = -2.2;
    game.gold = 512; game.ammo = 17; game.score = 2480;
    game.objective = 'SINK THE RED RAIDER — FIRE AT WILL';
    // The volley leaves the guns a beat after staging, so the screenshot
    // catches cannonballs mid-flight with smoke on the water.
    const aim = Math.atan2(raider.y - hero.y, raider.x - hero.x);
    game.stagedVolleys.push({ at: game.time + 0.7, angle: aim, from: 'hero' });
    game.stagedVolleys.push({ at: game.time + 0.9, angle: Math.atan2(hero.y - raider.y, hero.x - raider.x), from: 'raider' });
    game.banner = { text: 'BROADSIDE!', sub: 'Fire at will — mind your powder', t: 2.5 };
  } else if (name === 'crew') {
    // Crew & cargo: the panel open while the ship sails past an island,
    // the hold heavy with rum and spice.
    hero.x = 820; hero.y = 1050; hero.heading = 0.5; hero.speed = 110;
    hero.hull = 88; hero.sailTrim = 0.8;
    wind.angle = 1.9; wind.speed = 11;
    game.enemies[0].x = 2100; game.enemies[0].y = 700; game.enemies[0].heading = 2.4;
    game.enemies[1].x = 600; game.enemies[1].y = 1900; game.enemies[1].heading = -0.8;
    game.cargo.rum = 18; game.cargo.spice = 12; game.cargo.silk = 6; game.cargo.gold = 2;
    game.gold = 640; game.ammo = 20; game.score = 1890;
    game.objective = 'HEAVY HOLD — SELL AT PORT ROYAL';
    game.panelOpen = true;
  } else if (name === 'treasure') {
    // Treasure climax: the X just dug up, gold in the air, a frigate
    // closing in and the storm cell on the chart.
    const t = game.world.treasures[0];
    hero.x = t.x; hero.y = t.y; hero.heading = -1.1; hero.speed = 40;
    hero.hull = 82; hero.sailTrim = 0.7;
    wind.angle = -2.2; wind.speed = 18;
    t.found = true;
    game.enemies[0].x = 2350; game.enemies[0].y = 700; game.enemies[0].heading = 2.9;
    game.enemies[1].x = 2450; game.enemies[1].y = 1150; game.enemies[1].heading = 3.0;
    game.gold = 1240; game.ammo = 14; game.score = 3120;
    game.objective = 'TREASURE CLAIMED — RUN FOR PORT';
    game.cannons.goldBurst(t.x, t.y, 46);
    game.banner = { text: 'TREASURE CLAIMED!', sub: '+300 gold  •  +500 score', t: 4 };
  }
}

export { TUNING };

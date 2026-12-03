// Renderer for AURUM TIDE: every pixel of the charted sea, the ships, the
// cannon arc on the water, the HUD and the crew panel — all Canvas 2D,
// drawn fresh each frame from the live game state.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, PALETTE, TUNING, CARGO_TYPES } from './config.js';
import { arcFor } from './cannons.js';
import { tradeoffs } from './crew.js';

const TITLE_FONT = 'bold 64px Georgia, "Times New Roman", serif';
const HEADING_FONT = 'bold 22px Georgia, serif';
const HUD_FONT = 'bold 15px Verdana, sans-serif';
const SMALL_FONT = '12px Verdana, sans-serif';
const PANEL_FONT = '14px Verdana, sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function parchment(ctx, x, y, w, h) {
  roundRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = PALETTE.parchment;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.goldDark;
  ctx.stroke();
  roundRect(ctx, x + 4, y + 4, w - 8, h - 8, 5);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(166,124,26,0.5)';
  ctx.stroke();
}

function compassRose(ctx, x, y, r, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(243,226,184,0.16)';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(243,226,184,0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const len = i % 2 === 0 ? r : r * 0.55;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.lineTo(Math.cos(a + 0.22) * len * 0.28, Math.sin(a + 0.22) * len * 0.28);
    ctx.closePath();
    ctx.fillStyle = i === 0 ? PALETTE.gold : 'rgba(243,226,184,0.85)';
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 0, -r - 10);
  ctx.restore();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  draw(game) {
    const ctx = this.ctx;
    const cam = game.cam;
    ctx.save();
    // Screen shake from cannon fire.
    if (game.cannons.shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * game.cannons.shake, (Math.random() - 0.5) * game.cannons.shake);
    }
    this.drawSea(ctx, game, cam);
    this.drawChart(ctx, game, cam);
    this.drawWorld(ctx, game, cam);
    this.drawShips(ctx, game, cam);
    this.drawShots(ctx, game, cam);
    ctx.restore();
    this.drawHUD(ctx, game);
    if (game.panelOpen) this.drawCrewPanel(ctx, game);
    if (game.banner && game.banner.t > 0) this.drawBanner(ctx, game);
    if (game.mode === 'title') this.drawTitle(ctx, game);
    if (game.mode === 'over') this.drawEnd(ctx, game, 'SUNK!', 'The Golden Corsair rests on the seabed.');
    if (game.mode === 'win') this.drawEnd(ctx, game, 'LEGEND OF THE TIDE!', 'Every treasure claimed — the sea sings your name.');
  }

  // ---- sea and chart ----

  drawSea(ctx, game, cam) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, PALETTE.seaShallow);
    g.addColorStop(1, PALETTE.seaDeep);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Swell: long travelling contour lines across the water.
    ctx.strokeStyle = 'rgba(191,232,221,0.20)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const baseY = ((i * 97 + game.time * 22) % (VIEW_H + 80)) - 40;
      ctx.beginPath();
      for (let x = -20; x <= VIEW_W + 20; x += 24) {
        const y = baseY + Math.sin(x * 0.012 + i * 1.7 + game.time * 0.9) * 9;
        if (x === -20) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // Sparkles where the sun catches the swell.
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 26; i++) {
      const sx = (i * 211 + game.time * 13) % VIEW_W;
      const sy = (i * 137 + Math.sin(game.time + i) * 20 + 600) % VIEW_H;
      ctx.fillRect(sx, sy, 3, 2);
    }
  }

  drawChart(ctx, game, cam) {
    // Chart grid over the whole sea, in world space.
    ctx.strokeStyle = 'rgba(243,226,184,0.10)';
    ctx.lineWidth = 1;
    const step = 200;
    ctx.beginPath();
    for (let x = step - (cam.x % step); x < VIEW_W; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, VIEW_H);
    }
    for (let y = step - (cam.y % step); y < VIEW_H; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(VIEW_W, y);
    }
    ctx.stroke();
    // Compass roses pinned to the chart.
    compassRose(ctx, 800 - cam.x, 600 - cam.y, 46, game.time);
    compassRose(ctx, 2400 - cam.x, 1800 - cam.y, 46, game.time);
    // Dashed gold route from the hero to the nearest unclaimed treasure.
    const next = game.world.treasures.find((t) => !t.found);
    if (next && game.mode !== 'title') {
      ctx.save();
      ctx.strokeStyle = 'rgba(242,193,78,0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(game.hero.x - cam.x, game.hero.y - cam.y);
      ctx.lineTo(next.x - cam.x, next.y - cam.y);
      ctx.stroke();
      ctx.restore();
      const d = Math.hypot(next.x - game.hero.x, next.y - game.hero.y);
      ctx.fillStyle = PALETTE.gold;
      ctx.font = HUD_FONT;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      // Below the ship, clear of the ship's name and the cannon arc.
      ctx.fillText(`X MARKS ${Math.round(d / 10)} LEAGUES`, game.hero.x - cam.x + 16, game.hero.y - cam.y + 64);
    }
  }

  // ---- world features ----

  drawWorld(ctx, game, cam) {
    const w = game.world;
    for (const isle of w.islands) this.drawIsland(ctx, isle, cam, game.time);
    for (const port of w.ports) this.drawPort(ctx, port, cam, game.time);
    for (const t of w.treasures) this.drawTreasure(ctx, t, cam, game.time);
    this.drawStorm(ctx, w.storm, cam, game.time);
    this.drawWhirlpool(ctx, w.whirlpool, cam, game.time);
    for (const b of w.barrels) {
      const bx = b.x - cam.x;
      const by = b.y - cam.y + Math.sin(game.time * 2 + b.bob) * 3;
      if (bx < -40 || bx > VIEW_W + 40 || by < -40 || by > VIEW_H + 40) continue;
      ctx.fillStyle = '#8a5a24';
      ctx.beginPath();
      ctx.arc(bx, by, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 11px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', bx, by);
    }
  }

  drawIsland(ctx, isle, cam, time) {
    const x = isle.x - cam.x;
    const y = isle.y - cam.y;
    if (x < -220 || x > VIEW_W + 220 || y < -180 || y > VIEW_H + 180) return;
    // Sand ring and green heart.
    ctx.fillStyle = PALETTE.sand;
    ctx.beginPath();
    ctx.ellipse(x, y, isle.rx, isle.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f9e5f';
    ctx.beginPath();
    ctx.ellipse(x, y, isle.rx * 0.72, isle.ry * 0.66, 0, 0, Math.PI * 2);
    ctx.fill();
    // Palm trees.
    for (const p of isle.palms) {
      const px = x + p.dx;
      const py = y + p.dy;
      ctx.strokeStyle = '#6b4a22';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + p.lean * 14, py - 16 * p.s);
      ctx.stroke();
      ctx.fillStyle = PALETTE.palm;
      for (let f = 0; f < 5; f++) {
        const a = (f / 5) * Math.PI * 2 + p.lean;
        ctx.beginPath();
        ctx.ellipse(px + p.lean * 14 + Math.cos(a) * 9, py - 16 * p.s + Math.sin(a) * 6, 11, 4, a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Name on the chart.
    ctx.fillStyle = 'rgba(43,29,8,0.85)';
    ctx.font = 'italic bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(isle.name, x, y + isle.ry + 18);
  }

  drawPort(ctx, port, cam, time) {
    const x = port.x - cam.x;
    const y = port.y - cam.y;
    if (x < -160 || x > VIEW_W + 160 || y < -140 || y > VIEW_H + 140) return;
    // Wooden dock reaching into the water.
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(x - 70, y - 14, 140, 28);
    ctx.strokeStyle = '#5a3a1e';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 70, y - 14, 140, 28);
    // Little harbour town on the shore.
    for (let i = 0; i < 3; i++) {
      const bx = x - 48 + i * 48;
      ctx.fillStyle = '#f3e2b8';
      ctx.fillRect(bx - 16, y - 52, 32, 40);
      ctx.fillStyle = '#c0392b';
      ctx.beginPath();
      ctx.moveTo(bx - 19, y - 52);
      ctx.lineTo(bx, y - 68);
      ctx.lineTo(bx + 19, y - 52);
      ctx.closePath();
      ctx.fill();
    }
    // Port flag.
    ctx.strokeStyle = '#2b1d08';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 52, y - 68);
    ctx.lineTo(x + 52, y - 96);
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(x + 52, y - 96);
    ctx.lineTo(x + 76, y - 89);
    ctx.lineTo(x + 52, y - 82);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(port.name.toUpperCase(), x, y + 44);
    ctx.font = SMALL_FONT;
    ctx.fillStyle = 'rgba(243,226,184,0.9)';
    ctx.fillText('SELL CARGO • REPAIR', x, y + 60);
  }

  drawTreasure(ctx, t, cam, time) {
    const x = t.x - cam.x;
    const y = t.y - cam.y;
    if (x < -80 || x > VIEW_W + 80 || y < -80 || y > VIEW_H + 80) return;
    if (t.found) {
      ctx.fillStyle = '#5a3a1e';
      ctx.beginPath();
      ctx.ellipse(x, y, 20, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 12px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('DUG UP', x, y - 22);
      return;
    }
    const pulse = 1 + Math.sin(time * 3) * 0.12;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);
    ctx.strokeStyle = 'rgba(242,193,78,0.35)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-16, -16);
    ctx.lineTo(16, 16);
    ctx.moveTo(16, -16);
    ctx.lineTo(-16, 16);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('TREASURE', x, y - 40);
  }

  drawStorm(ctx, storm, cam, time) {
    const x = storm.x - cam.x;
    const y = storm.y - cam.y;
    if (x < -260 || x > VIEW_W + 260 || y < -260 || y > VIEW_H + 260) return;
    ctx.fillStyle = 'rgba(58,74,90,0.55)';
    ctx.beginPath();
    ctx.arc(x, y, storm.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(191,232,221,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + time * 0.6;
      const r0 = storm.r * 0.3;
      const r1 = storm.r * 0.95;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
      ctx.lineTo(x + Math.cos(a + 0.5) * r1, y + Math.sin(a + 0.5) * r1);
      ctx.stroke();
    }
    ctx.fillStyle = '#dfe9f2';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('STORM', x, y - storm.r - 8);
  }

  drawWhirlpool(ctx, wp, cam, time) {
    const x = wp.x - cam.x;
    const y = wp.y - cam.y;
    if (x < -200 || x > VIEW_W + 200 || y < -200 || y > VIEW_H + 200) return;
    ctx.strokeStyle = 'rgba(191,232,221,0.65)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const r = wp.r * (0.35 + i * 0.3);
      ctx.beginPath();
      ctx.arc(x, y, r, time * wp.spin + i, time * wp.spin + i + Math.PI * 1.4);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(10,77,102,0.8)';
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- ships ----

  drawShips(ctx, game, cam) {
    for (const e of game.enemies) this.drawShip(ctx, e, cam, game.time, false);
    this.drawShip(ctx, game.hero, cam, game.time, true);
  }

  drawShip(ctx, ship, cam, time, isHero) {
    const x = ship.x - cam.x;
    const y = ship.y - cam.y;
    if (x < -140 || x > VIEW_W + 140 || y < -140 || y > VIEW_H + 140) return;
    const scale = isHero ? 1.5 : 1;
    // Wake foam trailing the stern.
    ctx.fillStyle = 'rgba(191,232,221,0.5)';
    for (let i = 1; i <= 4; i++) {
      const wx = x - Math.cos(ship.heading) * i * 26;
      const wy = y - Math.sin(ship.heading) * i * 26;
      ctx.beginPath();
      ctx.ellipse(wx, wy, 16 - i * 2.5, 5, ship.heading, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(x, y);
    if (ship.sunk) {
      const sink = Math.min(1, ship.sinkT / 2.5);
      ctx.rotate(ship.heading + sink * 0.5);
      ctx.globalAlpha = 1 - sink * 0.7;
      ctx.translate(0, sink * 26);
    } else {
      ctx.rotate(ship.heading + ship.heel * 0.4);
    }
    ctx.scale(scale, scale);
    // Hull: a long golden-trimmed shape, bow to starboard (+x).
    const hullColor = ship.kind === 'hero' ? PALETTE.hull : ship.kind === 'raider' ? '#7a2a1e' : PALETTE.enemyHull;
    ctx.fillStyle = hullColor;
    ctx.beginPath();
    ctx.moveTo(36, 0);
    ctx.quadraticCurveTo(18, 13, -18, 12);
    ctx.quadraticCurveTo(-34, 10, -36, 0);
    ctx.quadraticCurveTo(-34, -10, -18, -12);
    ctx.quadraticCurveTo(18, -13, 36, 0);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = ship.kind === 'hero' ? PALETTE.gold : 'rgba(243,226,184,0.7)';
    ctx.stroke();
    // Deck plank line and cargo crates on deck.
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-28, 0);
    ctx.lineTo(28, 0);
    ctx.stroke();
    ctx.fillStyle = '#8a5a24';
    ctx.fillRect(-14, -7, 10, 7);
    ctx.fillRect(-2, 3, 10, 7);
    // Masts.
    ctx.strokeStyle = '#3c2612';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(12, -11);
    ctx.lineTo(12, 11);
    ctx.moveTo(-16, -10);
    ctx.lineTo(-16, 10);
    ctx.stroke();
    // The sail: a broad billowing triangle, gold for the hero, red or pale
    // for the enemy sails, so every ship reads by silhouette alone.
    const sailColor = ship.kind === 'hero' ? PALETTE.sailGold : ship.kind === 'raider' ? PALETTE.sailRed : PALETTE.sailNavy;
    const billow = 8 + Math.sin(time * 1.3 + ship.x * 0.01) * 2;
    ctx.fillStyle = sailColor;
    ctx.beginPath();
    ctx.moveTo(12, -11);
    ctx.quadraticCurveTo(2, -26 - billow, -16, -10);
    ctx.lineTo(-16, 10);
    ctx.quadraticCurveTo(2, 26 + billow, 12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(43,29,8,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Skull-and-bones on the hero sail, cross on the frigate's.
    if (ship.kind === 'hero' || ship.kind === 'raider') {
      ctx.fillStyle = '#fff8e6';
      ctx.beginPath();
      ctx.arc(-2, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2b1d08';
      ctx.beginPath();
      ctx.arc(-3.5, -0.5, 1.1, 0, Math.PI * 2);
      ctx.arc(-0.5, -0.5, 1.1, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#1c2733';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(4, 0);
      ctx.moveTo(-2, -6);
      ctx.lineTo(-2, 6);
      ctx.stroke();
    }
    // Stern flag.
    ctx.strokeStyle = '#2b1d08';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-34, 0);
    ctx.lineTo(-34, -18);
    ctx.stroke();
    ctx.fillStyle = ship.kind === 'frigate' ? '#274b7a' : '#11141b';
    ctx.beginPath();
    ctx.moveTo(-34, -18);
    ctx.lineTo(-20, -14);
    ctx.lineTo(-34, -10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Enemy name and hull bar above the sail.
    if (!isHero && !ship.sunk) {
      ctx.fillStyle = 'rgba(10,20,28,0.75)';
      roundRect(ctx, x - 52, y - 66, 104, 30, 5);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ship.name.toUpperCase(), x, y - 54);
      ctx.fillStyle = '#3a1010';
      ctx.fillRect(x - 44, y - 48, 88, 7);
      ctx.fillStyle = ship.hull > ship.maxHull * 0.4 ? '#e74c3c' : '#ff8c00';
      ctx.fillRect(x - 44, y - 48, 88 * (ship.hull / ship.maxHull), 7);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 44, y - 48, 88, 7);
    }
    if (isHero) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 13px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('GOLDEN CORSAIR', x, y - 62);
    }
  }

  // ---- cannon arc, balls, particles ----

  drawShots(ctx, game, cam) {
    const hero = game.hero;
    // The cannon arc, drawn on the water whenever the guns are in play.
    if (game.mode === 'play' && !hero.sunk) {
      const arc = arcFor(hero, game.aimAngle);
      const ax = arc.x - cam.x;
      const ay = arc.y - cam.y;
      ctx.save();
      ctx.fillStyle = PALETTE.arc;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.arc(ax, ay, arc.range, arc.angle - arc.spread / 2, arc.angle + arc.spread / 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = PALETTE.arcEdge;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.arc(ax, ay, arc.range, arc.angle - arc.spread / 2, arc.angle + arc.spread / 2);
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);
      // Range label rides inside the wedge, clear of ships at the arc's tip.
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 11px Verdana, sans-serif';
      ctx.textAlign = 'center';
      const midX = ax + Math.cos(arc.angle) * (arc.range * 0.55);
      const midY = ay + Math.sin(arc.angle) * (arc.range * 0.55) - 16;
      ctx.fillText('CANNON RANGE', midX, midY);
      ctx.restore();
      // Gold reticle where the mouse aims.
      const mx = game.mouse.sx;
      const my = game.mouse.sy;
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, my, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(mx - 18, my);
      ctx.lineTo(mx - 7, my);
      ctx.moveTo(mx + 7, my);
      ctx.lineTo(mx + 18, my);
      ctx.moveTo(mx, my - 18);
      ctx.lineTo(mx, my - 7);
      ctx.moveTo(mx, my + 7);
      ctx.lineTo(mx, my + 18);
      ctx.stroke();
    }
    // Cannonballs in flight.
    for (const b of game.cannons.balls) {
      const bx = b.x - cam.x;
      const by = b.y - cam.y;
      ctx.fillStyle = '#14100c';
      ctx.beginPath();
      ctx.arc(bx, by, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.arc(bx - 1.5, by - 1.5, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Smoke, splashes and gold.
    for (const p of game.cannons.particles) {
      const px = p.x - cam.x;
      const py = p.y - cam.y;
      const a = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'smoke') {
        ctx.fillStyle = `rgba(220,220,215,${0.55 * a})`;
        ctx.beginPath();
        ctx.arc(px, py, 6 + (1 - a) * 14, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'splash') {
        ctx.strokeStyle = `rgba(255,255,255,${a})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, 4 + (1 - a) * 10, Math.PI, 0);
        ctx.stroke();
      } else if (p.kind === 'gold') {
        ctx.fillStyle = `rgba(242,193,78,${a})`;
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255,255,255,${a})`;
        ctx.fillRect(px - 1, py - 1, 2, 2);
      }
    }
  }

  // ---- HUD ----

  drawHUD(ctx, game) {
    const hero = game.hero;
    const t = tradeoffs(game.crew, game.cargo);
    // Top bar.
    parchment(ctx, 12, 10, VIEW_W - 24, 52);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = HUD_FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    // Gold.
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(34, 36, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.goldDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(`GOLD ${game.gold}`, 50, 41);
    // Cannonballs.
    ctx.fillStyle = '#14100c';
    ctx.beginPath();
    ctx.arc(196, 36, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(`BALLS ${game.ammo}`, 210, 41);
    // Hull bar.
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText('HULL', 330, 41);
    ctx.fillStyle = '#3a1010';
    ctx.fillRect(388, 26, 150, 18);
    ctx.fillStyle = hero.hull > 40 ? '#2e9e5b' : '#e74c3c';
    ctx.fillRect(388, 26, 150 * Math.max(0, hero.hull / hero.maxHull), 18);
    ctx.strokeStyle = PALETTE.goldDark;
    ctx.lineWidth = 1;
    ctx.strokeRect(388, 26, 150, 18);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(`${Math.round(hero.hull)}`, 546, 41);
    // Title in the middle.
    ctx.textAlign = 'center';
    ctx.font = HEADING_FONT;
    ctx.fillStyle = PALETTE.goldDark;
    ctx.fillText('AURUM TIDE', VIEW_W / 2, 42);
    // Wind, right side.
    const w = game.wind;
    const wv = w.vector();
    ctx.textAlign = 'right';
    ctx.font = HUD_FONT;
    ctx.fillStyle = PALETTE.ink;
    const wx = VIEW_W - 163;
    ctx.save();
    ctx.translate(wx, 36);
    ctx.rotate(Math.atan2(wv.y, wv.x));
    ctx.fillStyle = '#1c5f7a';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, -6);
    ctx.lineTo(-8, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillText(`WIND ${w.fromPoint()} ${w.knots()} kt`, VIEW_W - 185, 41);
    // Score, far right.
    ctx.fillText(`SCORE ${game.score}`, VIEW_W - 24, 41);
    // Bottom-left: crew and cargo at a glance.
    parchment(ctx, 12, VIEW_H - 58, 330, 46);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = PANEL_FONT;
    ctx.textAlign = 'left';
    ctx.fillText(`CREW ${game.crew.length}  •  CARGO ${t.weight} lb`, 24, VIEW_H - 40);
    ctx.fillStyle = '#6b4a22';
    ctx.font = SMALL_FONT;
    ctx.fillText(`Speed ${Math.round(-t.speedPenalty * 100)}%  •  Reload ${t.reloadSeconds.toFixed(1)}s  •  Press C for crew`, 24, VIEW_H - 22);
    // Bottom-right: objective and a little compass.
    parchment(ctx, VIEW_W - 342, VIEW_H - 58, 330, 46);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = PANEL_FONT;
    ctx.textAlign = 'left';
    ctx.fillText(game.objective, VIEW_W - 330, VIEW_H - 40);
    ctx.fillStyle = '#6b4a22';
    ctx.font = SMALL_FONT;
    const speedKn = Math.round(hero.speed * 0.055);
    ctx.fillText(`SAIL ${speedKn} kt  •  ${game.enemies.filter((e) => !e.sunk).length} ENEMY SAILS`, VIEW_W - 330, VIEW_H - 22);
    // Mini compass, bottom-right corner above the bar.
    const cx = VIEW_W - 52;
    const cy = VIEW_H - 96;
    ctx.fillStyle = 'rgba(243,226,184,0.9)';
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.goldDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(game.wind.angle);
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-8, -5);
    ctx.lineTo(-8, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = 'bold 10px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', cx, cy - 30);
  }

  // ---- crew & cargo panel ----

  drawCrewPanel(ctx, game) {
    const t = tradeoffs(game.crew, game.cargo);
    const x = VIEW_W - 400;
    const y = 70;
    const w = 388;
    const h = 580;
    ctx.fillStyle = 'rgba(6,42,56,0.45)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    parchment(ctx, x, y, w, h);
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'left';
    ctx.font = HEADING_FONT;
    ctx.fillText('CREW & CARGO', x + 18, y + 34);
    ctx.font = SMALL_FONT;
    ctx.fillStyle = '#6b4a22';
    ctx.fillText('The Golden Corsair — twelve souls, one hold', x + 18, y + 54);
    // Crew roster.
    let cy = y + 78;
    ctx.font = PANEL_FONT;
    for (const c of game.crew) {
      const moodColor = c.mood === 'Cheery' || c.mood === 'Singing' ? '#2e9e5b' : c.mood === 'Grumbling' ? '#c0392b' : '#8a6d2f';
      ctx.fillStyle = moodColor;
      ctx.beginPath();
      ctx.arc(x + 26, cy - 5, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.ink;
      ctx.fillText(c.name, x + 38, cy);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#6b4a22';
      ctx.fillText(`${c.role} • ${c.mood}`, x + w - 18, cy);
      ctx.textAlign = 'left';
      cy += 20;
    }
    // Cargo hold.
    cy += 6;
    ctx.strokeStyle = PALETTE.goldDark;
    ctx.beginPath();
    ctx.moveTo(x + 18, cy);
    ctx.lineTo(x + w - 18, cy);
    ctx.stroke();
    cy += 24;
    ctx.font = HEADING_FONT;
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText('CARGO HOLD', x + 18, cy);
    cy += 24;
    ctx.font = PANEL_FONT;
    for (const key of Object.keys(game.cargo)) {
      if (key === 'weight' || key === 'value') continue;
      const n = game.cargo[key];
      if (n <= 0) continue;
      ctx.fillStyle = PALETTE.ink;
      ctx.fillText(`${key.toUpperCase()}`, x + 38, cy);
      ctx.textAlign = 'right';
      ctx.fillText(`× ${n}  •  ${n * CARGO_TYPES[key].weight} lb`, x + w - 18, cy);
      ctx.textAlign = 'left';
      cy += 20;
    }
    // The tradeoff, spelled out in numbers.
    cy += 6;
    ctx.strokeStyle = PALETTE.goldDark;
    ctx.beginPath();
    ctx.moveTo(x + 18, cy);
    ctx.lineTo(x + w - 18, cy);
    ctx.stroke();
    cy += 24;
    ctx.font = HEADING_FONT;
    ctx.fillText('THE TRADEOFF', x + 18, cy);
    cy += 24;
    ctx.font = PANEL_FONT;
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(`Cargo ${t.weight} lb — speed ${Math.round(-t.speedPenalty * 100)}%`, x + 18, cy);
    cy += 20;
    ctx.fillText(`${t.gunners} gunners — reload ${t.reloadSeconds.toFixed(1)}s`, x + 18, cy);
    cy += 20;
    ctx.fillText(`${t.sailors} sailors — turn +${Math.round(t.turnBonus * 100)}%`, x + 18, cy);
    cy += 18;
    ctx.fillStyle = '#6b4a22';
    ctx.font = SMALL_FONT;
    ctx.fillText('Sell cargo at Port Royal or Tortuga. C closes.', x + 18, cy);
  }

  // ---- banners, title, endings ----

  drawBanner(ctx, game) {
    const b = game.banner;
    const a = Math.min(1, b.t);
    ctx.save();
    ctx.globalAlpha = a;
    parchment(ctx, VIEW_W / 2 - 260, 78, 520, 64);
    ctx.fillStyle = PALETTE.goldDark;
    ctx.font = HEADING_FONT;
    ctx.textAlign = 'center';
    ctx.fillText(b.text, VIEW_W / 2, 106);
    ctx.font = PANEL_FONT;
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(b.sub, VIEW_W / 2, 130);
    ctx.restore();
  }

  drawTitle(ctx, game) {
    ctx.fillStyle = 'rgba(6,42,56,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = TITLE_FONT;
    ctx.fillText('AURUM TIDE', VIEW_W / 2, 250);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = 'italic bold 28px Georgia, serif';
    ctx.fillText('— The Golden Corsair —', VIEW_W / 2, 292);
    ctx.fillStyle = '#fff';
    ctx.font = '18px Verdana, sans-serif';
    ctx.fillText('Sail the charted sea. Outrun the storm. Sink the red raider.', VIEW_W / 2, 340);
    ctx.fillText('Dig up the treasure X and sell your cargo at port.', VIEW_W / 2, 368);
    parchment(ctx, VIEW_W / 2 - 330, 410, 660, 132);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = PANEL_FONT;
    ctx.fillText('A / D or ← →  steer      W / S  trim the sails', VIEW_W / 2, 446);
    ctx.fillText('MOUSE  aim the cannons      CLICK / SPACE  fire broadside', VIEW_W / 2, 474);
    ctx.fillText('C  crew & cargo      R  restart      Dock at a port to sell', VIEW_W / 2, 502);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 22px Georgia, serif';
    const blink = 0.6 + Math.sin(game.time * 4) * 0.4;
    ctx.globalAlpha = blink;
    ctx.fillText('PRESS ENTER OR CLICK TO SET SAIL', VIEW_W / 2, 600);
    ctx.globalAlpha = 1;
  }

  drawEnd(ctx, game, title, sub) {
    ctx.fillStyle = 'rgba(6,20,28,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = TITLE_FONT;
    ctx.fillText(title, VIEW_W / 2, 300);
    ctx.fillStyle = '#fff';
    ctx.font = '20px Verdana, sans-serif';
    ctx.fillText(sub, VIEW_W / 2, 344);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = HEADING_FONT;
    ctx.fillText(`FINAL SCORE ${game.score}   •   GOLD ${game.gold}   •   SHIPS SUNK ${game.stats.sunk}`, VIEW_W / 2, 400);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText('PRESS R TO SAIL AGAIN', VIEW_W / 2, 470);
  }
}

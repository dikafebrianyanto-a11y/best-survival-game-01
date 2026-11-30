// Drawing only: the world's state and the current screen in, pixels out. The
// camera follows the survivor across a 2400x1600 clearing and paints a
// 1280x720 view of it, scaled to fit the window. Night is a dark overlay
// with holes punched out around every light — the survivor, each campfire —
// so the dark itself becomes the game's main threat. Flat shapes, canvas
// text for the HUD and the panels.

import { BUILD, FONT, PALETTE, PLAYER, STOCK, VIEW, WORLD } from './config.js';
import { daylight, isNight } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;
const PANEL = { width: 640, top: 150, line: 32, bottom: 76 };

/** Deterministic speckle from a position, for rocks and ground patches. */
function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const overlay = document.createElement('canvas');
  overlay.width = VIEW.width;
  overlay.height = VIEW.height;
  const octx = overlay.getContext('2d');
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `600 ${size}px ${FONT}`);
    ctx.font = fonts.get(size);
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = baseline || 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function bar(x, y, w, h, frac, fill, label) {
    rr(ctx, x, y, w, h, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fill();
    if (frac > 0) {
      rr(ctx, x + 2, y + 2, (w - 4) * Math.max(0, Math.min(1, frac)), h - 4, 4);
      ctx.fillStyle = fill;
      ctx.fill();
    }
    // The label sits inside the bar, so it never collides with the next row.
    text(label, x + 8, y + h / 2 + 1, 11, '#ffffff', 'left', 'middle');
  }

  function camera(state) {
    // A staged scene may frame a place instead of the survivor.
    const focus = state.cameraFocus || state.player;
    return {
      x: Math.max(0, Math.min(WORLD.width - VIEW.width, focus.x - VIEW.width / 2)),
      y: Math.max(0, Math.min(WORLD.height - VIEW.height, focus.y - VIEW.height / 2)),
    };
  }

  function drawGround(state, cam) {
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(cam.x, cam.y, VIEW.width, VIEW.height);
    // Mown patches of lighter and darker grass, fixed to the world.
    for (let gx = 0; gx < 12; gx += 1) {
      for (let gy = 0; gy < 8; gy += 1) {
        const px = gx * 200 + hash(gx, gy) * 120;
        const py = gy * 200 + hash(gy, gx) * 120;
        ctx.fillStyle = hash(gx * 3, gy * 7) < 0.5 ? PALETTE.grassLight : PALETTE.grassDark;
        ctx.globalAlpha = 0.5;
        circle(ctx, px, py, 60 + hash(gx, gy * 3) * 70);
      }
    }
    ctx.globalAlpha = 1;
    for (const d of state.decor) {
      if (d.kind === 'tuft') {
        ctx.strokeStyle = PALETTE.grassDark;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(d.x - 5 * d.s, d.y);
        ctx.lineTo(d.x - 7 * d.s, d.y - 10 * d.s);
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x, d.y - 12 * d.s);
        ctx.moveTo(d.x + 5 * d.s, d.y);
        ctx.lineTo(d.x + 7 * d.s, d.y - 10 * d.s);
        ctx.stroke();
      } else if (d.kind === 'flower') {
        ctx.fillStyle = PALETTE.flower;
        circle(ctx, d.x, d.y, 3.4 * d.s);
        ctx.fillStyle = '#f2e39a';
        circle(ctx, d.x, d.y, 1.6 * d.s);
      } else {
        ctx.fillStyle = PALETTE.rockDark;
        circle(ctx, d.x, d.y, 3 * d.s);
      }
    }
    // The pond, ringed with sand.
    const p = STOCK.pond;
    ctx.fillStyle = PALETTE.sand;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx + 16, p.ry + 14, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.pond;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.pondDeep;
    ctx.beginPath();
    ctx.ellipse(p.x - 30, p.y + 10, p.rx * 0.62, p.ry * 0.55, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.ellipse(p.x - 60 + i * 55, p.y - 20 + i * 28, 34 - i * 7, 10 - i * 2, 0, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
  }

  function drawTree(r, now) {
    const sway = Math.sin(now * 0.9 + r.x * 0.01) * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(r.x + 4, r.y + 16, 24, 8, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.treeTrunk;
    ctx.fillRect(r.x - 5, r.y - 8, 10, 26);
    ctx.fillStyle = PALETTE.treeLeaf;
    circle(ctx, r.x + sway, r.y - 22, 26);
    circle(ctx, r.x - 16 + sway, r.y - 8, 18);
    circle(ctx, r.x + 16 + sway, r.y - 8, 18);
    ctx.fillStyle = PALETTE.treeLeafLight;
    circle(ctx, r.x - 6 + sway, r.y - 30, 15);
    circle(ctx, r.x + 10 + sway, r.y - 16, 11);
    if (r.hp < r.maxHp) {
      // Chopped trees show the cuts.
      ctx.strokeStyle = '#e8d8b0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(r.x - 8, r.y + 4);
      ctx.lineTo(r.x + 8, r.y + 4);
      ctx.stroke();
    }
  }

  function drawRock(r) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(r.x + 3, r.y + 12, 22, 7, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.moveTo(r.x - 20, r.y + 10);
    ctx.lineTo(r.x - 14, r.y - 14);
    ctx.lineTo(r.x + 4, r.y - 20);
    ctx.lineTo(r.x + 20, r.y - 6);
    ctx.lineTo(r.x + 16, r.y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.moveTo(r.x - 6, r.y - 16);
    ctx.lineTo(r.x + 4, r.y - 20);
    ctx.lineTo(r.x + 20, r.y - 6);
    ctx.lineTo(r.x + 6, r.y - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a9a9b2';
    circle(ctx, r.x - 8, r.y - 8, 3);
    circle(ctx, r.x + 8, r.y - 12, 2);
  }

  function drawBush(r) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(r.x + 3, r.y + 10, 20, 6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.bush;
    circle(ctx, r.x - 10, r.y, 13);
    circle(ctx, r.x + 10, r.y, 13);
    circle(ctx, r.x, r.y - 8, 15);
    if (r.charges > 0) {
      ctx.fillStyle = PALETTE.berry;
      const n = r.charges * 2 + 1;
      for (let i = 0; i < n; i += 1) {
        const a = hash(r.x, i * 17) * TAU;
        circle(ctx, r.x + Math.cos(a) * 11, r.y - 4 + Math.sin(a) * 8, 3);
      }
    }
  }

  function drawCampfire(s, now) {
    const flick = 1 + Math.sin(now * 9 + s.x) * 0.12 + Math.sin(now * 13.7 + s.y) * 0.08;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 10, 26, 9, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU;
      circle(ctx, s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 12, 5);
    }
    ctx.strokeStyle = '#5a3a1e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x - 12, s.y + 4);
    ctx.lineTo(s.x + 12, s.y - 4);
    ctx.moveTo(s.x + 12, s.y + 4);
    ctx.lineTo(s.x - 12, s.y - 4);
    ctx.stroke();
    // Warm glow under the flame.
    const glow = ctx.createRadialGradient(s.x, s.y, 4, s.x, s.y, 64 * flick);
    glow.addColorStop(0, 'rgba(255, 160, 50, 0.5)');
    glow.addColorStop(1, 'rgba(255, 160, 50, 0)');
    ctx.fillStyle = glow;
    circle(ctx, s.x, s.y, 64 * flick);
    ctx.fillStyle = PALETTE.fireEdge;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 30 * flick);
    ctx.quadraticCurveTo(s.x + 13, s.y - 8, s.x, s.y + 4);
    ctx.quadraticCurveTo(s.x - 13, s.y - 8, s.x, s.y - 30 * flick);
    ctx.fill();
    ctx.fillStyle = PALETTE.fireMid;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 21 * flick);
    ctx.quadraticCurveTo(s.x + 9, s.y - 6, s.x, s.y + 4);
    ctx.quadraticCurveTo(s.x - 9, s.y - 6, s.x, s.y - 21 * flick);
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    circle(ctx, s.x, s.y - 2, 5 * flick);
  }

  function drawWall(s) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(s.x - 24, s.y + 8, 48, 6);
    ctx.fillStyle = PALETTE.wallWoodDark;
    ctx.fillRect(s.x - 26, s.y - 18, 52, 8);
    ctx.fillStyle = PALETTE.wallWood;
    for (let i = -2; i <= 2; i += 1) {
      const px = s.x + i * 10;
      ctx.beginPath();
      ctx.moveTo(px - 4, s.y + 12);
      ctx.lineTo(px - 4, s.y - 16);
      ctx.lineTo(px, s.y - 22);
      ctx.lineTo(px + 4, s.y - 16);
      ctx.lineTo(px + 4, s.y + 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.wallWoodDark;
    ctx.fillRect(s.x - 26, s.y + 2, 52, 5);
  }

  function drawTent(s) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 12, 30, 8, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.tentCloth;
    ctx.beginPath();
    ctx.moveTo(s.x - 30, s.y + 12);
    ctx.lineTo(s.x, s.y - 30);
    ctx.lineTo(s.x + 30, s.y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.tentClothDark;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 30);
    ctx.lineTo(s.x + 30, s.y + 12);
    ctx.lineTo(s.x, s.y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#241a12';
    ctx.beginPath();
    ctx.moveTo(s.x - 9, s.y + 12);
    ctx.lineTo(s.x, s.y - 8);
    ctx.lineTo(s.x + 9, s.y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 34);
    ctx.lineTo(s.x, s.y + 14);
    ctx.stroke();
  }

  function drawPlayer(p, now) {
    const bob = p.moving ? Math.sin(p.walkPhase) * 2 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 14, 15, 5, 0, 0, TAU);
    ctx.fill();
    // Blink while invulnerable after a bite.
    if (p.invuln > 0 && Math.floor(p.invuln * 10) % 2 === 0) return;
    const dx = Math.cos(p.dir);
    const dy = Math.sin(p.dir);
    // Legs, stepping with the walk.
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(p.x - 8 + bob, p.y + 6, 6, 10);
    ctx.fillRect(p.x + 2 - bob, p.y + 6, 6, 10);
    // Body and head.
    ctx.fillStyle = PALETTE.playerTunic;
    circle(ctx, p.x, p.y + bob * 0.4, 15);
    ctx.fillStyle = PALETTE.playerSkin;
    circle(ctx, p.x + dx * 3, p.y - 14 + dy * 3 + bob * 0.4, 9);
    ctx.fillStyle = PALETTE.playerHair;
    ctx.beginPath();
    ctx.arc(p.x + dx * 3, p.y - 15 + dy * 3 + bob * 0.4, 9, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();
    // The axe, mid-swing when attacking.
    const ax = p.x + dx * 20;
    const ay = p.y + dy * 20 + bob * 0.4;
    ctx.save();
    ctx.translate(ax, ay);
    if (p.swing > 0) {
      const sweep = (1 - p.swing) * 2.2 - 0.6;
      ctx.rotate(p.dir + sweep);
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = '#e8e8e8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 26, -0.9, 0.9);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else {
      ctx.rotate(p.dir + 0.7);
    }
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -18);
    ctx.stroke();
    ctx.fillStyle = '#c9ccd4';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(10, -14);
    ctx.lineTo(10, -8);
    ctx.lineTo(0, -10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawWolf(w, now, night) {
    const bob = Math.sin(now * 8 + w.x * 0.05) * 1.5;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(w.x, w.y + 12, 16, 5, 0, 0, TAU);
    ctx.fill();
    const ang = Math.atan2(statePlayerY - w.y, statePlayerX - w.x);
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    // Tail, body, head, ears.
    ctx.strokeStyle = PALETTE.wolfDark;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(w.x - dx * 16, w.y - dy * 16);
    ctx.lineTo(w.x - dx * 26, w.y - dy * 26 + bob);
    ctx.stroke();
    ctx.fillStyle = PALETTE.wolf;
    ctx.beginPath();
    ctx.ellipse(w.x, w.y + bob * 0.3, 19, 12, ang, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.wolfDark;
    ctx.beginPath();
    ctx.moveTo(w.x + dx * 12 - dy * 7, w.y + dy * 12 + dx * 7);
    ctx.lineTo(w.x + dx * 20 - dy * 4, w.y + dy * 20 + dx * 4);
    ctx.lineTo(w.x + dx * 12 + dy * 3, w.y + dy * 12 - dx * 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.wolf;
    circle(ctx, w.x + dx * 16, w.y + dy * 16 + bob * 0.3, 10);
    ctx.fillStyle = PALETTE.wolfDark;
    ctx.beginPath();
    ctx.moveTo(w.x + dx * 14 - dy * 6, w.y + dy * 14 + dx * 6 - 8);
    ctx.lineTo(w.x + dx * 18 - dy * 2, w.y + dy * 18 + dx * 2 - 12);
    ctx.lineTo(w.x + dx * 20 + dy * 2, w.y + dy * 20 - dx * 2 - 7);
    ctx.closePath();
    ctx.fill();
    // Eyes: red, and they glow after dark.
    ctx.fillStyle = PALETTE.wolfEye;
    circle(ctx, w.x + dx * 20 - dy * 4, w.y + dy * 20 + dx * 4, night ? 2.6 : 2);
    circle(ctx, w.x + dx * 20 + dy * 4, w.y + dy * 20 - dx * 4, night ? 2.6 : 2);
    if (w.hp < w.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(w.x - 16, w.y - 26, 32, 5);
      ctx.fillStyle = PALETTE.hpLow;
      ctx.fillRect(w.x - 15, w.y - 25, 30 * (w.hp / w.maxHp), 3);
    }
  }

  // The player position the wolves look at; set once per frame.
  let statePlayerX = 0;
  let statePlayerY = 0;

  function drawNight(state, cam, now) {
    const light = 1 - daylight(state);
    if (light <= 0.02) return;
    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.globalCompositeOperation = 'source-over';
    octx.clearRect(0, 0, VIEW.width, VIEW.height);
    octx.fillStyle = PALETTE.night;
    octx.globalAlpha = Math.min(0.86, light * 0.9);
    octx.fillRect(0, 0, VIEW.width, VIEW.height);
    octx.globalAlpha = 1;
    octx.globalCompositeOperation = 'destination-out';
    const punch = (x, y, r) => {
      const g = octx.createRadialGradient(x - cam.x, y - cam.y, r * 0.25, x - cam.x, y - cam.y, r);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.75, 'rgba(255,255,255,0.85)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      octx.fillStyle = g;
      octx.beginPath();
      octx.arc(x - cam.x, y - cam.y, r, 0, TAU);
      octx.fill();
    };
    const p = state.player;
    punch(p.x, p.y, 120);
    for (const s of state.structures) {
      if (s.kind === 'campfire') punch(s.x, s.y, 225);
      else if (s.kind === 'tent') punch(s.x, s.y, 70);
    }
    octx.globalCompositeOperation = 'source-over';
    ctx.drawImage(overlay, 0, 0, VIEW.width, VIEW.height);
    // Fireflies drift through the dark.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of state.fireflies) {
      const a = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(now * f.speed + f.phase));
      ctx.fillStyle = `rgba(190, 255, 120, ${a * light})`;
      circle(ctx, f.x + Math.sin(now * 0.4 + f.phase) * 14, f.y + Math.cos(now * 0.33 + f.phase) * 10, 2.2);
    }
    ctx.restore();
  }

  function drawHud(state, best, now) {
    const p = state.player;
    const night = isNight(state);
    ctx.save();
    // Top-left vitals.
    rr(ctx, 16, 14, 250, 76, 10);
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fill();
    bar(28, 26, 190, 14, p.hp / 100, p.hp > 30 ? PALETTE.hpGood : PALETTE.hpLow, `HP ${Math.ceil(p.hp)}`);
    bar(28, 52, 190, 14, p.hunger / 100, PALETTE.hunger, `HUNGER ${Math.ceil(p.hunger)}`);
    // Top-centre day dial.
    const cx = VIEW.width / 2;
    rr(ctx, cx - 110, 14, 220, 64, 10);
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fill();
    text(`DAY ${state.day}`, cx, 34, 18, PALETTE.hudText, 'center', 'top');
    const dial = state.time / 180;
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, 58, 11, 0, TAU);
    ctx.stroke();
    const sunA = -Math.PI / 2 + dial * TAU;
    const sx = cx + Math.cos(sunA) * 11;
    const sy = 58 + Math.sin(sunA) * 11;
    ctx.fillStyle = night ? '#d8d8e8' : '#ffd23e';
    circle(ctx, sx, sy, 5);
    text(night ? 'NIGHT' : 'DAY', cx + 34, 52, 13, PALETTE.hudMuted, 'left', 'top');
    // Top-right score.
    rr(ctx, VIEW.width - 246, 14, 230, 64, 10);
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fill();
    text(`SCORE ${state.score}`, VIEW.width - 28, 34, 18, PALETTE.hudText, 'right', 'top');
    text(`BEST ${Math.max(best, state.score)}`, VIEW.width - 28, 58, 13, PALETTE.hudMuted, 'right', 'top');
    // Messages under the score.
    let my = 92;
    for (const m of state.messages) {
      ctx.globalAlpha = Math.min(1, m.life);
      text(m.text, VIEW.width - 28, my, 14, PALETTE.hudText, 'right', 'top');
      my += 20;
    }
    ctx.globalAlpha = 1;
    // Bottom inventory bar.
    const inv = p.inv;
    const slots = [
      ['WOOD', inv.wood, '#9a6b38'],
      ['STONE', inv.stone, '#a9a9b2'],
      ['BERRY', inv.berry, '#d9394f'],
      ['MEAT', inv.meat, '#e8a0a0'],
      ['COOKED', inv.cooked, '#c98a3d'],
    ];
    const bw = 92;
    const bx = (VIEW.width - slots.length * bw) / 2;
    rr(ctx, bx - 10, VIEW.height - 56, slots.length * bw + 20, 44, 10);
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fill();
    for (let i = 0; i < slots.length; i += 1) {
      const [label, count, color] = slots[i];
      const x = bx + i * bw;
      ctx.fillStyle = color;
      circle(ctx, x + 14, VIEW.height - 34, 7);
      text(label, x + 28, VIEW.height - 40, 12, PALETTE.hudMuted, 'left', 'top');
      text(String(count), x + 28, VIEW.height - 26, 16, PALETTE.hudText, 'left', 'top');
    }
    // Bottom-left build menu.
    const afford = (wood, stone) => inv.wood >= wood && inv.stone >= stone;
    const menu = [
      ['1', BUILD.campfire.label, BUILD.campfire.wood, BUILD.campfire.stone],
      ['2', BUILD.wall.label, BUILD.wall.wood, BUILD.wall.stone],
      ['3', BUILD.tent.label, BUILD.tent.wood, BUILD.tent.stone],
    ];
    rr(ctx, 16, VIEW.height - 118, 250, 104, 10);
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fill();
    for (let i = 0; i < menu.length; i += 1) {
      const [key, label, wood, stone] = menu[i];
      const ok = afford(wood, stone);
      text(`[${key}] ${label}`, 28, VIEW.height - 100 + i * 24, 14, ok ? PALETTE.hudText : PALETTE.hudMuted, 'left', 'top');
      text(`${wood}W${stone ? ` ${stone}S` : ''}`, 216, VIEW.height - 100 + i * 24, 14, ok ? PALETTE.gold : PALETTE.hudMuted, 'left', 'top');
    }
    text('E gather · Space attack · Q berry · F cooked · C cook', 16, VIEW.height - 14, 12, PALETTE.hudMuted, 'left', 'alphabetic');
    // First-day objective.
    if (state.day === 1 && state.time < 30) {
      text('Gather wood and stone — build a campfire before nightfall.', VIEW.width / 2, 96, 16, PALETTE.gold, 'center', 'top');
    }
    // Wolves tonight.
    if (night && state.wolves.length > 0) {
      text(`Wolves in the dark: ${state.wolves.length}`, VIEW.width / 2, 96, 16, '#ff8a7a', 'center', 'top');
    }
    ctx.restore();
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (VIEW.width - PANEL.width) / 2;
    const y = (VIEW.height - height) / 2;
    rr(ctx, x, y, PANEL.width, height, 14);
    ctx.fillStyle = PALETTE.panel;
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textBaseline = 'alphabetic';
    text(title, VIEW.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], VIEW.width / 2, y + PANEL.top + i * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, VIEW.width / 2, y + height - 38, 22, accent || PALETTE.gold, 'center');
  }

  const TITLE_LINES = [
    'A clearing, a day and a half of light, and teeth in the dark.',
    'Gather wood, stone and berries. Build a fire before nightfall.',
    'Wolves hunt after dark — your axe, your fire and your walls are all you have.',
    'WASD move · E gather · Space attack · 1/2/3 build · Q eat · C cook · P pause',
    '',
  ];

  /** Paint one frame: the world, then the HUD or a panel for the screen. */
  function draw(state, screen, best, now) {
    const cam = camera(state);
    statePlayerX = state.player.x;
    statePlayerY = state.player.y;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // The world pass: the camera transform maps world coordinates onto the view.
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x - cam.x * view.scale, view.y - cam.y * view.scale);
    ctx.save();
    ctx.beginPath();
    ctx.rect(cam.x, cam.y, VIEW.width, VIEW.height);
    ctx.clip();
    drawGround(state, cam);
    // Everything that stands on the ground, painted back to front.
    const actors = [];
    for (const r of state.resources) if (r.hp > 0) actors.push({ y: r.y, f: () => (r.kind === 0 ? drawTree(r, now) : r.kind === 1 ? drawRock(r) : drawBush(r)) });
    for (const s of state.structures) actors.push({ y: s.y, f: () => (s.kind === 'campfire' ? drawCampfire(s, now) : s.kind === 'wall' ? drawWall(s) : drawTent(s)) });
    for (const w of state.wolves) actors.push({ y: w.y, f: () => drawWolf(w, now, isNight(state)) });
    actors.push({ y: state.player.y, f: () => drawPlayer(state.player, now) });
    actors.sort((a, b) => a.y - b.y);
    for (const a of actors) a.f();
    // Gathering progress ring over the survivor's work.
    if (state.gatherTarget) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(state.player.x, state.player.y - 30, 10, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, state.gatherProgress / PLAYER.gatherTime));
      ctx.stroke();
    }
    // Particles and floating numbers.
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      circle(ctx, pt.x, pt.y, pt.size);
    }
    ctx.globalAlpha = 1;
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.min(1, f.life);
      text(f.text, f.x, f.y, 15, f.color, 'center');
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    // The screen pass: night, vignette and HUD live in view coordinates.
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawNight(state, cam, now);
    // After dark, a wolf's eyes shine through the dark itself.
    if (isNight(state)) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const w of state.wolves) {
        const sx = w.x - cam.x;
        const sy = w.y - cam.y;
        if (sx < -30 || sy < -30 || sx > VIEW.width + 30 || sy > VIEW.height + 30) continue;
        const ang = Math.atan2(state.player.y - w.y, state.player.x - w.x);
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        const glow = ctx.createRadialGradient(sx + dx * 20, sy + dy * 20, 1, sx + dx * 20, sy + dy * 20, 12);
        glow.addColorStop(0, 'rgba(255, 83, 64, 0.9)');
        glow.addColorStop(1, 'rgba(255, 83, 64, 0)');
        ctx.fillStyle = glow;
        circle(ctx, sx + dx * 20, sy + dy * 20, 12);
        ctx.fillStyle = '#ff5340';
        circle(ctx, sx + dx * 20 - dy * 4, sy + dy * 20 + dx * 4, 2.4);
        circle(ctx, sx + dx * 20 + dy * 4, sy + dy * 20 - dx * 4, 2.4);
      }
      ctx.restore();
    }
    // A soft vignette over the world, under the HUD.
    const vig = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.45, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.85);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = best > 0 ? `Best score ${best}` : 'Survive as many days as you can.';
      drawPanel('Senja Rimba', TITLE_LINES, 'Press Space or click to begin');
      return;
    }
    drawHud(state, best, now);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The clearing waits for you.'], 'Press P to keep surviving');
    } else if (screen === SCREEN_OVER) {
      drawPanel('The clearing keeps you', [
        `You survived ${state.day - 1} day${state.day - 1 === 1 ? '' : 's'} · score ${state.score}`,
        `Gathered ${state.stats.wood} wood, ${state.stats.stone} stone, ${state.stats.berry} berries`,
        `Built ${state.stats.built} structures · drove off ${state.stats.kills} wolves`,
        `Best score ${Math.max(best, state.score)}`,
      ], 'Press Space or click to try again', '#ff8a7a');
    }
  }

  /** Canvas pixels (from the mouse) to world coordinates, for aiming the axe. */
  function toWorld(clientX, clientY, state) {
    const ratio = window.devicePixelRatio || 1;
    const cam = camera(state);
    return {
      x: cam.x + (clientX * ratio - view.x) / view.scale,
      y: cam.y + (clientY * ratio - view.y) / view.scale,
    };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toWorld };
}

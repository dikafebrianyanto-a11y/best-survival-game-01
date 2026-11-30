// Senja Rimba's rules and state, with no drawing and no browser in it: the
// survivor, the clearing's trees, rocks and berry bushes, campfires, palisades
// and tents, the wolves that come with the dark, hunger and health, and the
// score. step() advances one fixed step from one command object and returns
// the events that happened as short strings, so the caller can play sounds
// and announce them without the world knowing about screens or speakers.
// Nothing here allocates after createWorld returns, and every random draw
// comes from the seeded stream, so the same seed always plays the same game.

import {
  AXE, BUILD, DAY_FRACTION, DAY_LENGTH, FOOD, PLAYER, STOCK, WOLF, WORLD,
} from './config.js';

export const RES_TREE = 0;
export const RES_ROCK = 1;
export const RES_BUSH = 2;

const TAU = Math.PI * 2;
const RES_RADIUS = [26, 22, 20];
const RES_HP = [3, 3, 2];
/** What one hit on each resource yields. */
const RES_YIELD = [
  { wood: 2 },
  { stone: 2 },
  { berry: 3 },
];
/** Bonus when a tree or rock is felled outright. */
const FELL_BONUS = [{ wood: 2 }, { stone: 2 }, { berry: 0 }];

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** 0 at deep night, 1 at full day, with a smooth dawn and dusk. */
export function daylight(state) {
  const t = state.time / DAY_LENGTH;
  const dusk = DAY_FRACTION;
  const dawn = 0.04;
  if (t < dawn) return t / dawn;
  if (t < dusk - 0.04) return 1;
  if (t < dusk + 0.04) return 1 - (t - (dusk - 0.04)) / 0.08;
  if (t < 0.96) return 0;
  return (t - 0.96) / 0.04;
}

export function isNight(state) {
  return daylight(state) < 0.5;
}

/** The nearest lit campfire within `radius` of a point, or null. */
export function nearCampfire(state, x, y, radius) {
  for (let i = 0; i < state.structures.length; i += 1) {
    const s = state.structures[i];
    if (s.kind === 'campfire' && dist2(x, y, s.x, s.y) < radius * radius) return s;
  }
  return null;
}

/** The nearest tent within `radius` of a point, or null. */
export function nearTent(state, x, y, radius) {
  for (let i = 0; i < state.structures.length; i += 1) {
    const s = state.structures[i];
    if (s.kind === 'tent' && dist2(x, y, s.x, s.y) < radius * radius) return s;
  }
  return null;
}

export function nearestResource(state, x, y, kinds) {
  let best = null;
  let bestD = Infinity;
  for (let i = 0; i < state.resources.length; i += 1) {
    const r = state.resources[i];
    if (r.hp <= 0) continue;
    if (kinds && !kinds.includes(r.kind)) continue;
    const d = dist2(x, y, r.x, r.y);
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}

export function createWorld(random) {
  const resources = [];
  const decor = [];
  const fireflies = [];
  for (let i = 0; i < 40; i += 1) {
    fireflies.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      phase: random() * TAU,
      speed: 0.4 + random() * 0.8,
    });
  }

  const player = {
    x: WORLD.width / 2, y: WORLD.height / 2,
    dir: -Math.PI / 2, hp: PLAYER.maxHp, hunger: PLAYER.maxHunger,
    invuln: 0, swing: 0, swingCd: 0, moving: false, walkPhase: 0,
    inv: { wood: 0, stone: 0, berry: 0, meat: 0, cooked: 0 },
  };
  const state = {
    time: 0, day: 1, over: false,
    player, resources, decor, fireflies,
    structures: [], wolves: [], particles: [], floaters: [], messages: [],
    stats: { wood: 0, stone: 0, berry: 0, kills: 0, built: 0, cooked: 0 },
    score: 0, nightPack: 0, spawnedTonight: 0,
    gatherTarget: null, gatherProgress: 0,
  };

  function inPond(x, y) {
    const p = STOCK.pond;
    const dx = (x - p.x) / p.rx;
    const dy = (y - p.y) / p.ry;
    return dx * dx + dy * dy < 1;
  }

  function clearOf(x, y, minGap) {
    if (dist2(x, y, player.x, player.y) < STOCK.spawnClear * STOCK.spawnClear) return false;
    if (inPond(x, y)) return false;
    for (let i = 0; i < resources.length; i += 1) {
      if (dist2(x, y, resources[i].x, resources[i].y) < minGap * minGap) return false;
    }
    return true;
  }

  function scatter(kind, count, gap) {
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < count * 40) {
      tries += 1;
      const x = 80 + random() * (WORLD.width - 160);
      const y = 80 + random() * (WORLD.height - 160);
      if (!clearOf(x, y, gap)) continue;
      resources.push({ kind, x, y, hp: RES_HP[kind], maxHp: RES_HP[kind], charges: RES_HP[kind], regrow: 0 });
      placed += 1;
    }
  }

  function reset() {
    resources.length = 0;
    decor.length = 0;
    player.x = WORLD.width / 2;
    player.y = WORLD.height / 2;
    player.dir = -Math.PI / 2;
    player.hp = PLAYER.maxHp;
    player.hunger = PLAYER.maxHunger;
    player.invuln = 0;
    player.swing = 0;
    player.swingCd = 0;
    player.moving = false;
    player.walkPhase = 0;
    player.inv.wood = 0;
    player.inv.stone = 0;
    player.inv.berry = 0;
    player.inv.meat = 0;
    player.inv.cooked = 0;
    state.time = 0;
    state.day = 1;
    state.over = false;
    state.structures.length = 0;
    state.wolves.length = 0;
    state.particles.length = 0;
    state.floaters.length = 0;
    state.messages.length = 0;
    state.stats.wood = 0;
    state.stats.stone = 0;
    state.stats.berry = 0;
    state.stats.kills = 0;
    state.stats.built = 0;
    state.stats.cooked = 0;
    state.score = 0;
    state.nightPack = 0;
    state.spawnedTonight = 0;
    state.gatherTarget = null;
    state.gatherProgress = 0;
    state.cameraFocus = null;
    scatter(RES_TREE, STOCK.trees, 110);
    scatter(RES_ROCK, STOCK.rocks, 120);
    scatter(RES_BUSH, STOCK.bushes, 130);
    for (let i = 0; i < 130; i += 1) {
      decor.push({
        kind: random() < 0.55 ? 'tuft' : random() < 0.7 ? 'flower' : 'pebble',
        x: random() * WORLD.width,
        y: random() * WORLD.height,
        s: 0.6 + random() * 0.9,
      });
    }
  }

  function say(text) {
    state.messages.push({ text, life: 4 });
    if (state.messages.length > 4) state.messages.shift();
  }

  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text, color, life: 1.1 });
  }

  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i += 1) {
      const a = random() * TAU;
      const v = speed * (0.4 + random() * 0.8);
      state.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
        life: 0.5 + random() * 0.5, maxLife: 1, color, size: 2 + random() * 3,
      });
    }
  }

  function score() {
    const s = state.stats;
    return (state.day - 1) * 100 + s.wood * 2 + s.stone * 2 + s.berry
      + s.kills * 50 + s.built * 25 + s.cooked * 5;
  }

  function blocked(x, y, radius) {
    if (x < radius || y < radius || x > WORLD.width - radius || y > WORLD.height - radius) return true;
    for (let i = 0; i < state.resources.length; i += 1) {
      const r = state.resources[i];
      if (r.hp <= 0) continue;
      if (dist2(x, y, r.x, r.y) < (radius + RES_RADIUS[r.kind] - 6) ** 2) return true;
    }
    return false;
  }

  function movePlayer(dt, mx, my) {
    const len = Math.hypot(mx, my);
    if (len < 0.01) {
      player.moving = false;
      return;
    }
    player.moving = true;
    player.dir = Math.atan2(my, mx);
    player.walkPhase += dt * 11;
    const nx = player.x + (mx / len) * PLAYER.speed * dt;
    const ny = player.y + (my / len) * PLAYER.speed * dt;
    if (!blocked(nx, player.y, PLAYER.radius)) player.x = nx;
    if (!blocked(player.x, ny, PLAYER.radius)) player.y = ny;
  }

  function applyYield(kind) {
    const y = RES_YIELD[kind];
    if (y.wood) {
      player.inv.wood += y.wood;
      state.stats.wood += y.wood;
    }
    if (y.stone) {
      player.inv.stone += y.stone;
      state.stats.stone += y.stone;
    }
    if (y.berry) {
      player.inv.berry += y.berry;
      state.stats.berry += y.berry;
    }
  }

  function gather(dt) {
    const target = nearestResource(state, player.x, player.y);
    if (!target || dist2(player.x, player.y, target.x, target.y) > (PLAYER.gatherRange + RES_RADIUS[target.kind]) ** 2) {
      state.gatherTarget = null;
      state.gatherProgress = 0;
      return null;
    }
    state.gatherTarget = target;
    state.gatherProgress += dt;
    if (state.gatherProgress < PLAYER.gatherTime) return null;
    state.gatherProgress = 0;
    const kind = target.kind;
    applyYield(kind);
    target.hp -= 1;
    target.charges -= 1;
    if (kind === RES_TREE) {
      burst(target.x, target.y - 10, '#3f8a3a', 8, 90);
      floater(target.x, target.y - 34, '+2 wood', '#c9e39a');
    } else if (kind === RES_ROCK) {
      burst(target.x, target.y, '#b9b9c0', 8, 80);
      floater(target.x, target.y - 30, '+2 stone', '#d8d8de');
    } else {
      burst(target.x, target.y, '#d9394f', 6, 60);
      floater(target.x, target.y - 28, '+3 berry', '#f2a0ab');
    }
    if (target.hp <= 0) {
      const bonus = FELL_BONUS[kind];
      if (bonus.wood) {
        player.inv.wood += bonus.wood;
        state.stats.wood += bonus.wood;
      }
      if (bonus.stone) {
        player.inv.stone += bonus.stone;
        state.stats.stone += bonus.stone;
      }
      if (kind === RES_TREE) {
        say('A tree falls. +2 wood.');
        burst(target.x, target.y, '#6b4a2b', 14, 120);
      } else if (kind === RES_ROCK) {
        say('The boulder breaks apart. +2 stone.');
      } else {
        target.regrow = 40;
        say('Bush picked clean — it will regrow.');
      }
      if (kind !== RES_BUSH) target.hp = 0;
    }
    return kind === RES_TREE ? 'chop' : kind === RES_ROCK ? 'chip' : 'pick';
  }

  function tryBuild(kind) {
    const cost = BUILD[kind];
    if (player.inv.wood < cost.wood || player.inv.stone < cost.stone) {
      say(`Need ${cost.wood} wood${cost.stone ? ` and ${cost.stone} stone` : ''} for a ${cost.label}.`);
      return 'deny';
    }
    // The build lands in front of the survivor; if a tree or an earlier build
    // is in the way, turn a little and try again instead of refusing outright.
    for (let a = 0; a < 8; a += 1) {
      const step = Math.ceil(a / 2);
      const sign = a === 0 ? 0 : (a % 2 === 1 ? 1 : -1);
      const angle = player.dir + sign * step * Math.PI / 4;
      const bx = player.x + Math.cos(angle) * 72;
      const by = player.y + Math.sin(angle) * 72;
      if (bx < 50 || by < 50 || bx > WORLD.width - 50 || by > WORLD.height - 50) continue;
      let blockedSpot = false;
      for (let i = 0; i < state.resources.length; i += 1) {
        const r = state.resources[i];
        if (r.hp > 0 && dist2(bx, by, r.x, r.y) < 70 * 70) {
          blockedSpot = true;
          break;
        }
      }
      if (blockedSpot) continue;
      for (let i = 0; i < state.structures.length; i += 1) {
        if (dist2(bx, by, state.structures[i].x, state.structures[i].y) < 64 * 64) {
          blockedSpot = true;
          break;
        }
      }
      if (blockedSpot) continue;
      player.inv.wood -= cost.wood;
      player.inv.stone -= cost.stone;
      state.structures.push({ kind, x: bx, y: by, hp: kind === 'wall' ? BUILD.wall.hp : 0 });
      state.stats.built += 1;
      say(`${cost.label} built.`);
      burst(bx, by, '#c9a06a', 10, 70);
      return 'build';
    }
    say('No clear ground here to build on.');
    return 'deny';
  }

  function tryEat(kind) {
    if (player.inv[kind] <= 0) return null;
    const f = FOOD[kind];
    player.inv[kind] -= 1;
    player.hunger = clamp(player.hunger + f.hunger, 0, PLAYER.maxHunger);
    player.hp = clamp(player.hp + f.hp, 0, PLAYER.maxHp);
    floater(player.x, player.y - 30, kind === 'berry' ? '+30 food' : kind === 'cooked' ? '+50 food' : '+12 food', '#f2c94c');
    return 'eat';
  }

  function tryCook() {
    if (!nearCampfire(state, player.x, player.y, 170)) {
      say('Stand by a campfire to cook.');
      return null;
    }
    if (player.inv.meat <= 0) {
      say('No raw meat to cook.');
      return null;
    }
    const n = player.inv.meat;
    player.inv.meat = 0;
    player.inv.cooked += n;
    state.stats.cooked += n;
    say(`Cooked ${n} meat on the fire.`);
    return 'cook';
  }

  function swingAxe(aimX, aimY) {
    if (player.swingCd > 0) return null;
    player.swingCd = AXE.cooldown;
    player.swing = 1;
    if (aimX !== undefined) player.dir = Math.atan2(aimY - player.y, aimX - player.x);
    let hit = false;
    for (let i = 0; i < state.wolves.length; i += 1) {
      const w = state.wolves[i];
      if (w.hp <= 0) continue;
      const d = Math.hypot(w.x - player.x, w.y - player.y);
      if (d > AXE.range + WOLF.radius) continue;
      let da = Math.atan2(w.y - player.y, w.x - player.x) - player.dir;
      while (da > Math.PI) da -= TAU;
      while (da < -Math.PI) da += TAU;
      if (Math.abs(da) > AXE.arc) continue;
      hit = true;
      w.hp -= AXE.damage;
      const ka = Math.atan2(w.y - player.y, w.x - player.x);
      w.x += Math.cos(ka) * 26;
      w.y += Math.sin(ka) * 26;
      floater(w.x, w.y - 24, `-${AXE.damage}`, '#ffd23e');
      burst(w.x, w.y, '#c9c9c9', 6, 90);
      if (w.hp <= 0) {
        state.stats.kills += 1;
        player.inv.meat += 1;
        say('Wolf down. +1 raw meat — cook it at a fire.');
        burst(w.x, w.y, '#7a7f8a', 16, 130);
      }
    }
    return hit ? 'hit' : 'swing';
  }

  function spawnWolves(n) {
    for (let i = 0; i < n; i += 1) {
      const angle = random() * TAU;
      const edge = 460 + random() * 160;
      let x = clamp(player.x + Math.cos(angle) * edge, 60, WORLD.width - 60);
      let y = clamp(player.y + Math.sin(angle) * edge, 60, WORLD.height - 60);
      if (dist2(x, y, player.x, player.y) < 420 * 420) {
        x = clamp(player.x + Math.cos(angle + 1.7) * 520, 60, WORLD.width - 60);
        y = clamp(player.y + Math.sin(angle + 1.7) * 520, 60, WORLD.height - 60);
      }
      state.wolves.push({ x, y, hp: WOLF.hp, maxHp: WOLF.hp, biteCd: 0, wander: random() * TAU });
    }
    state.spawnedTonight += n;
  }

  function stepWolves(dt, events) {
    const fire = nearCampfire(state, player.x, player.y, 400);
    for (let i = 0; i < state.wolves.length; i += 1) {
      const w = state.wolves[i];
      if (w.hp <= 0) continue;
      if (w.biteCd > 0) w.biteCd -= dt;
      const d = Math.hypot(player.x - w.x, player.y - w.y);
      let tx;
      let ty;
      if (d < 700) {
        tx = player.x;
        ty = player.y;
      } else {
        w.wander += (random() - 0.5) * dt * 2;
        tx = w.x + Math.cos(w.wander) * 100;
        ty = w.y + Math.sin(w.wander) * 100;
      }
      let mx = tx - w.x;
      let my = ty - w.y;
      const ml = Math.hypot(mx, my) || 1;
      mx /= ml;
      my /= ml;
      let nx = w.x + mx * WOLF.speed * dt;
      let ny = w.y + my * WOLF.speed * dt;
      // A lit campfire holds them at the edge of its light.
      if (fire) {
        const fd = Math.hypot(nx - fire.x, ny - fire.y);
        if (fd < WOLF.fireKeepOut) {
          const fa = Math.atan2(ny - fire.y, nx - fire.x);
          nx = fire.x + Math.cos(fa) * WOLF.fireKeepOut;
          ny = fire.y + Math.sin(fa) * WOLF.fireKeepOut;
        }
      }
      for (let j = 0; j < state.structures.length; j += 1) {
        const s = state.structures[j];
        if (s.kind !== 'wall') continue;
        if (dist2(nx, ny, s.x, s.y) < 34 * 34) {
          nx = w.x;
          ny = w.y;
        }
      }
      w.x = clamp(nx, 30, WORLD.width - 30);
      w.y = clamp(ny, 30, WORLD.height - 30);
      if (d < WOLF.biteRange + WOLF.radius && w.biteCd <= 0 && player.invuln <= 0) {
        w.biteCd = WOLF.biteCooldown;
        player.hp -= WOLF.damage;
        player.invuln = PLAYER.invulnerable;
        floater(player.x, player.y - 30, `-${WOLF.damage}`, '#ff5340');
        burst(player.x, player.y, '#ff5340', 8, 100);
        events.push('hurt');
        if (player.hp <= 0) {
          player.hp = 0;
          state.over = true;
          events.push('over');
        }
      }
    }
    state.wolves = state.wolves.filter((w) => w.hp > 0);
  }

  /**
   * One fixed step. `cmd` is { mx, my, gather, attack, aimX, aimY, build,
   * eat, cook } — every field optional. Returns the events that happened.
   */
  function step(dt, cmd) {
    const events = [];
    if (state.over) return events;
    const wasNight = isNight(state);
    state.time += dt;
    if (state.time >= DAY_LENGTH) {
      state.time -= DAY_LENGTH;
      state.day += 1;
      if (state.wolves.length > 0) {
        state.wolves.length = 0;
        say(`Day ${state.day}. Dawn breaks — the wolves melt back into the trees.`);
      } else {
        say(`Day ${state.day}. The clearing wakes again.`);
      }
      events.push('dawn');
    }
    const nightNow = isNight(state);
    if (nightNow && !wasNight) {
      const pack = Math.min(WOLF.firstNight + state.day - 1, WOLF.maxPack);
      state.nightPack = pack;
      state.spawnedTonight = 0;
      spawnWolves(pack);
      say('Night falls. Eyes in the dark — wolves!');
      events.push('night');
    }

    movePlayer(dt, cmd.mx || 0, cmd.my || 0);
    if (player.invuln > 0) player.invuln -= dt;
    if (player.swingCd > 0) player.swingCd -= dt;
    if (player.swing > 0) player.swing = Math.max(0, player.swing - dt / 0.28);

    if (cmd.gather) {
      const g = gather(dt);
      if (g) events.push(g);
    } else {
      state.gatherTarget = null;
      state.gatherProgress = 0;
    }
    if (cmd.attack) {
      const a = swingAxe(cmd.aimX, cmd.aimY);
      if (a) events.push(a);
    }
    if (cmd.build) {
      const b = tryBuild(cmd.build);
      if (b === 'build') events.push('build');
    }
    if (cmd.eat) {
      const e = tryEat(cmd.eat);
      if (e) events.push(e);
    }
    if (cmd.cook) {
      const c = tryCook();
      if (c) events.push(c);
    }

    // Hunger, warmth and rest.
    const tent = nightNow ? nearTent(state, player.x, player.y, 110) : null;
    const fire = nearCampfire(state, player.x, player.y, 170);
    player.hunger = clamp(player.hunger - PLAYER.hungerDrain * (tent ? 0.5 : 1) * dt, 0, PLAYER.maxHunger);
    if (player.hunger <= 0) {
      player.hp = Math.max(0, player.hp - PLAYER.starveDps * dt);
      if (player.hp <= 0) {
        state.over = true;
        events.push('over');
      }
    } else if (fire) {
      player.hp = clamp(player.hp + PLAYER.firesideRegen * dt, 0, PLAYER.maxHp);
    } else if (tent) {
      player.hp = clamp(player.hp + PLAYER.tentRegen * dt, 0, PLAYER.maxHp);
    }

    // Berry bushes regrow.
    for (let i = 0; i < state.resources.length; i += 1) {
      const r = state.resources[i];
      if (r.kind === RES_BUSH && r.regrow > 0) {
        r.regrow -= dt;
        if (r.regrow <= 0) {
          r.hp = RES_HP[RES_BUSH];
          r.charges = RES_HP[RES_BUSH];
        }
      }
    }

    stepWolves(dt, events);

    // Campfire embers.
    for (let i = 0; i < state.structures.length; i += 1) {
      const s = state.structures[i];
      if (s.kind === 'campfire' && random() < 0.25) {
        state.particles.push({
          x: s.x + (random() - 0.5) * 14, y: s.y - 4,
          vx: (random() - 0.5) * 12, vy: -34 - random() * 26,
          life: 0.7 + random() * 0.6, maxLife: 1.3, color: '#ffb13e', size: 2 + random() * 2,
        });
      }
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy -= 12 * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.y -= 26 * dt;
      f.life -= dt;
      if (f.life <= 0) state.floaters.splice(i, 1);
    }
    for (let i = state.messages.length - 1; i >= 0; i -= 1) {
      state.messages[i].life -= dt;
      if (state.messages[i].life <= 0) state.messages.splice(i, 1);
    }

    state.score = score();
    return events;
  }

  reset();
  return { state, reset, step, say };
}

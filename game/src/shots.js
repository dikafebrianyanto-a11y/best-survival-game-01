// The screenshot scenes behind ?shot=day|build|night|threat. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple survivor autopilot (gather what is needed, build a
// fire before dark, stand by it at night and swing at anything that comes
// close), so the frame is what a real game looks like and the same seed
// always gives the same frame.

import { BUILD, PLAYER, STEP } from './config.js';
import {
  RES_BUSH, RES_ROCK, RES_TREE, isNight, nearCampfire, nearestResource,
} from './world.js';

export const SHOT_NAMES = ['day', 'build', 'night', 'threat'];

const DAY_SECONDS = 25;
const BUILD_SECONDS = 95;
const NIGHT_SECONDS = 150;
const THREAT_SECONDS = 113;
const SAMPLE = STEP;

/** Steer toward a point, with a sideways strafe when an obstacle holds us. */
function makePilot(world, options) {
  const aggressive = options.aggressive;
  const build = options.build !== false;
  const state = world.state;
  const player = state.player;
  let strafe = 0;
  let strafeFor = 0;
  let lastX = player.x;
  let lastY = player.y;
  let stuckFor = 0;
  let wallStep = 0;
  let wallAngle = 0;

  function toward(tx, ty) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) return { mx: 0, my: 0 };
    let mx = dx / d;
    let my = dy / d;
    if (strafeFor > 0) {
      strafeFor -= 1;
      const px = -my * strafe;
      const py = mx * strafe;
      mx += px * 0.9;
      my += py * 0.9;
      const l = Math.hypot(mx, my);
      mx /= l;
      my /= l;
    }
    return { mx, my };
  }

  function watchStuck() {
    const moved = Math.hypot(player.x - lastX, player.y - lastY);
    if (moved < 0.4) stuckFor += 1;
    else stuckFor = 0;
    lastX = player.x;
    lastY = player.y;
    if (stuckFor > 30) {
      stuckFor = 0;
      strafe = strafe === 0 ? 1 : -strafe;
      strafeFor = 45;
    }
  }

  function has(kind) {
    return state.structures.some((s) => s.kind === kind);
  }

  function wallsBuilt() {
    return state.structures.filter((s) => s.kind === 'wall').length;
  }

  function nearestWolf(range) {
    let best = null;
    let bestD = Infinity;
    for (const w of state.wolves) {
      const d = Math.hypot(w.x - player.x, w.y - player.y);
      if (d < bestD && d < range) {
        bestD = d;
        best = w;
      }
    }
    return best;
  }

  function pilot() {
    watchStuck();
    const inv = player.inv;
    const fire = nearCampfire(state, player.x, player.y, 4000);
    const night = isNight(state);
    const cmd = { mx: 0, my: 0, gather: false, attack: false };

    // Eat before anything else when hungry and fed.
    if (player.hunger < 55 && inv.berry > 0) {
      cmd.eat = 'berry';
      return cmd;
    }
    if (player.hunger < 40 && inv.cooked > 0) {
      cmd.eat = 'cooked';
      return cmd;
    }
    // Cook raw meat whenever a fire is close.
    if (inv.meat > 0 && fire && Math.hypot(fire.x - player.x, fire.y - player.y) < 170) {
      cmd.cook = true;
      return cmd;
    }

    // Night: a cautious pilot holds by the fire and lets the pack circle at
    // the edge of the light; an aggressive one goes out to meet them.
    if (night) {
      const wolf = nearestWolf(aggressive ? 320 : 220);
      if (wolf && aggressive) {
        if (player.hp < 40 && fire) {
          const m = toward(fire.x, fire.y);
          cmd.mx = m.mx;
          cmd.my = m.my;
          return cmd;
        }
        const d = Math.hypot(wolf.x - player.x, wolf.y - player.y);
        if (d < 80) {
          cmd.attack = true;
          cmd.aimX = wolf.x;
          cmd.aimY = wolf.y;
          return cmd;
        }
        const m = toward(wolf.x, wolf.y);
        cmd.mx = m.mx;
        cmd.my = m.my;
        return cmd;
      }
      // No wolf in reach: hold by the fire.
      if (fire) {
        const d = Math.hypot(fire.x - player.x, fire.y - player.y);
        if (d > 90) {
          const m = toward(fire.x, fire.y);
          cmd.mx = m.mx;
          cmd.my = m.my;
          return cmd;
        }
        return cmd;
      }
    }

    // Build in order: fire first, then walls around it, then a tent.
    if (build && !has('campfire') && inv.wood >= BUILD.campfire.wood && inv.stone >= BUILD.campfire.stone) {
      cmd.build = 'campfire';
      return cmd;
    }
    if (build && has('campfire') && wallsBuilt() < 3 && inv.wood >= BUILD.wall.wood) {
      if (wallStep === 0) {
        wallAngle = wallsBuilt() * 2.1 + 0.6;
        wallStep = 1;
      }
      const spotX = fire.x + Math.cos(wallAngle) * 130;
      const spotY = fire.y + Math.sin(wallAngle) * 130;
      const d = Math.hypot(spotX - player.x, spotY - player.y);
      if (wallStep === 1 && d > 24) {
        const m = toward(spotX, spotY);
        cmd.mx = m.mx;
        cmd.my = m.my;
        return cmd;
      }
      if (wallStep === 1) wallStep = 2;
      if (wallStep === 2) {
        // Step away from the fire so the wall lands outside the camp.
        const m = toward(player.x + (player.x - fire.x), player.y + (player.y - fire.y));
        cmd.mx = m.mx;
        cmd.my = m.my;
        wallStep = 3;
        return cmd;
      }
      cmd.build = 'wall';
      wallStep = 0;
      return cmd;
    }
    if (build && has('campfire') && !has('tent') && inv.wood >= BUILD.tent.wood && inv.stone >= BUILD.tent.stone) {
      // A tent belongs at the camp: walk back to the fire before pitching it.
      if (fire) {
        const d = Math.hypot(fire.x - player.x, fire.y - player.y);
        if (d > 130) {
          const m = toward(fire.x, fire.y);
          cmd.mx = m.mx;
          cmd.my = m.my;
          return cmd;
        }
      }
      cmd.build = 'tent';
      return cmd;
    }

    // Gather what the next build needs.
    let kinds = null;
    if (build && !has('campfire')) kinds = inv.wood < BUILD.campfire.wood ? [RES_TREE] : [RES_ROCK];
    else if (build && wallsBuilt() < 3 && inv.wood < BUILD.wall.wood + 2) kinds = [RES_TREE];
    else if (build && !has('tent') && (inv.wood < BUILD.tent.wood || inv.stone < BUILD.tent.stone)) kinds = null;
    else if (player.hunger < 70 || inv.berry < 6) kinds = [RES_BUSH, RES_TREE, RES_ROCK];
    const target = nearestResource(state, player.x, player.y, kinds);
    if (!target) return cmd;
    const reach = PLAYER.gatherRange + (target.kind === RES_TREE ? 26 : target.kind === RES_ROCK ? 22 : 20);
    const d = Math.hypot(target.x - player.x, target.y - player.y);
    if (d < reach - 2) {
      cmd.gather = true;
      return cmd;
    }
    const m = toward(target.x, target.y);
    cmd.mx = m.mx;
    cmd.my = m.my;
    return cmd;
  }

  return pilot;
}

function runFor(world, seconds, options) {
  const pilot = makePilot(world, options || {});
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.over) break;
    world.step(SAMPLE, pilot());
  }
}

/**
 * Set `world` to the named scene (day, build, night or threat; any other name
 * is day) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'build') {
    runFor(world, BUILD_SECONDS, {});
    // Frame the shot on the camp itself, not wherever the survivor wandered to.
    const fire = world.state.structures.find((s) => s.kind === 'campfire');
    if (fire) {
      world.state.player.x = fire.x + 30;
      world.state.player.y = fire.y + 110;
      // Frame the camp itself: fire, tent and palisades all in view.
      world.state.cameraFocus = { x: fire.x, y: fire.y + 40 };
    }
  } else if (name === 'night') runFor(world, NIGHT_SECONDS, {});
  else if (name === 'threat') runFor(world, THREAT_SECONDS, { aggressive: true });
  else runFor(world, DAY_SECONDS, { build: false });
  return { screen: 'play', best: 0 };
}

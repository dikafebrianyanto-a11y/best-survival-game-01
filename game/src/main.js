// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and game over.
//
// ?seed=N fixes the clearing's layout. ?shot=day|build|night|threat (with
// &seed=N) stages that scene instead of running the loop, paints it once and
// sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import {
  ACTION_ATTACK, ACTION_BUILD_FIRE, ACTION_BUILD_TENT, ACTION_BUILD_WALL,
  ACTION_CONFIRM, ACTION_COOK, ACTION_EAT_BERRY, ACTION_EAT_COOKED,
  ACTION_MUTE, ACTION_PAUSE, createInput,
} from './input.js';
import { createAudio } from './audio.js';
import {
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function playSound(event) {
  switch (event) {
    case 'chop': audio.chop(); break;
    case 'chip': audio.chip(); break;
    case 'pick': audio.pick(); break;
    case 'swing': audio.swing(); break;
    case 'hit': audio.hit(); break;
    case 'hurt': audio.hurt(); break;
    case 'build': audio.build(); break;
    case 'eat': audio.eat(); break;
    case 'cook': audio.cook(); break;
    case 'night': audio.night(); break;
    case 'dawn': audio.dawn(); break;
    case 'over': audio.over(); break;
    default: break;
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  renderer.draw(world.state, scene.screen, scene.best, 0);
  window.__shotReady = true;
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood and stone before nightfall.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`The clearing keeps you. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions(actions) {
    if (actions & ACTION_MUTE) audio.toggleMute();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.click();
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step(actions, first) {
    if (screen === SCREEN_TITLE) return;
    const move = input.move();
    const mouse = input.mouse();
    const aim = renderer.toWorld(mouse.x, mouse.y, world.state);
    const cmd = {
      mx: move.x,
      my: move.y,
      gather: input.gathering(),
      attack: first && Boolean(actions & ACTION_ATTACK),
      aimX: aim.x,
      aimY: aim.y,
    };
    if (first) {
      if (actions & ACTION_BUILD_FIRE) cmd.build = 'campfire';
      else if (actions & ACTION_BUILD_WALL) cmd.build = 'wall';
      else if (actions & ACTION_BUILD_TENT) cmd.build = 'tent';
      if (actions & ACTION_EAT_BERRY) cmd.eat = 'berry';
      else if (actions & ACTION_EAT_COOKED) cmd.eat = 'cooked';
      if (actions & ACTION_COOK) cmd.cook = true;
    }
    const events = world.step(STEP, cmd);
    for (const event of events) playSound(event);
    if (events.includes('over')) endGame();
    else if (events.includes('hurt')) announce(`A wolf bites. ${Math.ceil(world.state.player.hp)} health left.`);
    else if (events.includes('night')) announce('Night falls. Wolves are coming.');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let first = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(actions, first);
        first = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Senja Rimba. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

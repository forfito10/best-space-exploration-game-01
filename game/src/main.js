// VOIDLIGHT PROSPECTOR — bootstrap and game loop.
// Interactive play runs on requestAnimationFrame with a fixed 1/60 s step;
// ?shot=<name>&seed=<n> stages a screenshot scene instead (see shots.js).
import { STEP, VIEW } from './config.js';
import { createWorld, stepWorld, SCREEN_PLAY, SCREEN_TITLE, SCREEN_PAUSED, SCREEN_WON, SCREEN_LOST, stationPos } from './world.js';
import { draw, ZOOM } from './render.js';
import { attachInput, createInput, pollInput } from './input.js';
import { ensureAudio, playAlarm, playDock, playLose, playMine, playScan, playSurvey, playWin, toggleMute } from './audio.js';
import { stageShot } from './shots.js';
import { clamp } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

const input = createInput();
attachInput(canvas, input);

let state = createWorld(seed);
let prevStats = { ...state.stats };
let prevFlare = 'calm';
let prevScreen = state.screen;

function screenToWorld(sx, sy) {
  const camX = state.ship.x - VIEW.width / 2 / ZOOM;
  const camY = state.ship.y - VIEW.height / 2 / ZOOM;
  return { x: camX + sx / ZOOM, y: camY + sy / ZOOM };
}

/** Same PD steering as the shot autopilot, for click-to-fly. */
function steerTo(tx, ty) {
  const ship = state.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const d = Math.hypot(dx, dy);
  const want = Math.min(320, d * 0.9);
  const dvx = d > 0 ? (dx / d) * want : 0;
  const dvy = d > 0 ? (dy / d) * want : 0;
  return {
    tx: clamp((dvx - ship.vx) * 0.012, -1, 1),
    ty: clamp((dvy - ship.vy) * 0.012, -1, 1),
  };
}

function playFrameSounds() {
  if (state.stats.scans > prevStats.scans) playScan();
  if (state.stats.surveyed > prevStats.surveyed) playSurvey();
  if (state.stats.mined > prevStats.mined) playMine();
  if (state.ship.fuel >= 99.5 && prevStats.mined === state.stats.mined && state.screen === SCREEN_PLAY) {
    // Docking refuel is silent unless the log grew; handled by the win/lose sounds below.
  }
  if (state.flare.phase === 'warn' && prevFlare !== 'warn') playAlarm();
  if (state.screen === SCREEN_WON && prevScreen !== SCREEN_WON) playWin();
  if (state.screen === SCREEN_LOST && prevScreen !== SCREEN_LOST) playLose();
  prevStats = { ...state.stats };
  prevFlare = state.flare.phase;
  prevScreen = state.screen;
}

if (shotName) {
  // Screenshot mode: stage the scene, draw it once, stop. No audio, no clock.
  const staged = stageShot(shotName, state);
  state.screen = staged.screen;
  draw(state, ctx);
  document.title = `VOIDLIGHT PROSPECTOR — shot ${shotName}`;
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;

    if (input.restartQueued) {
      input.restartQueued = false;
      state = createWorld((Math.random() * 1e9) | 0);
      prevStats = { ...state.stats };
      prevFlare = 'calm';
      prevScreen = state.screen;
    }
    if (input.muteQueued) {
      input.muteQueued = false;
      toggleMute();
    }
    if (input.started) {
      input.started = false;
      ensureAudio();
      if (state.screen === SCREEN_TITLE) state.screen = SCREEN_PLAY;
    }
    if (input.pauseQueued) {
      input.pauseQueued = false;
      if (state.screen === SCREEN_PLAY) state.screen = SCREEN_PAUSED;
      else if (state.screen === SCREEN_PAUSED) state.screen = SCREEN_PLAY;
    }
    if (input.click) {
      const w = screenToWorld(input.click.x, input.click.y);
      input.click = null;
      if (state.screen === SCREEN_PLAY) state.waypoint = w;
    }

    if (state.screen === SCREEN_PLAY) {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        pollInput(input);
        let tx = input.tx;
        let ty = input.ty;
        if ((tx === 0 && ty === 0) && state.waypoint) {
          const d = Math.hypot(state.waypoint.x - state.ship.x, state.waypoint.y - state.ship.y);
          if (d < 30) state.waypoint = null;
          else ({ tx, ty } = steerTo(state.waypoint.x, state.waypoint.y));
        } else if (tx !== 0 || ty !== 0) {
          state.waypoint = null;
        }
        const scan = input.scanQueued;
        input.scanQueued = false;
        stepWorld(state, STEP, { tx, ty, scan, interact: input.interact });
        playFrameSounds();
      }
    }
    draw(state, ctx);
  }
  requestAnimationFrame(frame);
}

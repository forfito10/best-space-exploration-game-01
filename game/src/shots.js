// Screenshot scenes behind ?shot=play|play2|play3|end.
// Each one plays the real rules forward from a fresh world for a fixed plan,
// steered by a PD autopilot (desired velocity toward the target, braking to
// arrive), so every frame is what real play looks like and the same seed
// always gives the same frame. No randomness, no clock: fixed 1/60 s steps.
import { SHIP, STEP } from './config.js';
import { EVENT_LOST, EVENT_WON, SCREEN_PLAY, asteroidPos, planetPos, stationPos, stepWorld } from './world.js';
import { clamp } from './random.js';

/** PD steering: thrust vector that chases a desired velocity toward (tx,ty). */
function steer(state, tx, ty, maxSpeed) {
  const ship = state.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const d = Math.hypot(dx, dy);
  const want = Math.min(maxSpeed, d * 0.9);
  const dvx = d > 0 ? (dx / d) * want : 0;
  const dvy = d > 0 ? (dy / d) * want : 0;
  return {
    tx: clamp((dvx - ship.vx) * 0.012, -1, 1),
    ty: clamp((dvy - ship.vy) * 0.012, -1, 1),
  };
}

function nearestRock(state) {
  let best = null;
  for (const rock of state.asteroids) {
    if (rock.ore <= 0) continue;
    const pos = asteroidPos(rock);
    const d = Math.hypot(pos.x - state.ship.x, pos.y - state.ship.y);
    if (best === null || d < best.d) best = { rock, pos, d };
  }
  return best;
}

/**
 * Drive one goal until it is done or the time budget runs out.
 * Goal shapes: {type:'survey',planet} {type:'mine',count} {type:'investigate',anomaly}
 * {type:'dock'} {type:'goto',x,y,radius} {type:'scan'}.
 * Returns true when the goal finished.
 */
function runGoal(state, goal, maxSeconds) {
  const steps = Math.floor(maxSeconds / STEP);
  let scanned = false;
  for (let i = 0; i < steps; i += 1) {
    if (state.screen !== SCREEN_PLAY) return false;
    // Low fuel or hull: detour to Kestrel first (unless that IS the goal).
    if (goal.type !== 'dock' && (state.ship.fuel < 30 || state.ship.hull < 40)) {
      if (!runGoal(state, { type: 'dock' }, 60)) return false;
    }
    let input = { tx: 0, ty: 0, scan: false, interact: false };
    let done = false;
    if (goal.type === 'survey') {
      if (goal.planet.charted) return true;
      const pos = planetPos(goal.planet);
      input = steer(state, pos.x, pos.y, 320);
      if (Math.hypot(pos.x - state.ship.x, pos.y - state.ship.y) < goal.planet.size + SHIP.interactRange - 10) {
        input = { tx: 0, ty: 0, scan: false, interact: true };
        // Hold still while surveying: brake against drift.
        const brake = steer(state, state.ship.x, state.ship.y, 0);
        input.tx = brake.tx; input.ty = brake.ty;
      }
    } else if (goal.type === 'mine') {
      if (state.cargo >= goal.count) return true;
      const rock = nearestRock(state);
      if (!rock) return false;
      input = steer(state, rock.pos.x, rock.pos.y, 300);
      if (rock.d < rock.rock.size + 34) {
        input = { tx: 0, ty: 0, scan: false, interact: true };
        const brake = steer(state, state.ship.x, state.ship.y, 0);
        input.tx = brake.tx; input.ty = brake.ty;
      }
    } else if (goal.type === 'investigate') {
      if (goal.anomaly.investigated) return true;
      if (!goal.anomaly.revealed) {
        const d = Math.hypot(goal.anomaly.x - state.ship.x, goal.anomaly.y - state.ship.y);
        if (d < SHIP.scanRange * 0.9 && !scanned) {
          input.scan = true;
          scanned = true;
        } else {
          input = steer(state, goal.anomaly.x, goal.anomaly.y, 320);
        }
      } else {
        input = steer(state, goal.anomaly.x, goal.anomaly.y, 300);
        if (Math.hypot(goal.anomaly.x - state.ship.x, goal.anomaly.y - state.ship.y) < SHIP.interactRange - 10) {
          input = { tx: 0, ty: 0, scan: false, interact: true };
          const brake = steer(state, state.ship.x, state.ship.y, 0);
          input.tx = brake.tx; input.ty = brake.ty;
        }
      }
    } else if (goal.type === 'dock') {
      const st = stationPos(state);
      input = steer(state, st.x, st.y, 260);
      if (state.ship.fuel >= 99.5 && state.ship.hull >= 99.5 && Math.hypot(st.x - state.ship.x, st.y - state.ship.y) < SHIP.dockRange) done = true;
    } else if (goal.type === 'goto') {
      input = steer(state, goal.x, goal.y, 320);
      if (Math.hypot(goal.x - state.ship.x, goal.y - state.ship.y) < goal.radius) done = true;
    } else if (goal.type === 'scan') {
      if (!scanned) { input.scan = true; scanned = true; }
      else done = true;
    }
    const ev = stepWorld(state, STEP, input);
    if (ev & (EVENT_WON | EVENT_LOST)) return goal.type === 'dock' ? true : false;
    if (done) return true;
  }
  return false;
}

/** Step the world a few frames with no input (lets a scan pulse expand). */
function idle(state, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (state.screen !== SCREEN_PLAY) break;
    stepWorld(state, STEP, { tx: 0, ty: 0, scan: false, interact: false });
  }
}

function planetById(state, id) {
  return state.planets.find((p) => p.id === id);
}

function anomalyById(state, id) {
  return state.anomalies.find((a) => a.id === id);
}

/**
 * Set `state` to the named scene and return the screen to draw over it.
 * Scenes: play (cover: survey + mine + scan, heading for Mirell),
 * play2 (belt mining), play3 (anomaly investigation), end (full expedition).
 */
export function stageShot(name, state) {
  state.screen = SCREEN_PLAY;
  if (name === 'play2') {
    runGoal(state, { type: 'mine', count: 8 }, 120);
    runGoal(state, { type: 'scan' }, 2);
    idle(state, 0.35);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'play3') {
    runGoal(state, { type: 'investigate', anomaly: anomalyById(state, 'ks9') }, 150);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    const order = ['cindral', 'thessa', 'karvok', 'mirell', 'ossuary', 'hollow'];
    for (const id of order) {
      runGoal(state, { type: 'survey', planet: planetById(state, id) }, 120);
      if (state.screen !== SCREEN_PLAY) break;
    }
    if (state.screen === SCREEN_PLAY) {
      runGoal(state, { type: 'investigate', anomaly: anomalyById(state, 'ks9') }, 150);
    }
    if (state.screen === SCREEN_PLAY) {
      runGoal(state, { type: 'dock' }, 120);
    }
    return { screen: state.screen };
  }
  // Default: play — the cover.
  runGoal(state, { type: 'survey', planet: planetById(state, 'cindral') }, 120);
  runGoal(state, { type: 'mine', count: 2 }, 90);
  runGoal(state, { type: 'scan' }, 2);
  idle(state, 0.35);
  const mirell = planetPos(planetById(state, 'mirell'));
  runGoal(state, { type: 'goto', x: mirell.x, y: mirell.y, radius: 620 }, 60);
  return { screen: SCREEN_PLAY };
}

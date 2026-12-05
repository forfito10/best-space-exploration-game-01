// VOIDLIGHT PROSPECTOR — the simulation. Pure logic, no DOM, no clock:
// every step advances a fixed dt, so the same seed + inputs replay identically.
import { ANOMALIES, BELT, COLORS, ECONOMY, FLARE, PLANETS, SHIP, STATION, WORLD } from './config.js';
import { angleTo, clamp, dist, mulberry32, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WON = 'won';
export const SCREEN_LOST = 'lost';

export function createWorld(seed = 1) {
  const rng = mulberry32(seed);
  const planets = PLANETS.map((p) => ({ ...p, angle: p.angle, charted: false }));
  const asteroids = [];
  for (let i = 0; i < BELT.count; i += 1) {
    const orbit = range(rng, BELT.inner, BELT.outer);
    const verts = [];
    const n = 6 + Math.floor(rng() * 3);
    for (let v = 0; v < n; v += 1) verts.push(range(rng, 0.7, 1.3));
    asteroids.push({
      orbit, angle: rng() * Math.PI * 2, speed: range(rng, 0.003, 0.007),
      size: range(rng, 10, 20), ore: BELT.orePerRock, verts, spin: range(rng, -0.4, 0.4), rot: rng() * Math.PI * 2,
    });
  }
  const anomalies = ANOMALIES.map((a) => ({ ...a, revealed: false, investigated: false }));
  // Seeded background: stars and nebula blobs, fixed for the run.
  const stars = [];
  for (let i = 0; i < 260; i += 1) stars.push({ x: range(rng, -WORLD.radius, WORLD.radius), y: range(rng, -WORLD.radius, WORLD.radius), r: range(rng, 0.6, 2.2), tw: range(rng, 0, Math.PI * 2) });
  const nebulae = [];
  const nebColors = ['rgba(90, 60, 160, 0.10)', 'rgba(30, 90, 140, 0.10)', 'rgba(160, 60, 90, 0.08)', 'rgba(40, 120, 110, 0.09)'];
  for (let i = 0; i < 9; i += 1) nebulae.push({ x: range(rng, -1900, 1900), y: range(rng, -1900, 1900), r: range(rng, 320, 640), color: nebColors[i % nebColors.length] });

  const stationPos = stationAt(0);
  const state = {
    seed, time: 0, screen: SCREEN_TITLE,
    ship: { x: stationPos.x + 120, y: stationPos.y + 60, vx: 0, vy: 0, angle: -0.6, fuel: SHIP.fuelMax, hull: SHIP.hullMax, thrusting: false },
    planets, asteroids, anomalies, stars, nebulae,
    stationAngle: STATION.angle,
    credits: ECONOMY.startCredits, cargo: 0,
    log: ['VOIDLIGHT PROSPECTOR — expedition launched.', 'Waystation Kestrel is home. Chart all six worlds, then dock.'],
    flare: { timer: 0, phase: 'calm', warned: false, burningLogged: false },
    pulses: [],
    waypoint: null,
    interact: null, // {kind, ref, progress, need}
    stranded: 0,
    loseReason: '',
    stats: { surveyed: 0, mined: 0, investigated: 0, scans: 0 },
    best: 0,
  };
  return state;
}

export function planetPos(p) {
  return { x: Math.cos(p.angle) * p.orbit, y: Math.sin(p.angle) * p.orbit };
}

export function asteroidPos(a) {
  return { x: Math.cos(a.angle) * a.orbit, y: Math.sin(a.angle) * a.orbit };
}

export function stationAt(angle) {
  return { x: Math.cos(angle) * STATION.orbit, y: Math.sin(angle) * STATION.orbit };
}

export function stationPos(state) {
  return stationAt(state.stationAngle);
}

function addLog(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

/** The nearest thing still worth visiting: used by the compass and the autopilot. */
export function nearestObjective(state) {
  const ship = state.ship;
  let best = null;
  const consider = (x, y, label, kind) => {
    const d = dist(ship.x, ship.y, x, y);
    if (best === null || d < best.d) best = { x, y, label, kind, d };
  };
  for (const p of state.planets) {
    if (!p.charted) { const pos = planetPos(p); consider(pos.x, pos.y, p.name, 'planet'); }
  }
  for (const a of state.anomalies) {
    if (a.revealed && !a.investigated) consider(a.x, a.y, a.name, 'anomaly');
  }
  if (state.planets.every((p) => p.charted)) {
    const s = stationPos(state);
    consider(s.x, s.y, 'Waystation Kestrel', 'station');
  }
  return best;
}

function nearestInteractable(state) {
  const ship = state.ship;
  for (const p of state.planets) {
    if (p.charted) continue;
    const pos = planetPos(p);
    if (dist(ship.x, ship.y, pos.x, pos.y) < p.size + SHIP.interactRange) {
      return { kind: 'survey', ref: p, label: `Surveying ${p.name}`, need: SHIP.surveyTime };
    }
  }
  for (const a of state.anomalies) {
    if (!a.revealed || a.investigated) continue;
    if (dist(ship.x, ship.y, a.x, a.y) < SHIP.interactRange) {
      return { kind: 'investigate', ref: a, label: `Investigating ${a.name}`, need: SHIP.investigateTime };
    }
  }
  if (state.cargo < SHIP.cargoMax) {
    for (const rock of state.asteroids) {
      if (rock.ore <= 0) continue;
      const pos = asteroidPos(rock);
      if (dist(ship.x, ship.y, pos.x, pos.y) < rock.size + 34) {
        return { kind: 'mine', ref: rock, label: 'Mining asteroid', need: SHIP.mineTime };
      }
    }
  }
  return null;
}

function finishInteract(state, it) {
  if (it.kind === 'survey') {
    it.ref.charted = true;
    state.credits += ECONOMY.surveyPay;
    state.stats.surveyed += 1;
    addLog(state, `${it.ref.blurb} (+${ECONOMY.surveyPay} cr)`);
  } else if (it.kind === 'mine') {
    it.ref.ore -= 1;
    state.cargo += 1;
    state.stats.mined += 1;
    addLog(state, it.ref.ore === 0 ? 'Asteroid depleted. Ore secured in the hold.' : `Ore secured. Hold ${state.cargo}/${SHIP.cargoMax}.`);
  } else if (it.kind === 'investigate') {
    it.ref.investigated = true;
    state.credits += ECONOMY.anomalyPay;
    state.stats.investigated += 1;
    addLog(state, `${it.ref.blurb} (+${ECONOMY.anomalyPay} cr)`);
  }
  state.interact = null;
}

function softCollide(state, cx, cy, radius, damageSpeed) {
  const ship = state.ship;
  const d = dist(ship.x, ship.y, cx, cy);
  const min = radius + SHIP.radius;
  if (d >= min || d === 0) return;
  const nx = (ship.x - cx) / d;
  const ny = (ship.y - cy) / d;
  ship.x = cx + nx * min;
  ship.y = cy + ny * min;
  const into = ship.vx * nx + ship.vy * ny;
  if (into < 0) {
    ship.vx -= into * nx * 1.4;
    ship.vy -= into * ny * 1.4;
    if (damageSpeed > 0 && -into > damageSpeed) {
      const dmg = Math.round((-into - damageSpeed) / 30);
      ship.hull = Math.max(0, ship.hull - dmg);
      addLog(state, `Hull scrape on approach — ${dmg} damage.`);
    }
  }
}

/**
 * Advance the world one fixed step. `input` is {tx, ty} thrust (-1..1),
 * {scan} edge-triggered, {interact} hold-to-work. Returns an event bitmask.
 */
export const EVENT_NONE = 0;
export const EVENT_WON = 1;
export const EVENT_LOST = 2;

export function stepWorld(state, dt, input) {
  if (state.screen !== SCREEN_PLAY) return EVENT_NONE;
  state.time += dt;
  const ship = state.ship;

  // --- solar flare cycle ---
  const fl = state.flare;
  fl.timer += dt;
  if (fl.phase === 'calm' && fl.timer > FLARE.period - FLARE.warn) {
    fl.phase = 'warn';
    fl.warned = true;
    addLog(state, 'WARNING: solar flare building — clear the inner system!');
  } else if (fl.phase === 'warn' && fl.timer > FLARE.period) {
    fl.phase = 'burn';
    fl.burningLogged = false;
  } else if (fl.phase === 'burn' && fl.timer > FLARE.period + FLARE.burn) {
    fl.phase = 'calm';
    fl.timer = 0;
  }
  if (fl.phase === 'burn') {
    const dStar = Math.hypot(ship.x, ship.y);
    if (dStar < FLARE.innerRadius) {
      ship.hull = Math.max(0, ship.hull - FLARE.dps * dt);
      if (!fl.burningLogged) {
        fl.burningLogged = true;
        addLog(state, 'Solar flare! Hull burning in the inner system!');
      }
    }
  }

  // --- orbits drift ---
  for (const p of state.planets) p.angle += p.speed * dt;
  for (const a of state.asteroids) { a.angle += a.speed * dt; a.rot += a.spin * dt; }
  state.stationAngle += 0.005 * dt;

  // --- thrust & drift ---
  const mag = Math.hypot(input.tx || 0, input.ty || 0);
  ship.thrusting = false;
  if (mag > 0.05 && ship.fuel > 0) {
    const nx = (input.tx || 0) / Math.max(mag, 1);
    const ny = (input.ty || 0) / Math.max(mag, 1);
    const power = Math.min(mag, 1);
    ship.vx += nx * SHIP.accel * power * dt;
    ship.vy += ny * SHIP.accel * power * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.thrustFuel * power * dt);
    ship.thrusting = true;
    ship.angle = Math.atan2(ship.vy, ship.vx);
  }
  const damp = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx *= SHIP.maxSpeed / speed;
    ship.vy *= SHIP.maxSpeed / speed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The system has an edge: the ship turns back rather than vanishing.
  const r = Math.hypot(ship.x, ship.y);
  if (r > WORLD.radius) {
    ship.x *= WORLD.radius / r;
    ship.y *= WORLD.radius / r;
    ship.vx *= -0.4;
    ship.vy *= -0.4;
    addLog(state, 'Edge of the charted system — turning back.');
  }

  // --- collisions ---
  softCollide(state, 0, 0, WORLD.starRadius, 200);
  for (const p of state.planets) {
    const pos = planetPos(p);
    softCollide(state, pos.x, pos.y, p.size, 240);
  }
  for (const rock of state.asteroids) {
    const pos = asteroidPos(rock);
    softCollide(state, pos.x, pos.y, rock.size, 0);
  }

  // --- scan pulse ---
  if (input.scan && ship.fuel >= SHIP.scanFuel) {
    ship.fuel -= SHIP.scanFuel;
    state.stats.scans += 1;
    state.pulses.push({ x: ship.x, y: ship.y, r: 10, max: SHIP.scanRange });
    let found = 0;
    for (const a of state.anomalies) {
      if (!a.revealed && dist(ship.x, ship.y, a.x, a.y) <= SHIP.scanRange) {
        a.revealed = true;
        found += 1;
        addLog(state, `Scan contact: ${a.name}.`);
      }
    }
    if (found === 0) addLog(state, 'Scan pulse: nothing new in range.');
  }
  // An anomaly also gives itself away up close.
  for (const a of state.anomalies) {
    if (!a.revealed && dist(ship.x, ship.y, a.x, a.y) < 320) {
      a.revealed = true;
      addLog(state, `Something is out there: ${a.name}.`);
    }
  }
  for (const pulse of state.pulses) pulse.r += 900 * dt;
  state.pulses = state.pulses.filter((p) => p.r < p.max);

  // --- hold-E work ---
  if (input.interact) {
    if (!state.interact) {
      const target = nearestInteractable(state);
      if (target) state.interact = { ...target, progress: 0 };
    }
    if (state.interact) {
      const still = nearestInteractable(state);
      const same = still && still.kind === state.interact.kind && still.ref === state.interact.ref;
      if (!same) {
        state.interact = null;
      } else {
        state.interact.progress += dt;
        if (state.interact.progress >= state.interact.need) finishInteract(state, state.interact);
      }
    }
  } else {
    state.interact = null;
  }

  // --- docking at Waystation Kestrel ---
  const st = stationPos(state);
  const dStation = dist(ship.x, ship.y, st.x, st.y);
  if (dStation < SHIP.dockRange && speed < 120) {
    let docked = false;
    if (ship.fuel < SHIP.fuelMax) { ship.fuel = SHIP.fuelMax; docked = true; }
    if (ship.hull < SHIP.hullMax) { ship.hull = SHIP.hullMax; docked = true; }
    if (state.cargo > 0) {
      const pay = state.cargo * ECONOMY.orePrice;
      state.credits += pay;
      addLog(state, `Sold ${state.cargo} ore at Kestrel (+${pay} cr).`);
      state.cargo = 0;
      docked = true;
    }
    if (docked) addLog(state, 'Docked at Waystation Kestrel — refuelled, repaired.');
    if (state.planets.every((p) => p.charted)) {
      state.screen = SCREEN_WON;
      state.best = state.credits;
      addLog(state, `EXPEDITION COMPLETE — all six worlds charted. ${state.credits} credits banked.`);
      return EVENT_WON;
    }
  }

  // --- losing ---
  if (ship.hull <= 0) {
    state.screen = SCREEN_LOST;
    state.loseReason = 'Hull breached — the VOIDLIGHT is lost.';
    addLog(state, state.loseReason);
    return EVENT_LOST;
  }
  if (ship.fuel <= 0 && speed < 20 && dStation > 220) {
    state.stranded += dt;
    if (state.stranded > 3) {
      state.screen = SCREEN_LOST;
      state.loseReason = 'Out of fuel, adrift far from Kestrel.';
      addLog(state, state.loseReason);
      return EVENT_LOST;
    }
  } else {
    state.stranded = 0;
  }
  return EVENT_NONE;
}

export { COLORS };

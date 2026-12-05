// VOIDLIGHT PROSPECTOR — configuration for the Veil Reach star system.
// All tuning lives here so the sim (world.js) and the renderer (render.js)
// agree on every number. Nothing here touches the network or the clock.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const WORLD = { radius: 2400, starRadius: 150 };

export const SHIP = {
  radius: 14,
  accel: 300,
  maxSpeed: 430,
  drag: 0.12, // per second, gentle: the ship drifts like a real spacecraft
  fuelMax: 100,
  thrustFuel: 0.32, // fuel per second of full thrust
  scanFuel: 1.5,
  hullMax: 100,
  cargoMax: 24,
  interactRange: 86,
  dockRange: 90,
  scanRange: 780,
  surveyTime: 1.4, // seconds holding E beside a world
  mineTime: 0.8, // seconds per ore
  investigateTime: 1.6,
};

// Credits: surveying pays for the chart, ore sells at the station, anomalies pay best.
export const ECONOMY = { surveyPay: 120, orePrice: 25, anomalyPay: 250, startCredits: 100 };

// A solar flare builds, warns, then burns anything close to the star.
export const FLARE = { period: 48, warn: 6, burn: 4, innerRadius: 950, dps: 6 };

export const STATION = { name: 'Waystation Kestrel', orbit: 430, angle: -2.4, radius: 26 };

// Six worlds, each with its own look, orbit and survey flavour text.
export const PLANETS = [
  { id: 'cindral', name: 'Cindral', kind: 'Desert world', orbit: 560, speed: 0.021, size: 34, color: '#d9a05b', dark: '#8a5a28', angle: 0.6, blurb: 'Dune seas and glass storms. Charted.' },
  { id: 'thessa', name: 'Thessa', kind: 'Ocean world', orbit: 820, speed: 0.016, size: 38, color: '#3f8fd2', dark: '#1d4e7e', angle: 2.4, blurb: 'One endless ocean, storm-eyed. Charted.' },
  { id: 'karvok', name: 'Karvok', kind: 'Volcanic world', orbit: 1060, speed: 0.012, size: 30, color: '#c2452d', dark: '#6e1f10', angle: 4.1, blurb: 'Lava rivers under ash skies. Charted.' },
  { id: 'mirell', name: 'Mirell', kind: 'Ringed giant', orbit: 1400, speed: 0.009, size: 62, color: '#c9a86a', dark: '#7a5c2e', angle: 1.2, rings: true, blurb: 'A gas giant wearing a bright ring. Charted.' },
  { id: 'ossuary', name: 'Ossuary', kind: 'Ice world', orbit: 1720, speed: 0.007, size: 36, color: '#cfe8f2', dark: '#7fa8bd', angle: 5.3, blurb: 'Glaciers over a black sea. Charted.' },
  { id: 'hollow', name: 'The Hollow', kind: 'Rogue world', orbit: 2080, speed: 0.004, size: 30, color: '#8d7fb8', dark: '#4a3f73', angle: 3.3, blurb: 'A wanderer with no sun of its own. Charted.' },
];

export const BELT = { inner: 1180, outer: 1300, count: 26, orePerRock: 3 };

// Three hidden anomalies: invisible until a scan pulse (or close approach) reveals them.
export const ANOMALIES = [
  { id: 'ks9', name: 'Derelict freighter KS-9', kind: 'derelict', x: 640, y: -980, blurb: 'KS-9, silent for forty years. Her hold is intact.' },
  { id: 'monolith', name: 'The Pale Monolith', kind: 'monolith', x: -1240, y: 620, blurb: 'A slab that hums in no known language.' },
  { id: 'beacon', name: 'Ancient beacon', kind: 'beacon', x: 300, y: 1560, blurb: 'A beacon older than the station, still pulsing.' },
];

export const COLORS = {
  space: '#04060f',
  panel: 'rgba(6, 14, 28, 0.82)',
  panelEdge: 'rgba(120, 180, 255, 0.35)',
  text: '#dfe9f5',
  dim: '#8fa3bd',
  accent: '#ffd166',
  good: '#7ee787',
  warn: '#ff9f43',
  bad: '#ff5d5d',
  fuel: '#4cc9f0',
  hull: '#7ee787',
};

// VOIDLIGHT PROSPECTOR — all canvas drawing. Reads state, writes pixels; no logic here.
import { COLORS, FLARE, SHIP, STATION, VIEW, WORLD } from './config.js';
import { asteroidPos, nearestObjective, planetPos, stationPos } from './world.js';
import { clamp } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WON = 'won';
export const SCREEN_LOST = 'lost';

const ZOOM = 0.5;
export { ZOOM };

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = COLORS.text;
  ctx.font = '11px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

function drawPlanet(ctx, p, pos) {
  const { x, y } = pos;
  const g = ctx.createRadialGradient(x - p.size * 0.35, y - p.size * 0.35, p.size * 0.1, x, y, p.size);
  g.addColorStop(0, p.color);
  g.addColorStop(1, p.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, p.size, 0, Math.PI * 2);
  ctx.fill();
  // Surface marks, placed by cheap deterministic hashes of the planet id.
  ctx.fillStyle = p.dark;
  let seed = 0;
  for (const ch of p.id) seed = (seed * 31 + ch.charCodeAt(0)) % 997;
  for (let i = 0; i < 5; i += 1) {
    seed = (seed * 73 + 41) % 997;
    const a = (seed / 997) * Math.PI * 2;
    const rr = p.size * (0.25 + ((seed % 50) / 100) * 0.6);
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr, p.size * 0.14, 0, Math.PI * 2);
    ctx.fill();
  }
  if (p.id === 'thessa') {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y - p.size * 0.25, p.size * 0.55, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y + p.size * 0.3, p.size * 0.45, Math.PI * 0.15, Math.PI * 0.7); ctx.stroke();
  }
  if (p.id === 'karvok') {
    ctx.strokeStyle = '#ff7b2f';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - p.size * 0.6, y + p.size * 0.2); ctx.lineTo(x, y - p.size * 0.1); ctx.lineTo(x + p.size * 0.5, y + p.size * 0.35); ctx.stroke();
  }
  if (p.id === 'ossuary') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(x, y - p.size * 0.72, p.size * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y + p.size * 0.75, p.size * 0.36, 0, Math.PI * 2); ctx.fill();
  }
  if (p.rings) {
    ctx.strokeStyle = 'rgba(220, 190, 130, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(x, y, p.size * 1.7, p.size * 0.42, -0.35, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(220, 190, 130, 0.4)';
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.ellipse(x, y, p.size * 1.85, p.size * 0.5, -0.35, 0, Math.PI * 2); ctx.stroke();
  }
  // Label + charted state.
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = p.charted ? COLORS.good : COLORS.text;
  ctx.fillText(p.charted ? `${p.name} — CHARTED` : p.name, x, y + p.size + 8);
  ctx.font = '11px monospace';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(p.kind, x, y + p.size + 25);
}

function drawAnomaly(ctx, a, time) {
  const { x, y } = a;
  ctx.save();
  ctx.translate(x, y);
  if (a.kind === 'derelict') {
    ctx.fillStyle = '#9aa7b5';
    ctx.fillRect(-26, -8, 52, 16);
    ctx.fillStyle = '#5d6b7a';
    ctx.fillRect(14, -4, 16, 8);
    ctx.fillStyle = Math.floor(time * 2) % 2 === 0 ? '#ff5d5d' : '#7a1f1f';
    ctx.beginPath(); ctx.arc(-18, 0, 3, 0, Math.PI * 2); ctx.fill();
  } else if (a.kind === 'monolith') {
    ctx.fillStyle = '#2a2f45';
    ctx.fillRect(-9, -30, 18, 60);
    ctx.strokeStyle = 'rgba(180, 200, 255, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-9, -30, 18, 60);
    ctx.fillStyle = '#b9c8ff';
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
  } else {
    const pulse = 0.6 + 0.4 * Math.sin(time * 2.5);
    ctx.fillStyle = `rgba(255, 209, 102, ${pulse})`;
    ctx.beginPath();
    ctx.moveTo(0, -22); ctx.lineTo(12, 0); ctx.lineTo(0, 22); ctx.lineTo(-12, 0);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // Skip the label where the objectives panel covers it (top right).
  if (x > VIEW.width - 340 && y < 150) return;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = a.investigated ? COLORS.good : COLORS.accent;
  ctx.fillText(a.investigated ? `${a.name} — DONE` : a.name, x, y + 36);
}

function drawShip(ctx, state, toScreen) {
  const ship = state.ship;
  const p = toScreen(ship.x, ship.y);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    ctx.fillStyle = '#ff9f43';
    const flicker = 3 + 3 * Math.sin(state.time * 31);
    ctx.beginPath();
    ctx.moveTo(-12, -6); ctx.lineTo(-24 - flicker, 0); ctx.lineTo(-12, 6);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#e8eef7';
  ctx.beginPath();
  ctx.moveTo(18, 0); ctx.lineTo(-12, -11); ctx.lineTo(-6, 0); ctx.lineTo(-12, 11);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4cc9f0';
  ctx.beginPath(); ctx.arc(2, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Course line to the waypoint.
  if (state.waypoint) {
    const w = toScreen(state.waypoint.x, state.waypoint.y);
    ctx.strokeStyle = 'rgba(76, 201, 240, 0.7)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(w.x, w.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = COLORS.fuel;
    ctx.beginPath(); ctx.arc(w.x, w.y, 8, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawMinimap(ctx, state) {
  const mx = VIEW.width - 216, my = VIEW.height - 156, mw = 200, mh = 140;
  panel(ctx, mx, my, mw, mh);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '11px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('STAR CHART', mx + 8, my + 6);
  const scale = (mw - 16) / (WORLD.radius * 2);
  const ox = mx + 8 + WORLD.radius * scale;
  const oy = my + 22 + (mh - 30) / 2;
  const dot = (x, y, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(ox + x * scale, oy + y * scale, r, 0, Math.PI * 2); ctx.fill();
  };
  dot(0, 0, 5, '#ffd166');
  for (const p of state.planets) {
    const pos = planetPos(p);
    dot(pos.x, pos.y, 3, p.charted ? COLORS.good : p.color);
  }
  const st = stationPos(state);
  dot(st.x, st.y, 3, '#4cc9f0');
  for (const a of state.anomalies) {
    if (a.revealed && !a.investigated) dot(a.x, a.y, 3, COLORS.accent);
  }
  dot(state.ship.x, state.ship.y, 3.5, '#ffffff');
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.arc(ox + state.ship.x * scale, oy + state.ship.y * scale, 6, 0, Math.PI * 2); ctx.stroke();
}

function drawHud(ctx, state) {
  const ship = state.ship;
  // Top bar: credits, cargo, fuel, hull.
  panel(ctx, 12, 12, 430, 64);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`CREDITS ${state.credits}`, 24, 22);
  ctx.fillText(`CARGO ${state.cargo}/${SHIP.cargoMax} ore`, 200, 22);
  bar(ctx, 24, 48, 180, 14, ship.fuel / SHIP.fuelMax, COLORS.fuel, `FUEL ${Math.ceil(ship.fuel)}`);
  bar(ctx, 224, 48, 180, 14, ship.hull / SHIP.hullMax, ship.hull < 30 ? COLORS.bad : COLORS.hull, `HULL ${Math.ceil(ship.hull)}`);

  // Objectives, top right.
  const charted = state.planets.filter((p) => p.charted).length;
  panel(ctx, VIEW.width - 312, 12, 300, 118);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 13px monospace';
  ctx.fillText('EXPEDITION', VIEW.width - 300, 22);
  ctx.font = '12px monospace';
  ctx.fillStyle = charted === 6 ? COLORS.good : COLORS.text;
  ctx.fillText(`Chart worlds  ${charted}/6`, VIEW.width - 300, 44);
  ctx.fillStyle = state.anomalies.some((a) => a.investigated) ? COLORS.good : COLORS.text;
  ctx.fillText(`Anomalies  ${state.anomalies.filter((a) => a.investigated).length}/3`, VIEW.width - 300, 62);
  ctx.fillStyle = state.cargo > 0 ? COLORS.accent : COLORS.text;
  ctx.fillText(`Ore in hold  ${state.cargo}`, VIEW.width - 300, 80);
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(charted === 6 ? 'Dock at Kestrel to finish!' : 'E surveys · SPACE scans · click to fly', VIEW.width - 300, 102);

  // Compass to the nearest uncharted objective, top centre.
  const obj = nearestObjective(state);
  if (obj) {
    const cx = VIEW.width / 2, cy = 30;
    const ang = Math.atan2(obj.y - ship.y, obj.x - ship.x);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = COLORS.accent;
    ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-8, -7); ctx.lineTo(-8, 7); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = COLORS.text;
    ctx.font = '12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${obj.label} — ${Math.round(obj.d)}u`, cx, cy + 16);
  }

  // Discovery log, bottom left.
  const lines = state.log.slice(-6);
  panel(ctx, 12, VIEW.height - 24 - lines.length * 18 - 26, 470, lines.length * 18 + 26);
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', 24, VIEW.height - 18 - lines.length * 18 - 28);
  ctx.font = '12px monospace';
  lines.forEach((line, i) => {
    ctx.fillStyle = i === lines.length - 1 ? COLORS.text : COLORS.dim;
    ctx.fillText(line.slice(0, 62), 24, VIEW.height - 18 - (lines.length - 1 - i) * 18 - 14);
  });

  // Work progress.
  if (state.interact) {
    const w = 260, x = (VIEW.width - w) / 2, y = VIEW.height - 210;
    panel(ctx, x, y, w, 34);
    ctx.fillStyle = COLORS.text;
    ctx.font = '12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(state.interact.label, x + 10, y + 6);
    bar(ctx, x + 10, y + 20, w - 20, 8, state.interact.progress / state.interact.need, COLORS.accent, '');
  }

  // Flare warning banner.
  if (state.flare.phase === 'warn') {
    ctx.fillStyle = 'rgba(255, 93, 93, 0.9)';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('!! SOLAR FLARE INCOMING — CLEAR THE INNER SYSTEM !!', VIEW.width / 2, 96);
  } else if (state.flare.phase === 'burn') {
    ctx.fillStyle = 'rgba(255, 93, 93, 0.9)';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('!! SOLAR FLARE BURNING !!', VIEW.width / 2, 96);
  }

  drawMinimap(ctx, state);
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(2, 5, 12, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = accent;
  ctx.font = 'bold 44px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(title, VIEW.width / 2, 220);
  ctx.fillStyle = COLORS.text;
  ctx.font = '16px monospace';
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 300 + i * 28));
}

export function draw(state, ctx) {
  const ship = state.ship;
  // Camera follows the ship.
  const camX = ship.x - VIEW.width / 2 / ZOOM;
  const camY = ship.y - VIEW.height / 2 / ZOOM;
  const toScreen = (x, y) => ({ x: (x - camX) * ZOOM, y: (y - camY) * ZOOM });

  ctx.fillStyle = COLORS.space;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Nebulae, slight parallax against the camera.
  for (const n of state.nebulae) {
    const p = toScreen(n.x * 0.85, n.y * 0.85);
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, n.r * ZOOM);
    g.addColorStop(0, n.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, n.r * ZOOM, 0, Math.PI * 2); ctx.fill();
  }
  // Starfield.
  for (const s of state.stars) {
    const p = toScreen(s.x, s.y);
    if (p.x < -5 || p.x > VIEW.width + 5 || p.y < -5 || p.y > VIEW.height + 5) continue;
    ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.3 * Math.abs(Math.sin(state.time * 0.7 + s.tw))})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, s.r, 0, Math.PI * 2); ctx.fill();
  }

  ctx.save();
  // Orbit guides.
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.10)';
  ctx.lineWidth = 1;
  for (const p of state.planets) {
    const c = toScreen(0, 0);
    ctx.beginPath(); ctx.arc(c.x, c.y, p.orbit * ZOOM, 0, Math.PI * 2); ctx.stroke();
  }
  // Scan pulses.
  for (const pulse of state.pulses) {
    const p = toScreen(pulse.x, pulse.y);
    ctx.strokeStyle = `rgba(76, 201, 240, ${0.8 * (1 - pulse.r / pulse.max)})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, pulse.r * ZOOM, 0, Math.PI * 2); ctx.stroke();
  }
  // The star, with a flare glow while it burns.
  const star = toScreen(0, 0);
  const flareGlow = state.flare.phase === 'burn' ? 1.6 : state.flare.phase === 'warn' ? 1.25 : 1;
  const sg = ctx.createRadialGradient(star.x, star.y, 0, star.x, star.y, WORLD.starRadius * ZOOM * 2.2 * flareGlow);
  sg.addColorStop(0, 'rgba(255, 214, 120, 0.95)');
  sg.addColorStop(0.35, 'rgba(255, 150, 60, 0.55)');
  sg.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.arc(star.x, star.y, WORLD.starRadius * ZOOM * 2.2 * flareGlow, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd678';
  ctx.beginPath(); ctx.arc(star.x, star.y, WORLD.starRadius * ZOOM, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(star.x, star.y, WORLD.starRadius * ZOOM * 0.7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  const starLabelY = star.y + WORLD.starRadius * ZOOM + 10;
  if (starLabelY > 110 && starLabelY < VIEW.height - 20) ctx.fillText('VEIL PRIME', star.x, starLabelY);

  // Station.
  const st = toScreen(...Object.values(stationPos(state)));
  ctx.fillStyle = '#4cc9f0';
  ctx.beginPath(); ctx.arc(st.x, st.y, STATION.radius * ZOOM + 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0b2036';
  ctx.beginPath(); ctx.arc(st.x, st.y, STATION.radius * ZOOM, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#4cc9f0';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(st.x - 26, st.y); ctx.lineTo(st.x + 26, st.y); ctx.stroke();
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 12px monospace';
  ctx.fillText('WAYSTATION KESTREL', st.x, st.y + 34);

  // Planets.
  for (const p of state.planets) {
    const pos = planetPos(p);
    drawPlanet(ctx, p, toScreen(pos.x, pos.y));
  }
  // Asteroid belt.
  for (const rock of state.asteroids) {
    const pos = asteroidPos(rock);
    const p = toScreen(pos.x, pos.y);
    if (p.x < -30 || p.x > VIEW.width + 30 || p.y < -30 || p.y > VIEW.height + 30) continue;
    ctx.fillStyle = rock.ore > 0 ? '#8b93a1' : '#565e6d';
    ctx.beginPath();
    for (let i = 0; i < rock.verts.length; i += 1) {
      const a = rock.rot + (i / rock.verts.length) * Math.PI * 2;
      const rr = rock.size * rock.verts[i] * ZOOM;
      const vx = p.x + Math.cos(a) * rr;
      const vy = p.y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
    }
    ctx.closePath(); ctx.fill();
    if (rock.ore > 0) {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Anomalies, only once revealed.
  for (const a of state.anomalies) {
    if (!a.revealed) continue;
    const p = toScreen(a.x, a.y);
    drawAnomaly(ctx, { ...a, x: p.x, y: p.y }, state.time);
  }
  drawShip(ctx, state, toScreen);
  ctx.restore();

  // HUD is screen-space.
  drawHud(ctx, state);

  if (state.screen === SCREEN_TITLE) {
    overlay(ctx, 'VOIDLIGHT PROSPECTOR', [
      'Chart all six worlds of the Veil Reach. Mine the belt. Find what hides.',
      'WASD / arrows — thrust    Click — set course    SPACE — scan pulse',
      'Hold E — survey / mine / investigate    P — pause    M — mute    R — restart',
      'Dock at Waystation Kestrel when all six worlds are charted to finish.',
      '',
      'Press ENTER or click to launch',
    ], COLORS.accent);
  } else if (state.screen === SCREEN_PAUSED) {
    overlay(ctx, 'PAUSED', ['Press P to resume.'], COLORS.text);
  } else if (state.screen === SCREEN_WON) {
    overlay(ctx, 'EXPEDITION COMPLETE', [
      `All six worlds charted. ${state.credits} credits banked.`,
      `Surveys ${state.stats.surveyed} · Ore mined ${state.stats.mined} · Anomalies ${state.stats.investigated}/3 · Scans ${state.stats.scans}`,
      'The Veil Reach is on the charts now. Press R to fly again.',
    ], COLORS.good);
  } else if (state.screen === SCREEN_LOST) {
    overlay(ctx, 'EXPEDITION LOST', [state.loseReason, 'Press R to try again.'], COLORS.bad);
  }
}

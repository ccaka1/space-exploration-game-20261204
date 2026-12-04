// All drawing: the star map, the ship, and the HUD (resources, log, minimap).
// One canvas, no images, no network — every pixel is drawn from the world.
import { DOCK_RADIUS, MINE_RADIUS, SURVEY_RADIUS, VIEW, WORLD } from './config.js';
import { clamp, distance } from './random.js';
import { currentObjective, formatTime } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_COMPLETE = 'complete';

function camera(world) {
  const ship = world.ship;
  return {
    x: clamp(ship.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
    y: clamp(ship.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
  };
}

function drawBackground(ctx, world, cam) {
  ctx.fillStyle = '#070a18';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (const n of world.nebulae) {
    const x = n.x - cam.x;
    const y = n.y - cam.y;
    if (x < -n.radius || x > VIEW.width + n.radius || y < -n.radius || y > VIEW.height + n.radius) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, n.radius);
    g.addColorStop(0, n.color);
    g.addColorStop(1, 'rgba(7,10,24,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, n.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of world.stars) {
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    if (x < 0 || x > VIEW.width || y < 0 || y > VIEW.height) continue;
    ctx.globalAlpha = s.bright;
    ctx.fillStyle = '#dfe8ff';
    ctx.fillRect(x, y, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawPlanet(ctx, planet, cam, time) {
  const x = planet.x - cam.x;
  const y = planet.y - cam.y;
  if (x < -220 || x > VIEW.width + 220 || y < -220 || y > VIEW.height + 220) return;
  // Survey ring while the world is still uncharted.
  if (!planet.surveyed) {
    ctx.strokeStyle = 'rgba(120,200,255,0.35)';
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(x, y, planet.radius + SURVEY_RADIUS * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (planet.ring) {
    ctx.strokeStyle = 'rgba(201,167,232,0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(x, y, planet.radius + 26, (planet.radius + 26) * 0.28, -0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  const g = ctx.createRadialGradient(x - planet.radius * 0.35, y - planet.radius * 0.4, planet.radius * 0.1, x, y, planet.radius);
  g.addColorStop(0, planet.color);
  g.addColorStop(1, planet.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, planet.radius, 0, Math.PI * 2);
  ctx.fill();
  // Surface markings.
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, planet.radius * 0.62, 0.4 + time * 0.02, 2.2 + time * 0.02);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, planet.radius * 0.35, 2.6, 4.4);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(planet.name, x, y - planet.radius - 12);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = planet.surveyed ? '#8fe6a0' : '#ffd479';
  ctx.fillText(planet.surveyed ? '✓ surveyed' : planet.kind, x, y + planet.radius + 18);
}

function drawAsteroid(ctx, a, cam) {
  const x = a.x - cam.x;
  const y = a.y - cam.y;
  if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a.angle);
  ctx.fillStyle = a.mined ? '#3a3f4a' : '#8d94a3';
  ctx.strokeStyle = '#5a6172';
  ctx.beginPath();
  for (let i = 0; i < a.points.length; i += 1) {
    const ang = (i / a.points.length) * Math.PI * 2;
    const r = a.radius * a.points[i];
    if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
    else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  if (!a.mined) {
    ctx.fillStyle = '#ffd479';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Ti', x, y - a.radius - 6);
  }
}

function drawStation(ctx, s, cam) {
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  if (x < -160 || x > VIEW.width + 160 || y < -160 || y > VIEW.height + 160) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(s.angle);
  ctx.fillStyle = '#c8ccd6';
  ctx.fillRect(-46, -10, 92, 20);
  ctx.fillStyle = '#7e8598';
  ctx.fillRect(-14, -26, 28, 52);
  ctx.fillStyle = '#ffd479';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,212,121,0.4)';
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(x, y, DOCK_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(s.name, x, y - 58);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#ffd479';
  ctx.fillText('dock · trade · refuel', x, y + 72);
}

function drawAnomaly(ctx, a, cam) {
  const x = a.x - cam.x;
  const y = a.y - cam.y;
  if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) return;
  const pulse = 0.5 + 0.5 * Math.sin(a.pulse * 2);
  ctx.strokeStyle = `rgba(190,140,255,${0.35 + pulse * 0.4})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 26 + pulse * 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#c9a7e8';
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.fillStyle = '#e6d4ff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(a.surveyed ? '✓ studied' : a.name, x, y - 42);
}

function drawShip(ctx, world, cam) {
  const ship = world.ship;
  const x = ship.x - cam.x;
  const y = ship.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle + Math.PI / 2);
  if (ship.thrusting && world.fuel > 0) {
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(0, 26);
    ctx.lineTo(6, 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8ecf5';
  ctx.strokeStyle = '#3d4a6b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(12, 12);
  ctx.lineTo(0, 6);
  ctx.lineTo(-12, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#54c8ff';
  ctx.beginPath();
  ctx.arc(0, -4, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Waypoint marker.
  if (world.waypoint) {
    const wx = world.waypoint.x - cam.x;
    const wy = world.waypoint.y - cam.y;
    ctx.strokeStyle = 'rgba(84,200,255,0.8)';
    ctx.beginPath();
    ctx.arc(wx, wy, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx - 16, wy);
    ctx.lineTo(wx + 16, wy);
    ctx.moveTo(wx, wy - 16);
    ctx.lineTo(wx, wy + 16);
    ctx.stroke();
  }
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 2, y + 2, (w - 4) * clamp(frac, 0, 1), h - 4);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h / 2 + 4);
}

function drawHud(ctx, world) {
  ctx.fillStyle = 'rgba(5,8,20,0.72)';
  ctx.fillRect(0, 0, VIEW.width, 46);
  ctx.textAlign = 'left';
  bar(ctx, 14, 10, 210, 26, world.fuel / 100, world.fuel < 25 ? '#ff5d5d' : '#54c8ff', `FUEL ${Math.round(world.fuel)}`);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  const cargo = world.cargo;
  ctx.fillText(`◈ ${world.credits} cr`, 244, 28);
  ctx.fillText(`Ti ${cargo.titanium} · He-3 ${cargo.helium} · Artifacts ${cargo.artifact}`, 360, 28);
  ctx.fillText(`Worlds ${world.surveyedCount}/6`, 640, 28);
  ctx.fillText(`⧗ ${formatTime(world.time)}`, 760, 28);
  const objective = currentObjective(world);
  ctx.fillStyle = '#ffd479';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`Objective: ${objective.label}`, 880, 28);

  // Discovery log, bottom-left.
  const logH = 24 + world.log.length * 18;
  ctx.fillStyle = 'rgba(5,8,20,0.66)';
  ctx.fillRect(14, VIEW.height - 14 - logH, 560, logH);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText("CAPTAIN'S LOG", 26, VIEW.height - logH + 4);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#dfe8ff';
  world.log.forEach((entry, i) => {
    ctx.fillText(`[${formatTime(entry.t)}] ${entry.text}`, 26, VIEW.height - logH + 24 + i * 18);
  });

  drawMinimap(ctx, world);
}

function drawMinimap(ctx, world) {
  const mw = 190;
  const mh = 122;
  const mx = VIEW.width - mw - 14;
  const my = 58;
  const sx = mw / WORLD.width;
  const sy = mh / WORLD.height;
  ctx.fillStyle = 'rgba(5,8,20,0.72)';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(mx, my, mw, mh);
  for (const p of world.planets) {
    ctx.fillStyle = p.surveyed ? '#8fe6a0' : p.color;
    ctx.beginPath();
    ctx.arc(mx + p.x * sx, my + p.y * sy, p.surveyed ? 4 : 5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of world.stations) {
    ctx.fillStyle = '#ffd479';
    ctx.fillRect(mx + s.x * sx - 3, my + s.y * sy - 3, 6, 6);
  }
  for (const a of world.anomalies) {
    if (!a.surveyed) {
      ctx.fillStyle = '#c9a7e8';
      ctx.beginPath();
      ctx.arc(mx + a.x * sx, my + a.y * sy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(mx + world.ship.x * sx, my + world.ship.y * sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('STAR CHART', mx, my + mh + 14);
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(4,6,16,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(title, VIEW.width / 2, VIEW.height / 2 - 70);
  ctx.fillStyle = '#dfe8ff';
  ctx.font = '17px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, VIEW.height / 2 - 20 + i * 28);
  });
}

export function drawWorld(ctx, world, screen) {
  const cam = camera(world);
  drawBackground(ctx, world, cam);
  for (const p of world.planets) drawPlanet(ctx, p, cam, world.time);
  for (const a of world.asteroids) drawAsteroid(ctx, a, cam);
  for (const s of world.stations) drawStation(ctx, s, cam);
  for (const a of world.anomalies) drawAnomaly(ctx, a, cam);
  drawShip(ctx, world, cam);
  drawHud(ctx, world);

  if (screen === SCREEN_TITLE) {
    overlay(ctx, 'STARLIGHT SALVAGE', [
      'A salvage captain, six uncharted worlds, one rust-bucket ship.',
      'Fly with WASD or arrow keys — or click the map to set a course.',
      'Survey worlds (fly close), mine asteroids, study anomalies,',
      'then dock at a station to sell cargo. Survey all six worlds',
      'and bank 600 credits to complete the mission.',
      'Press ENTER or click to launch.',
    ], '#ffd479');
  } else if (screen === SCREEN_COMPLETE) {
    overlay(ctx, 'MISSION COMPLETE', [
      `All six worlds surveyed · ${world.credits} credits banked · ${formatTime(world.time)} on the clock`,
      `${world.minedCount} asteroids mined · ${world.trades} trades closed · ${world.artifactsFound} artifacts recovered`,
      'The salvage fleet is coming home. Press R to fly again.',
    ], '#8fe6a0');
  } else if (screen === SCREEN_OVER) {
    overlay(ctx, 'ADRIFT', [
      'Fuel exhausted — the Salvager drifts dark among the stars.',
      `Worlds surveyed ${world.surveyedCount}/6 · ${world.credits} credits banked`,
      'Press R to refit and try again.',
    ], '#ff8d8d');
  }
}

// Interaction hint: what the E key would do right now.
export function nearbyAction(world) {
  const ship = world.ship;
  for (const p of world.planets) {
    if (!p.surveyed && distance(ship.x, ship.y, p.x, p.y) < p.radius + SURVEY_RADIUS) return `Survey ${p.name}`;
  }
  for (const a of world.asteroids) {
    if (!a.mined && distance(ship.x, ship.y, a.x, a.y) < a.radius + MINE_RADIUS) return 'Mine titanium';
  }
  for (const a of world.anomalies) {
    if (!a.surveyed && distance(ship.x, ship.y, a.x, a.y) < 110) return `Study ${a.name}`;
  }
  for (const s of world.stations) {
    if (distance(ship.x, ship.y, s.x, s.y) < DOCK_RADIUS) return `Dock at ${s.name}`;
  }
  return null;
}

export { VIEW, WORLD };

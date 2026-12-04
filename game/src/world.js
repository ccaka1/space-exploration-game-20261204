// The world: a seeded star map, the ship, and the rules that move it.
// Everything here is pure simulation at a fixed step, so a screenshot scene
// can play the real rules forward and always land on the same frame.
import {
  ANOMALY_COUNT, ANOMALY_RADIUS, ASTEROID_COUNT, DOCK_RADIUS, MINE_FUEL,
  MINE_RADIUS, MINE_YIELD, MISSION_CREDITS, PLANET_COUNT, PRICES, SHIP,
  STATION_COUNT, STEP, SURVEY_RADIUS, WORLD,
} from './config.js';
import { clamp, createRandom, distance, pick, range, rangeInt } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_COMPLETE = 1 << 0; // mission complete
export const EVENT_STRANDED = 1 << 1; // out of fuel, drifting
export const EVENT_SURVEY = 1 << 2;
export const EVENT_MINE = 1 << 3;
export const EVENT_TRADE = 1 << 4;
export const EVENT_ANOMALY = 1 << 5;

// Six original worlds, each with its own colour, size and survey reward.
const PLANET_DEFS = [
  { name: 'Aurelia', kind: 'desert world', color: '#d9a05b', dark: '#8a5a24', radius: 74, survey: { titanium: 6, helium: 0, artifact: 0 }, blurb: 'Dune seas hide old mining rigs.' },
  { name: 'Thalassa', kind: 'ocean world', color: '#4fa8dd', dark: '#1d5f8a', radius: 82, survey: { titanium: 2, helium: 6, artifact: 0 }, blurb: 'Storm clouds vent helium-3.' },
  { name: 'Vesta Prime', kind: 'volcanic world', color: '#e05d3a', dark: '#7e2a12', radius: 66, survey: { titanium: 8, helium: 0, artifact: 0 }, blurb: 'Lava flows expose raw titanium veins.' },
  { name: 'Glaciem', kind: 'ice world', color: '#bfe6f2', dark: '#5d93a8', radius: 70, survey: { titanium: 3, helium: 4, artifact: 0 }, blurb: 'Frozen methane lakes, easy to crack.' },
  { name: 'Myrrh', kind: 'jungle world', color: '#6fbf5a', dark: '#2f6b2a', radius: 78, survey: { titanium: 4, helium: 2, artifact: 0 }, blurb: 'Bio-luminescent canopy, rich soil.' },
  { name: "Kestrel's Rest", kind: 'ringed world', color: '#c9a7e8', dark: '#6d4f96', radius: 88, survey: { titanium: 5, helium: 5, artifact: 0 }, blurb: 'Its rings are a graveyard of probes.' },
];

const STATION_DEFS = [
  { name: 'Port Callisto', blurb: 'A free traders\' dock. Sells fuel, buys ore.' },
  { name: 'Waystation Nine', blurb: 'Last honest market before the dark.' },
];

const ANOMALY_NAMES = ['The Whisper Signal', 'The Hollow Comet', 'The Silent Monolith'];

function makePlanets(rand) {
  const placed = [];
  return PLANET_DEFS.map((def, index) => {
    let x = 0;
    let y = 0;
    // Keep worlds apart and away from the map edge so the map stays readable.
    for (let tries = 0; tries < 60; tries += 1) {
      x = range(rand, 260, WORLD.width - 260);
      y = range(rand, 240, WORLD.height - 240);
      if (placed.every((p) => distance(x, y, p.x, p.y) > 520)) break;
    }
    placed.push({ x, y });
    return { ...def, id: index, x, y, surveyed: false, ring: def.name === "Kestrel's Rest" };
  });
}

function makeAsteroids(rand, planets) {
  const asteroids = [];
  for (let index = 0; index < ASTEROID_COUNT; index += 1) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 40; tries += 1) {
      x = range(rand, 140, WORLD.width - 140);
      y = range(rand, 140, WORLD.height - 140);
      if (planets.every((p) => distance(x, y, p.x, p.y) > p.radius + 130)) break;
    }
    asteroids.push({
      id: index, x, y, radius: range(rand, 12, 26), mined: false,
      spin: range(rand, -0.6, 0.6), angle: range(rand, 0, Math.PI * 2),
      points: Array.from({ length: 7 }, () => range(rand, 0.7, 1.15)),
    });
  }
  return asteroids;
}

function makeStations(rand, planets) {
  return STATION_DEFS.map((def, index) => {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 60; tries += 1) {
      x = range(rand, 300, WORLD.width - 300);
      y = range(rand, 260, WORLD.height - 260);
      if (planets.every((p) => distance(x, y, p.x, p.y) > p.radius + 320)) break;
    }
    return { ...def, id: index, x, y, angle: range(rand, 0, Math.PI * 2) };
  });
}

function makeAnomalies(rand, planets) {
  return Array.from({ length: ANOMALY_COUNT }, (_, index) => {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 60; tries += 1) {
      x = range(rand, 300, WORLD.width - 300);
      y = range(rand, 260, WORLD.height - 260);
      if (planets.every((p) => distance(x, y, p.x, p.y) > p.radius + 260)) break;
    }
    return { id: index, name: ANOMALY_NAMES[index], x, y, surveyed: false, pulse: range(rand, 0, Math.PI * 2) };
  });
}

export function createWorld(seed) {
  const rand = createRandom(seed);
  const stars = Array.from({ length: 260 }, () => ({
    x: rand() * WORLD.width, y: rand() * WORLD.height,
    size: range(rand, 0.6, 2.2), bright: range(rand, 0.3, 1),
  }));
  const nebulae = Array.from({ length: 7 }, () => ({
    x: rand() * WORLD.width, y: rand() * WORLD.height,
    radius: range(rand, 260, 520),
    color: pick(rand, ['#2a1e4f', '#123a4d', '#4d1e33', '#1e3a2a']),
  }));
  const planets = makePlanets(rand);
  const world = {
    seed,
    time: 0,
    stars,
    nebulae,
    planets,
    asteroids: makeAsteroids(rand, planets),
    stations: makeStations(rand, planets),
    anomalies: makeAnomalies(rand, planets),
    ship: { x: WORLD.width / 2, y: WORLD.height - 260, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    waypoint: null,
    fuel: SHIP.startFuel,
    credits: 0,
    cargo: { titanium: 0, helium: 0, artifact: 0 },
    log: [],
    surveyedCount: 0,
    minedCount: 0,
    artifactsFound: 0,
    trades: 0,
    over: false,
    complete: false,
    stranded: false,
  };
  addLog(world, 'Mission start: survey all six worlds, earn 600 credits. Good hunting, Captain.');
  return world;
}

export function addLog(world, text) {
  world.log.push({ t: world.time, text });
  if (world.log.length > 7) world.log.shift();
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function gainCargo(world, kind, amount) {
  world.cargo[kind] += amount;
}

function nearestUnsurveyedPlanet(world) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.planets) {
    if (p.surveyed) continue;
    const d = distance(world.ship.x, world.ship.y, p.x, p.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function nearestMinableAsteroid(world) {
  let best = null;
  let bestD = Infinity;
  for (const a of world.asteroids) {
    if (a.mined) continue;
    const d = distance(world.ship.x, world.ship.y, a.x, a.y);
    if (d < bestD) { bestD = d; best = a; }
  }
  return best;
}

function nearestStation(world) {
  let best = null;
  let bestD = Infinity;
  for (const s of world.stations) {
    const d = distance(world.ship.x, world.ship.y, s.x, s.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

function nearestUnsurveyedAnomaly(world) {
  let best = null;
  let bestD = Infinity;
  for (const a of world.anomalies) {
    if (a.surveyed) continue;
    const d = distance(world.ship.x, world.ship.y, a.x, a.y);
    if (d < bestD) { bestD = d; best = a; }
  }
  return best;
}

// What the autopilot (and the on-screen hint) thinks the ship should do next:
// survey a world, mine ore, study an anomaly, then sell the haul.
export function currentObjective(world) {
  const totalCargo = world.cargo.titanium + world.cargo.helium + world.cargo.artifact;
  if (world.surveyedCount < PLANET_COUNT) {
    const planet = nearestUnsurveyedPlanet(world);
    if (planet) return { kind: 'survey', target: planet, label: `Survey ${planet.name}` };
  }
  if (totalCargo >= 12) {
    const station = nearestStation(world);
    return { kind: 'trade', target: station, label: `Sell cargo at ${station.name}` };
  }
  const anomaly = nearestUnsurveyedAnomaly(world);
  if (anomaly) return { kind: 'anomaly', target: anomaly, label: `Investigate ${anomaly.name}` };
  const asteroid = nearestMinableAsteroid(world);
  if (asteroid) return { kind: 'mine', target: asteroid, label: 'Mine titanium asteroids' };
  const station = nearestStation(world);
  return { kind: 'trade', target: station, label: `Sell cargo at ${station.name}` };
}

function trySurvey(world) {
  for (const planet of world.planets) {
    if (planet.surveyed) continue;
    if (distance(world.ship.x, world.ship.y, planet.x, planet.y) < planet.radius + SURVEY_RADIUS) {
      planet.surveyed = true;
      world.surveyedCount += 1;
      gainCargo(world, 'titanium', planet.survey.titanium);
      gainCargo(world, 'helium', planet.survey.helium);
      world.fuel = clamp(world.fuel + 25, 0, SHIP.maxFuel);
      addLog(world, `Surveyed ${planet.name} (${planet.kind}) — ${planet.blurb} +${planet.survey.titanium} Ti, +${planet.survey.helium} He-3, fuel topped up.`);
      return EVENT_SURVEY;
    }
  }
  return EVENT_NONE;
}

function tryMine(world) {
  for (const asteroid of world.asteroids) {
    if (asteroid.mined) continue;
    if (distance(world.ship.x, world.ship.y, asteroid.x, asteroid.y) < asteroid.radius + MINE_RADIUS) {
      if (world.fuel < MINE_FUEL) return EVENT_NONE;
      asteroid.mined = true;
      world.minedCount += 1;
      world.fuel -= MINE_FUEL;
      gainCargo(world, 'titanium', MINE_YIELD);
      addLog(world, `Mined asteroid #${asteroid.id + 1} — +${MINE_YIELD} titanium ore.`);
      return EVENT_MINE;
    }
  }
  return EVENT_NONE;
}

function tryAnomaly(world) {
  for (const anomaly of world.anomalies) {
    if (anomaly.surveyed) continue;
    if (distance(world.ship.x, world.ship.y, anomaly.x, anomaly.y) < ANOMALY_RADIUS) {
      anomaly.surveyed = true;
      world.artifactsFound += 1;
      gainCargo(world, 'artifact', 1);
      addLog(world, `${anomaly.name} studied — recovered 1 alien artifact. It hums faintly.`);
      return EVENT_ANOMALY;
    }
  }
  return EVENT_NONE;
}

function tryTrade(world) {
  for (const station of world.stations) {
    if (distance(world.ship.x, world.ship.y, station.x, station.y) < DOCK_RADIUS) {
      const { titanium, helium, artifact } = world.cargo;
      const earned = titanium * PRICES.titanium + helium * PRICES.helium + artifact * PRICES.artifact;
      if (earned > 0) {
        world.credits += earned;
        world.cargo = { titanium: 0, helium: 0, artifact: 0 };
        world.trades += 1;
        world.fuel = SHIP.maxFuel;
        addLog(world, `Docked at ${station.name} — sold cargo for ${earned} credits, tanks refuelled.`);
        return EVENT_TRADE;
      }
      if (world.fuel < SHIP.maxFuel) {
        // Only worth a log line when the tanks were actually low; a ship
        // brushing the dock at 98 fuel refuels silently.
        const wasLow = world.fuel < 85;
        world.fuel = SHIP.maxFuel;
        if (wasLow) addLog(world, `Docked at ${station.name} — tanks refuelled, no cargo to sell.`);
        return EVENT_TRADE;
      }
    }
  }
  return EVENT_NONE;
}

// One fixed step. `input` is { up, down, left, right, brake, action, waypoint }.
// `action` (E key or click on a target) triggers survey / mine / trade.
// Returns an event bitmask.
export function stepWorld(world, input) {
  if (world.over) return EVENT_NONE;
  world.time += STEP;
  const ship = world.ship;

  // Steering: thrust keys, or an autopilot waypoint from a mouse click.
  let ax = 0;
  let ay = 0;
  if (input.waypoint) world.waypoint = input.waypoint;
  if (world.waypoint) {
    const d = distance(ship.x, ship.y, world.waypoint.x, world.waypoint.y);
    if (d < 24) {
      world.waypoint = null;
      ship.thrusting = false;
    } else {
      const want = Math.atan2(world.waypoint.y - ship.y, world.waypoint.x - ship.x);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.angle += clamp(diff, -3.2 * STEP, 3.2 * STEP);
      ax = Math.cos(ship.angle);
      ay = Math.sin(ship.angle);
      ship.thrusting = Math.abs(diff) < 0.6;
    }
  }
  if (input.up) { ay -= 1; ship.thrusting = true; }
  if (input.down) { ay += 1; ship.thrusting = true; }
  if (input.left) { ax -= 1; ship.thrusting = true; }
  if (input.right) { ax += 1; ship.thrusting = true; }
  if (!input.up && !input.down && !input.left && !input.right && !world.waypoint) ship.thrusting = false;

  const len = Math.hypot(ax, ay);
  if (len > 0 && world.fuel > 0) {
    ship.vx += (ax / len) * SHIP.thrust * STEP;
    ship.vy += (ay / len) * SHIP.thrust * STEP;
    ship.angle = Math.atan2(ay, ax);
    world.fuel = Math.max(0, world.fuel - SHIP.fuelPerSecond * STEP);
  }
  if (input.brake) {
    ship.vx *= Math.pow(SHIP.brake, STEP * 60);
    ship.vy *= Math.pow(SHIP.brake, STEP * 60);
  }
  const drag = Math.pow(1 - SHIP.drag, STEP);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x = clamp(ship.x + ship.vx * STEP, 40, WORLD.width - 40);
  ship.y = clamp(ship.y + ship.vy * STEP, 40, WORLD.height - 40);
  for (const a of world.asteroids) a.angle += a.spin * STEP;
  for (const s of world.stations) s.angle += 0.15 * STEP;
  for (const a of world.anomalies) a.pulse += STEP;

  let events = EVENT_NONE;
  if (input.action) {
    events |= trySurvey(world);
    events |= tryMine(world);
    events |= tryAnomaly(world);
    events |= tryTrade(world);
  }
  // Passive contact: drifting into a planet's survey ring or a station's dock
  // also counts, so the game never demands pixel-perfect key timing.
  if (!(events & EVENT_SURVEY)) events |= trySurvey(world);
  if (!(events & EVENT_TRADE)) events |= tryTrade(world);
  if (!(events & EVENT_ANOMALY)) events |= tryAnomaly(world);

  if (world.surveyedCount >= PLANET_COUNT && world.credits >= MISSION_CREDITS) {
    world.over = true;
    world.complete = true;
    addLog(world, `Mission complete! All six worlds surveyed, ${world.credits} credits banked. The salvage fleet is coming home.`);
    return events | EVENT_COMPLETE;
  }
  if (world.fuel <= 0 && speed < 4) {
    world.over = true;
    world.stranded = true;
    addLog(world, 'Fuel exhausted — the Salvager drifts dark among the stars. Press R to refit and try again.');
    return events | EVENT_STRANDED;
  }
  return events;
}

// Reset for a new attempt, keeping the same map.
export function resetWorld(world) {
  const fresh = createWorld(world.seed);
  // Keep the original mission-start log line count identical: rebuild in place.
  Object.assign(world, fresh);
}

export { rangeInt };

// Tuning constants for Starlight Salvage. One place for every number the
// rules care about, so balancing never means hunting through the logic.
export const STEP = 1 / 60;
export const WORLD = { width: 3400, height: 2200 };

export const SHIP = {
  radius: 14,
  thrust: 260, // px/s^2 while a thrust key is held
  maxSpeed: 320,
  brake: 0.9, // velocity kept per second while braking
  drag: 0.12, // velocity lost per second, keeps the ship from drifting forever
  fuelPerSecond: 0.9, // fuel burned while thrusting
  startFuel: 100,
  maxFuel: 100,
};

export const PLANET_COUNT = 6;
export const ASTEROID_COUNT = 42;
export const STATION_COUNT = 2;
export const ANOMALY_COUNT = 3;

export const SURVEY_RADIUS = 130; // how close the ship must be to survey a planet
export const MINE_RADIUS = 90;
export const DOCK_RADIUS = 120;
export const ANOMALY_RADIUS = 110;

export const PRICES = { titanium: 5, helium: 8, artifact: 40 };
export const MISSION_CREDITS = 600; // credits needed, together with a full survey, to finish
export const MINE_YIELD = 3; // titanium per asteroid mined
export const MINE_FUEL = 1.5; // fuel spent per mining action

export const VIEW = { width: 1280, height: 800 };

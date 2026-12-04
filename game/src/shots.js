// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot (chase the current objective, brake near it, use E when in
// range), so the frame is what a real game looks like and the same seed
// always gives the same frame.
import { STEP } from './config.js';
import {
  ANOMALY_RADIUS, DOCK_RADIUS, MINE_RADIUS, SURVEY_RADIUS,
} from './config.js';
import { currentObjective, stepWorld, EVENT_COMPLETE, EVENT_STRANDED } from './world.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { distance } from './random.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 45;
const END_LIMIT_SECONDS = 600;

/** Interaction range for the autopilot's current objective. */
function useRange(objective) {
  if (objective.kind === 'survey') return objective.target.radius + SURVEY_RADIUS - 20;
  if (objective.kind === 'mine') return objective.target.radius + MINE_RADIUS - 10;
  if (objective.kind === 'anomaly') return ANOMALY_RADIUS - 10;
  return DOCK_RADIUS - 10;
}

/**
 * One autopilot step: steer toward the objective with velocity control,
 * brake when close, and press E when in range.
 */
function autopilotInput(world) {
  const objective = currentObjective(world);
  const ship = world.ship;
  const target = objective.target;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const d = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  const input = { up: false, down: false, left: false, right: false, brake: false, action: false, waypoint: null };

  if (d < useRange(objective)) {
    input.action = true;
    if (speed > 60) input.brake = true;
    return input;
  }
  // Desired velocity: toward the target, slower as we close in.
  const want = Math.min(300, Math.max(70, d * 0.85));
  const dvx = (dx / d) * want - ship.vx;
  const dvy = (dy / d) * want - ship.vy;
  const dv = Math.hypot(dvx, dvy);
  if (dv > 24) {
    const ux = dvx / dv;
    const uy = dvy / dv;
    if (uy < -0.35) input.up = true;
    if (uy > 0.35) input.down = true;
    if (ux < -0.35) input.left = true;
    if (ux > 0.35) input.right = true;
  } else if (d < 160 && speed > 90) {
    input.brake = true;
  }
  return input;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      stepWorld(world, autopilotInput(world));
    }
    return { screen: SCREEN_TITLE };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  let events = 0;
  for (let index = 0; index < limit / STEP; index += 1) {
    events = stepWorld(world, autopilotInput(world));
    if (events & (EVENT_COMPLETE | EVENT_STRANDED)) break;
  }
  if (world.complete) return { screen: SCREEN_COMPLETE };
  if (world.stranded) return { screen: SCREEN_OVER };
  return { screen: SCREEN_PLAY };
}

export { distance };

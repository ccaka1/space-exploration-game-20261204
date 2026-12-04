// Starlight Salvage: the game loop. In normal play it runs on
// requestAnimationFrame; with ?shot=start|play|end it stages one deterministic
// scene and draws a single frame (plus a #debug line headless runs can read).
import { STEP, VIEW, WORLD } from './config.js';
import { createInput } from './input.js';
import { createWorld, resetWorld, stepWorld, EVENT_ANOMALY, EVENT_COMPLETE, EVENT_MINE, EVENT_STRANDED, EVENT_SURVEY, EVENT_TRADE } from './world.js';
import { drawWorld, SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { sfx } from './audio.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const debugEl = document.getElementById('debug');

const world = createWorld(seed);
// The camera follows the ship; clicks are converted from screen to world
// coordinates through it.
function toWorld(sx, sy) {
  const camX = Math.max(0, Math.min(world.ship.x - VIEW.width / 2, WORLD.width - VIEW.width));
  const camY = Math.max(0, Math.min(world.ship.y - VIEW.height / 2, WORLD.height - VIEW.height));
  return { x: sx + camX, y: sy + camY };
}
const input = createInput(canvas, toWorld);

let screen = SCREEN_TITLE;
let last = 0;
let accumulator = 0;

function playEvents(events) {
  if (events & EVENT_SURVEY) sfx.survey();
  if (events & EVENT_MINE) sfx.mine();
  if (events & EVENT_TRADE) sfx.trade();
  if (events & EVENT_ANOMALY) sfx.anomaly();
  if (events & EVENT_COMPLETE) sfx.complete();
  if (events & EVENT_STRANDED) sfx.stranded();
}

function announce() {
  const lastLog = world.log[world.log.length - 1];
  if (lastLog) statusEl.textContent = lastLog.text;
}

function writeDebug() {
  if (!debugEl) return;
  debugEl.textContent = JSON.stringify({
    screen, time: Math.round(world.time), credits: world.credits,
    surveyed: world.surveyedCount, mined: world.minedCount, trades: world.trades,
    fuel: Math.round(world.fuel), complete: world.complete, stranded: world.stranded,
    cargo: world.cargo,
  });
}

function frame(now) {
  requestAnimationFrame(frame);
  if (last === 0) last = now;
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  const oneShot = input.consume();
  if (oneShot.restart || (world.over && oneShot.start)) {
    resetWorld(world);
    screen = SCREEN_TITLE;
  }
  if (screen === SCREEN_TITLE && (oneShot.start || oneShot.waypoint)) screen = SCREEN_PLAY;
  if (screen === SCREEN_PLAY) {
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const polled = input.poll();
      const events = stepWorld(world, {
        up: polled.up, down: polled.down, left: polled.left, right: polled.right,
        brake: polled.brake, action: polled.action || oneShot.action,
        waypoint: oneShot.waypoint,
      });
      oneShot.action = false;
      oneShot.waypoint = null;
      playEvents(events);
      if (world.complete) screen = SCREEN_COMPLETE;
      else if (world.stranded) screen = SCREEN_OVER;
    }
  }
  drawWorld(ctx, world, screen);
  announce();
}

if (shot) {
  const staged = stageShot(shot, world);
  screen = staged.screen;
  drawWorld(ctx, world, screen);
  announce();
  writeDebug();
} else {
  requestAnimationFrame(frame);
}

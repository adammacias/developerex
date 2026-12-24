"use strict";

// A player that looks ahead: it tries each move on a copy of the game and picks one that survives.
const { Engine } = require("./load.js");

const stayUp = (engine) => engine.duck(false);
const duck = (engine) => engine.duck(true);
const jump = (engine, step) => {
  engine.duck(false);
  if (step === 0) engine.jump();
};
const shortJump = (engine, step) => {
  jump(engine, step);
  if (step === 3) engine.releaseJump();
};

/** Predictable random numbers, so a failure can always be repeated. */
function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

function copyOf(engine) {
  const copy = Object.assign(Object.create(Engine.prototype), engine);
  copy.obstacles = engine.obstacles.map((obstacle) => ({ ...obstacle }));
  copy.prize = engine.prize && { ...engine.prize };
  copy.events = [];
  copy.random = () => 0.5;
  copy.nextObstacleIn = Infinity; // only what is already on screen matters
  return copy;
}

function survives(engine, move, steps) {
  const copy = copyOf(engine);
  const total = steps / (engine.rules.time ?? 1);
  for (let step = 0; step < total; step++) {
    move(copy, step);
    copy.step();
    if (copy.crash) return false;
  }
  return true;
}

const prizeIsClose = ({ prize, speed }) => prize && prize.x > 18 && prize.x - 18 < speed * 14;

function chooseMove(engine) {
  if (engine.airborne) return;
  engine.releaseJump();
  engine.duck(false);
  if (survives(engine, stayUp, 14)) {
    if (prizeIsClose(engine) && survives(engine, jump, 36)) engine.jump();
  } else if (survives(engine, duck, 14)) {
    engine.duck(true);
  } else if (survives(engine, jump, 36) || survives(engine, shortJump, 30) || !survives(engine, stayUp, 2)) {
    engine.jump();
  }
}

/** Plays until it crashes or the time is up, and returns the events it saw. */
function play(engine, seconds) {
  const seen = new Set();
  for (let step = 0; step < seconds * 60 && !engine.crash; step++) {
    chooseMove(engine);
    engine.step();
    for (const event of engine.events.splice(0)) seen.add(event.effect ?? event.name);
  }
  return seen;
}

module.exports = { play, seededRandom };

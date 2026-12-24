"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { CONFIG, EFFECTS, Engine, OBSTACLES, SPRITES } = require("./load.js");
const { play, seededRandom } = require("./autoplayer.js");

const PHONE = 179;
const DESKTOP = 300;
const NEVER = { ...CONFIG.prizes, first: Infinity };

function createEngine({ width = DESKTOP, combos = CONFIG.combos, prizes = CONFIG.prizes, seed = 1 } = {}) {
  return new Engine(width, SPRITES, combos, prizes, seededRandom(seed));
}

function run(engine, steps) {
  for (let i = 0; i < steps; i++) engine.step();
}

for (const [screen, width] of Object.entries({ phone: PHONE, desktop: DESKTOP })) {
  for (const combo of CONFIG.combos) {
    test(`${combo.join(" + ")} can be beaten on a ${screen}`, () => {
      for (const seed of [1, 2, 3]) {
        const engine = createEngine({ width, combos: [combo], prizes: { ...CONFIG.prizes, interval: 80 }, seed });
        play(engine, 50);
        assert.equal(engine.crash, null, `crashed into ${engine.crash?.key} at ${engine.points} points, seed ${seed}`);
      }
    });
  }
}

test("a player who does nothing crashes", () => {
  const engine = createEngine({ combos: [["bug"]], prizes: NEVER });
  run(engine, 600);
  assert.equal(engine.crash?.key, "bug");
});

test("a jump goes up and lands", () => {
  const engine = createEngine();
  engine.jump();
  run(engine, 10);
  assert.ok(engine.y < 0);
  run(engine, 40);
  assert.equal(engine.y, 0);
  assert.equal(engine.airborne, false);
});

test("releasing early makes a shorter jump", () => {
  const highest = (release) => {
    const engine = createEngine();
    let top = 0;
    engine.jump();
    for (let i = 0; i < 40; i++) {
      if (release && i === 3) engine.releaseJump();
      engine.step();
      top = Math.min(top, engine.y);
    }
    return top;
  };
  assert.ok(highest(true) > highest(false));
});

test("every coffee has an effect, and the effect ends", () => {
  for (const coffee of CONFIG.prizes.coffees) {
    assert.ok(EFFECTS[coffee], coffee);
    const engine = createEngine({ prizes: NEVER });
    engine.drinkCoffee(coffee);
    assert.equal(engine.effect, coffee);
    engine.nextObstacleIn = Infinity;
    run(engine, 360);
    assert.equal(engine.effect, null);
  }
});

test("the same coffee never comes twice in a row", () => {
  const engine = createEngine();
  let last = null;
  for (let i = 0; i < 100; i++) {
    engine.drinkCoffee();
    assert.notEqual(engine.effect, last);
    last = engine.effect;
  }
});

test("Claude resolves obstacles before they reach the dev", () => {
  const engine = createEngine({ combos: [["bug"]], prizes: NEVER });
  engine.nextObstacleIn = 1;
  engine.callClaude();
  run(engine, 200);
  assert.equal(engine.crash, null);
  assert.ok(engine.bonus > 0);
});

test("combos only use obstacles that exist", () => {
  for (const key of CONFIG.combos.flat()) assert.ok(OBSTACLES[key], key);
});

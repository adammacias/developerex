"use strict";

/*
 * Game rules, with no screen, no sound and no DOM.
 * One step is 1/60 of a second and every measure is in game pixels.
 */

const GROUND = 88;
const HEIGHT = 100;
const DEV_X = 18;
const GRAVITY = 0.3;
const JUMP_SPEED = -5.2;
const POINTS_UNTIL_NIGHT = 700;
const POINTS_PER_COMBO = 300;

const EFFECT_DURATION = 360;
const PRIZE_HEIGHT = 26; // high enough to require a jump
const GRACE_AFTER_EFFECT = 60;
const CLAUDE_REACH = 50;
const BONUS = 10;

/**
 * elevations: possible distances from the ground to the base. 0 or 2 means jump, 16 means duck.
 * group: how many can come together. ownSpeed: added to the scenery speed.
 * minPoints: score needed to show up. line: hangs from the top of the screen.
 */
const OBSTACLES = {
  bug: { elevations: [0], group: 3 },
  npm: { elevations: [0] },
  pr: { elevations: [0], group: 2 },
  cat: { elevations: [0] },
  agent: { elevations: [0], group: 2 },
  dino: { elevations: [0], frames: ["dino_a", "dino_b"], ownSpeed: 0.4 },
  unicorn: { elevations: [0] },
  nan: { elevations: [2, 16, 16], ownSpeed: 0.4, minPoints: 40 },
  evilClaude: { elevations: [0, 16, 16], frames: ["evil_claude_a", "evil_claude_b"], ownSpeed: 0.5, minPoints: 40 },
  phishing: { elevations: [16], line: true, minPoints: 40 },
};

/**
 * world: multiplies the scenery speed. time: multiplies the time of everything.
 * smashes: destroys obstacles. collects: turns obstacles into points. flies: goes over them.
 * partner: Claude runs ahead and resolves obstacles before they reach the dev.
 */
const EFFECTS = {
  turbo: { world: 1.7, smashes: true },
  matrix: { time: 0.45 },
  giant: { smashes: true, scale: 2 },
  flight: { world: 1.4, flies: true },
  commits: { collects: true },
  duo: { partner: true },
};
const NO_EFFECT = {};

const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

class Engine {
  /**
   * @param {number} width visible width of the scenery
   * @param {Object<string, string[]>} sprites used only for their sizes
   * @param {string[][]} combos groups of OBSTACLES keys, one group at a time
   * @param {{first: number, interval: number, claudeEvery: number, coffees: string[]}} prizes
   * @param {() => number} random replaced by a predictable generator in tests
   */
  constructor(width, sprites, combos, prizes, random = Math.random) {
    Object.assign(this, { width, sprites, combos, prizes, random });
    this.switchCombo();
    this.restart();
  }

  restart() {
    this.y = 0; // 0 is the ground, negative is up
    this.vy = 0;
    this.airborne = false;
    this.wantsDuck = false;
    this.holdingJump = false;

    this.speed = 3;
    this.distance = 0;
    this.bonus = 0;
    this.steps = 0;

    this.obstacles = [];
    this.nextObstacleIn = 140;
    this.crash = null;

    this.comboSwitches = 0;
    this.prize = null; // { x, claude }
    this.nextPrizeAt = this.prizes.first;
    this.prizesServed = 0;
    this.effect = null;
    this.effectLeft = 0;
    this.grace = 0;

    this.events = []; // read and emptied by whoever draws and plays sounds
  }

  get points() { return Math.floor(this.distance * 0.05) + this.bonus; }
  get night() { return Math.floor(this.points / POINTS_UNTIL_NIGHT) % 2 === 1; }
  get isDucking() { return this.wantsDuck && !this.airborne; }
  get rules() { return EFFECTS[this.effect] ?? NO_EFFECT; }

  emit(name, data = {}) { this.events.push({ name, ...data }); }

  jump() {
    this.holdingJump = true;
    if (this.airborne || this.crash) return;
    this.airborne = true;
    this.vy = JUMP_SPEED;
    this.emit("jumped");
  }

  releaseJump() { this.holdingJump = false; }
  duck(on) { this.wantsDuck = on; }

  /** Picks a random item other than the current one. */
  pickOther(list, current) {
    const candidates = list.length > 1 ? list.filter((item) => item !== current) : list;
    return candidates[Math.floor(this.random() * candidates.length)];
  }

  switchCombo() { this.combo = this.pickOther(this.combos, this.combo); }

  drinkCoffee(effect = this.pickOther(this.prizes.coffees, this.lastCoffee)) {
    this.lastCoffee = effect;
    this.startEffect(effect);
    this.emit("coffee", { effect });
  }

  callClaude() {
    this.startEffect("duo");
    this.emit("claude");
  }

  startEffect(effect) {
    this.prize = null;
    this.effect = effect;
    this.effectLeft = EFFECT_DURATION;
  }

  step() {
    if (this.crash) return;
    const time = this.rules.time ?? 1;
    const maxSpeed = Math.min(6.5, this.width / 50);
    this.steps++;
    this.speed = Math.min(maxSpeed, this.speed + 0.0006);
    const advance = this.speed * time * (this.rules.world ?? 1);
    this.distance += advance;

    this.moveDev(time);
    this.moveScenery(advance, time);
    this.tickEffect();
    this.checkCollisions();

    if (Math.floor(this.points / POINTS_PER_COMBO) > this.comboSwitches) {
      this.comboSwitches = Math.floor(this.points / POINTS_PER_COMBO);
      this.switchCombo();
      this.emit("combo");
    }
  }

  moveDev(time) {
    if (this.rules.flies) {
      const target = -44 + Math.sin(this.steps / 14) * 5;
      this.y += (target - this.y) * 0.08;
      this.vy = 0;
      this.airborne = true;
      return;
    }
    if (!this.airborne) return;
    // Releasing early shortens the jump; ducking in the air falls faster.
    if (!this.holdingJump && this.vy < -2.6 && this.y < -14) this.vy = -2.6;
    this.vy += (this.wantsDuck ? GRAVITY * 3 : GRAVITY) * time;
    this.y += this.vy * time;
    if (this.y >= 0) {
      this.y = 0;
      this.vy = 0;
      this.airborne = false;
      this.emit("landed");
    }
  }

  moveScenery(advance, time) {
    for (const o of this.obstacles) o.x -= advance + (o.type.ownSpeed ?? 0) * time;
    this.obstacles = this.obstacles.filter((o) => o.x + o.w > -5);

    if (this.prize) {
      this.prize.x -= advance;
      if (this.prize.x < -20) this.prize = null;
    }

    this.nextObstacleIn -= advance;
    if (this.nextObstacleIn <= 0) this.spawnObstacle();
  }

  spawnObstacle() {
    const randomInt = (n) => Math.floor(this.random() * n);
    const unlocked = this.combo.filter((c) => this.points >= (OBSTACLES[c].minPoints ?? 0));
    const list = unlocked.length ? unlocked : this.combo;
    const key = list[randomInt(list.length)];
    const type = OBSTACLES[key];
    const sprite = this.sprites[type.frames?.[0] ?? key];
    const unitWidth = sprite[0].length;

    // Bigger groups only come at higher speeds, when a jump can already clear them.
    const limit = this.speed > 4 ? 3 : this.speed > 3.3 ? 2 : 1;
    const n = 1 + randomInt(Math.min(limit, type.group ?? 1));
    const obstacle = {
      key,
      type,
      n,
      unitWidth,
      elevation: type.elevations[randomInt(type.elevations.length)],
      x: this.width + 10,
      w: unitWidth * n,
      h: sprite.length,
    };
    this.obstacles.push(obstacle);

    let gap = 30 + this.speed * (40 + this.random() * 40);
    if (this.points >= this.nextPrizeAt && !this.prize && !this.effect) {
      gap += this.speed * 35; // room to jump, grab the prize and land
      this.prizesServed++;
      this.prize = {
        x: obstacle.x + obstacle.w + gap / 2,
        claude: this.prizesServed % this.prizes.claudeEvery === 0,
      };
      this.nextPrizeAt = this.points + this.prizes.interval;
    }
    this.nextObstacleIn = obstacle.w + gap;
  }

  tickEffect() {
    if (this.grace > 0) this.grace--;
    if (!this.effect) return;
    this.effectLeft--;
    if (this.effectLeft > 0) return;
    this.emit("effectEnd");
    this.effect = null;
    this.grace = GRACE_AFTER_EFFECT;
    this.nextPrizeAt = this.points + this.prizes.interval;
  }

  devBox() {
    const scale = this.rules.scale ?? 1;
    if (this.isDucking) return { x: DEV_X + 4, y: GROUND - 12 * scale, w: 18 * scale, h: 12 * scale - 1 };
    return { x: DEV_X + 5, y: GROUND - 22 * scale + this.y, w: 9 * scale, h: 22 * scale - 1 };
  }

  obstacleBox(o) {
    // Phishing hangs from a line, so there is no way to jump over it.
    const y = o.type.line ? 0 : GROUND - o.elevation - o.h + 2;
    return { x: o.x + 2, y, w: o.w - 4, h: GROUND - o.elevation - 1 - y };
  }

  checkCollisions() {
    const dev = this.devBox();
    if (this.prize && overlaps(dev, { x: this.prize.x, y: GROUND - PRIZE_HEIGHT - 13, w: 14, h: 13 })) {
      if (this.prize.claude) this.callClaude(); else this.drinkCoffee();
    }

    const { smashes, collects, flies, partner } = this.rules;
    if (partner) Object.assign(dev, { y: 0, h: GROUND, w: dev.w + CLAUDE_REACH });
    for (const o of this.obstacles.filter((x) => overlaps(dev, this.obstacleBox(x)))) {
      if (smashes || collects || partner) {
        this.obstacles.splice(this.obstacles.indexOf(o), 1);
        this.bonus += BONUS;
        this.emit(smashes ? "smashed" : collects ? "collected" : "resolved", { obstacle: o });
      } else if (!flies && !this.grace) {
        this.crash = o;
        this.emit("crash", { obstacle: o });
        return;
      }
    }
  }
}

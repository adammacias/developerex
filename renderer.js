"use strict";

// Everything on the canvas: scenery, dev, obstacles, scoreboard and prize effects.

const GREENS = ["#9be9a8", "#40c463", "#30a14e", "#216e39"];
const RAINBOW = ["#d8453b", "#ef8a34", "#f2c230", "#2fa67a", "#3178c6", "#7a5cc0"];

// A fixed value between 0 and 1 for each position, so the scenery does not flicker.
const noise = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const fiveDigits = (n) => String(n).padStart(5, "0");

class Renderer {
  constructor(canvas, sprites, { reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.sprites = sprites;
    this.reducedMotion = reducedMotion; // no screen shake for people who ask their system for less motion
    this.cache = new Map();
    this.darkness = 0; // 0 is day, 1 is night
    this.dark = false; // in the dark theme, night in the game becomes day
    this.strings = { pauseText: "", coffeeText: "" };
    this.reveal = 0; // the ground is revealed on the first run, as in the original
    this.clear();
    this.measure();
  }

  clear() {
    this.particles = [];
    this.trail = [];
    this.shake = 0;
    this.growth = 1;
    this.claudeHop = 0;
  }

  measure() {
    const available = this.canvas.parentElement.clientWidth;
    this.scale = available >= 720 ? 3 : 2;
    this.width = Math.floor(available / this.scale);
    const density = Math.max(1, Math.round(devicePixelRatio || 1));
    this.canvas.width = this.width * this.scale * density;
    this.canvas.height = HEIGHT * this.scale * density;
    this.canvas.style.width = `${this.width * this.scale}px`;
    this.canvas.style.height = `${HEIGHT * this.scale}px`;
    this.ctx.setTransform(this.scale * density, 0, 0, this.scale * density, 0, 0);
  }

  // ---------- Colors and images ----------

  /** A color that changes with the time of day, in 8 steps between day and night. */
  ink(letter) {
    const d = Math.round(this.darkness * 8) / 8;
    const channel = (color, i) => parseInt(color.slice(1 + i * 2, 3 + i * 2), 16);
    const mix = [0, 1, 2].map((i) => Math.round(channel(INKS.day[letter], i) * (1 - d) + channel(INKS.night[letter], i) * d));
    return `rgb(${mix.join(",")})`;
  }

  colorOf(letter) { return COLORS[letter] ?? this.ink(letter); }

  cached(name, create) {
    const key = `${name}@${Math.round(this.darkness * 8)}`;
    if (!this.cache.has(key)) this.cache.set(key, create());
    return this.cache.get(key);
  }

  image(name) {
    return this.cached(name, () => {
      const lines = this.sprites[name];
      const c = Object.assign(document.createElement("canvas"), { width: lines[0].length, height: lines.length });
      const g = c.getContext("2d");
      lines.forEach((line, y) => [...line].forEach((letter, x) => {
        if (letter === ".") return;
        g.fillStyle = this.colorOf(letter);
        g.fillRect(x, y, 1, 1);
      }));
      return c;
    });
  }

  /** At night the dev, dressed in black, gets a light outline to stand out from the background. */
  outlinedImage(name) {
    return this.cached(`${name}+outline`, () => {
      const base = this.image(name);
      const c = Object.assign(document.createElement("canvas"), { width: base.width + 2, height: base.height + 2 });
      const g = c.getContext("2d");
      if (this.darkness > 0) {
        for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(base, dx, dy);
        g.globalCompositeOperation = "source-in";
        g.globalAlpha = this.darkness;
        g.fillStyle = this.ink("K");
        g.fillRect(0, 0, c.width, c.height);
        g.globalCompositeOperation = "source-over";
        g.globalAlpha = 1;
      }
      g.drawImage(base, 1, 1);
      return c;
    });
  }

  // ---------- Building blocks ----------

  sprite(name, x, y) { this.ctx.drawImage(this.image(name), Math.round(x), Math.round(y)); }

  rect(color, x, y, w, h) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  drawText(text, x, y, { color = this.ink("K"), step = 6 } = {}) {
    [...text].forEach((letter, i) => GLYPHS[letter].forEach((bits, ly) => {
      for (let lx = 0; lx < 5; lx++) if (bits & (16 >> lx)) this.rect(color, x + i * step + lx, y + ly, 1, 1);
    }));
  }

  banner(text) {
    const x = Math.round((this.width - text.length * 12 + 7) / 2);
    this.ctx.clearRect(x - 4, 24, text.length * 12 + 1, 15);
    this.drawText(text, x, 28, { step: 12 });
  }

  /** Repeats a drawing along the scenery, at its own speed to give depth. */
  repeat(distance, spacing, factor, draw) {
    const offset = distance * factor;
    for (let i = Math.floor(offset / spacing) - 1; i * spacing - offset < this.width; i++) draw(i * spacing - offset, i);
  }

  // ---------- Particles ----------

  spawnParticles(count, create) {
    for (let i = 0; i < count; i++) this.particles.push({ vx: 0, vy: 0, weight: 0, size: 1, life: 40, ...create(i) });
  }

  /** Breaks an obstacle into its own pixels. */
  shatter(engine, o) {
    const lines = this.sprites[this.frame(engine, o)];
    const top = GROUND - o.elevation - o.h;
    lines.forEach((line, y) => [...line].forEach((letter, x) => {
      if (letter === "." || (x + y) % 2) return;
      this.spawnParticles(1, () => ({
        x: o.x + x, y: top + y, color: this.colorOf(letter), size: 1 + (x % 2), weight: 0.16,
        vx: 1 + Math.random() * 4, vy: -1 - Math.random() * 3.5, life: 45,
      }));
    }));
  }

  /** Turns engine events into visual effects. */
  react(event, engine) {
    const devY = GROUND - 14 + engine.y;
    if (event.name === "coffee") {
      this.spawnParticles(26, () => ({
        x: DEV_X + 12, y: devY, color: Math.random() < 0.5 ? COLORS.o : COLORS.O, size: 2, weight: 0.12,
        vx: (Math.random() - 0.4) * 5, vy: -Math.random() * 4, life: 50,
      }));
      this.spawnParticles(1, () => ({ x: DEV_X + 4, y: devY - 24, text: this.strings.coffeeText, color: COLORS.O, vy: -0.4, life: 60 }));
    }
    if (event.name === "smashed") {
      this.shatter(engine, event.obstacle);
      this.shake = 8;
    }
    if (event.name === "collected") {
      this.spawnParticles(14, (i) => ({
        x: event.obstacle.x + 6, y: GROUND - 10, color: GREENS[i % 4], size: 2, weight: 0.1,
        vx: Math.random() * 3 - 0.5, vy: -1 - Math.random() * 3, life: 40,
      }));
    }
    if (event.name === "claude") {
      this.spawnParticles(30, (i) => ({
        x: DEV_X + 40, y: devY, color: i % 3 ? COLORS.A : COLORS.Y, size: 2, weight: 0.08,
        vx: Math.cos(i) * 2.6, vy: Math.sin(i) * 2.6 - 1, life: 50,
      }));
    }
    if (event.name === "resolved") {
      const { x, elevation } = event.obstacle;
      this.claudeHop = 18;
      this.spawnParticles(1, () => ({ x, y: GROUND - elevation - 12, sprite: "commit", vx: 0.6, vy: -1.6, life: 45 }));
      this.spawnParticles(1, () => ({ x: x + 2, y: GROUND - elevation - 24, text: "LGTM", color: COLORS.A, vx: 0.6, vy: -1.6, life: 45 }));
    }
    if (event.name === "smashed" || event.name === "collected") {
      this.spawnParticles(1, () => ({ x: DEV_X + 26, y: GROUND - 40 + engine.y / 2, text: `+${BONUS}`, color: this.ink("K"), vy: -0.5, life: 35 }));
    }
    if (event.name === "landed" && engine.effect === "giant") {
      this.shake = 10;
      this.spawnParticles(16, (i) => ({
        x: DEV_X + 20, y: GROUND - 2, color: this.ink("K"), vx: (i - 8) * 0.4, vy: -Math.random() * 1.4, weight: 0.05, life: 28,
      }));
    }
  }

  /** Advances animations. Runs along with every engine step. */
  step(engine) {
    this.reveal = Math.min(1, this.reveal + 0.03);
    this.shake = Math.max(0, this.shake - 1);
    this.claudeHop = Math.max(0, this.claudeHop - 1);
    this.growth += ((engine.rules.scale ?? 1) - this.growth) * 0.15;
    if (Math.abs(this.growth - 1) < 0.02 && !engine.rules.scale) this.growth = 1;

    for (const p of this.particles) { p.x += p.vx; p.y += p.vy; p.vy += p.weight; p.life--; }
    this.particles = this.particles.filter((p) => p.life > 0 && p.x < this.width + 20);

    // The trail remembers where the dev has been, and moves back with the ground.
    this.trail.unshift({ y: engine.y, step: engine.steps });
    this.trail.length = Math.min(this.trail.length, 40);

    if (engine.effect === "flight") {
      this.spawnParticles(2, () => ({
        x: DEV_X - 2, y: GROUND + 1 + engine.y + Math.random() * 2, color: [COLORS.R, COLORS.Y, "#ef8a34"][Math.floor(Math.random() * 3)],
        size: 2, vx: -2 - Math.random() * 2, vy: Math.random() - 0.3, life: 14,
      }));
      if (engine.steps % 4 === 0) {
        this.spawnParticles(1, () => ({ x: DEV_X + 6, y: GROUND + engine.y, color: GREENS[engine.steps % 3 + 1], size: 3, vx: -1.2, vy: 1, weight: 0.05, life: 40 }));
      }
    }
  }

  updateDarkness(engine) {
    const target = engine.effect === "matrix" || engine.night !== this.dark ? 1 : 0;
    this.darkness = Math.abs(target - this.darkness) < 0.04 ? target : this.darkness + Math.sign(target - this.darkness) * 0.04;
  }

  // ---------- Frame ----------

  /** @param {{engine: Engine, state: string, highScore: number, now: number, blinkUntil: number}} scene */
  draw(scene) {
    const { ctx, width } = this;
    const { engine, state } = scene;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, width, HEIGHT);

    ctx.save();
    if (this.shake && !this.reducedMotion) ctx.translate(Math.round(Math.random() * 2 - 1), Math.round(Math.random() * 2 - 1));
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 44 + (width - 44) * this.reveal, HEIGHT);
    ctx.clip();
    this.effectBackground(engine);
    this.scenery(engine);
    if (engine.prize) this.prize(engine);
    for (const o of engine.obstacles) this.obstacle(engine, o);
    ctx.restore();
    this.dev(scene);
    for (const p of this.particles) this.particle(p);
    ctx.restore();

    if (state !== "ready") this.scoreboard(scene);
  }

  scenery(engine) {
    const { distance } = engine;
    const light = this.ink("C");
    if (this.darkness > 0.5) {
      this.repeat(distance, 70, 0.03, (x, i) => this.rect(light, x + noise(i) * 50, 16 + noise(i + 3) * 24, 2, 2));
      this.sprite("moon", this.width * 0.72, 18);
      this.maraStar();
    }
    if (engine.effect !== "commits") {
      this.repeat(distance, 110, 0.2, (x, i) => this.sprite("cloud", x + noise(i + 1) * 60, 18 + noise(i) * 28));
    }

    const ink = this.ink("K");
    this.rect(ink, 0, GROUND - 2, this.width, 1);
    this.repeat(distance, 97, 1, (x, i) => {
      const bump = Math.round(x + noise(i) * 60);
      this.ctx.clearRect(bump, GROUND - 2, 8, 1);
      this.rect(ink, bump, GROUND - 3, 1, 1);
      this.rect(ink, bump + 1, GROUND - 4, 6, 1);
      this.rect(ink, bump + 7, GROUND - 3, 1, 1);
    });
    this.repeat(distance, 17, 1, (x, i) => {
      this.rect(ink, x + noise(i) * 12, GROUND + 1 + Math.floor(noise(i + 5) * 7), 1 + Math.floor(noise(i + 2) * 3), 1);
    });
  }

  /** Mara's star. It is always here: it does not move with the sky, and no cloud covers it. */
  maraStar() {
    this.rect("#a88a5c", DEV_X + 9, 13, 5, 1);
    this.rect("#a88a5c", DEV_X + 11, 11, 1, 5);
    this.rect("#ffdca3", DEV_X + 10, 12, 3, 3);
  }

  effectBackground(engine) {
    const elapsed = EFFECT_DURATION - engine.effectLeft;
    if (engine.effect === "turbo") {
      for (let i = 0; i < 9; i++) {
        const x = this.width - ((elapsed * (7 + i % 3) + i * 71) % (this.width + 60));
        this.rect(this.ink("C"), x, 12 + i * 8, 26, 1);
      }
    }
    if (engine.effect === "matrix") {
      for (let column = 0; column * 9 < this.width; column++) {
        const head = (elapsed * (0.35 + noise(column) * 0.5) + noise(column + 50) * 90) % 120;
        for (let k = 0; k < 5; k++) {
          const y = head - k * 9;
          if (y < 0 || y > GROUND - 11) continue;
          this.ctx.globalAlpha = 1 - k * 0.19;
          this.drawText(noise(column * 31 + Math.floor(y / 9)) > 0.5 ? "1" : "0", column * 9, Math.round(y), { color: k ? COLORS.m : COLORS.M });
        }
      }
      this.ctx.globalAlpha = 1;
    }
    if (engine.effect === "commits") {
      // The contribution graph lights up in a wave, from left to right.
      const lit = elapsed * 0.35;
      for (let column = 0; column * 7 < this.width; column++) {
        for (let line = 0; line < 6; line++) {
          const luck = noise(column * 13 + line);
          const color = column > lit ? this.ink("C") : GREENS[Math.floor(luck * 3 + (Math.sin(elapsed / 12 - column / 3) + 1) / 2)];
          this.ctx.globalAlpha = column > lit ? 0.35 : 0.8;
          this.rect(color, column * 7, 14 + line * 7, 6, 6);
        }
      }
      this.ctx.globalAlpha = 1;
    }
  }

  frame(engine, o) {
    if (engine.effect === "commits") return "commit";
    return o.type.frames?.[Math.floor(engine.steps / 6) % 2] ?? o.key;
  }

  obstacle(engine, o) {
    if (engine.effect === "commits") {
      this.sprite("commit", o.x + o.w / 2 - 6, GROUND - Math.max(o.elevation, 2) - 10 + Math.sin(engine.steps / 8) * 1.5);
      return;
    }
    const top = GROUND - o.elevation - o.h;
    if (o.type.line) this.rect(COLORS.T, Math.round(o.x) + 7, 0, 1, top);
    const name = this.frame(engine, o);
    for (let i = 0; i < o.n; i++) this.sprite(name, o.x + i * o.unitWidth, top);
  }

  prize(engine) {
    const { x, claude } = engine.prize;
    const y = GROUND - PRIZE_HEIGHT - 13 + Math.sin(engine.steps / 10) * 2;
    this.sprite(claude ? `claude_${Math.floor(engine.steps / 8) % 2 ? "b" : "a"}` : "coffee", x, y);
    for (let i = 0; i < 4; i++) {
      const angle = engine.steps / 18 + (i * Math.PI) / 2;
      this.rect(COLORS.Y, x + (claude ? 7 : 5) + Math.cos(angle) * 13, y + 6 + Math.sin(angle) * 10, 1, 1);
    }
  }

  dev({ engine, state, now }) {
    const stride = Math.floor(engine.steps / 6) % 2 ? "b" : "a";
    let name = `dev_${stride}`;
    if (state === "gameOver") name = "dev_crashed";
    else if (engine.isDucking) name = `dev_ducking_${stride}`;
    else if (state === "ready") name = now % 3500 < 160 ? "dev_blinking" : "dev_idle";
    else if (engine.airborne) name = "dev_idle";

    if (engine.effect === "turbo") this.rainbow();
    if (engine.effect === "matrix") this.ghosts(engine, name);
    if (engine.effect === "flight") this.sprite("board", DEV_X - 3, GROUND - 1 + engine.y);

    // Blinks when the effect is about to end and during the grace period.
    const ending = (engine.effect && engine.effectLeft < 60) || engine.grace > 0;
    if (ending && state === "running" && Math.floor(engine.steps / 4) % 2) this.ctx.globalAlpha = 0.45;
    const image = this.outlinedImage(name);
    const w = Math.round(image.width * this.growth);
    const h = Math.round(image.height * this.growth);
    this.ctx.drawImage(image, DEV_X - 1, Math.round(GROUND + 1 + engine.y) - h, w, h);
    this.ctx.globalAlpha = 1;
    if (engine.effect === "duo") this.partner(engine, stride);
  }

  /** Claude runs ahead of the dev and hops at each obstacle it resolves. */
  partner(engine, stride) {
    const arrival = Math.min(1, (EFFECT_DURATION - engine.effectLeft) / 20);
    const exit = Math.min(1, engine.effectLeft / 20);
    const hop = Math.sin((this.claudeHop / 18) * Math.PI) * 14;
    this.sprite(`claude_${stride}`, DEV_X + 30 * arrival + (1 - exit) * this.width, GROUND - 10 - hop);
  }

  rainbow() {
    this.trail.slice(0, 12).forEach(({ y, step }, i) => {
      const wave = Math.floor(step / 5) % 2;
      RAINBOW.forEach((color, band) => this.rect(color, DEV_X + 1 - i * 3, GROUND - 19 + band * 2 + y + wave, 3, 2));
    });
  }

  ghosts(engine, name) {
    for (const i of [30, 20, 10]) {
      const previous = this.trail[i];
      if (!previous) continue;
      this.ctx.globalAlpha = 0.45 - i * 0.01;
      const image = this.outlinedImage(name);
      this.ctx.drawImage(image, DEV_X - 1 - Math.round(i * 0.7), Math.round(GROUND + 1 + previous.y) - image.height);
    }
    this.ctx.globalAlpha = 1;
  }

  particle(p) {
    this.ctx.globalAlpha = Math.min(1, p.life / 15);
    if (p.sprite) this.sprite(p.sprite, p.x, p.y);
    else if (p.text) this.drawText(p.text, Math.round(p.x), Math.round(p.y), { color: p.color });
    else this.rect(p.color, p.x, p.y, p.size, p.size);
    this.ctx.globalAlpha = 1;
  }

  scoreboard({ engine, state, highScore, now, blinkUntil }) {
    // Every 100 points the scoreboard blinks with the round number.
    const blinking = now < blinkUntil && state === "running";
    const value = blinking ? Math.floor(engine.points / 100) * 100 : engine.points;
    if (!blinking || Math.floor((blinkUntil - now) / 180) % 2) this.drawText(fiveDigits(value), this.width - 31, 2);
    if (highScore) {
      this.ctx.globalAlpha = 0.65;
      this.drawText(`HI ${fiveDigits(highScore)}`, this.width - 86, 2);
      this.ctx.globalAlpha = 1;
    }
    if (engine.effect) {
      this.rect(this.ink("C"), 0, 3, 50, 4);
      this.rect(engine.effect === "duo" ? COLORS.A : COLORS.O, 0, 3, Math.ceil((engine.effectLeft / EFFECT_DURATION) * 50), 4);
    }
    if (state === "gameOver") this.banner("GAME OVER");
    if (state === "paused") this.banner(this.strings.pauseText);
  }
}

"use strict";

// Connects the engine to the renderer, the sound, the controls and the page texts.
(() => {
  const STEP_MS = 1000 / 60;
  const JUMP_KEYS = ["Space", "ArrowUp", "KeyW"];
  const DUCK_KEYS = ["ArrowDown", "KeyS"];
  const THEMES = ["system", "light", "dark"];
  const LANGUAGES = Object.keys(STRINGS);

  const $ = (id) => document.getElementById(id);

  // The browser may block storage; the game carries on without it.
  const storage = {
    read(key) { try { return localStorage.getItem(`developerex-${key}`); } catch { return null; } },
    write(key, value) { try { localStorage.setItem(`developerex-${key}`, value); } catch { /* carry on without saving */ } },
  };

  /** Picks a random list index, different from the one picked on the last visit. */
  function pickIndex(key, count) {
    const last = storage.read(key);
    const candidates = [...Array(count).keys()].filter((i) => String(i) !== last);
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    storage.write(key, picked);
    return picked;
  }

  const systemDark = matchMedia("(prefers-color-scheme: dark)");
  const isTouch = matchMedia("(pointer: coarse)").matches;
  const taglineIndex = pickIndex("tagline", STRINGS.en.taglines.length);
  const renderer = new Renderer($("screen"), SPRITES, { reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches });
  const engine = new Engine(renderer.width, SPRITES, CONFIG.combos, CONFIG.prizes);
  const sound = new Sound(storage.read("sound") !== "off");

  let state = "ready"; // ready, running, paused or gameOver
  let highScore = Number(storage.read("highScore")) || 0;
  let endedAt = 0;
  let blinkUntil = 0;
  let hundreds = 0;
  let streak = 0; // obstacles cleared in a row during the same effect
  let crashedInto = null; // key of the obstacle that ended the run
  let isNewRecord = false;
  let language = detectLanguage();
  let theme = THEMES.includes(storage.read("theme")) ? storage.read("theme") : "system";

  // ---------- Page texts ----------

  function setState(next) {
    state = next;
    document.body.classList.toggle("playing", next === "running");
    $("hints").hidden = next === "gameOver";
    $("contact").hidden = next !== "gameOver";
    $("restart").hidden = next !== "gameOver";
  }

  /** The Portuguese page is always in Portuguese. The main page uses the saved choice, or else the browser language. */
  function detectLanguage() {
    if (document.documentElement.lang === "pt-BR") return "pt-BR";
    const saved = storage.read("language");
    if (LANGUAGES.includes(saved)) return saved;
    return (navigator.languages?.[0] ?? navigator.language ?? "").toLowerCase().startsWith("pt") ? "pt-BR" : "en";
  }

  function showMessage() {
    const t = STRINGS[language];
    const [title, text] = state === "gameOver" ? t.gameOver[crashedInto] : [t.taglines[taglineIndex]];
    $("title").textContent = title;
    $("text").hidden = !text;
    $("text").textContent = text ? `${text} ${isNewRecord ? t.highScore : t.score}: ${engine.points}.` : "";
  }

  function showHazards() {
    const t = STRINGS[language];
    $("hazards").textContent = `${t.page.dodging} ${engine.combo.map((key) => t.obstacles[key]).join(", ")}`;
  }

  function showOptions() {
    const t = STRINGS[language];
    $("sound").textContent = sound.enabled ? t.sound.enabled : t.sound.disabled;
    $("theme").textContent = t.theme[theme];
    $("language").lang = LANGUAGES.find((other) => other !== language);
  }

  function translate() {
    const { page, pauseText, coffeeText } = STRINGS[language];
    document.documentElement.lang = language;
    document.title = page.title;
    document.querySelectorAll("[data-t]").forEach((el) => { el.textContent = page[el.dataset.t]; });
    document.querySelectorAll("[data-label]").forEach((el) => el.setAttribute("aria-label", page[el.dataset.label]));
    if (isTouch) $("controls").textContent = page.touchControls;
    renderer.strings = { pauseText, coffeeText };
    showMessage();
    showHazards();
    showOptions();
  }

  /** Keeps the address in step with the language, so a shared link opens in the language on screen. */
  function updateAddress() {
    const { href } = document.querySelector(`link[hreflang="${language}"]`);
    if (new URL(href).origin === location.origin) history.replaceState(null, "", href);
  }

  function applyTheme() {
    renderer.dark = theme === "dark" || (theme === "system" && systemDark.matches);
    showOptions();
  }

  function drawPhoto() {
    const photo = $("photo");
    photo.width = PHOTO[0].length;
    photo.height = PHOTO.length;
    const g = photo.getContext("2d");
    PHOTO.forEach((line, y) => [...line].forEach((color, x) => {
      g.fillStyle = COLORS[color];
      g.fillRect(x, y, 1, 1);
    }));
  }

  // ---------- Run ----------

  function start() {
    // The first run uses the combo announced on the opening screen.
    if (state === "gameOver") engine.switchCombo();
    engine.restart();
    renderer.clear();
    blinkUntil = 0;
    hundreds = 0;
    setState("running");
    showMessage();
    showHazards();
    engine.jump();
    // Without this, the space bar would stay stuck on the restart button.
    document.activeElement?.blur();
  }

  function pause() {
    if (state !== "running") return;
    engine.releaseJump();
    engine.duck(false);
    setState("paused");
  }

  function finish({ obstacle }) {
    endedAt = performance.now();
    engine.releaseJump();
    engine.duck(false);
    sound.play("crash");
    isNewRecord = engine.points > highScore;
    if (isNewRecord) {
      highScore = engine.points;
      storage.write("highScore", highScore);
    }
    crashedInto = obstacle.key;
    setState("gameOver");
    showMessage();
  }

  function mainAction() {
    if (state === "running") engine.jump();
    else if (state === "paused") setState("running");
    // A short wait, so a late jump does not restart the game by accident.
    else if (state === "ready" || performance.now() - endedAt > 500) start();
  }

  const REACTIONS = {
    jumped: () => sound.play("jumped"),
    coffee: () => { streak = 0; sound.play("coffee"); },
    claude: () => { streak = 0; sound.play("claude"); },
    effectEnd: () => sound.play("effectEnd"),
    combo: showHazards,
    smashed: () => sound.hit(streak++),
    collected: () => sound.hit(streak++),
    resolved: () => sound.hit(streak++),
    crash: finish,
  };

  let previous = 0;
  let accumulated = 0;
  function frame(now) {
    accumulated = Math.min(100, accumulated + now - previous);
    previous = now;
    for (; accumulated >= STEP_MS; accumulated -= STEP_MS) {
      if (state !== "running") continue;
      engine.step();
      renderer.step(engine);
      for (const event of engine.events.splice(0)) {
        renderer.react(event, engine);
        REACTIONS[event.name]?.(event);
      }
    }
    if (state === "running" && Math.floor(engine.points / 100) > hundreds) {
      hundreds = Math.floor(engine.points / 100);
      blinkUntil = now + 1440;
      sound.play("hundred");
    }
    renderer.updateDarkness(engine);
    document.documentElement.classList.toggle("night", renderer.darkness > 0.5);
    document.documentElement.style.setProperty("--bg", renderer.ink("W"));
    renderer.draw({ engine, state, highScore, now, blinkUntil });
    requestAnimationFrame(frame);
  }

  // ---------- Controls ----------

  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || $("about").open) return;
    const onControl = e.target.closest?.("a, button, input, label");
    if (onControl && ["Space", "Enter"].includes(e.code)) return;
    if (JUMP_KEYS.includes(e.code) || (e.code === "Enter" && state !== "running")) {
      e.preventDefault();
      if (!e.repeat) mainAction();
    } else if (DUCK_KEYS.includes(e.code) && state === "running") {
      e.preventDefault();
      engine.duck(true);
    } else if (["KeyP", "Escape"].includes(e.code) && !e.repeat) {
      if (state === "paused") setState("running"); else pause();
    }
  });
  addEventListener("keyup", (e) => {
    if (JUMP_KEYS.includes(e.code)) engine.releaseJump();
    if (DUCK_KEYS.includes(e.code)) engine.duck(false);
  });

  $("game").addEventListener("pointerdown", (e) => { if (!e.target.closest("button")) mainAction(); });
  $("jumpButton").addEventListener("pointerdown", mainAction);
  $("duckButton").addEventListener("pointerdown", () => { if (state === "running") engine.duck(true); });
  for (const name of ["pointerup", "pointercancel"]) {
    addEventListener(name, (e) => { if (e.target === $("duckButton")) engine.duck(false); else engine.releaseJump(); });
  }
  $("touch").addEventListener("contextmenu", (e) => e.preventDefault());
  $("restart").addEventListener("click", start);

  /** Wires an option button and, on mouse clicks, gives the keyboard back to the game. */
  function onChoose(id, action) {
    $(id).addEventListener("click", (e) => {
      action();
      if (e.detail) $(id).blur();
    });
  }
  onChoose("sound", () => {
    sound.enabled = !sound.enabled;
    storage.write("sound", sound.enabled ? "on" : "off");
    showOptions();
  });
  onChoose("theme", () => {
    theme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
    storage.write("theme", theme);
    applyTheme();
  });
  onChoose("language", () => {
    language = LANGUAGES.find((other) => other !== language);
    storage.write("language", language);
    translate();
    updateAddress();
  });
  systemDark.addEventListener("change", applyTheme);

  let openedWithMouse = false;
  $("info").addEventListener("click", (e) => {
    openedWithMouse = e.detail > 0;
    pause();
    $("about").showModal();
  });
  // Closing returns focus to the button. Mouse users want the space bar back in the game.
  $("about").addEventListener("close", () => { if (openedWithMouse) $("info").blur(); });
  $("close").addEventListener("click", () => $("about").close());
  // A click on the dialog itself, and not on its content, is a click on the backdrop.
  $("about").addEventListener("click", (e) => { if (e.target === $("about")) $("about").close(); });

  addEventListener("blur", pause);
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  addEventListener("resize", () => { renderer.measure(); engine.width = renderer.width; });

  // ---------- For those who opened the console ----------

  function ensureRunning() {
    if (state === "paused") setState("running");
    if (state !== "running") start();
  }

  /**
   * Creates one command per language, which answers in that language: coffee("giant") and cafe("gigante").
   * Without an argument, the effect is random.
   */
  for (const { console: t } of Object.values(STRINGS)) {
    window[t.command] = (order) => {
      const effect = Object.keys(t.effects).find((key) => t.effects[key] === order);
      if (order && !effect) return `${t.unknownEffect} ${Object.values(t.effects).join(", ")}.`;
      ensureRunning();
      engine.drinkCoffee(effect);
      return t.coffee;
    };
  }
  window.claude = () => {
    ensureRunning();
    engine.callClaude();
    return STRINGS[language].console.claude;
  };

  /** Greets in both languages, starting with the one on the page. */
  function greet() {
    for (const key of [language, ...LANGUAGES.filter((other) => other !== language)]) {
      const t = STRINGS[key].console;
      const coffees = Object.values(t.effects).map((effect) => `${t.command}("${effect}")`).join(", ");
      console.log(`%c${t.greeting}%c\n\n${t.hint} ${coffees}`, "font: bold 18px monospace; color: #b5793a", "font: 13px monospace");
    }
  }

  // ---------- Start ----------

  drawPhoto();
  applyTheme();
  renderer.darkness = renderer.dark ? 1 : 0;
  translate();
  updateAddress();
  greet();
  requestAnimationFrame((now) => { previous = now; frame(now); });
})();

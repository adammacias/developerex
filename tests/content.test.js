"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { COLORS, GLYPHS, INKS, OBSTACLES, PHOTO, SPRITES, STRINGS } = require("./load.js");
const { buildPortuguesePage, TARGET } = require("../tools/build-pt.js");

const ROOT = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const portuguese = fs.readFileSync(TARGET, "utf8");

/** Lists every key of an object, including the nested ones. */
const keysOf = (object, prefix = "") =>
  Object.entries(object).flatMap(([key, value]) => (typeof value === "object" ? keysOf(value, `${prefix}${key}.`) : prefix + key));

test("both languages have the same texts", () => {
  assert.deepEqual(keysOf(STRINGS["pt-BR"]), keysOf(STRINGS.en));
});

test("every obstacle has a name and a game over message", () => {
  for (const [language, strings] of Object.entries(STRINGS)) {
    for (const key of Object.keys(OBSTACLES)) {
      assert.ok(strings.obstacles[key], `${language}: name of ${key}`);
      assert.equal(strings.gameOver[key]?.length, 2, `${language}: game over of ${key}`);
    }
  }
});

test("the pixel font can write every text on the canvas", () => {
  const texts = ["GAME OVER", "HI 0123456789", "LGTM", "+10", ...Object.values(STRINGS).flatMap((t) => [t.pauseText, t.coffeeText])];
  for (const letter of texts.join("")) assert.ok(GLYPHS[letter], `missing glyph: ${letter}`);
});

test("sprites are rectangles made of known colors", () => {
  for (const [name, lines] of Object.entries({ ...SPRITES, PHOTO })) {
    for (const line of lines) {
      assert.equal(line.length, lines[0].length, name);
      for (const letter of line) assert.ok(letter === "." || COLORS[letter] || INKS.day[letter], `${name}: ${letter}`);
    }
  }
});

test("index.html has the same English texts as strings.js", () => {
  const unescape = (text) => text.replace(/&amp;/g, "&");
  const texts = [...html.matchAll(/data-t="(\w+)"[^>]*>([^<]*)/g)];
  const labels = [...html.matchAll(/data-label="(\w+)" aria-label="([^"]*)"/g)];
  assert.ok(texts.length && labels.length);
  for (const [, key, text] of [...texts, ...labels]) assert.equal(unescape(text), STRINGS.en.page[key], key);
});

test("the Portuguese page is up to date (node tools/build-pt.js)", () => {
  assert.equal(portuguese, buildPortuguesePage(html, STRINGS));
});

test("the files used by both pages exist", () => {
  for (const [folder, page] of [[ROOT, html], [path.dirname(TARGET), portuguese]]) {
    for (const [, file] of page.matchAll(/(?:src|href)="(?!https?:|mailto:)([^"]+)"/g)) {
      assert.ok(fs.existsSync(path.join(folder, file)), file);
    }
  }
});

test("the search engine data is valid JSON", () => {
  for (const page of [html, portuguese]) {
    const [, json] = page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.equal(JSON.parse(json).mainEntity.name, "Adam Macias");
  }
});

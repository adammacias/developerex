"use strict";

// The game uses classic scripts, so index.html opens without a server. This loads them in Node.
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const FILES = ["config.js", "strings.js", "sprites.js", "engine.js"];
const NAMES = ["CONFIG", "STRINGS", "INKS", "COLORS", "PHOTO", "SPRITES", "GLYPHS", "OBSTACLES", "EFFECTS", "GROUND", "Engine"];

const code = FILES.map((file) => fs.readFileSync(path.join(ROOT, file), "utf8")).join("\n");
module.exports = new Function(`${code}\nreturn { ${NAMES.join(", ")} };`)();

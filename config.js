"use strict";

// Everything you can change without touching the rules. Texts live in strings.js and links in index.html.
const CONFIG = {
  // Two obstacles to jump and one to duck at a time. Changes every run and every 300 points.
  combos: [
    ["bug", "npm", "nan"],
    ["pr", "cat", "evilClaude"],
    ["agent", "unicorn", "phishing"],
    ["dino", "npm", "evilClaude"],
    ["cat", "unicorn", "nan"],
    ["pr", "dino", "phishing"],
    ["bug", "agent", "evilClaude"],
  ],

  prizes: {
    first: 50, // points until the first prize
    interval: 150, // points between one prize and the next
    claudeEvery: 3, // one in every three prizes is Claude, the others are coffee
    coffees: ["turbo", "matrix", "giant", "flight", "commits"], // picked at random, never the same twice in a row
  },
};

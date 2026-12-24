# Developerex

[![Tests](https://github.com/adammacias/developerex/actions/workflows/tests.yml/badge.svg)](https://github.com/adammacias/developerex/actions/workflows/tests.yml)

**English** | [Português](README-PTBR.md)

Chrome's dino game, 65 million years later. Now it's a developer dodging bugs, unreviewed PRs and `npm install`, with a coffee every now and then.

Vanilla JavaScript, with no dependencies and no build step.

**Play it at [macias.dev](https://macias.dev).**

![Pixel art developer running towards a coffee, an npm block and a unicorn](share.png)

## Run it locally

Open `index.html` in your browser. The scripts are classic scripts rather than modules, so it works without a server.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Jump | Space, up arrow or W | Tap the game or the Jump button |
| Duck | Down arrow or S | Hold the Duck button |
| Pause | P or Esc | |

There is also something for people who open the browser console.

## Files

| File | What it does |
| --- | --- |
| `index.html` | Structure, links and search engine data |
| `strings.js` | Every text, in English and Portuguese |
| `config.js` | Obstacle combos and prizes |
| `engine.js` | Rules, speed, collisions and effects, with no screen and no DOM |
| `renderer.js` | Canvas drawing, particles and visual effects |
| `sprites.js` | Pixel art written as text |
| `sound.js` | Sounds generated on the fly |
| `game.js` | Controls, page texts and the main loop |
| `style.css` | Layout, light and dark |
| `pt-br/index.html` | Portuguese page for search engines, generated from `index.html` |
| `tools/build-pt.js` | Generates the Portuguese page |
| `tests/` | Automated tests |

## How it works

- The engine runs in fixed steps of 1/60 of a second, so the game plays the same on any monitor.
- The engine reports what happened through events, and the renderer and the sound react to them.
- The three-obstacle combo changes every run and every 300 points. The tagline changes on every visit.
- Prizes show up along the way: a coffee, with one of five random effects, or Claude, who runs along and resolves the obstacles.
- The language follows the browser: Portuguese for people who use it in Portuguese, English for everyone else.
- The theme follows the system and can be set to light or dark. In the dark theme, night in the game becomes day.

## Tests

```
node --test tests/*.test.js
```

They need Node 22 or later and nothing else. The main one is a player that looks ahead and plays every obstacle combo on phone and desktop sizes, to prove that all of them can be beaten. The others check the rules, the sprites and that both languages have the same texts.

GitHub Actions runs them on every push to `main` and on every pull request.

After changing a text in `strings.js` or `index.html`, update the Portuguese page:

```
node tools/build-pt.js
```

## Author

**Adam Macias**, Software Architect, AI Engineer and Information Security Analyst. JavaScript and TypeScript end to end, with React, Next.js, Vue, Nuxt, Node.js and NestJS.

[LinkedIn](https://www.linkedin.com/in/adamrmac) | [GitHub](https://github.com/adammacias) | [macias.dev](https://macias.dev) | [public@macias.dev](mailto:public@macias.dev)

## Trademarks

npm, GitHub, Chrome and Claude are trademarks of their owners. The drawings are tributes made for this game, with no affiliation.

## License

MIT, see [LICENSE](LICENSE).

---

In memory of my friend, Mara 🖤

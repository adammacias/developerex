"use strict";

// Writes pt-br/index.html, the Portuguese page for search engines, from index.html and strings.js.
// Usage: node tools/build-pt.js
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const TARGET = path.join(ROOT, "pt-br", "index.html");
const PT_URL = "https://macias.dev/pt-br/";

// Texts that only exist in index.html. Each one must be found there.
const REPLACEMENTS = [
  ['<html lang="en">', '<html lang="pt-BR">'],
  ['<link rel="canonical" href="https://macias.dev/">', `<link rel="canonical" href="${PT_URL}">`],
  ['<meta property="og:url" content="https://macias.dev/">', `<meta property="og:url" content="${PT_URL}">`],
  ['og:locale" content="en_US"', 'og:locale" content="pt_BR"'],
  ['og:locale:alternate" content="pt_BR"', 'og:locale:alternate" content="en_US"'],
  [
    "Adam Macias: software architect, AI engineer and information security analyst. JavaScript, TypeScript, React and NestJS, end to end. Come and play.",
    "Adam Macias: arquiteto de software, engenheiro de IA e analista de segurança da informação. JavaScript, React e NestJS de ponta a ponta. Venha jogar.",
  ],
  [
    "Jump the bugs, grab the coffee and meet the person behind the code.",
    "Pule os bugs, pegue o café e descubra quem está por trás do código.",
  ],
  [
    "Adam Macias, Software Architect, AI Engineer and Information Security Analyst, as a pixel art game character",
    "Adam Macias, arquiteto de software, engenheiro de IA e analista de segurança da informação, como personagem de jogo em pixel art",
  ],
  ["This game needs JavaScript, like almost everything Adam builds.", "O jogo precisa de JavaScript, como quase tudo que o Adam faz."],
  ['<p id="title">Running in production.</p>', '<p id="title">Rodando em produção.</p>'],
  ['<li id="hazards">Dodging: bugs</li>', '<li id="hazards">Desviar de: bugs</li>'],
  ['type="button">Sound on<', 'type="button">Som ligado<'],
  ['type="button">Theme: system<', 'type="button">Tema: sistema<'],
  ['<button id="language" type="button" lang="pt-BR"', '<button id="language" type="button" lang="en"'],
];

const PROFILE = {
  url: PT_URL,
  name: "Adam Macias, Arquiteto de Software, Engenheiro de IA e Analista de Segurança da Informação",
};
const PERSON = {
  jobTitle: ["Arquiteto de Software", "Engenheiro de IA", "Analista de Segurança da Informação"],
  description: "Desenvolvedor que cuida de projetos do design ao deploy, com foco em engenharia de IA e cibersegurança defensiva.",
};

const escapeHtml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

/** Returns the Portuguese version of the English page. */
function buildPortuguesePage(html, strings) {
  const { page } = strings["pt-BR"];
  const title = escapeHtml(page.title);

  let result = html;
  for (const [english, portuguese] of REPLACEMENTS) {
    if (!result.includes(english)) throw new Error(`Not found in index.html: ${english}`);
    result = result.replace(english, () => portuguese);
  }

  return result
    .replace(/<title>[^<]*/, () => `<title>${title}`)
    .replace(/(og:title" content=")[^"]*/, (_, start) => start + title)
    .replace(/(data-t="(\w+)"[^>]*>)[^<]*/g, (_, tag, key) => tag + escapeHtml(page[key]))
    .replace(/(data-label="(\w+)" aria-label=")[^"]*/g, (_, start, key) => start + escapeHtml(page[key]))
    .replace(/(<script type="application\/ld\+json">\n)([\s\S]*?)(\n<\/script>)/, (_, open, json, close) => {
      const data = JSON.parse(json);
      Object.assign(data, PROFILE);
      Object.assign(data.mainEntity, PERSON);
      return open + JSON.stringify(data, null, 2) + close;
    })
    // The page lives one folder down.
    .replace(/(src|href)="(?!https?:|mailto:)([^"]+)"/g, '$1="../$2"');
}

module.exports = { buildPortuguesePage, TARGET };

if (require.main === module) {
  const { STRINGS } = require("../tests/load.js");
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  fs.mkdirSync(path.dirname(TARGET), { recursive: true });
  fs.writeFileSync(TARGET, buildPortuguesePage(html, STRINGS));
  console.log("pt-br/index.html updated");
}

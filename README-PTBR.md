# Developerex

[![Tests](https://github.com/adammacias/developerex/actions/workflows/tests.yml/badge.svg)](https://github.com/adammacias/developerex/actions/workflows/tests.yml)

[English](README.md) | **Português**

O jogo do dinossauro do Chrome, 65 milhões de anos depois. Agora é um desenvolvedor desviando de bugs, PRs sem revisão e `npm install`, com um café de vez em quando.

JavaScript puro, sem dependências e sem build.

**Jogue em [macias.dev](https://macias.dev).**

![Desenvolvedor em pixel art correndo em direção a um café, um bloco do npm e um unicórnio](share.png)

## Rodar no seu computador

Abra `index.html` no navegador. Os scripts são clássicos, e não módulos, para que isso funcione sem servidor.

## Controles

| Ação | Teclado | Toque |
| --- | --- | --- |
| Pular | Espaço, seta para cima ou W | Toque no jogo ou no botão Pular |
| Abaixar | Seta para baixo ou S | Segure o botão Abaixar |
| Pausar | P ou Esc | |

Também tem uma surpresa para quem abre o console do navegador.

## Arquivos

| Arquivo | O que faz |
| --- | --- |
| `index.html` | Estrutura, links e dados para buscadores |
| `strings.js` | Todos os textos, em inglês e português |
| `config.js` | Combinações de obstáculos e prêmios |
| `engine.js` | Regras, velocidade, colisões e efeitos, sem tela nem DOM |
| `renderer.js` | Desenho no canvas, partículas e efeitos visuais |
| `sprites.js` | Pixel art escrita em texto |
| `sound.js` | Sons gerados na hora |
| `game.js` | Controles, textos da página e laço principal |
| `style.css` | Layout, claro e escuro |
| `pt-br/index.html` | Página em português para os buscadores, gerada a partir de `index.html` |
| `tools/build-pt.js` | Gera a página em português |
| `tests/` | Testes automáticos |

## Como funciona

- O motor anda em passos fixos de 1/60 de segundo, então o jogo corre igual em qualquer monitor.
- O motor avisa o que aconteceu por eventos, e a tela e o som reagem a eles.
- A combinação de três obstáculos muda a cada partida e a cada 300 pontos. A frase muda a cada visita.
- Aparecem prêmios no caminho: um café, com um de cinco efeitos sorteados, ou o Claude, que corre junto e resolve os obstáculos.
- O idioma segue o navegador: português para quem usa em português, inglês para os demais.
- O tema segue o sistema, e dá para fixar claro ou escuro. No escuro, a noite do jogo vira dia.

## Testes

```
node --test tests/*.test.js
```

Só precisam do Node 22 ou mais novo. O principal é um jogador que olha à frente e joga todas as combinações de obstáculos, em tamanho de celular e de computador, para provar que todas têm saída. Os outros conferem as regras, os sprites e se os dois idiomas têm os mesmos textos.

O GitHub Actions roda os testes a cada push na `main` e a cada pull request.

Depois de mudar um texto em `strings.js` ou `index.html`, atualize a página em português:

```
node tools/build-pt.js
```

## Autor

**Adam Macias**, Arquiteto de software, Engenheiro de IA e Analista de segurança da informação. JavaScript e TypeScript de ponta a ponta, com React, Next.js, Vue, Nuxt, Node.js e NestJS.

[LinkedIn](https://www.linkedin.com/in/adamrmac) | [GitHub](https://github.com/adammacias) | [macias.dev](https://macias.dev) | [public@macias.dev](mailto:public@macias.dev)

## Marcas

npm, GitHub, Chrome e Claude são marcas de seus donos. Os desenhos são homenagens feitas para este jogo, sem vínculo com as empresas.

## Licença

MIT, veja [LICENSE](LICENSE).

---

Em memória de minha amiga, Mara 🖤

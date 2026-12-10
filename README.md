# raaqfoods.com

Static site for Raaq Foods, served by GitHub Pages.

- Edit the page in `_src/index.html` (all ten languages live in its `I18N` dictionary).
- Build: `npm i jsdom` once, then `node _build/build.js`. It writes a pre-rendered page per language
  (`/index.html` for English, `/ar/`, `/fr/`, `/es/`, `/pt/`, `/de/`, `/tr/`, `/ru/`, `/zh/`, `/pl/`),
  each with its own title, description, canonical, hreflang links and structured data, plus `sitemap.xml`.
- Never edit the generated `index.html` files by hand: the next build overwrites them.

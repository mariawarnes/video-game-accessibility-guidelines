// Writes games/<slug>.html, one report page per game in data/games.js.
// The pages are thin shells: js/game-report.js renders the evidence from data/games.js,
// so editing evidence needs no rebuild. Run this only after adding, renaming or removing a game:
//   node tools/build-game-pages.mjs
import { readFileSync, writeFileSync, readdirSync, unlinkSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";

const root = new URL("..", import.meta.url);
const ctx = {};
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("data/games.js", root), "utf8") + "\nthis.games = games;", ctx);
const { gameSlug } = createRequire(import.meta.url)("../js/scoring.js");

// Where the site is published. Social media previews need full addresses.
const SITE = "https://mariawarnes.github.io/video-game-accessibility-guidelines/";

const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const page = g => `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(g.name)} accessibility report – Video Game Accessibility Guidelines (VGAG)</title>
<meta name="description" content="Evidence-based accessibility report for ${esc(g.name)}: score, rating and sourced status for each of the VGAG guidelines.">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Video Game Accessibility Guidelines (VGAG)">
<meta property="og:title" content="${esc(g.name)} accessibility report">
<meta property="og:description" content="Score, rating and sourced status for each of the VGAG guidelines.">
<meta property="og:url" content="${SITE}games/${gameSlug(g.name)}.html">
<meta property="og:image" content="${SITE}img/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Video Game Accessibility Guidelines: accessibility scores for popular games, showing the top three games with their score bars.">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="../css/scores.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>

<header class="site">
  <p>Video Game Accessibility Guidelines (VGAG)</p>
  <h1>${esc(g.name)}: accessibility report</h1>
</header>

<nav class="site" aria-label="Site">
  <ul>
    <li><a href="../index.html">Scores</a></li>
    <li><a href="../guidelines.html">Guidelines</a></li>
  </ul>
</nav>

<main id="main" data-game="${gameSlug(g.name)}">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="../index.html">Scores</a> › <span aria-current="page">${esc(g.name)}</span></nav>
  <div id="report"><noscript><p>This report needs JavaScript to show its evidence.</p></noscript></div>
</main>

<footer>
  <p>Found a mistake or a newer source? Statuses should change only when there's evidence.</p>
</footer>

<script src="../data/games.js"></script>
<script src="../js/scoring.js"></script>
<script src="../js/game-report.js"></script>
</body>
</html>
`;

// Evidence tagged for a platform the game doesn't list would never count towards a score.
const untagged = ctx.games.flatMap(g => g.e.filter(r => r.on && !g.platforms.includes(r.on))
  .map(r => `${g.name} ${r.id}: on:"${r.on}" is not one of ${g.platforms.join(", ")}`));
if (untagged.length) throw new Error("Evidence for an unlisted platform:\n" + untagged.join("\n"));

const wanted = new Set();
for (const g of ctx.games) {
  const file = gameSlug(g.name) + ".html";
  if (wanted.has(file)) throw new Error(`Two games share the page ${file}`);
  wanted.add(file);
  writeFileSync(new URL("games/" + file, root), page(g));
}
// A former name's address forwards to the game's current page.
const moved = (g, file) => `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<title>Moved: ${esc(g.name)} accessibility report</title>
<script>location.replace(${JSON.stringify(file)} + location.hash);</script>
<meta http-equiv="refresh" content="0; url=${file}">
<link rel="canonical" href="${file}">
</head>
<body>
<p>This report has moved: <a href="${file}">${esc(g.name)} accessibility report</a>.</p>
</body>
</html>
`;
for (const g of ctx.games) {
  for (const old of g.aka || []) {
    const file = gameSlug(old) + ".html";
    if (wanted.has(file)) throw new Error(`${old} (former name of ${g.name}) clashes with games/${file}`);
    wanted.add(file);
    writeFileSync(new URL("games/" + file, root), moved(g, gameSlug(g.name) + ".html"));
  }
}
for (const f of readdirSync(new URL("games/", root))) {
  if (f.endsWith(".html") && !wanted.has(f)) { unlinkSync(new URL("games/" + f, root)); console.log("removed games/" + f); }
}
const forwards = ctx.games.reduce((n, g) => n + (g.aka || []).length, 0);
console.log(`wrote ${wanted.size - forwards} game pages and ${forwards} forwarding pages`);

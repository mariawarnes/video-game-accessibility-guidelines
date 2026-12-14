// Draws img/og-image.png, the 1200x630 preview shown when the site is shared on social media.
// It shows the current top three of the overall ranking, so re-run it after scores change:
//   node tools/build-og-image.mjs
// Needs Playwright with Chromium (npm install playwright && npx playwright install chromium).
import { readFileSync, mkdirSync } from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";
// require also finds a globally installed Playwright (NODE_PATH), which import does not.
const { chromium } = createRequire(import.meta.url)("playwright");

const root = new URL("..", import.meta.url);
const ctx = {};
vm.createContext(ctx);
vm.runInContext(
  readFileSync(new URL("data/games.js", root), "utf8") + "\n" +
  readFileSync(new URL("js/scoring.js", root), "utf8") +
  "\nthis.games = games; this.buildRows = buildRows; this.tally = tally; this.tallyKey = tallyKey; this.gaarRating = gaarRating;",
  ctx);

// The overall ranking, with a game's platforms merged when their results match, as on the scores page.
const ranked = [];
ctx.buildRows(ctx.games)
  .map(row => ({ row, t: ctx.tally(row, "all") }))
  .sort((a, b) => b.t.score - a.t.score || b.t.coverage - a.t.coverage || a.row.name.localeCompare(b.row.name))
  .forEach(({ row, t }) => {
    const same = ranked.find(r => r.name === row.name && ctx.tallyKey(r.t) === ctx.tallyKey(t));
    if (same) same.platforms.push(row.platform);
    else ranked.push({ name: row.name, platforms: [row.platform], t });
  });
const top = ranked.slice(0, 3);

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const medal = ["#f2c94c", "#c5ced6", "#e0a272"];
const bar = t => {
  const w = n => (n / t.applicable * 100) + "%";
  return `<span class="track"><span class="met" style="width:${w(t.Y)}"></span><span class="part" style="width:${w(t.P)}"></span><span class="miss" style="width:${w(t.N)}"></span><span class="unk" style="width:${w(t.U)}"></span></span>`;
};

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; font-family: "Noto Sans", Inter, "Segoe UI", Roboto, sans-serif; background: #fff; color: #1a1a1a; }
  header { background: #005a9c; color: #fff; padding: 52px 72px 44px; height: 262px; }
  .site { font-size: 26px; opacity: .92; }
  h1 { font-size: 62px; line-height: 1.12; margin-top: 14px; letter-spacing: -.5px; }
  ol { list-style: none; padding: 30px 72px 0; }
  li { display: grid; grid-template-columns: 56px 420px 1fr 88px; align-items: center; gap: 22px;
       height: 78px; padding: 0 24px 0 18px; margin-bottom: 12px; background: #f3f6f9; box-shadow: inset 7px 0 0 var(--m); }
  .rank { width: 46px; height: 46px; border-radius: 50%; background: var(--m); display: grid; place-items: center; font-size: 25px; font-weight: 800; justify-self: end; }
  .name { font-size: 29px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .track { display: flex; height: 22px; background: #fff; }
  .met { background: #0a7a3e; } .miss { background: #c0271d; }
  .part { background: repeating-linear-gradient(45deg, #a35a00 0 4px, transparent 4px 8px); }
  .unk { background: repeating-linear-gradient(90deg, #9aa5b1 0 2px, transparent 2px 6px); }
  .url { position: absolute; left: 72px; bottom: 30px; font-size: 22px; color: #4a4a4a; }
  .score { font-size: 36px; font-weight: 800; text-align: right; font-variant-numeric: tabular-nums; }
</style></head><body>
  <header>
    <p class="site">Video Game Accessibility Guidelines (VGAG)</p>
    <h1>Accessibility scores for ${ctx.games.length} popular games, every status sourced</h1>
  </header>
  <ol>${top.map((r, i) => `<li style="--m:${medal[i]}"><span class="rank">${i + 1}</span><span class="name">${esc(r.name)}</span>${bar(r.t)}<span class="score">${r.t.score}</span></li>`).join("")}</ol>
  <p class="url">mariawarnes.github.io/video-game-accessibility-guidelines</p>
</body></html>`;

mkdirSync(new URL("img/", root), { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(html);
await page.screenshot({ path: new URL("img/og-image.png", root).pathname });
await browser.close();
console.log("wrote img/og-image.png: top three are " + top.map(r => `${r.name} (${r.t.score})`).join(", "));

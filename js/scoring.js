// Scoring shared by index.html (the scores page) and the game report pages. Needs data/games.js first.

const cats = [
  { id: "all", label: "Overall", prefix: null },
  { id: "1", label: "Vision" }, { id: "2", label: "Hearing" }, { id: "3", label: "Motor" },
  { id: "4", label: "Motion sickness" }, { id: "5", label: "Photosensitivity" }, { id: "6", label: "Cognitive" },
  { id: "7", label: "Difficulty" }, { id: "8", label: "Social" }, { id: "9", label: "Before and around" }
];
const STATUS = { Y: "Met", P: "Partial", N: "Missing", U: "Unknown", NA: "Not applicable" };

// A game with its platform rules (data/games.js) added as platform-specific evidence.
// The rule's source is appended to the game's sources.
function expandGame(g) {
  const e = [...g.e], sources = [...g.sources];
  platformRules.forEach(rule => {
    if (rule.unless && g[rule.unless]) return;
    const plats = g.platforms.filter(p => rule.platforms.includes(p) && !g.e.some(r => r.id === rule.id && r.on === p));
    if (!plats.length) return;
    let src = sources.findIndex(([, url]) => url === rule.source[1]);
    if (src < 0) { src = sources.length; sources.push(rule.source); }
    plats.forEach(p => e.push({ id: rule.id, s: rule.s, t: rule.t, src, on: p, rule: true }));
  });
  return { ...g, e, sources };
}

// One row per platform version. A record with `on` overrides the general record for that platform.
function platformRow(g, p) {
  const byId = {};
  g.e.forEach(r => { if (!r.on) byId[r.id] = r; });
  g.e.forEach(r => { if (r.on === p) byId[r.id] = r; });
  return { name: g.name, platform: p, sources: g.sources, e: byId };
}
function buildRows(gameList) {
  return gameList.map(expandGame).flatMap(g => g.platforms.map(p => platformRow(g, p)));
}

function inCat(id, cat) { return cat === "all" || id.split(".")[0] === cat; }
function tally(row, cat) {
  const t = { Y: 0, P: 0, N: 0, U: 0, applicable: 0 };
  criteria.forEach(([id]) => {
    if (!inCat(id, cat)) return;
    const s = row.e[id]?.s;
    if (s === "NA") return;
    t.applicable++;
    if (s === "Y" || s === "P" || s === "N") t[s]++; else t.U++;
  });
  t.score = t.applicable ? Math.round(((t.Y + t.P * 0.5) / t.applicable) * 100) : 0;
  t.coverage = t.applicable ? Math.round(((t.Y + t.P + t.N) / t.applicable) * 100) : 0;
  return t;
}
function gaarRating(score, coverage) {
  if (score >= 80 && coverage >= 90) return { tier: "AAA", label: "Exemplary", cls: "gaar-aaa" };
  if (score >= 60 && coverage >= 70) return { tier: "AA", label: "Highly Accessible", cls: "gaar-aa" };
  if (score >= 40 && coverage >= 40) return { tier: "A", label: "Accessible Basics", cls: "gaar-a" };
  return { tier: "—", label: "Insufficient data", cls: "" };
}

// Rows of one game that have identical results, merged into one entry with a list of platforms.
function tallyKey(t) { return [t.score, t.coverage, t.Y, t.P, t.N, t.U].join("|"); }

function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, "-"); }
// File name of a game's report page, e.g. "Baldur's Gate 3" -> "baldurs-gate-3".
function gameSlug(name) {
  return name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/['’]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function esc(s) {
  return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}

if (typeof module !== "undefined") module.exports = { gameSlug };

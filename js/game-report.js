// Renders one game's report page. Needs data/games.js and js/scoring.js first.
// The page names its game with <main data-game="<slug>">, where slug = gameSlug(game name).

const CATEGORY_NAMES = {
  "1": "Vision", "2": "Hearing", "3": "Motor", "4": "Motion sickness", "5": "Photosensitivity",
  "6": "Cognitive", "7": "Difficulty", "8": "Social and communication", "9": "Before and around the game"
};
const guidelineLink = id => `../guidelines.html#sc-${id.replace(".", "-")}`;
const platformTags = list => list.map(p => `<span class="platform-tag">${esc(p)}</span>`).join("");
const gaarBadge = g => g.cls ? `<span class="gaar ${g.cls}">${g.tier}</span>` : "";

// Platform versions with identical results are shown together.
function platformGroups(game) {
  const groups = [];
  game.platforms.forEach(p => {
    const row = platformRow(game, p);
    const key = tallyKey(tally(row, "all")) + "|" + JSON.stringify(row.e);
    const same = groups.find(gr => gr.key === key);
    if (same) same.platforms.push(p);
    else groups.push({ key, platforms: [p], row });
  });
  return groups;
}

function scoresSection(groups) {
  const overall = `
    <div class="table-wrap"><table>
      <caption class="sr">Overall score by platform</caption>
      <thead><tr><th scope="col">Platform</th><th scope="col">Rating</th><th scope="col">Score</th><th scope="col">Known</th>
        <th scope="col">Met</th><th scope="col">Partial</th><th scope="col">Missing</th><th scope="col">Unknown</th></tr></thead>
      <tbody>${groups.map(({ platforms, row }) => {
        const t = tally(row, "all"), g = gaarRating(t.score, t.coverage);
        return `<tr><th scope="row">${platformTags(platforms)}</th>
          <td>${g.cls ? `${gaarBadge(g)} ${g.label}` : g.label}${t.coverage < 25 ? ` <span class="flag">Not enough data</span>` : ""}</td>
          <td class="num"><strong>${t.score}</strong><span class="sr"> out of 100</span></td><td class="num">${t.coverage}%</td>
          <td class="num">${t.Y}</td><td class="num">${t.P}</td><td class="num">${t.N}</td><td class="num">${t.U}</td></tr>`;
      }).join("")}</tbody>
    </table></div>`;

  const byNeed = `
    <h3>Score by access need</h3>
    <div class="table-wrap"><table>
      <caption class="sr">Score out of 100 for each access need${groups.length > 1 ? ", by platform" : ""}</caption>
      <thead><tr><th scope="col">Access need</th>${groups.map(({ platforms }) =>
        `<th scope="col" class="num">${groups.length > 1 ? platforms.map(esc).join(", ") : "Score"}</th>`).join("")}</tr></thead>
      <tbody>${Object.entries(CATEGORY_NAMES).map(([cat, label]) => `<tr><th scope="row"><a href="#cat-${cat}">${label}</a></th>${
        groups.map(({ row }) => {
          const t = tally(row, cat);
          return `<td class="num">${t.applicable ? `${t.score} <span class="muted">(${t.coverage}% known)</span>` : "—"}</td>`;
        }).join("")}</tr>`).join("")}</tbody>
    </table></div>`;
  return overall + byNeed;
}

// The evidence shown for one guideline: the general record, plus any platform-specific ones.
function entriesFor(game, id) {
  const general = game.e.find(r => r.id === id && !r.on);
  const specific = game.e.filter(r => r.id === id && r.on);
  const covered = specific.map(r => r.on);
  const rest = game.platforms.filter(p => !covered.includes(p));
  // Platform-specific records saying the same thing share a row.
  // A platform tag that matches none of the game's platforms never counts towards a score.
  const out = [];
  specific.forEach(r => {
    const unscored = !game.platforms.includes(r.on);
    const same = out.find(o => !o.unscored && !unscored && o.rec.s === r.s && o.rec.t === r.t && o.rec.src === r.src);
    if (same) same.platforms.push(r.on);
    else out.push({ rec: r, platforms: [r.on], unscored });
  });
  if (rest.length) out.unshift({ rec: general || null, platforms: rest, rest: specific.length > 0 });
  return out;
}

function evidenceSection(game) {
  const hasSpecific = game.e.some(r => r.on);
  return Object.entries(CATEGORY_NAMES).map(([cat, label]) => {
    const ids = criteria.filter(([id]) => id.split(".")[0] === cat);
    return `
    <h3 id="cat-${cat}">${cat}. ${label}</h3>
    <div class="table-wrap"><table>
      <caption class="sr">${label} guidelines for ${esc(game.name)}</caption>
      <thead><tr><th scope="col">Guideline</th>${hasSpecific ? `<th scope="col">Platforms</th>` : ""}<th scope="col">Status</th><th scope="col">Evidence</th><th scope="col">Source</th></tr></thead>
      <tbody>${ids.map(([id, name]) => {
        const entries = entriesFor(game, id);
        return entries.map(({ rec, platforms, rest, unscored }, i) => {
          const head = i === 0
            ? `<th scope="row"${entries.length > 1 ? ` rowspan="${entries.length}"` : ""}><a href="${guidelineLink(id)}">${id} ${name}</a></th>` : "";
          const plat = hasSpecific
            ? `<td>${platforms.length === game.platforms.length ? "All" : (rest ? "Other: " : "") + platforms.map(esc).join(", ")}${
              unscored ? `<br><span class="flag">Not scored: not a listed platform</span>` : ""}</td>` : "";
          if (!rec) return `<tr>${head}${plat}<td class="st st-U">Unknown</td><td>No evidence documented</td><td>—</td></tr>`;
          return `<tr>${head}${plat}<td class="st st-${rec.s}">${STATUS[rec.s]}</td><td>${esc(rec.t)}</td>` +
            `<td><a href="#src-${rec.src + 1}" aria-label="Source ${rec.src + 1}">[${rec.src + 1}]</a></td></tr>`;
        }).join("");
      }).join("")}</tbody>
    </table></div>`;
  }).join("");
}

function sourcesSection(game) {
  if (!game.sources.length) return "<p>No sources found yet.</p>";
  return `<ol class="sources">${game.sources.map(([label, url], i) =>
    `<li id="src-${i + 1}"><a href="${esc(url)}">${esc(label)}</a></li>`).join("")}</ol>`;
}

function renderReport() {
  const main = document.getElementById("main");
  const found = games.find(g => gameSlug(g.name) === main.dataset.game);
  const game = found && expandGame(found);
  const out = document.getElementById("report");
  if (!found) { out.innerHTML = "<p>This game isn't in the scores data.</p>"; return; }

  const groups = platformGroups(game);
  out.innerHTML = `
    <p class="platforms-line">Platforms: ${game.platforms.map(esc).join(", ")}</p>
    ${notes[game.name] ? `<div class="notice" role="note"><p>${esc(notes[game.name])}</p></div>` : ""}
    <h2 id="h-scores">Scores</h2>
    ${groups.length > 1 ? "<p>Platforms are scored separately, because a source only counts for the platform it names.</p>" : ""}
    ${scoresSection(groups)}
    <h2 id="h-evidence">Evidence</h2>
    <p>Each status links to its source. Unknown means no source was found, not that the feature is missing.</p>
    ${evidenceSection(game)}
    <h2 id="h-sources">Sources</h2>
    ${sourcesSection(game)}`;
}

renderReport();

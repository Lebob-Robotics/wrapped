// Day 1 Wrapped: one page, a team picked by the address's hash (#29550). All figures come from data.js.
// Opening a team plays its story first (one card at a time, tap to move on), then shows the whole page.
(function () {
  const W = window.WRAPPED, app = document.getElementById("app");
  if (!W) { app.innerHTML = '<p class="note">The data did not load. Try again in a minute.</p>'; return; }
  const E = W.event, Z = W.zones, teams = W.teams, by = new Map(teams.map((t) => [t.n, t]));
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pc = (x) => (x == null ? "–" : Math.round(x * 100) + "%");
  const one = (x) => (x == null ? "–" : (Math.round(x * 10) / 10).toFixed(1));
  const nth = (n) => (n == null ? "" : "#" + n);
  const name = (n) => (by.get(n) ? by.get(n).name : "Team " + n);
  const link = (n) => `<a class="team" href="#${n}"><span class="n">${n}</span>${esc(name(n))}</a>`;
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  // Tiles added up by the game element they sit at ("your HIVE", "the top FLOWER"), biggest share first.
  function zones(list) {
    const m = new Map();
    list.forEach(([sq, sh, per]) => { const z = Z[sq] || "open floor", o = m.get(z) || [z, 0, 0]; o[1] += sh; o[2] += per; m.set(z, o); });
    return [...m.values()].sort((a, b) => b[1] - a[1]);
  }

  // The filters the heatmaps share, added to the page once. Each blurs a layer of fine dots and then cuts it off at a
  // level, which leaves one smooth shape; four levels make the four bands of a heatmap.
  (function () {
    const box = 'x="0" y="0" width="240" height="240" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"';
    const level = (id, cutAt) => `<filter id="${id}" ${box}><feGaussianBlur stdDeviation="5.5"/><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 ${-22 * cutAt}"/></filter>`;
    document.body.insertAdjacentHTML("beforeend", `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
      ${level("heat-1", 0.07)}${level("heat-2", 0.2)}${level("heat-3", 0.38)}${level("heat-4", 0.6)}</defs></svg>`);
  })();

  // A robot's use of the field for one job, between the tiles as well as on them. Scouts tap a tile, so each tile has
  // one figure, counted as sitting at its centre. Everywhere else is interpolated: a point's value is the weighted
  // mean of the four tile centres around it (bilinear), and nothing beyond the outer tiles. So two busy tiles side by
  // side read as one ridge running between them, with its top wherever the two balance, and a lone tile as a single
  // peak. Returns the field sampled every STEP of a tile, as [x, y, value 0 to 1] in the picture's units.
  const STEP = 4, CELL = 40;
  function surface(list) {
    const v = new Map(list.map((s) => [s[0], s[1]])), max = Math.max(0.0001, ...list.map((s) => s[1]));
    const at = (c, r) => (c < 0 || r < 0 || c > 5 || r > 5 ? 0 : v.get(String.fromCharCode(65 + c) + (r + 1)) || 0);
    const out = [];
    for (let iy = 0; iy <= 6 * STEP; iy++) for (let ix = 0; ix <= 6 * STEP; ix++) {
      const gx = ix / STEP - 0.5, gy = iy / STEP - 0.5, c = Math.floor(gx), r = Math.floor(gy), fx = gx - c, fy = gy - r;
      const val = (at(c, r) * (1 - fx) + at(c + 1, r) * fx) * (1 - fy) + (at(c, r + 1) * (1 - fx) + at(c + 1, r + 1) * fx) * fy;
      if (val > max * 0.02) out.push([ix * CELL / STEP, iy * CELL / STEP, val / max]);
    }
    return out;
  }
  let heatId = 0;
  // One job's heatmap as four bands, drawn from the sampled surface.
  function heat(list, job) {
    if (!list.length) return "";
    const id = "h" + heatId++;
    const dots = surface(list).map(([x, y, w]) => `<circle cx="${x}" cy="${y}" r="6" opacity="${w.toFixed(2)}"/>`).join("");
    return `<g class="heat ${job}"><defs><g id="${id}">${dots}</g></defs><use href="#${id}" filter="url(#heat-1)" opacity=".2"/><use href="#${id}" filter="url(#heat-2)" opacity=".4"/><use href="#${id}" filter="url(#heat-3)" opacity=".65"/><use href="#${id}" filter="url(#heat-4)"/></g>`;
  }

  // A robot's field map: where it collects (red) under where it scores from in TELEOP (yellow), each a smooth heatmap,
  // brighter where there was more. The field is as the strategy app draws it: six tiles a side, the team's own
  // alliance on the left, its own HIVE, LOADING ZONE and GARDEN outlined yellow. `small` drops the small labels.
  // `half` marks the halfway line. "far" also keeps only the tiles on the opposing half (columns D to F) and marks the
  // other half as left to the partner, which is Lebob's plan.
  function field(t, label, small, half) {
    const far = half === "far";
    if (far) t = { ...t, shots: t.shots.filter((x) => x[0] >= "D"), picks: t.picks.filter((x) => x[0] >= "D") };
    let g = "";
    for (let i = 1; i < 6; i++) g += `<path class="line" d="M${i * CELL} 0V240M0 ${i * CELL}H240"/>`;
    g += heat(t.picks, "picks") + heat(t.shots, "shots");
    g += '<rect class="place own" x="1.5" y="42" width="22.5" height="38" rx="3"/><rect class="place" x="216" y="162" width="22.5" height="38" rx="3"/>'
      + '<rect class="place own" x="84" y="80" width="33" height="82" rx="6"/><rect class="place" x="123" y="80" width="33" height="82" rx="6"/>'
      + '<rect class="place own fill" x="3" y="233" width="44" height="5.5" rx="2"/><rect class="place fill" x="193" y="1.5" width="44" height="5.5" rx="2"/>'
      + '<circle class="flower" cx="81" cy="6" r="3.5"/><circle class="flower" cx="233" cy="80" r="3.5"/><circle class="flower" cx="7" cy="159" r="3.5"/><circle class="flower" cx="158" cy="234" r="3.5"/>'
      + '<text class="tag" x="100.5" y="121">HIVE</text><text class="tag" x="139.5" y="121">HIVE</text>';
    if (half) g += '<path class="mid" d="M120 0V240"/>';
    if (far) g += '<text class="tag yours" x="60" y="196">LEFT</text><text class="tag yours" x="60" y="208">FOR YOU</text>';
    if (!small) g += '<text class="tag sm" x="13" y="58">LOAD</text><text class="tag sm" x="13" y="65">ZONE</text><text class="tag sm" x="227" y="178">LOAD</text><text class="tag sm" x="227" y="185">ZONE</text>'
      + '<text class="tag sm" x="25" y="227">GARDEN</text><text class="tag sm" x="215" y="13">GARDEN</text>'
      + '<text class="tag sm" x="81" y="15">FLOWER</text><text class="tag sm" x="216" y="80">FLOWER</text><text class="tag sm" x="24" y="159">FLOWER</text><text class="tag sm" x="158" y="225">FLOWER</text>';
    // A clear tile over each one used, so pointing at it still gives its figures.
    const shot = new Map(t.shots.map((s) => [s[0], s])), pick = new Map(t.picks.map((s) => [s[0], s]));
    g += [...new Set([...shot.keys(), ...pick.keys()])].map((sq) => {
      const s = shot.get(sq), p = pick.get(sq), words = [s && `${s[2]} scored a match (${pc(s[1])} of its TELEOP scoring)`, p && `${p[2]} picked up a match (${pc(p[1])} of its pick-ups)`].filter(Boolean).join("; ");
      return `<rect class="hit" x="${(sq.charCodeAt(0) - 65) * CELL}" y="${(Number(sq.slice(1)) - 1) * CELL}" width="40" height="40"><title>Tile at ${Z[sq]}: ${words}</title></rect>`;
    }).join("");
    return `<svg class="field" viewBox="0 0 240 240" role="img" aria-label="${esc(label)}">${g}</svg>`;
  }
  const mapKey = '<ul class="key"><li class="shot">Scores from</li><li class="pick">Collects</li></ul>';
  const solo = (t) => field(t, mapWords(t)) + mapKey;
  const mapWords = (t) => { const s = zones(t.shots), p = zones(t.picks); return `Field map for ${t.n} ${t.name}: scores most from ${s.slice(0, 2).map((x) => x[0]).join(" and ")}; picks up most at ${p.slice(0, 2).map((x) => x[0]).join(" and ") || "no tile we saw"}.`; };
  const floorHead = (t) => { const s = zones(t.shots)[0]; return s[1] >= 0.5 ? `You set up shop at <b>${s[0]}</b>.` : `You scored from all over. <b>${cap(s[0])}</b> saw the most.`; };
  const floorLine = (t) => {
    const s = zones(t.shots), p = zones(t.picks)[0];
    return `${pc(s[0][1])} of your TELEOP scoring came from the tiles at ${s[0][0]}${s[1] ? `, then ${s.slice(1, 3).map((x) => `${x[0]} (${pc(x[1])})`).join(" and ")}` : ""}. ${p ? `You collected most at ${p[0]}, and on ${t.picks.length} tile${t.picks.length === 1 ? "" : "s"} in all.` : ""}`;
  };

  const tile = (k, v, sub) => `<div class="tile"><dt>${k}</dt><dd>${v}${sub ? `<small>${sub}</small>` : ""}</dd></div>`;
  const card = (label, body, cls) => `<section class="card${cls ? " " + cls : ""}"><p class="label">${label}</p>${body}</section>`;
  const duo = (t, o) => `<div class="duo">
      <figure>${field(t, mapWords(t), true)}<figcaption><span class="mono">${t.n}</span>${esc(t.name)}</figcaption></figure>
      <figure>${field(o, mapWords(o), true)}<figcaption><span class="mono">${o.n}</span>${esc(o.name)}</figcaption></figure>
    </div>${mapKey}`;
  // The plan with Lebob as a picture: the team's day 1 map beside Lebob's opposing-half tiles only.
  const plan = (t, o) => `<div class="duo">
      <figure>${field(t, mapWords(t), true, "mid")}<figcaption><span class="mono">${t.n}</span>${esc(t.name)}, as you played</figcaption></figure>
      <figure>${field(o, `Field map for ${o.n} ${o.name} on the opposing half only, with your alliance's half left empty.`, true, "far")}<figcaption><span class="mono">${o.n}</span>${esc(o.name)}, opposing half</figcaption></figure>
    </div>${mapKey}`;
  const syncWords = (t, a) => `As you both played on day 1, you and ${a.team} share ${pc(a.same)} of your tiles. If they move a third of their game onto other tiles they already use, that comes down to ${pc(a.fit)}, level with the lowest of any robot in the top half on points.`;
  const clashWords = (b) => `${pc(b.same)} of your tiles are also theirs as played, and ${pc(b.fit)} still are after they move a third of their game out of your way, the most of any partner. That is two robots with the same good idea. If you draw each other, sort out who takes which side in the queue.`;

  // A team with Lebob (29550) as its partner: what our scouting says about the two maps, for the team's own page.
  const US = 29550;
  // Lebob's plan is to play on the opposing alliance's half and leave its own alliance's half to its partner, so the
  // card is about what is left of the overlap when Lebob is over there.
  const lebobHead = (l) => (l.away <= 0.08 ? "Lebob takes the opposing half. Your side is yours." : l.away <= 0.2 ? "Lebob takes the opposing half. You would barely meet." : "You work the opposing half too. Worth a chat with Lebob.");
  // Where the two robots do the same job on the same tiles, by game element, biggest first. `far` looks only at the
  // opposing half (columns D to F).
  function sharedAt(t, o, job, far) {
    const theirs = new Map(o[job].map((x) => [x[0], x[1]])), m = new Map();
    t[job].forEach(([sq, sh]) => { const both = Math.min(sh, theirs.get(sq) || 0); if (both >= 0.03 && (!far || sq >= "D")) m.set(Z[sq], (m.get(Z[sq]) || 0) + both); });
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 2).map((x) => x[0]);
  }
  // Why the figure is what it is, in a sentence or two, for the card and the story card.
  const lebobWhy = (l) => (l.away <= 0.005
    ? "Lebob plays on the opposing alliance's half of the field, so your alliance's side stays clear for your cycles. On day 1's maps the two of you would not meet at all."
    : "Lebob plays on the opposing alliance's half of the field, so your alliance's side stays clear for your cycles.");
  function lebobWords(t) {
    const l = t.lebob, us = by.get(US), L = E.lebob, score = sharedAt(t, us, "shots", true), collect = sharedAt(t, us, "picks", true);
    const where = [score.length && `scoring from ${score.join(" and ")}`, collect.length && `collecting at ${collect.join(" and ")}`].filter(Boolean).join(", and ");
    const game = t.day2.find((m) => m.partner === US);
    const lead = `${lebobWhy(l)}${l.same - l.away >= 0.03 ? ` Had you both played your day 1 games side by side, you would have ${pc(1 - l.same)} of your tiles to yourself. With Lebob across the field it is ${pc(1 - l.away)}.` : ""}`;
    const more = `On day 1 you did ${pc(l.shotsHome)} of your scoring and ${pc(l.picksHome)} of your collecting on your own half. Lebob did ${pc(L.awayShots)} of its scoring and ${pc(L.awayPicks)} of its collecting on the opposing half, so this is a game it already plays. `
      + `${l.away > 0.005 && where ? `What is left to sort out between you: ${where}. ` : ""}`
      + `${game ? `You play together in ${game.label} at ${game.time} on Sunday.` : ""}`;
    return `<p class="lead">${lead}</p><p class="more">${more}</p>`;
  }
  function lebobCard(label, t) {
    const l = t.lebob, us = by.get(US);
    return card(label, `
      <p class="big">${pc(1 - l.away)}<small>of your tiles to yourself with Lebob as your partner</small></p>
      <h2>${lebobHead(l)}</h2>
      ${lebobWords(t)}
      ${plan(t, us)}
      <dl class="tiles four">
        ${tile("Lebob on the opposing half", pc(1 - l.away), "of your tiles to yourself")}
        ${tile("Both as played", pc(1 - l.same), "of your tiles to yourself on day 1's maps")}
        ${tile("Lost to waiting", one(l.lost), "points a match, simulated as played")}
        ${tile("As an alliance", one(l.meshed), "points a match")}
      </dl>
      <p class="note">Each map has its own alliance on the left, so the opposing half is the right-hand half of both. The dashed line is halfway. Lebob's map shows only the opposing-half tiles it used on day 1, in the shares it used them, and that is what the opposing-half figure is worked out from. Lebob made this page, so read this card knowing that. The figures are worked out the same way for every team, and Lebob's own points are ${one(us.pts)} a match, ${nth(us.place.pts)} of ${E.teams}.</p>`);
  }

  function pairCard(label, head, t, p, words, rest, restLabel) {
    return card(label, `
      <h2>${head}</h2>
      <p class="lead">${words}</p>
      ${duo(t, by.get(p.team))}
      <dl class="tiles four">
        ${tile("Same tiles", pc(p.same), "as played on day 1")}
        ${tile("After making room", pc(p.fit), "they move up to a third of their game")}
        ${tile("Lost to waiting", one(p.lost), "points a match, simulated")}
        ${tile("As an alliance", one(p.meshed), "points a match")}
      </dl>
      ${rest.length ? `<p class="note">${restLabel}</p><ul class="rows">${rest.map((q) => `<li><span>${link(q.team)}</span><span class="v">${pc(q.fit)} <small>after making room</small></span></li>`).join("")}</ul>` : ""}`);
  }

  function teamPage(t) {
    const i = teams.indexOf(t), prev = teams[(i + teams.length - 1) % teams.length], next = teams[(i + 1) % teams.length];
    const rec = `${t.w}–${t.l}${t.t ? "–" + t.t : ""}`;
    const out = [];
    let no = 0;
    const num = (title) => `${String(++no).padStart(2, "0")} · ${title}`;
    out.push(`<section class="card hero">
      <p class="num">${t.n} · ${esc(E.name)} · Day 1</p>
      <h1>${esc(t.name)}</h1>
      <div><p class="title-name">${esc(t.title.name)}</p><p class="lead">${esc(t.title.line)}</p></div>
      <dl class="tiles">
        ${tile("Rank", t.rank == null ? "–" : nth(t.rank), `of ${E.teams} overnight`)}
        ${tile("Record", rec, `${t.day1.length} qualification${t.day1.length === 1 ? "" : "s"} played`)}
        ${tile("Ranking points", t.rp == null ? "–" : t.rp, "official")}
      </dl>
      <div><button class="btn" id="replay" type="button">▶ Replay story</button></div></section>`);

    if (t.pts != null) {
      const sum = Math.max(0.1, t.auto + t.tele + t.park);
      out.push(card(num("Your day in points"), `
        <p class="big">${one(t.pts)}<small>points a match · ${nth(t.place.pts)} of ${E.teams}</small></p>
        <div class="split" role="img" aria-label="AUTO ${one(t.auto)}, TELEOP ${one(t.tele)}, parking ${one(t.park)} points a match">
          <i class="a" style="flex:${t.auto / sum}"></i><i class="t" style="flex:${t.tele / sum}"></i><i class="p" style="flex:${t.park / sum}"></i></div>
        <ul class="key"><li class="a">AUTO <b>${one(t.auto)}</b></li><li class="t">TELEOP <b>${one(t.tele)}</b></li><li class="p">Parking <b>${one(t.park)}</b></li></ul>
        <dl class="tiles">
          ${t.best ? tile("Best match", one(t.best.pts), t.best.label.startsWith("PR") ? `practice ${t.best.label.slice(2)}` : t.best.label) : ""}
          ${tile("AUTO place", nth(t.place.auto), `of ${E.teams}`)}
          ${tile("Left the start", pc(t.leave), "of AUTO runs")}
        </dl>
        <p class="note">Your own robot's points as our scouts counted them, across ${t.matches} scouted match${t.matches === 1 ? "" : "es"}${t.practice ? ` (${t.practice} of them practice)` : ""}. Official scores are per alliance, so these will not match the scoreboard.</p>`));
    }

    if (t.can) {
      out.push(card(num("Your field"), `
        <h2>${floorHead(t)}</h2>
        <p class="lead">${floorLine(t)}</p>
        ${solo(t)}
        <p class="note">Brighter is more. Every match is turned so your alliance station is on the left, with your HIVE, LOADING ZONE and GARDEN outlined in yellow. The small circles are the FLOWERS. Tap or hover a tile for its figures.</p>`));
      out.push(card(num("Your cycles"), `
        <p class="big">${one(t.cycle)}<small>seconds a cycle · ${nth(t.place.cycle)} fastest</small></p>
        <dl class="tiles">
          ${tile("Cycles a match", one(t.perMatch))}
          ${tile("Load scored", pc(t.acc), `${nth(t.place.acc)} of ${teams.filter((x) => x.acc != null).length}`)}
          ${tile("Scoring tiles", t.shots.length, `${nth(t.place.squares)} most`)}
        </dl>
        <p class="note">A cycle runs from one shot, through collecting, to the next shot. Load scored is pieces in per cycle out of a full load of 4, so shooting before you are full lowers it too.</p>`));

      const a = t.sync[0], b = t.clash[0];
      out.push(pairCard(num("Best alliance fit"), `Your field maps fit best with <b>${esc(name(a.team))}</b>.`, t, a, syncWords(t, a), t.sync.slice(1), "Next best fits"));
      out.push(pairCard(num("Elbows out"), `You and <b>${esc(name(b.team))}</b> want the same tiles.`, t, b, clashWords(b), t.clash.slice(1), "Also close quarters"));
      if (t.lebob) out.push(lebobCard(num("You and Lebob"), t));
    } else {
      out.push(card(num("Your field"), `<h2>The map is still blank.</h2><p class="lead">Our scouts did not record enough scoring cycles for ${esc(t.name)} on day 1 to draw a field map or try it with alliance partners. Sunday's matches fill it in.</p>`));
    }

    { const f = funBits(t); if (f.length >= 2) out.push(funCard(num("The fun bits"), f)); }

    if (t.day1.length) out.push(card(num("Day 1, match by match"), `
      <div class="table-wrap"><table><thead><tr><th>Match</th><th>Partner</th><th>Opponents</th><th class="r">Score</th><th class="r">You</th></tr></thead><tbody>
      ${t.day1.map((m) => `<tr><td>${m.label} <span class="res ${m.us > m.them ? "W" : m.us < m.them ? "L" : "T"}">${m.us > m.them ? "W" : m.us < m.them ? "L" : "T"}</span></td><td>${m.partner ? link(m.partner) : "–"}</td><td>${m.opp.map(link).join("<br>")}</td><td class="r">${m.us}–${m.them}</td><td class="r">${m.pts == null ? "–" : one(m.pts)}</td></tr>`).join("")}
      </tbody></table></div>
      <p class="note">Score is the official alliance score. You is your robot's scouted points in that match; a dash means we had no scout on you.</p>`));

    if (t.day2.length) out.push(card(num("Sunday's qualifications"), `
      <h2>${t.day2.length} match${t.day2.length === 1 ? "" : "es"} to come.</h2>
      <div class="table-wrap"><table><thead><tr><th>Match</th><th>Partner</th><th class="r">Shared tiles</th><th>Opponents</th></tr></thead><tbody>
      ${t.day2.map((m) => `<tr><td>${m.label}<br><span class="mono">${m.time}</span></td><td>${m.partner ? link(m.partner) : "–"}</td><td class="r">${m.same == null ? "–" : `${pc(m.same)} → ${pc(m.fit)}`}</td><td>${m.opp.map(link).join("<br>")}</td></tr>`).join("")}
      </tbody></table></div>
      <p class="note">Shared tiles is how much your field map and your partner's overlap as played, then what is left if the more flexible of you makes room. A big gap between the two is worth a chat in the queue about who goes where. Times are as scheduled, Sydney time.</p>`));

    out.push(card("How to read this", `
      <p class="note">Everything here comes from Lebob's match scouting on Friday's practice and Saturday's qualifications: ${E.reports} reports across ${E.teams} teams, two to four matches a robot. That is a small sample, and a scout's tap is not a referee's count.</p>
      <p class="note">Same tiles compares where two robots score from and where they pick up in TELEOP: each field map is turned into shares that add to 100%, and the shares the two have in common are added up. The field maps are smoothed between tiles: scouts tap a tile, and the map fills in the floor between neighbouring tiles from the tiles around it. Lost to waiting comes from a simulation that plays 200 TELEOPs for the alliance with their scouted cycle times. It is a model. It has not been checked against results, robots only block each other on a tile, and AUTO is left out.</p>
      <p class="note">After making room asks what a partner could do about the overlap. You play as you did. The partner may move up to a third of its scoring and a third of its collecting off the tiles you want, and only onto tiles it already used on day 1, leaning up to twice as hard on each. So a robot whose main tiles are your main tiles stays a clash, and a robot that works many tiles can step aside for more teams. Best alliance fit is the partner that leaves the least overlap this way, picked only from robots in the top half on scouted points (${one(E.worth)} a match or more) that we scouted at least twice. Overlaps within 5 points of each other count as level, since two or three matches cannot tell them apart, and the stronger robot wins. Elbows out is the one that leaves the most, from every robot. The third and the doubling are our assumptions.</p>`));

    out.push(`<nav class="nav" aria-label="Teams"><a class="btn" href="#${prev.n}">← ${prev.n}</a><a class="btn" href="#">All teams</a><button class="btn go" id="share" type="button">Copy link</button><a class="btn" href="#${next.n}">${next.n} →</a></nav>`);
    return out.join("");
  }

  // The fun bits: small true things from the same sheets, each [label, figure, line]. Only the ones we have data for.
  const SONG = 190; // seconds of The Days, the track under the story
  function funBits(t) {
    const f = [];
    if (t.can) {
      const used = new Set([...t.shots, ...t.picks].map((x) => x[0])).size;
      f.push(["Tiles visited", `${used} of 36`, used >= 24 ? "You have seen most of the field. Send a postcard from the rest." : used <= 10 ? "You know what you like." : "The other tiles will have to wait for Sunday."]);
      if (t.cycle) f.push(["Cycles in one song", String(Math.floor(SONG / t.cycle)), `The track under your story runs 3 minutes 10. At ${one(t.cycle)} seconds a cycle, that is how many you would fit in.`]);
      if (t.perMatch && t.acc) f.push(["Game pieces a match", String(Math.round(t.perMatch * t.acc * 4)), "Scored, by our scouts' count. The field reset crew counted them too."]);
      const fav = t.shots[0];
      if (fav) f.push(["Favourite tile", `${one(fav[2])} a match`, `Scored from one tile at ${Z[fav[0]]}. The carpet there knows your wheels.`]);
      if (t.twin) f.push(["Field twin", `${t.twin.team}`, `${esc(name(t.twin.team))} drew the map most like yours: ${pc(t.twin.same)} the same. Great minds, same tiles.`]);
    }
    if (t.spread != null) f.push(["Best to quietest match", `${one(t.spread)} points`, t.spread <= 15 ? "You could set a watch by it." : t.spread >= 60 ? "Never a dull match." : "Some matches were louder than others."]);
    return f;
  }
  const funCard = (label, f) => card(label, `<h2>Things nobody asked us to count.</h2>
      <dl class="tiles fun">${f.map(([k, v, line]) => `<div class="tile"><dt>${k}</dt><dd>${v}<small>${line}</small></dd></div>`).join("")}</dl>`);

  // The story: a few full-screen cards, each one fact. `yellow` cards are black on brand yellow. A number written
  // as <b data-count="66.7"> counts up when its card comes on.
  function slides(t) {
    const s = [];
    const line = (i, html, cls) => `<div class="in ${cls || ""}" style="--i:${i}">${html}</div>`;
    s.push({ html: line(0, `<p class="s-num">${t.n}</p>`) + line(1, `<h2 class="s-huge">${esc(t.name)}</h2>`) + line(3, `<p class="s-text">Day 1 at the ${esc(E.name)} is done. Here is how it looked from the stands.</p>`) });
    s.push({ yellow: true, html: line(0, `<p class="s-kicker">On day 1 you were</p>`) + line(2, `<h2 class="s-huge">${esc(t.title.name)}</h2>`) + line(4, `<p class="s-text">${esc(t.title.line)}</p>`) });
    if (t.pts != null) {
      const sum = Math.max(0.1, t.auto + t.tele + t.park);
      s.push({ html: line(0, `<p class="s-kicker">Your robot scored</p>`) + line(1, `<p class="s-count"><b data-count="${t.pts}">0.0</b></p><p class="s-text">points a match, ${nth(t.place.pts)} of ${E.teams} on our sheets</p>`)
        + line(4, `<div class="split grow"><i class="a" style="flex:${t.auto / sum}"></i><i class="t" style="flex:${t.tele / sum}"></i><i class="p" style="flex:${t.park / sum}"></i></div><ul class="key"><li class="a">AUTO <b>${one(t.auto)}</b></li><li class="t">TELEOP <b>${one(t.tele)}</b></li><li class="p">Parking <b>${one(t.park)}</b></li></ul>`) });
    }
    if (t.can) {
      const a = t.sync[0], b = t.clash[0];
      s.push({ html: line(0, `<p class="s-kicker">Your field</p>`) + line(1, `<h2 class="s-head">${floorHead(t)}</h2>`) + line(2, solo(t), "map") });
      s.push({ html: line(0, `<p class="s-kicker">Your cycles</p>`) + line(1, `<p class="s-count"><b data-count="${t.cycle}">0.0</b></p><p class="s-text">seconds from shot to shot, ${nth(t.place.cycle)} fastest here</p>`)
        + line(4, `<p class="s-text">${one(t.perMatch)} cycles a match, ${pc(t.acc)} of a full load scored each time.</p>`) });
      s.push({ html: line(0, `<p class="s-kicker">Best alliance fit</p>`) + line(1, `<h2 class="s-head">Your field maps fit best with <b>${esc(name(a.team))}</b>.</h2>`) + line(3, duo(t, by.get(a.team)), "map")
        + line(5, `<p class="s-text">They can make room until only <b data-count="${Math.round(a.fit * 100)}" data-whole="1">0</b>% of your tiles are shared.</p>`) });
      s.push({ html: line(0, `<p class="s-kicker">Elbows out</p>`) + line(1, `<h2 class="s-head">You and <b>${esc(name(b.team))}</b> want the same tiles.</h2>`) + line(3, duo(t, by.get(b.team)), "map")
        + line(5, `<p class="s-text"><b data-count="${Math.round(b.fit * 100)}" data-whole="1">0</b>% of your tiles are theirs even after they make room.</p>`) });
    }
    if (t.lebob) s.push({ yellow: true, html: line(0, `<p class="s-kicker">You and Lebob as an alliance</p>`)
      + line(1, `<p class="s-count"><b data-count="${100 - Math.round(t.lebob.away * 100)}" data-whole="1">0</b>%</p><p class="s-text">of your tiles to yourself. Side by side as on day 1, only <b>${pc(1 - t.lebob.same)}</b>.</p>`)
      + line(3, plan(t, by.get(US)), "map")
      + line(5, `<p class="s-text">${lebobWhy(t.lebob)}</p>`) });
    { const f = funBits(t).filter((x) => x[0] !== "Favourite tile" && x[0] !== "Best to quietest match").slice(0, 3);
      if (f.length >= 2) s.push({ html: line(0, `<p class="s-kicker">Things nobody asked us to count</p>`) + f.map(([k, v, text], i) => line(2 + i * 4, `<p class="s-fun"><b>${v}</b><span>${k.toLowerCase()}</span></p><p class="s-text sm">${text}</p>`)).join("") }); }
    const m = t.day2[0];
    s.push({ html: line(0, `<p class="s-kicker">Sunday</p>`) + line(1, `<h2 class="s-head">${t.day2.length ? `<b>${t.day2.length}</b> qualification${t.day2.length === 1 ? "" : "s"} to come.` : "That was your day 1."}</h2>`)
      + (m ? line(3, `<p class="s-text">First up: ${m.label} at ${m.time}${m.partner ? ` with ${esc(name(m.partner))}` : ""}.</p>`) : "")
      + line(5, `<p><button class="btn go" data-done type="button">See the full wrap</button></p>`) });
    return s;
  }

  let story = null;
  function closeStory() {
    if (!story) return;
    document.removeEventListener("keydown", story.key);
    story.el.remove(); story = null; music.stop();
    document.body.classList.remove("in-story");
    app.focus({ preventScroll: true });
  }
  // Music under the story. Browsers only let sound start after a tap or key press, so if the story opened by itself
  // the track starts on the first one. The choice to turn it off lasts for the visit.
  const music = {
    el: null, btn: null, fade: 0,
    off: () => { try { return sessionStorage.getItem("wrapped-music") === "off"; } catch (e) { return false; } },
    label() { if (this.btn) { const on = !this.off(); this.btn.textContent = on ? "Music on" : "Music off"; this.btn.setAttribute("aria-pressed", String(on)); } },
    start(btn) {
      if (btn) this.btn = btn;
      this.label();
      if (this.off() || !story) return;
      if (!this.el) { this.el = new Audio("audio/the-days.m4a"); this.el.loop = true; this.el.preload = "auto"; }
      clearInterval(this.fade); this.el.volume = 0.6;
      if (this.el.paused) { const p = this.el.play(); if (p && p.catch) p.catch(() => {}); }
    },
    toggle(btn) {
      try { sessionStorage.setItem("wrapped-music", this.off() ? "on" : "off"); } catch (e) {}
      this.btn = btn;
      if (this.off()) { this.label(); if (this.el) this.el.pause(); } else this.start();
    },
    stop() {
      const a = this.el; this.btn = null;
      if (!a || a.paused) return;
      clearInterval(this.fade);
      this.fade = setInterval(() => { if (a.volume > 0.06) a.volume -= 0.05; else { clearInterval(this.fade); a.pause(); a.currentTime = 0; } }, 40);
    },
  };
  function playStory(t) {
    closeStory();
    const all = slides(t), el = document.createElement("div");
    el.className = "story"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", `${t.name}: day 1 story`);
    el.innerHTML = `<div class="s-bars">${all.map(() => "<i><b></b></i>").join("")}</div>
      <button class="s-skip" type="button" data-done>Skip</button>
      <button class="s-sound" type="button" data-sound aria-pressed="true">Music on</button>
      <div class="s-stage" aria-live="polite"></div>
      <p class="s-hint">Tap to continue</p>`;
    document.body.appendChild(el); document.body.classList.add("in-story");
    const stage = el.querySelector(".s-stage"), bars = [...el.querySelectorAll(".s-bars i")];
    let at = -1;
    const go = (n) => {
      if (n >= all.length) return closeStory();
      at = Math.max(0, n);
      el.classList.toggle("yellow", !!all[at].yellow);
      bars.forEach((b, i) => { b.className = i < at ? "done" : i === at ? "on" : ""; });
      stage.innerHTML = `<div class="slide">${all[at].html}</div>`;
      stage.querySelectorAll("[data-count]").forEach((b) => {
        const to = Number(b.dataset.count), fmt = (x) => (b.dataset.whole ? String(Math.round(x)) : x.toFixed(1));
        if (still) { b.textContent = fmt(to); return; }
        const delay = 250 + 120 * Number(getComputedStyle(b.closest(".in")).getPropertyValue("--i") || 0), t0 = performance.now() + delay;
        const step = (now) => { if (!b.isConnected) return; const p = Math.min(1, Math.max(0, (now - t0) / 900)); b.textContent = fmt(to * (1 - Math.pow(1 - p, 3))); if (p < 1) setTimeout(() => step(performance.now()), 16); };
        setTimeout(() => step(performance.now()), delay);
      });
    };
    // The bar of the card on screen fills, then the story moves on by itself (not on the last card, or with motion off).
    el.addEventListener("animationend", (e) => { if (e.target.parentNode && e.target.parentNode.classList.contains("on") && e.target.closest(".s-bars") && at < all.length - 1) go(at + 1); });
    el.addEventListener("click", (e) => {
      if (e.target.closest("[data-done]")) return closeStory();
      if (e.target.closest("[data-sound]")) return music.toggle(e.target.closest("[data-sound]"));
      music.start();
      if (e.target.closest("a")) return;
      go(e.clientX < window.innerWidth * 0.3 ? at - 1 : at + 1);
    });
    const key = (e) => {
      music.start();
      if (e.key === "Escape") closeStory();
      else if (e.key === "ArrowRight" || e.key === " " || e.key === "Enter") { if (e.target.closest && e.target.closest("button")) return; e.preventDefault(); go(at + 1); }
      else if (e.key === "ArrowLeft") go(at - 1);
    };
    document.addEventListener("keydown", key);
    story = { el, key };
    music.start(el.querySelector("[data-sound]"));
    go(Math.min(all.length, Number((location.search.match(/[?&]card=([0-9]+)/) || [])[1]) || 1) - 1);
    el.querySelector(".s-skip").focus({ preventScroll: true });
  }
  const seen = (n) => { try { return sessionStorage.getItem("wrapped:" + n) === "1"; } catch { return false; } };
  const markSeen = (n) => { try { sessionStorage.setItem("wrapped:" + n, "1"); } catch { /* private mode: the story plays again */ } };

  function home() {
    const A = E.awards, t = (n) => by.get(n);
    const award = (k, n, v) => `<li><span><small>${k}</small><br>${link(n)}</span><span class="v">${v}</span></li>`;
    const two = (k, p, v) => `<li><span><small>${k}</small><br>${link(p.a)} and ${link(p.b)}</span><span class="v">${v}</span></li>`;
    return `<section class="card hero">
        <p class="num">${esc(E.code)} · ${esc(E.day)}</p>
        <h1>Day 1 Wrapped</h1>
        <p class="lead">${E.played} of ${E.total} qualifications are done at the ${esc(E.name)}. Our scouts filed ${E.reports} reports on ${E.teams} robots. Here is what each team's day looked like from the stands, and which alliances fit together.</p>
      </section>
      ${card("Find your team", `
        <input class="search" id="q" type="search" placeholder="Team number or name" aria-label="Find a team by number or name" autocomplete="off">
        <ul class="teams" id="list">${teams.map((x) => `<li data-k="${x.n} ${esc(x.name.toLowerCase())}"><a href="#${x.n}"><span class="n">${x.n}</span>${esc(x.name)}<span class="who">${esc(x.title.name)}</span></a></li>`).join("")}</ul>
        <p class="note" id="none" hidden>No team matches that.</p>`)}
      ${card("Day 1 honours", `
        <ul class="rows">
          ${award("Most points a match", A.pts, one(t(A.pts).pts))}
          ${award("Fastest cycle", A.cycle, one(t(A.cycle).cycle) + " s")}
          ${award("Fullest loads", A.acc, pc(t(A.acc).acc))}
          ${award("Biggest AUTO", A.auto, one(t(A.auto).auto))}
          ${two("Strongest alliance on paper", A.meshed, one(A.meshed.meshed) + " pts")}
          ${two("Top-third robots that can stay off each other's tiles", A.sync, pc(A.sync.fit) + " shared")}
          ${two("Two robots, one game plan", A.clash, pc(A.clash.fit) + " shared")}
          <li><span><small>Highest alliance score, ${A.high.label}</small><br>${A.high.teams.map(link).join(" and ")}</span><span class="v">${A.high.score}</span></li>
        </ul>
        <p class="note">Points, cycles and AUTO are each robot's own figures from our scouting. The alliance score is official.</p>`)}`;
  }

  function show() {
    closeStory();
    const t = by.get(Number(location.hash.replace(/\D/g, "")));
    app.innerHTML = t ? teamPage(t) : home();
    document.title = (t ? `${t.n} ${t.name} · Day 1 Wrapped` : "Day 1 Wrapped · Australia Championship") + " · Lebob";
    window.scrollTo(0, 0);
    const q = document.getElementById("q");
    if (q) q.addEventListener("input", () => {
      const v = q.value.trim().toLowerCase();
      let n = 0;
      document.querySelectorAll("#list li").forEach((li) => { const on = li.dataset.k.includes(v); li.hidden = !on; if (on) n++; });
      document.getElementById("none").hidden = n > 0;
    });
    const share = document.getElementById("share");
    if (share) share.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(location.href); share.textContent = "Link copied"; } catch { share.textContent = location.href; }
    });
    const replay = document.getElementById("replay");
    if (replay) replay.addEventListener("click", () => playStory(t));
    if (t && !seen(t.n) && !/[?&]nostory\b/.test(location.search)) { markSeen(t.n); playStory(t); }
  }
  document.getElementById("built").textContent = `${E.code} · data as of ${new Date(E.built).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short", timeZone: "Australia/Sydney" })} Sydney time`;
  window.addEventListener("hashchange", show);
  show();
})();

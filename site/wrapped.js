// Day 1 Wrapped: one page, a team picked by the address's hash (#29550). All figures come from data.js.
(function () {
  const W = window.WRAPPED, app = document.getElementById("app");
  if (!W) { app.innerHTML = '<p class="note">The data did not load. Try again in a minute.</p>'; return; }
  const E = W.event, teams = W.teams, by = new Map(teams.map((t) => [t.n, t]));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pc = (x) => (x == null ? "–" : Math.round(x * 100) + "%");
  const one = (x) => (x == null ? "–" : (Math.round(x * 10) / 10).toFixed(1));
  const nth = (n) => (n == null ? "" : "#" + n);
  const name = (n) => (by.get(n) ? by.get(n).name : "Team " + n);
  const link = (n) => `<a class="team" href="#${n}"><span class="n">${n}</span>${esc(name(n))}</a>`;
  const plain = (n) => `${n} ${esc(name(n))}`;

  // The field's grid as the strategy app draws it: six squares a side, columns A to F, rows 1 to 6 from the top, the
  // team's own alliance on the left. Yellow squares are where it scored from in TELEOP, red dots where it picked up.
  // `other` is a partner's team: squares both robots use for the same job get a white outline.
  function field(t, other, label) {
    const cell = 40, at = (sq) => ({ x: (sq.charCodeAt(0) - 65) * cell, y: (Number(sq.slice(1)) - 1) * cell });
    const top = (w) => Math.max(0.0001, ...w.map((s) => s[1]));
    const sMax = top(t.shots), pMax = top(t.picks);
    let g = "";
    for (let i = 1; i < 6; i++) g += `<path class="line" d="M${i * cell} 0V240M0 ${i * cell}H240"/>`;
    g += t.shots.map(([sq, sh, per]) => { const p = at(sq); return `<rect class="shot" x="${p.x + 1}" y="${p.y + 1}" width="38" height="38" rx="3" opacity="${(0.18 + 0.82 * sh / sMax).toFixed(2)}"><title>${sq}: ${per} scored a match (${pc(sh)} of its TELEOP scoring)</title></rect>`; }).join("");
    g += '<rect class="place own" x="1.5" y="42" width="22.5" height="38" rx="3"/><rect class="place" x="216" y="162" width="22.5" height="38" rx="3"/>'
      + '<rect class="place own" x="84" y="80" width="33" height="82" rx="6"/><rect class="place" x="123" y="80" width="33" height="82" rx="6"/>'
      + '<text class="tag" x="100.5" y="121">HIVE</text><text class="tag" x="139.5" y="121">HIVE</text>';
    g += t.picks.map(([sq, sh, per]) => { const p = at(sq); return `<circle class="pick" cx="${p.x + 20}" cy="${p.y + 20}" r="${(3 + 9 * Math.sqrt(sh / pMax)).toFixed(1)}"><title>${sq}: ${per} picked up a match (${pc(sh)} of its pick-ups)</title></circle>`; }).join("");
    if (other) {
      const shared = (a, b) => { const o = new Map(b.map((s) => [s[0], s[1]])); return a.filter((s) => Math.min(s[1], o.get(s[0]) || 0) >= 0.04).map((s) => s[0]); };
      const both = new Set([...shared(t.shots, other.shots), ...shared(t.picks, other.picks)]);
      g += [...both].map((sq) => { const p = at(sq); return `<rect class="both" x="${p.x + 2}" y="${p.y + 2}" width="36" height="36" rx="3"/>`; }).join("");
    }
    for (let i = 0; i < 6; i++) g += `<text class="ax" x="${i * cell + 6}" y="6">${String.fromCharCode(65 + i)}</text><text class="ax" x="234" y="${i * cell + 34}">${i + 1}</text>`;
    return `<svg class="field" viewBox="0 0 240 240" role="img" aria-label="${esc(label)}">${g}</svg>`;
  }
  const mapWords = (t) => `Heatmap for ${t.n} ${t.name}: scores most from ${t.shots.slice(0, 3).map((s) => s[0]).join(", ")}; picks up most in ${t.picks.slice(0, 3).map((s) => s[0]).join(", ") || "no square we saw"}.`;

  const tile = (k, v, sub) => `<div class="tile"><dt>${k}</dt><dd>${v}${sub ? `<small>${sub}</small>` : ""}</dd></div>`;
  const card = (label, body, cls) => `<section class="card${cls ? " " + cls : ""}"><p class="label">${label}</p>${body}</section>`;

  function pairCard(label, head, t, p, words, rest, restLabel) {
    const o = by.get(p.team);
    return card(label, `
      <h2>${head}</h2>
      <p class="lead">${words}</p>
      <div class="duo">
        <figure>${field(t, o, mapWords(t))}<figcaption><span class="mono">${t.n}</span>${esc(t.name)}</figcaption></figure>
        <figure>${field(o, t, mapWords(o))}<figcaption><span class="mono">${o.n}</span>${esc(o.name)}</figcaption></figure>
      </div>
      <ul class="key"><li class="shot">Scores from</li><li class="pick">Picks up</li><li class="both">Both robots use it</li></ul>
      <dl class="tiles">
        ${tile("Same squares", pc(p.same), "0% never, 100% identical")}
        ${tile("Lost to waiting", one(p.lost), "points a match, simulated")}
        ${tile("Together", one(p.meshed), "points a match")}
      </dl>
      ${rest.length ? `<p class="note">${restLabel}</p><ul class="rows">${rest.map((q) => `<li><span>${link(q.team)}</span><span class="v">${pc(q.same)} <small>same squares</small></span></li>`).join("")}</ul>` : ""}`);
  }

  function teamPage(t) {
    const i = teams.indexOf(t), prev = teams[(i + teams.length - 1) % teams.length], next = teams[(i + 1) % teams.length];
    const rec = `${t.w}–${t.l}${t.t ? "–" + t.t : ""}`;
    const out = [];
    out.push(`<section class="card hero">
      <p class="num">${t.n} · ${esc(E.name)} · Day 1</p>
      <h1>${esc(t.name)}</h1>
      <div><p class="title-name">${esc(t.title.name)}</p><p class="lead">${esc(t.title.line)}</p></div>
      <dl class="tiles">
        ${tile("Rank", t.rank == null ? "–" : nth(t.rank), `of ${E.teams} overnight`)}
        ${tile("Record", rec, `${t.day1.length} qualification${t.day1.length === 1 ? "" : "s"} played`)}
        ${tile("Ranking points", t.rp == null ? "–" : t.rp, "official")}
      </dl></section>`);

    if (t.pts != null) {
      const sum = Math.max(0.1, t.auto + t.tele + t.park);
      out.push(card("01 · Your day in points", `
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
      const s = t.shots[0], p = t.picks[0];
      out.push(card("02 · Your floor", `
        <h2>${s[1] >= 0.5 ? `You called <b>${s[0]}</b> home.` : t.shots.length >= 6 ? `No fixed address. <b>${s[0]}</b> came closest.` : `<b>${s[0]}</b> is your corner.`}</h2>
        <p class="lead">${pc(s[1])} of your TELEOP scoring came from ${s[0]}${t.shots[1] ? `, then ${t.shots.slice(1, 3).map((x) => `${x[0]} (${pc(x[1])})`).join(" and ")}` : ""}. ${p ? `You went shopping most in ${p[0]}, with ${t.picks.length} pick-up square${t.picks.length === 1 ? "" : "s"} in all.` : ""}</p>
        ${field(t, null, mapWords(t))}
        <ul class="key"><li class="shot">Scores from (brighter is more)</li><li class="pick">Picks up (bigger is more)</li></ul>
        <p class="note">Every match is turned so your alliance sits on the left. Tap or hover a square for its figures.</p>`));
      out.push(card("03 · Your rhythm", `
        <p class="big">${one(t.cycle)}<small>seconds a cycle · ${nth(t.place.cycle)} fastest</small></p>
        <dl class="tiles">
          ${tile("Cycles a match", one(t.perMatch))}
          ${tile("Load scored", pc(t.acc), `${nth(t.place.acc)} of ${teams.filter((x) => x.acc != null).length}`)}
          ${tile("Scoring squares", t.shots.length, `${nth(t.place.squares)} most`)}
        </dl>
        <p class="note">A cycle runs from one shot, through collecting, to the next shot. Load scored is pieces in per cycle out of a full load of 4, so shooting before you are full lowers it too.</p>`));

      const a = t.sync[0], b = t.clash[0];
      out.push(pairCard("04 · Most in sync", `Your maps fit best with <b>${esc(name(a.team))}</b>.`, t, a,
        `You and ${a.team} share ${pc(a.same)} of your squares, the least of any pairing we could run for you. Different shops, different shooting spots, nobody queueing.`,
        t.sync.slice(1), "Next best fits"));
      out.push(pairCard("05 · Elbows out", `You and <b>${esc(name(b.team))}</b> want the same floor.`, t, b,
        `${pc(b.same)} of your squares are also theirs, the most of any pairing. That is two robots with the same good idea. If you draw each other, agree who takes which side before the buzzer.`,
        t.clash.slice(1), "Also close quarters"));
      out.push(card("06 · Dream partners", `
        <h2>Add the points, subtract the traffic.</h2>
        <ul class="rows">${t.dream.map((q) => `<li><span>${link(q.team)}<br><small>${pc(q.same)} same squares · ${one(q.lost)} lost to waiting</small></span><span class="v">${one(q.meshed)} <small>pts</small></span></li>`).join("")}</ul>
        <p class="note">Your scouted points plus theirs, less what a simulated TELEOP says the pair loses by waiting for each other in a square. This list favours high scorers. The two cards above compare maps alone.</p>`));
    } else {
      out.push(card("02 · Your floor", `<h2>The map is still blank.</h2><p class="lead">Our scouts did not record enough scoring cycles for ${esc(t.name)} on day 1 to draw a heatmap or pair it with partners. Sunday's matches fill it in.</p>`));
    }

    if (t.day1.length) out.push(card("07 · Day 1, match by match", `
      <div class="table-wrap"><table><thead><tr><th>Match</th><th>With</th><th>Against</th><th class="r">Score</th><th class="r">You</th></tr></thead><tbody>
      ${t.day1.map((m) => `<tr><td>${m.label} <span class="res ${m.us > m.them ? "W" : m.us < m.them ? "L" : "T"}">${m.us > m.them ? "W" : m.us < m.them ? "L" : "T"}</span></td><td>${m.partner ? link(m.partner) : "–"}</td><td>${m.opp.map(link).join("<br>")}</td><td class="r">${m.us}–${m.them}</td><td class="r">${m.pts == null ? "–" : one(m.pts)}</td></tr>`).join("")}
      </tbody></table></div>
      <p class="note">Score is the official alliance score. You is your robot's scouted points in that match; a dash means we had no scout on you.</p>`));

    if (t.day2.length) out.push(card("08 · Sunday", `
      <h2>${t.day2.length} match${t.day2.length === 1 ? "" : "es"} to come.</h2>
      <div class="table-wrap"><table><thead><tr><th>Match</th><th>With</th><th class="r">Same squares</th><th>Against</th></tr></thead><tbody>
      ${t.day2.map((m) => `<tr><td>${m.label}<br><span class="mono">${m.time}</span></td><td>${m.partner ? link(m.partner) : "–"}</td><td class="r">${m.same == null ? "–" : pc(m.same)}</td><td>${m.opp.map(link).join("<br>")}</td></tr>`).join("")}
      </tbody></table></div>
      <p class="note">Same squares is how much your map and your partner's overlap. A high figure is worth a chat in the queue about who goes where. Times are as scheduled, Sydney time.</p>`));

    out.push(card("How to read this", `
      <p class="note">Everything here comes from Lebob's match scouting on Friday's practice and Saturday's qualifications: ${E.reports} reports across ${E.teams} teams, two to four matches a robot. That is a small sample, and a scout's tap is not a referee's count.</p>
      <p class="note">Same squares compares where two robots score from and where they pick up in TELEOP: each map is turned into shares that add to 100%, and the shares the two have in common are added up. Lost to waiting comes from a simulation that plays 200 TELEOPs for the pair with their scouted cycle times. It is a model. It has not been checked against results, robots only block each other inside a square, and AUTO is left out.</p>`));

    out.push(`<nav class="nav" aria-label="Teams"><a class="btn" href="#${prev.n}">← ${prev.n}</a><a class="btn" href="#">All teams</a><button class="btn go" id="share" type="button">Copy link</button><a class="btn" href="#${next.n}">${next.n} →</a></nav>`);
    return out.join("");
  }

  function home() {
    const A = E.awards, t = (n) => by.get(n);
    const award = (k, n, v) => `<li><span><small>${k}</small><br>${link(n)}</span><span class="v">${v}</span></li>`;
    const duo = (k, p, v) => `<li><span><small>${k}</small><br>${link(p.a)} and ${link(p.b)}</span><span class="v">${v}</span></li>`;
    return `<section class="card hero">
        <p class="num">${esc(E.code)} · ${esc(E.day)}</p>
        <h1>Day 1 Wrapped</h1>
        <p class="lead">${E.played} of ${E.total} qualifications are done at the ${esc(E.name)}. Our scouts filed ${E.reports} reports on ${E.teams} robots. Here is what each team's day looked like from the stands, and whose maps fit together.</p>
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
          ${duo("Strongest pair on paper", A.meshed, one(A.meshed.meshed) + " pts")}
          ${duo("Top-third robots that stay out of each other's way", A.sync, pc(A.sync.same) + " same")}
          ${duo("Two robots, one floor plan", A.clash, pc(A.clash.same) + " same")}
          <li><span><small>Highest alliance score, ${A.high.label}</small><br>${A.high.teams.map(link).join(" and ")}</span><span class="v">${A.high.score}</span></li>
        </ul>
        <p class="note">Points, cycles and AUTO are each robot's own figures from our scouting. The alliance score is official.</p>`)}`;
  }

  function show() {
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
  }
  document.getElementById("built").textContent = `${E.code} · data as of ${new Date(E.built).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short" })}`;
  window.addEventListener("hashchange", show);
  show();
})();

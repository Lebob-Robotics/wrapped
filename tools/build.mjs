// Builds site/data.js for the Day 1 Wrapped pages from a scrubbed export of one event.
//   node tools/build.mjs <export json> [path to Lebob-Scout/scout-app]
// The export comes from Lebob-Scout's scripts/export-public.mjs, which blanks scout names and drops notes, ratings,
// fouls and pit reports. Nothing else is read, so nothing else can reach the page.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = process.argv[2];
const app = process.argv[3] ?? "C:/Users/seany/dev/Lebob-Scout/scout-app";
if (!src) { console.error("usage: node tools/build.mjs <export json> [scout-app dir]"); process.exit(1); }
// The pair model is the strategy app's own (mesh.ts), so the pages and the app agree.
const { meshRobot, mesh } = await import(pathToFileURL(path.join(app, "src/strategy/mesh.ts")).href);
const d = JSON.parse(fs.readFileSync(src, "utf8"));

const DAY1 = "2026-12-05";
const FULL_LOAD = 4;
// Every field tile by the game element it sits at, in the view the maps use: the team's own alliance on the left.
// Column A is its alliance wall, row 1 the top of the map.
const ZONES = {
  "your LOADING ZONE": "A1 A2", "your alliance wall": "A3", "your wall FLOWER": "A4 A5", "your GARDEN": "A6 B6",
  "the top FLOWER": "B1 C1", "the top wall": "D1", "the opposing GARDEN": "E1 F1", "the opposing wall FLOWER": "F2 F3",
  "the opposing wall": "F4", "the opposing LOADING ZONE": "F5 F6", "the bottom FLOWER": "D6 E6", "the bottom wall": "C6",
  "your HIVE": "B2 B3 B4 B5 C2 C3 C4 C5", "the opposing HIVE": "D2 D3 D4 D5 E2 E3 E4 E5",
};
const zoneOf = Object.fromEntries(Object.entries(ZONES).flatMap(([name, tiles]) => tiles.split(" ").map((t) => [t, name])));
const r1 = (x) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 10) / 10);
const r2 = (x) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 100) / 100);
const places = (values, best) => {
  const have = values.filter((v) => v != null && Number.isFinite(v));
  return values.map((v) => (v == null || !Number.isFinite(v) ? null : 1 + have.filter((o) => (best === "low" ? o < v : o > v)).length));
};

// Official matches, with who played.
const seats = new Map();
d.presences.forEach((p) => { const m = seats.get(p.matchUuid) ?? { red: [], blue: [] }; m[p.alliance].push(p.teamNumber); seats.set(p.matchUuid, m); });
const games = d.matches.map((m) => ({ n: m.matchNumber, label: `Q${m.matchNumber}`, time: (m.scheduledTime ?? "").slice(0, 16), day1: (m.scheduledTime ?? "").startsWith(DAY1),
  red: seats.get(m.matchUuid)?.red ?? [], blue: seats.get(m.matchUuid)?.blue ?? [], redScore: m.redScore ?? null, blueScore: m.blueScore ?? null }))
  .sort((a, b) => a.n - b.n);
const playedGames = games.filter((g) => g.redScore != null && g.blueScore != null);

const tab = d.teamsTab.teams;
const proj = new Map(d.projections.map((p) => [p.teamNumber, p]));
const cyc = new Map(d.teamCycles.map((c) => [c.teamNumber, c]));
const maps = new Map(d.fieldMaps.map((m) => [m.teamNumber, m]));
const robots = new Map(tab.map((t) => [t.teamNumber, meshRobot(t.teamNumber, t.points, t.matches > 0 ? t.teleopPoints : null, cyc.get(t.teamNumber), maps.get(t.teamNumber))]));
// A robot can be paired once it has a cycle time and somewhere it shoots from.
const can = (r) => r.cycle != null && r.shots.length > 0 && r.teleop != null;

const share = (w) => { const total = w.reduce((s, [, v]) => s + v, 0); return w.map(([sq, v]) => [sq, r2(v / total), r1(v)]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); };

const base = tab.map((t) => {
  const c = cyc.get(t.teamNumber), p = proj.get(t.teamNumber), r = robots.get(t.teamNumber);
  const mine = playedGames.filter((g) => g.red.includes(t.teamNumber) || g.blue.includes(t.teamNumber));
  let w = 0, l = 0, tie = 0;
  const day1 = mine.map((g) => {
    const red = g.red.includes(t.teamNumber);
    const us = red ? g.redScore : g.blueScore, them = red ? g.blueScore : g.redScore;
    us > them ? w++ : us < them ? l++ : tie++;
    const scouted = t.matchPoints.find((m) => m.label === g.label);
    return { label: g.label, partner: (red ? g.red : g.blue).find((x) => x !== t.teamNumber) ?? null, opp: red ? g.blue : g.red, us, them, pts: scouted ? r1(scouted.points) : null };
  });
  const best = [...t.matchPoints].sort((a, b) => b.points - a.points)[0];
  const scoutedQuals = t.matchPoints.filter((m) => m.matchType === "qualification");
  return {
    n: t.teamNumber, name: t.name, rank: p?.rankNow ?? null, rp: p?.rpNow ?? null, w, l, t: tie, day1,
    matches: t.matches, practice: t.matchPoints.filter((m) => m.matchType === "practice").length,
    pts: t.matches ? r1(t.points) : null, auto: t.matches ? r1(t.autoPoints) : null, tele: t.matches ? r1(t.teleopPoints) : null, park: t.matches ? r1(t.parkPoints) : null,
    best: best ? { label: best.label, pts: r1(best.points) } : null,
    spread: scoutedQuals.length + t.matchPoints.length >= 2 && t.matchPoints.length >= 2 ? r1(Math.max(...t.matchPoints.map((m) => m.points)) - Math.min(...t.matchPoints.map((m) => m.points))) : null,
    leave: t.matches ? r2(t.leaveRate) : null,
    cycle: c?.seconds ?? null, perMatch: c?.cyclesPerMatch != null ? r1(c.cyclesPerMatch) : null,
    acc: c?.piecesPerCycle != null && c?.seconds != null ? r2(Math.min(1, c.piecesPerCycle / FULL_LOAD)) : null,
    shots: share(r.shots), picks: share(r.pickups), can: can(r),
  };
});
const by = new Map(base.map((t) => [t.n, t]));

// How much of a team's tiles a partner still shares once the partner makes room for it. The team plays as it did on
// day 1. The partner changes its game only so far: it may move at most MOVE of its work in a job off the tiles the
// team wants, and only onto tiles it already used on day 1, leaning up to LEAN times as hard on each. So a robot
// whose main tiles are the team's main tiles stays a clash however many spare tiles it has, and a robot that works
// many tiles in earnest can still step aside. Scoring tiles and pick-up tiles are worked out apart and averaged, as
// Same tiles is.
const LEAN = 2, MOVE = 1 / 3;
const shares = (w) => { const total = w.reduce((x, [, v]) => x + v, 0); return new Map(w.map(([sq, v]) => [sq, v / total])); };
const overlap = (a, b) => [...a].reduce((x, [sq, v]) => x + Math.min(v, b.get(sq) ?? 0), 0);
function makeRoom(mine, theirs) {
  const out = new Map(mine);
  // Room to take more work without adding overlap: tiles where the mover already does at least as much as the team.
  let free = [...mine].reduce((x, [sq, v]) => x + (v >= (theirs.get(sq) ?? 0) ? v * (LEAN - 1) : 0), 0), budget = MOVE, moved = 0;
  // Give up the shared tiles that cost it least: most overlap removed for each share of its game moved.
  const shared = [...mine].filter(([sq]) => theirs.get(sq) > 0).map(([sq, v]) => ({ sq, v, t: theirs.get(sq) })).sort((p, q) => Math.min(1, q.t / q.v) - Math.min(1, p.t / p.v));
  for (const { sq, v, t } of shared) {
    const room = v >= t ? free - v * (LEAN - 1) : free;   // a tile it leaves cannot also take the work
    const take = Math.min(v, budget, room - moved);
    if (take <= 1e-9 || take <= v - t) continue;           // moving this little off the tile would change nothing
    out.set(sq, v - take); moved += take; budget -= take; if (v >= t) free = room;
    if (budget <= 1e-9) break;
  }
  // Put the moved work on the tiles the team uses least.
  let left = moved;
  for (const [sq, v] of [...mine].filter(([sq, v]) => out.get(sq) === v && v >= (theirs.get(sq) ?? 0)).sort((p, q) => (theirs.get(p[0]) ?? 0) - (theirs.get(q[0]) ?? 0) || q[1] - p[1])) {
    const add = Math.min(left, v * (LEAN - 1)); out.set(sq, v + add); left -= add; if (left <= 1e-9) break;
  }
  return out;
}
// `mover` makes room for `team`.
function roomFor(team, mover) {
  const parts = [["shots", "shots"], ["pickups", "pickups"]].filter(([k]) => team[k].length && mover[k].length)
    .map(([k]) => { const T = shares(team[k]); return overlap(T, makeRoom(shares(mover[k]), T)); });
  return parts.length ? parts.reduce((x, v) => x + v, 0) / parts.length : null;
}

// Every pair that can be simulated.
const pair = new Map();
const key = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
const able = base.filter((t) => t.can).map((t) => t.n);
able.forEach((a, i) => able.slice(i + 1).forEach((b) => {
  const m = mesh(robots.get(a), robots.get(b));
  if (m.same != null && m.lost != null) pair.set(key(a, b), { same: r2(m.same), fit: r2(Math.min(roomFor(robots.get(a), robots.get(b)), roomFor(robots.get(b), robots.get(a)))), lost: m.lost, meshed: m.meshed, combined: m.combined });
}));
// On a team's own page `fit` is what is left after the partner makes room for it; a pair's `fit` (Sunday's table, the
// honours) is the lower of the two ways round.
const withTeam = (a) => able.filter((b) => b !== a && pair.has(key(a, b))).map((b) => ({ team: b, ...pair.get(key(a, b)), fit: r2(roomFor(robots.get(a), robots.get(b))) }));

// Only robots in the top half on scouted points are recommended as a fit: a map that stays out of the way is no use
// on a robot that scores little. Elbows out still looks at everyone.
const scored = base.map((t) => t.pts).filter((v) => v != null).sort((a, b) => b - a);
const WORTH = scored[Math.ceil(scored.length / 2) - 1], BAND = 0.05, SEEN = 2;
base.forEach((t) => {
  if (!t.can) return;
  const ps = withTeam(t.n);
  // Best fit: the partner that leaves the least overlap once it makes room. Two matches of scouting cannot tell 12%
  // from 14%, so overlaps in the same band of BAND count as level and the stronger robot wins. A partner we scouted
  // in fewer than SEEN matches has too thin a map to recommend. Elbows out is the other end.
  const band = (v) => Math.round(v / BAND);
  const sync = ps.filter((p) => by.get(p.team).pts >= WORTH && by.get(p.team).matches >= SEEN).sort((p, q) => band(p.fit) - band(q.fit) || by.get(q.team).pts - by.get(p.team).pts || p.fit - q.fit);
  const clash = [...ps].sort((p, q) => q.fit - p.fit || q.same - p.same || q.lost - p.lost);
  t.sync = sync.slice(0, 3); t.clash = clash.slice(0, 3);
  t.dream = [...ps].sort((p, q) => q.meshed - p.meshed).slice(0, 3);
  t.avgSame = r2(ps.reduce((s, p) => s + p.same, 0) / ps.length);
  // Field twin: the robot whose day 1 map is most like this one, as played.
  const twin = [...ps].sort((p, q) => q.same - p.same)[0];
  t.twin = twin ? { team: twin.team, same: twin.same } : null;
});

// Places among the 42.
const place = (f, best) => { const ps = places(base.map(f), best); base.forEach((t, i) => { (t.place ??= {})[f.name] = ps[i]; }); };
const fs_ = {
  pts: (t) => t.pts, auto: (t) => t.auto, tele: (t) => t.tele, park: (t) => t.park, cycle: (t) => t.cycle, acc: (t) => t.acc,
  squares: (t) => (t.can ? t.shots.length : null), home: (t) => (t.can ? t.shots[0][1] : null), roam: (t) => (t.can ? t.picks.length : null),
  neighbour: (t) => t.avgSame ?? null, steady: (t) => (t.matches >= 3 && t.pts >= 20 ? t.spread / t.pts : null),
};
Object.entries(fs_).forEach(([k, f]) => { Object.defineProperty(f, "name", { value: k }); });
place(fs_.pts, "high"); place(fs_.auto, "high"); place(fs_.tele, "high"); place(fs_.park, "high"); place(fs_.cycle, "low"); place(fs_.acc, "high");
place(fs_.squares, "high"); place(fs_.home, "high"); place(fs_.roam, "high"); place(fs_.neighbour, "low"); place(fs_.steady, "low");

// One title a team, for whatever it stood out at most. Each line carries its figure.
const pc = (x) => `${Math.round(x * 100)}%`;
const TITLES = [
  ["pts", "The Headliner", (t) => `${t.pts} points a match on our sheets, #${t.place.pts} of ${base.length}.`],
  ["cycle", "The Metronome", (t) => `A cycle every ${t.cycle} seconds, #${t.place.cycle} fastest at the event.`],
  ["acc", "The Sharpshooter", (t) => `${pc(t.acc)} of a full load scored each cycle, #${t.place.acc} at the event.`],
  ["auto", "The Early Bird", (t) => `${t.auto} points a match before TELEOP starts, #${t.place.auto} in AUTO.`],
  ["neighbour", "The Good Neighbour", (t) => `Shares ${pc(t.avgSame)} of its tiles with the average robot here. Easy to play beside.`],
  ["squares", "The Explorer", (t) => `Scored from ${t.shots.length} different tiles. Nobody knows where the next shot comes from.`],
  ["roam", "The Forager", (t) => `Picked up on ${t.picks.length} of the field's 36 tiles. If a piece is on the floor, it gets found.`],
  ["home", "The Homebody", (t) => `${pc(t.shots[0][1])} of its TELEOP scoring came from one tile at ${zoneOf[t.shots[0][0]]}. Found a spot, kept it.`],
  ["steady", "The Steady Hand", (t) => `Best and worst match ${t.spread} points apart across ${t.matches} scouted.`],
];
base.forEach((t) => {
  const got = TITLES.map(([k, title, line], i) => ({ k, title, line, i, at: t.place[k] == null ? null : t.place[k] + (base.filter((o) => o.place[k] === t.place[k]).length - 1) / 2 })).filter((x) => x.at != null).sort((a, b) => a.at - b.at || a.i - b.i)[0];
  t.title = t.can && got ? { name: got.title, line: got.line(t) } : { name: "The Wildcard", line: "Our scouts saw too little on day 1 to draw a map. Day 2 is a blank page." };
});

// Every team with us (29550) as its partner, one job at a time: the overlap as played, what is left once we make
// room for it, and what is left under our own plan, which is to play on the opposing alliance's half of the field
// (columns D to F in the maps' view) and leave our alliance's half to our partner. `away` keeps only our day 1 tiles
// on that half, in the shares we used them. `rank` is our place among the robots its Best alliance fit picks from.
const US = 29550;
const farHalf = (m) => { const far = [...m].filter(([sq]) => sq >= "D"), total = far.reduce((x, [, v]) => x + v, 0); return { share: total, map: new Map(far.map(([sq, v]) => [sq, v / total])) }; };
const nearShare = (m) => [...m].filter(([sq]) => sq < "D").reduce((x, [, v]) => x + v, 0);
base.forEach((t) => {
  if (!t.can || t.n === US || !by.get(US)?.can) return;
  const me = robots.get(t.n), us = robots.get(US), p = pair.get(key(t.n, US));
  if (!p) return;
  const job = (k) => { const T = shares(me[k]), U = shares(us[k]); return me[k].length && us[k].length ? [r2(overlap(T, U)), r2(overlap(T, makeRoom(U, T))), r2(overlap(T, farHalf(U).map)), r2(nearShare(T))] : [null, null, null, null]; };
  const [shots, shotsFit, shotsAway, shotsHome] = job("shots"), [picks, picksFit, picksAway, picksHome] = job("pickups");
  const mean = (...xs) => { const have = xs.filter((v) => v != null); return have.length ? r2(have.reduce((x, v) => x + v, 0) / have.length) : null; };
  const fit = r2(roomFor(me, us));
  const pool = withTeam(t.n).filter((q) => by.get(q.team).pts >= WORTH);
  t.lebob = { same: p.same, fit, shots, shotsFit, picks, picksFit, away: mean(shotsAway, picksAway), shotsAway, picksAway, shotsHome, picksHome, lost: p.lost, meshed: p.meshed, rank: 1 + pool.filter((q) => q.fit < fit).length, of: pool.length };
});

// Day 2: who each team plays with, and how the two maps sit together.
base.forEach((t) => {
  t.day2 = games.filter((g) => g.redScore == null && (g.red.includes(t.n) || g.blue.includes(t.n))).map((g) => {
    const red = g.red.includes(t.n), partner = (red ? g.red : g.blue).find((x) => x !== t.n) ?? null;
    const p = partner != null ? pair.get(key(t.n, partner)) : undefined;
    return { label: g.label, time: g.time.slice(11), partner, opp: red ? g.blue : g.red, same: p?.same ?? null, fit: p?.fit ?? null, lost: p?.lost ?? null };
  });
});

// Event-wide.
const all = [...pair].map(([k, v]) => { const [a, b] = k.split("-").map(Number); return { a, b, ...v }; });
const top = (f, best, n = 1) => [...base].filter((t) => f(t) != null).sort((p, q) => (best === "low" ? f(p) - f(q) : f(q) - f(p))).slice(0, n).map((t) => t.n);
const strong = new Set(top((t) => t.pts, "high", Math.round(base.length / 3)));
const highGame = [...playedGames].flatMap((g) => [{ label: g.label, teams: g.red, score: g.redScore }, { label: g.label, teams: g.blue, score: g.blueScore }]).sort((a, b) => b.score - a.score)[0];
const event = {
  name: "Australia Championship", code: "AUCMP", season: "BIOBUZZ", day: "Saturday 5 December 2026", teams: base.length,
  worth: WORTH, played: playedGames.length, total: games.length, reports: tab.reduce((s, t) => s + t.reports.length, 0), built: fs.statSync(src).mtime.toISOString(),
  awards: {
    pts: top((t) => t.pts, "high")[0], cycle: top((t) => t.cycle, "low")[0], acc: top((t) => t.acc, "high")[0], auto: top((t) => t.auto, "high")[0],
    meshed: [...all].sort((p, q) => q.meshed - p.meshed)[0],
    sync: [...all].filter((p) => strong.has(p.a) && strong.has(p.b)).sort((p, q) => p.fit - q.fit || q.combined - p.combined)[0],
    clash: [...all].sort((p, q) => q.fit - p.fit || q.same - p.same)[0],
    high: highGame,
  },
};

{ const us = robots.get(US); if (us && can(us)) event.lebob = { awayShots: r2(farHalf(shares(us.shots)).share), awayPicks: r2(farHalf(shares(us.pickups)).share) }; }
const out = { event, zones: zoneOf, teams: base.sort((a, b) => a.n - b.n) };
fs.writeFileSync(path.join(here, "../site/data.js"), `window.WRAPPED = ${JSON.stringify(out)};\n`);
console.log(`${base.length} teams, ${able.length} with a map and cycle time, ${pair.size} pairs, ${playedGames.length} of ${games.length} matches played`);
console.log("titles:", Object.entries(base.reduce((m, t) => ({ ...m, [t.title.name]: (m[t.title.name] ?? 0) + 1 }), {})).map(([k, v]) => `${k} ${v}`).join(", "));
console.log("awards:", JSON.stringify(event.awards));
const us = by.get(29550); console.log(JSON.stringify({ ...us, shots: us.shots.slice(0, 3), picks: us.picks.slice(0, 3) }, null, 1).slice(0, 2500));

const fits = [...pair.values()].map((p) => p.fit).sort((a, b) => a - b);
console.log("fit quantiles", [0, .1, .25, .5, .75, .9, 1].map((q) => fits[Math.floor(q * (fits.length - 1))]).join(" "), "zeros", fits.filter((v) => v === 0).length);
for (const k of ["sync", "clash"]) { const hit = base.filter((t) => t[k]?.some((p) => p.team === 29550)); console.log(k, "lists with 29550:", hit.length, "| first:", hit.filter((t) => t[k][0].team === 29550).length, hit.map((t) => t.n + "#" + (1 + t[k].findIndex((p) => p.team === 29550))).join(" ")); }
console.log("29550 sync", JSON.stringify(by.get(29550).sync), "clash", JSON.stringify(by.get(29550).clash));
console.log("recommended from", WORTH, "points a match up:", base.filter((t) => t.pts >= WORTH).length, "teams");
{ const first = new Map(); base.filter((t) => t.sync).forEach((t) => first.set(t.sync[0].team, (first.get(t.sync[0].team) ?? 0) + 1)); console.log("best fit for:", [...first].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n, c]) => n + " " + by.get(n).name + ": " + c).join(" | ")); }
{ const ls = base.filter((t) => t.lebob).map((t) => t.lebob); console.log("lebob cards:", ls.length, JSON.stringify(event.lebob), "| away <=8%:", ls.filter((l) => l.away <= 0.08).length, "<=20%:", ls.filter((l) => l.away > 0.08 && l.away <= 0.2).length, "above:", ls.filter((l) => l.away > 0.2).length, "max", Math.max(...ls.map((l) => l.away)), JSON.stringify(by.get(37615).lebob)); }

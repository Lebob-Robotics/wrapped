# Day 1 Wrapped

A story and a page per team for day 1 of the 2026 FTC Australia Championship (AUCMP), from Lebob's scouting. Static files in
`site/`, no build step. A team's page is `…/#<team number>`, for example `…/#29550`.

## Refresh the figures

From `Lebob-Scout/scout-app`, with the Foundry token loaded (read-only):

    PUBLIC_EVENTS=AUCMP node scripts/export-public.mjs <folder>

Then here:

    node tools/build.mjs <folder>/data/456659f8-7eb2-55e5-a875-4ccae28a3e32.json

That rewrites `site/data.js`. The export blanks scout names and drops notes, ratings, fouls and pit reports, and the
builder reads nothing else, so only what the public strategy page already shows can reach this one. The pair figures
come from the strategy app's own `src/strategy/mesh.ts`.

## Publish

Push to `main`. `.github/workflows/pages.yml` uploads `site/`. In the repository's Settings, Pages, set Source to
"GitHub Actions" once.

## What the cards mean

- Same tiles: where two robots score from and pick up in TELEOP, each as shares adding to 100%, with the shares they
  have in common added up. 
- After making room: the team plays as it did; the partner may move up to a third of each job (`MOVE` in
  `tools/build.mjs`) off the tiles the team wants, only onto tiles it already used, leaning up to twice as hard (`LEAN`)
  on each. Best alliance fit is the partner that leaves the least overlap, from top-half scorers scouted at least
  twice (`SEEN`); overlaps in the same 5-point band (`BAND`) are level and the stronger robot wins. Elbows out is the
  most overlap, from everyone.
- Lost to waiting: 200 simulated TELEOPs for the pair on their scouted cycle times. A model, not checked against results.
- Titles: each team gets the one thing it placed highest at among the 42.
- Four teams had too little scouted scoring for a map and get a shorter page.
- Places on the field are named by game element (HIVE, LOADING ZONE, GARDEN, FLOWER), from the `ZONES` table in
  `tools/build.mjs`, with each team's own alliance on the left of its map.
- Opening a team plays its story once a browser session; Replay story on the page plays it again.
- Heatmaps are drawn in the browser (`surface`, `heat` and `field` in `site/wrapped.js`). Each tile's figure sits at its
  centre and the floor between tiles is interpolated from the four tiles around it, so busy neighbours read as one
  ridge. The surface is drawn as fine dots, blurred and cut off at four levels. Collecting is red, under scoring in
  yellow, on the one field.
- Best alliance fit only recommends robots in the top half on scouted points (`WORTH` in `tools/build.mjs`).
- You and Lebob: every other team's page and story has a card on pairing with 29550 (`US` in `tools/build.mjs` and
  `site/wrapped.js`): overlap as played, and what is left when Lebob plays only the opposing alliance's half (columns D to F), which is
  its plan as a partner.

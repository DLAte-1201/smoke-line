# Smoke Line

A 90-second smoke-placement puzzle for an esports event booth. Red watchers cover
a route. You drop your smokes, send five runners, and every angle you left open
costs one of them.

**Play:** https://smokeline.hardcoalgames.com/ (phone or laptop, no install, no account)

Entry for Cloud9 x JetBrains "Sky's The Limit" 2026, Category 3 (Event Mini Game).

## Why a booth game about utility

At an event a fan has a minute or two, the hall is loud, and the next person is
watching. Smoke Line needs no sound and no tutorial, and the reveal reads from
two metres away. What it teaches is one real idea from tactical shooters: a
smoke is worth where the sightlines cross, not where the enemy stands.

- Three rounds on one clock. Round 1 shows what the watchers see; rounds 2 and 3 hide it.
- A smoke cannot go inside a watcher's ring, so "smoke the enemy" is not an answer.
- Each new player gets the next board set, so watching the queue does not hand over the answer.
- After a miss, "Show a clean setup" displays one solution.
- A five-name leaderboard is kept in the booth browser. Nothing is sent anywhere.

## Fair boards, checked by a solver

`tools/generate_maps.py` makes random boards and keeps one only if
`smokeline/solver.py` closes every angle with the round's number of smokes and
finds no solution with one fewer. Both statements are about a 4-unit candidate
grid and a route sampled every unit, not about the continuous board. The tests
re-check all 36 shipped boards.

## How it is built

The rules are Python (`smokeline/`). The page runs the same files in the browser
on MicroPython (WebAssembly, served from this repository, MIT, see
`web/vendor/LICENSE-micropython.txt`). `web/app.js` only draws and handles input.
The ring and smoke radii are repeated there for drawing.

| Path | What it holds |
|---|---|
| `smokeline/geometry.py` | segment against circle and wall |
| `smokeline/rules.py` | open angles, survivors, keep-out ring, vision polygons |
| `smokeline/solver.py` | exhaustive search over the candidate grid |
| `tools/generate_maps.py` | builds `web/maps.json` |
| `tests/` | unit tests and a full browser play-through |

## Run it

Needs Python 3.12 or newer.

    python build.py
    python -m http.server 8765 -d dist

Open http://localhost:8765/.

## Test it

    python -m unittest
    npm install && npx playwright-core install ffmpeg
    node tests/browser_check.mjs http://localhost:8765/ captures   # needs Google Chrome

## Tools and AI use

The game was designed and written by Claude Code (Anthropic), an AI coding agent,
working for ReSeorch.AI. Five concepts were compared by five separate AI judges
and this one was chosen. JetBrains' part is described in `AI_SHOWCASE.md`, and
only what is written there was done. Junie and JetBrains AI were not used.

Original names, art and maps. No Riot Games assets or data, no GRID data. Not
affiliated with or endorsed by Cloud9, JetBrains or Riot Games.

MIT licensed.

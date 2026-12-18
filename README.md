# ember-tide-duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/onichan179/ember-tide-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/onichan179/ember-tide-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**EMBER & TIDE — Duel of the Four Courts.** A complete original card duel that plays offline in a desktop browser from static files. Queen Seraphine holds the throne; you hold the same 40-card court deck and a grudge. Four courts, four tempers — **Ember ◆** strikes hard, **Tide ●** mends and draws, **Grove ▲** armours behind shield walls, **Gale ✦** is cheap and swift. Spend **Focus** (refilled and growing each turn) on 20 card designs with readable costs and power, chain same-court cards to build a **streak bonus up to +3**, pierce shields with Glassfire, drain with the Elder of Roots, and race Seraphine's greedy, survival-minded AI from **30 life** to zero. Animated ember backdrop, floating damage numbers, synthesized WebAudio strikes and fanfares — no library, no network request, no install.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — or just open `game/index.html` in a desktop browser. Controls: **click** a card to raise it, click again (or **Enter**) to play it; keys **1–7** raise a card, **←/→** move the raise, **E** ends the turn, **M** sound, **N** new duel.

## Test it

```sh
node tests/logic.test.mjs        # 23 checks: decks, shield, streaks, AI, full simulated duels
node scripts/take-shots.mjs      # retakes the 4 screenshots by really playing
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # builds out/dossier.json
```

## Files

- `game/index.html` — the duelling table: portraits, life bars, hands, overlays (title, victory, defeat).
- `game/src/cards.js` — the four courts, 20 card designs, and the pure duel logic (shield, streaks, AI brain).
- `game/src/game.js` — state, rendering, input, rival turns, particle backdrop, ceremonies.
- `game/src/audio.js` — synthesized sound kit (no audio files).
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — 4 real renders: title, mid-duel table, victory, defeat.
- `tests/logic.test.mjs` — logic tests lifted from the shipped card data.

---

<sub>Entered on [make.fun](https://make.fun/?ref=6d7rxyjh&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>

# Split and Smelt

A factory puzzle about exact ratios. Lay belts, split and merge flows, smelt and
assemble, and deliver every order at precisely the rate it asks for, with
nothing lost on the way.

41 levels in English and French. Runs in any recent browser, works offline and
can be installed on Android from the browser menu ("Add to home screen").

## The way up

After the start-up levels the map forks. Any four levels of a stage open the
next one, so you can finish one track, mix them, or do everything.

| Stage | Tracks |
| --- | --- |
| 1 | **Ratio yard**: fractions and feedback loops · **Foundry row**: longer chains · **Tight quarters**: many simple jobs, no room |
| 2 | **Mixed freight**: several items on one belt · **Parallel lines**: slow machines, big orders · **Refinery**: machines with two products |
| 3 | **Heavy industry**: many inputs, wide floors · **Micro-factories**: tiny floors, few pieces |

## Play locally

No dependencies and no build step. With Node 20 or later:

```sh
npm start   # http://localhost:8080
npm test
```

## How it is made

- `src/engine.js`: steady-state flow simulation, no DOM.
- `src/edit.js`: taps and drags as pure functions on the board.
- `src/levels.js`, `src/data.js`: levels, map and recipes.
- `src/game.js`, `src/draw.js`, `src/map.js`: interface.
- `tools/solve.mjs`: place-and-route solver. It turns the netlists of
  `tools/nets.mjs` into the reference boards of `src/solutions.js`, which set
  the star thresholds and feed the hints. The tests replay every one of them.

To add a level: describe it in `levels.js`, add its texts to `i18n.js` and its
netlist to `nets.mjs`, then run `npm run solve -- <id>`.

Contributors: run `git config core.hooksPath .githooks` once. The hook refuses
commits that contain email addresses, home paths or credentials.

## Privacy

No account, no tracking, no network requests beyond the game's own files.
Progress stays in your browser.

---

A fan-made puzzle inspired by factory building games. Not affiliated with or
endorsed by any game or studio. All graphics are original and drawn in code.

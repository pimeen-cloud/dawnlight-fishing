[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/pimeen-cloud/dawnlight-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/pimeen-cloud/dawnlight-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

# Dawnlight Lake — One Good Day of Fishing

A complete, original fishing game for the make.fun "best fishing game"
competition. One day on a small lake, dawn to dusk: cast to three spots
(Reed Shallows, Sunken Log, The Deep Hole), hook the bobber's dip, then
reel with feel — hold to gain line, release when the fish surges or the
line snaps. Eight invented species (Sunperch, Silver Darter, Pebble Bass,
Moss Carp, Ember Trout, Mist Eel, Moon Catfish, Gilded Carp), each drawn
with its own colours and pattern, each with its own weight, value, fight
and preferred water. The day's log counts every catch and what it is
worth; the lakeside shop sells better bait, stronger rods, a woven creel
and a dusk lantern, and buys your creel. Spots and time of day change
what bites: ember trout at dawn, moon catfish at dusk.

## Play

```sh
node serve.ts          # then open http://localhost:8080
```

Or serve `game/` with any static server. No build step, no network:
plain HTML, CSS and ES modules, all art drawn on canvas, all sound
synthesized with WebAudio.

Controls: mouse aims and picks the spot (or keys 1/2/3), hold click or
Space to charge the cast and release to throw, click the instant the
bobber dips, hold to reel and release through the surge, Tab opens the
log + shop.

## Layout

- `game/index.html` — page shell and canvas
- `game/src/species.js` — fish, spots, baits, gear, and the catch tables
- `game/src/world.js` — game state, ambient fish school, day clock
- `game/src/render.js` — sky, lake, angler, fish, HUD, log and shop panels
- `game/src/main.js` — input and the cast → bite → reel state machine
- `game/src/audio.js` — synthesized plops, dings and coin sounds
- `main.ts` — hand-in: copies `game/` + `screenshots/` out, writes the dossier
- `vendor/makefun-game.ts` — the kit's library, copied unchanged
- `screenshots/` — four real renders of the game (cover: a fish on the
  line; waiting on the deep hole; a Gilded Carp caught and counted; the
  log and shop showing what the day is worth)

Screenshot staging: `game/index.html?shot=cover|cast|caught|shop&seed=11`
puts the real game into each staged moment deterministically.

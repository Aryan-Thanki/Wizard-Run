# Wizard Run

Blocky 2.5D dungeon puzzler. The wizard never stops running, each tile he walks on falls (walls and other floor stay), and the way ahead comes out of the dark as he gets near (SIGHT in game.js). Levels are chosen in the picker that opens when he walks through the portal at the home base; it takes its colours, stone and greenery from the level's theme in THEMES. Chambers 1 to 7 are open for now (READY in game.js; PACE sets the speed).

Wands and extra outfits are found, not given. One random chamber holds a chest at one of its `chests` spots, and opening it hides the next.

- `node tools/serve.js` then open http://localhost:5178
- `levels.js` holds the maps. The characters are explained at the top of `core.js`.
- Chamber 2, Overgrown Hall, is made of `parts` that are mirrored at random on every run. Slimes hop one tile per beat, also while the wizard stands at a wall. Coins buy outfits at the shop in the home base: any entry in OUTFITS (game.js) with a `price` is sold there and never found in chests.
- Chamber 3, Spider Cellar, is built the same way. A spider drops when he comes in line with it, two beats later, stays down for three and climbs back; one carries the key and leaves it where it lands. A cobweb holds him for three beats while everything else goes on. Cracked floor is a trap that drops the moment he steps on it, so there must always be a way round (`tools/check.js` proves there is). The numbers are at the top of `core.js`.
- Chamber 4, Frozen Catacombs, is built the same way. On ice he slides, three tiles to a beat, and can't turn until a wall, a gap or plain stone stops him. Skeletons climb out of their graves on a steady round of eight beats, whatever he does: four buried, one with their hands out as a warning, three standing. `R` graves are half a round behind `r` ones. A grave must have somewhere to wait before it, or `tools/check.js` will say so.
- Chamber 5, Ember Forge, is built the same way. Belts (`<` `>` `^` `v`) carry him as fast as ice and turn him, so he leaves them running the way they point. Furnaces (`f`, and `F` half a round behind) sit in a wall with exactly one open side and breathe fire over three tiles there, on the same eight beats as the skeletons. Hot iron (`h`) warns him after one beat standing still and burns him after two.
- Chamber 6, Sunken Waters, is built the same way, with gaps in place of many walls. Tentacles (`t`, and `T` half a round behind) sit in a wall with exactly one open side: the tip shows for a beat, then they reach one, two and three tiles before snapping back. Spikes (`y`, and `Y` half a round behind) come up through the floor on the same eight beats. Wooden bridges (`-` across, `|` up) are plain floor to the rules. `water` in the theme floods the abyss, turns belts into currents and draws cracked floor as rotten planks. Its `open: true` in `levels.js` tells the checker to look only for ways that never go back down, because wide rooms have too many ways to try them all.
- Chamber 7, Poisonous Raze, is built the same way. Poison doesn't kill at once: pools (`u`) and the clouds of toadstools (`q`, and `Q` half a round behind) start a count of ten beats (VENOM in `core.js`), which runs while he waits too, and only an antidote (`+`) stops it. An antidote he walks over while he is well is used up. A toadstool blocks its tile and covers the eight around it on the same eight beats, so it can't stand in the top or bottom row of a part. `tools/check.js` only counts ways that leave a part cured, because the next part may hold no antidote.
- He can stop anywhere by swiping at a wall or gap beside him (`go` and `soon` in `game.js`). If the turn is on the very next tile the swipe counts as an early turn, unless a trap is waiting there (`risky` in `core.js`), when he stops short. `tools/lanes.js` never uses these extra stops, so a level it passes can be finished without them.
- `node tools/check.js` proves every level can be finished with all gems (`tools/lanes.js` does the levels made of parts). Run it after editing a map.
- `node tools/generate.js` replaces ALL levels, including the hand-made first one, with newly generated ones (about 20 seconds).
- `node tools/long.js 150 8 7 --write` rebuilds chamber 1 (tiles, seed, most turns; try other seeds for other layouts). It leaves out the spikes (`y` and `Y`), which are added to the map by hand. Every tile next to one needs a wall or gap beside it to stop at, and `tools/check.js` makes sure of that.
- `core.js` rules, `game.js` graphics, input and flow, `style.css` interface.

## Android app

The folder above this one is an Android Studio project that shows this game in a full-screen WebView (`app/src/main/java/com/wizardrun/game/MainActivity.java`). It packages these files directly, so edit the game here and press Run.

- `gradlew assembleDebug` builds `app/build/outputs/apk/debug/app-debug.apk`.
- Back pauses a run, closes menus, and leaves the app from the home base. It works by clicking buttons by `id`, so keep `BACK` in `MainActivity` in step with `index.html`.

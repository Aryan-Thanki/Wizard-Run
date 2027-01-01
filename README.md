# Wizard Run

A blocky 3D dungeon puzzle game for Android. A small wizard never stops running, every floor tile falls away behind him, and the path ahead only rises out of the dark as he gets near. Swipe to turn, avoid the dead ends and reach the door.

It takes inspiration from [The Quest Keeper](https://apps.apple.com/us/app/the-quest-keeper/id970721313), a 2015 mobile game by Tyson Ibele.

**Wizard Run is designed as a mobile app.** It is built around swipes, a full-screen phone display and vibration. The game itself is written with web technology, so it also runs in a desktop browser, which is the quickest way to try it or work on it.

The game is in development: 12 chambers exist, and the first seven are open to play.

## Run it in a browser

You need [Node.js](https://nodejs.org). There is nothing to install and no build step.

```
node wizard-run/tools/serve.js
```

Then open <http://localhost:5178>. The server only listens on your own computer. To get closer to the real thing, turn on the phone view in your browser's developer tools.

## Run it on Android

You need Android 8.0 (API 26) or newer with OpenGL ES 3.0, on a phone or an emulator.

**Android Studio:** open this folder (the one with `settings.gradle.kts`), let Gradle sync, choose a device and press Run.

**Command line:** you need JDK 17 or newer and the Android SDK (API 37). Point to the SDK with `ANDROID_HOME`, or with `sdk.dir` in a `local.properties` file.

```
./gradlew assembleDebug
```

On Windows, use `.\gradlew.bat assembleDebug`. The app is written to `app/build/outputs/apk/debug/app-debug.apk`. To put it on a connected device, run `./gradlew installDebug`.

## Controls

| Action | Phone | Keyboard |
| --- | --- | --- |
| Start running, turn | Swipe, or tap a spot on the floor | Arrow keys or WASD |
| Stop and wait | Swipe towards a wall or gap | Arrow key or WASD towards a wall or gap |
| Use the wand | Wand button | E |
| Restart the chamber | Restart button | R |
| Close a menu or chest | Done, or Android's Back | Esc |

On Android, Back also pauses a run, and leaves the app from the home base.

## How it is built

The game is plain HTML, CSS and JavaScript, drawn with [Three.js](https://threejs.org) (r149, included in the repo). There is no framework, bundler or package manager.

The Android app is a small native shell in Java around that same game:

```
Android app (MainActivity.java)
└── full-screen WebView
    └── wizard-run/              the same files the browser runs
        ├── index.html, style.css    page and interface
        ├── game.js                  graphics, sound, input and game flow
        ├── core.js                  rules
        └── levels.js                maps
```

### The game (`wizard-run/`)

- **Rules are separate from graphics.** `core.js` knows nothing about the screen. Each move takes a game state and returns a new one, with a list of events such as `fall`, `gem` or `gate`. `game.js` turns those events into animation and sound. The level tools use the same rules, so what they prove holds in the real game.
- **Levels are text.** Each map in `levels.js` is rows of characters: `.` is stone, `#` a wall, `i` ice, `k` a key, `E` the exit. The full list is at the top of `core.js`. Chambers 2 to 7 are made of parts that are mirrored at random, so their layouts change from run to run.
- **No image, model or audio files.** The scenery is built from simple shapes in code, and the sound effects and cave ambience are made with the Web Audio API.
- **Progress is saved on the device** in `localStorage`. There are no accounts and no server.

### The Android shell (`app/`)

- **One copy of the game.** `app/build.gradle.kts` packages `wizard-run/` directly as the app's assets, leaving out the tools and README. Edit the game there and both versions change.
- **Works offline.** `MainActivity` serves the game's files to the WebView from inside the app. Only the Google Fonts need a connection; without one the game uses a fallback font.
- **Behaves like an app.** The shell hides the system bars, keeps buttons clear of camera cutouts, handles Back and pauses the page when the app is in the background.

It is built with the Android Gradle Plugin 9.5.3 and the included Gradle 9.9.4 wrapper, and targets API 37.

## Level tools

| Command | What it does |
| --- | --- |
| `node wizard-run/tools/check.js` | Proves that every chamber can be finished with all its gems. Run it after editing a map. |
| `node wizard-run/tools/long.js 150 8 7 --write` | Rebuilds chamber 1 from a tile count, a seed and a limit on turns. Its spikes are added by hand afterwards. |
| `node wizard-run/tools/generate.js` | Generates new levels. **This replaces all of `levels.js`**, including the hand-made chamber. |

There are more notes on editing the game in [wizard-run/README.md](wizard-run/README.md).

## Credits

Wizard Run is inspired by [The Quest Keeper](https://apps.apple.com/us/app/the-quest-keeper/id970721313) by Tyson Ibele. It is a separate project, not affiliated with or endorsed by its creator.

[Three.js](https://threejs.org) is used under the MIT License; see [wizard-run/three.LICENSE](wizard-run/three.LICENSE).

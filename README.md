# obd2scanner-racedash-byd-atto3

RaceDash 1.7.2: an Android OBD2 dashboard for the BYD Atto 3 Extended (60.48 kWh), read through an ELM327 adapter.

![Landscape dashboard, simulated data](docs/cockpit.png)

- Landscape: full-screen Race Dash dashboard. Portrait: the 1.6 layout with four tabs.
- Records trips and charging in the background, with charge time to 80% and 100%.
- Battery health page under Tools.

Tested only against a simulated adapter and GPS, not yet in a car.

## Web version

`docs/` is the same dashboard as a web page, for phones and tablets. It reads the car straight from the browser and sends nothing to any server.

| Device | Browser | Adapter |
| --- | --- | --- |
| Android phone or tablet | Chrome | Bluetooth LE; Bluetooth Classic in recent versions (137 or later) |
| iPhone, iPad | [Bluefy](https://apps.apple.com/app/id1492822055), not Safari or Chrome | Bluetooth LE only |

It must be served over https. To publish it with GitHub Pages: Settings > Pages > Deploy from a branch > `main`, folder `/docs`. Add `?demo` to the address for simulated data.

The page only works while it is open on screen, so it does not record in the background and keeps no trip history. Use the app for that. It has been tested only with a simulated adapter in Chromium.

Test: `node test/web.js` (needs Playwright and Python 3).

## Game

`docs/game/` is a separate browser game in Thai, not connected to the dashboard: drive for food delivery, ride-hailing and taxi jobs, and manage fuel or charging, meals, houses, loans and savings. Open `docs/game/index.html`. Progress is saved in that browser only. Prices, pay rates and vehicles are in the tables at the top of `docs/game/game.js`.

## How this is built

There is no original source project. 1.7 is made from the 1.6 APK: only `classes7.dex` (the `RaceDash*` and `RaceCockpitView` classes) is replaced, and the manifest is patched.

| Path | What it is |
| --- | --- |
| `java/` | The classes that go into `classes7.dex` |
| `tools/patch_activity.py` | Generates `RaceDashActivity.java` from the decompiled 1.6 file. **Edit this script, not the generated file.** |
| `tools/patch_manifest.py` | Package name, permissions, service and version number |
| `tools/build.sh` | Compile, package and sign |
| `test/` | Robolectric tests and a fake ELM327 adapter (`elm.py`) |

`RaceDashMeter.java` is unchanged from 1.6. Write Java without lambdas: the dexer used here does not support them.

## Setting up `work/`

`work/` is not in git. It needs:

- `work/src/`: jadx output of the 1.6 APK (`work/src/sources/com/custom/...`)
- `work/apk/`: the 1.6 APK decoded with `apktool d -s`. Change the app label in `res/values/strings.xml` by hand.
- `work/lib/`: `apktool.jar` (2.9.3), `dx.jar` (30.0.2, from dex-tools 2.4), `android-all.jar` (Robolectric's Android 14 jar), `app16.jar` (the 1.6 dex files converted with dex2jar), and `app.jar`, made from it by `python3 tools/bump_class_version.py`
- `work/test/lib/`: the dependencies in `test/pom.xml`
- `work/test/deps/`: the Android jar, named `android-all-14-robolectric-10818077.jar`

Also needed: a JDK, Python 3, `zipalign` and `apksigner`.

## Build and test

```sh
KEYS=/path/to/keys tools/build.sh   # writes work/dist/RaceDash-<version>-Atto3-Extended.apk
test/run.sh                         # all tests, or name the ones to run
```

`KEYS` is a folder with `racedash-release.p12` and `keystore-password.txt`. They are not in this repository and must never be committed. Keep a backup: without that key, a new build cannot update an installed RaceDash 1.7. Raise `versionCode` in `tools/patch_manifest.py` for each release.

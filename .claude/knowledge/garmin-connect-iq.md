<!-- shared: wwarby/claude-config knowledge/solutions/garmin-connect-iq.md @ 11605c7 -->
# Garmin Connect IQ

Problems that cost real time in walker, walker-pro and pacemaker. Procedures are in the `garmin-*` skills and `store-release`.

## Watch crashes on start after adding a FIT field
- **Cause:** a FIT field's `:units` string over 15 UTF-8 bytes (easy to exceed in translations).
- **Fix:** keep every `:units` value at 15 bytes or fewer in every language; test it.

## Users lose their settings after an update
- **Cause:** a settings key or enum value was renamed or renumbered; the old values persist on users' watches.
- **Fix:** never rename or renumber persisted keys or enum values; add new ones.

## Out of memory on 128 KB watches
- **Symptom:** `Out Of Memory Error: Failed loading application` in the simulator.
- **Fix:** `nocache` icons, MIP palettes, packed labels, `scope="settings"` for settings-only code (pacemaker README, Memory). Test on one 128 KB watch (fr245m or fenix6pro) and one new one (venu3) before every upload.

## SDK manager and simulator disagree about devices
- **Cause:** `connect-iq-sdk-manager` writes to `~/.Garmin`, the simulator reads `~/Library/Application Support/Garmin`.
- **Fix:** rsync the device folders across. macOS SDK 9.x ships as a `.dmg`, so the manager's download fails: install it by hand.

## Builds and runs hang or crash
- `monkeydo` hangs when its output is read through a PIPE with `communicate()`: write to a file instead.
- Parallel `monkeyc` builds sharing one output folder crash the compiler: one output folder per build.
- Kill the app on the device before stopping `monkeydo`.
- Simulator screenshots: `screencapture -l <windowID>`.
- Same resolution does not mean same fonts: check each device family.

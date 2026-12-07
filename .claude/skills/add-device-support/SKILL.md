---
name: add-device-support
description: End-to-end procedure to discover, configure, lay out, and exhaustively simulator-test new Garmin Connect IQ watch models for the Walker data field.
---

# Adding Support for New Garmin Devices to Walker

Follow this workflow whenever Garmin releases new watch models so every device gets an accurate layout, matching icons, and visual simulator verification.

---

## 1. Update Device Database, SDK, and Simulator Assets

1. **Refresh the Garmin devices catalog**:
   ```bash
   python3 ~/.claude/skills/garmin-devices/scripts/update_devices.py
   ```
2. **Check the latest Connect IQ SDK version**:
   ```bash
   curl -sS https://developer.garmin.com/downloads/connect-iq/sdks/sdks.json | python3 -c 'import sys, json; print(json.dumps(json.load(sys.stdin)[-3:], indent=2))'
   ```
   - Compare with `~/Library/Application Support/Garmin/ConnectIQ/current-sdk.cfg`.
   - Note: macOS SDK 9.x releases ship as `.dmg` files, so `connect-iq-sdk-manager sdk download` may fail with `can't find filename for OS "darwin"`. Download the `.dmg` from `https://developer.garmin.com/downloads/connect-iq/sdks/<filename>`, mount it with `hdiutil attach -nobrowse -mountpoint /tmp/ciq_sdk <dmg>`, copy the SDK folder into `~/Library/Application Support/Garmin/ConnectIQ/Sdks/`, detach, and update `~/Library/Application Support/Garmin/ConnectIQ/current-sdk.cfg`.
3. **Download new device definitions and fonts**:
   ```bash
   cd /tmp && connect-iq-sdk-manager device download -F -d <comma,separated,device,ids>
   ```
   - `connect-iq-sdk-manager` writes to `~/.Garmin/ConnectIQ/`, while the macOS SDK/Simulator reads from `~/Library/Application Support/Garmin/ConnectIQ/`. Sync both `Devices/` and `Fonts/`:
   ```bash
   rsync -a "$HOME/.Garmin/ConnectIQ/Devices/" "$HOME/Library/Application Support/Garmin/ConnectIQ/Devices/"
   rsync -a "$HOME/.Garmin/ConnectIQ/Fonts/" "$HOME/Library/Application Support/Garmin/ConnectIQ/Fonts/"
   ```

---

## 2. Identify and Filter New Candidate Devices

Compare `manifest.xml` `<iq:product>` IDs against `~/.claude/skills/garmin-devices/resources/devices.json`.

**Exclude**:
- Non-watch hardware: `edge*`, `gpsmap*`, `etrex*`, `montana*`, `oregon*`, `rino*`
- Devices without Data Field support: `fr45`, `garminswim2`
- Legacy 16KB Data Field RAM devices (`fenix3*`, `fr230`, `fr235`, `fr630`, `fr920xt`, `d2bravo*`, `vivoactive`)
- Monochrome / semi-octagon devices with hardware sub-window cutouts (`instinct2*`, `instinct3solar*`, `instincte*`, `descentg1`)
- Hybrid watches with physical analog hands (`instinctcrossover*`) — during Data Fields the physical hands park horizontally across the center (`9:15`), directly obscuring Pace, Heart Rate, and Timer.

---

## 3. Analyze Fonts, Resolutions, and Icons via SDK `simulator.json`

Never guess layout groups from screen resolution alone — Garmin watches with the same resolution often ship completely different fonts (condensed Bionic bitmaps vs. scalable Roboto/Yantramanav vs. Oswald bitmaps).

Inspect each candidate's `simulator.json` and `compiler.json` under `~/Library/Application Support/Garmin/ConnectIQ/Devices/<id>/`:
- `compiler.json`: `resolution` (`width` × `height`), `displayName` (captures marketing aliases like `tactix 8` or `D2 Air X15` for `README.md`)
- `simulator.json`: `display.shape`, `launcherIcon` (`width` × `height`), and `fonts` (`fontSet == "ww"` or `"default"`): `xtiny`, `tiny`, `small`, `medium`, `large`, `numberMild`, `numberMedium`.

### Known Font-Group Rules & Pitfalls
- **390×390 round**:
  - `source-round-390x390-a` uses `FONT_NUMBER_MILD` (`5`) for `middleRowValueFont` — designed for **condensed bitmap fonts** (`epix2pro42mm`, `approachs7042mm`, `descentg2`, `descentmk343mm`, `approachs50`, `instinct3amoled45mm`, `venu`, `vivoactive5`).
  - `source-round-390x390-b` uses `FONT_LARGE` (`4`) for `middleRowValueFont` and `FONT_SMALL` (`2`) for `middleRowValueFontShrunk` — required for **scalable Roboto / Yantramanav** 390×390 watches (`fr70`, `fr165*`, `fr170*`, `fr57042mm`, `venu441mm`, `vivoactive6`). Using group `a` causes `12:15` and `23:31` to clip into the bezel and collide with heart rate.
- **416×416 round**:
  - `source-round-416x416-a`: bitmap fonts (`epix2`, `venu2`, `d2mach1`, `instinct3amoled50mm`)
  - `source-round-416x416-b`: scalable Roboto (`fenix843mm`, `fenix943mm`, `fenix9pro43mm`, `fr265`, `approachs7243mm`)
- **454×454 round**:
  - `source-round-454x454-a`: bitmap Bionic/Roboto (`approachs7047mm`, `epix2pro51mm`, `descentmk351mm`)
  - `source-round-454x454-b`: scalable Roboto (`fenix847mm`, `fenix8pro47mm`, `fenix947mm`, `fenix9pro47mm`, `fr965`, `fr970`, `fr57047mm`, `venu3`, `venu445mm`, `d2mach2*`, `marq3`, `approachs7247mm`). Note: `[31]` (`middleRowValueFontShrunk`) must be `2` (`FONT_SMALL`) so `8:88:88` clears the bezel.
- **466×466 round**: `source-round-466x466-a` (`fenix9pro51mm`; `[31]` = `2` `FONT_SMALL`)
- **448×486 rectangle**: `source-rectangle-448x486-a` (`venux1`; `[31]` = `2` `FONT_SMALL`)
- **260×260 / 280×280 MIP Solar**: `source-round-260x260-b` (`fenix8solar47mm`, `fenix9prosolar47mm`), `source-round-280x280-a` (`fenix8solar51mm`, `fenix9prosolar51mm`, `enduro3`, `enduro4`).

### Required Icon Resources
1. **Launcher icon**: Check `launcherIcon` dimensions in `simulator.json`. If no `resources-launcher-<W>x<H>` folder exists, create `resources-launcher-<W>x<H>/icons/launcher.png` (resized with `PIL.Image.LANCZOS` from `resources-launcher-80x80/icons/launcher.png`) plus `icons.xml`.
2. **High-DPI steps/calories icons**: For any **brand-new high-DPI resolution** (`>= 390px`), create `resources-<shape>-<W>x<H>/icons/` copying `steps.png` (28×42), `calories.png` (27×35), and `icons.xml` from `resources-round-454x454/icons/`. Without this qualifier folder, Connect IQ silently falls back to the tiny 240px icons in `resources/icons/`.

---

## 4. Register Devices in Project Files

1. Add `<iq:product id="<device_id>"/>` alphabetically in `manifest.xml`.
2. Add `<device_id>.sourcePath` and `<device_id>.resourcePath` alphabetically in `monkey.jungle`.
3. Update the device list comment at the top of each touched `source-*/Layout.mc`.

---

## 5. Exhaustive Visual Testing in the Simulator

Never ship a device without inspecting its rendered screenshot in the simulator.

### Simulator Automation Best Practices (macOS)
- Temporarily inject static values into `source/WalkerView.mc` (and **always** restore the original file in a `finally:` block, then verify with `git diff` that static overrides remain commented out):
  - **Max-width + HR Zone stress test (PRIMARY — run on EVERY new device!)**: `averagePaceOrSpeed = 888888`, `distance = 808.88`, `heartRate = 888`, `paceOrSpeedText = "8:88:88"`, `timeText = "8:88:88"`, `steps = 88888`, `daySteps = 88888`, `calories = 88888`, `dayCalories = 88888`, `stepGoalProgress = 0.75`, `shrinkMiddleText = true`, `showHeartRateZone = true`, `heartRateZone = 3`. This immediately catches bezel clipping, icon collisions, and missing `middleRowValueFontShrunk` reductions.
  - **Realistic mode**: `14:48/mi`, `1.92mi`, `12:15`, `106`, `23:31`, `2331`/`7490`, `135`/`1742`, `stepGoalProgress = 0.75` — verifies unshrunk (`< 1 hour`) fonts and everyday visual balance.
- Start `monkeydo` with `start_new_session=True` redirecting stdout/stderr to a temp file (not a `PIPE` — `monkeydo` spawns a child `shell` process that keeps pipes open and hangs `communicate()`).
- **Window-ID capture (background-safe!)**: Prefer `screencapture -x -o -l <CGWindowID>` over `-R x,y,w,h` so overlapping foreground apps never contaminate screenshots. A tiny 10-line Swift helper using `CGWindowListCopyWindowInfo([.optionOnScreenOnly], kCGNullWindowID)` for owner `"simulator"` returns `<windowID>|<windowTitle>` in ~5ms — serving both as a fast device-load poll (`" - "` in title) and as the exact window ID for `screencapture -x -o -l`.
- Set `Data Fields -> Layout -> 1 Field` and `Background Color -> White` via AppleScript before capture.
- **Clean disconnect**: Click `File -> Kill Device` *after* capturing the screenshot and wait for `monkeydo` to exit cleanly before moving to the next device. Do not `SIGKILL` `monkeydo` while the device is still active, or the simulator socket can stall. If a device fails to load within the timeout, restart `connectiq` automatically and retry.

### Visual Quality Checklist ("What Good Looks Like")
Inspect every device screenshot for:
- [ ] **Clock**: Centered in the top dome, clear of the bezel and `lines[0]`.
- [ ] **Top row (`14:48/mi` / `1.92mi` & `808.88km`)**: Vertically centered between `lines[0]` and `lines[1]`, clear of bezel and center divider.
- [ ] **Middle row**: `PACE` and `TIMER` aligned with heart icon; `12:15` / `106` / `23:31` AND max-width `8:88:88` / `888` / `8:88:88` crisp with zero bezel clipping and clear gaps around heart rate.
- [ ] **HR Zone badge**: Zone digit centered inside the enlarged heart icon, not colliding with the HR number below.
- [ ] **Progress bar**: Centered cleanly over `lines[2]`.
- [ ] **Bottom row**: Footprints and flame icons well inside the bezel arc (high-DPI icons on AMOLED); `88888`/`88888` clear of icons and center divider.
- [ ] **Battery**: `50%` centered cleanly inside the green battery rectangle, clear of the bottom bezel.
- [ ] **Memory**: Bottom bar RAM usage well within device Data Field limit.

### Tuning Tips for New Layouts (`Layout.mc`)
- `Layout.mc` array indices are documented inline in `source/Layout.mc` (`[0-3]` lines, `[6]` `centerOffsetX`, `[7]` `clockY`, `[9]` `topRowY`, `[10-11]` middle row label/value Y, `[12-18]` HR icon/text, `[19-22]` bottom row text/icons, `[23-26]` battery, `[27-34]` font indices `0=XTINY, 1=TINY, 2=SMALL, 3=MEDIUM, 4=LARGE, 5=NUMBER_MILD, 6=NUMBER_MEDIUM`).
- If max-width `8:88:88` touches `888` or the bezel, drop `[31]` (`middleRowValueFontShrunk`) down by 1 font step.
- If normal `12:15`/`23:31` touches `106` or the bezel, drop `[32]` (`middleRowValueFont`) from `5` (`NUMBER_MILD`) to `4` (`LARGE`) or `3` (`MEDIUM`).
- If `88888` in the bottom row touches the footprints/flame icons, reduce `[6]` (`centerOffsetX`), move `[21]` (`bottomRowIconX`) outward (only if clear of the bezel!), or drop `[33]` (`bottomRowFont`) by 1 step.

---

## 6. Final Verification & Documentation

1. Update the **Supported Devices** list in `README.md`, including marketing aliases found in `compiler.json` `displayName` (e.g., `tactix 8`, `quatix 8 Pro`, `D2 Air X15`).
   Add each new watch name to `_data/install_watches.yml` under the family whose menus it uses (check its Garmin owner's manual, *Customizing the Data Screens*), so the website's setup-guide picker lists it. If no family fits, add a new `<a name="install-<family>">` section to the README's Installation steps.
2. Compile the full `.iq` export bundle to verify every single target builds cleanly with zero missing resources:
   ```bash
   PATH="$(cat "$HOME/Library/Application Support/Garmin/ConnectIQ/current-sdk.cfg")bin:/opt/homebrew/opt/openjdk@17/bin:$PATH" monkeyc -f monkey.jungle -y /Users/wwarby/ConnectIQ/developer_key.der -o bin/walker.iq -e -r
   ```

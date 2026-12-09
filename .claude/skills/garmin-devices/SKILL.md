---
name: garmin-devices
description: Garmin Connect IQ device database (screen shape, resolution, colours, buttons, touch, API level, memory limit per app type) and the script that rebuilds it from Garmin's developer pages. Use in any Garmin watch project to look up a device, check memory limits, find newly released watches, or refresh a project's committed device list.
---
<!-- shared: wwarby/claude-config skills/garmin-devices @ 11605c7 -->

# Garmin Connect IQ devices

`scripts/update_devices.py` (next to this file) scrapes Garmin's device reference and compatible-devices pages and writes one JSON file: `{"last_updated": …, "devices": [ … ]}`. It refuses to overwrite the file if the refresh is incomplete or any record is invalid.

## Two places the data lives

- **Shared cache, for lookups:** `~/.claude/skills/garmin-devices/resources/devices.json`. Not committed. If it's missing or its `last_updated` is more than 7 days old, rebuild it first:

  ```bash
  python3 ~/.claude/skills/garmin-devices/scripts/update_devices.py
  ```

- **A project's own copy, when its build reads the list** (generated manifests, jungle files, device filters): a committed file in the repo, so builds are reproducible and don't depend on this machine. Refresh it with `--out`, and commit the change in its own PR:

  ```bash
  python3 ~/.claude/skills/garmin-devices/scripts/update_devices.py --out <repo-path-to-devices.json>
  ```

  The project's `CLAUDE.md` names its file. A build never reads the shared cache, and never anything under `~/.gemini`.

## Fields per device

`id` (SDK identifier, e.g. `fr245m`), `name`, `screen_shape` (`round`, `rectangle`, `semi-octagon`), `screen_resolution` (`390 x 390`), `screen_technology` (`AMOLED`, `Memory-In-Pixel (64 colors)`), `api_level`, `display_colors`, `touch`, `buttons`, `launcher_icon_size`, and `memory_limits`: app type (`Data Field`, `Watch App`, `Watch Face`, `Widget`) to bytes.

## Memory limits

Older watches have tight limits, and an app over its limit crashes on load (`Out Of Memory Error: Failed loading application` in the simulator).

- **16 KB data fields:** `fenix3`, `fr230`, `fr235`, `fr630`, `fr920xt`, `d2bravo`, `vivoactive` and similar. Don't target them if the app's base footprint is over 16 KB.
- **32 KB:** standard older models (`fenix5`, `fr245`, `fr55`, `vivoactive3`).
- **64 KB, 128 KB and up:** modern devices.

Always check the limit for the target device and app type in the data, not from memory.

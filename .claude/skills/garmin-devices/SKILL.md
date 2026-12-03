---
name: garmin-devices
description: Reference database and compatible devices list for Garmin Connect IQ development, with automatic weekly updates.
---

# Garmin Connect IQ Devices Reference Skill

This skill provides a structured database of Garmin Connect IQ devices, including their screen shape, resolution, colors, buttons, touch support, and Connect IQ app memory limits.

## Core Rules

1. **Cached Data Location**:
   - The device database is stored at `resources/devices.json` relative to this skill.

2. **Auto-Update / Relearn Policy**:
   - If the database file `resources/devices.json` does not exist, or if its `last_updated` timestamp is more than 7 days old, the agent MUST run the update script:
     ```bash
     python3 .claude/skills/garmin-devices/scripts/update_devices.py
     ```
   - This script scrapes the latest Garmin Connect IQ developer websites live (including device reference and compatible devices lists) to rebuild the database and automatically include any new devices released by Garmin.

3. **Data Retrieval**:
   - To retrieve device information, read the `resources/devices.json` file.
   - For each device, the following details are available:
     - `id`: Unique identifier used by the SDK (e.g. `approachs7042mm`, `fr245m`, `fenix5x`).
     - `name`: Display name (e.g. `Approach S70 42mm`, `Forerunner 245 Music`, `fēnix 5X`).
     - `screen_shape`: Screen shape (e.g. `round`, `rectangle`, `semi-octagon`).
     - `screen_resolution`: Size in pixels (e.g. `390 x 390`, `240 x 240`).
     - `screen_technology`: Technology (e.g. `AMOLED`, `Memory-In-Pixel (64 colors)`).
     - `api_level`: Connect IQ API level (e.g. `5.1`, `3.1`).
     - `display_colors`: Number of display colors (e.g. `65536`, `64`, `16`, `2`).
     - `touch`: Whether the device has touch screen support (`true`/`false`).
     - `buttons`: List of available hardware buttons (e.g. `["enter", "menu", "esc"]`).
     - `launcher_icon_size`: Size of the launcher icon (e.g. `60 x 60`).
     - `memory_limits`: Dictionary mapping Connect IQ app types (e.g. `Data Field`, `Watch App`, `Watch Face`, `Widget`) to their memory limit in bytes.

---

## Memory Constraints and 16KB Limit

Many older Garmin device models have strict RAM limits:
- **16KB memory limit**: Devices like `fenix3`, `fr230`, `fr235`, `fr630`, `fr920xt`, `d2bravo`, and `vivoactive` have a strict 16KB memory limit for Data Fields. Complex data fields will crash immediately with an `Out Of Memory Error: Failed loading application` in the simulator.
- **32KB memory limit**: Standard older models (e.g., `fenix5`, `fr245`, `fr55`, `vivoactive3`) have 32KB memory.
- **64KB / 128KB+ limits**: Modern devices support larger memory configurations.

When developing or debugging:
1. Always check the memory limit in `resources/devices.json` for the target device and app type.
2. Avoid targetting 16KB devices if the application's base memory footprint exceeds 16KB.

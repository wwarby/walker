---
name: garmin-simulator
description: Launch, run apps in and drive the Garmin Connect IQ Simulator on macOS with AppleScript, menu by menu (screenshots, memory and profiler views, settings, sensors, activity and GPS data, persistent storage, quitting). Use for any Garmin watch project when testing in the simulator, taking simulator screenshots or quitting it.
---
<!-- shared: wwarby/claude-config skills/garmin-simulator @ 11605c7 -->

# Garmin Connect IQ Simulator Automation Skill

This skill documents how to control and automate the Garmin Connect IQ Simulator on macOS by menu mapping. 

To run an option, check its path in the index below. Simple options (such as checkbox toggles, actions, or submenus) are documented directly with their inline AppleScript code. Options that open a configuration dialog describe the dialog's purpose and features below and link to their respective modular reference files.

---

## 1. CLI Commands (Lifecycle)

### Launch Simulator GUI
```bash
PATH="$(cat "$HOME/Library/Application Support/Garmin/ConnectIQ/current-sdk.cfg")bin:$PATH" connectiq
```

### Deploy / Run App Executable (`.prg`)
```bash
PATH="$(cat "$HOME/Library/Application Support/Garmin/ConnectIQ/current-sdk.cfg")bin:/opt/homebrew/opt/openjdk@17/bin:$PATH" monkeydo <executable_path.prg> <device_id>
```
*Example:* `monkeydo bin/<app>-fenix5x.prg fenix5x`

The simulator is shared by every Garmin project: quit it when finished only if you started it.

### Restart a Jammed Simulator
```bash
~/.claude/skills/garmin-simulator/scripts/restart.sh
```
Use it when the simulator jams: its window stays blank, every run stalls after frame 1 or prints nothing, or a hidden
"wxWidgets Debug Alert" window is open. It refuses (exit 1) while any project's `monkeydo` is running, otherwise quits
the simulator by bundle id (force-quitting after 15 s), reopens it and waits until it's ready. Auto mode blocks a bare
quit of the shared app as destructive, so this script is the sanctioned way; it needs this rule in the `allow` list
under `permissions` in `~/.claude/settings.json`: `"Bash(~/.claude/skills/garmin-simulator/scripts/restart.sh)"`.

---

## 2. Menu Automation Index

### MENU: Connect IQ Device Simulator

#### About
Opens the simulator About screen:
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "About" of menu 1 of menu bar item "Connect IQ Device Simulator" of menu bar 1
end tell
```

#### Services
Access system services submenu.

#### Quit Simulator
Quits the simulator process:
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Quit Simulator" of menu 1 of menu bar item "Connect IQ Device Simulator" of menu bar 1
end tell
```

---

### MENU: File

#### Save Screen Capture
Saves a screenshot of the simulated device screen:
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Save Screen Capture" of menu 1 of menu bar item "File" of menu bar 1
end tell
```

#### Kill App (Cmd + A)
Forces the active app to terminate:
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Kill App" of menu 1 of menu bar item "File" of menu bar 1
end tell
```

#### Kill Device (Cmd + K)
Kills/stops the active watch device simulation:
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Kill Device" of menu 1 of menu bar item "File" of menu bar 1
end tell
```

#### View Memory (Cmd + M)
$\rightarrow$ [references/dialogs/memory_graph.md](references/dialogs/memory_graph.md)
- *Purpose:* Opens the Memory Graph window.
- *Features:* Monitors memory limits, active object heap sizes, and memory usage of the running application over time.

#### View HTTP Traffic (Cmd + H)
$\rightarrow$ [references/dialogs/http_traffic_logs.md](references/dialogs/http_traffic_logs.md)
- *Purpose:* Opens the Http Traffic Logs window.
- *Features:* Inspects outgoing and incoming network requests made by the application (URLs, headers, request/response bodies).

#### View Profiler (Cmd + R)
$\rightarrow$ [references/dialogs/profiler.md](references/dialogs/profiler.md)
- *Purpose:* Opens the Profiler window.
- *Features:* Displays application CPU usage profiling logs and execution time per function.

#### View Watchface Diagnostics (Cmd + W)
$\rightarrow$ [references/dialogs/watchface_diagnostics.md](references/dialogs/watchface_diagnostics.md)
- *Purpose:* Opens the Watchface Diagnostics dialog.
- *Features:* Shows diagnostics data and refresh rate profiles specific to watchfaces.

#### Edit Watch Face (Cmd + E)
Edits the current watchface configurations:
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Edit Watch Face" of menu 1 of menu bar item "File" of menu bar 1
end tell
```

#### View Screen Heat Map (Cmd + N)
Toggle watch screen pixel heat mapping:
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "View Screen Heat Map" of menu 1 of menu bar item "File" of menu bar 1
end tell
```

#### Edit Persistent Storage
Opens specific database editors for app persistent storage variables:
- **Edit Application.AppBase data** $\rightarrow$ [references/dialogs/persistent_storage_appbase.md](references/dialogs/persistent_storage_appbase.md)
  - *Purpose:* Edit Application AppBase configurations.
  - *Features:* View and modify global AppBase configuration variables.
- **Edit Application.Storage data** $\rightarrow$ [references/dialogs/persistent_storage_storage.md](references/dialogs/persistent_storage_storage.md)
  - *Purpose:* Edit key-value storage variables.
  - *Features:* Inspect and modify active application key-value storage data values.
- **Edit Application.Properties data** $\rightarrow$ [references/dialogs/persistent_storage_properties.md](references/dialogs/persistent_storage_properties.md)
  - *Purpose:* Edit settings properties.
  - *Features:* View and modify application properties datasets.

#### Clear Persisted Content
Clears cached storage files:
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Clear Persisted Content" of menu 1 of menu bar item "File" of menu bar 1
end tell
```

#### Reset All App Data
Resets variables for all apps:
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Reset All App Data" of menu 1 of menu bar item "File" of menu bar 1
end tell
```

#### Delete All Apps
Deletes downloaded developer apps:
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Delete All Apps" of menu 1 of menu bar item "File" of menu bar 1
end tell
```

#### Reset Simulator
Resets the simulator core instance:
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Reset Simulator" of menu 1 of menu bar item "File" of menu bar 1
end tell
```

---

### MENU: Settings

#### Time Display
Configures time formatting (Submenu: "12 Hour" / "24 Hour"):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "24 Hour" of menu 1 of menu item "Time Display" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Units Display
Configures default units (Submenu: "Metric" / "Statute"):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Metric" of menu 1 of menu item "Units Display" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Language
Sets translation locale language (Submenu includes 29 locales):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "English (eng)" of menu 1 of menu item "Language" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```
*Locales List: "Not Set", "Arabic (ara)", "Czech (ces)", "Danish (dan)", "German (deu)", "Dutch (dut)", "English (eng)", "Finnish (fin)", "French (fre)", "Greek (gre)", "Hebrew (heb)", "Croatian (hrv)", "Hungarian (hun)", "Bahasa Indonesia (ind)", "Italian (ita)", "Japanese (jpn)", "Korean (kor)", "Norwegian (nob)", "Polish (pol)", "Portuguese (por)", "Russian (rus)", "Slovak (slo)", "Slovenian (slv)", "Spanish (spa)", "Swedish (swe)", "Thai (tha)", "Chinese (Simplified) (zhs)", "Chinese (Traditional) (zht)", "Bahasa Malaysia (zsm)".*

#### Connection Type
Sets active network connection profile (Submenu: "BLE", "WiFi (Not Supported)", "LTE (Not Supported)"):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "BLE" of menu 1 of menu item "Connection Type" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Constellation Configurations
Toggles GNSS constellation parameters.

#### Flashlight Configurations
Configure simulated flashlight properties.

#### Media Mode
Configures media options (Submenu: "Playback", "Sync", "Playback Configuration", "Sync Configuration"):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Playback" of menu 1 of menu item "Media Mode" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Audio Provider
Triggers audio supplier events (Submenu includes playback and song actions):
```applescript
tell application "System Events" to tell process "simulator"
    -- Example options: "Repeat", "Shuffle", "Thumbs Up", "Thumbs Down", "Trigger Ad Action", "Trigger Content Iterator Reset", "Trigger Song Started", "Trigger Song Partially Played", "Trigger Song Completed", "Trigger Song Skipped (Next)", "Trigger Song Skipped (Previous)", "Trigger Song Stopped", "Trigger Song Paused", "Trigger Song Resumed"
    click menu item "Trigger Song Started" of menu 1 of menu item "Audio Provider" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### First Day of Week
Sets calendar starting day (Submenu: "Saturday", "Sunday", "Monday"):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Monday" of menu 1 of menu item "First Day of Week" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Push Notifications
Sets push filters (Submenu: "Receive All", "Receive Actionable", "Receive Actionable on LTE", "Receive None"):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Receive All" of menu 1 of menu item "Push Notifications" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Review Requests
Sets reviews (Submenu: "Grant", "Deny", "Fail"):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Grant" of menu 1 of menu item "Review Requests" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Tones
Toggle tones state (Checkbox toggle):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Tones" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Vibrate
Toggle vibrate state (Checkbox toggle):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Vibrate" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Sleep Mode
Toggle Sleep Mode (Checkbox toggle):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Sleep Mode" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Active App
Displays details of the currently active simulated application.

#### Activity Tracking
Toggle Activity Tracking (Checkbox toggle):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Activity Tracking" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Do Not Disturb
Toggle Do Not Disturb (DND) state (Checkbox toggle):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Do Not Disturb" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Color Mode
Sets red/green shift modes (Submenu: "No Color Shift Mode", "Red Shift Mode", "Green Shift Mode", "Orange Shift Mode"):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Red Shift Mode" of menu 1 of menu item "Color Mode" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Enhanced Readability Mode
Toggle Enhanced Readability (Checkbox toggle).

#### Flashlight Available
Toggle Flashlight availability (Checkbox toggle):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Flashlight Available" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Glance Launch Mode
Toggles launch mode (Submenu: "Launch in Normal Mode", "Launch in Glance Mode"):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Launch in Glance Mode" of menu 1 of menu item "Glance Launch Mode" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Night Mode
Toggle Night Mode (Checkbox toggle):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Night Mode" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Toggle Touch Screen
Toggle touch screen support:
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Toggle Touch Screen" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Use Device HTTPS Requirements
Toggle HTTPS enforcement (Checkbox toggle):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Use Device HTTPS Requirements" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Wheelchair Mode
Toggle wheelchair user state (Checkbox toggle):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Wheelchair Mode" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Font Scale
Sets system font scale parameter.

#### Set User Profile
$\rightarrow$ [references/dialogs/user_profile_editor.md](references/dialogs/user_profile_editor.md)
- *Purpose:* Opens the User Profile Editor.
- *Features:* Set user birth year, height, weight, resting HR, activity class, walking/running step lengths, gender, and sport profile.

#### Set Battery Status
$\rightarrow$ [references/dialogs/battery_status.md](references/dialogs/battery_status.md)
- *Purpose:* Opens the Set Battery Status dialog.
- *Features:* Configure simulated battery percentage (0-100), charging status (Yes/No), and days of battery life remaining.

#### Set GPS Quality
$\rightarrow$ [references/dialogs/gps_quality.md](references/dialogs/gps_quality.md)
- *Purpose:* Opens the GPS Quality level picker.
- *Features:* Set simulated GPS signal strength (Not Available, Last Known, Poor, Usable, Good).

#### Set Alarm Count
$\rightarrow$ [references/dialogs/alarm_count.md](references/dialogs/alarm_count.md)
- *Purpose:* Opens the Alarm Count dialog.
- *Features:* Configure simulated active watch alarms count.

#### Set Phone Notifications
$\rightarrow$ [references/dialogs/phone_notifications.md](references/dialogs/phone_notifications.md)
- *Purpose:* Opens the Phone Notifications dialog.
- *Features:* Configure simulated active phone notification counts.

#### Set Phone Operating System
Sets phone OS (Submenu: "Android", "iOS", "Not Known"):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "iOS" of menu 1 of menu item "Set Phone Operating System" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Set Training Status
$\rightarrow$ [references/dialogs/training_status.md](references/dialogs/training_status.md)
- *Purpose:* Opens the Training Status editor.
- *Features:* Set simulated VO2 Max and training status labels.

#### Manage Sensors
$\rightarrow$ [references/dialogs/manage_sensors.md](references/dialogs/manage_sensors.md)
- *Purpose:* Opens the Sensor Manager dialog.
- *Features:* Manage simulated ANT+ and BLE sensor configurations.

#### BLE Settings
$\rightarrow$ [references/dialogs/ble_settings.md](references/dialogs/ble_settings.md)
- *Purpose:* Opens the Bluetooth settings editor.
- *Features:* Configure Bluetooth pairing and transmission modes.

#### Set Position
$\rightarrow$ [references/dialogs/coordinates_position.md](references/dialogs/coordinates_position.md)
- *Purpose:* Opens the Set Current Position dialog.
- *Features:* Configure simulated location coordinates (decimal latitude, longitude).

#### Set Weather
$\rightarrow$ [references/dialogs/weather_editor.md](references/dialogs/weather_editor.md)
- *Purpose:* Opens the Weather Editor.
- *Features:* Simulate weather station metrics: observation location, temperature, humidity, high/low limits, wind speed/bearing, UV index, cloud cover, condition codes, and data availability toggles.

#### Display Mode
Sets display power state (Submenu: "High Power", "Always-Active"):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Always-Active" of menu 1 of menu item "Display Mode" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Landscape Display
Toggle landscape orientation:
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Landscape Display" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Force onHide
Triggers view onHide callback:
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Force onHide" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Force onShow
Triggers view onShow callback:
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Force onShow" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Trigger Goal
Triggers daily goal target completion:
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Trigger Goal" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Trigger App Settings
Syncs app settings variables:
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Trigger App Settings" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

#### Timeout App Settings
Triggers a settings timeout callback:
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Timeout App Settings" of menu 1 of menu bar item "Settings" of menu bar 1
end tell
```

---

### MENU: Simulation

#### Activity Audio Prompts
Toggle voice prompts playback.

#### Activity Data
$\rightarrow$ [references/dialogs/activity_data.md](references/dialogs/activity_data.md)
- *Purpose:* Opens the Activity Data controls panel.
- *Features:* Toggle simulated workout timer recording (Start, Stop, Lap, Save, Discard), select telemetry data source (FIT file or Data Simulation), adjust playback speed slider, and toggle play/pause simulation playback.

#### Activity Monitoring

##### Fast Forward
Simulate fast-forwarding steps/data counts:
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Fast Forward" of menu 1 of menu item "Activity Monitoring" of menu 1 of menu bar item "Simulation" of menu bar 1
end tell
```

##### Set Activity Monitor Info
$\rightarrow$ [references/dialogs/activity_monitor_info.md](references/dialogs/activity_monitor_info.md)
- *Purpose:* Opens the Edit Activity Monitor Info dialog.
- *Features:* Set weekly active minutes goal, recovery time hours, breaths per minute, and active minutes weekly totals.

#### Activity Select
$\rightarrow$ [references/dialogs/activity_select.md](references/dialogs/activity_select.md)
- *Purpose:* Opens the Activity Select dialog.
- *Features:* Select active sport type and simulate specific workout profiles.

#### Set Navigation Data
$\rightarrow$ [references/dialogs/navigation_data.md](references/dialogs/navigation_data.md)
- *Purpose:* Opens the Set Navigation Data dialog.
- *Features:* Simulate GPS courses, bearings, headings, and active route markers.

#### Background Events
$\rightarrow$ [references/dialogs/background_events.md](references/dialogs/background_events.md)
- *Purpose:* Opens the Background Events trigger panel.
- *Features:* Manually trigger background service delegate updates and callback events.

#### Complications
$\rightarrow$ [references/dialogs/complications.md](references/dialogs/complications.md)
- *Purpose:* Opens the Complications simulation panel.
- *Features:* Mock complications data feeds, watchface placement, and triggers.

#### Time Simulation
$\rightarrow$ [references/dialogs/time_simulation.md](references/dialogs/time_simulation.md)
- *Purpose:* Opens the Time Simulation panel.
- *Features:* Fast-forward time, set custom system hours, or simulate timezone shifts.

#### Push Notification
$\rightarrow$ [references/dialogs/push_notification.md](references/dialogs/push_notification.md)
- *Purpose:* Opens the Push Notification mock panel.
- *Features:* Trigger incoming mock push messages to test notifications callbacks.

#### Phone App Message
$\rightarrow$ [references/dialogs/phone_app_message.md](references/dialogs/phone_app_message.md)
- *Purpose:* Opens the Phone App Message mock panel.
- *Features:* Send virtual phone app messages to test communications sync callbacks.

#### App Lock Enabled
Toggle simulated app lock features.

---

### MENU: Data Fields

#### Layout
Sets Data Field layout grids (Submenu: "1 Field", "2 Fields", "3 Fields A", "3 Fields B", "4 Fields A", "4 Fields B"):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "1 Field" of menu 1 of menu item "Layout" of menu 1 of menu bar item "Data Fields" of menu bar 1
end tell
```

#### Background Color
Sets grid background color (Submenu: "White", "Black"):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Black" of menu 1 of menu item "Background Color" of menu 1 of menu bar item "Data Fields" of menu bar 1
end tell
```

#### Enable Alert
Toggles alert callbacks on the field.

#### Timeout Alert
Timeouts active alert prompts.

---

### MENU: adb Connection

#### Start
Starts local ADB debug sync forwarding (port 7381):
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Start" of menu 1 of menu bar item "adb Connection" of menu bar 1
end tell
```
*To forward from CLI:* `adb forward tcp:7381 tcp:7381`

#### Release
Releases the ADB bridge:
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Release" of menu 1 of menu bar item "adb Connection" of menu bar 1
end tell
```

---

## 3. Simulator Logs and Troubleshooting

### Simulator Logs Location (macOS)
When an app crashes in the simulator (e.g., Out Of Memory Error or Null Pointer Exception), the crash log is written to the macOS temporary folder under:
`/var/folders/.../T/com.garmin.connectiq/GARMIN/APPS/LOGS/CIQ_LOG.YML`

To locate the active log path programmatically, run:
```bash
find /var/folders -name "CIQ_LOG.YML" 2>/dev/null
```

### SDK Manager / ERA Tool Bug: NumberFormatException
When launching the ERA API/GUI tool via the SDK, it may throw a `NumberFormatException` and crash:
```
java.lang.NumberFormatException: For input string: ""
    at java.base/java.lang.NumberFormatException.forInputString(NumberFormatException.java:67)
...
```
This is a known Connect IQ SDK bug where the tool expects a non-empty `location` key in the sdkmanager configuration.
**Fix**: Edit `~/Library/Application Support/Garmin/ConnectIQ/sdkmanager-config.ini` and ensure the key `location=0` is present under the `[Required]` or main config section:
```ini
[Required]
location=0
```


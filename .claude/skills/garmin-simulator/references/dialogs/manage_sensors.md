# Manage Sensors

## Menu Path
Settings > Manage Sensors

## Description
Opens the sensor manager dialog to simulate sensor pairing and telemetry configurations.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Manage Sensors" of menu 1 of menu bar item "Settings" of menu bar 1
    delay 0.5
    -- Dialog operations
    -- click button "OK" of window "Sensor Manager"
end tell
```

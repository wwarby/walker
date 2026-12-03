# Set Navigation Data

## Menu Path
Simulation > Set Navigation Data

## Description
Opens the navigation data settings dialog window to simulate routes and bearings.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Set Navigation Data" of menu 1 of menu bar item "Simulation" of menu bar 1
    delay 0.5
    -- Dialog operations
    -- click button "OK" of window "Set Navigation Data"
end tell
```

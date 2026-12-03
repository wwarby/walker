# Background Events

## Menu Path
Simulation > Background Events

## Description
Opens the Background Events editor dialog to configure background callback triggers.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Background Events" of menu 1 of menu bar item "Simulation" of menu bar 1
    delay 0.5
    -- Dialog operations
    -- click button "OK" of window "Background Events"
end tell
```

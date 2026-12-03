# Set Position

## Menu Path
Settings > Set Position

## Description
Opens the Set current position coordinates dialog window.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Set Position" of menu 1 of menu bar item "Settings" of menu bar 1
    delay 0.5
    set value of text field 1 of window "Set current position" to "51.5074, -0.1278" -- Lat, Lon (e.g., London)
    click button "OK" of window "Set current position"
end tell
```

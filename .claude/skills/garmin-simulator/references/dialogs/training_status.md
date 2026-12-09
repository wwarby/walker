# Set Training Status

## Menu Path
Settings > Set Training Status

## Description
Opens the training status editor dialog to change simulated training metrics.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Set Training Status" of menu 1 of menu bar item "Settings" of menu bar 1
    delay 0.5
    -- Dialog operations
    -- click button "OK" of window "Set Training Status"
end tell
```

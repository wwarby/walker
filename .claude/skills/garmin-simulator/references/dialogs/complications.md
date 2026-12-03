# Complications

## Menu Path
Simulation > Complications

## Description
Opens the Complications editor dialog to simulate dynamic complications data feeds.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Complications" of menu 1 of menu bar item "Simulation" of menu bar 1
    delay 0.5
    -- Dialog operations
    -- click button "OK" of window "Complications"
end tell
```

# Activity Select

## Menu Path
Simulation > Activity Select

## Description
Opens the Activity Select dialog to configure simulated active sport profiles.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Activity Select" of menu 1 of menu bar item "Simulation" of menu bar 1
    delay 0.5
    -- Dialog operations
    -- click button "OK" of window "Activity Select"
end tell
```

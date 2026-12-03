# Time Simulation

## Menu Path
Simulation > Time Simulation

## Description
Opens the Time Simulation controls dialog to alter the device time and simulate timezone/hour differences.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Time Simulation" of menu 1 of menu bar item "Simulation" of menu bar 1
    delay 0.5
    -- Dialog operations
    -- click button "OK" of window "Time Simulation"
end tell
```

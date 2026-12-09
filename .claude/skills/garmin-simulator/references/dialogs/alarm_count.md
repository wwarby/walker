# Set Alarm Count

## Menu Path
Settings > Set Alarm Count

## Description
Opens the alarm count editor dialog to simulate active watch alarm counts.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Set Alarm Count" of menu 1 of menu bar item "Settings" of menu bar 1
    delay 0.5
    -- Dialog operations (adjusting fields/buttons as needed)
    -- click button "OK" of window "Set Alarm Count"
end tell
```

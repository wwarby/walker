# Set Battery Status

## Menu Path
Settings > Set Battery Status

## Description
Opens the Set Battery Status dialog to configure battery percentage, days remaining, and charging state.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Set Battery Status" of menu 1 of menu bar item "Settings" of menu bar 1
    delay 0.5
    tell window "Set Battery Status"
        set value of text field 1 to "85.0" -- Battery percentage (0-100)
        set value of text field 2 to "12.5" -- Days remaining
        -- Toggle battery charging checkbox:
        -- set value of checkbox 1 to 1 -- Checked (Charging) / 0 -- Unchecked
    end tell
    click button "OK" of window "Set Battery Status"
end tell
```

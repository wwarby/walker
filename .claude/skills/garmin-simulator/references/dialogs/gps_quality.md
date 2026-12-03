# Set GPS Quality

## Menu Path
Settings > Set GPS Quality

## Description
Opens the GPS quality selection dialog to select the active GPS simulation quality level.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Set GPS Quality" of menu 1 of menu bar item "Settings" of menu bar 1
    delay 0.5
    -- Rows of table 1: 1=Not Available, 2=Last Known, 3=Poor, 4=Usable, 5=Good
    select row 5 of table 1 of scroll area 1 of window "Select a GPS quality level"
    click button "OK" of window "Select a GPS quality level"
end tell
```

# Edit Activity Monitor Info

## Menu Path
Simulation > Activity Monitoring > Set Activity Monitor Info

## Description
Opens the Edit Activity Monitor Info dialog to set active minutes goals, recovery times, and breaths per minute.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Set Activity Monitor Info" of menu 1 of menu item "Activity Monitoring" of menu 1 of menu bar item "Simulation" of menu bar 1
    delay 0.5
    tell window "Edit Activity Monitor Info"
        set value of text field 1 to "150" -- Active Minutes Goal
        set value of text field 2 to "5"   -- Recovery Time (hours)
        set value of text field 3 to "12"  -- Breaths per Minute
    end tell
    click button "Apply" of window "Edit Activity Monitor Info"
end tell
```

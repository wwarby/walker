# Phone App Message

## Menu Path
Simulation > Phone App Message

## Description
Opens the Phone App Message mock dialog window to simulate messages sent from a mobile app.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Phone App Message" of menu 1 of menu bar item "Simulation" of menu bar 1
    delay 0.5
    -- Dialog operations
    -- click button "OK" of window "Phone App Message"
end tell
```

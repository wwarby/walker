# Push Notification

## Menu Path
Simulation > Push Notification

## Description
Opens the Push Notification mock dialog window to simulate incoming push messages.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Push Notification" of menu 1 of menu bar item "Simulation" of menu bar 1
    delay 0.5
    -- Dialog operations
    -- click button "OK" of window "Push Notification"
end tell
```

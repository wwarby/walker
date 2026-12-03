# Set Phone Notifications

## Menu Path
Settings > Set Phone Notifications

## Description
Opens the phone notifications mock dialog window to manage incoming phone simulation events.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Set Phone Notifications" of menu 1 of menu bar item "Settings" of menu bar 1
    delay 0.5
    -- Dialog operations
    -- click button "OK" of window "Set Phone Notifications"
end tell
```

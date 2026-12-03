# BLE Settings

## Menu Path
Settings > BLE Settings

## Description
Opens the Bluetooth Low Energy simulation settings editor dialog.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "BLE Settings" of menu 1 of menu bar item "Settings" of menu bar 1
    delay 0.5
    -- Dialog operations
    -- click button "OK" of window "BLE Settings"
end tell
```

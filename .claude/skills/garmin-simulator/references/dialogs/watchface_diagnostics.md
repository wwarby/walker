# View Watchface Diagnostics

## Menu Path
File > View Watchface Diagnostics (Cmd + W)

## Description
Opens the Watchface Diagnostics dialog to view specific properties and logs for simulated watchfaces.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "View Watchface Diagnostics" of menu 1 of menu bar item "File" of menu bar 1
end tell
```

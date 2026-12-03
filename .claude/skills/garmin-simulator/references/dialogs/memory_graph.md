# View Memory

## Menu Path
File > View Memory (Cmd + M)

## Description
Opens the Memory Graph window to monitor memory usage of the running application.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "View Memory" of menu 1 of menu bar item "File" of menu bar 1
end tell
```

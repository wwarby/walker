# View HTTP Traffic

## Menu Path
File > View HTTP Traffic (Cmd + H)

## Description
Opens the Http Traffic Logs window to inspect outgoing and incoming network requests made by the application.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "View HTTP Traffic" of menu 1 of menu bar item "File" of menu bar 1
end tell
```

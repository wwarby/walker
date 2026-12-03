# Edit Application.AppBase data

## Menu Path
File > Edit Persistent Storage > Edit Application.AppBase data

## Description
Opens the editor dialog for inspecting and modifying the persistent AppBase dataset of the application.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Edit Application.AppBase data" of menu 1 of menu item "Edit Persistent Storage" of menu 1 of menu bar item "File" of menu bar 1
end tell
```

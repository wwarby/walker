# Edit Application.Properties data

## Menu Path
File > Edit Persistent Storage > Edit Application.Properties data

## Description
Opens the editor dialog for inspecting and modifying the persistent Application Properties settings values.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Edit Application.Properties data" of menu 1 of menu item "Edit Persistent Storage" of menu 1 of menu bar item "File" of menu bar 1
end tell
```

# View Profiler

## Menu Path
File > View Profiler (Cmd + R)

## Description
Opens the Profiler window to view application CPU usage profiling logs.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "View Profiler" of menu 1 of menu bar item "File" of menu bar 1
end tell
```

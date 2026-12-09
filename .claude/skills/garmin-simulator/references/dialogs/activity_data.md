# Activity Data

## Menu Path
Simulation > Activity Data

## Description
Opens the Activity Data dialog to choose a mock data simulation source, load FIT files, and manage the activity timer controls.

## AppleScript Automation

### Open Dialog
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Activity Data" of menu 1 of menu bar item "Simulation" of menu bar 1
end tell
```

### Click Play/Pause Simulation (FIT Playback)
```applescript
tell application "System Events" to tell process "simulator"
    -- UI element 16 is the play/pause button next to the time slider
    click UI element 16 of window 2
end tell
```

### Start / Stop Workout Recording
```applescript
-- Start Timer
tell application "System Events" to tell process "simulator"
    if exists (button "Start" of window 2) then
        click button "Start" of window 2
    end if
end tell

-- Stop Timer
tell application "System Events" to tell process "simulator"
    if exists (button "Stop" of window 2) then
        click button "Stop" of window 2
    end if
end tell
```

### Lap / Save / Discard Workout
```applescript
tell application "System Events" to tell process "simulator"
    click button "Lap" of window 2
    -- click button "Save" of window 2
    -- click button "Discard" of window 2
end tell
```

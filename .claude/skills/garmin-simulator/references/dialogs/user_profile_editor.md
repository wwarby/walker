# User Profile Editor

## Menu Path
Settings > Set User Profile

## Description
Opens the User Profile Editor dialog window to modify age/birth year, gender, height, weight, resting HR, and activity class parameters.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Set User Profile" of menu 1 of menu bar item "Settings" of menu bar 1
    delay 0.5
    tell window "User Profile Editor"
        set value of text field 1 to "1995" -- Birth Year
        set value of text field 2 to "70"   -- Height (in)
        set value of text field 3 to "165"  -- Weight (lbs)
        set value of text field 4 to "60"   -- Resting Heart Rate (bpm)
        set value of text field 5 to "4"    -- Activity Class (0-10)
        set value of text field 6 to "2.6"  -- Walking Step Length (ft)
        set value of text field 7 to "3.2"  -- Running Step Length (ft)
        -- To set gender (pop up button 1):
        -- click pop up button 1
        -- click menu item "Male" of menu 1 of pop up button 1
    end tell
    click button "Save" of window "User Profile Editor"
end tell
```

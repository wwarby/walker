# Weather Editor

## Menu Path
Settings > Set Weather

## Description
Opens the Weather Editor dialog to configure location name, condition, temperatures, humidity, wind, and data availability.

## AppleScript Automation
```applescript
tell application "System Events" to tell process "simulator"
    click menu item "Set Weather" of menu 1 of menu bar item "Settings" of menu bar 1
    delay 0.5
    tell tab group 1 of window "Weather Editor"
        set value of text field 1 to "London" -- Location Name
        set value of text field 4 to "22.5"    -- Temperature (C)
        set value of text field 5 to "23.0"    -- Feels Like (C)
        set value of text field 6 to "25.0"    -- High Temperature (C)
        set value of text field 7 to "15.0"    -- Low Temperature (C)
        set value of text field 8 to "65"      -- Humidity (%)
        set value of text field 10 to "5.0"    -- Wind Speed (m/s)
        -- Set Weather Condition (pop up button 1):
        -- click pop up button 1
        -- click menu item "Clear" of menu 1 of pop up button 1
    end tell
    click button "OK" of window "Weather Editor"
end tell
```

#!/bin/bash
# Restarts the shared Connect IQ simulator when it jams (blank window, runs stalling after frame 1, a hidden
# wxWidgets Debug Alert). Refuses while any project's app is running in it, so it never cuts another run short.
# Allowed in ~/.claude/settings.json as "Bash(~/.claude/skills/garmin-simulator/scripts/restart.sh)".
set -u

BUNDLE=com.garmin.connectiq.simulator
PROCESS="ConnectIQ.app/Contents/MacOS/simulator"
SDK="$(cat "$HOME/Library/Application Support/Garmin/ConnectIQ/current-sdk.cfg")"
APP="${SDK%/}/bin/ConnectIQ.app"

live=$(ps -axo pid,args | grep -E "bin/monkeydo|MonkeyDoDeux" | grep -v grep)
if [[ -n "$live" ]]; then
  echo "Not restarting: an app is running in the simulator (wait for it to finish):" >&2
  echo "$live" | cut -c1-200 >&2
  exit 1
fi

if pgrep -f "$PROCESS" >/dev/null; then
  osascript -e "tell application id \"$BUNDLE\" to quit" >/dev/null 2>&1
  for _ in $(seq 1 15); do pgrep -f "$PROCESS" >/dev/null || break; sleep 1; done
  if pgrep -f "$PROCESS" >/dev/null; then
    echo "Simulator didn't quit within 15 s: force-quitting it"
    pkill -f "$PROCESS"
    for _ in $(seq 1 10); do pgrep -f "$PROCESS" >/dev/null || break; sleep 1; done
  fi
  if pgrep -f "$PROCESS" >/dev/null; then
    echo "Simulator is still running after a force-quit" >&2
    exit 2
  fi
fi

open -g "$APP"
for _ in $(seq 1 30); do pgrep -f "$PROCESS" >/dev/null && break; sleep 1; done
if ! pgrep -f "$PROCESS" >/dev/null; then
  echo "Simulator didn't start from $APP" >&2
  exit 3
fi
sleep 8  # monkeydo can't connect until the simulator has finished starting up
echo "Simulator restarted (pid $(pgrep -f "$PROCESS" | head -1))"

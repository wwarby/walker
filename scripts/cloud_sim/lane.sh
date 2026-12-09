#!/bin/bash
# One simulator "lane": runs a .prg in its own Connect IQ simulator and prints monkeydo's output.
#
#   unshare --pid --fork --net --mount --mount-proc --kill-child bash lane.sh <prg> <device> [monkeydo args...]
#
# run_tests.py starts it that way, so every lane has its own network (the simulator always listens on port
# 1234, so two in one network collide), its own /tmp and home (so its own X display :0, simulator settings and
# simulator state in /tmp/com.garmin.connectiq, never stale from an earlier run) and its own process tree: when
# the lane ends or is killed, the kernel kills everything in it, Xvfb, the simulator and monkeydo's java included.
set -u
PRG="$1"; DEVICE="$2"; shift 2
CIQ_HOME="${CIQ_HOME:-/root/ciq}"
SDK="${CIQ_SDK:?Set CIQ_SDK (source /root/ciq/env.sh)}"

ip link set lo up
mount -t tmpfs -o size=2g tmpfs /tmp

# A home of its own too: the simulator writes its settings (simulator.ini) and GTK caches there, and lanes
# starting at the same moment otherwise trip over each other's. Devices, fonts and the SDK choice are shared.
GARMIN="$HOME/.Garmin/ConnectIQ"
mkdir -p /tmp/home/.Garmin/ConnectIQ
for item in Devices Fonts current-sdk.cfg; do ln -s "$GARMIN/$item" "/tmp/home/.Garmin/ConnectIQ/$item"; done
export HOME=/tmp/home

Xvfb :0 -screen 0 1280x1024x24 -nolisten tcp >/tmp/xvfb.log 2>&1 &
for _ in $(seq 50); do [ -S /tmp/.X11-unix/X0 ] && break; sleep 0.1; done
export DISPLAY=:0

# The simulator links webkit2gtk-4.0, which Ubuntu 24.04 no longer has: setup.sh unpacks 22.04's copy here
LIBS="$CIQ_HOME/libroot/usr/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
listening() { awk 'NR > 1 && $4 == "0A" && $2 ~ /:04D2$/ { found = 1 } END { exit !found }' /proc/net/tcp; }

# Ready when it listens on port 1234 (04D2). Under load (several lanes building and starting at once) it can
# stall before it opens the port, so give it time, and start it again if it dies or never gets there
ready=0
for attempt in 1 2 3; do
  LD_LIBRARY_PATH="$LIBS" "$SDK/bin/simulator" >/tmp/simulator.log 2>&1 &
  sim=$!
  for _ in $(seq 240); do
    listening && { ready=1; break; }
    kill -0 "$sim" 2>/dev/null || break
    sleep 0.5
  done
  [ "$ready" = 1 ] && break
  echo "LANE: simulator attempt $attempt didn't start ($(kill -0 "$sim" 2>/dev/null && echo stalled || echo exited))"
  tail -5 /tmp/simulator.log
  kill -9 "$sim" 2>/dev/null; wait "$sim" 2>/dev/null
  rm -rf /tmp/com.garmin.connectiq
done
if [ "$ready" != 1 ]; then echo "LANE ERROR: the simulator did not start"; exit 3; fi
sleep 1

"$SDK/bin/monkeydo" "$PRG" "$DEVICE" "$@"
echo "LANE EXIT $?"

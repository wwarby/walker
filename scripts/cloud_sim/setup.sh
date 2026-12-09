#!/bin/bash
# Sets up a Linux cloud container (Ubuntu 22.04 or 24.04, as root) to build Walker and run its unit tests in
# Connect IQ simulators. Safe to run again: each step is skipped when it's already done.
#
#   bash scripts/cloud_sim/setup.sh && source /root/ciq/env.sh
#
# Ported from Walker Pro's runner, and shares its set-up: a container that has run either one is ready for both.
# What it does, all under $CIQ_HOME (default /root/ciq):
# - apt packages: Xvfb, iproute2 and the simulator's GTK libraries
# - webkit2gtk-4.0 (Ubuntu 24.04 dropped it): 22.04's packages unpacked into libroot/, never installed system-wide
# - the Linux Connect IQ SDK ($CIQ_SDK_VERSION, default 9.3.0) from Garmin's public download list
# - Garmin's device and font files, from the latest release of the private wwarby/garmin-sim-devices repo
#   ($CIQ_DEVICES_REPO; $CIQ_DEVICES_TAG pins a release). They need the SDK Manager's sign-in, so the Mac publishes
#   them, and they are Garmin's files: never upload them to this public repo. Needs `gh` with access to that repo.
# - a throwaway developer key (test_key.der) for test builds: the real signing key never leaves the Mac
# - env.sh, which sets CIQ_SDK and CIQ_KEY
set -euo pipefail

CIQ_HOME="${CIQ_HOME:-/root/ciq}"
SDK_VERSION="${CIQ_SDK_VERSION:-9.3.0}"
DEVICES_REPO="${CIQ_DEVICES_REPO:-wwarby/garmin-sim-devices}"
DEVICES_TAG="${CIQ_DEVICES_TAG:-}"
GARMIN="$HOME/.Garmin/ConnectIQ"
export DEBIAN_FRONTEND=noninteractive
mkdir -p "$CIQ_HOME"

say() { echo "== $*"; }

# 1. System packages
say "apt packages"
packages=(xvfb iproute2 util-linux curl unzip openssl libsecret-1-0 libsoup2.4-1 libenchant-2-2
  libgstreamer-gl1.0-0 libmanette-0.2-0 libwayland-server0 libwoff1 libgstreamer-plugins-base1.0-0 libhyphen0
  libxslt1.1 liblcms2-2 libnotify4 libopenjp2-7)
. /etc/os-release
if [ "${VERSION_CODENAME:-}" = noble ]; then packages+=(libgtk-3-0t64); else packages+=(libgtk-3-0); fi
command -v java >/dev/null || packages+=(openjdk-17-jre-headless)
missing=()
for p in "${packages[@]}"; do dpkg -s "$p" >/dev/null 2>&1 || missing+=("$p"); done
if [ ${#missing[@]} -gt 0 ]; then
  apt-get update -qq
  apt-get install -y -qq "${missing[@]}" >/dev/null
fi

# 2. webkit2gtk-4.0 and its ICU from Ubuntu 22.04, unpacked privately (lane.sh points LD_LIBRARY_PATH at it)
LIBROOT="$CIQ_HOME/libroot"
if [ ! -e "$LIBROOT/usr/lib/x86_64-linux-gnu/libwebkit2gtk-4.0.so.37" ]; then
  say "webkit2gtk-4.0 from Ubuntu 22.04"
  if [ "${VERSION_CODENAME:-}" = jammy ]; then
    apt-get install -y -qq libwebkit2gtk-4.0-37 >/dev/null
  else
    J="$(mktemp -d -t walker-jammy-XXXX)"
    mkdir -p "$J/lists/partial" "$J/cache/archives/partial"
    cat >"$J/sources.list" <<'EOF'
deb http://archive.ubuntu.com/ubuntu jammy main universe
deb http://archive.ubuntu.com/ubuntu jammy-updates main universe
deb http://security.ubuntu.com/ubuntu jammy-security main universe
EOF
    apt_j=(apt-get -qq -o "Dir::Etc::SourceList=$J/sources.list" -o Dir::Etc::SourceParts=/dev/null
      -o "Dir::State::Lists=$J/lists" -o "Dir::Cache=$J/cache" -o APT::Sandbox::User=root)
    "${apt_j[@]}" update
    (cd "$J" && "${apt_j[@]}" download libwebkit2gtk-4.0-37 libjavascriptcoregtk-4.0-18 libicu70)
    for deb in "$J"/*.deb; do dpkg -x "$deb" "$LIBROOT"; done
    rm -rf "$J"
  fi
fi
# WebKit starts its helper processes from this fixed path
if [ "${VERSION_CODENAME:-}" != jammy ] && [ ! -e /usr/lib/x86_64-linux-gnu/webkit2gtk-4.0 ]; then
  ln -s "$LIBROOT/usr/lib/x86_64-linux-gnu/webkit2gtk-4.0" /usr/lib/x86_64-linux-gnu/webkit2gtk-4.0
fi

# 3. The SDK
SDK="$CIQ_HOME/sdk-$SDK_VERSION"
if [ ! -x "$SDK/bin/monkeydo" ]; then
  say "Connect IQ SDK $SDK_VERSION"
  zip="$(curl -fsS https://developer.garmin.com/downloads/connect-iq/sdks/sdks.json |
    python3 -c "import json,sys; print(next(s['linux'] for s in json.load(sys.stdin) if s['version'] == '$SDK_VERSION'))")"
  curl -fsS -o "$CIQ_HOME/sdk.zip" "https://developer.garmin.com/downloads/connect-iq/sdks/$zip"
  rm -rf "$SDK.part" && mkdir -p "$SDK.part" && unzip -q "$CIQ_HOME/sdk.zip" -d "$SDK.part"
  rm "$CIQ_HOME/sdk.zip" && mv "$SDK.part" "$SDK"
fi
mkdir -p "$GARMIN"
echo "$SDK" >"$GARMIN/current-sdk.cfg"

# 4. Device and font files from the devices repo's release (re-downloaded when the Mac publishes a newer one).
#    REST only (`gh api`): `gh release` does not work in cloud containers
say "device files"
if [ -n "$DEVICES_TAG" ]; then release="tags/$DEVICES_TAG"; else release=latest; fi
assets="$(gh api "repos/$DEVICES_REPO/releases/$release" \
  --jq '.assets[] | select(.name | startswith("ciq-devices.tar.gz")) | "\(.id) \(.name) \(.updated_at)"' | sort -k2)" || true
if [ -z "$assets" ]; then
  echo "No device files in $DEVICES_REPO ($release): run publish.sh in that repo, on the Mac"; exit 1
fi
if [ "$(cat "$GARMIN/.devices-stamp" 2>/dev/null)" != "$assets" ] || [ ! -d "$GARMIN/Devices" ]; then
  D="$(mktemp -d -t walker-devices-XXXX)"
  while read -r id name _; do
    gh api -H "Accept: application/octet-stream" "repos/$DEVICES_REPO/releases/assets/$id" >"$D/$name"
  done <<<"$assets"
  rm -rf "$GARMIN/Devices" "$GARMIN/Fonts"
  cat "$D"/ciq-devices.tar.gz* | tar xzf - -C "$GARMIN" 2>/dev/null
  # The Mac's folders hold links to themselves (Devices/Devices), which point nowhere here
  rm -f "$GARMIN/Devices/Devices" "$GARMIN/Fonts/Fonts"
  # and macOS's "._" metadata files, which the compiler tries to read as device files
  find "$GARMIN/Devices" "$GARMIN/Fonts" -name '._*' -delete
  rm -rf "$D"
  echo "$assets" >"$GARMIN/.devices-stamp"
fi
echo "   $(ls "$GARMIN/Devices" | wc -l) devices"

# 5. A throwaway key for test builds
KEY="$CIQ_HOME/test_key.der"
if [ ! -s "$KEY" ]; then
  say "throwaway developer key"
  openssl genrsa -out "$CIQ_HOME/test_key.pem" 4096 2>/dev/null
  openssl pkcs8 -topk8 -inform PEM -outform DER -in "$CIQ_HOME/test_key.pem" -out "$KEY" -nocrypt
  rm "$CIQ_HOME/test_key.pem"
fi

cat >"$CIQ_HOME/env.sh" <<EOF
export CIQ_HOME="$CIQ_HOME"
export CIQ_SDK="$SDK"
export CIQ_KEY="$KEY"
EOF
say "ready: source $CIQ_HOME/env.sh, then python3 scripts/cloud_sim/run_tests.py <devices>"

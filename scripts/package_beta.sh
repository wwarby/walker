#!/usr/bin/env bash
# Exports bin/walker-beta.iq for the private "Walker BETA" listing: every watch, under the beta's own app id and name
# (app-uuids.txt). Uploads nothing, and never goes to the public listing. The .…-beta files it writes are git-ignored.
set -euo pipefail
RELEASE_ID=2a2fa5b83ffa4f499ba73d57e4ed09b0
BETA_ID=749ffb4df26e460fae75f2e7682b4cb8

cd "$(dirname "$0")/.."
SDK="$(cat "$HOME/Library/Application Support/Garmin/ConnectIQ/current-sdk.cfg")"
export PATH="${SDK%/}/bin:/opt/homebrew/opt/openjdk@17/bin:$PATH"
mkdir -p bin/beta-resources
echo '<strings><string id="betaAppName">Walker BETA</string></strings>' > bin/beta-resources/strings.xml
sed -e "s/id=\"$RELEASE_ID\"/id=\"$BETA_ID\"/" -e 's/@Strings.appName/@Strings.betaAppName/' manifest.xml > .manifest-beta.xml
grep -q "id=\"$BETA_ID\"" .manifest-beta.xml || { echo "the beta's app id didn't go in" >&2; exit 1; }
{
  sed 's/^project.manifest = manifest.xml/project.manifest = .manifest-beta.xml/' monkey.jungle
  echo
  echo 'base.resourcePath = $(base.resourcePath);bin/beta-resources'
} > .monkey-beta.jungle
monkeyc -e -r -f .monkey-beta.jungle -y "$HOME/ConnectIQ/developer_key.der" -o bin/walker-beta.iq

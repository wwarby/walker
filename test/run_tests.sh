#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SDK_BIN="$(cat "$HOME/Library/Application Support/Garmin/ConnectIQ/current-sdk.cfg")bin"
DEV_KEY="${GARMIN_DEV_KEY:-/Users/wwarby/ConnectIQ/developer_key.der}"
export PATH="$SDK_BIN:/opt/homebrew/opt/openjdk@17/bin:$PATH"

run_ciq_tests() {
  local device="$1"
  local prg="/tmp/walker_tests_${device}.prg"
  local out_file="/tmp/walker_tests_${device}.out"

  monkeyc -d "$device" -f "$REPO_ROOT/monkey.jungle" -y "$DEV_KEY" -o "$prg" --unit-test
  # Garmin SDK monkeydo -t can exit with status 1 even when all tests pass; verify summary line explicitly.
  set +e
  monkeydo "$prg" "$device" -t | tee "$out_file"
  set -e
  if ! grep -qE "^PASSED \(passed=[1-9][0-9]*, failed=0, errors=0\)$" "$out_file"; then
    echo "ERROR: Monkey C unit tests failed on $device!" >&2
    exit 1
  fi
}

echo "=== 1. Project Integrity Tests (Python) ==="
python3 "$REPO_ROOT/test/test_project_integrity.py"

echo ""
echo "=== 2. Monkey C Unit Tests (fenix9pro47mm — AMOLED / 64-colour) ==="
run_ciq_tests fenix9pro47mm

echo ""
echo "=== 3. Monkey C Unit Tests (fr55 — low-memory / 8-colour palette) ==="
run_ciq_tests fr55

echo ""
echo "All Walker tests PASSED!"

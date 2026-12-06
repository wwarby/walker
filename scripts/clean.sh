#!/usr/bin/env bash
# Reclaim disk space from Walker build and test output.
#
# Dry run by default: lists what it would delete and how much space that frees.
# Pass --apply to delete. Everything it deletes is rebuilt by monkeyc, by
# test/run_tests.sh or by the Connect IQ simulator. It never touches tracked
# files, the release package, scratch/, SDKs or device files: those are listed
# under "Left alone" so you can decide yourself.
set -euo pipefail

usage() {
  cat <<'USAGE'
Usage: scripts/clean.sh [--apply] [--verbose]

  (no flag)  Dry run: show what would be deleted and the space it would free.
  --apply    Delete the listed items.
  --verbose  List every item, not just a total for each group.
USAGE
}

APPLY=0
VERBOSE=0
for arg in "$@"; do
  case "$arg" in
    --apply) APPLY=1 ;;
    --verbose) VERBOSE=1 ;;
    -h|--help) usage; exit 0 ;;
    *) usage >&2; exit 2 ;;
  esac
done

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_ROOT"

# The simulator keeps its virtual watch in the per-user temp folder.
USER_TMP="$(getconf DARWIN_USER_TEMP_DIR 2>/dev/null || true)"
USER_TMP="${USER_TMP:-${TMPDIR:-/tmp/}}"
SIM_DEBUG="${USER_TMP%/}/com.garmin.connectiq/GARMIN/Debug"
CIQ_HOME="$HOME/Library/Application Support/Garmin/ConnectIQ"

TOTAL_KB=0
COUNT=0
GROUP_KB=0
GROUP_COUNT=0
SKIPPED=()

size_kb() { du -sk "$1" 2>/dev/null | awk '{print $1}'; }

human() {
  awk -v kb="$1" 'BEGIN {
    if (kb >= 1048576) printf "%.1fG", kb / 1048576
    else if (kb >= 1024) printf "%.1fM", kb / 1024
    else printf "%dK", kb
  }'
}

# Refuse anything inside the repo that git tracks.
is_tracked() {
  case "$1" in
    "$REPO_ROOT"/*) [ -n "$(git ls-files -- "${1#"$REPO_ROOT"/}" | head -n 1)" ] ;;
    *) return 1 ;;
  esac
}

remove() {
  local path="$1" reason="$2" kb
  [ -e "$path" ] || return 0
  if is_tracked "$path"; then
    SKIPPED+=("$path (tracked by git)")
    return 0
  fi
  kb="$(size_kb "$path")"
  TOTAL_KB=$((TOTAL_KB + kb))
  COUNT=$((COUNT + 1))
  GROUP_KB=$((GROUP_KB + kb))
  GROUP_COUNT=$((GROUP_COUNT + 1))
  if [ "$APPLY" -eq 1 ]; then
    rm -rf -- "$path"
  fi
  if [ "$VERBOSE" -eq 1 ]; then
    printf '    %7s  %s  (%s)\n' "$(human "$kb")" "$path" "$reason"
  fi
}

# A group of deletions: start_group prints its heading, end_group its total.
start_group() { GROUP_KB=0; GROUP_COUNT=0; echo "$1"; }
end_group() {
  local verb="would delete"
  [ "$APPLY" -eq 1 ] && verb="deleted"
  if [ "$GROUP_COUNT" -eq 0 ]; then
    echo "  nothing to delete"
  else
    printf '  %s %s in %d items\n' "$verb" "$(human "$GROUP_KB")" "$GROUP_COUNT"
  fi
}

note() {
  local path="$1" reason="$2"
  [ -e "$path" ] || return 0
  printf '  %7s  %s  (%s)\n' "$(human "$(size_kb "$path")")" "$path" "$reason"
}

if [ "$APPLY" -eq 1 ]; then
  echo "Walker clean: deleting"
else
  echo "Walker clean: dry run (nothing is deleted; pass --apply to delete)"
fi
echo

shopt -s nullglob

start_group "Build output in bin/ (rebuilt by monkeyc):"
for item in bin/*; do
  case "$(basename "$item")" in
    walker.iq|store_upload.json) continue ;;  # release package and Store text: see "Left alone"
  esac
  remove "$REPO_ROOT/$item" "build output"
done
end_group

echo
start_group "Unit test builds in /tmp (rebuilt by test/run_tests.sh):"
if pgrep -f "test/run_tests.sh" >/dev/null 2>&1; then
  SKIPPED+=("/tmp/walker_tests_* (tests are running)")
else
  for item in /tmp/walker_tests_*; do
    remove "$item" "unit test build"
  done
fi
end_group

echo
start_group "Walker debug symbols in the simulator (copied again on the next run):"
# WALKER-* only: WALKERPRO-* and other apps' files belong to other projects.
sim_files=("$SIM_DEBUG"/WALKER-*.PRG.DEBUG.XML)
if [ "${#sim_files[@]}" -gt 0 ]; then
  if pgrep -f "ConnectIQ.app/Contents/MacOS/simulator" >/dev/null 2>&1; then
    sim_kb="$(du -ck "${sim_files[@]}" | tail -n 1 | awk '{print $1}')"
    SKIPPED+=("$SIM_DEBUG/WALKER-*: $(human "$sim_kb") in ${#sim_files[@]} files (the simulator is running; quit it and run again)")
  else
    for item in "${sim_files[@]}"; do
      remove "$item" "simulator debug copy"
    done
  fi
fi
end_group

shopt -u nullglob

echo
echo "Left alone (delete by hand only if you are sure):"
note "$REPO_ROOT/bin/walker.iq" "release package; the release process uploads it"
note "$REPO_ROOT/bin/store_upload.json" "Store listing text"
note "$REPO_ROOT/scratch" "working scripts, one of them tracked"
for f in "$REPO_ROOT"/*crashes.json; do
  note "$f" "downloaded crash reports"
done
if [ -d "$CIQ_HOME/Sdks" ] && [ -f "$CIQ_HOME/current-sdk.cfg" ]; then
  current="$(cat "$CIQ_HOME/current-sdk.cfg")"
  for sdk in "$CIQ_HOME"/Sdks/*/; do
    [ "${sdk%/}" = "${current%/}" ] && continue
    note "${sdk%/}" "older Connect IQ SDK, shared with other Garmin projects"
  done
fi
note "$CIQ_HOME/Devices" "device files, shared with other Garmin projects"
note "$REPO_ROOT/.git" "git history; 'git gc' may shrink it"

if [ "${#SKIPPED[@]}" -gt 0 ]; then
  echo
  echo "Skipped:"
  for s in "${SKIPPED[@]}"; do echo "  $s"; done
fi

echo
if [ "$APPLY" -eq 1 ]; then
  echo "Freed $(human "$TOTAL_KB") from $COUNT items."
else
  echo "Would free $(human "$TOTAL_KB") from $COUNT items. Run scripts/clean.sh --apply to delete them."
fi

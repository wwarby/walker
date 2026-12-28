#!/usr/bin/env bash
# Reclaim disk space from Walker's own build and test output.
#
# Dry run by default: lists each item with its size and deletes nothing.
# --apply deletes the items under "Will delete". Everything there is rebuilt by
# monkeyc, test/run_tests.sh or the Connect IQ simulator. The newest release
# package and the newest device build are kept.
#
# Every path below is Walker's own: this repo (_site, bin/site-tests/ and
# test/site/node_modules/ are written by test/site.sh, bin/cloud-sim/ by
# scripts/cloud_sim/run_tests.py in cloud containers), /tmp/walker_tests_* (written by
# test/run_tests.sh) and WALKER-* files in the shared simulator folder (never
# WALKERPRO-* or other apps' files). Tracked files are never deleted.
#
# Also Walker's own Claude temp folders, ~/claude-tmp/walker-* (never walker-pro*
# or walker-apple*, which belong to those repos), and the same build output inside
# each worktree under .worktrees/ (never the worktree itself, whose scratch/ is
# only listed, as here). In worktrees and ~/claude-tmp, anything written to in the
# last hour, or a symlink, is left alone so another thread's work is never hit.
set -euo pipefail

usage() {
  cat <<'USAGE'
Usage: scripts/clean.sh [--apply] [--scratch]

  (no flag)  Dry run: list what would be deleted, with sizes.
  --apply    Delete the items listed under "Will delete".
  --scratch  Also delete untracked files in scratch/ (only with --apply).
             Check the list first: scratch/ can hold scripts that exist nowhere else.
USAGE
}

APPLY=0
SCRATCH=0
for arg in "$@"; do
  case "$arg" in
    --apply) APPLY=1 ;;
    --scratch) SCRATCH=1 ;;
    -h|--help) usage; exit 0 ;;
    *) usage >&2; exit 2 ;;
  esac
done

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd -P)"
cd "$REPO_ROOT"

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "clean.sh: $REPO_ROOT is not a readable git work tree; nothing deleted." >&2
  exit 1
fi

# Never follow a symlinked output folder out of the project.
for dir in bin scratch; do
  if [ -L "$dir" ]; then
    echo "clean.sh: $dir/ is a symlink; refusing to clean through it. Nothing deleted." >&2
    exit 1
  fi
done

USER_TMP="$(getconf DARWIN_USER_TEMP_DIR 2>/dev/null || true)"
USER_TMP="${USER_TMP:-${TMPDIR:-/tmp/}}"
SIM_DEBUG="${USER_TMP%/}/com.garmin.connectiq/GARMIN/Debug"
CIQ_HOME="$HOME/Library/Application Support/Garmin/ConnectIQ"
CLAUDE_TMP="$HOME/claude-tmp"
DISK="/System/Volumes/Data"
[ -d "$DISK" ] || DISK="/"

TOTAL_KB=0
COUNT=0
SKIPPED=()

size_kb() { du -sk "$1" 2>/dev/null | awk '{print $1}'; }
free_space() { df -h "$DISK" | awk 'NR==2 {print $4}'; }

human() {
  awk -v kb="$1" 'BEGIN {
    if (kb >= 1048576) printf "%.1fG", kb / 1048576
    else if (kb >= 1024) printf "%.1fM", kb / 1024
    else printf "%dK", kb
  }'
}

# True if git tracks the path or anything under it. Stops the whole run if git
# can't answer, so a failed lookup is never taken as "untracked".
is_tracked() {
  local out rel wt
  case "$1" in
    "$REPO_ROOT"/.worktrees/*/*)
      # Another worktree: ask its own git
      rel="${1#"$REPO_ROOT"/.worktrees/*/}"; wt="${1%/"$rel"}"
      if ! out="$(git -C "$wt" ls-files -- "$rel")"; then
        echo "clean.sh: git ls-files failed for $1; stopping without deleting anything else." >&2
        exit 1
      fi
      [ -n "$out" ]
      ;;
    "$REPO_ROOT"/*)
      if ! out="$(git ls-files -- "${1#"$REPO_ROOT"/}")"; then
        echo "clean.sh: git ls-files failed for $1; stopping without deleting anything else." >&2
        exit 1
      fi
      [ -n "$out" ]
      ;;
    *) return 1 ;;
  esac
}

# Delete (or with a dry run, list) one Walker-owned path.
remove() {
  local path="$1" kb
  [ -e "$path" ] || return 0
  case "$path" in
    "$REPO_ROOT"/.worktrees/*/*|"$CLAUDE_TMP"/*)
      if [ -L "$path" ] || via_symlink "$path" || recent "$path"; then
        SKIPPED+=("${path#"$REPO_ROOT"/} (written to in the last hour or a symlink)")
        return 0
      fi
      ;;
  esac
  if is_tracked "$path"; then
    SKIPPED+=("$path (tracked by git)")
    return 0
  fi
  kb="$(size_kb "$path")"
  TOTAL_KB=$((TOTAL_KB + kb))
  COUNT=$((COUNT + 1))
  printf '    %7s  %s\n' "$(human "$kb")" "${path#"$REPO_ROOT"/}"
  if [ "$APPLY" -eq 1 ]; then
    rm -rf -- "$path"
  fi
}

note() {
  local path="$1" why="$2"
  [ -e "$path" ] || return 0
  printf '    %7s  %s  (%s)\n' "$(human "$(size_kb "$path")")" "${path#"$REPO_ROOT"/}" "$why"
}

running() { pgrep -f "$1" >/dev/null 2>&1; }

# Written to in the last hour: another thread may be using it.
recent() { [ -n "$(find "$1" -mmin -60 -print 2>/dev/null | head -n 1)" ]; }

# True if any folder between the repo (or $HOME) and the path is a symlink, which could lead outside it.
via_symlink() {
  local d
  d="$(dirname "$1")"
  while [ "$d" != "$REPO_ROOT" ] && [ "$d" != "$HOME" ] && [ "$d" != "/" ] && [ "$d" != "." ]; do
    [ -L "$d" ] && return 0
    d="$(dirname "$d")"
  done
  return 1
}

# Worktrees registered with this repository (an unrelated checkout under .worktrees/ is not one).
REGISTERED_WORKTREES="$(git worktree list --porcelain | sed -n 's/^worktree //p')"

FREE_BEFORE="$(free_space)"
if [ "$APPLY" -eq 1 ]; then
  echo "Walker clean: deleting. Free on $DISK: $FREE_BEFORE"
else
  echo "Walker clean: dry run, nothing is deleted. Free on $DISK: $FREE_BEFORE"
fi

echo
echo "Biggest folders in the project:"
du -sk "$REPO_ROOT"/* "$REPO_ROOT"/.git 2>/dev/null | sort -rn | head -n 6 | while read -r kb path; do
  printf '    %7s  %s\n' "$(human "$kb")" "${path#"$REPO_ROOT"/}"
done

# A Walker build or test run: a Connect IQ tool or run_tests.sh, however it was
# started, whose arguments name Walker's paths or whose working folder is this
# repo. Other Garmin projects (walker-pro, pacemaker, ...) don't count.
walker_build_running() {
  local pid cmd cwd
  for pid in $(pgrep -f 'monkeybrains|monkeyc|monkeydo|run_tests\.(sh|py)' 2>/dev/null); do
    [ "$pid" = "$$" ] && continue
    cmd="$(ps -o command= -p "$pid" 2>/dev/null || true)"
    [ -n "$cmd" ] || continue
    if printf '%s\n' "$cmd" | grep -vE 'walker-pro|walkerpro' \
        | grep -qE "$REPO_ROOT/|bin/walker[-.]|walker_tests_"; then
      return 0
    fi
    cwd="$(lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p' | sed -n 1p)"
    # Linux cloud containers may have no lsof
    [ -n "$cwd" ] || cwd="$(readlink "/proc/$pid/cwd" 2>/dev/null || true)"
    case "$cwd" in
      "$REPO_ROOT"|"$REPO_ROOT"/*) return 0 ;;
    esac
  done
  return 1
}

BUILD_RUNNING=0
if walker_build_running; then
  BUILD_RUNNING=1
  SKIPPED+=("bin/, bin/cloud-sim/ and /tmp/walker_tests_* (a Walker build or test run is in progress)")
fi

shopt -s nullglob

echo
echo "Will delete:"
if [ "$BUILD_RUNNING" -eq 0 ]; then
  # Keep the newest device build and its sidecar files; the release package is kept below.
  KEEP=""
  # With nullglob, no match gives an empty array; never call ls with no arguments.
  prgs=(bin/*.prg)
  if [ "${#prgs[@]}" -gt 0 ]; then
    newest="$(ls -t -- "${prgs[@]}" | sed -n 1p)"
    KEEP="${newest%.prg}"
  fi
  kept=""
  [ -n "$KEEP" ] && kept="$KEEP.prg"
  [ -e bin/walker.iq ] && kept="${kept:+$kept and }bin/walker.iq"
  echo "  Build output in bin/ (rebuilt by monkeyc; keeping ${kept:-nothing}):"
  for item in bin/*.prg bin/*.prg.debug.xml bin/*-settings.json bin/*-fit_contributions.json; do
    if [ -n "$KEEP" ]; then
      case "$item" in
        "$KEEP.prg"|"$KEEP.prg.debug.xml"|"$KEEP-settings.json"|"$KEEP-fit_contributions.json") continue ;;
      esac
    fi
    remove "$REPO_ROOT/$item"
  done
  for dir in gen mir internal-mir external-mir; do
    remove "$REPO_ROOT/bin/$dir"
  done
  echo "  Cloud simulator test builds and logs (rebuilt by scripts/cloud_sim/run_tests.py):"
  remove "$REPO_ROOT/bin/cloud-sim"

  echo "  Unit test builds (rebuilt on every test run):"
  for item in /tmp/walker_tests_*; do
    remove "$item"
  done
fi

echo "  Website build, test output and test tools (rebuilt by test/site.sh):"
for item in _site .jekyll-cache bin/site-tests test/site/node_modules; do
  remove "$REPO_ROOT/$item"
done

echo "  Walker debug copies in the Connect IQ simulator (copied again on the next run):"
sim_files=("$SIM_DEBUG"/WALKER-*.PRG.DEBUG.XML)
if [ "${#sim_files[@]}" -gt 0 ]; then
  if running "ConnectIQ.app/Contents/MacOS/simulator"; then
    sim_kb="$(du -ck "${sim_files[@]}" | tail -n 1 | awk '{print $1}')"
    SKIPPED+=("$SIM_DEBUG/WALKER-*: $(human "$sim_kb") in ${#sim_files[@]} files (the simulator is running)")
  else
    for item in "${sim_files[@]}"; do
      remove "$item"
    done
  fi
fi

# Worktrees should build into their own bin/ only briefly; none of it is kept.
WORKTREES=()
for wt in "$REPO_ROOT"/.worktrees/*/; do
  [ ! -L "$REPO_ROOT/.worktrees" ] || { SKIPPED+=(".worktrees (a symlink; its contents are left alone)"); break; }
  wt="${wt%/}"
  [ -e "$wt/.git" ] && [ ! -L "$wt" ] && [ ! -L "$wt/bin" ] || continue
  printf '%s\n' "$REGISTERED_WORKTREES" | grep -Fqx -- "$(cd "$wt" && pwd -P)" || continue
  WORKTREES+=("$wt")
done
if [ "${#WORKTREES[@]}" -gt 0 ]; then
  echo "  Build and test output in other worktrees (the worktrees themselves are never deleted):"
  for wt in "${WORKTREES[@]}"; do
    if [ "$BUILD_RUNNING" -eq 0 ]; then
      for item in "$wt"/bin/*.prg "$wt"/bin/*.prg.debug.xml "$wt"/bin/*-settings.json "$wt"/bin/*-fit_contributions.json \
          "$wt"/bin/gen "$wt"/bin/mir "$wt"/bin/internal-mir "$wt"/bin/external-mir "$wt"/bin/cloud-sim; do
        remove "$item"
      done
    fi
    for item in _site .jekyll-cache bin/site-tests test/site/node_modules; do
      remove "$wt/$item"
    done
  done
fi

echo "  Walker's Claude temp folders in ~/claude-tmp:"
for item in "$CLAUDE_TMP"/walker-*; do
  case "${item##*/}" in walker-pro*|walker-apple*) continue ;; esac   # other repos'
  remove "$item"
done

echo
if [ "$SCRATCH" -eq 1 ]; then
  echo "  Untracked files in scratch/ (--scratch):"
else
  echo "Needs your call: untracked files in scratch/ (delete with --apply --scratch):"
fi
for item in scratch/* scratch/.[!.]*; do
  if is_tracked "$REPO_ROOT/$item"; then
    continue
  fi
  if [ "$SCRATCH" -eq 1 ]; then
    remove "$REPO_ROOT/$item"
  else
    note "$REPO_ROOT/$item" "untracked"
  fi
done
if [ "${#WORKTREES[@]}" -gt 0 ]; then
  echo
  echo "Needs your call: other worktrees (never deleted here; git worktree remove each once its task is done):"
  for wt in "${WORKTREES[@]}"; do
    note "$wt" "worktree on $(git -C "$wt" branch --show-current 2>/dev/null || true)"
    for item in "$wt"/scratch/* "$wt"/scratch/.[!.]*; do
      is_tracked "$item" && continue
      if [ "$SCRATCH" -eq 1 ]; then remove "$item"; else note "$item" "untracked, in the worktree's scratch/"; fi
    done
  done
fi

shopt -u nullglob

echo
echo "Left alone (not certain to be regenerable, or shared with other projects):"
note "$REPO_ROOT/bin/walker.iq" "newest release package"
if [ -n "${KEEP:-}" ]; then
  note "$REPO_ROOT/$KEEP.prg" "newest device build"
fi
note "$REPO_ROOT/bin/store" "Store screenshots"
note "$REPO_ROOT/bin/store_upload.json" "Store listing text"
for f in "$REPO_ROOT"/*crashes.json; do
  note "$f" "downloaded crash reports"
done
if [ -d "$CIQ_HOME/Sdks" ] && [ -f "$CIQ_HOME/current-sdk.cfg" ]; then
  current="$(cat "$CIQ_HOME/current-sdk.cfg")"
  for sdk in "$CIQ_HOME"/Sdks/*/; do
    [ "${sdk%/}" = "${current%/}" ] && continue
    note "${sdk%/}" "older Connect IQ SDK, shared by all Garmin projects"
  done
fi
note "$CIQ_HOME/Devices" "Connect IQ device files, shared by all Garmin projects"

echo
echo "Simulators:"
if running "ConnectIQ.app/Contents/MacOS/simulator"; then
  echo "    The Connect IQ simulator is running. It is shared by all Garmin projects: quit it if Walker work started it."
else
  echo "    The Connect IQ simulator is not running."
fi
if command -v xcrun >/dev/null 2>&1; then
  walker_sims="$(xcrun simctl list devices 2>/dev/null | grep -E '^[[:space:]]+Walker ' || true)"
  if [ -n "$walker_sims" ]; then
    echo "    Xcode simulators named \"Walker ...\" (delete by UDID with xcrun simctl delete, after checking):"
    echo "$walker_sims" | sed 's/^[[:space:]]*/      /'
  else
    echo "    No Xcode simulators named \"Walker ...\"."
  fi
fi

if [ "${#SKIPPED[@]}" -gt 0 ]; then
  echo
  echo "Skipped:"
  for s in "${SKIPPED[@]}"; do echo "    $s"; done
fi

echo
if [ "$APPLY" -eq 1 ]; then
  echo "Freed $(human "$TOTAL_KB") from $COUNT items. Free on $DISK: $(free_space) (was $FREE_BEFORE)."
else
  echo "Would free $(human "$TOTAL_KB") from $COUNT items. Free on $DISK: $FREE_BEFORE."
  echo "Run scripts/clean.sh --apply to delete them."
fi

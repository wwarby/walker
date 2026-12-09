# Unit tests in cloud simulators

Runs Walker's Monkey C unit tests (`test/WalkerTests.mc`) in Connect IQ simulators inside a Linux cloud
container (Claude Code on the web), so they don't need the Mac. It is the cloud counterpart of
`test/run_tests.sh`, ported from Walker Pro's runner: each watch gets its own lane, with a private network,
`/tmp`, home folder and process tree (Linux namespaces), so every lane has its own Xvfb display, its own
simulator on the usual port 1234 and fresh simulator state.

## Run

```sh
bash scripts/cloud_sim/setup.sh          # once per container
source /root/ciq/env.sh
python3 scripts/cloud_sim/run_tests.py venu3 fenix6pro          # a newer watch and an older 32 KB one
python3 scripts/cloud_sim/run_tests.py fenix9pro47mm fr55       # the pair test/run_tests.sh uses on the Mac
python3 scripts/cloud_sim/run_tests.py fr55 -t testFormatTimeAllBranches
```

It runs `test/test_project_integrity.py` first (`--skip-integrity` to skip), then builds each watch's test
`.prg` with the same `monkeyc` flags as `test/run_tests.sh` (in parallel, each in `bin/cloud-sim/<device>/`,
because parallel builds sharing one output folder crash the compiler), runs `monkeydo <prg> <device> -t` in each
lane and prints a summary. As on the Mac, the `PASSED (passed=N, failed=0, errors=0)` line decides the result,
because `monkeydo -t` can exit 1 when every test passed. It exits 1 if any watch failed. Full logs are in
`bin/cloud-sim/<device>.log`; `scripts/clean.sh --apply` removes `bin/cloud-sim/`. Options: `--jobs`
(simulators at once, default one per watch up to one per CPU), `--timeout` per watch, `--no-build`.

## Setup

`setup.sh` is safe to run again, and a container set up for Walker Pro's runner is already set up for this
one. It installs Xvfb and the simulator's libraries, unpacks Ubuntu 22.04's webkit2gtk-4.0 into
`/root/ciq/libroot` (24.04 dropped it), downloads the Linux SDK (`CIQ_SDK_VERSION`, default 9.3.0) from
Garmin's public list, and makes a throwaway developer key for test builds.

Garmin's device and font files need the SDK Manager's sign-in, so they come from the Mac: its `publish.sh`
uploads them as a release of the private `wwarby/garmin-sim-devices` repo, shared by every Garmin project.
`setup.sh` downloads the latest release with `gh api` (REST) and refetches it when a newer one appears; set
`CIQ_DEVICES_TAG` to pin a release. Those are Garmin's files: never upload them to this public repo. If a watch is
missing, download it in the Mac's SDK Manager and run `publish.sh` in that repo.

## Notes

- AMOLED watches with 454px screens (venu3) are the slowest; give them a few minutes.
- A simulator now and then exits as it starts when several lanes start at once; the lane starts it again (up to
  three tries) and says so in its log.
- Every lane ends with everything it started, so no stray java or simulator processes are left behind.
- Ctrl-C or SIGTERM kills every running build and lane and skips the watches still queued. A watch named twice runs once.
- The runner's own logic has unit tests that need no simulator: `python3 scripts/cloud_sim/test_run_tests.py`.

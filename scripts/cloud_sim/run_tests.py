#!/usr/bin/env python3
"""Builds Walker's unit tests and runs them on several watches at once, each in its own simulator.

    source /root/ciq/env.sh                                       # after scripts/cloud_sim/setup.sh
    python3 scripts/cloud_sim/run_tests.py venu3 fenix6pro        # a newer watch and an older 32 KB one
    python3 scripts/cloud_sim/run_tests.py fenix9pro47mm fr55     # the pair test/run_tests.sh uses on the Mac
    python3 scripts/cloud_sim/run_tests.py fr55 -t testFormatTimeAllBranches

Linux only (cloud containers, as root). The cloud counterpart of test/run_tests.sh: the project integrity checks
first, then each watch in a lane (lane.sh): a private network, /tmp and process tree with its own Xvfb and
simulator, so lanes never share the simulator's fixed port 1234 or its state, and nothing is left running when a
lane ends. Builds run in parallel too. Builds and logs go to bin/cloud-sim/ (git-ignored; scripts/clean.sh
removes it). Exits 1 if the integrity checks fail or any watch fails, crashes or times out.
"""
import argparse
import concurrent.futures
import os
import pathlib
import re
import signal
import subprocess
import sys
import threading
import time

ROOT = pathlib.Path(__file__).resolve().parents[2]
LANE = pathlib.Path(__file__).resolve().parent / "lane.sh"
LOGS = ROOT / "bin" / "cloud-sim"
print_lock = threading.Lock()
# Builds and lanes still running, so a cancelled run can kill them (each is its own session, out of reach of
# Ctrl-C)
children: set[subprocess.Popen] = set()
children_lock = threading.Lock()
stopping = threading.Event()


def say(text: str) -> None:
    with print_lock:
        print(text, flush=True)


def unique_devices(devices: list[str]) -> list[str]:
    """Each watch once: two runs of one watch would share its build folder and log"""
    return list(dict.fromkeys(devices))


def start(command: list[str], **popen_args) -> subprocess.Popen | None:
    """Starts a build or lane in its own session and registers it for stop_children(); None once cancelled.
    The check and the start happen under the lock, so a cancel can't miss a process that starts as it lands."""
    with children_lock:
        if stopping.is_set():
            return None
        process = subprocess.Popen(command, start_new_session=True, **popen_args)
        children.add(process)
        return process


def finished(process: subprocess.Popen) -> None:
    with children_lock:
        children.discard(process)


def stop_children() -> None:
    """Stops new work and kills every running build and lane (unshare --kill-child takes a lane's processes with
    it)"""
    stopping.set()
    with children_lock:
        running = list(children)
        children.clear()
    for process in running:
        try:
            os.killpg(process.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
        process.wait()


def test_prg(device: str) -> pathlib.Path:
    return LOGS / device / f"walker-tests-{device}.prg"


def build(sdk: pathlib.Path, key: str, device: str) -> tuple[pathlib.Path | None, str]:
    # Each watch builds in its own folder: the compiler keeps gen/ and *-mir/ beside the .prg, and parallel
    # builds sharing them crash the compiler ("A critical error has occurred")
    if stopping.is_set():
        return None, "cancelled"
    prg = test_prg(device)
    prg.parent.mkdir(parents=True, exist_ok=True)
    # The same flags as test/run_tests.sh
    command = [str(sdk / "bin" / "monkeyc"), "-d", device, "-f", str(ROOT / "monkey.jungle"), "-y", key,
               "-o", str(prg), "--unit-test"]
    process = start(command, cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors="replace")
    if process is None:
        return None, "cancelled"
    try:
        output, _ = process.communicate()
    finally:
        finished(process)
    if process.returncode != 0 or not prg.exists():
        return None, output.strip()
    return prg, ""


def verdict(output: str) -> tuple[str, str] | None:
    """Reads monkeydo -t's summary line, e.g. "PASSED (passed=21, failed=0, errors=0)". monkeydo can exit 1
    even when every test passes, so the summary decides, as in test/run_tests.sh. None if there is no summary."""
    summary = re.findall(r"^(PASSED|FAILED|ERROR)\s*\(passed=(\d+), failed=(\d+), errors=(\d+)\)", output, re.M)
    if not summary:
        return None
    result, passed, failed, errors = summary[-1]
    ok = result == "PASSED" and int(passed) > 0 and failed == errors == "0"
    return ("PASSED" if ok else "FAILED"), f"{passed} passed, {failed} failed, {errors} errors"


def run(prg: pathlib.Path, device: str, tests: list[str], timeout: int) -> tuple[str, str]:
    """Runs one watch's tests in a lane; returns (status, summary)"""
    log_path = LOGS / f"{device}.log"
    command = ["unshare", "--pid", "--fork", "--net", "--mount", "--mount-proc", "--kill-child",
               "bash", str(LANE), str(prg), device, "-t", *tests]
    if stopping.is_set():
        return "CANCELLED", ""
    started = time.time()
    with open(log_path, "w") as log:
        # Its own session, so a timeout can kill unshare, which takes the whole lane with it (--kill-child)
        process = start(command, stdout=log, stderr=subprocess.STDOUT)
        if process is None:
            return "CANCELLED", ""
        try:
            process.wait(timeout=timeout)
        except subprocess.TimeoutExpired:
            os.killpg(process.pid, signal.SIGKILL)
            process.wait()
            return "TIMED OUT", f"after {timeout} s (see {log_path.relative_to(ROOT)})"
        finally:
            finished(process)
    if stopping.is_set():
        return "CANCELLED", ""
    output = log_path.read_text(errors="replace")
    seconds = time.time() - started
    if "LANE ERROR" in output:
        return "ERROR", "the simulator did not start"
    result = verdict(output)
    if result is None:
        return "CRASHED", f"no test summary after {seconds:.0f} s (see {log_path.relative_to(ROOT)})"
    return result[0], f"{result[1]} in {seconds:.0f} s"


def failures(device: str) -> list[str]:
    """The failing tests' names from a lane's log"""
    output = (LOGS / f"{device}.log").read_text(errors="replace")
    return re.findall(r"^(\S+)\s*\.*\s*(?:FAIL|ERROR)\b", output, re.M)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("devices", nargs="+", help="device ids from manifest.xml, e.g. venu3 fenix6pro")
    parser.add_argument("-t", "--tests", nargs="*", default=[], help="only these tests (default: all)")
    parser.add_argument("--jobs", type=int, default=0, help="simulators at once (default: one per watch, "
                        "at most one per CPU)")
    parser.add_argument("--timeout", type=int, default=1800, help="seconds to allow each watch's run")
    parser.add_argument("--no-build", action="store_true", help="run the test builds already in bin/cloud-sim/")
    parser.add_argument("--skip-integrity", action="store_true",
                        help="skip test/test_project_integrity.py (run by default, as on the Mac)")
    args = parser.parse_args()

    if not sys.platform.startswith("linux") or os.geteuid() != 0:
        sys.exit("Run this as root in a Linux cloud container (it needs namespaces); on the Mac use "
                 "test/run_tests.sh")
    sdk = pathlib.Path(os.environ.get("CIQ_SDK", "")).expanduser()
    key = os.environ.get("CIQ_KEY", "")
    if not (sdk / "bin" / "monkeydo").exists() or not key:
        sys.exit("Set CIQ_SDK and CIQ_KEY: run scripts/cloud_sim/setup.sh, then source /root/ciq/env.sh")
    if not args.skip_integrity:
        say("=== Project integrity tests (Python)")
        if subprocess.run([sys.executable, str(ROOT / "test" / "test_project_integrity.py")], cwd=ROOT).returncode:
            sys.exit("Project integrity tests failed")
    LOGS.mkdir(parents=True, exist_ok=True)
    devices = unique_devices(args.devices)
    jobs = args.jobs or min(len(devices), os.cpu_count() or 1)
    started = time.time()

    def one(device: str) -> tuple[str, str, str]:
        if stopping.is_set():
            return device, "CANCELLED", ""
        if args.no_build:
            prg = test_prg(device)
            if not prg.exists():
                return device, "ERROR", f"no {prg.relative_to(ROOT)}"
        else:
            say(f"{device}: building")
            prg, errors = build(sdk, key, device)
            if prg is None and stopping.is_set():
                return device, "CANCELLED", ""
            if prg is None:
                (LOGS / f"{device}.log").write_text(errors + "\n")
                return device, "BUILD FAILED", errors.splitlines()[-1] if errors else ""
        if stopping.is_set():
            return device, "CANCELLED", ""
        say(f"{device}: running tests")
        status, detail = run(prg, device, args.tests, args.timeout)
        say(f"{device}: {status}, {detail}")
        return device, status, detail

    def cancel(signum, _frame) -> None:
        # Not say(): the signal may have interrupted say() in this thread while it held print_lock
        os.write(sys.stderr.fileno(), f"=== {signal.Signals(signum).name}: stopping every build and lane\n".encode())
        stop_children()
        sys.exit(128 + signum)

    signal.signal(signal.SIGINT, cancel)
    signal.signal(signal.SIGTERM, cancel)
    say("=== Monkey C unit tests")
    with concurrent.futures.ThreadPoolExecutor(max_workers=jobs) as pool:
        results = list(pool.map(one, devices))

    print(f"\nWalker unit tests, {len(devices)} watches, {jobs} at once, {time.time() - started:.0f} s")
    for device, status, detail in results:
        print(f"  {device:<14} {status:<12} {detail}")
        if status == "FAILED":
            for name in failures(device):
                print(f"      {name}")
    sys.exit(0 if all(status == "PASSED" for _, status, _ in results) else 1)


if __name__ == "__main__":
    main()

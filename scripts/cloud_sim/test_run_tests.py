#!/usr/bin/env python3
"""Unit tests for run_tests.py's own logic (no simulator needed): python3 scripts/cloud_sim/test_run_tests.py"""
import pathlib
import subprocess
import sys
import time
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import run_tests  # noqa: E402


class Verdict(unittest.TestCase):
    def test_pass_needs_tests_and_no_failures(self):
        self.assertEqual(run_tests.verdict("PASSED (passed=15, failed=0, errors=0)")[0], "PASSED")
        self.assertEqual(run_tests.verdict("PASSED (passed=0, failed=0, errors=0)")[0], "FAILED")
        self.assertEqual(run_tests.verdict("FAILED (passed=14, failed=1, errors=0)")[0], "FAILED")
        self.assertIsNone(run_tests.verdict("no summary"))


class Devices(unittest.TestCase):
    def test_repeated_watches_run_once_in_order(self):
        self.assertEqual(run_tests.unique_devices(["venu3", "fr55", "venu3"]), ["venu3", "fr55"])


class Cancelling(unittest.TestCase):
    def tearDown(self):
        run_tests.stopping.clear()

    def test_stop_kills_running_lanes_and_stops_new_work(self):
        lane = subprocess.Popen(["sleep", "60"], start_new_session=True)
        run_tests.children.add(lane)
        run_tests.stop_children()
        deadline = time.time() + 5
        while lane.poll() is None and time.time() < deadline:
            time.sleep(0.05)
        self.assertIsNotNone(lane.poll(), "the lane was killed")
        self.assertTrue(run_tests.stopping.is_set())
        self.assertNotIn(lane, run_tests.children)

    def test_no_lane_starts_after_a_cancel(self):
        run_tests.stopping.set()
        status, _ = run_tests.run(pathlib.Path("/nonexistent.prg"), "cancel-test", [], 5)
        self.assertEqual(status, "CANCELLED")
        self.assertEqual(run_tests.children, set())

    def test_a_cancel_kills_a_running_build(self):
        build = run_tests.start(["sleep", "60"])
        self.assertIn(build, run_tests.children)
        run_tests.stop_children()
        self.assertIsNotNone(build.poll(), "the build was killed")

    def test_no_build_starts_after_a_cancel(self):
        run_tests.stopping.set()
        self.assertEqual(run_tests.build(pathlib.Path("/nonexistent"), "key", "cancel-test"), (None, "cancelled"))


if __name__ == "__main__":
    unittest.main()

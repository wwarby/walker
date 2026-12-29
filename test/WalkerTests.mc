import Toybox.Lang;
using Toybox.Activity as Act;
using Toybox.Application as App;
using Toybox.FitContributor as Fit;
using Toybox.Graphics as Gfx;
using Toybox.System as Sys;
using Toybox.Test as Test;
using Toybox.UserProfile as User;
using Toybox.WatchUi as Ui;

(:test)
class MockFitField {
	var name;
	var fieldId;
	var dataType;
	var options;
	var lastValue = null;
	var setDataCount = 0;
	var throwOnSetData = false;

	function initialize(n, id, type, opts) {
		name = n;
		fieldId = id;
		dataType = type;
		options = opts;
	}

	function setData(val) {
		if (throwOnSetData) {
			throw new Lang.InvalidValueException("mock setData failure");
		}
		lastValue = val;
		setDataCount++;
	}
}

(:test)
class TestableWalkerView extends WalkerView {
	var createdFields as Array = [];
	// The stored mark as each field was asked for: what the next start finds if the watch had no room for that one
	var marksWhenAsked as Array = [];
	var bgColorOverride = Gfx.COLOR_WHITE;
	var failCreateField = false;

	function initialize() {
		WalkerView.initialize();
	}

	function createField(name, fieldId, type, options) {
		if (failCreateField) {
			throw new Lang.InvalidValueException("mock createField failure");
		}
		var f = new MockFitField(name, fieldId, type, options);
		createdFields.add(f);
		marksWhenAsked.add(App.Storage.getValue("fp"));
		return f as Fit.Field;
	}

	function getBackgroundColor() {
		return bgColorOverride;
	}
}

(:test)
class FailingFitWalkerView extends WalkerView {
	function initialize() {
		WalkerView.initialize();
	}

	function createField(name, fieldId, type, options) {
		throw new Lang.InvalidValueException("simulated FIT limit");
	}
}

(:test)
class MockActivityInfo {
	var elapsedDistance = null;
	var currentHeartRate = null;
	var currentSpeed = null;
	var averageSpeed = null;
	var timerTime = null;
	var calories = null;
	var elapsedTime = 0;

	function initialize() {}
}

(:test)
class MockDc {
	var width = 454;
	var height = 454;
	var drawnTexts as Array = [];
	var drawnFonts as Array = [];
	var fillRectCount = 0;
	var drawLineCount = 0;
	var drawBitmapCount = 0;
	var fillCircleCount = 0;
	var fillPolygonCount = 0;
	var fillRoundedRectCount = 0;
	var colorsUsed as Array = [];

	function initialize(w, h) {
		width = w;
		height = h;
	}

	function getWidth() { return width; }
	function getHeight() { return height; }
	function setColor(fg, bg) { colorsUsed.add(fg); }
	function fillRectangle(x, y, w, h) { fillRectCount++; }
	function drawLine(x1, y1, x2, y2) { drawLineCount++; }
	function drawBitmap(x, y, bmp) { drawBitmapCount++; }
	function fillCircle(x, y, r) { fillCircleCount++; }
	function fillPolygon(pts) { fillPolygonCount++; }
	function fillRoundedRectangle(x, y, w, h, r) { fillRoundedRectCount++; }
	function getTextDimensions(text, font) { return [text.length() * 14, 24]; }
	function drawText(x, y, font, text, justify) {
		drawnTexts.add(text);
		drawnFonts.add(font);
	}

	function hasText(expected) {
		for (var i = 0; i < drawnTexts.size(); i++) {
			if (drawnTexts[i].equals(expected)) {
				return true;
			}
		}
		return false;
	}

	function hasFont(expected) {
		for (var i = 0; i < drawnFonts.size(); i++) {
			if (drawnFonts[i] == expected) {
				return true;
			}
		}
		return false;
	}
}

(:test)
class TestHelpers {
	static function setProp(key, val) {
		if (App has :Properties) {
			App.Properties.setValue(key, val);
		} else {
			App.getApp().setProperty(key, val);
		}
	}

	static function resetProps() {
		setProp("pm", 5);
		setProp("hm", 0);
		setProp("z", false);
		setProp("s", false);
		setProp("d", false);
		setProp("u", 0);
		setProp("as", 0);
		setProp("ls", 0);
	}

	static function assertNear(actual, expected, tol, msg) {
		var diff = actual - expected;
		if (diff < 0) { diff = -diff; }
		Test.assertMessage(diff <= tol, msg + " (expected " + expected + ", got " + actual + ")");
	}

	static function callCompute(view as WalkerView, info as Object) {
		view.compute(info as Act.Info);
	}

	static function callOnUpdate(view as WalkerView, dc as Object) {
		view.onUpdate(dc as Gfx.Dc);
	}
}

// =========================================================================
// 1. DataQueue tests (100% line & branch coverage)
// =========================================================================

(:test)
function testDataQueueAveragingAndWrap(logger as Test.Logger) as Boolean {
	var q = new DataQueue(3, true);
	Test.assertEqual(q.maxSize, 3);
	Test.assertEqual(q.size, 0);
	Test.assertEqual(q.average, 0.0);
	Test.assert(q.oldest() == null);

	q.add(10);
	Test.assertEqual(q.size, 1);
	TestHelpers.assertNear(q.average, 10.0, 0.001, "avg after 1");
	Test.assertEqual(q.oldest(), 10);
	Test.assertEqual(q.newest(), 10);

	q.add(20);
	Test.assertEqual(q.size, 2);
	TestHelpers.assertNear(q.average, 15.0, 0.001, "avg after 2");
	Test.assertEqual(q.oldest(), 10);
	Test.assertEqual(q.newest(), 20);

	q.add(30);
	Test.assertEqual(q.pos, 0);
	Test.assertEqual(q.size, 3);
	TestHelpers.assertNear(q.average, 20.0, 0.001, "avg after 3");
	Test.assertEqual(q.oldest(), 10);
	Test.assertEqual(q.newest(), 30);

	// Overwrite oldest (10) with 40 -> [40, 20, 30], avg = 30
	q.add(40);
	Test.assertEqual(q.size, 3);
	TestHelpers.assertNear(q.average, 30.0, 0.001, "avg after wrap");
	Test.assertEqual(q.oldest(), 20);
	Test.assertEqual(q.newest(), 40);

	// Zero total gives 0.0 average
	var qz = new DataQueue(2, true);
	qz.add(0);
	Test.assertEqual(qz.average, 0.0);

	// Reset clears state
	q.reset();
	Test.assertEqual(q.pos, 0);
	Test.assertEqual(q.size, 0);
	Test.assertEqual(q.total, 0.0);
	Test.assertEqual(q.average, 0.0);
	Test.assert(q.oldest() == null);
	return true;
}

(:test)
function testDataQueueNonAveragingTuples(logger as Test.Logger) as Boolean {
	var q = new DataQueue(3, false);
	q.add([1000, 10.0, 15]);
	q.add([2000, 20.0, 30]);
	Test.assertEqual((q.oldest() as Array)[0], 1000);
	Test.assertEqual((q.newest() as Array)[0], 2000);
	Test.assertEqual(q.average, 0.0);

	q.add([3000, 30.0, 45]);
	q.add([4000, 40.0, 60]);
	Test.assertEqual((q.oldest() as Array)[0], 2000);
	Test.assertEqual((q.newest() as Array)[0], 4000);
	return true;
}

// =========================================================================
// 2. Formatting helpers (formatTime & formatDistance)
// =========================================================================

(:test)
function testFormatTimeAllBranches(logger as Test.Logger) as Boolean {
	TestHelpers.resetProps();
	var view = new TestableWalkerView();

	Test.assertEqual(view.formatTime(null, false), "0:00");
	Test.assertEqual(view.formatTime(0, false), "0:00");
	Test.assertEqual(view.formatTime(-5000, false), "0:00");
	Test.assertEqual(view.formatTime(5000, false), "0:05");
	Test.assertEqual(view.formatTime(59000, false), "0:59");
	Test.assertEqual(view.formatTime(735000, false), "12:15");
	Test.assertEqual(view.formatTime(3599000, false), "59:59");

	// >= 1 hour, full format (short = false)
	Test.assertEqual(view.formatTime(3600000, false), "1:00:00");
	Test.assertEqual(view.formatTime(5445000, false), "1:30:45");
	Test.assertEqual(view.formatTime(36061000, false), "10:01:01");

	// >= 1 hour, short format (short = true)
	Test.assertEqual(view.formatTime(3600000, true), "1:00");
	Test.assertEqual(view.formatTime(5445000, true), "1:30");
	return true;
}

(:test)
function testFormatDistanceAllBranches(logger as Test.Logger) as Boolean {
	TestHelpers.resetProps();
	var view = new TestableWalkerView();

	Test.assertEqual(view.formatDistance(null), "0.00");
	Test.assertEqual(view.formatDistance(0), "0.00");
	Test.assertEqual(view.formatDistance(-1.5), "0.00");
	Test.assertEqual(view.formatDistance(0.05), "0.05");
	Test.assertEqual(view.formatDistance(1.923), "1.92");
	Test.assertEqual(view.formatDistance(99.99), "99.99");
	Test.assertEqual(view.formatDistance(100.0), "100.0");
	Test.assertEqual(view.formatDistance(808.88), "808.9");
	Test.assertEqual(view.formatDistance(1000.0), "1000");
	Test.assertEqual(view.formatDistance(1234.6), "1234");
	return true;
}

// =========================================================================
// 3. Units Override Setting (u = 0 Watch / u = 1 Metric / u = 2 Miles)
//    End-to-end proof: settings -> FIT fields -> compute -> rendered screen
// =========================================================================

(:test)
function testUnitsOverrideWatchDefault(logger as Test.Logger) as Boolean {
	TestHelpers.resetProps();
	TestHelpers.setProp("u", 0);
	TestHelpers.setProp("s", false);

	var view = new TestableWalkerView();
	var ds = Sys.getDeviceSettings();
	var expectMetricDist = ds.distanceUnits == Sys.UNIT_METRIC;
	var expectMetricPace = ds.paceUnits == Sys.UNIT_METRIC;

	TestHelpers.assertNear(view.kmOrMileInMetersDistance, expectMetricDist ? 1000.0f : 1609.34f, 0.01, "auto distance divisor");
	TestHelpers.assertNear(view.kmOrMileInKmPace, expectMetricPace ? 1.0f : 1.60934f, 0.001, "auto pace factor");
	Test.assertEqual(view.distanceUnitsLabel, expectMetricDist ? "km" : "mi");
	Test.assertEqual(view.averagePaceOrSpeedUnitsLabel, expectMetricPace ? "/km" : "/mi");

	// Verify FIT field IDs match watch default
	Test.assertEqual(view.createdFields.size(), 6);
	var perDistField = view.stepsPerKmOrMileField as MockFitField;
	var avgDistField = view.averageStepsPerKmOrMileField as MockFitField;
	Test.assertEqual(perDistField.name, expectMetricDist ? "stepsPerKm" : "stepsPerMile");
	Test.assertEqual(perDistField.fieldId, expectMetricDist ? 2 : 3);
	Test.assertEqual(avgDistField.name, expectMetricDist ? "avgStepsPerKm" : "avgStepsPerMile");
	Test.assertEqual(avgDistField.fieldId, expectMetricDist ? 5 : 6);

	TestHelpers.resetProps();
	return true;
}

(:test)
function testUnitsOverrideMetricKmEndToEnd(logger as Test.Logger) as Boolean {
	TestHelpers.resetProps();
	TestHelpers.setProp("u", 1); // Force Kilometres (km)
	TestHelpers.setProp("pm", 0);
	TestHelpers.setProp("s", false);

	var view = new TestableWalkerView();
	TestHelpers.assertNear(view.kmOrMileInMetersDistance, 1000.0f, 0.01, "km distance divisor");
	TestHelpers.assertNear(view.kmOrMileInKmPace, 1.0f, 0.001, "km pace factor");
	Test.assertEqual(view.distanceUnitsLabel, "km");
	Test.assertEqual(view.averagePaceOrSpeedUnitsLabel, "/km");

	// Prove FIT contributor fields are created as metric (IDs 2 & 5)
	var perDistField = view.stepsPerKmOrMileField as MockFitField;
	var avgDistField = view.averageStepsPerKmOrMileField as MockFitField;
	Test.assertEqual(perDistField.name, "stepsPerKm");
	Test.assertEqual(perDistField.fieldId, 2);
	Test.assertEqual(avgDistField.name, "avgStepsPerKm");
	Test.assertEqual(avgDistField.fieldId, 5);

	// Feed 1609.34m distance at 1.0 m/s -> 1.61km, pace 16:40/km
	var info = new MockActivityInfo();
	info.elapsedDistance = 1609.34f;
	info.currentSpeed = 1.0f;
	info.averageSpeed = 1.0f;
	info.timerTime = 1609000;
	info.currentHeartRate = 110;
	info.calories = 95;
	TestHelpers.callCompute(view, info);

	TestHelpers.assertNear(view.distance, 1.60934, 0.001, "distance in km");
	TestHelpers.assertNear(view.paceOrSpeed, 1000000.0, 1.0, "pace ms/km");
	TestHelpers.assertNear(view.averagePaceOrSpeed, 1000000.0, 1.0, "avg pace ms/km");

	// Render to MockDc and prove screen displays km values
	var dc = new MockDc(454, 454);
	TestHelpers.callOnUpdate(view, dc);
	Test.assertMessage(dc.hasText("1.61km"), "Expected 1.61km on screen");
	Test.assertMessage(dc.hasText("16:40/km"), "Expected 16:40/km on screen");
	Test.assertMessage(dc.hasText("16:40"), "Expected current pace 16:40 on screen");

	// Also verify Speed mode with u = 1 -> 3.60/h
	TestHelpers.setProp("s", true);
	view.readSettings();
	Test.assertEqual(view.averagePaceOrSpeedUnitsLabel, "/h");
	TestHelpers.callCompute(view, info);
	TestHelpers.assertNear(view.paceOrSpeed, 3.6, 0.01, "speed in km/h");
	var dc2 = new MockDc(454, 454);
	TestHelpers.callOnUpdate(view, dc2);
	Test.assertMessage(dc2.hasText("3.60/h"), "Expected 3.60/h on screen");
	Test.assertMessage(dc2.hasText("3.60"), "Expected current speed 3.60 on screen");

	TestHelpers.resetProps();
	return true;
}

(:test)
function testUnitsOverrideStatuteMilesEndToEnd(logger as Test.Logger) as Boolean {
	TestHelpers.resetProps();
	TestHelpers.setProp("u", 2); // Force Miles (mi)
	TestHelpers.setProp("pm", 0);
	TestHelpers.setProp("s", false);

	var view = new TestableWalkerView();
	TestHelpers.assertNear(view.kmOrMileInMetersDistance, 1609.34f, 0.01, "mi distance divisor");
	TestHelpers.assertNear(view.kmOrMileInKmPace, 1.60934f, 0.001, "mi pace factor");
	Test.assertEqual(view.distanceUnitsLabel, "mi");
	Test.assertEqual(view.averagePaceOrSpeedUnitsLabel, "/mi");

	// Prove FIT contributor fields are created as miles (IDs 3 & 6)
	var perDistField = view.stepsPerKmOrMileField as MockFitField;
	var avgDistField = view.averageStepsPerKmOrMileField as MockFitField;
	Test.assertEqual(perDistField.name, "stepsPerMile");
	Test.assertEqual(perDistField.fieldId, 3);
	Test.assertEqual(avgDistField.name, "avgStepsPerMile");
	Test.assertEqual(avgDistField.fieldId, 6);

	// Feed 1609.34m distance at 1.0 m/s -> 1.00mi, pace 26:49/mi
	var info = new MockActivityInfo();
	info.elapsedDistance = 1609.34f;
	info.currentSpeed = 1.0f;
	info.averageSpeed = 1.0f;
	info.timerTime = 1609000;
	info.currentHeartRate = 110;
	info.calories = 95;
	TestHelpers.callCompute(view, info);

	TestHelpers.assertNear(view.distance, 1.0, 0.001, "distance in miles");
	TestHelpers.assertNear(view.paceOrSpeed, 1609340.0, 10.0, "pace ms/mi");
	TestHelpers.assertNear(view.averagePaceOrSpeed, 1609340.0, 10.0, "avg pace ms/mi");

	// Render to MockDc and prove screen displays miles values
	var dc = new MockDc(454, 454);
	TestHelpers.callOnUpdate(view, dc);
	Test.assertMessage(dc.hasText("1.00mi"), "Expected 1.00mi on screen");
	Test.assertMessage(dc.hasText("26:49/mi"), "Expected 26:49/mi on screen");
	Test.assertMessage(dc.hasText("26:49"), "Expected current pace 26:49 on screen");

	// Also verify Speed mode with u = 2 -> 2.24/h
	TestHelpers.setProp("s", true);
	view.readSettings();
	Test.assertEqual(view.averagePaceOrSpeedUnitsLabel, "/h");
	TestHelpers.callCompute(view, info);
	TestHelpers.assertNear(view.paceOrSpeed, 2.23694, 0.01, "speed in mph");
	var dc2 = new MockDc(454, 454);
	TestHelpers.callOnUpdate(view, dc2);
	Test.assertMessage(dc2.hasText("2.24/h"), "Expected 2.24/h on screen");
	Test.assertMessage(dc2.hasText("2.24"), "Expected current speed 2.24 on screen");

	TestHelpers.resetProps();
	return true;
}

(:test)
function testUnitsOverrideLiveSwitchBetweenKmAndMiles(logger as Test.Logger) as Boolean {
	TestHelpers.resetProps();
	// Switch to km live via readSettings()
	TestHelpers.setProp("u", 1);
	var view = new TestableWalkerView();
	var info = new MockActivityInfo();
	info.elapsedDistance = 5000.0f; // 5.00 km = 3.11 mi
	info.currentSpeed = 1.5f;
	info.averageSpeed = 1.5f;

	TestHelpers.callCompute(view, info);
	Test.assertEqual(view.distanceUnitsLabel, "km");
	TestHelpers.assertNear(view.distance, 5.0, 0.001, "5km initial");
	TestHelpers.assertNear(view.fitKmOrMileInMetersDistance, 1000.0f, 0.01, "FIT unit pinned to km");

	// Switch to miles live via readSettings() — on-screen switches to miles,
	// while FIT conversion stays pinned to registered stepsPerKm field unit
	TestHelpers.setProp("u", 2);
	view.readSettings();
	TestHelpers.callCompute(view, info);
	Test.assertEqual(view.distanceUnitsLabel, "mi");
	TestHelpers.assertNear(view.distance, 3.10686, 0.001, "5km in miles live switch");
	TestHelpers.assertNear(view.fitKmOrMileInMetersDistance, 1000.0f, 0.01, "FIT unit remains pinned to registered km");

	TestHelpers.resetProps();
	return true;
}

// =========================================================================
// 4. Settings, Properties, FIT failure resilience & WalkerApp lifecycle
// =========================================================================

(:test)
function testAllSettingsModesAndGetPropertySafe(logger as Test.Logger) as Boolean {
	TestHelpers.resetProps();
	TestHelpers.setProp("pm", 10);
	TestHelpers.setProp("hm", 30);
	TestHelpers.setProp("z", true);
	TestHelpers.setProp("s", true);
	TestHelpers.setProp("d", true);

	var view = new TestableWalkerView();
	Test.assertEqual(view.paceOrSpeedMode, 10);
	Test.assert(view.paceOrSpeedData != null);
	Test.assertEqual(view.paceOrSpeedData.maxSize, 10);
	Test.assertEqual(view.heartRateMode, 30);
	Test.assert(view.heartRateData != null);
	Test.assertEqual(view.heartRateData.maxSize, 30);
	Test.assertEqual(view.showHeartRateZone, true);
	Test.assertEqual(view.showSpeedInsteadOfPace, true);
	Test.assertEqual(view.darkModeFromSetting, true);

	// Instant modes nullify DataQueues
	TestHelpers.setProp("pm", 0);
	TestHelpers.setProp("hm", 0);
	TestHelpers.setProp("z", false);
	TestHelpers.setProp("s", false);
	TestHelpers.setProp("d", false);
	view.readSettings();
	Test.assert(view.paceOrSpeedData == null);
	Test.assert(view.heartRateData == null);
	Test.assertEqual(view.showHeartRateZone, false);
	Test.assertEqual(view.showSpeedInsteadOfPace, false);
	Test.assertEqual(view.darkModeFromSetting, false);

	// Non-existent property key returns null safely without throwing
	Test.assert(view.getPropertySafe("nonexistent_key_xyz") == null);

	TestHelpers.resetProps();
	return true;
}

(:test)
function testFitContributorFailureResilience(logger as Test.Logger) as Boolean {
	TestHelpers.resetProps();

	// All 6 createField() catch blocks handle FIT slot exhaustion gracefully
	var failView = new FailingFitWalkerView();
	Test.assert(failView.stepsActivityField == null);
	Test.assert(failView.stepsLapField == null);
	Test.assert(failView.stepsPerKmOrMileField == null);
	Test.assert(failView.stepsPerHourField == null);
	Test.assert(failView.averageStepsPerKmOrMileField == null);
	Test.assert(failView.averageStepsPerHourField == null);

	// Running compute & lap with null FIT fields never crashes
	failView.onTimerStart();
	var info = new MockActivityInfo();
	info.elapsedDistance = 200.0f;
	info.timerTime = 30000;
	TestHelpers.callCompute(failView, info);
	failView.onTimerLap();

	// Also verify setData() exception catch blocks in compute() and onTimerLap()
	var view = new TestableWalkerView();
	var actField = view.stepsActivityField as MockFitField;
	var lapField = view.stepsLapField as MockFitField;
	actField.throwOnSetData = true;
	lapField.throwOnSetData = true;
	view.onTimerStart();
	TestHelpers.callCompute(view, info);
	view.onTimerLap();

	TestHelpers.resetProps();
	return true;
}

// A field too many ends the app with an error try/catch can't stop, and the simulator has no such limit. So a start
// on a watch with room for fewer fields than Walker asks for is played out here: everything Walker stored up to the
// fatal request stays, nothing after it happens.
(:test)
module CrowdedWatch {
	function clear() {
		App.Storage.deleteValue("fp");
		App.Storage.deleteValue("fn");
		App.Storage.deleteValue("fl");
	}

	// Starts Walker until it survives. Returns [starts that died, the view that runs]
	function startUntilAlive(room) {
		for (var died = 0; died < 10; died++) {
			var view = new TestableWalkerView();
			if (view.createdFields.size() <= room) { return [died, view]; }
			App.Storage.setValue("fp", view.marksWhenAsked[room]);
		}
		throw new Test.AssertException("Walker never starts with room for " + room);
	}
}

(:test)
function testCrowdedWatchDiesOnceAtMostAndKeepsWhatFits(logger as Test.Logger) as Boolean {
	TestHelpers.resetProps();
	for (var room = 0; room <= 6; room++) {
		CrowdedWatch.clear();
		var result = CrowdedWatch.startUntilAlive(room);
		var view = result[1] as TestableWalkerView;
		logger.debug("room " + room + ": died " + result[0] + ", recording " + view.createdFields.size());
		Test.assertEqual(result[0], room < 6 ? 1 : 0);
		Test.assertEqual(view.createdFields.size(), room);
		Test.assert(App.Storage.getValue("fp") == null);

		// And every start after it runs, with the same fields
		result = CrowdedWatch.startUntilAlive(room);
		Test.assertEqual(result[0], 0);
		Test.assertEqual((result[1] as TestableWalkerView).createdFields.size(), room);
	}

	// Another activity can have even less room
	CrowdedWatch.clear();
	CrowdedWatch.startUntilAlive(4);
	var tighter = CrowdedWatch.startUntilAlive(1);
	Test.assertEqual(tighter[0], 1);
	Test.assertEqual((tighter[1] as TestableWalkerView).createdFields.size(), 1);

	CrowdedWatch.clear();
	TestHelpers.resetProps();
	return true;
}

(:test)
function testWalkerRunsWithoutFitFields(logger as Test.Logger) as Boolean {
	TestHelpers.resetProps();
	CrowdedWatch.clear();
	var view = CrowdedWatch.startUntilAlive(0)[1] as TestableWalkerView;
	view.onTimerStart();
	var info = new MockActivityInfo();
	info.elapsedDistance = 200.0f;
	info.timerTime = 30000;
	TestHelpers.callCompute(view, info);
	view.onTimerLap();

	// Changing a setting tries every field again
	var app = new WalkerApp();
	app.mainView = view;
	app.onSettingsChanged();
	view = new TestableWalkerView();
	Test.assertEqual(view.createdFields.size(), 6);

	CrowdedWatch.clear();
	TestHelpers.resetProps();
	return true;
}

// 1.9.1 stored "fp" as true and a level in "fl" (1: activity and lap steps only, 2: none). Updating must not crash
// a watch that had already settled.
(:test)
function testCrowdedWatchKeepsWhat191Learnt(logger as Test.Logger) as Boolean {
	TestHelpers.resetProps();
	// [fp, fl, fields expected]
	var cases = [[null, 1, 2], [null, 2, 0], [true, null, 2], [true, 1, 0]];
	for (var i = 0; i < cases.size(); i++) {
		CrowdedWatch.clear();
		if (cases[i][0] != null) { App.Storage.setValue("fp", cases[i][0]); }
		if (cases[i][1] != null) { App.Storage.setValue("fl", cases[i][1]); }
		for (var start = 0; start < 2; start++) {
			var view = new TestableWalkerView();
			Test.assertEqual(view.createdFields.size(), cases[i][2]);
		}
		Test.assert(App.Storage.getValue("fl") == null);
	}
	CrowdedWatch.clear();
	TestHelpers.resetProps();
	return true;
}

(:test)
function testWalkerAppLifecycle(logger as Test.Logger) as Boolean {
	TestHelpers.resetProps();
	var app = new WalkerApp();

	// onStop / onSettingsChanged before mainView is set must not crash
	app.onStop(null);
	app.onSettingsChanged();

	// Attach TestableWalkerView to exercise onSettingsChanged() and onStop()
	app.mainView = new TestableWalkerView();

	TestHelpers.setProp("u", 1);
	TestHelpers.setProp("d", true);
	app.onSettingsChanged();
	Test.assertEqual(app.mainView.distanceUnitsLabel, "km");
	Test.assertEqual(app.mainView.darkModeFromSetting, true);

	// Verify onStop persists activity steps and lap steps
	app.mainView.steps = 1234;
	app.mainView.activityStepsAtPreviousLap = 500;
	app.onStop(null);
	Test.assertEqual(app.mainView.getPropertySafe("as"), 1234);
	Test.assertEqual(app.mainView.getPropertySafe("ls"), 500);

	TestHelpers.resetProps();
	return true;
}

// =========================================================================
// 5. Compute: HR, HR Zones, Rolling Averages, Speed/Pace, Steps, Laps, FIT
// =========================================================================

(:test)
function testComputeHeartRateAndZones(logger as Test.Logger) as Boolean {
	TestHelpers.resetProps();
	TestHelpers.setProp("hm", 3);
	TestHelpers.setProp("z", true);

	var view = new TestableWalkerView();
	var zones = User.getHeartRateZones(User.getCurrentSport());
	var info = new MockActivityInfo();

	// Rolling average HR across 3 samples
	info.currentHeartRate = 100;
	TestHelpers.callCompute(view, info);
	TestHelpers.assertNear(view.heartRate, 100.0, 0.01, "HR sample 1");

	info.currentHeartRate = 120;
	TestHelpers.callCompute(view, info);
	TestHelpers.assertNear(view.heartRate, 110.0, 0.01, "HR sample 2");

	// Null HR resets queue
	info.currentHeartRate = null;
	TestHelpers.callCompute(view, info);
	Test.assertEqual(view.heartRateData.size, 0);
	Test.assertEqual(view.heartRateZone, '-');

	// Instant HR mode to test every HR zone boundary cleanly
	TestHelpers.setProp("hm", 0);
	view.readSettings();

	// Below zone 1
	info.currentHeartRate = zones[0] - 5;
	TestHelpers.callCompute(view, info);
	Test.assertEqual(view.heartRateZone, '-');

	// Inside zones 1..5
	for (var z = 1; z < zones.size(); z++) {
		info.currentHeartRate = zones[z];
		TestHelpers.callCompute(view, info);
		Test.assertEqual(view.heartRateZone, z);
	}

	// Above max zone -> '+'
	info.currentHeartRate = zones[zones.size() - 1] + 10;
	TestHelpers.callCompute(view, info);
	Test.assertEqual(view.heartRateZone, '+');

	// Disabled HR zone -> null
	TestHelpers.setProp("z", false);
	view.readSettings();
	TestHelpers.callCompute(view, info);
	Test.assert(view.heartRateZone == null);

	TestHelpers.resetProps();
	return true;
}

(:test)
function testComputePaceRollingAverageAndWalkingThreshold(logger as Test.Logger) as Boolean {
	TestHelpers.resetProps();
	TestHelpers.setProp("u", 1);
	TestHelpers.setProp("pm", 3);
	TestHelpers.setProp("s", false);

	var view = new TestableWalkerView();
	var info = new MockActivityInfo();

	// Below walking threshold (<= 0.1 m/s) -> null pace
	info.currentSpeed = 0.05f;
	info.averageSpeed = 0.05f;
	TestHelpers.callCompute(view, info);
	Test.assert(view.paceOrSpeed == null);
	Test.assert(view.averagePaceOrSpeed == null);

	// Null speed resets queue
	info.currentSpeed = null;
	TestHelpers.callCompute(view, info);
	Test.assertEqual(view.paceOrSpeedData.size, 0);
	Test.assert(view.paceOrSpeed == null);

	// Rolling average over 2 samples: 1.0 and 2.0 -> avg 1.5 m/s
	info.currentSpeed = 1.0f;
	info.averageSpeed = 1.5f;
	TestHelpers.callCompute(view, info);
	info.currentSpeed = 2.0f;
	TestHelpers.callCompute(view, info);
	TestHelpers.assertNear(view.paceOrSpeedData.average, 1.5, 0.01, "rolling speed avg");
	TestHelpers.assertNear(view.paceOrSpeed, 1000000.0 / 1.5, 10.0, "rolling pace ms/km");

	TestHelpers.resetProps();
	return true;
}

(:test)
function testTimerLifecycleLapCrashRegressionAndFitStepRates(logger as Test.Logger) as Boolean {
	TestHelpers.resetProps();
	TestHelpers.setProp("u", 1); // Metric km
	var view = new TestableWalkerView();

	// Regression test for ERA crash #2 (189 crashes):
	// onTimerLap() called BEFORE timer starts or compute() runs must never crash
	view.onTimerLap();
	Test.assertEqual(view.activityStepsAtPreviousLap, 0);
	Test.assertEqual(view.lapSteps, 0);
	Test.assertEqual((view.stepsLapField as MockFitField).lastValue, 0);

	// Start timer & run compute
	view.onTimerStart();
	Test.assertEqual(view.timerActive, true);

	var info = new MockActivityInfo();
	info.elapsedDistance = 500.0f;
	info.timerTime = 60000;
	info.calories = 42;
	TestHelpers.callCompute(view, info);
	Test.assertEqual(view.time, 60000);
	Test.assertEqual(view.calories, 42);
	Test.assert(view.steps >= 0);
	Test.assert(view.lapSteps >= 0);

	// Simulate accumulated steps -> pause -> resume -> lap
	view.stepsWhenTimerBecameActive = -250; // yields steps >= 250
	TestHelpers.callCompute(view, info);
	Test.assert(view.steps >= 250);
	Test.assertEqual((view.stepsActivityField as MockFitField).lastValue, view.steps);
	Test.assertEqual((view.stepsLapField as MockFitField).lastValue, view.lapSteps);

	view.onTimerPause();
	Test.assertEqual(view.timerActive, false);
	Test.assert(view.consolidatedSteps >= 250);

	view.onTimerResume();
	Test.assertEqual(view.timerActive, true);

	// Trigger lap mid-walk -> resets lapSteps & FIT lap field to 0
	var stepsBeforeLap = view.steps;
	view.onTimerLap();
	Test.assertEqual(view.activityStepsAtPreviousLap, stepsBeforeLap);
	Test.assertEqual(view.lapSteps, 0);
	Test.assertEqual((view.stepsLapField as MockFitField).lastValue, 0);

	// Midnight rollover branch: previousDaySteps > daySteps
	view.previousDaySteps = 999999;
	TestHelpers.callCompute(view, info);
	Test.assert(view.steps >= 0);

	// Negative clamping guard if stepsWhenTimerBecameActive > daySteps
	view.consolidatedSteps = 0;
	view.stepsWhenTimerBecameActive = 999999;
	TestHelpers.callCompute(view, info);
	Test.assertEqual(view.steps, 0);
	Test.assertEqual(view.lapSteps, 0);

	// Drive stepData circular queue past 30-second warm-up on a clean view to verify FIT step rates!
	// 2 steps/sec, 1.4 m/sec => ~1428.6 steps/km, 7200 steps/hour
	var rateView = new TestableWalkerView();
	rateView.onTimerStart();
	var rateBaseline = rateView.stepsWhenTimerBecameActive;
	var rateInfo = new MockActivityInfo();
	for (var i = 1; i <= 35; i++) {
		rateView.stepsWhenTimerBecameActive = rateBaseline - (i * 2);
		rateInfo.timerTime = i * 1000;
		rateInfo.elapsedDistance = i * 1.4f;
		TestHelpers.callCompute(rateView, rateInfo);
	}
	Test.assert(rateView.stepDataCount > 30);
	var perKmVal = (rateView.stepsPerKmOrMileField as MockFitField).lastValue;
	var perHrVal = (rateView.stepsPerHourField as MockFitField).lastValue;
	var avgPerKmVal = (rateView.averageStepsPerKmOrMileField as MockFitField).lastValue;
	var avgPerHrVal = (rateView.averageStepsPerHourField as MockFitField).lastValue;
	TestHelpers.assertNear(perKmVal, 1428.57, 15.0, "record steps/km");
	TestHelpers.assertNear(perHrVal, 7200.0, 50.0, "record steps/hour");
	TestHelpers.assertNear(avgPerKmVal, 1428.57, 15.0, "session avg steps/km");
	TestHelpers.assertNear(avgPerHrVal, 7200.0, 50.0, "session avg steps/hour");

	// Stop & Reset clears everything
	view.onTimerStop();
	Test.assertEqual(view.timerActive, false);
	view.onTimerReset();
	Test.assertEqual(view.steps, 0);
	Test.assertEqual(view.lapSteps, 0);
	Test.assertEqual(view.consolidatedSteps, 0);
	Test.assertEqual(view.activityStepsAtPreviousLap, 0);
	Test.assertEqual(view.previousDaySteps, 0);
	Test.assertEqual(view.timerActive, false);

	TestHelpers.resetProps();
	return true;
}

// =========================================================================
// 6. Rendering (onUpdate) across dark/light, HR zones, shrunk font, progress
// =========================================================================

(:test)
function testOnUpdateAllVisualBranches(logger as Test.Logger) as Boolean {
	TestHelpers.resetProps();
	TestHelpers.setProp("u", 1);
	TestHelpers.setProp("z", true);

	var view = new TestableWalkerView();
	var layout = getLayout();
	Test.assertEqual(layout.size(), 36);

	view.distance = 12.34;
	view.averagePaceOrSpeed = 742000;
	view.paceOrSpeed = 735000;
	view.time = 3723000; // 1:02:03 -> triggers shrinkMiddleText = true
	view.steps = 2331;
	view.daySteps = 7490;
	view.calories = 135;
	view.dayCalories = 1742;
	view.stepGoalProgress = 0.75;

	// Light mode + each HR zone (null, '-', 1, 2, 3, 4, 5, '+')
	TestHelpers.setProp("d", false);
	view.bgColorOverride = Gfx.COLOR_WHITE;
	view.readSettings();
	var zoneValues = [null, '-', 1, 2, 3, 4, 5, '+'];
	for (var i = 0; i < zoneValues.size(); i++) {
		view.heartRate = 100 + i * 10;
		view.heartRateZone = zoneValues[i];
		var dc = new MockDc(454, 454);
		TestHelpers.callOnUpdate(view, dc);
		Test.assertMessage(dc.hasText("1:02:03"), "Expected shrunk timer 1:02:03");
		Test.assertMessage(dc.hasFont(layout[31]), "Expected shrunk middle font layout[31]");
		Test.assertMessage(dc.hasText("12.34km"), "Expected 12.34km");
		Test.assertMessage(dc.drawBitmapCount == 2, "Expected steps + calories bitmaps");
		Test.assertMessage(dc.fillRectCount >= 2, "Expected bg + stepGoalProgress rects");
	}

	// Dark mode via watch getBackgroundColor() (d = false, bg = BLACK)
	view.bgColorOverride = Gfx.COLOR_BLACK;
	view.heartRateZone = 1;
	var dcWatchDark = new MockDc(454, 454);
	TestHelpers.callOnUpdate(view, dcWatchDark);
	Test.assertEqual(view.previousDarkMode, true);

	// Dark mode via app setting (d = true) + 12h clock + no progress bar + unshrunk font
	TestHelpers.setProp("d", true);
	view.bgColorOverride = Gfx.COLOR_WHITE;
	view.readSettings();
	view.is24Hour = false;
	view.stepGoalProgress = 0;
	view.heartRateZone = 1;
	view.time = 1411000; // 23:31 (< 1 hour -> unshrunk font layout[32])
	var dcDark = new MockDc(454, 454);
	TestHelpers.callOnUpdate(view, dcDark);
	Test.assertEqual(view.previousDarkMode, true);
	Test.assertMessage(dcDark.hasText("23:31"), "Expected unshrunk timer 23:31");
	Test.assertMessage(dcDark.hasFont(layout[32]), "Expected unshrunk middle font layout[32]");
	Test.assertMessage(dcDark.fillRectCount == 1, "Expected only bg rect when stepGoalProgress is 0");
	Test.assertMessage(dcDark.fillRoundedRectCount == 2, "Expected battery body + tip");

	// 24h clock formatting branch + null fields safety
	view.is24Hour = true;
	view.heartRate = null;
	view.steps = null;
	view.daySteps = null;
	view.calories = null;
	view.dayCalories = null;
	var dc24 = new MockDc(454, 454);
	TestHelpers.callOnUpdate(view, dc24);
	Test.assert(dc24.drawnTexts.size() > 0);

	TestHelpers.resetProps();
	return true;
}

// Browser tests: the built site in real browsers, as people use it. Run them with test/site.sh browser.
// LIVE=1 runs the @live tests against https://walker.unreasonablypopular.com itself.
import { defineConfig, devices } from "@playwright/test";
import { ORIGIN } from "../source.mjs";

const live = !!process.env.LIVE;
// Tests that go through every language, width or watch, and that no browser would answer differently, run once, in Chrome
const once = /@once/;

export default defineConfig({
  testDir: ".",
  outputDir: "../../../bin/site-tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // Retries on the live site only, where the network can fail; a flaky test here is a bug to fix
  retries: live ? 2 : 0,
  timeout: 45_000,
  expect: { timeout: 7_000 },
  reporter: process.env.CI ? [["list"], ["github"]] : [["dot"]],
  use: { baseURL: ORIGIN, locale: "en-GB", timezoneId: "Europe/London", trace: "off", serviceWorkers: "block", screenshot: "only-on-failure" },
  projects: [
    { name: "chrome", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }, // and Edge, Opera, Brave
    { name: "firefox", grepInvert: once, use: { ...devices["Desktop Firefox"], viewport: { width: 1280, height: 800 } } },
    { name: "safari", grepInvert: once, use: { ...devices["Desktop Safari"], viewport: { width: 1280, height: 800 } } },
    { name: "iphone", grepInvert: once, use: { ...devices["iPhone 15"] } },
    { name: "android", grepInvert: once, use: { ...devices["Pixel 7"] } }, // and Samsung Internet
    { name: "ipad", grepInvert: once, use: { ...devices["iPad (gen 7)"] } },
  ],
});

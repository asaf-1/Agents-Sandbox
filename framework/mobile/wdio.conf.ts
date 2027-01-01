// WebdriverIO's settings for the phone tests (tests/mobile/). Run them with
// `npm run test:mobile` (scripts/mobile/test.js), which first makes sure the
// emulator is up and the app is built, then starts WebdriverIO with this file.
//
// Before the tests: a fresh bank of this run's own with its Insights service,
// and the phone's
// 127.0.0.1:4173 (the app's bank address) forwarded to it with `adb reverse`.
// After the tests: the forward removed, the bank and the service stopped. Appium itself is
// started and stopped by WebdriverIO's Appium service.

// Paths.
import path from "node:path";
// adb and the phone's forward to the bank, a clean screen, the app's id, the
// run's own bank and its Insights service, and the [RESULT] block.
import { startInsightsServer } from "../helpers/insightsServer";
import { PHONE_BANK_PORT, adb, forwardBank } from "./adb";
import { startOnCleanScreen } from "./android";
import { APP_ID } from "./app";
import { startBankServer } from "./bankServer";
import { finishRecord, startRecord } from "./resultBlock";

// The repository, the built app, and where this run's logs go.
const ROOT = path.resolve(__dirname, "..", "..");
const APK = path.join(
  ROOT,
  "mobile",
  "android",
  "app",
  "build",
  "outputs",
  "apk",
  "release",
  "app-release.apk",
);
const OUT = path.join(ROOT, ".artifacts", "mobile");

// Stop this run's bank and its Insights service (set by onPrepare).
let stopBank: (() => Promise<void>) | null = null;
let stopInsights: (() => Promise<void>) | null = null;

// The emulator and the app just built. testIDs are plain resource-ids (no
// package prefix), so Appium must not add one to "id=" lookups. Written as its own
// object because WebdriverIO's type list doesn't name every setting the
// Android driver (UiAutomator2) knows.
const android = {
  platformName: "Android",
  "appium:automationName": "UiAutomator2",
  "appium:udid": process.env.MOBILE_UDID,
  "appium:app": APK,
  // Always install the APK just built: with the same version already on the
  // phone, Appium would otherwise keep the old one (found 2026-12-13).
  "appium:enforceAppInstall": true,
  "appium:disableIdLocatorAutocompletion": true,
  "appium:newCommandTimeout": 120,
};

export const config: WebdriverIO.Config = {
  // One emulator, so one test file at a time.
  runner: "local",
  specs: ["../../tests/mobile/**/*.spec.ts"],
  // The same files by type, for one type alone: npm run test:mobile:smoke,
  // test:mobile:sanity, and test:mobile:functional (the journeys, the refusals
  // and how the app behaves on a phone).
  suites: {
    smoke: ["../../tests/mobile/smoke/**/*.spec.ts"],
    sanity: ["../../tests/mobile/sanity/**/*.spec.ts"],
    functional: [
      "../../tests/mobile/functional/**/*.spec.ts",
      "../../tests/mobile/non-functional/**/*.spec.ts",
    ],
  },
  maxInstances: 1,

  // Appium on this PC only, started by the Appium service below.
  hostname: "127.0.0.1",
  port: 4723,
  path: "/",
  services: [
    [
      "appium",
      {
        args: { address: "127.0.0.1", port: 4723 },
        logPath: OUT,
      },
    ],
  ],

  // The emulator and the app (above).
  capabilities: [android],

  // Mocha, a long enough time per test for a phone, and the plain report.
  framework: "mocha",
  mochaOpts: { ui: "bdd", timeout: 180_000 },
  reporters: ["spec"],
  logLevel: "warn",
  outputDir: OUT,
  waitforTimeout: 15_000,

  // Before any test: the run's own bank, with the service that counts Insights
  // (without it the app can only say that Insights can't answer), and the phone
  // pointed at the bank.
  onPrepare: async () => {
    const insights = await startInsightsServer();
    stopInsights = insights.stop;
    const bank = await startBankServer({
      settings: {
        INSIGHTS_URL: insights.baseURL,
        INSIGHTS_SECRET: insights.secret,
      },
    });
    stopBank = bank.stop;
    process.env.MOBILE_BANK_URL = bank.baseURL;
    forwardBank(bank.port);
    console.log(
      `[mobile] bank ${bank.baseURL}, phone 127.0.0.1:${PHONE_BANK_PORT} -> it`,
    );
  },

  // After every test: the forward removed, the bank and the service stopped.
  onComplete: async () => {
    try {
      adb("reverse", "--remove", `tcp:${PHONE_BANK_PORT}`);
    } catch {
      // The emulator may already be gone.
    }
    if (stopBank) await stopBank();
    if (stopInsights) await stopInsights();
  },

  // Before a file's first test, in both apps' runs: nothing left on the screen.
  before: () => startOnCleanScreen(),

  // Each test gets a fresh [RESULT] record, printed when it ends, and starts
  // on a fresh app: its data cleared (no cookie, so signed out; Android's
  // permissions asked again), then started. No test inherits another's
  // customer or answers (the iron rule: no two tests share data).
  beforeTest: async () => {
    startRecord();
    await driver.execute("mobile: clearApp", { appId: APP_ID });
    await driver.execute("mobile: activateApp", { appId: APP_ID });
  },
  afterTest: (test, _context, result) => {
    console.log(
      finishRecord({
        title: test.title,
        file: test.file,
        passed: result.passed,
        error: result.error,
      }),
    );
  },
};

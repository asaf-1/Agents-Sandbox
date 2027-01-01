// WebdriverIO's settings for the test runner app's phone tests
// (tests/mobile-runner/). Run them with `npm run test:mobile:runner`
// (scripts/mobile/test.js --runner). Everything is as for the bank app's
// tests (wdio.conf.ts), except the app, the tests, and what happens around each
// test: no bank is started, and each test starts a runner of its own
// (runnerApp.ts).

// Paths.
import path from "node:path";
// The bank app's settings, the app and its runner, and the [RESULT] block.
import { config as bankApp } from "./wdio.conf";
import { RUNNER_APP_ID, stopRunner } from "./runnerApp";
import { finishRecord, startRecord } from "./resultBlock";

// The built app.
const APK = path.resolve(
  __dirname,
  "..",
  "..",
  "mobile-runner",
  "android",
  "app",
  "build",
  "outputs",
  "apk",
  "release",
  "app-release.apk",
);

// The same emulator and driver with the other app. It is installed but not
// opened: there is no runner to open it on until a test starts one.
const [android] = bankApp.capabilities as Record<string, unknown>[];
const runnerAndroid = {
  ...android,
  "appium:app": APK,
  "appium:autoLaunch": false,
};

export const config: WebdriverIO.Config = {
  ...bankApp,
  specs: ["../../tests/mobile-runner/**/*.spec.ts"],
  // The same files by type, for one type alone: npm run
  // test:mobile:runner:smoke, :sanity and :functional (the journeys, the
  // refusals and how the app behaves on a phone).
  suites: {
    smoke: ["../../tests/mobile-runner/smoke/**/*.spec.ts"],
    sanity: ["../../tests/mobile-runner/sanity/**/*.spec.ts"],
    functional: [
      "../../tests/mobile-runner/functional/**/*.spec.ts",
      "../../tests/mobile-runner/non-functional/**/*.spec.ts",
    ],
  },
  capabilities: [runnerAndroid],
  onPrepare: undefined,
  onComplete: undefined,

  // Each test gets a fresh [RESULT] record and a fresh app: its data cleared,
  // so nobody is signed in and nothing is remembered.
  beforeTest: async () => {
    startRecord();
    await driver.execute("mobile: clearApp", { appId: RUNNER_APP_ID });
  },

  // The block is printed, and the test's runner is stopped, also when the test
  // failed.
  afterTest: async (test, _context, result) => {
    console.log(
      finishRecord({
        title: test.title,
        file: test.file,
        passed: result.passed,
        error: result.error,
      }),
    );
    await stopRunner();
  },
};

#!/usr/bin/env node

// Strict mode for the whole file.
"use strict";

// Runs the phone tests (md/plans/mobile-app-plan.md, Part 2):
//
//   npm run test:mobile          the emulator runs with no window
//   npm run test:mobile:headed   the emulator's window is shown
//   npm run test:mobile:smoke, :sanity, :functional   one type of test alone
//                                (the folders in tests/mobile/), and :headed
//   npm run test:mobile -- --spec tests/mobile/<folder>/<file>.spec.ts   one file
//   npm run test:mobile:py       the Python phone tests (Part 6): Appium
//                                started here, then pytest with
//                                config/pytest-mobile.ini (and :headed)
//   npm run test:mobile:runner   the second app's tests, Test Runner's
//                                (mobile-runner/, tests/mobile-runner/,
//                                md/plans/runner-app-plan.md), and :headed
//   npm run mobile:runner:build  only builds that app
//   npm run mobile:live, npm run mobile:runner:live
//                                build the second version of either app, which
//                                talks to the live site (Part 6c of that plan)
//   npm run mobile:runner:phone  the same Test Runner Live for a real Android
//                                phone (Part 7): its chip (arm64) and the
//                                emulator's, to check it there first, signed with
//                                a key of its own kept in mobile-runner/.phone-key/
//                                (made on the first build, never in git), and
//                                copied to the Desktop
//
// There are two apps: the bank's, in mobile/, and the test runner's, in
// mobile-runner/ (--runner). The test tools (Appium, WebdriverIO) are in
// mobile/ only and serve both. --build stops after the app is built.
//
// 1. Finds the Android tools and Java (Part 1 put them on this PC).
// 2. Installs the app's packages in mobile/ when they are missing.
// 3. Installs Appium's Android driver into mobile/.appium/ when missing.
// 4. Builds the app (the APK) when its files changed since the last build.
// 5. Starts the emulator when none is running, and waits until it has booted.
//    The phone's Play Store is off while the tests run (its updates close apps).
// 6. Runs WebdriverIO (framework/mobile/wdio.conf.ts): the run's own bank,
//    adb reverse, Appium, the tests and their [RESULT] blocks. For --runner,
//    wdio.runner.conf.ts: each test starts a test runner of its own.
// 7. Turns the Play Store on again and stops what it started: the emulator
//    (only if it started it) and adb's helper. Gradle runs with no daemon, so
//    nothing of it stays behind.
//
// It prints how long each part took. This run's logs go to .artifacts/mobile/.

// Files, paths, hashing and child processes.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawn, spawnSync } = require("node:child_process");
// Waits for a program's ready line (Appium, for the Python tests).
const { waitForReadyLine } = require("../ready-line");

// The repository, the folder of the test tools (the bank app's), the app this
// run is about, the built app, and this run's logs.
const ROOT = path.resolve(__dirname, "..", "..");
const MOBILE = path.join(ROOT, "mobile");
const runnerApp = process.argv.includes("--runner");
const live = process.argv.includes("--live");
// --phone: the live app for a real phone (with --runner --live only).
const phone = process.argv.includes("--phone");
if (phone && !(live && process.argv.includes("--runner"))) {
  console.error(
    "--phone builds the Test Runner's live app: use npm run mobile:runner:phone",
  );
  process.exit(1);
}
const buildOnly = live || process.argv.includes("--build");
const APP = runnerApp ? path.join(ROOT, "mobile-runner") : MOBILE;
const ANDROID_DIR = path.join(APP, "android");
const APK = path.join(
  ANDROID_DIR,
  "app",
  "build",
  "outputs",
  "apk",
  "release",
  "app-release.apk",
);
const OUT = path.join(ROOT, ".artifacts", "mobile");
// The emulator's own output, when this script starts it (outside OUT, which
// is emptied before the tests).
const EMULATOR_LOG = path.join(ROOT, ".artifacts", "mobile-emulator.log");

// Where a live app ends up, apart from the one the tests install, and where the
// tests' Android project waits while a live one is made.
const LIVE_APK = path.join(
  ROOT,
  ".artifacts",
  "live",
  runnerApp ? "TestRunnerLive.apk" : "SandboxBankLive.apk",
);
const PARKED_DIR = path.join(APP, ".android-local");
// The phone app's signing key and its password, made once on this PC and kept
// out of git (mobile-runner/.gitignore): every update must be signed with the
// same key, or the phone refuses it. The signed app, and its copy on the Desktop.
const KEY_DIR = path.join(APP, ".phone-key");
const KEY_FILE = path.join(KEY_DIR, "test-runner.jks");
const KEY_PASSWORD = path.join(KEY_DIR, "password.txt");
const PHONE_APK = path.join(ROOT, ".artifacts", "live", "TestRunner-phone.apk");
const DESKTOP_APK = path.join(
  require("node:os").homedir(),
  "Desktop",
  "TestRunner.apk",
);

// What the last build was made from (gitignored), and where Appium keeps its
// driver: in the project, not the user's own folder.
const HASH_FILE = path.join(APP, ".build-hash");
const APPIUM_HOME = path.join(MOBILE, ".appium");

// Appium's Android driver, pinned (7 days old when picked, 2026-12-13).
const DRIVER = "appium-uiautomator2-driver@10.5.0";

// The emulator phone Android Studio made in Part 1; MOBILE_AVD picks another.
const AVD = process.env.MOBILE_AVD || "Medium_Phone_API_37.0";

// This PC, and whether to show the emulator's window.
const isWindows = process.platform === "win32";
const headed = process.argv.includes("--headed");
// --py: the phone's Python tests (Part 6) instead of the TypeScript ones.
const python = process.argv.includes("--py");
// The settings file of the app's tests.
const WDIO_CONFIG = runnerApp ? "wdio.runner.conf.ts" : "wdio.conf.ts";

// The Python tests' interpreter (npm run py:setup makes .venv), their pinned
// packages, and Appium's own program, which they need started for them.
const PYTHON = isWindows
  ? path.join(ROOT, ".venv", "Scripts", "python.exe")
  : path.join(ROOT, ".venv", "bin", "python");
const PY_REQUIREMENTS = path.join(
  ROOT,
  "config",
  "python-mobile-requirements.txt",
);
const APPIUM_PROGRAM = path.join(MOBILE, "node_modules", "appium", "index.js");

// Says what the script is doing, in one line.
function say(text) {
  console.log(`[mobile] ${text}`);
}

// Minutes since a moment, to one decimal.
function minutesSince(start) {
  return ((Date.now() - start) / 60_000).toFixed(1);
}

// The first folder in the list that exists, or "".
function firstExisting(list) {
  return list.find((dir) => dir && fs.existsSync(dir)) || "";
}

// 1. The Android tools: the user's setting, or where Android Studio puts them.
const SDK = firstExisting([
  process.env.ANDROID_HOME,
  process.env.ANDROID_SDK_ROOT,
  isWindows && process.env.LOCALAPPDATA
    ? path.join(process.env.LOCALAPPDATA, "Android", "Sdk")
    : "",
  path.join(require("node:os").homedir(), "Android", "Sdk"),
]);

// Java 17: the setting, or Microsoft's build where its installer puts it.
function findJava() {
  if (process.env.JAVA_HOME && fs.existsSync(process.env.JAVA_HOME)) {
    return process.env.JAVA_HOME;
  }
  const base = "C:\\Program Files\\Microsoft";
  if (!isWindows || !fs.existsSync(base)) return "";
  const jdks = fs
    .readdirSync(base)
    .filter((name) => name.startsWith("jdk-17"))
    .sort();
  return jdks.length ? path.join(base, jdks[jdks.length - 1]) : "";
}
const JAVA = findJava();

// adb and the emulator, from the Android tools.
const ADB = path.join(SDK, "platform-tools", isWindows ? "adb.exe" : "adb");
const EMULATOR = path.join(
  SDK,
  "emulator",
  isWindows ? "emulator.exe" : "emulator",
);

// Every program below runs with the Android tools, Java and Appium's folder.
const ENV = {
  ...process.env,
  // Which address the app is built with (metro.config.js, app.config.js): only
  // --live says live, whatever this PC's own settings are.
  APP_TARGET: live ? "live" : "local",
  ANDROID_HOME: SDK,
  ANDROID_SDK_ROOT: SDK,
  JAVA_HOME: JAVA,
  APPIUM_HOME,
  PATH: [
    path.join(SDK, "platform-tools"),
    path.join(JAVA, "bin"),
    process.env.PATH,
  ]
    .filter(Boolean)
    .join(path.delimiter),
};

// Runs a program with its output on the screen and returns its exit code. A
// Windows .cmd or .bat file is started through cmd.exe, which Node needs.
function run(command, args, options = {}) {
  const viaCmd = isWindows && /\.(cmd|bat)$/i.test(command);
  const result = viaCmd
    ? spawnSync("cmd.exe", ["/d", "/s", "/c", command, ...args], {
        stdio: "inherit",
        shell: false,
        env: ENV,
        ...options,
      })
    : spawnSync(command, args, {
        stdio: "inherit",
        shell: false,
        env: ENV,
        ...options,
      });
  if (result.error) {
    console.error(result.error.message);
    return 1;
  }
  return result.status ?? 1;
}

// Runs adb quietly and returns what it printed.
function adb(args) {
  const result = spawnSync(ADB, args, { encoding: "utf8", env: ENV });
  return (result.stdout || "").trim();
}

// Stops with a plain reason.
function fail(text) {
  console.error(`[mobile] ${text}`);
  process.exit(1);
}

// The Python tests are the bank app's only.
if (runnerApp && python) fail("The Test Runner app has no Python tests.");

// Checks the tools are there before anything starts.
if (!SDK || !fs.existsSync(ADB) || !fs.existsSync(EMULATOR)) {
  fail(
    "The Android tools are missing. Install them first (Part 1 of md/plans/mobile-app-plan.md).",
  );
}
if (!JAVA) fail("Java 17 is missing. Install it first (Part 1 of the plan).");

// 2. The packages, in mobile/ (the test tools are there) and in the app's own
// folder. The root's are never touched.
for (const dir of new Set([MOBILE, APP])) {
  if (fs.existsSync(path.join(dir, "node_modules"))) continue;
  say(`npm ci in ${path.basename(dir)}/ (its packages, once)`);
  const code = run(isWindows ? "npm.cmd" : "npm", ["ci"], { cwd: dir });
  if (code !== 0) process.exit(code);
}

// 2b. For --py: .venv, and the phone's Python packages in it, installed from
// their pinned file with every SHA256 checked when Appium's client is missing.
if (python) {
  if (!fs.existsSync(PYTHON)) fail("No .venv yet. Run npm run py:setup first.");
  const has = spawnSync(PYTHON, ["-c", "import appium"], { env: ENV });
  if (has.status !== 0) {
    say("pip install the phone's Python packages (pinned, hash-checked)");
    const code = run(PYTHON, [
      "-m",
      "pip",
      "install",
      "--disable-pip-version-check",
      "--require-hashes",
      "--only-binary=:all:",
      "-r",
      PY_REQUIREMENTS,
    ]);
    if (code !== 0) process.exit(code);
  }
}

// 3. Appium's Android driver, pinned, in mobile/.appium/.
const driverDir = path.join(
  APPIUM_HOME,
  "node_modules",
  "appium-uiautomator2-driver",
);
if (!buildOnly && !fs.existsSync(driverDir)) {
  say(`installing Appium's Android driver (${DRIVER}) into mobile/.appium/`);
  const appium = path.join(MOBILE, "node_modules", "appium", "index.js");
  const code = run(
    process.execPath,
    [appium, "driver", "install", "--source=npm", DRIVER],
    {
      cwd: MOBILE,
    },
  );
  if (code !== 0) process.exit(code);
}

// 4. The app: rebuilt only when its files changed since the last build.
// The files the app is made from. Changes to the native ones (settings,
// packages, pictures) also regenerate the android/ folder.
function filesUnder(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? filesUnder(full) : [full];
  });
}
function hashOf(files) {
  const hash = crypto.createHash("sha256");
  for (const file of files.sort()) {
    hash.update(path.relative(APP, file));
    hash.update(fs.readFileSync(file));
  }
  return hash.digest("hex");
}
const nativeFiles = [
  "app.json",
  "app.config.js",
  "package.json",
  "package-lock.json",
]
  .map((name) => path.join(APP, name))
  .concat(filesUnder(path.join(APP, "assets")))
  .concat(filesUnder(path.join(APP, "plugins")));
const codeFiles = ["App.tsx", "index.ts", "metro.config.js"]
  .map((name) => path.join(APP, name))
  .concat(filesUnder(path.join(APP, "src")));
const now = {
  native: hashOf(nativeFiles),
  all: hashOf([...nativeFiles, ...codeFiles]),
};
const last = fs.existsSync(HASH_FILE)
  ? JSON.parse(fs.readFileSync(HASH_FILE, "utf8"))
  : {};

// The android/ folder, made fresh from app.json.
function prebuild() {
  say("expo prebuild (the Android project, from app.json)");
  const expo = path.join(APP, "node_modules", "expo", "bin", "cli");
  return run(
    process.execPath,
    [expo, "prebuild", "--platform", "android", "--no-install", "--clean"],
    { cwd: APP, env: { ...ENV, CI: "1" } },
  );
}

// The app itself.
function assemble() {
  // The release APK, with the JavaScript packed inside. No Gradle or Kotlin
  // daemon, so no helper is left running afterwards. Gradle's full path:
  // Windows may be set not to run programs from the current folder
  // (NoDefaultCurrentDirectoryInExePath). Only the emulator's chip type
  // (x86_64): about four times faster than all four, and the tests never run
  // on a real phone. --phone: a real phone's (arm64) as well, so the very file
  // that goes to the phone can be opened on the emulator first (the emulator
  // can't run the phone's chip alone: it looks for its own).
  say(
    `building the ${live ? "live " : ""}app (gradlew assembleRelease, for ${phone ? "a real phone" : "the emulator"})`,
  );
  return run(
    path.join(ANDROID_DIR, isWindows ? "gradlew.bat" : "gradlew"),
    [
      "assembleRelease",
      "--no-daemon",
      "-Pkotlin.compiler.execution.strategy=in-process",
      `-PreactNativeArchitectures=${phone ? "arm64-v8a,x86_64" : "x86_64"}`,
      "--console=plain",
    ],
    { cwd: ANDROID_DIR, env: { ...ENV, NODE_ENV: "production" } },
  );
}

// A live build that was stopped halfway left the tests' Android project parked:
// it goes back first.
if (fs.existsSync(PARKED_DIR)) {
  fs.rmSync(ANDROID_DIR, { recursive: true, force: true });
  fs.renameSync(PARKED_DIR, ANDROID_DIR);
}

let buildMinutes = "0.0 (no change)";
if (!live && (!fs.existsSync(APK) || last.all !== now.all)) {
  const buildStart = Date.now();
  // Made fresh when the native files changed.
  if (!fs.existsSync(ANDROID_DIR) || last.native !== now.native) {
    const code = prebuild();
    if (code !== 0) process.exit(code);
  }
  const code = assemble();
  if (code !== 0) process.exit(code);
  fs.writeFileSync(HASH_FILE, JSON.stringify(now));
  buildMinutes = minutesSince(buildStart);
}

// --phone: the signing key, made the first time (Java's keytool), with a random
// password in a file next to it. Neither is ever printed or passed on a command
// line: both tools read the password from the file.
function phoneKey() {
  if (fs.existsSync(KEY_FILE) && fs.existsSync(KEY_PASSWORD)) return 0;
  say(
    "making the phone app's signing key (once, kept in mobile-runner/.phone-key/)",
  );
  fs.mkdirSync(KEY_DIR, { recursive: true });
  fs.writeFileSync(KEY_PASSWORD, crypto.randomBytes(24).toString("base64url"));
  return run(path.join(JAVA, "bin", isWindows ? "keytool.exe" : "keytool"), [
    "-genkeypair",
    "-keystore",
    KEY_FILE,
    "-storetype",
    "PKCS12",
    "-storepass:file",
    KEY_PASSWORD,
    "-alias",
    "test-runner",
    "-keyalg",
    "RSA",
    "-keysize",
    "2048",
    "-validity",
    "10000",
    "-dname",
    "CN=Test Runner, O=Agents-Sandbox",
  ]);
}

// --phone: signs the built app with that key (the Android tools' apksigner,
// newest build-tools), then checks the signature.
function signForPhone() {
  const tools = path.join(SDK, "build-tools");
  const newest = fs
    .readdirSync(tools)
    .filter((name) => /^\d/.test(name))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .pop();
  const apksigner = path.join(
    tools,
    newest,
    isWindows ? "apksigner.bat" : "apksigner",
  );
  fs.mkdirSync(path.dirname(PHONE_APK), { recursive: true });
  const signed = run(apksigner, [
    "sign",
    "--ks",
    KEY_FILE,
    "--ks-pass",
    `file:${KEY_PASSWORD}`,
    "--out",
    PHONE_APK,
    APK,
  ]);
  if (signed !== 0) return signed;
  return run(apksigner, ["verify", "--print-certs", PHONE_APK]);
}

// --live: the second version of the app. The tests' Android project is put aside
// and comes back whatever happens, so their app is never the live one.
if (live) {
  const buildStart = Date.now();
  let code = 1;
  if (phone && phoneKey() !== 0) process.exit(1);
  if (fs.existsSync(ANDROID_DIR)) fs.renameSync(ANDROID_DIR, PARKED_DIR);
  try {
    code = prebuild() || assemble();
    if (code === 0 && phone) {
      code = signForPhone();
      if (code === 0) fs.copyFileSync(PHONE_APK, DESKTOP_APK);
    } else if (code === 0) {
      fs.mkdirSync(path.dirname(LIVE_APK), { recursive: true });
      fs.copyFileSync(APK, LIVE_APK);
    }
  } finally {
    fs.rmSync(ANDROID_DIR, { recursive: true, force: true });
    if (fs.existsSync(PARKED_DIR)) fs.renameSync(PARKED_DIR, ANDROID_DIR);
  }
  if (code !== 0) process.exit(code);
  say(
    phone
      ? `${DESKTOP_APK} is ready for the phone, build ${minutesSince(buildStart)} min`
      : `${path.relative(ROOT, LIVE_APK)} is ready, build ${minutesSince(buildStart)} min`,
  );
  process.exit(0);
}

// --build: the app is ready, and nothing else was asked for.
if (buildOnly) {
  say(`${path.relative(ROOT, APK)} is ready, build ${buildMinutes} min`);
  process.exit(0);
}

// 5. The emulator: one already running is used and left running; otherwise
// this script starts one and stops it at the end.
function runningEmulators() {
  const emulators = adb(["devices"])
    .split("\n")
    .map((line) => line.trim().split(/\s+/))
    .filter(([serial]) => serial.startsWith("emulator-"));
  // One that is open but "offline" is answering adb's helper, which has only
  // just started (the last run stopped it): wait for it, or a second emulator
  // would be started over it and stop at once (found 2026-12-20). adb's own
  // wait, which ends the moment the phone answers.
  for (const device of emulators.filter(([, state]) => state === "offline")) {
    spawnSync(ADB, ["-s", device[0], "wait-for-device"], {
      env: ENV,
      timeout: 60_000,
    });
    device[1] = adb(["-s", device[0], "get-state"]);
  }
  return emulators
    .filter(([, state]) => state === "device")
    .map(([serial]) => serial);
}

// Waits for the emulator to print the line it prints once Android has booted
// ("INFO | Boot completed in 23456 ms"). Resolves the moment it arrives,
// rejects at once if the emulator stops first, and gives up only after
// `timeoutMs`, the upper bound that never slows a boot that works.
function bootLine(child, timeoutMs) {
  return new Promise((resolve, reject) => {
    let output = "";
    const finish = (error) => {
      clearTimeout(deadline);
      child.stdout.off("data", onData);
      child.stderr.off("data", onData);
      child.off("exit", onExit);
      if (error) reject(error);
      else resolve();
    };
    const onData = (chunk) => {
      output += chunk;
      if (/Boot completed/.test(output)) finish();
    };
    const onExit = (code) =>
      finish(new Error(`the emulator stopped while starting (exit ${code})`));
    const deadline = setTimeout(
      () =>
        finish(
          new Error(
            `the emulator did not finish booting in ${timeoutMs / 60_000} minutes`,
          ),
        ),
      timeoutMs,
    );
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.once("exit", onExit);
  });
}

let serial = runningEmulators()[0];
let emulatorProcess = null;
let emulatorMinutes = "0.0 (already running)";
// Appium, when this script starts it for the Python tests.
let appiumProcess = null;

// The phone's Play Store, off while the tests run and on again after them. About
// two minutes after every start it updates the phone's own apps, and when it
// updates Android's web component (WebView), Android closes every app that uses
// it, the tested ones too: a sign-in was cut off in the middle and the phone's
// home screen was there instead (found 2026-12-25). No test needs the store:
// the apps are installed from this computer.
const PLAY_STORE = "com.android.vending";
let playStoreTurnedOff = false;
function playStoreIsOn() {
  return adb(["-s", serial, "shell", "pm", "list", "packages", "-e"])
    .split(/\s+/)
    .includes(`package:${PLAY_STORE}`);
}
function turnPlayStoreOff() {
  // A phone without one, or with it off already, is left as it is.
  if (!playStoreIsOn()) return;
  playStoreTurnedOff = true;
  adb(["-s", serial, "shell", "pm", "disable-user", "--user", "0", PLAY_STORE]);
  if (!playStoreIsOn()) return;
  cleanUp();
  fail(
    "the phone's Play Store could not be turned off: its updates close the app in the middle of a test",
  );
}

// Stops what this script started, once, and turns the Play Store on again.
let cleanedUp = false;
function cleanUp() {
  if (cleanedUp) return;
  cleanedUp = true;
  if (appiumProcess) appiumProcess.kill();
  if (playStoreTurnedOff)
    adb(["-s", serial, "shell", "pm", "enable", PLAY_STORE]);
  if (emulatorProcess && serial) {
    say(`stopping the emulator ${serial}`);
    adb(["-s", serial, "emu", "kill"]);
  }
  // adb leaves a helper running after its first use; stop it.
  adb(["kill-server"]);
}
process.on("SIGINT", () => {
  cleanUp();
  process.exit(130);
});

// The Python tests (Part 6): Appium started on this computer only, waited
// for by the line it prints once it listens (never the clock), then pytest
// with the phone's own settings (config/pytest-mobile.ini), the helpers on
// the path and UTF-8 out, like scripts/python/test.js. Appium's output goes
// to its own log. Returns pytest's exit code.
async function runPythonTests(passOn) {
  say("starting Appium on 127.0.0.1:4723");
  appiumProcess = spawn(
    process.execPath,
    [APPIUM_PROGRAM, "--address", "127.0.0.1", "--port", "4723"],
    { stdio: ["ignore", "pipe", "pipe"], env: ENV, cwd: MOBILE },
  );
  const appiumLog = fs.createWriteStream(path.join(OUT, "appium-py.log"));
  appiumProcess.stdout.pipe(appiumLog, { end: false });
  appiumProcess.stderr.pipe(appiumLog, { end: false });
  appiumProcess.once("exit", () => appiumLog.end());
  try {
    await waitForReadyLine(
      appiumProcess,
      /listener started on/,
      60_000,
      "Appium",
    );
  } catch (error) {
    cleanUp();
    fail(error.message);
  }
  console.log("\n> pytest -c config/pytest-mobile.ini");
  return run(
    PYTHON,
    [
      "-m",
      "pytest",
      "-c",
      path.join("config", "pytest-mobile.ini"),
      "--rootdir",
      ".",
      `--junitxml=${path.join(".artifacts", "mobile", "junit-py.xml")}`,
      ...passOn,
    ],
    {
      cwd: ROOT,
      env: {
        ...ENV,
        MOBILE_UDID: serial,
        PYTHONDONTWRITEBYTECODE: "1",
        PYTHONUTF8: "1",
        PYTHONIOENCODING: "utf-8",
        PYTHONPATH: [path.join(ROOT, "framework", "python"), ENV.PYTHONPATH]
          .filter(Boolean)
          .join(path.delimiter),
      },
    },
  );
}

(async () => {
  if (!serial) {
    const emulatorStart = Date.now();
    say(`starting the emulator ${AVD}${headed ? "" : " (no window)"}`);
    emulatorProcess = spawn(
      EMULATOR,
      [
        "-avd",
        AVD,
        "-no-snapshot-save",
        "-no-boot-anim",
        ...(headed ? [] : ["-no-window"]),
        // Extra flags from the caller, never set on the PC: the runner's
        // GitHub job sets software graphics and no sound, because GitHub's
        // machines have neither a screen nor a sound card
        // (.github/workflows/remote-test-runner.yml).
        ...(process.env.MOBILE_EMULATOR_ARGS || "")
          .split(/\s+/)
          .filter(Boolean),
      ],
      { stdio: ["ignore", "pipe", "pipe"], env: ENV },
    );
    // Its output goes to a log of its own (OUT is emptied before the tests),
    // and is read as it comes for the line it prints once Android has booted.
    fs.mkdirSync(path.dirname(EMULATOR_LOG), { recursive: true });
    const emulatorLog = fs.createWriteStream(EMULATOR_LOG);
    emulatorProcess.stdout.pipe(emulatorLog, { end: false });
    emulatorProcess.stderr.pipe(emulatorLog, { end: false });
    emulatorProcess.once("exit", () => emulatorLog.end());

    // Wait for "Boot completed" (up to 8 minutes, for GitHub's machines with
    // software graphics; the PC boots in about 20 seconds and never waits for
    // the limit; a stop before it fails at once), then for adb to see the
    // phone, then check once that Android says it booted. Events only, no
    // polling and no pause (the iron rule against flaky tests, 2026-12-13).
    try {
      await bootLine(emulatorProcess, 480_000);
    } catch (error) {
      cleanUp();
      fail(`${error.message} (its log: ${path.relative(ROOT, EMULATOR_LOG)})`);
    }
    adb(["wait-for-device"]);
    serial = runningEmulators()[0];
    if (
      !serial ||
      adb(["-s", serial, "shell", "getprop", "sys.boot_completed"]) !== "1"
    ) {
      cleanUp();
      fail("the emulator said it booted, but adb does not see a booted phone");
    }
    emulatorMinutes = minutesSince(emulatorStart);
  }
  turnPlayStoreOff();
  say(`emulator ${serial} is ready`);

  // 6. The tests, after a fresh log folder: WebdriverIO, or with --py
  // Appium and pytest. Anything else on the command line goes to them, so one
  // file runs alone: npm run test:mobile -- --spec
  // tests/mobile/functional/positive/transfer.spec.ts
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const testStart = Date.now();
  const passOn = process.argv
    .slice(2)
    .filter((arg) => !["--headed", "--py", "--runner"].includes(arg));
  const status = python
    ? await runPythonTests(passOn)
    : run(
        process.execPath,
        [
          path.join(MOBILE, "node_modules", "@wdio", "cli", "bin", "wdio.js"),
          "run",
          path.join(ROOT, "framework", "mobile", WDIO_CONFIG),
          ...passOn,
        ],
        { cwd: ROOT, env: { ...ENV, MOBILE_UDID: serial } },
      );
  const testMinutes = minutesSince(testStart);

  // 7. Stop what this script started, and say how long each part took.
  cleanUp();
  say(
    `times: build ${buildMinutes} min, emulator ${emulatorMinutes} min, tests ${testMinutes} min`,
  );
  process.exit(status);
})();

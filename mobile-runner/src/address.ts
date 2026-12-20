// Where the runner is: on this PC, at its own port (DEFAULT_PORT in
// test-runner/src/config.js). On the emulator, the phone's 127.0.0.1:4300 is
// forwarded to the computer's runner by `adb reverse`, so the app is built once
// with one address and every test run still gets a runner of its own.
//
// Every build uses this file, except the live one (`npm run mobile:runner:live`),
// which takes address.live.ts in its place (metro.config.js).
export const RUNNER_URL = "http://127.0.0.1:4300";

// Where the bank is: on this PC. On the emulator, the phone's 127.0.0.1:4173 is
// forwarded to the computer's bank by `adb reverse` (scripts/mobile/test.js), so
// the app is built once with one address and every test run still gets a bank of
// its own.
//
// Every build uses this file, except the live one (`npm run mobile:live`), which
// takes address.live.ts in its place (metro.config.js).
export const BANK_URL = "http://127.0.0.1:4173";

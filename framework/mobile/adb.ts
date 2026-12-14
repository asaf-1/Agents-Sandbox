// adb, Android's own tool, for the emulator scripts/mobile/test.js chose
// (MOBILE_UDID), and the forward that gives the phone this run's bank.
// framework/mobile/wdio.conf.ts sets the forward up before the tests; a test
// that cuts the phone off the bank (no-network.spec.ts) removes it and puts it
// back with the same two calls.

// Running a program, and paths.
import { execFileSync } from "node:child_process";
import path from "node:path";

// The port the app calls on the phone (BANK_URL in mobile/src/api.ts).
export const PHONE_BANK_PORT = 4173;

// Runs adb with these arguments on the run's emulator; its output.
export function adb(...args: string[]): string {
  const sdk = process.env.ANDROID_HOME ?? "";
  const exe = path.join(
    sdk,
    "platform-tools",
    process.platform === "win32" ? "adb.exe" : "adb",
  );
  const serial = process.env.MOBILE_UDID ? ["-s", process.env.MOBILE_UDID] : [];
  return execFileSync(exe, [...serial, ...args], { encoding: "utf8" });
}

// The phone's 127.0.0.1:4173 forwarded to the run's bank on this computer.
export function forwardBank(bankPort: number): void {
  adb("reverse", `tcp:${PHONE_BANK_PORT}`, `tcp:${bankPort}`);
}

// The forward removed: the app's calls to the bank get no answer.
export function cutBank(): void {
  adb("reverse", "--remove", `tcp:${PHONE_BANK_PORT}`);
}

// The run's bank port, from the address wdio.conf.ts shared with the tests.
export function bankPort(): number {
  const url = process.env.MOBILE_BANK_URL;
  if (!url)
    throw new Error("MOBILE_BANK_URL is not set: run npm run test:mobile");
  return Number(new URL(url).port);
}

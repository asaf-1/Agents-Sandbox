// The app as the phone tests see it: its Android id, and opening it with a
// test's run key through its link (sandboxbank://open?runKey=…), the way a
// website test adds ?runKey= to a page's address.

// Adds a line to the running test's [RESULT] block.
import { fact } from "./resultBlock";

// The app's Android id (mobile/app.json, android.package).
export const APP_ID = "com.agentssandbox.sandboxbank";

// Opens the app's link with this run key; the app keeps it for every call to
// the bank and shows it at the bottom of the screen. It waits for the app's
// first screen before sending the link: a link sent while the app is still
// starting is lost (found 2026-12-13, the first run).
export async function openWithRunKey(runKey: string): Promise<void> {
  await driver.waitUntil(
    async () =>
      (await $("id=login-page").isExisting()) ||
      (await $("id=home-page").isExisting()),
    { timeout: 30_000, timeoutMsg: "the app never showed its first screen" },
  );
  const url = `sandboxbank://open?runKey=${encodeURIComponent(runKey)}`;
  fact("runKey", runKey);
  await driver.execute("mobile: deepLink", { url, package: APP_ID });
}

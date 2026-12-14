// The app as the phone tests see it: its Android id, and opening it with a
// test's run key through its link (sandboxbank://open?runKey=…), the way a
// website test adds ?runKey= to a page's address.

// Adds a line to the running test's [RESULT] block, and the screens a
// sign-in goes through.
import { fact, step } from "./resultBlock";
import { HomeScreen } from "./screens/HomeScreen";
import { LoginScreen } from "./screens/LoginScreen";

// The app's Android id (mobile/app.json, android.package).
export const APP_ID = "com.agentssandbox.sandboxbank";

// Opens the app's link with this run key; the app keeps it for every call to
// the bank and shows it at the bottom of the screen. A screen's name
// (mobile/src/links.ts) makes the link open that screen too: at once when
// signed in, after sign-in when not. It waits for the app's first screen
// before sending the link: a link sent while the app is still starting is
// lost (found 2026-12-13, the first run).
export async function openWithRunKey(
  runKey: string,
  screen?: string,
): Promise<void> {
  await driver.waitUntil(
    async () =>
      (await $("id=login-page").isExisting()) ||
      (await $("id=home-page").isExisting()),
    { timeout: 30_000, timeoutMsg: "the app never showed its first screen" },
  );
  const url =
    `sandboxbank://open?runKey=${encodeURIComponent(runKey)}` +
    (screen ? `&screen=${encodeURIComponent(screen)}` : "");
  fact("runKey", runKey);
  if (screen) fact("link", url);
  await driver.execute("mobile: deepLink", { url, package: APP_ID });
}

// Opens the app with the test's run key and signs its customer in by typing;
// done when Home has greeted them. Most tests start here.
export async function signInOnPhone(
  customer: { email: string; password: string; fullName: string },
  runKey: string,
): Promise<void> {
  const login = new LoginScreen();
  const home = new HomeScreen();
  await step("open the app with the test's run key", () =>
    openWithRunKey(runKey),
  );
  await step("sign in by typing the email and the password", async () => {
    await login.signIn(customer.email, customer.password);
    await expect(home.greeting).toHaveText(
      `Hi, ${customer.fullName.split(" ")[0]}`,
      { message: "Home greets the customer after the sign-in" },
    );
  });
}

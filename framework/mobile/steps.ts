// The steps several phone tests share: a customer of the test's own signed in,
// the way to a screen, signing out, and a bank that needs a newer app. Each is
// written here once.

// Reading the app's version, and paths.
import { readFileSync } from "node:fs";
import path from "node:path";
// The run key; adb's forward; Android's own parts; the app; the customer; a bank
// of the test's own; the result block; the screens on the way.
import { uniqueRunKey } from "../helpers/testData";
import { bankPort, forwardBank } from "./adb";
import { bringAppBack, closeApp, scrollTo } from "./android";
import { openWithRunKey, signInOnPhone } from "./app";
import { signUpCustomer, type Customer } from "./bankApi";
import { startBankServer } from "./bankServer";
import { fact, step } from "./resultBlock";
import { LoginPage } from "./pom/auth/LoginPage";
import { SignUpPage } from "./pom/auth/SignUpPage";
import { PayHomePage } from "./pom/money/PayHomePage";
import { TransferPage } from "./pom/money/TransferPage";
import { Tabs } from "./pom/shell/Tabs";
import { ProfilePage } from "./pom/you/ProfilePage";

// A customer of the test's own, signed in on the phone under a run key of the
// test's own. The label names both.
export async function signedIn(
  label: string,
  fullName?: string,
): Promise<Customer> {
  const customer = await step("sign up a customer of this test's own", () =>
    signUpCustomer(fullName),
  );
  await signInOnPhone(customer, uniqueRunKey(label));
  return customer;
}

// Opens a screen from its line in the More tab, scrolling to the line (up, when
// More was left further down).
export async function openFromMore(
  line: string,
  direction: "down" | "up" = "down",
): Promise<void> {
  const tabs = new Tabs();
  await tabs.more.click();
  await (await scrollTo(tabs.moreLine(line), direction)).click();
}

// Opens the app signed out, on Create an account.
export function openCreateAccount(runKey: string): Promise<void> {
  return step("open the app and go to Create an account", async () => {
    await openWithRunKey(runKey);
    await new LoginPage().signUpLink.click();
    await expect(new SignUpPage().page).toBeDisplayed({
      message: "the link on Sign in opens Create an account",
    });
  });
}

// Signs out from Profile, at the bottom of its screen.
export function signOut(): Promise<void> {
  const profile = new ProfilePage();
  return step("sign out from Profile", async () => {
    await new Tabs().openMore("profile");
    await profile.page.waitForDisplayed();
    await (await scrollTo(profile.signOut)).click();
    await expect(new LoginPage().page).toBeDisplayed({
      message: "signing out shows Sign in",
    });
  });
}

// The customer signed in on the phone, on the transfer form.
export async function openTransferForm(
  customer: Customer,
  label: string,
): Promise<void> {
  await signInOnPhone(customer, uniqueRunKey(label));
  await step("open Pay, then Send money", async () => {
    await new Tabs().pay.click();
    await new PayHomePage().transfer.click();
    await expect(new TransferPage().to).toBeDisplayed({
      message: "the transfer form is open",
    });
  });
}

// The app's version, from the one place it is written (mobile/app.json).
const APP_JSON = path.resolve(__dirname, "..", "..", "mobile", "app.json");
export const appVersion: string = JSON.parse(readFileSync(APP_JSON, "utf8"))
  .expo.version;

// Runs `check` with the app opened on a bank of this test's own that serves only
// newer apps (BANK_OLDEST_APP_VERSION one major version above the app's), and
// gives it the version that bank needs. The phone goes back to the run's bank,
// always, even when the check fails, and the test's bank stops.
export async function onBankThatNeedsNewerApp(
  check: (needs: string) => Promise<void>,
): Promise<void> {
  const needs = `${Number(appVersion.split(".")[0]) + 1}.0.0`;
  fact("app version", appVersion);
  fact("bank needs", needs);
  const strict = await step(
    "start a bank of this test's own that serves only newer apps",
    () =>
      startBankServer({
        settings: { BANK_OLDEST_APP_VERSION: needs },
        logName: "bank-app-version.log",
      }),
  );
  try {
    // The app opened on that bank: its first call is refused as too old.
    await step(
      "close the app, point the phone at that bank, open the app",
      async () => {
        await closeApp();
        forwardBank(strict.port);
        await bringAppBack();
      },
    );
    await check(needs);
  } finally {
    forwardBank(bankPort());
    await strict.stop();
  }
}

// Appium's own idle limit (milliseconds), and the low one for a screen that
// never rests.
const IDLE_DEFAULT = 10_000;
const IDLE_COUNTING = 100;

// Runs `steps` on a screen that changes every second. The Trade screen counts a
// held price down, so Android never has a still screen, and Appium would wait its
// 10-second idle limit before every step. The limit is low meanwhile and put back
// afterwards, always; what is waited for is each element, never the clock.
export async function whileTheScreenCounts(
  steps: () => Promise<void>,
): Promise<void> {
  try {
    await driver.updateSettings({ waitForIdleTimeout: IDLE_COUNTING });
    await steps();
  } finally {
    await driver.updateSettings({ waitForIdleTimeout: IDLE_DEFAULT });
  }
}

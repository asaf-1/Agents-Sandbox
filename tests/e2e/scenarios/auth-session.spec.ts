// seed: tests/e2e/seed.spec.ts
//
// Auth + session scenarios on the bank's back-office sign-in (/app/account),
// in the authenticated project: it runs with the back-office Admin
// storageState from auth.setup.ts. These are POSITIVE CONTROLS that prove the
// sign-in works deterministically and light up the auth-or-session surface
// the diagnostician/reporter classify. (Until 2026-11-20 they ran on the
// original demo site's /login and /profile pages.)
//
// Determinism: each test arms drift under its OWN runKey (uniqueRunKey, new
// for every test, copy and run) and opens the page with it; afterEach clears
// that runKey only (never a full reset — that would clobber the shared Admin
// session under fullyParallel).
// The signed-out tests start from an empty storageState of their own.

/** Playwright's test tools with the framework's page objects and the [RESULT] block. */
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/appTest";
// A run key of the test's own, so no two tests (or copies of one) share one.
import { uniqueRunKey } from "../../../framework/helpers/bank";
// The bank's API, every call in one place.
import { BankApi } from "../../../framework/api/BankApi";

test.describe("Auth session", () => {
  // A run key of each test's own, new for every test, every copy and every
  // run (never test.info().testId, which every copy of a test shares).
  let runKey = "";
  test.beforeEach(() => {
    runKey = uniqueRunKey("auth-session");
  });

  // After each test, clear only the flags this test armed.
  test.afterEach(async ({ page }) => {
    await new BankApi(page.request).testHooks.clearFlags(runKey);
  });

  test.describe("signed out", () => {
    // These two start with no session at all.
    test.use({ storageState: { cookies: [], origins: [] } });

    // The back-office form signs Alice in, and the page says so.
    test("signs in from the back-office form and shows who is signed in", async ({
      accountPage,
    }) => {
      expected(
        "after signing in as alice@demo.local: 'Signed in as Alice Northwind (Admin)'",
      );
      await accountPage.goto(runKey);
      await expect(accountPage.guest, "a guest first").toBeVisible();
      await accountPage.signIn("alice@demo.local", "demo1234");
      await expect(accountPage.signedInAs, "signed in").toHaveText(
        "Signed in as Alice Northwind (Admin)",
      );
    });

    // A wrong password shows an error under the form.
    test("rejects wrong credentials with an inline error", async ({
      accountPage,
    }) => {
      expected("'Invalid email or password.', still a guest");
      await accountPage.goto(runKey);
      await accountPage.signIn("alice@demo.local", "wrong-password");
      await expect(accountPage.signInError, "the error").toHaveText(
        "Invalid email or password.",
      );
      await expect(accountPage.guest, "still a guest").toBeVisible();
    });
  });

  // The saved Admin session shows on the sign-in status page.
  test("authenticated admin sees who is signed in on the sign-in status page", async ({
    accountPage,
    page,
  }) => {
    expected(
      "'Signed in as Alice Northwind (Admin)' on /app/account, with Sign out",
    );
    await accountPage.goto(runKey);
    await expect(accountPage.signedInAs, "the saved session").toHaveText(
      "Signed in as Alice Northwind (Admin)",
    );
    await expect(accountPage.signoutButton, "with Sign out").toBeVisible();
  });

  // With an expired session armed for this test, the page says so and offers
  // the sign-in again.
  test("an expired session shows the sign-in-again state (auth-or-session)", async ({
    accountPage,
    page,
  }) => {
    expected(
      "with authRequired and sessionExpired armed: 'no longer valid' and the sign-in form",
    );
    // Arm the flags under this test's own run key, and open the page with it.
    fact("runKey", runKey);
    await new BankApi(page.request).testHooks.armFlags({
      data: { runKey, flags: { authRequired: true, sessionExpired: true } },
    });

    await accountPage.goto(runKey);

    await expect(accountPage.expired, "the session is expired").toContainText(
      "no longer valid",
    );
    await expect(accountPage.signInForm, "sign in again").toBeVisible();
  });
});

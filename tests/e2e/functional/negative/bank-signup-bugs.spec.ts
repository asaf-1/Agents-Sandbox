// The types of a request context and a browser page.
import type { APIRequestContext, Page } from "@playwright/test";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test as base,
} from "../../../../framework/fixtures/resultBlock";
// A status check that says what the server answered.
import { expectStatus } from "../../../../framework/helpers/apiCheck";
// The test password, and an email and a run key nobody else has.
import { PASSWORD, uniqueEmail } from "../../../../framework/helpers/bank";
// The website's own forms: sign up, log in, log out.
import {
  logOutWithMenu,
  signInWithForm,
  signUpWithForm,
} from "../../../../framework/helpers/bankUi";
// The page objects of the screens used here, shared with the other tests.
import { DevicesPage } from "../../../../framework/pom/you/DevicesPage";
import { EditProfilePage } from "../../../../framework/pom/you/EditProfilePage";
import { LoginPage } from "../../../../framework/pom/auth/LoginPage";
import { ProfilePage } from "../../../../framework/pom/you/ProfilePage";
import { SignUpPage } from "../../../../framework/pom/auth/SignUpPage";
// The bank's API, every call in one place.
import { BankApi } from "../../../../framework/api/BankApi";

// Five planted bugs in signing up and for people who already have an account
// (Asaf, 2026-12-20: "add some planted bugs regarding the existing user and
// signup"). Each is armed for one run key only and touches only the account of
// whoever armed it. Every test makes its own people, and shows the bug with the
// run key and the right answer without it. First through the bank's API, then on
// the website; in the phone app: tests/mobile/functional/negative/signup-bugs.spec.ts.

// Opens a browser of its own for each person: their cookies are theirs.
const test = base.extend<{ visitor: () => Promise<APIRequestContext> }>({
  visitor: async ({ playwright, baseURL }, use) => {
    const opened: APIRequestContext[] = [];
    await use(async () => {
      const made = await playwright.request.newContext({ baseURL });
      opened.push(made);
      return made;
    });
    for (const one of opened) await one.dispose();
  },
});

// Switches exactly these bugs on for this browser, as the Practice page does;
// none switches them all off.
async function practise(page: Page, ...flags: string[]): Promise<void> {
  const bankApi = new BankApi(page.request);
  fact("switched on", flags.length ? flags : "nothing");
  await expectStatus(
    await bankApi.practice.setPractice({ data: { flags } }),
    200,
    "the practice mode is set",
  );
}

// Fills Log in and sends it, whatever comes of it.
async function tryLogIn(page: Page, email: string, password: string) {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.emailInput.fill(email);
  await loginPage.passwordInput.fill(password);
  await loginPage.submitButton.click();
}

test.describe("The same planted bugs on the website", () => {
  // A new customer, through the form, and out again.
  async function newCustomerSignedOut(page: Page): Promise<string> {
    const email = await signUpWithForm(page, "Planted Person");
    await logOutWithMenu(page);
    return email;
  }

  test("bankSignupPasswordCut: signed up and welcomed, but logging in again is refused", async ({
    page,
  }) => {
    expected(
      "switched on: the new customer is welcomed, and after logging out the same password gets 'Wrong email or password.'; switched off: a new customer logs in again",
    );
    const loginPage = new LoginPage(page);
    await practise(page, "bankSignupPasswordCut");
    const locked = await newCustomerSignedOut(page);
    await tryLogIn(page, locked, PASSWORD);
    await expect(
      loginPage.error,
      "the password typed at sign-up is refused",
    ).toHaveText("Wrong email or password.");

    await practise(page);
    await signInWithForm(page, await newCustomerSignedOut(page));
  });

  // The page checks the terms itself, which is why this bug is easy to miss.
  test("bankSignupTermsIgnored: the website still asks for the terms, so here it does not show", async ({
    page,
  }) => {
    expected(
      "switched on, the form without the terms shows its message and sends nothing",
    );
    const signUpPage = new SignUpPage(page);
    await practise(page, "bankSignupTermsIgnored");
    const sent: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/bank/register")) sent.push("register");
    });
    await signUpPage.goto();
    await signUpPage.field("fullName").fill("Planted Person");
    await signUpPage.field("email").fill(uniqueEmail("terms-page"));
    await signUpPage.field("password").fill(PASSWORD);
    await signUpPage.field("confirmPassword").fill(PASSWORD);
    await signUpPage.submitButton.click();
    await expect(
      signUpPage.acceptTermsError,
      "the form asks for the terms",
    ).toBeVisible();
    expect(sent, "nothing was sent to the bank").toEqual([]);
  });

  test("bankLoginLockEarly: after one slip the right password is refused too", async ({
    page,
  }) => {
    expected(
      "switched on: a wrong password, then the right one, both 'Too many failed log-ins'; switched off: a wrong password is only wrong, and the right one gets in",
    );
    const loginPage = new LoginPage(page);
    const locked = await newCustomerSignedOut(page);
    await practise(page, "bankLoginLockEarly");
    await tryLogIn(page, locked, `${PASSWORD}-wrong`);
    await expect(
      loginPage.error,
      "locked out from the first slip",
    ).toContainText("Too many failed log-ins");
    // The right one at once, on the same page: the tests' bank locks for seconds.
    const answer = page.waitForResponse("**/api/bank/login*");
    await loginPage.passwordInput.fill(PASSWORD);
    await loginPage.submitButton.click();
    expect((await answer).status(), "the right password is refused too").toBe(
      429,
    );

    await practise(page);
    const free = await newCustomerSignedOut(page);
    await tryLogIn(page, free, `${PASSWORD}-wrong`);
    await expect(loginPage.error, "a slip is only a slip").toHaveText(
      "Wrong email or password.",
    );
    await signInWithForm(page, free);
  });

  test("bankLogoutKeepsSession: after logging out and in, Devices still has the old session", async ({
    page,
  }) => {
    expected(
      "log out and log in again: two sessions on Devices with the bug switched on, one without",
    );
    const devicesPage = new DevicesPage(page);
    for (const [flags, sessions] of [
      [["bankLogoutKeepsSession"], 2],
      [[], 1],
    ] as const) {
      await practise(page, ...flags);
      const email = await newCustomerSignedOut(page);
      await signInWithForm(page, email);
      await devicesPage.goto();
      await expect(
        devicesPage.deviceRow,
        flags.length
          ? "the session logged out of is still there"
          : "one session",
      ).toHaveCount(sessions);
      await logOutWithMenu(page);
    }
  });

  test("bankProfilePhoneLost: the page shows the phone as saved until it is loaded again", async ({
    page,
  }) => {
    expected(
      "phone and city saved: the profile shows both; after a reload the city stays, and the phone is there only with the bug switched off",
    );
    const editProfilePage = new EditProfilePage(page);
    const profilePage = new ProfilePage(page);
    const phone = "+972 50 123 4567";
    for (const broken of [true, false]) {
      await practise(page, ...(broken ? ["bankProfilePhoneLost"] : []));
      await signUpWithForm(page, "Planted Person");
      await editProfilePage.goto();
      await editProfilePage.field("phone").fill(phone);
      await editProfilePage.field("city").fill("Haifa");
      await editProfilePage.saveButton.click();
      await expect(profilePage.saved, "the page says it saved").toBeVisible();
      await expect(
        profilePage.field("phone"),
        "and shows the phone",
      ).toHaveText(phone);

      await page.reload();
      await expect(profilePage.field("city"), "the city is kept").toHaveText(
        "Haifa",
      );
      const shown = profilePage.root;
      if (broken) {
        await expect(shown, "the phone is gone").not.toContainText(phone);
      } else {
        await expect(shown, "the phone is kept").toContainText(phone);
      }
      await logOutWithMenu(page);
    }
  });
});

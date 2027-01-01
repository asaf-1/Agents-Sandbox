// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: the demo people, sign in, sign up.
import { DEMO, signIn } from "../../../../framework/helpers/bank";
// A sidebar link, with its group opened first if it is shut.
import { navLink } from "../../../../framework/helpers/nav";
// The page objects of the screens used here, shared with the other tests.
import { DeveloperPage } from "../../../../framework/pom/developers/DeveloperPage";
import { SignInPrompt } from "../../../../framework/pom/shell/SignInPrompt";
// The bank's API, every call in one place.
import { BankApi } from "../../../../framework/api/BankApi";

// The refusals of react-bank-keys.spec.ts: one type of test per file.

// The Developer page (phase A5): make a key, see the token once, use it, and
// revoke it.

test.describe("API keys (/app/developer)", () => {
  // The demo customer sees a note instead of the form; a signed-out visitor
  // reaches the page from the sidebar and is asked to sign in.
  test("a demo customer and a visitor see the notes, and the sidebar links here", async ({
    page,
  }) => {
    expected(
      "demo: the note, no key form; signed out: the sidebar link opens /app/developer with the sign-in prompt",
    );
    const bankApi = new BankApi(page.request);
    const developerPage = new DeveloperPage(page);
    const signInPrompt = new SignInPrompt(page);
    // As the demo customer.
    await signIn(page.request, DEMO.customer);
    await developerPage.goto();
    await expect(developerPage.demoNote).toBeVisible();
    await expect(developerPage.form).toHaveCount(0);

    // Signed out, through the sidebar.
    await bankApi.people.bankLogout({ data: {} });
    await page.goto("/app");
    await (await navLink(page, "nav-link-developer")).click();
    await expect(page).toHaveURL(/\/app\/developer$/);
    await expect(signInPrompt.prompt).toBeVisible();
  });
});

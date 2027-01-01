// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer } from "../../../framework/helpers/bank";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { SupportPage } from "../../../framework/pom/you/SupportPage";

// The smoke test of the Support screen (/app/support): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-support-sanity.spec.ts.

test("the Support screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'Support', the menu, and 5 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const supportPage = new SupportPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Support Screen");

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await supportPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Support",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(supportPage.form, "the form").toBeVisible();
    await expect(supportPage.subjectInput, "the subject").toBeVisible();
    await expect(supportPage.bodyInput, "the message").toBeVisible();
    await expect(supportPage.submitButton, "Send").toBeVisible();
    await expect(supportPage.ticketsEmpty, "no tickets yet").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});

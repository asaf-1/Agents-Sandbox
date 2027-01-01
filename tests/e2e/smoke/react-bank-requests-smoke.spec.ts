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
import { RequestsPage } from "../../../framework/pom/money/RequestsPage";

// The smoke test of the Requests screen (/app/bank/requests): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-requests-sanity.spec.ts.

test("the Requests screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'Requests', the menu, and 8 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const requestsPage = new RequestsPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Requests Screen");

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await requestsPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Requests",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(requestsPage.form, "the form").toBeVisible();
    await expect(requestsPage.fromInput, "who to ask").toBeVisible();
    await expect(requestsPage.amountInput, "the amount").toBeVisible();
    await expect(requestsPage.toSelect, "where it is paid").toBeVisible();
    await expect(requestsPage.memoInput, "the memo").toBeVisible();
    await expect(requestsPage.submitButton, "Ask for money").toBeVisible();
    await expect(requestsPage.incomingEmpty, "nobody asks you").toBeVisible();
    await expect(requestsPage.outgoingEmpty, "you ask nobody").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});

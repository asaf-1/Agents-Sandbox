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
import { TransferPage } from "../../../framework/pom/money/TransferPage";

// The smoke test of the Transfer screen (/app/bank/transfer): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-transfer-sanity.spec.ts.

test("the Transfer screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'Transfer', the menu, and 8 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const transferPage = new TransferPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Transfer Screen");

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await transferPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Transfer",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(transferPage.form, "the form").toBeVisible();
    await expect(
      transferPage.fromSelect,
      "the account to send from",
    ).toBeVisible();
    await expect(transferPage.toOwnButton, "My accounts").toBeVisible();
    await expect(transferPage.toOtherButton, "Another customer").toBeVisible();
    await expect(
      transferPage.toAccountSelect,
      "the account to send to",
    ).toBeVisible();
    await expect(transferPage.amountInput, "the amount").toBeVisible();
    await expect(transferPage.memoInput, "the memo").toBeVisible();
    await expect(transferPage.reviewButton, "Review transfer").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});

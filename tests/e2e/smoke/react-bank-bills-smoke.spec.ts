// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer, addPayee } from "../../../framework/helpers/bank";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { BillPayPage } from "../../../framework/pom/money/BillPayPage";

// The smoke test of the Bill pay screen (/app/bank/bills): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-bills-sanity.spec.ts.

test("the Bill pay screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'Bill pay', the menu, and 18 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const billPayPage = new BillPayPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Bills Screen");
  await addPayee(page.request);

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await billPayPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Bill pay",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(billPayPage.payeesCard, "the payees").toBeVisible();
    await expect(billPayPage.payeesList, "the saved payee").toBeVisible();
    await expect(billPayPage.payeeForm, "the new payee form").toBeVisible();
    await expect(billPayPage.payeeNameInput, "the payee's name").toBeVisible();
    await expect(
      billPayPage.payeeReferenceInput,
      "the payee's reference",
    ).toBeVisible();
    await expect(billPayPage.payeeAddButton, "Save payee").toBeVisible();
    await expect(billPayPage.payForm, "the pay form").toBeVisible();
    await expect(
      billPayPage.payFromSelect,
      "the account to pay from",
    ).toBeVisible();
    await expect(billPayPage.payPayeeSelect, "who to pay").toBeVisible();
    await expect(billPayPage.payAmountInput, "the amount").toBeVisible();
    await expect(billPayPage.payReviewButton, "Review payment").toBeVisible();
    await expect(billPayPage.schedForm, "the schedule form").toBeVisible();
    await expect(billPayPage.schedPayeeSelect, "who to schedule").toBeVisible();
    await expect(billPayPage.schedDateInput, "the date").toBeVisible();
    await expect(billPayPage.schedRepeatSelect, "how often").toBeVisible();
    await expect(billPayPage.schedAddButton, "Schedule payment").toBeVisible();
    await expect(
      billPayPage.schedEmpty,
      "no scheduled payments yet",
    ).toBeVisible();
    await expect(billPayPage.paymentsEmpty, "no payments yet").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});

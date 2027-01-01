// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// Sign-up through the form, the accounts as the Bank page shows them, and
// money read back off the page.
import {
  accountsOnPage,
  signUpWithForm,
} from "../../../../framework/helpers/bankUi";
// The page objects of the screens used here, shared with the other tests.
import { BankAccountPage } from "../../../../framework/pom/money/BankAccountPage";
import { BankPage } from "../../../../framework/pom/money/BankPage";

// The refusals of react-bank-account-page.spec.ts: one type of test per file.
// One account's own page (/app/bank/accounts/:id), used only through the page
// (md/plans/ui-only-tests-plan.md, Part A+, A10): money added on the Bank page
// shows in its balance, its history and its CSV statement; a new account opens
// with its starting amount; and another customer's account address says it
// doesn't exist.

test.describe("Account page (UI only)", { tag: "@ui-only" }, () => {
  // An account is only its owner's: someone else gets "no such account".
  test("another customer's account address says there's no such account", async ({
    page,
    browser,
    baseURL,
  }) => {
    expected(
      "the owner's Checking page shows its balance; the same address for another customer: 'There's no such account.' and no balance",
    );
    const bankAccountPage = new BankAccountPage(page);
    const ownerContext = await browser.newContext({ baseURL });
    const owner = await ownerContext.newPage();
    const ownerBankAccountPage = new BankAccountPage(owner);
    const ownerBankPage = new BankPage(owner);

    let address = "";
    await test.step("the owner signs up and opens their Checking page", async () => {
      await signUpWithForm(owner, "Private Owner");
      const [checking] = await accountsOnPage(owner);
      await ownerBankPage.viewLink(checking.id).click();
      await expect(
        ownerBankAccountPage.balance,
        "the owner sees their balance",
      ).toHaveText(checking.balance);
      address = new URL(owner.url()).pathname;
      fact("address", address);
    });

    await test.step("another customer signs up and opens the same address", async () => {
      await signUpWithForm(page, "Nosy Neighbour");
      await page.goto(address);
      await expect(
        bankAccountPage.notFound,
        "the page says the account doesn't exist for them",
      ).toContainText("There's no such account.");
      await expect(bankAccountPage.balance, "no balance is shown").toHaveCount(
        0,
      );
    });

    await ownerContext.close();
  });
});

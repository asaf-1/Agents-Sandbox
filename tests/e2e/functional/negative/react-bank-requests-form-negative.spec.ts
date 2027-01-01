// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// Sign-up through the form, the accounts as the Bank page shows them, money
// read back off the page, and the id at the end of a test id.
import {
  accountsOnPage,
  askWithForm,
  signUpWithForm,
} from "../../../../framework/helpers/bankUi";
// The page objects of the screens used here, shared with the other tests.
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { NotificationBell } from "../../../../framework/pom/shell/NotificationBell";
import { RequestsPage } from "../../../../framework/pom/money/RequestsPage";

// The refusals of react-bank-requests-form.spec.ts: one type of test per file.

// The Requests page used only through the page (md/plans/ui-only-tests-plan.md,
// Parts A3 and A11), in every direction: the form's own errors, the payer's
// Pay dialog cancelled, the asker's Cancel, the payer paying, and the payer
// declining. Two customers means two browsers, each signed up with the form;
// the payer's account number is read off their Bank page.

test.describe("Requests form (UI only)", { tag: "@ui-only" }, () => {
  // Sending the form empty: the page names both fields before anything is
  // sent.
  test("the request form names a missing account number and a missing amount", async ({
    page,
  }) => {
    expected(
      "an empty Send request: the number rule and the amount rule under their fields; nothing asked",
    );
    const requestsPage = new RequestsPage(page);

    await test.step("sign up with the form and open Requests", async () => {
      await signUpWithForm(page, "Empty Asker");
      await requestsPage.goto();
      await expect(
        requestsPage.outgoingEmpty,
        "a new customer has asked nobody",
      ).toHaveText("You haven't asked anyone yet.");
    });

    await test.step("press Send request with the fields empty", async () => {
      await requestsPage.submitButton.click();
    });

    await test.step("read the errors under the fields", async () => {
      await expect(
        requestsPage.fromError,
        "the account number's rule is named under it",
      ).toHaveText("Enter an account number like PB-1234-5678.");
      await expect(
        requestsPage.amountError,
        "the amount's rule, with an example in the customer's format",
      ).toHaveText("Enter an amount like 25.00.");
      await expect(requestsPage.sent, "nothing was sent").toHaveCount(0);
      await expect(
        requestsPage.outgoingEmpty,
        "You asked is still empty",
      ).toBeVisible();
      fact("refused", "empty account number, empty amount");
    });
  });

  // The payer says no: Declined on both sides, the asker is told, and no
  // money moves.
  test("the payer declines: Declined on both sides, the asker is told, no money moves", async ({
    page,
    browser,
    baseURL,
  }) => {
    // One of the longest UI-only tests (9.2 s on the PC): three times the
    // usual limit, so a slower GitHub runner doesn't cut it off.
    test.slow();
    expected(
      "Decline makes the payer's row Declined with no Pay; the asker's row Declined and their bell 'Your request was declined'; both Checking balances as before",
    );
    const bankPage = new BankPage(page);
    const notificationBell = new NotificationBell(page);
    const requestsPage = new RequestsPage(page);
    const payerContext = await browser.newContext({ baseURL });
    const payer = await payerContext.newPage();
    const payerBankPage = new BankPage(payer);
    const payerRequestsPage = new RequestsPage(payer);

    let payerChecking = { id: "", number: "", balance: "" };
    let askerChecking = { id: "", number: "", balance: "" };
    await test.step("the payer and the asker sign up with the form", async () => {
      await signUpWithForm(payer, "Busy Friend");
      [payerChecking] = await accountsOnPage(payer);
      await signUpWithForm(page, "Optimist");
      [askerChecking] = await accountsOnPage(page);
    });

    let requestId = "";
    await test.step("the asker asks the payer for $60.00", async () => {
      requestId = await askWithForm(page, payerChecking.number, "60.00", "Gym");
    });

    await test.step("the payer presses Decline", async () => {
      await payerRequestsPage.goto();
      await payerRequestsPage.declineButton(requestId).click();
      await expect(
        payerRequestsPage.incomingStatus(requestId),
        "the payer sees it Declined",
      ).toHaveText("Declined");
      await expect(
        payerRequestsPage.payButton(requestId),
        "a declined request can't be paid",
      ).toHaveCount(0);
    });

    await test.step("the asker sees Declined and is told", async () => {
      await requestsPage.goto();
      await expect(
        requestsPage.outgoingStatus(requestId),
        "the asker sees it Declined",
      ).toHaveText("Declined");
      await notificationBell.bellButton.click();
      await expect(
        notificationBell.allItemMenuItems.first(),
        "the asker's bell says it was declined",
      ).toContainText("Your request was declined");
      await page.keyboard.press("Escape");
    });

    await test.step("neither Checking balance moved", async () => {
      await bankPage.goto();
      await expect(
        bankPage.balance(askerChecking.id),
        "the asker got nothing",
      ).toHaveText(askerChecking.balance);
      await payerBankPage.goto();
      await expect(
        payerBankPage.balance(payerChecking.id),
        "the payer paid nothing",
      ).toHaveText(payerChecking.balance);
    });

    await payerContext.close();
  });
});

// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: the demo people, accounts, transfers, sign in, sign up.
import {
  moneyAccounts,
  signUpCustomer,
} from "../../../../framework/helpers/bank";
// A sidebar link, with its group opened first if it is shut.
import { navLink } from "../../../../framework/helpers/nav";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../../framework/pom/shell/AppShell";
import { RequestsPage } from "../../../../framework/pom/money/RequestsPage";
import { SupportInboxPage } from "../../../../framework/pom/back-office/SupportInboxPage";
// The bank's API, every call in one place.
import { BankApi } from "../../../../framework/api/BankApi";

// The refusals of react-bank-connected.spec.ts: one type of test per file.
// Sandbox Bank connected flows in the React app: two people (or a customer
// and staff), each in their own browser, and what one does appears on the
// other's screens. The other side reloads instead of waiting for the 15-second
// refresh, so the tests stay quick and deterministic.

test.describe("Sandbox Bank connected flows (/app)", () => {
  // A request the payer declines shows as Declined on both sides.
  test("a declined request shows as Declined for the one who asked", async ({
    page,
    browser,
    baseURL,
  }) => {
    expected("Declined on the payer's row and on the asker's row");
    const bankApi = new BankApi(page.request);
    const requestsPage = new RequestsPage(page);
    // The asker asks the payer for $9.99 through the API.
    await signUpCustomer(page.request, "Declined Asker");
    const [mine] = (await moneyAccounts(page.request)).accounts;
    const payerContext = await browser.newContext({ baseURL });
    const payer = await payerContext.newPage();
    const payerRequestsPage = new RequestsPage(payer);
    await signUpCustomer(payer.request, "Declining Payer");
    const [theirs] = (await moneyAccounts(payer.request)).accounts;
    const created = await bankApi.requests.askForMoney({
      data: {
        toAccountId: mine.id,
        fromAccountNumber: theirs.number,
        amountCents: 999,
      },
    });
    const { request: asked } = await created.json();
    fact("requestId", asked.id);

    // The payer declines it on their page.
    await payerRequestsPage.goto();
    await payerRequestsPage.declineButton(asked.id).click();
    await expect(payerRequestsPage.incomingStatus(asked.id)).toHaveText(
      "Declined",
    );

    // The asker's page says Declined too.
    await requestsPage.goto();
    await expect(requestsPage.outgoingStatus(asked.id)).toHaveText("Declined");
    await payerContext.close();
  });

  // A customer is refused the staff Support inbox, and only has the Support link.
  test("customers can't open the Support inbox", async ({ page }) => {
    expected(
      "the forbidden panel; no Support inbox link; the customer's Support link",
    );
    const appShell = new AppShell(page);
    const supportInboxPage = new SupportInboxPage(page);
    await signUpCustomer(page.request, "Inbox Customer");
    await supportInboxPage.goto();
    await expect(supportInboxPage.forbidden).toBeVisible();
    await expect(appShell.supportInboxLink).toHaveCount(0);
    await expect(await navLink(page, "nav-link-support")).toBeVisible();
  });
});

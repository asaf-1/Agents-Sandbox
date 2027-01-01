// The type of a browser page.
import { type Page } from "@playwright/test";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// Arms a planted bug for one runKey.
import { armFlags } from "../../../../framework/helpers/flags";
// The bank helpers: the demo people, accounts, money moves, GraphQL, sign-in.
import {
  balanceOf,
  moneyAccounts,
  signUpCustomer,
  uniqueRunKey,
  usd,
} from "../../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { TransferPage } from "../../../../framework/pom/money/TransferPage";
// The bank's API, every call in one place.
import { BankApi } from "../../../../framework/api/BankApi";

// Sandbox Bank's planted money bugs (REPORT: by design, never "fixed").
// Each test arms one flag for its own runKey, so the rest of the parallel suite
// keeps the correct behavior. Without the flag, the same steps behave
// correctly: api-bank-money.spec.ts and react-bank-money.spec.ts cover that.

// On the transfer page: pick the "to" account, type the amount, press
// Review, and wait for the summary.
async function reviewOwnTransfer(page: Page, toId: string, amount: string) {
  const transferPage = new TransferPage(page);
  fact("transfer", `${amount} to ${toId}`);
  await transferPage.toAccountSelect.selectOption(toId);
  await transferPage.amountInput.fill(amount);
  await transferPage.reviewButton.click();
  await expect(transferPage.summary).toBeVisible();
}

// How many outgoing transfers an account's history holds.
async function transfersOut(page: Page, accountId: string) {
  const bankApi = new BankApi(page.request);
  const response = await bankApi.accounts.listTransactions(accountId, {
    query: "?type=out",
  });
  return (await response.json()).total as number;
}

test.describe("Sandbox Bank planted money bugs", () => {
  // With the bug armed, the transfer page accepts a minus sign and the money
  // moves backwards.
  test("bankNegativeTransfer: a negative amount pulls money the wrong way", async ({
    page,
  }) => {
    expected(
      "with bankNegativeTransfer armed: the summary reads -$500.00, a receipt shows, Checking +50000 and Savings -50000",
    );
    const transferPage = new TransferPage(page);
    // Arm the bug; a new customer signed in on the page.
    const runKey = uniqueRunKey("transfer-negative");
    await armFlags(page.request, runKey, { bankNegativeTransfer: true });
    await signUpCustomer(page.request, "Negative Customer");
    const [checking, savings] = (await moneyAccounts(page.request)).accounts;
    fact("checking", checking.id);
    fact("savings", savings.id);

    // The form lets the minus sign through...
    await transferPage.goto(`?runKey=${runKey}`);
    await reviewOwnTransfer(page, savings.id, "-500");
    await expect(transferPage.summaryAmount).toHaveText("-$500.00");
    await transferPage.confirmButton.click();
    await expect(transferPage.receipt).toBeVisible();

    // ...and the server takes it: the sender gains, the recipient loses.
    expect(await balanceOf(page.request, checking.id)).toBe(
      checking.balanceCents + 50_000,
    );
    expect(await balanceOf(page.request, savings.id)).toBe(
      savings.balanceCents - 50_000,
    );
  });

  // With the bug armed, a double-click on Confirm sends two transfers.
  test("bankDoubleSubmit: a double-click sends the transfer twice", async ({
    page,
  }) => {
    expected(
      "with bankDoubleSubmit armed: a double-click makes 2 outgoing transfers and Checking -20000",
    );
    const transferPage = new TransferPage(page);
    // Arm the bug; a new customer signed in on the page.
    const runKey = uniqueRunKey("transfer-double-click");
    await armFlags(page.request, runKey, { bankDoubleSubmit: true });
    await signUpCustomer(page.request, "Double Customer");
    const [checking, savings] = (await moneyAccounts(page.request)).accounts;
    fact("checking", checking.id);

    // Review $100, then double-click Confirm.
    await transferPage.goto(`?runKey=${runKey}`);
    await reviewOwnTransfer(page, savings.id, "100");
    await transferPage.confirmButton.dblclick();
    await expect(transferPage.receipt).toBeVisible();

    // Two transfers went out.
    await expect.poll(() => transfersOut(page, checking.id)).toBe(2);
    expect(await balanceOf(page.request, checking.id)).toBe(
      checking.balanceCents - 20_000,
    );
  });

  // Without the bug, the same double-click sends one transfer.
  test("without bankDoubleSubmit, a double-click sends one transfer", async ({
    page,
  }) => {
    expected("a double-click makes 1 outgoing transfer and Checking -10000");
    const transferPage = new TransferPage(page);
    // A new customer signed in on the page.
    await signUpCustomer(page.request, "Single Customer");
    const [checking, savings] = (await moneyAccounts(page.request)).accounts;
    fact("checking", checking.id);

    // Review $100, then double-click Confirm.
    await transferPage.goto();
    await reviewOwnTransfer(page, savings.id, "100");
    await transferPage.confirmButton.dblclick();
    await expect(transferPage.receipt).toBeVisible();

    // One transfer went out.
    expect(await transfersOut(page, checking.id)).toBe(1);
    expect(await balanceOf(page.request, checking.id)).toBe(
      checking.balanceCents - 10_000,
    );
  });

  // With the bug armed, the Bank page keeps showing the balance from before
  // a transfer until it is reloaded.
  test("bankStaleBalance: the Bank page keeps the old balance after a transfer", async ({
    page,
  }) => {
    expected(
      "with bankStaleBalance armed: the receipt shows the new balance, the overview still the old one, the reload the new one",
    );
    const bankPage = new BankPage(page);
    const transferPage = new TransferPage(page);
    // Arm the bug; a new customer signed in on the page.
    const runKey = uniqueRunKey("transfer-stale-balance");
    await armFlags(page.request, runKey, { bankStaleBalance: true });
    await signUpCustomer(page.request, "Stale Customer");
    const [checking, savings] = (await moneyAccounts(page.request)).accounts;
    fact("checking", checking.id);
    fact("balance", checking.balanceCents);

    // The Bank page shows Checking's balance.
    await bankPage.goto(`?runKey=${runKey}`);
    await expect(bankPage.balance(checking.id)).toHaveText(
      usd(checking.balanceCents),
    );
    // Clicking through keeps the page's data in memory, like a real visit.
    await bankPage.transferLink.click();
    await reviewOwnTransfer(page, savings.id, "1000");
    await transferPage.confirmButton.click();
    await expect(transferPage.receiptFromBalance).toHaveText(
      usd(checking.balanceCents - 100_000),
    );
    await transferPage.doneLink.click();

    // The receipt shows the new balance; the overview still shows the old one.
    await expect(bankPage.root).toBeVisible();
    await expect(bankPage.balance(checking.id)).toHaveText(
      usd(checking.balanceCents),
    );
    // A reload throws the stale copy away, so the real balance shows.
    await page.reload();
    await expect(bankPage.balance(checking.id)).toHaveText(
      usd(checking.balanceCents - 100_000),
    );
  });

  // --- GraphQL (phase 2d) ------------------------------------------------------

  // The same bugs through the GraphQL door. Practice mode turns every bug on at
  // once, so a surface that stayed correct would read as a GraphQL fault rather
  // than the planted bug. The matching REST tests are above.
});

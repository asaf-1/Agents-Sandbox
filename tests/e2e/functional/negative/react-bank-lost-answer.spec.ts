// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// A status check that says what the server answered.
import { expectStatus } from "../../../../framework/helpers/apiCheck";
// The bank helpers: sign up, accounts, history, payees, the cart, GraphQL,
// money as the pages print it.
import {
  addPayee,
  addToCart,
  historyOf,
  moneyAccounts,
  signUpCustomer,
  usd,
} from "../../../../framework/helpers/bank";
// Lets a payment reach the bank, then drops its answer.
import { loseNextAnswer } from "../../../../framework/helpers/lostAnswer";
// The page objects of the screens used here, shared with the other tests.
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { BillPayPage } from "../../../../framework/pom/money/BillPayPage";
import { CartPage } from "../../../../framework/pom/shop/CartPage";
import { RequestsPage } from "../../../../framework/pom/money/RequestsPage";
import { ShopOrderView } from "../../../../framework/pom/shop/ShopOrderView";
import { TransferPage } from "../../../../framework/pom/money/TransferPage";
// Shared with the other tests that do the same.
import { memoFor } from "../../../../framework/helpers/testData";
// The bank's API, every call in one place.
import { BankApi } from "../../../../framework/api/BankApi";

// A lost answer never charges twice (Part 6 of the Codex review plan). Each
// browser test lets a payment reach the bank and be done there, then drops
// the answer before the page sees it, as if the connection broke on the way
// back. The page must say so plainly, the visitor tries again, and the bank
// must have moved the money once. Amounts come from the customer's own
// balance; nothing the bank decides is written here.

// What a payment page says after a lost answer, naming its own button
// (web/src/bankApi.ts lostAnswerMessage).
const lostMessage = (button: string) =>
  `We couldn't confirm the payment. Pressing ${button} again is safe: it won't charge twice.`;

// The rows of one account's history that carry this memo.
async function rowsWithMemo(
  request: Parameters<typeof historyOf>[0],
  accountId: string,
  memo: string,
) {
  const rows = await historyOf(request, accountId);
  return rows.filter((row) => (row as { memo?: string }).memo === memo);
}

test.describe("A lost answer never charges twice", () => {
  // Transfer: the review keeps its key, so Confirm again is a replay.
  test("a transfer whose answer is lost says Confirm again is safe, and moves the money once", async ({
    page,
  }) => {
    expected(
      "the first Confirm is done by the bank but its answer is dropped: the page says it couldn't confirm and Confirm transfer again is safe; Confirm again shows the receipt; Checking falls and Savings rises by the amount once; one row each",
    );
    const bankPage = new BankPage(page);
    const transferPage = new TransferPage(page);
    const memo = memoFor("Lost transfer");
    const { checking, savings, amountCents } =
      await test.step("a new customer, and a tenth of their Checking", async () => {
        await signUpCustomer(page.request, "Lost Transfer");
        const [checking, savings] = (await moneyAccounts(page.request))
          .accounts;
        const amountCents = Math.floor(checking.balanceCents / 10);
        fact("amount", amountCents);
        return { checking, savings, amountCents };
      });

    await test.step("fill in the transfer and review it", async () => {
      await bankPage.goto();
      await bankPage.accountTransferLink(checking.id).click();
      await transferPage.toAccountSelect.selectOption(savings.id);
      await transferPage.amountInput.fill((amountCents / 100).toFixed(2));
      await transferPage.memoInput.fill(memo);
      await transferPage.reviewButton.click();
    });

    await test.step("press Confirm: the bank moves the money, the answer is lost", async () => {
      const lost = await loseNextAnswer(page, /^\/api\/bank\/transfers$/);
      await transferPage.confirmButton.click();
      await expect(
        transferPage.error,
        "the page says it couldn't confirm, and that Confirm again is safe",
      ).toHaveText(lostMessage("Confirm transfer"));
      fact("bank answered the lost one", lost.bankStatus());
      expect(lost.dropped(), "one answer was dropped").toBe(1);
      expect(lost.bankStatus(), "the bank did the transfer").toBe(201);
    });

    await test.step("press Confirm again", async () => {
      await transferPage.confirmButton.click();
      await expect(
        transferPage.receiptAmount,
        "the receipt shows the amount",
      ).toHaveText(usd(amountCents));
    });

    await test.step("the bank moved the money once", async () => {
      const [after, saved] = (await moneyAccounts(page.request)).accounts;
      expect(after.balanceCents, "Checking fell by the amount once").toBe(
        checking.balanceCents - amountCents,
      );
      expect(saved.balanceCents, "Savings rose by the amount once").toBe(
        savings.balanceCents + amountCents,
      );
      expect(
        (await rowsWithMemo(page.request, checking.id, memo)).length,
        "one history row on Checking",
      ).toBe(1);
      expect(
        (await rowsWithMemo(page.request, savings.id, memo)).length,
        "one history row on Savings",
      ).toBe(1);
    });
  });

  // Checkout: the cart keeps its key and its lines after a lost answer, so
  // Pay again gets the order the bank already made.
  test("a checkout whose answer is lost says Pay again is safe, and Pay again opens the one order", async ({
    page,
  }) => {
    expected(
      "the first Pay is done by the bank but its answer is dropped: the cart stays, saying it couldn't confirm and Pay again is safe; Pay again opens the order; one charge of the cart's total, one order",
    );
    const bankApi = new BankApi(page.request);
    const cartPage = new CartPage(page);
    const shopOrderView = new ShopOrderView(page);
    const { checking, totalCents } =
      await test.step("a new customer with one product in the cart", async () => {
        await signUpCustomer(page.request, "Lost Checkout");
        const [checking] = (await moneyAccounts(page.request)).accounts;
        const list = await (await bankApi.shop.listShopProducts()).json();
        const product = list.products.find(
          (item: { stock: number; status: string }) =>
            item.stock > 5 && item.status === "Available",
        );
        fact("product", product.id);
        expect(
          (await addToCart(page.request, product.id, 1)).status(),
          "the product goes in the cart",
        ).toBe(201);
        const cart = await (await bankApi.shop.getCart()).json();
        fact("cart total", cart.totalCents);
        return { checking, totalCents: cart.totalCents as number };
      });

    await test.step("press Pay: the bank charges, the answer is lost", async () => {
      await cartPage.goto();
      await cartPage.accountSelect.selectOption(checking.id);
      const lost = await loseNextAnswer(page, /^\/api\/bank\/shop\/checkout$/);
      await cartPage.payButton.click();
      await expect(
        cartPage.payError,
        "the cart says it couldn't confirm, and that Pay again is safe",
      ).toHaveText(lostMessage("Pay"));
      await expect(
        cartPage.payButton,
        "Pay is still there to press again",
      ).toBeEnabled();
      fact("bank answered the lost one", lost.bankStatus());
      expect(lost.bankStatus(), "the bank did the checkout").toBe(201);
    });

    await test.step("press Pay again: the order the bank already made opens", async () => {
      await cartPage.payButton.click();
      await expect(page, "the order page opens").toHaveURL(
        /\/app\/shop\/orders\/[^/]+$/,
      );
      await expect(
        shopOrderView.total,
        "the order is for the cart's total",
      ).toHaveText(usd(totalCents));
    });

    await test.step("the bank charged once and made one order", async () => {
      const [after] = (await moneyAccounts(page.request)).accounts;
      expect(after.balanceCents, "Checking fell by the total once").toBe(
        checking.balanceCents - totalCents,
      );
      const orders = await (await bankApi.shop.listMyShopOrders()).json();
      fact("orders", orders.orders.length);
      expect(orders.orders.length, "one order").toBe(1);
    });
  });

  // Bill pay: the review keeps its key, so Pay bill again is a replay.
  test("a bill payment whose answer is lost says Pay bill again is safe, and pays once", async ({
    page,
  }) => {
    expected(
      "the first Pay bill is done by the bank but its answer is dropped: the page says it couldn't confirm and Pay bill again is safe; Pay bill again shows the receipt; Checking falls by the amount once; one row",
    );
    const billPayPage = new BillPayPage(page);
    const memo = memoFor("Lost bill");
    const { checking, amountCents } =
      await test.step("a new customer with a payee, and a tenth of their Checking", async () => {
        await signUpCustomer(page.request, "Lost Bill");
        await addPayee(page.request, "City Power", "ACC-LOST-1");
        const [checking] = (await moneyAccounts(page.request)).accounts;
        const amountCents = Math.floor(checking.balanceCents / 10);
        fact("amount", amountCents);
        return { checking, amountCents };
      });

    await test.step("fill in the bill and review it", async () => {
      await billPayPage.goto();
      await billPayPage.payPayeeSelect.selectOption({
        label: "City Power · ACC-LOST-1",
      });
      await billPayPage.payAmountInput.fill((amountCents / 100).toFixed(2));
      await billPayPage.payMemoInput.fill(memo);
      await billPayPage.payReviewButton.click();
    });

    await test.step("press Pay bill: the bank pays, the answer is lost", async () => {
      const lost = await loseNextAnswer(page, /^\/api\/bank\/bill-payments$/);
      await billPayPage.payConfirmButton.click();
      await expect(
        billPayPage.payError,
        "the page says it couldn't confirm, and that Pay bill again is safe",
      ).toHaveText(lostMessage("Pay bill"));
      fact("bank answered the lost one", lost.bankStatus());
      expect(lost.bankStatus(), "the bank paid the bill").toBe(201);
    });

    await test.step("press Pay bill again", async () => {
      await billPayPage.payConfirmButton.click();
      await expect(billPayPage.payReceipt, "the receipt shows").toBeVisible();
    });

    await test.step("the bank paid once", async () => {
      const [after] = (await moneyAccounts(page.request)).accounts;
      expect(after.balanceCents, "Checking fell by the amount once").toBe(
        checking.balanceCents - amountCents,
      );
      expect(
        (await rowsWithMemo(page.request, checking.id, memo)).length,
        "one history row",
      ).toBe(1);
    });
  });

  // Paying a request: the dialog keeps its key, and the bank answers the
  // same key with the first payment, so Pay now again closes it as Paid.
  test("paying a request whose answer is lost says Pay now again is safe, and moves the money once", async ({
    page,
    browser,
    baseURL,
  }) => {
    expected(
      "the first Pay now is done by the bank but its answer is dropped: the dialog says it couldn't confirm and Pay now again is safe; Pay now again closes it and the row says Paid; the payer falls and the asker rises by the amount once",
    );
    const requestsPage = new RequestsPage(page);
    const memo = memoFor("Lost request");
    // The payer is this page; the asker has a browser of their own.
    const askerContext = await browser.newContext({ baseURL });
    const askerContextApi = new BankApi(askerContext.request);
    try {
      const { payerBefore, askerBefore, amountCents } =
        await test.step("the asker asks the payer for a tenth of the payer's Checking", async () => {
          await signUpCustomer(page.request, "Lost Payer");
          await signUpCustomer(askerContext.request, "Lost Asker");
          const [payerChecking] = (await moneyAccounts(page.request)).accounts;
          const [askerChecking] = (await moneyAccounts(askerContext.request))
            .accounts;
          const amountCents = Math.floor(payerChecking.balanceCents / 10);
          const asked = await askerContextApi.requests.askForMoney({
            data: {
              toAccountId: askerChecking.id,
              fromAccountNumber: payerChecking.number,
              amountCents,
              memo,
            },
          });
          await expectStatus(asked, 201, "the request is made");
          fact("amount", amountCents);
          return {
            payerBefore: payerChecking,
            askerBefore: askerChecking,
            amountCents,
          };
        });

      await test.step("press Pay now: the bank pays, the answer is lost", async () => {
        await requestsPage.goto();
        const incoming = requestsPage.allIncomingRows;
        await requestsPage.payButtonIn(incoming).click();
        const lost = await loseNextAnswer(
          page,
          /^\/api\/bank\/requests\/[^/]+\/pay$/,
        );
        await requestsPage.payConfirmButton.click();
        await expect(
          requestsPage.payError,
          "the dialog says it couldn't confirm, and that Pay now again is safe",
        ).toHaveText(lostMessage("Pay now"));
        fact("bank answered the lost one", lost.bankStatus());
        expect(lost.bankStatus(), "the bank paid the request").toBe(200);
      });

      await test.step("press Pay now again", async () => {
        await requestsPage.payConfirmButton.click();
        await expect(requestsPage.payDialog, "the dialog closes").toHaveCount(
          0,
        );
        await expect(
          requestsPage.allIncomingRows,
          "the row says Paid",
        ).toContainText("Paid");
      });

      await test.step("the bank moved the money once", async () => {
        const payer = (await moneyAccounts(page.request)).accounts.find(
          (account) => account.id === payerBefore.id,
        )!;
        const asker = (await moneyAccounts(askerContext.request)).accounts.find(
          (account) => account.id === askerBefore.id,
        )!;
        expect(payer.balanceCents, "the payer fell by the amount once").toBe(
          payerBefore.balanceCents - amountCents,
        );
        expect(asker.balanceCents, "the asker rose by the amount once").toBe(
          askerBefore.balanceCents + amountCents,
        );
        expect(
          (await rowsWithMemo(page.request, payerBefore.id, memo)).length,
          "one history row for the payer",
        ).toBe(1);
      });
    } finally {
      await askerContext.close();
    }
  });
});

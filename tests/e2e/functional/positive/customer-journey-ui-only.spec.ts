// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The type of a browser page.
import type { Page } from "@playwright/test";
// The demo Admin's email, and money the way the pages print it (plain values;
// neither calls anything).
import { DEMO, usd } from "../../../../framework/helpers/bank";
// Sign-up and staff sign-in through the forms, the accounts as the Bank page
// shows them, money read back off the page, and the id at the end of a test id.
import {
  accountsOnPage,
  centsOf,
  idFromTestId,
  signInStaffWithForm,
  signUpWithForm,
} from "../../../../framework/helpers/bankUi";
// The Insights page.
import { InsightsPage } from "../../../../framework/pom/money/InsightsPage";
// The page objects of the screens used here, shared with the other tests.
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { BillPayPage } from "../../../../framework/pom/money/BillPayPage";
import { CardsPage } from "../../../../framework/pom/money/CardsPage";
import { CartPage } from "../../../../framework/pom/shop/CartPage";
import { LoanRequestsPage } from "../../../../framework/pom/back-office/LoanRequestsPage";
import { LoansPage } from "../../../../framework/pom/money/LoansPage";
import { ProductPage } from "../../../../framework/pom/shop/ProductPage";
import { ShopOrderView } from "../../../../framework/pom/shop/ShopOrderView";
import { TransferPage } from "../../../../framework/pom/money/TransferPage";

// A customer's journey across the bank, the UI-only variant: one customer does
// everything through the page, and the money adds up at the end. The flows in
// this folder check one area each; these check that the areas work together
// on one customer. The same journeys with their data made through the API are
// in customer-journey-api-data.spec.ts. No two tests share data: each signs up
// its own customer and makes its own product (the ownProduct fixture).

// What the customer moves and spends in a day, in cents.
const SAVED = 10_000;
const BILL = 12_050;
const COFFEE = 4_500;

// Buys one of a product from its page and lands on the order, Placed. It is
// paid from the first account, Checking.
async function buyOnPage(page: Page, productId: string): Promise<void> {
  const cartPage = new CartPage(page);
  const productPage = new ProductPage(page);
  const shopOrderView = new ShopOrderView(page);
  await page.goto(`/app/products/${productId}`);
  await productPage.addButton.click();
  await productPage.goCartLink.click();
  await cartPage.payButton.click();
  await expect(shopOrderView.status, "the new order is Placed").toHaveText(
    "Placed",
  );
  fact("order", await shopOrderView.number.innerText());
}

test.describe("Customer journey (UI only)", { tag: "@ui-only" }, () => {
  // Five areas in one day: transfer, bill, card, shop, and Insights at the end.
  test("a customer saves, pays a bill, buys a coffee and shops, and every cent adds up", async ({
    page,
    ownProduct,
  }) => {
    // Six screens one after the other: three times the usual limit, so a
    // slower GitHub runner doesn't cut it off.
    test.slow();
    expected(
      "$100.00 to Savings, $120.50 to City Power, $45.00 at Cloud Coffee and one product: Checking is down by all four, Savings up by $100; Insights shows the bill, the card and the shop, $0.00 for Transfers, and their sum as the total",
    );
    const bankPage = new BankPage(page);
    const billPayPage = new BillPayPage(page);
    const cardsPage = new CardsPage(page);
    const transferPage = new TransferPage(page);

    const [checking, savings] =
      await test.step("sign up with the form and read both accounts", async () => {
        await signUpWithForm(page, "Busy Customer");
        return accountsOnPage(page);
      });

    await test.step("save $100 in Savings", async () => {
      await bankPage.accountTransferLink(checking.id).click();
      await transferPage.toAccountSelect.selectOption(savings.id);
      await transferPage.amountInput.fill("100");
      await transferPage.reviewButton.click();
      await transferPage.confirmButton.click();
      await expect(
        transferPage.receiptAmount,
        "the receipt shows the amount",
      ).toHaveText(usd(SAVED));
    });

    await test.step("add City Power and pay its bill", async () => {
      await billPayPage.goto();
      await billPayPage.payeeNameInput.fill("City Power");
      await billPayPage.payeeReferenceInput.fill("ACC-100234");
      await billPayPage.payeeAddButton.click();
      await expect(billPayPage.payeesList, "the payee is saved").toContainText(
        "City Power",
      );
      await billPayPage.payPayeeSelect.selectOption({
        label: "City Power · ACC-100234",
      });
      await billPayPage.payAmountInput.fill("120.50");
      await billPayPage.payReviewButton.click();
      await billPayPage.payConfirmButton.click();
      await expect(
        billPayPage.payReceiptAmount,
        "the receipt names the bill",
      ).toHaveText(`${usd(BILL)} to City Power`);
    });

    await test.step("get a card and buy a coffee with it", async () => {
      await cardsPage.goto();
      await cardsPage.getButton(checking.id).click();
      const card = cardsPage.allCards.first();
      await expect(card, "the new card is shown").toBeVisible();
      const cardId = await idFromTestId(card, "card-");
      await cardsPage.spendMerchantSelect(cardId).selectOption("Cloud Coffee");
      await cardsPage.spendAmountInput(cardId).fill("45");
      await cardsPage.spendSubmitButton(cardId).click();
      await expect(cardsPage.spendResult(cardId), "the card pays").toHaveText(
        `Approved: ${usd(COFFEE)} at Cloud Coffee.`,
      );
    });

    const product = await ownProduct();
    await test.step("buy one product in the shop", async () => {
      await buyOnPage(page, product.id);
    });

    await test.step("the Bank page: every cent is where it should be", async () => {
      await bankPage.goto();
      await expect(
        bankPage.balance(checking.id),
        "Checking is down by the four payments",
      ).toHaveText(
        usd(
          centsOf(checking.balance) -
            SAVED -
            BILL -
            COFFEE -
            product.listPriceCents,
        ),
      );
      await expect(
        bankPage.balance(savings.id),
        "Savings is up by what was saved",
      ).toHaveText(usd(centsOf(savings.balance) + SAVED));
    });

    await test.step("Insights: each kind of spending, and the saving left out", async () => {
      const insights = new InsightsPage(page);
      await insights.goto();
      await insights.waitForNumbers("all");
      await expect(insights.typeAmount("bills"), "Bills").toHaveText(usd(BILL));
      await expect(insights.typeAmount("cards"), "Cards").toHaveText(
        usd(COFFEE),
      );
      await expect(insights.typeAmount("shop"), "Shop").toHaveText(
        usd(product.listPriceCents),
      );
      await expect(
        insights.typeAmount("transfers"),
        "money to your own Savings is not spending",
      ).toHaveText(usd(0));
      await expect(insights.total, "the total is their sum").toHaveText(
        usd(BILL + COFFEE + product.listPriceCents),
      );
    });
  });

  // Two people: the customer asks, the Admin says yes, the customer spends it.
  test("a loan the Admin approves pays for something the customer couldn't afford", async ({
    page,
    browser,
    baseURL,
    ownProduct,
  }) => {
    // Two browsers, a sign-up and a staff sign-in: three times the usual
    // limit, like the other two-sided flows, so a slower GitHub runner doesn't
    // cut it off.
    test.slow();
    expected(
      "a product $5,000 dearer than Checking; a $10,000 loan asked for and approved on Loan requests; Checking up by it; the product bought; $5,000.00 left in Checking",
    );
    const bankPage = new BankPage(page);
    const loansPage = new LoansPage(page);

    const [checking] =
      await test.step("the customer signs up and reads Checking", async () => {
        await signUpWithForm(page, "Big Spender");
        return accountsOnPage(page);
      });
    const checkingCents = centsOf(checking.balance);
    const product = await ownProduct({
      stock: 1,
      listPriceCents: checkingCents + 500_000,
    });

    let loanId = "";
    await test.step("the customer asks for $10,000", async () => {
      await loansPage.goto();
      await loansPage.amountInput.fill("10,000");
      await loansPage.purposeInput.fill("A big buy");
      await loansPage.submitButton.click();
      const row = loansPage.allRows;
      await expect(row, "the request is listed").toHaveCount(1);
      loanId = await idFromTestId(row, "loan-row-");
      fact("loanId", loanId);
    });

    await test.step("the Admin approves it on Loan requests", async () => {
      const adminContext = await browser.newContext({ baseURL });
      const admin = await adminContext.newPage();
      const adminLoanRequestsPage = new LoanRequestsPage(admin);
      await signInStaffWithForm(admin, DEMO.admin);
      await adminLoanRequestsPage.goto();
      await adminLoanRequestsPage.actionsButton(loanId).click();
      await adminLoanRequestsPage.approveMenuItem(loanId).click();
      await adminLoanRequestsPage.decisionConfirmButton.click();
      await expect(
        adminLoanRequestsPage.row(loanId),
        "it leaves the Waiting list",
      ).toHaveCount(0);
      await adminContext.close();
    });

    await test.step("the money is in Checking", async () => {
      await bankPage.goto();
      await expect(
        bankPage.balance(checking.id),
        "Checking is up by the loan",
      ).toHaveText(usd(checkingCents + 1_000_000));
    });

    await test.step("the customer buys the product with it", async () => {
      await buyOnPage(page, product.id);
      await bankPage.goto();
      await expect(
        bankPage.balance(checking.id),
        "$5,000 of the loan is left",
      ).toHaveText("$5,000.00");
    });
  });
});

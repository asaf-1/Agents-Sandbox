// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// A status check that says what the server answered.
import { expectStatus } from "../../../../framework/helpers/apiCheck";
// The bank helpers: people, accounts, payees, loans, the shop and its back
// office, all through the API, and money as the pages print it.
import {
  DEMO,
  addPayee,
  balanceOf,
  buy,
  moneyAccounts,
  moveOrder,
  ownProduct,
  requestLoan,
  sendMoney,
  signIn,
  signUpCustomer,
  usd,
} from "../../../../framework/helpers/bank";
// The Insights page.
import { InsightsPage } from "../../../../framework/pom/money/InsightsPage";
// The page objects of the screens used here, shared with the other tests.
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { BillPayPage } from "../../../../framework/pom/money/BillPayPage";
import { CardsPage } from "../../../../framework/pom/money/CardsPage";
import { CartPage } from "../../../../framework/pom/shop/CartPage";
import { ProductPage } from "../../../../framework/pom/shop/ProductPage";
import { ShopOrderView } from "../../../../framework/pom/shop/ShopOrderView";
import { ShopOrdersPage } from "../../../../framework/pom/shop/ShopOrdersPage";
import { StaffShopOrderPage } from "../../../../framework/pom/back-office/StaffShopOrderPage";
// The bank's API, every call in one place.
import { BankApi } from "../../../../framework/api/BankApi";

// A customer's journey across the bank, the API-data variant: the API makes
// the customer and everything that happened to them before, then the page does
// only the step under test. Setting up is fast and always the same, so a
// failure points at the step and not at the way there. The same journeys done
// fully on the page are in customer-journey-ui-only.spec.ts. No two tests share
// data: each makes its own customer, payee, card, loan and product.

// What the customer moves and spends in a day, in cents.
const SAVED = 10_000;
const BILL = 12_050;
const COFFEE = 4_500;

test.describe("Customer journey (API data, then the page)", () => {
  // The whole day is made by the API; the pages only have to show it.
  test("a day made through the API reads the same on every page", async ({
    page,
  }) => {
    expected(
      "API: $100.00 to Savings, $120.50 to City Power, $45.00 at Cloud Coffee, one product. Pages: Bank shows both new balances, Bill pay the bill, Cards the coffee, My orders the order, Insights each kind and their sum",
    );
    const bankPage = new BankPage(page);
    const billPayPage = new BillPayPage(page);
    const cardsPage = new CardsPage(page);
    const shopOrdersPage = new ShopOrdersPage(page);
    // page.request shares the page's cookies, so the page is signed in as the
    // same customer.
    const api = page.request;
    const bankApi = new BankApi(api);

    const { checking, savings } =
      await test.step("API: a new customer and their accounts", async () => {
        await signUpCustomer(api, "Ready Made Customer");
        const { accounts } = await moneyAccounts(api);
        return { checking: accounts[0], savings: accounts[1] };
      });

    await test.step("API: save $100 and pay City Power", async () => {
      const saved = await sendMoney(api, {
        fromAccountId: checking.id,
        toAccountNumber: savings.number,
        amountCents: SAVED,
      });
      await expectStatus(saved, 201, "the saving is made");
      const payee = await addPayee(api);
      const paid = await bankApi.bills.payBill({
        data: {
          fromAccountId: checking.id,
          payeeId: payee.id,
          amountCents: BILL,
        },
      });
      await expectStatus(paid, 201, "the bill is paid");
    });

    const cardId =
      await test.step("API: a card, and a coffee paid with it", async () => {
        const issued = await bankApi.cards.createCard({
          data: { accountId: checking.id },
        });
        await expectStatus(issued, 201, "the card is made");
        const id = (await issued.json()).card.id as string;
        fact("cardId", id);
        const charged = await bankApi.cards.chargeCard(id, {
          data: { merchant: "Cloud Coffee", amountCents: COFFEE },
        });
        await expectStatus(charged, 201, "the purchase is answered");
        expect((await charged.json()).charge.status, "and the card pays").toBe(
          "approved",
        );
        return id;
      });

    const order =
      await test.step("API: one product bought in the shop", async () => {
        const product = await ownProduct(api);
        return (await buy(api, product.id)).order;
      });

    await test.step("Bank shows both new balances", async () => {
      await bankPage.goto();
      await expect(
        bankPage.balance(checking.id),
        "Checking is down by the four payments",
      ).toHaveText(
        usd(checking.balanceCents - SAVED - BILL - COFFEE - order.totalCents),
      );
      await expect(
        bankPage.balance(savings.id),
        "Savings is up by what was saved",
      ).toHaveText(usd(savings.balanceCents + SAVED));
    });

    await test.step("Bill pay, Cards and My orders each list their part", async () => {
      await billPayPage.goto();
      const bill = billPayPage.allPaymentRows;
      await expect(bill, "one bill").toHaveCount(1);
      await expect(bill, "to City Power").toContainText("City Power");
      await expect(bill, "for its amount").toContainText(usd(BILL));
      await cardsPage.goto();
      await expect(
        cardsPage.chargesTable(cardId),
        "the card lists the coffee",
      ).toContainText("Cloud Coffee");
      await shopOrdersPage.goto();
      await expect(
        shopOrdersPage.row(order.id),
        "My orders lists the order with what was charged",
      ).toContainText(usd(order.totalCents));
    });

    await test.step("Insights shows each kind of spending and their sum", async () => {
      const insights = new InsightsPage(page);
      await insights.goto();
      await insights.waitForNumbers("all");
      await expect(insights.typeAmount("bills"), "Bills").toHaveText(usd(BILL));
      await expect(insights.typeAmount("cards"), "Cards").toHaveText(
        usd(COFFEE),
      );
      await expect(insights.typeAmount("shop"), "Shop").toHaveText(
        usd(order.totalCents),
      );
      await expect(
        insights.typeAmount("transfers"),
        "money to your own Savings is not spending",
      ).toHaveText(usd(0));
      await expect(insights.total, "the total is their sum").toHaveText(
        usd(BILL + COFFEE + order.totalCents),
      );
    });
  });

  // The payee is there already; the page only pays.
  test("a customer with a saved payee pays the bill on the page", async ({
    page,
  }) => {
    expected(
      "API: a customer and the payee City Power. Page: pick it, $120.50, Review, Confirm, and the receipt. API: Checking is down by exactly that",
    );
    const billPayPage = new BillPayPage(page);

    const checking =
      await test.step("API: a new customer with a saved payee", async () => {
        await signUpCustomer(page.request, "Bill Ready Customer");
        await addPayee(page.request);
        return (await moneyAccounts(page.request)).accounts[0];
      });

    await test.step("pay the bill on the page", async () => {
      await billPayPage.goto();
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

    await test.step("API: the money left Checking once", async () => {
      expect(
        await balanceOf(page.request, checking.id),
        "down by the bill",
      ).toBe(checking.balanceCents - BILL);
    });
  });

  // The order is bought and packed already; the Admin's page only refunds it.
  test("an order bought and packed through the API is refunded by the Admin on the page", async ({
    page,
    request,
  }) => {
    expected(
      "API: a customer's order, moved to Packed. Page: the Admin opens it as Packed and refunds it: Refunded. API: the customer's Checking is back where it started",
    );
    const shopOrderView = new ShopOrderView(page);
    const staffShopOrderPage = new StaffShopOrderPage(page);

    const { order, account } =
      await test.step("API: a customer buys one product", async () => {
        await signUpCustomer(request, "Refunded Customer");
        const product = await ownProduct(request);
        return buy(request, product.id);
      });

    await test.step("API: the Admin signs in and packs it", async () => {
      await signIn(page.request, DEMO.admin);
      const packed = await moveOrder(page.request, order.id, "packed");
      await expectStatus(packed, 200, "the order is packed");
    });

    await test.step("the Admin refunds it on the page", async () => {
      await staffShopOrderPage.goto(order.id);
      await expect(shopOrderView.status, "the page shows it Packed").toHaveText(
        "Packed",
      );
      await staffShopOrderPage.refundButton.click();
      await staffShopOrderPage.confirmButton.click();
      await expect(shopOrderView.status, "and then Refunded").toHaveText(
        "Refunded",
      );
    });

    await test.step("API: the customer has all the money back", async () => {
      expect(
        await balanceOf(request, account.id),
        "Checking is where it was before buying",
      ).toBe(account.balanceCents);
    });
  });

  // The loan is approved already; the page only spends it.
  test("a loan approved through the API is spent in the shop on the page", async ({
    page,
    request,
  }) => {
    expected(
      "API: a $10,000 loan asked for and approved, and a product $5,000 dearer than Checking was. Page: the customer buys it: Placed. API: $5,000 is left in Checking",
    );
    const bankApi = new BankApi(request);
    const cartPage = new CartPage(page);
    const productPage = new ProductPage(page);
    const shopOrderView = new ShopOrderView(page);

    const { checking, product } =
      await test.step("API: a customer with an approved loan", async () => {
        await signUpCustomer(page.request, "Loan Ready Customer");
        const [account] = (await moneyAccounts(page.request)).accounts;
        const loan = await requestLoan(page.request, account.id, 1_000_000, 24);
        await signIn(request, DEMO.admin);
        const approved = await bankApi.staff.decideLoan(loan.id, {
          data: { decision: "approve", note: "Looks fine." },
        });
        await expectStatus(approved, 200, "the Admin approves the loan");
        return {
          checking: account,
          product: await ownProduct(page.request, {
            stock: 1,
            listPriceCents: account.balanceCents + 500_000,
          }),
        };
      });

    await test.step("buy the product on the page", async () => {
      await page.goto(`/app/products/${product.id}`);
      await productPage.addButton.click();
      await productPage.goCartLink.click();
      await cartPage.payButton.click();
      await expect(shopOrderView.status, "the new order is Placed").toHaveText(
        "Placed",
      );
    });

    await test.step("API: what is left of the loan", async () => {
      expect(
        await balanceOf(page.request, checking.id),
        "$5,000 is left in Checking",
      ).toBe(500_000);
    });
  });
});

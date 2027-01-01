// Sandbox Bank in the customer's own currency and number format (Settings:
// currency, and "Language and date format"). Found by the bug hunt with Claude
// on 2026-11-14, and not planted (both still happened with practice mode off):
// with EUR and de-DE the transfer form wrote money as "17.771,30 €" but
// refused "250,00", and the price ticker and the product list showed dollars
// while the rest of the site showed euros.

// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: a fresh customer and their accounts.
import {
  moneyAccounts,
  signUpCustomer,
} from "../../../../framework/helpers/bank";
// The type of a request context.
import type { APIRequestContext } from "@playwright/test";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../../framework/pom/shell/AppShell";
import { MarketsPage } from "../../../../framework/pom/exchange/MarketsPage";
import { ProductPage } from "../../../../framework/pom/shop/ProductPage";
import { ProductsPage } from "../../../../framework/pom/shop/ProductsPage";
import { TransferPage } from "../../../../framework/pom/money/TransferPage";
// The bank's API, every call in one place.
import { BankApi } from "../../../../framework/api/BankApi";

// A fresh customer who picked euros and the German number format. Signed up
// through page.request, so the browser is signed in as them too.
async function germanCustomer(request: APIRequestContext): Promise<void> {
  const bankApi = new BankApi(request);
  await signUpCustomer(request, "Locale Customer");
  const answer = await bankApi.people.updateBankSettings({
    data: {
      currency: "EUR",
      locale: "de-DE",
      emailAlerts: true,
      statementEmails: true,
    },
  });
  expect(answer.status()).toBe(200);
  fact("settings", "EUR, de-DE");
}

test.describe("Sandbox Bank in the customer's own format", () => {
  // The transfer form reads money the way the page writes it, and its hint is
  // written the same way.
  test("a German amount (250,00) goes through the transfer form", async ({
    page,
  }) => {
    expected(
      "EUR and de-DE: 'abc' refused with 'Enter an amount like 250,00.'; 250,00 to Savings reviews as 250,00 €",
    );
    const transferPage = new TransferPage(page);
    await germanCustomer(page.request);
    const [checking, savings] = (await moneyAccounts(page.request)).accounts;
    fact("checking", checking.id);
    fact("savings", savings.id);
    await transferPage.goto(`?from=${checking.id}`);
    await expect(transferPage.fromSelect).toHaveValue(checking.id);
    await transferPage.toAccountSelect.selectOption(savings.id);

    // Not an amount: the hint is written the German way.
    await transferPage.amountInput.fill("abc");
    await transferPage.reviewButton.click();
    await expect(transferPage.amountError).toHaveText(
      "Enter an amount like 250,00.",
    );

    // 250,00 is money, and the review writes it back the same way.
    await transferPage.amountInput.fill("250,00");
    await transferPage.reviewButton.click();
    await expect(transferPage.summaryAmount).toHaveText(/^250,00\s€$/);
  });

  // The ticker writes the same currency and format as the Markets table below
  // it (the numbers themselves move every few seconds, so only the format is
  // compared).
  test("the ticker and the Markets table both show euros", async ({ page }) => {
    expected(
      "EUR and de-DE: the ticker and the BTC price show €, never $; the BTC change reads like +2,11 %",
    );
    const appShell = new AppShell(page);
    const marketsPage = new MarketsPage(page);
    await germanCustomer(page.request);
    await marketsPage.goto();
    const price = marketsPage.price("BTC");
    await expect(price).toContainText("€");
    const ticker = appShell.marketTicker;
    await expect(ticker).toContainText("€");
    await expect(ticker).not.toContainText("$");
    await expect(marketsPage.change("BTC")).toHaveText(/^[+−]?\d+,\d{2}\s%$/);
    fact("BTC", await price.innerText());
  });

  // The product list and a product's page write prices in the customer's
  // currency, like the cart and the orders.
  test("the product list and a product page show euros", async ({ page }) => {
    expected(
      "EUR and de-DE: the first product card's price and its page's price show €, never $",
    );
    const productPage = new ProductPage(page);
    const productsPage = new ProductsPage(page);
    await germanCustomer(page.request);
    await productsPage.goto();
    const card = productsPage.allProductPrices.first();
    await expect(card).toContainText("€");
    await expect(card).not.toContainText("$");
    fact("card price", await card.innerText());

    await productsPage.allProductLinks.first().click();
    const detail = productPage.price;
    await expect(detail).toContainText("€");
    await expect(detail).not.toContainText("$");
    fact("page price", await detail.innerText());
  });
});

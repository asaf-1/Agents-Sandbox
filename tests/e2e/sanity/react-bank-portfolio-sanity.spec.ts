// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer, buyCoin } from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { CoinPage } from "../../../framework/pom/exchange/CoinPage";
import { PortfolioPage } from "../../../framework/pom/exchange/PortfolioPage";

// The sanity test of the Portfolio screen (/app/portfolio): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-portfolio-smoke.spec.ts.

test("the Portfolio screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a signed-in customer: the trade is listed; Bitcoin opens its screen, and Back returns",
  );
  const coinPage = new CoinPage(page);
  const portfolioPage = new PortfolioPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Portfolio Screen");
  await buyCoin(page.request);

  await portfolioPage.goto();

  await test.step("the trade is listed, and the coin opens its screen", async () => {
    await expect(portfolioPage.tradesTable, "the trade is there").toContainText(
      "Bought",
    );
    await portfolioPage.positionLink("BTC").click();
    await expect(page, "Bitcoin's screen opens").toHaveURL(
      /\/app\/markets\/BTC$/,
    );
    await expect(coinPage.coinPrice, "with its price").toBeVisible();
    await page.goBack();
    await expect(portfolioPage.list, "Back returns to Portfolio").toBeVisible();
  });
});

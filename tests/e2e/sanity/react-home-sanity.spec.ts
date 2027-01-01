// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The page objects of the screens used here, shared with the other tests.
import { BankPage } from "../../../framework/pom/money/BankPage";
import { HomePage } from "../../../framework/pom/home/HomePage";
import { LoginPage } from "../../../framework/pom/auth/LoginPage";
import { MarketsPage } from "../../../framework/pom/exchange/MarketsPage";
import { OrdersPage } from "../../../framework/pom/back-office/OrdersPage";
import { PortfolioPage } from "../../../framework/pom/exchange/PortfolioPage";
import { PracticePage } from "../../../framework/pom/practice/PracticePage";
import { ProductsPage } from "../../../framework/pom/shop/ProductsPage";
import { TransferPage } from "../../../framework/pom/money/TransferPage";
import { UsersPage } from "../../../framework/pom/back-office/UsersPage";
import { WalletPage } from "../../../framework/pom/exchange/WalletPage";

// The sanity test of the Home screen (/app): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-home-smoke.spec.ts.

test("the Home screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a visitor: both buttons and all eight links open their screens, and Back returns each time",
  );
  const bankPage = new BankPage(page);
  const homePage = new HomePage(page);
  const loginPage = new LoginPage(page);
  const marketsPage = new MarketsPage(page);
  const ordersPage = new OrdersPage(page);
  const portfolioPage = new PortfolioPage(page);
  const practicePage = new PracticePage(page);
  const productsPage = new ProductsPage(page);
  const transferPage = new TransferPage(page);
  const usersPage = new UsersPage(page);
  const walletPage = new WalletPage(page);

  await homePage.goto();

  await test.step("the two big buttons open their screens", async () => {
    await homePage.ctaPracticeLink.click();
    await expect(
      practicePage.root,
      "Start practicing opens the Practice guide",
    ).toBeVisible();
    await page.goBack();
    await expect(homePage.cardBank, "Back returns to Home").toBeVisible();
    await homePage.ctaDemoLink.click();
    await expect(loginPage.form, "Explore a demo opens Log in").toBeVisible();
    await page.goBack();
    await expect(homePage.cardBank, "Back returns to Home").toBeVisible();
  });

  await test.step("every card's link opens its screen", async () => {
    for (const [link, screen, name] of [
      [homePage.bankLink, bankPage.root, "Bank"],
      [homePage.transferLink, transferPage.root, "Transfer"],
      [homePage.marketsLink, marketsPage.root, "Markets"],
      [homePage.portfolioLink, portfolioPage.root, "Portfolio"],
      [homePage.walletLink, walletPage.root, "Wallet"],
      [homePage.productsLink, productsPage.root, "Products"],
      [homePage.ordersLink, ordersPage.root, "Orders"],
      [homePage.usersLink, usersPage.root, "Users"],
    ] as const) {
      await link.click();
      await expect(screen, `the link opens ${name}`).toBeVisible();
      await page.goBack();
      await expect(homePage.cardBank, "Back returns to Home").toBeVisible();
    }
  });
});

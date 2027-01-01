// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: the demo people and signing in.
import { DEMO, signIn } from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { AdminUsersPage } from "../../../framework/pom/back-office/AdminUsersPage";
import { BankPage } from "../../../framework/pom/money/BankPage";
import { HomePage } from "../../../framework/pom/home/HomePage";
import { LoginPage } from "../../../framework/pom/auth/LoginPage";
import { MarketsPage } from "../../../framework/pom/exchange/MarketsPage";
import { PortfolioPage } from "../../../framework/pom/exchange/PortfolioPage";
import { PracticePage } from "../../../framework/pom/practice/PracticePage";
import { ProductsPage } from "../../../framework/pom/shop/ProductsPage";
import { WalletPage } from "../../../framework/pom/exchange/WalletPage";

// The home page (web/src/pages/HomePage.tsx): Start practicing, a second
// button that depends on who is looking, cards that say what exists, and the
// shop's count read from the shop itself.
//
// Safe in the fully parallel suite: nothing here changes data. The tests sign
// in as the read-only demo customer, support and admin, or not at all.

test.describe("Home page (/app)", () => {
  // A visitor: Start practicing and Explore a demo, and no stale copy.
  test("a visitor gets Start practicing and Explore a demo, and no 'on the way'", async ({
    page,
  }) => {
    expected(
      "signed out: Start practicing opens /app/practice, Explore a demo opens /app/login; the page never says 'on the way' or names the build tools",
    );
    const homePage = new HomePage(page);
    const loginPage = new LoginPage(page);
    const practicePage = new PracticePage(page);
    await page.goto("/app");
    await expect(homePage.ctaPracticeLink).toHaveText("Start practicing");
    await expect(homePage.ctaDemoLink).toHaveText("Explore a demo");
    await expect(homePage.ctaAccountsLink).toHaveCount(0);
    const home = homePage.appHome;
    await expect(home).not.toContainText("on the way");
    await expect(home).not.toContainText("Vite");

    await homePage.ctaPracticeLink.click();
    await expect(page).toHaveURL(/\/app\/practice$/);
    await expect(practicePage.root).toBeVisible();

    await page.goto("/app");
    await homePage.ctaDemoLink.click();
    await expect(page).toHaveURL(/\/app\/login$/);
    await expect(loginPage.root).toBeVisible();
  });

  // A customer goes to their money.
  test("a customer gets Your accounts, which opens the bank", async ({
    page,
  }) => {
    expected(
      "signed in as the demo customer: Your accounts (no Explore a demo) opens /app/bank",
    );
    const bankPage = new BankPage(page);
    const homePage = new HomePage(page);
    fact("customer", DEMO.customer);
    await signIn(page.request, DEMO.customer);

    await page.goto("/app");
    await expect(homePage.ctaAccountsLink).toHaveText("Your accounts");
    await expect(homePage.ctaDemoLink).toHaveCount(0);
    await homePage.ctaAccountsLink.click();
    await expect(page).toHaveURL(/\/app\/bank$/);
    await expect(bankPage.root).toBeVisible();
  });

  // Staff, Support and Admin alike, go to their work.
  for (const role of ["support", "admin"] as const) {
    test(`${role} staff get Back office, which opens Bank users`, async ({
      page,
    }) => {
      expected(
        `signed in as the demo ${role}: Back office (no Your accounts) opens /app/admin/users`,
      );
      const adminUsersPage = new AdminUsersPage(page);
      const homePage = new HomePage(page);
      fact(role, DEMO[role]);
      await signIn(page.request, DEMO[role]);

      await page.goto("/app");
      await expect(homePage.ctaBackofficeLink).toHaveText("Back office");
      await expect(homePage.ctaAccountsLink).toHaveCount(0);
      await homePage.ctaBackofficeLink.click();
      await expect(page).toHaveURL(/\/app\/admin\/users$/);
      await expect(adminUsersPage.root).toBeVisible();
    });
  }

  // The shop card's count is the shop's own, never a number in the page.
  test("the shop card counts what the Products page lists", async ({
    page,
  }) => {
    expected(
      "the home card's 'N products' equals the Products page's 'N products'",
    );
    const homePage = new HomePage(page);
    const productsPage = new ProductsPage(page);
    await productsPage.goto();
    const shopCount = productsPage.count;
    await expect(shopCount).toHaveText(/^\d+ products$/);
    const listed = await shopCount.innerText();
    fact("products page", listed);

    await page.goto("/app");
    await expect(homePage.shopCount).toHaveText(listed);
    fact("home card", await homePage.shopCount.innerText());
  });

  // The crypto card's three links each open their page.
  test("the crypto card links Markets, Portfolio and Wallet", async ({
    page,
  }) => {
    expected(
      "Markets opens /app/markets, Portfolio /app/portfolio, Wallet /app/wallet",
    );
    const homePage = new HomePage(page);
    // The crypto card's links, and the page each opens.
    const links = [
      {
        name: "Markets",
        link: homePage.marketsLink,
        url: /\/app\/markets$/,
        opens: new MarketsPage(page).root,
      },
      {
        name: "Portfolio",
        link: homePage.portfolioLink,
        url: /\/app\/portfolio$/,
        opens: new PortfolioPage(page).root,
      },
      {
        name: "Wallet",
        link: homePage.walletLink,
        url: /\/app\/wallet$/,
        opens: new WalletPage(page).root,
      },
    ];
    fact(
      "links",
      links.map(({ name }) => name),
    );
    for (const { name, link, url, opens } of links) {
      await page.goto("/app");
      await link.click();
      await expect(page, name).toHaveURL(url);
      await expect(opens, name).toBeVisible();
    }
  });
});

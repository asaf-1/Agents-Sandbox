// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// A sidebar link, with its group opened first if it is shut.
import { navLink } from "../../../framework/helpers/nav";
// The page objects of the screens used here, shared with the other tests.
import { AboutPage } from "../../../framework/pom/home/AboutPage";
import { AccountMenu } from "../../../framework/pom/shell/AccountMenu";
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { BankAccountPage } from "../../../framework/pom/money/BankAccountPage";
import { HomePage } from "../../../framework/pom/home/HomePage";
import { LoginPage } from "../../../framework/pom/auth/LoginPage";
import { OrdersPage } from "../../../framework/pom/back-office/OrdersPage";
import { ProductPage } from "../../../framework/pom/shop/ProductPage";
import { ProductsPage } from "../../../framework/pom/shop/ProductsPage";
import { ProfilePage } from "../../../framework/pom/you/ProfilePage";
// The bank's API, every call in one place.
import { BankApi } from "../../../framework/api/BankApi";

// Sandbox Bank, phase 1: the shared shell around every React page
// (sidebar, home hub, account menu), the gear shop and the About page. The
// "Practice site" strip that sat above the top bar, and its test, were
// removed on 2026-11-20 at Asaf's word.
// Safe in the fully parallel suite: nothing here changes shared data, and the
// login test's session cookie lives only in its own browser context.

test.describe("Sandbox Bank shell (/app)", () => {
  // The home hub's Bank and Crypto cards are real links, and Orders opens the Orders page.
  test("the home hub links into the back office", async ({ page }) => {
    expected(
      "the bank and crypto cards are not 'Soon' and have links; the Orders link opens /app/orders",
    );
    const homePage = new HomePage(page);
    const ordersPage = new OrdersPage(page);
    await page.goto("/app");
    await expect(homePage.cardBank).not.toContainText("Soon");
    await expect(homePage.bankLink).toBeVisible();
    // Phase 3a opened the exchange, so the crypto card is a real link now.
    await expect(homePage.cardCrypto).not.toContainText("Soon");
    await expect(homePage.marketsLink).toBeVisible();

    await homePage.ordersLink.click();
    await expect(page).toHaveURL(/\/app\/orders$/);
    await expect(ordersPage.root).toBeVisible();
  });

  // The sidebar marks the page you are on, and only that one.
  test("the sidebar marks the current page", async ({ page }) => {
    expected("on /app/users, Users has aria-current=page and Home does not");
    const appShell = new AppShell(page);
    await page.goto("/app/users");
    await expect(appShell.usersLink).toHaveAttribute("aria-current", "page");
    await expect(appShell.homeLink).not.toHaveAttribute("aria-current", "page");
  });

  // The You group names the /account page for what it shows, so it never
  // reads like Bank or Profile.
  test("the sidebar's Sign-in status opens the page of that name", async ({
    page,
  }) => {
    expected(
      "the link reads 'Sign-in status' and opens /app/account, headed 'Sign-in status'; Bank and Profile keep their names",
    );
    const appShell = new AppShell(page);
    const bankAccountPage = new BankAccountPage(page);
    await page.goto("/app");
    const link = await navLink(page, "nav-link-account");
    await expect(link).toHaveText("Sign-in status");
    await expect(appShell.bankLink).toHaveText("Bank");
    await expect(appShell.profileLink).toHaveText("Profile");

    await link.click();
    await expect(page).toHaveURL(/\/app\/account$/);
    await expect(bankAccountPage.root).toBeVisible();
    await expect(appShell.heading).toHaveText("Sign-in status");
    fact("link", await link.innerText());
  });

  // The shop's first product is a crypto miner.
  test("the gear shop sells crypto gear", async ({ page }) => {
    expected("sku-001 is the Hashforge S1 Miner, in Compute");
    const appShell = new AppShell(page);
    const productPage = new ProductPage(page);
    await page.goto("/app/products/sku-001");
    await expect(appShell.heading).toHaveText("Hashforge S1 Miner");
    await expect(productPage.category).toHaveText("Compute");
  });

  // All 48 product cards have an icon, and no two share one.
  test("every product card has its own icon", async ({ page }) => {
    expected("48 icons in the grid, 48 different names");
    const productsPage = new ProductsPage(page);
    await productsPage.goto();
    const icons = productsPage.icons;
    await expect(icons).toHaveCount(48);
    // Read every icon's name and count the different ones.
    const names = await icons.evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("data-icon")),
    );
    fact("icons", names.length);
    expect(new Set(names).size).toBe(48);
  });

  // A signed-out visitor's menu offers Log in and View profile; Edit profile
  // and Settings are greyed out.
  test("the guest menu offers log in, profile and settings", async ({
    page,
  }) => {
    expected(
      "Log in and View profile visible; Edit profile and Settings aria-disabled",
    );
    const accountMenu = new AccountMenu(page);
    await page.goto("/app");
    await accountMenu.triggerButton.click();
    await expect(accountMenu.loginLink).toBeVisible();
    await expect(accountMenu.viewProfileLink).toBeVisible();
    await expect(accountMenu.editProfileLink).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await expect(accountMenu.settingsLink).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  // Each test has its own browser context, so this session cookie stays here.
  // Logging in as the demo customer shows their name and role; logging out
  // goes back to Guest.
  test("logging in shows the user and role; logging out returns to Guest", async ({
    page,
  }) => {
    expected(
      "/app/profile shows Maya Chen, Customer, and Maya in the menu; after logout the menu says Guest",
    );
    const accountMenu = new AccountMenu(page);
    const loginPage = new LoginPage(page);
    const profilePage = new ProfilePage(page);
    // Log in through the form.
    await loginPage.goto();
    await loginPage.emailInput.fill("maya@sandboxbank.test");
    await loginPage.passwordInput.fill("demo1234");
    await loginPage.submitButton.click();

    // The profile shows the demo customer.
    await expect(page).toHaveURL(/\/app\/profile$/);
    await expect(profilePage.name).toHaveText("Maya Chen");
    await expect(profilePage.role).toHaveText("Customer");
    await expect(accountMenu.triggerButton).toContainText("Maya");

    // Log out from the menu.
    await accountMenu.triggerButton.click();
    await accountMenu.logoutMenuItem.click();
    await expect(accountMenu.triggerButton).toContainText("Guest");
  });

  // The About page names the author.
  test("the About page credits the author", async ({ page }) => {
    expected("Asaf Nuri, Quality Platform Engineer");
    const aboutPage = new AboutPage(page);
    await aboutPage.goto();
    await expect(aboutPage.authorName).toHaveText("Asaf Nuri");
    await expect(aboutPage.author).toContainText("Quality Platform Engineer");
  });

  // The About page gives a way to reach the author, and its highlights count
  // the planted faults from the server.
  test("the About page lists the business contacts and counts the faults live", async ({
    page,
  }) => {
    expected(
      "email as mailto:, phone as tel:, 'More projects and work' opening the main GitHub in a new tab; no link to this repository; the practice highlight names the server's fault count",
    );
    const bankApi = new BankApi(page.request);
    const aboutPage = new AboutPage(page);
    await aboutPage.goto();
    const contacts = {
      email: "mailto:asafnuriqa@gmail.com",
      phone: "tel:+972524200706",
      github: "https://github.com/asaf-1",
    };
    for (const [id, href] of Object.entries(contacts)) {
      await expect(aboutPage.contactLink(id), id).toHaveAttribute("href", href);
    }
    fact("contacts", Object.values(contacts));
    await expect(aboutPage.contactLink("github")).toHaveAttribute(
      "target",
      "_blank",
    );
    await expect(aboutPage.contact).toContainText("More projects and work");
    // The main GitHub only, never this repository, by its name today
    // (Agents-Sandbox) or its old one, which GitHub still redirects.
    await expect(aboutPage.repositoryLinks).toHaveCount(0);

    const state = await (await bankApi.practice.getPractice()).json();
    fact("faults", state.total);
    await expect(aboutPage.highlight("practice")).toContainText(
      `${state.total} faults planted on purpose`,
    );
  });
});

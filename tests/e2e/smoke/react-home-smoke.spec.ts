// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { HomePage } from "../../../framework/pom/home/HomePage";

// The smoke test of the Home screen (/app): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-home-sanity.spec.ts.

test("the Home screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a visitor: the heading 'Agents-Sandbox', the menu, and 15 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const homePage = new HomePage(page);

  // From here on, every error the browser sees is a problem;
  // a visitor's "who am I" answers 401, and that is right.
  const watched = watchBrowser(page, baseURL!, [
    { method: "GET", path: "/api/bank/me", status: 401 },
  ]);

  await test.step("open the screen: its heading and the menu", async () => {
    await homePage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Agents-Sandbox",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(homePage.cardBank, "the bank's card").toBeVisible();
    await expect(homePage.cardCrypto, "the exchange's card").toBeVisible();
    await expect(homePage.cardShop, "the shop's card").toBeVisible();
    await expect(
      homePage.backOfficeCard,
      "the back office's card",
    ).toBeVisible();
    await expect(homePage.ctaPracticeLink, "Start practicing").toBeVisible();
    await expect(homePage.ctaDemoLink, "Explore a demo").toBeVisible();
    await expect(homePage.heroArt, "the picture").toBeVisible();
    await expect(homePage.bankLink, "the link to Bank").toBeVisible();
    await expect(homePage.transferLink, "the link to Transfer").toBeVisible();
    await expect(homePage.marketsLink, "the link to Markets").toBeVisible();
    await expect(homePage.portfolioLink, "the link to Portfolio").toBeVisible();
    await expect(homePage.walletLink, "the link to Wallet").toBeVisible();
    await expect(homePage.productsLink, "the link to Products").toBeVisible();
    await expect(homePage.ordersLink, "the link to Orders").toBeVisible();
    await expect(homePage.usersLink, "the link to Users").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});

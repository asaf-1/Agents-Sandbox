// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer, moneyAccounts } from "../../../framework/helpers/bank";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { CardsPage } from "../../../framework/pom/money/CardsPage";

// The smoke test of the Cards screen (/app/bank/cards): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-cards-sanity.spec.ts.

test("the Cards screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'Cards', the menu, and 4 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const cardsPage = new CardsPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Cards Screen");
  const [checking, savings] = (await moneyAccounts(page.request)).accounts;

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await cardsPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText("Cards");
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(cardsPage.issue, "where to get a card").toBeVisible();
    await expect(
      cardsPage.getButton(checking.id),
      "Get a card for Checking",
    ).toBeVisible();
    await expect(
      cardsPage.getButton(savings.id),
      "Get a card for Savings",
    ).toBeVisible();
    await expect(cardsPage.empty, "no cards yet").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});

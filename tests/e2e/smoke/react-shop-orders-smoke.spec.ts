// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import {
  signUpCustomer,
  ownProduct,
  buy,
} from "../../../framework/helpers/bank";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { ShopOrdersPage } from "../../../framework/pom/shop/ShopOrdersPage";

// The smoke test of the My orders screen (/app/shop/orders): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-shop-orders-sanity.spec.ts.

test("the My orders screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'My orders', the menu, and 3 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const shopOrdersPage = new ShopOrdersPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Orders Screen");
  const { order } = await buy(
    page.request,
    (await ownProduct(page.request)).id,
  );

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await shopOrdersPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "My orders",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(shopOrdersPage.table, "the orders").toBeVisible();
    await expect(
      shopOrdersPage.row(order.id),
      "the order's line",
    ).toBeVisible();
    await expect(
      shopOrdersPage.link(order.id),
      "the order's number",
    ).toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});

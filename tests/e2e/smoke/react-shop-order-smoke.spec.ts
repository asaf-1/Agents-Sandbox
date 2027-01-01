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
import { ShopOrderPage } from "../../../framework/pom/shop/ShopOrderPage";
import { ShopOrderView } from "../../../framework/pom/shop/ShopOrderView";

// The smoke test of the Order screen (/app/shop/orders/:id): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-shop-order-sanity.spec.ts.

test("the Order screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'Your order', the menu, and 9 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const shopOrderPage = new ShopOrderPage(page);
  const shopOrderView = new ShopOrderView(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Order Screen");
  const product = await ownProduct(page.request);
  const { order } = await buy(page.request, product.id);

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await shopOrderPage.goto(order.id);
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Your order",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(shopOrderView.number, "the order's number").toBeVisible();
    await expect(shopOrderView.status, "its status").toBeVisible();
    await expect(shopOrderView.account, "the account that paid").toBeVisible();
    await expect(shopOrderView.linesTable, "what was bought").toBeVisible();
    await expect(
      shopOrderView.line(product.id),
      "the product's line",
    ).toBeVisible();
    await expect(shopOrderView.subtotal, "the subtotal").toBeVisible();
    await expect(shopOrderView.total, "the total").toBeVisible();
    await expect(shopOrderView.events, "what happened to it").toBeVisible();
    await expect(shopOrderPage.backLink, "the way back").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});

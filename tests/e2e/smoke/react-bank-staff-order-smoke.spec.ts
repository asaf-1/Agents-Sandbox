// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import {
  signUpCustomer,
  signIn,
  DEMO,
  ownProduct,
  buy,
} from "../../../framework/helpers/bank";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { ShopOrderView } from "../../../framework/pom/shop/ShopOrderView";
import { StaffShopOrderPage } from "../../../framework/pom/back-office/StaffShopOrderPage";

// The smoke test of the Shop order screen (/app/admin/shop-orders/:id): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-staff-order-sanity.spec.ts.

test("the Shop order screen renders with every part in its place", async ({
  page,
  baseURL,
  request,
}) => {
  expected(
    "the demo Admin: the heading 'Shop order', the menu, and 10 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const shopOrderView = new ShopOrderView(page);
  const staffShopOrderPage = new StaffShopOrderPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(request, "Packed Customer");
  const { order } = await buy(request, (await ownProduct(request)).id);
  await signIn(page.request, DEMO.admin);

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await staffShopOrderPage.goto(order.id);
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Shop order",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(staffShopOrderPage.backLink, "the way back").toBeVisible();
    await expect(staffShopOrderPage.actions, "the buttons").toBeVisible();
    await expect(staffShopOrderPage.advanceButton, "Mark packed").toBeVisible();
    await expect(staffShopOrderPage.refundButton, "Refund").toBeVisible();
    await expect(shopOrderView.number, "the order's number").toBeVisible();
    await expect(shopOrderView.status, "its status").toBeVisible();
    await expect(shopOrderView.customer, "its customer").toBeVisible();
    await expect(shopOrderView.linesTable, "what was bought").toBeVisible();
    await expect(shopOrderView.total, "the total").toBeVisible();
    await expect(shopOrderView.events, "what happened to it").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});

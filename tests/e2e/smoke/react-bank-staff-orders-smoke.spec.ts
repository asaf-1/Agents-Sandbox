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
import { StaffShopOrdersPage } from "../../../framework/pom/back-office/StaffShopOrdersPage";

// The smoke test of the Shop orders screen (/app/admin/shop-orders): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-staff-orders-sanity.spec.ts.

test("the Shop orders screen renders with every part in its place", async ({
  page,
  baseURL,
  request,
}) => {
  expected(
    "the demo Admin: the heading 'Shop orders', the menu, and 10 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const staffShopOrdersPage = new StaffShopOrdersPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(request, "Ordering Customer");
  const { order } = await buy(request, (await ownProduct(request)).id);
  await signIn(page.request, DEMO.admin);

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await staffShopOrdersPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Shop orders",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(staffShopOrdersPage.filter, "the filter").toBeVisible();
    await expect(
      staffShopOrdersPage.filterButton("placed"),
      "To pack",
    ).toBeVisible();
    await expect(
      staffShopOrdersPage.filterButton("packed"),
      "To ship",
    ).toBeVisible();
    await expect(
      staffShopOrdersPage.filterButton("shipped"),
      "On the way",
    ).toBeVisible();
    await expect(
      staffShopOrdersPage.filterButton("delivered"),
      "Delivered",
    ).toBeVisible();
    await expect(
      staffShopOrdersPage.filterButton("refunded"),
      "Refunded",
    ).toBeVisible();
    await expect(staffShopOrdersPage.filterButton("all"), "All").toBeVisible();
    await expect(staffShopOrdersPage.table, "the orders").toBeVisible();
    await expect(
      staffShopOrdersPage.row(order.id),
      "the new order",
    ).toBeVisible();
    await expect(
      staffShopOrdersPage.status(order.id),
      "its status",
    ).toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});

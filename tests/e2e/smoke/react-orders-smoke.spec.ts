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
import { OrdersPage } from "../../../framework/pom/back-office/OrdersPage";

// The smoke test of the Orders screen (/app/orders): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-orders-sanity.spec.ts.

test("the Orders screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a visitor: the heading 'Orders', the menu, and 7 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const ordersPage = new OrdersPage(page);

  // From here on, every error the browser sees is a problem;
  // a visitor's "who am I" answers 401, and that is right.
  const watched = watchBrowser(page, baseURL!, [
    { method: "GET", path: "/api/bank/me", status: 401 },
  ]);

  await test.step("open the screen: its heading and the menu", async () => {
    await ordersPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText("Orders");
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(ordersPage.controls, "the controls").toBeVisible();
    await expect(ordersPage.modeButton("stable"), "stable").toBeVisible();
    await expect(ordersPage.modeButton("slow"), "slow").toBeVisible();
    await expect(ordersPage.modeButton("flaky"), "flaky").toBeVisible();
    await expect(ordersPage.refreshButton, "Refresh").toBeVisible();
    await expect(ordersPage.table, "the orders").toBeVisible();
    await expect(ordersPage.rows.first(), "the first order").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});

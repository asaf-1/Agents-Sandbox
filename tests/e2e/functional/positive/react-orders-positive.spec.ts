/** Playwright's test tools, with the [RESULT] block printed after every test. */
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// A run key of the test's own, so no two tests (or copies of one) share one.
import { uniqueRunKey } from "../../../../framework/helpers/bank";
// The page object of the screen used here, shared with the other tests.
import { OrdersPage } from "../../../../framework/pom/back-office/OrdersPage";

// The positive side of react-orders.spec.ts: one type of test per file.

/** The React Orders page, which loads its data with TanStack Query. */
test.describe("React Orders (TanStack Query)", () => {
  // In stable mode the seeded orders load.
  test("stable mode loads seeded orders", async ({ page }) => {
    const runKey = uniqueRunKey("orders-stable");
    expected("the orders table shows ORD-1001");
    const ordersPage = new OrdersPage(page);
    await page.goto(`/app/orders?runKey=${runKey}`);
    await expect(ordersPage.table).toBeVisible();
    await expect(ordersPage.table).toContainText("ORD-1001");
  });

  // In flaky mode the first load fails once, and the query's retry recovers it.
  test("flaky mode recovers through the query retry", async ({ page }) => {
    const runKey = uniqueRunKey("orders-flaky");
    expected("after one 503 and a retry, the table shows ORD-1001");
    const ordersPage = new OrdersPage(page);
    // mode=flaky returns one 503 per runKey, then succeeds; retry: 1 recovers it.
    await page.goto(`/app/orders?runKey=${runKey}`);
    await ordersPage.modeButton("flaky").click();
    await ordersPage.refreshButton.click();
    await expect(ordersPage.table).toBeVisible();
    await expect(ordersPage.table).toContainText("ORD-1001");
  });
});

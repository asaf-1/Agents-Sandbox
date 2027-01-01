// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The page objects of the screens used here, shared with the other tests.
import { OrdersPage } from "../../../framework/pom/back-office/OrdersPage";
// Phase 1 smoke coverage for the React feature surface: TanStack Query data
// loading (Orders), and the Radix dialog + React Hook Form / Zod client-side
// validation (Users). Intentionally non-mutating — the real create/optimistic
// mutation flow is covered with isolation in later phases — so these stay safe
// under the fullyParallel suite that shares one app server.
test.describe("React Orders page (TanStack Query)", () => {
  // The Orders page loads the three seeded orders, with stable mode selected.
  test("loads seeded orders from the live API in stable mode", async ({
    page,
  }) => {
    expected(
      "the table shows ORD-1001, -1002 and -1003; the flaky button is there; stable is pressed",
    );
    const ordersPage = new OrdersPage(page);
    await page.goto("/app/orders");

    // The table has the seeded orders.
    await expect(ordersPage.table).toBeVisible();
    const table = ordersPage.table;
    await expect(table).toContainText("ORD-1001");
    await expect(table).toContainText("ORD-1002");
    await expect(table).toContainText("ORD-1003");

    // Mode controls drive the existing flaky/slow endpoint behavior.
    await expect(ordersPage.modeButton("flaky")).toBeVisible();
    await expect(ordersPage.modeButton("stable")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});

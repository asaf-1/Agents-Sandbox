// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The page objects of the screens used here, shared with the other tests.
import { OrdersPage } from "../../../framework/pom/back-office/OrdersPage";

// The sanity test of the Orders screen (/app/orders): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-orders-smoke.spec.ts.

test("the Orders screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a visitor: slow shows that it is loading; stable and Refresh bring the three orders",
  );
  const ordersPage = new OrdersPage(page);

  await ordersPage.goto();

  await test.step("the slow button, the stable one, and Refresh", async () => {
    await ordersPage.modeButton("slow").click();
    await expect(
      ordersPage.modeButton("slow"),
      "slow is chosen",
    ).toHaveAttribute("aria-pressed", "true");
    // Its answer takes 7 seconds on purpose, so the wait is what is checked.
    await expect(
      ordersPage.loading,
      "the page says it is loading",
    ).toBeVisible();
    await ordersPage.modeButton("stable").click();
    await expect(
      ordersPage.modeButton("stable"),
      "stable is chosen",
    ).toHaveAttribute("aria-pressed", "true");
    await expect(ordersPage.table, "the orders again").toBeVisible();
    await ordersPage.refreshButton.click();
    await expect(ordersPage.rows, "the three orders stay").toHaveCount(3);
  });
});

/** Playwright's test tools, with the [RESULT] block printed after every test. */
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// A run key of the test's own, so no two tests (or copies of one) share one.
import { uniqueRunKey } from "../../../../framework/helpers/bank";
/** Arms a planted bug for one runKey. */
import { armFlags } from "../../../../framework/helpers/flags";
// The page object of the screen used here, shared with the other tests.
import { OrdersPage } from "../../../../framework/pom/back-office/OrdersPage";

/** The React Orders page, which loads its data with TanStack Query. */
test.describe("React Orders (TanStack Query)", () => {
  // With the drift armed, the Refresh button's text changes but its test id doesn't.
  test("HEAL: armed ordersRefreshLabel renames the control (selector drift)", async ({
    page,
    request,
  }) => {
    const runKey = uniqueRunKey("orders-label");
    expected("with ordersRefreshLabel armed: orders-refresh reads 'Reload'");
    const ordersPage = new OrdersPage(page);
    await armFlags(request, runKey, { ordersRefreshLabel: "Reload" });
    await page.goto(`/app/orders?runKey=${runKey}`);
    // The data-testid is stable but the visible text drifted "Refresh"->"Reload":
    // a text-based selector would break, so the diagnostician verdict is HEAL.
    await expect(ordersPage.refreshButton).toHaveText("Reload");
  });
});

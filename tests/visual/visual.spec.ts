// Playwright's test tools, with the [RESULT] block printed after every test.
import { expect, expected, test } from "../../framework/fixtures/resultBlock";
// A run key of the test's own, so no two tests (or copies of one) share one.
import { uniqueRunKey } from "../../framework/helpers/bank";

// Visual-regression snapshots for the React surface. Opt-in
// (npm run test:visual) and excluded from the gated suite because Windows and
// Linux draw text a little differently: each has its own saved picture, in
// visual.spec.ts-snapshots/ (win32 for the PC, linux for GitHub). After a change
// to how the page looks, check the new look, then save new pictures:
//   npm run test:visual -- --update-snapshots
test.describe("React surface visual snapshots", () => {
  // The Orders page looks the same as its saved picture, within 200 pixels. The
  // coin prices in the top bar change all the time, so that strip is covered.
  test("orders page renders consistently", async ({ page }) => {
    const runKey = uniqueRunKey("visual-orders");
    expected(
      "the orders page matches its saved picture within 200 pixels, the moving price strip covered",
    );
    await page.goto(`/app/orders?runKey=${runKey}`);
    await expect(page.getByTestId("orders-table")).toBeVisible();
    await expect(page).toHaveScreenshot("orders-page.png", {
      maxDiffPixels: 200,
      mask: [page.getByTestId("market-ticker")],
    });
  });
});

// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The page object of the screen used here, shared with the other tests.
import { ProductsPage } from "../../../../framework/pom/shop/ProductsPage";

// The refusals of react-products.spec.ts: one type of test per file. It only
// reads the catalog, so it is safe next to every other test.

test.describe("React Products catalog", () => {
  // A search with no match shows the empty state.
  test("search shows the empty state for a no-match query", async ({
    page,
  }) => {
    expected("searching 'zzz-no-such-product' shows products-no-results");
    const productsPage = new ProductsPage(page);
    await productsPage.goto();
    await productsPage.searchInput.fill("zzz-no-such-product");
    await expect(productsPage.noResults).toBeVisible();
  });
});

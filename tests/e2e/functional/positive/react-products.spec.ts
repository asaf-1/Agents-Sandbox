// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The page objects of the screens used here, shared with the other tests.
import { ProductPage } from "../../../../framework/pom/shop/ProductPage";
import { ProductsPage } from "../../../../framework/pom/shop/ProductsPage";

// Read-only catalog -> fully parallel-safe. The 48 parametrized detail tests
// give the suite enough volume that sharding + multiple workers pays off.

// sku-001 to sku-048.
const PRODUCT_IDS = Array.from(
  { length: 48 },
  (_, i) => `sku-${String(i + 1).padStart(3, "0")}`,
);
// The six categories, eight products each.
const CATEGORIES = [
  "Compute",
  "Storage",
  "Network",
  "Security",
  "Observability",
  "Data",
];

test.describe("React Products catalog", () => {
  // All 48 products are listed.
  test("lists all 48 seeded products", async ({ page }) => {
    expected("'48 products' and 48 items in the grid");
    const productsPage = new ProductsPage(page);
    await productsPage.goto();
    await expect(productsPage.grid).toBeVisible();
    await expect(productsPage.count).toHaveText("48 products");
    await expect(productsPage.cards).toHaveCount(48);
  });

  // One test per category: the filter leaves its 8 products.
  for (const category of CATEGORIES) {
    test(`filters the catalog to ${category} (8 items)`, async ({ page }) => {
      expected(`'8 products' and 8 items after filtering to ${category}`);
      const productsPage = new ProductsPage(page);
      fact("category", category);
      await productsPage.goto();
      await productsPage.filterButton(category).click();
      await expect(productsPage.count).toHaveText("8 products");
      await expect(productsPage.cards).toHaveCount(8);
    });
  }

  // The sort button switches from name to price.
  test("sort toggles between name and price", async ({ page }) => {
    expected("'Sort: name', then 'Sort: price' after a click");
    const productsPage = new ProductsPage(page);
    await productsPage.goto();
    await expect(productsPage.sortButton).toHaveText("Sort: name");
    await productsPage.sortButton.click();
    await expect(productsPage.sortButton).toHaveText("Sort: price");
  });
});

test.describe("React Product detail (parametrized across the catalog)", () => {
  // One test per product: its detail page shows the SKU, category, price and status.
  for (const id of PRODUCT_IDS) {
    test(`product ${id} detail loads with full metadata`, async ({ page }) => {
      expected(
        `the detail for ${id}: its SKU, a category, a $ price and a status`,
      );
      const productPage = new ProductPage(page);
      fact("sku", id);
      await page.goto(`/app/products/${id}`);
      await expect(productPage.detail).toBeVisible();
      await expect(productPage.sku).toHaveText(id);
      await expect(productPage.category).toBeVisible();
      await expect(productPage.price).toContainText("$");
      await expect(productPage.detailStatus).toBeVisible();
    });
  }
});

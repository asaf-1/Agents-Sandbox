// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The page objects of the screens used here, shared with the other tests.
import { ProductPage } from "../../../framework/pom/shop/ProductPage";
import { ProductsPage } from "../../../framework/pom/shop/ProductsPage";

// The sanity test of the Products screen (/app/products): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-products-smoke.spec.ts.

test("the Products screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a visitor: the search, a category, All and the sort button react; a product opens and the way back returns",
  );
  const productPage = new ProductPage(page);
  const productsPage = new ProductsPage(page);

  await productsPage.goto();

  await test.step("the search narrows the list", async () => {
    const name = await productsPage.productName("sku-001").innerText();
    await productsPage.searchInput.fill(name);
    await expect(
      productsPage.productCard("sku-001"),
      "the product is found",
    ).toBeVisible();
    await productsPage.searchInput.fill("");
    await expect(productsPage.count, "cleared, all are back").toHaveText(
      "48 products",
    );
  });

  await test.step("a category and All", async () => {
    await productsPage.filterButton("Storage").click();
    await expect(
      productsPage.filterButton("Storage"),
      "Storage is chosen",
    ).toHaveAttribute("aria-pressed", "true");
    await expect(productsPage.count, "with its eight products").toHaveText(
      "8 products",
    );
    await productsPage.filterButton("All").click();
    await expect(productsPage.count, "All brings every product").toHaveText(
      "48 products",
    );
  });

  await test.step("the sort button switches", async () => {
    await expect(productsPage.sortButton, "by name at first").toHaveText(
      "Sort: name",
    );
    await productsPage.sortButton.click();
    await expect(productsPage.sortButton, "then by price").toHaveText(
      "Sort: price",
    );
  });

  await test.step("a product opens, and the way back returns", async () => {
    await productsPage.allProductLinks.first().click();
    await expect(productPage.detail, "the product's screen").toBeVisible();
    await productPage.backLink.click();
    await expect(productsPage.grid, "the list again").toBeVisible();
  });
});

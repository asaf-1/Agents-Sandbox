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
import { ProductsPage } from "../../../framework/pom/shop/ProductsPage";

// The smoke test of the Products screen (/app/products): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-products-sanity.spec.ts.

test("the Products screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a visitor: the heading 'Products', the menu, and 8 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const productsPage = new ProductsPage(page);

  // From here on, every error the browser sees is a problem;
  // a visitor's "who am I" answers 401, and that is right.
  const watched = watchBrowser(page, baseURL!, [
    { method: "GET", path: "/api/bank/me", status: 401 },
  ]);

  await test.step("open the screen: its heading and the menu", async () => {
    await productsPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Products",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(productsPage.controls, "the controls").toBeVisible();
    await expect(productsPage.searchInput, "the search box").toBeVisible();
    await expect(productsPage.filters, "the categories").toBeVisible();
    await expect(productsPage.filterButton("All"), "All").toBeVisible();
    await expect(
      productsPage.filterButton("Compute"),
      "one category",
    ).toBeVisible();
    await expect(productsPage.sortButton, "the sort button").toBeVisible();
    await expect(productsPage.count, "how many there are").toBeVisible();
    await expect(productsPage.grid, "the products").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});

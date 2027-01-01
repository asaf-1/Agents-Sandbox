// The Products screen (/app/products).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class ProductsPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // Search, the category buttons, and the sort button.
  readonly controls: Locator;
  readonly searchInput: Locator;
  readonly filters: Locator;
  readonly sortButton: Locator;

  // Loading.
  readonly loading: Locator;

  // The error.
  readonly error: Locator;

  // How many match, then the cards or "No products match".
  readonly count: Locator;
  readonly noResults: Locator;
  readonly grid: Locator;

  // Every row or button of a kind, whatever its id.
  readonly allProductLinks: Locator;
  readonly allProductPrices: Locator;

  // Every product's card, and every card's icon.
  readonly cards: Locator;
  readonly icons: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("products-page");
    this.controls = page.getByTestId("products-controls");
    this.searchInput = page.getByTestId("products-search");
    this.filters = page.getByTestId("products-filters");
    this.sortButton = page.getByTestId("products-sort");
    this.loading = page.getByTestId("products-loading");
    this.error = page.getByTestId("products-error");
    this.count = page.getByTestId("products-count");
    this.noResults = page.getByTestId("products-no-results");
    this.grid = page.getByTestId("products-grid");
    this.allProductLinks = page.locator('[data-testid^="product-link-"]');
    this.allProductPrices = page.locator('[data-testid^="product-price-"]');
    this.cards = this.grid.locator("li");
    this.icons = this.grid.locator("svg[data-icon]");
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/products${query}`);
  }

  // Search, the category buttons, and the sort button.
  filterButton(c: string): Locator {
    return this.page.getByTestId(`products-filter-${c}`);
  }

  // Each card.
  productCard(pId: string): Locator {
    return this.page.getByTestId(`product-card-${pId}`);
  }

  productCategory(pId: string): Locator {
    return this.page.getByTestId(`product-category-${pId}`);
  }

  productLink(pId: string): Locator {
    return this.page.getByTestId(`product-link-${pId}`);
  }

  productName(pId: string): Locator {
    return this.page.getByTestId(`product-name-${pId}`);
  }

  productStock(pId: string): Locator {
    return this.page.getByTestId(`product-stock-${pId}`);
  }

  productPrice(pId: string): Locator {
    return this.page.getByTestId(`product-price-${pId}`);
  }

  productStatus(pId: string): Locator {
    return this.page.getByTestId(`product-status-${pId}`);
  }
}

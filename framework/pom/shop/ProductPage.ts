// A gear-shop product page (/app/products/:id): its name, SKU, price, stock,
// status and the buy area.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";
// The page's actions (with their intent words) and its contract.
import { productPageProfile } from "../../agents/recovery/pageProfiles/productPageProfile";
import { productPageContract } from "../../agents/validation/contracts";
// The base page that heals a stale locator.
import { SelfHealingPage } from "../SelfHealingPage";

export class ProductPage extends SelfHealingPage {
  // The parts of the page the tests read directly.
  readonly detail: Locator;
  readonly title: Locator;
  readonly price: Locator;
  readonly buyArea: Locator;

  // The rest of the screen's parts.
  readonly signedOut: Locator;
  readonly panel: Locator;
  readonly yourPrice: Locator;
  // The loyalty tier, and what unlocks the next one.
  readonly loyalty: Locator;

  // Why it can't be bought.
  readonly demo: Locator;
  readonly backordered: Locator;
  readonly soldOut: Locator;
  readonly form: Locator;

  // How many, then the button.
  readonly quantityInput: Locator;
  readonly addButton: Locator;

  // What happened.
  readonly added: Locator;
  readonly goCartLink: Locator;
  readonly error: Locator;
  readonly inCart: Locator;
  readonly restockPanel: Locator;
  readonly restockStockInput: Locator;
  readonly restockSaveButton: Locator;
  readonly restockSaved: Locator;
  readonly restockError: Locator;

  // The screen.
  readonly root: Locator;

  // Products / this SKU.
  readonly breadcrumb: Locator;
  readonly backLink: Locator;

  // Loading.
  readonly loading: Locator;

  // The error.
  readonly productError: Locator;

  // The product.
  readonly sku: Locator;
  readonly category: Locator;
  readonly stock: Locator;
  readonly detailStatus: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    super(page, productPageProfile.pageLabel);
    this.detail = page.getByTestId("product-detail");
    this.title = page.getByTestId("app-heading");
    this.price = page.getByTestId("product-detail-price");
    this.buyArea = page.getByTestId("product-buy");
    this.signedOut = page.getByTestId("buy-signed-out");
    this.panel = page.getByTestId("buy-panel");
    this.yourPrice = page.getByTestId("buy-your-price");
    this.loyalty = page.getByTestId("buy-loyalty");
    this.demo = page.getByTestId("buy-demo");
    this.backordered = page.getByTestId("buy-backordered");
    this.soldOut = page.getByTestId("buy-sold-out");
    this.form = page.getByTestId("buy-form");
    this.quantityInput = page.getByTestId("buy-quantity");
    this.addButton = page.getByTestId("buy-add");
    this.added = page.getByTestId("buy-added");
    this.goCartLink = page.getByTestId("buy-go-cart");
    this.error = page.getByTestId("buy-error");
    this.inCart = page.getByTestId("buy-in-cart");
    this.restockPanel = page.getByTestId("restock-panel");
    this.restockStockInput = page.getByTestId("restock-stock");
    this.restockSaveButton = page.getByTestId("restock-save");
    this.restockSaved = page.getByTestId("restock-saved");
    this.restockError = page.getByTestId("restock-error");
    this.root = page.getByTestId("product-detail-page");
    this.breadcrumb = page.getByTestId("product-breadcrumb");
    this.backLink = page.getByTestId("product-back");
    this.loading = page.getByTestId("product-loading");
    this.productError = page.getByTestId("product-error");
    this.sku = page.getByTestId("product-sku");
    this.category = page.getByTestId("product-category");
    this.stock = page.getByTestId("product-stock");
    this.detailStatus = page.getByTestId("product-detail-status");
  }

  // Opens one product, under a test's own runKey when one is given (the AI
  // agents' broken state is armed per runKey), and waits until it has drawn.
  async goto(id: string, runKey?: string) {
    const query = runKey ? `?runKey=${encodeURIComponent(runKey)}` : "";
    await this.page.goto(`/app/products/${encodeURIComponent(id)}${query}`);
    await this.detail.waitFor({ state: "visible" });
    await this.buyArea.waitFor({ state: "visible" });
  }

  // Fails the test unless the page matches its contract.
  async expectLoaded() {
    return this.validateContractOrThrow(productPageContract);
  }

  // The healing click back to the product list.
  async backToProducts() {
    return this.clickAction(productPageProfile.actions.backToProducts);
  }
}

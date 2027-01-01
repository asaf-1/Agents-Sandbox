// The orders and price alerts panel, on a coin's screen and on Portfolio.
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class OrdersPanel {
  readonly page: Page;

  // More of it.
  readonly ordersPanel: Locator;

  // The limit order.
  readonly orderForm: Locator;
  readonly orderSideSelect: Locator;
  readonly orderAmountInput: Locator;
  readonly orderLimitInput: Locator;
  readonly orderAccountSelect: Locator;
  readonly orderError: Locator;
  readonly orderPlaceButton: Locator;

  // The price alert.
  readonly alertForm: Locator;
  readonly alertDirectionSelect: Locator;
  readonly alertPriceInput: Locator;
  readonly alertError: Locator;
  readonly alertSetButton: Locator;
  readonly ordersDemoNote: Locator;

  // This coin's orders, with Cancel on the open ones.
  readonly ordersEmpty: Locator;
  readonly ordersList: Locator;

  // This coin's alerts, with Cancel on the watching ones.
  readonly alertsEmpty: Locator;
  readonly alertsList: Locator;
  readonly portfolioOrders: Locator;
  readonly portfolioOrdersEmpty: Locator;

  // Every row or button of a kind, whatever its id.
  readonly allAlertRows: Locator;
  readonly allOrderRows: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.ordersPanel = page.getByTestId("orders-panel");
    this.orderForm = page.getByTestId("order-form");
    this.orderSideSelect = page.getByTestId("order-side");
    this.orderAmountInput = page.getByTestId("order-amount");
    this.orderLimitInput = page.getByTestId("order-limit");
    this.orderAccountSelect = page.getByTestId("order-account");
    this.orderError = page.getByTestId("order-error");
    this.orderPlaceButton = page.getByTestId("order-place");
    this.alertForm = page.getByTestId("alert-form");
    this.alertDirectionSelect = page.getByTestId("alert-direction");
    this.alertPriceInput = page.getByTestId("alert-price");
    this.alertError = page.getByTestId("alert-error");
    this.alertSetButton = page.getByTestId("alert-set");
    this.ordersDemoNote = page.getByTestId("orders-demo-note");
    this.ordersEmpty = page.getByTestId("orders-empty");
    this.ordersList = page.getByTestId("orders-list");
    this.alertsEmpty = page.getByTestId("alerts-empty");
    this.alertsList = page.getByTestId("alerts-list");
    this.portfolioOrders = page.getByTestId("portfolio-orders");
    this.portfolioOrdersEmpty = page.getByTestId("portfolio-orders-empty");
    this.allAlertRows = page.locator('[data-testid^="alert-row-"]');
    this.allOrderRows = page.locator('[data-testid^="order-row-"]');
  }

  // This coin's orders, with Cancel on the open ones.
  orderRow(orderId: string): Locator {
    return this.page.getByTestId(`order-row-${orderId}`);
  }

  orderStatus(orderId: string): Locator {
    return this.page.getByTestId(`order-status-${orderId}`);
  }

  orderCancelButton(orderId: string): Locator {
    return this.page.getByTestId(`order-cancel-${orderId}`);
  }

  // This coin's alerts, with Cancel on the watching ones.
  alertRow(alertId: string): Locator {
    return this.page.getByTestId(`alert-row-${alertId}`);
  }

  alertStatus(alertId: string): Locator {
    return this.page.getByTestId(`alert-status-${alertId}`);
  }

  alertCancelButton(alertId: string): Locator {
    return this.page.getByTestId(`alert-cancel-${alertId}`);
  }

  portfolioOrder(orderId: string): Locator {
    return this.page.getByTestId(`portfolio-order-${orderId}`);
  }

  portfolioOrderCancelButton(orderId: string): Locator {
    return this.page.getByTestId(`portfolio-order-cancel-${orderId}`);
  }
}

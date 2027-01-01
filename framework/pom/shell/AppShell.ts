// The frame around every screen: the side menu, the top bar and the screen's
// own heading.
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class AppShell {
  readonly page: Page;

  // The whole part.
  readonly root: Locator;

  // Phone only.
  readonly toggleButton: Locator;

  // The logo and the site's name, linking home.
  readonly brandLink: Locator;

  // The menu, one group at a time.
  readonly nav: Locator;

  // `end`.
  readonly practiceLink: Locator;

  // Your progress.
  readonly progressLink: Locator;
  readonly homeLink: Locator;

  // The groups below fold away.
  readonly bankLink: Locator;
  readonly transferLink: Locator;
  readonly billsLink: Locator;
  readonly cardsLink: Locator;
  readonly loansLink: Locator;
  readonly requestsLink: Locator;
  readonly insightsLink: Locator;
  readonly marketsLink: Locator;
  readonly portfolioLink: Locator;
  readonly walletLink: Locator;
  readonly productsLink: Locator;

  // The cart and the customer's orders, once signed in.
  readonly cartLink: Locator;
  readonly shopOrdersLink: Locator;
  readonly ordersLink: Locator;
  readonly usersLink: Locator;

  // Staff only.
  readonly bankUsersLink: Locator;
  readonly loanRequestsLink: Locator;
  readonly supportInboxLink: Locator;

  // Staff.
  readonly staffShopOrdersLink: Locator;
  readonly auditLink: Locator;
  readonly booksLink: Locator;
  readonly profileLink: Locator;
  readonly settingsLink: Locator;
  readonly devicesLink: Locator;
  readonly supportLink: Locator;

  // Who you are signed in as (the page at /account).
  readonly accountLink: Locator;

  // Developers after You.
  readonly graphqlLink: Locator;

  // The REST API docs open in a new tab.
  readonly apiDocsLink: Locator;
  readonly developerLink: Locator;

  // About the site and who built it.
  readonly aboutLink: Locator;

  // Phone only.
  readonly backdrop: Locator;
  readonly marketTicker: Locator;
  readonly main: Locator;

  // More of it.
  readonly heading: Locator;

  // The page itself, the side bar, every link of the menu, and the strip that is gone.
  readonly document: Locator;
  readonly sidebar: Locator;
  readonly navLinks: Locator;
  readonly practiceBanner: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("app-root");
    this.toggleButton = page.getByTestId("nav-toggle");
    this.brandLink = page.getByTestId("nav-brand");
    this.nav = page.getByTestId("app-nav");
    this.practiceLink = page.getByTestId("nav-link-practice");
    this.progressLink = page.getByTestId("nav-link-progress");
    this.homeLink = page.getByTestId("nav-link-home");
    this.bankLink = page.getByTestId("nav-link-bank");
    this.transferLink = page.getByTestId("nav-link-transfer");
    this.billsLink = page.getByTestId("nav-link-bills");
    this.cardsLink = page.getByTestId("nav-link-cards");
    this.loansLink = page.getByTestId("nav-link-loans");
    this.requestsLink = page.getByTestId("nav-link-requests");
    this.insightsLink = page.getByTestId("nav-link-insights");
    this.marketsLink = page.getByTestId("nav-link-markets");
    this.portfolioLink = page.getByTestId("nav-link-portfolio");
    this.walletLink = page.getByTestId("nav-link-wallet");
    this.productsLink = page.getByTestId("nav-link-products");
    this.cartLink = page.getByTestId("nav-link-cart");
    this.shopOrdersLink = page.getByTestId("nav-link-shop-orders");
    this.ordersLink = page.getByTestId("nav-link-orders");
    this.usersLink = page.getByTestId("nav-link-users");
    this.bankUsersLink = page.getByTestId("nav-link-bank-users");
    this.loanRequestsLink = page.getByTestId("nav-link-loan-requests");
    this.supportInboxLink = page.getByTestId("nav-link-support-inbox");
    this.staffShopOrdersLink = page.getByTestId("nav-link-staff-shop-orders");
    this.auditLink = page.getByTestId("nav-link-audit");
    this.booksLink = page.getByTestId("nav-link-books");
    this.profileLink = page.getByTestId("nav-link-profile");
    this.settingsLink = page.getByTestId("nav-link-settings");
    this.devicesLink = page.getByTestId("nav-link-devices");
    this.supportLink = page.getByTestId("nav-link-support");
    this.accountLink = page.getByTestId("nav-link-account");
    this.graphqlLink = page.getByTestId("nav-link-graphql");
    this.apiDocsLink = page.getByTestId("nav-link-api-docs");
    this.developerLink = page.getByTestId("nav-link-developer");
    this.aboutLink = page.getByTestId("nav-link-about");
    this.backdrop = page.getByTestId("nav-backdrop");
    this.marketTicker = page.getByTestId("market-ticker");
    this.main = page.getByTestId("app-main");
    this.heading = page.getByTestId("app-heading");
    this.document = page.locator("html");
    this.sidebar = page.locator("aside.sidebar");
    this.navLinks = this.nav.locator("a");
    this.practiceBanner = page.getByTestId("practice-banner");
  }

  // One part, by its id.
  groupButton(id: string): Locator {
    return this.page.getByTestId(`nav-group-${id}`);
  }

  // One link of the menu, by the end of its test id.
  navLink(name: string): Locator {
    return this.page.getByTestId(`nav-link-${name}`);
  }

  // A group's title in the menu.
  groupTitle(title: string): Locator {
    return this.nav.getByText(title, { exact: true });
  }

  // One link of the breadcrumb above a screen.
  breadcrumbLink(name: string): Locator {
    return this.page
      .getByRole("navigation", { name: "Breadcrumb" })
      .getByRole("link", { name });
  }
}

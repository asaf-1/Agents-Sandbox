// The bank's home page (/app): the hero, the four area cards, and the links
// into the back office.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";
// The page's actions (with their intent words) and its contract.
import { homePageProfile } from "../../agents/recovery/pageProfiles/homePageProfile";
import { homePageContract } from "../../agents/validation/contracts";
// The base page that heals a stale locator.
import { SelfHealingPage } from "../SelfHealingPage";

export class HomePage extends SelfHealingPage {
  // The parts of the page the tests read directly.
  readonly heading: Locator;
  readonly backOfficeCard: Locator;
  readonly ordersLink: Locator;
  readonly usersLink: Locator;

  // The rest of the screen's parts.
  readonly ctaDemoLink: Locator;
  readonly ctaBackofficeLink: Locator;
  readonly ctaAccountsLink: Locator;
  readonly appHome: Locator;
  // Start practicing, the button for who is looking, and About.
  readonly ctaPracticeLink: Locator;
  readonly aboutLink: Locator;

  // One card per area.
  readonly cardBank: Locator;
  readonly bankLink: Locator;
  readonly transferLink: Locator;
  readonly cardCrypto: Locator;
  readonly marketsLink: Locator;
  readonly portfolioLink: Locator;
  readonly walletLink: Locator;
  readonly cardShop: Locator;

  // The count is the shop's own, added once it has answered.
  readonly shopCount: Locator;
  readonly productsLink: Locator;
  readonly heroArt: Locator;

  // The coins on the far side of the ring, behind the core.
  readonly heroCoinsBack: Locator;

  // The core.
  readonly heroCore: Locator;

  // The coins on the near side of the ring, in front of the core.
  readonly heroCoinsFront: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    super(page, homePageProfile.pageLabel);
    this.heading = page.getByTestId("app-heading");
    this.backOfficeCard = page.getByTestId("hub-card-backoffice");
    this.ordersLink = page.getByTestId("hub-link-orders");
    this.usersLink = page.getByTestId("hub-link-users");
    this.ctaDemoLink = page.getByTestId("hub-cta-demo");
    this.ctaBackofficeLink = page.getByTestId("hub-cta-backoffice");
    this.ctaAccountsLink = page.getByTestId("hub-cta-accounts");
    this.appHome = page.getByTestId("app-home");
    this.ctaPracticeLink = page.getByTestId("hub-cta-practice");
    this.aboutLink = page.getByTestId("nav-about");
    this.cardBank = page.getByTestId("hub-card-bank");
    this.bankLink = page.getByTestId("hub-link-bank");
    this.transferLink = page.getByTestId("hub-link-transfer");
    this.cardCrypto = page.getByTestId("hub-card-crypto");
    this.marketsLink = page.getByTestId("hub-link-markets");
    this.portfolioLink = page.getByTestId("hub-link-portfolio");
    this.walletLink = page.getByTestId("hub-link-wallet");
    this.cardShop = page.getByTestId("hub-card-shop");
    this.shopCount = page.getByTestId("hub-shop-count");
    this.productsLink = page.getByTestId("hub-link-products");
    this.heroArt = page.getByTestId("hero-art");
    this.heroCoinsBack = page.getByTestId("hero-coins-back");
    this.heroCore = page.getByTestId("hero-core");
    this.heroCoinsFront = page.getByTestId("hero-coins-front");
  }

  // Opens the home page, and waits for its heading.
  async goto() {
    await this.page.goto("/app");
    await this.heading.waitFor({ state: "visible" });
  }

  // Fails the test unless the page matches its contract.
  async expectLoaded() {
    return this.validateContractOrThrow(homePageContract);
  }

  // Each action below goes through the healing click of the base page.
  async openOrders() {
    return this.clickAction(homePageProfile.actions.openOrders);
  }

  async openUsers() {
    return this.clickAction(homePageProfile.actions.openUsers);
  }

  async startPracticing() {
    return this.clickAction(homePageProfile.actions.startPracticing);
  }

  // The coins on the far side of the ring, behind the core.
  heroCoinBack(index: string): Locator {
    return this.page.getByTestId(`hero-coin-back-${index}`);
  }

  // The coins on the near side of the ring, in front of the core.
  heroCoinFront(index: string): Locator {
    return this.page.getByTestId(`hero-coin-front-${index}`);
  }
}

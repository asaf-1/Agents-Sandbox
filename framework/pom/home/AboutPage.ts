// The About screen (/app/about).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class AboutPage {
  readonly page: Page;

  // More of it.
  readonly appAbout: Locator;

  // Who built it, what they do, and why this site.
  readonly author: Locator;
  readonly authorName: Locator;

  // The way in.
  readonly practiceLink: Locator;

  // How to reach Asaf for business.
  readonly contact: Locator;

  // What runs behind the site, one card each.
  readonly highlights: Locator;

  // What the site is.
  readonly navHomeLink: Locator;

  // Links to this repository, by either of its names: there are none.
  readonly repositoryLinks: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.appAbout = page.getByTestId("app-about");
    this.author = page.getByTestId("about-author");
    this.authorName = page.getByTestId("about-author-name");
    this.practiceLink = page.getByTestId("about-practice");
    this.contact = page.getByTestId("about-contact");
    this.highlights = page.getByTestId("about-highlights");
    this.navHomeLink = page.getByTestId("nav-home");
    this.repositoryLinks = page.locator(
      '[data-testid="app-about"] a[href*="Agents-Sandbox"], [data-testid="app-about"] a[href*="Agents-Playground"]',
    );
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/about${query}`);
  }

  // How to reach Asaf for business.
  contactLink(contactId: string): Locator {
    return this.page.getByTestId(`about-contact-${contactId}`);
  }

  // What runs behind the site, one card each.
  highlight(id: string): Locator {
    return this.page.getByTestId(`about-highlight-${id}`);
  }
}

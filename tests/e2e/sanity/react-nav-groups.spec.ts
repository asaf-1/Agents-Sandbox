// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// The page objects of the screens used here, shared with the other tests.
import { AboutPage } from "../../../framework/pom/home/AboutPage";
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { BankPage } from "../../../framework/pom/money/BankPage";
import { TransferPage } from "../../../framework/pom/money/TransferPage";

// The sidebar's groups that fold away (web/src/components/Layout.tsx): Money,
// Exchange, Shop, Back office, You and Developers start shut, except the one
// holding the page you are on; a heading opens and shuts its group; what you
// open stays open while you move around, and the next visit starts shut again
// (nothing is kept in the browser since 2026-12-05: groups that opened by
// themselves on a first look were "not good").
//
// Safe in the fully parallel suite: nothing here signs in or changes data,
// and each test's browser has its own storage.

// The six groups, by their heading's id.
const GROUPS = ["money", "exchange", "shop", "backoffice", "you", "developers"];

test.describe("Sidebar groups (/app)", () => {
  // On Home every group is shut; on Transfer only Money is open.
  test("groups start shut, except the one holding the page you are on", async ({
    page,
  }) => {
    expected(
      "on /app all six headings are shut and Markets is hidden; on /app/bank/transfer only Money is open, Transfer shows and Markets is hidden",
    );
    const appShell = new AppShell(page);
    const transferPage = new TransferPage(page);
    fact("groups", GROUPS);
    await page.goto("/app");
    for (const id of GROUPS) {
      await expect(appShell.groupButton(id), id).toHaveAttribute(
        "aria-expanded",
        "false",
      );
    }
    await expect(appShell.marketsLink).toBeHidden();
    // The two links outside any group always show.
    await expect(appShell.practiceLink).toBeVisible();
    await expect(appShell.homeLink).toBeVisible();

    await transferPage.goto();
    for (const id of GROUPS) {
      await expect(appShell.groupButton(id), id).toHaveAttribute(
        "aria-expanded",
        id === "money" ? "true" : "false",
      );
    }
    await expect(appShell.transferLink).toBeVisible();
    await expect(appShell.marketsLink).toBeHidden();
  });

  // About is about the site, not about you: last, outside every group, and
  // always shown.
  test("About sits last, on its own, outside every group", async ({ page }) => {
    expected(
      "on /app with every group shut: About shows, is the menu's last link, and sits in no group; on /app/about no group opens",
    );
    const aboutPage = new AboutPage(page);
    const appShell = new AppShell(page);
    await page.goto("/app");
    const about = appShell.aboutLink;
    await expect(about).toBeVisible();
    await expect(appShell.navLinks.last()).toHaveAttribute(
      "data-testid",
      "nav-link-about",
    );
    const group = await about.evaluate(
      (element) =>
        element.closest("[data-nav-group]")?.getAttribute("data-nav-group") ??
        null,
    );
    fact("group", group ?? "none");
    expect(group).toBeNull();

    await about.click();
    await expect(aboutPage.appAbout).toBeVisible();
    for (const id of GROUPS) {
      await expect(appShell.groupButton(id), id).toHaveAttribute(
        "aria-expanded",
        "false",
      );
    }
  });

  // A heading opens its group, and the next press shuts it.
  test("a heading opens and shuts its group", async ({ page }) => {
    expected(
      "on /app, Exchange opens: Markets, Portfolio and Wallet show; pressed again: they hide",
    );
    const appShell = new AppShell(page);
    await page.goto("/app");
    const heading = appShell.groupButton("exchange");
    await heading.click();
    await expect(heading).toHaveAttribute("aria-expanded", "true");
    for (const link of ["markets", "portfolio", "wallet"]) {
      await expect(appShell.navLink(link)).toBeVisible();
    }
    await heading.click();
    await expect(heading).toHaveAttribute("aria-expanded", "false");
    await expect(appShell.marketsLink).toBeHidden();
  });

  // What you open stays open while you move around; a new visit starts shut.
  test("an opened group stays open while you move around, and the next visit starts shut", async ({
    page,
  }) => {
    expected(
      "Developers opened on /app stays open after clicking through to Transfer (Money, the page's own, open too); after a reload only Money is open and nothing is saved in the browser",
    );
    const appShell = new AppShell(page);
    await test.step("open Developers on Home", async () => {
      await page.goto("/app");
      await appShell.groupButton("developers").click();
      await expect(appShell.graphqlLink).toBeVisible();
    });

    await test.step("click through to Transfer: Developers stays open", async () => {
      await appShell.groupButton("money").click();
      await appShell.transferLink.click();
      await expect(page).toHaveURL(/\/app\/bank\/transfer$/);
      await expect(
        appShell.groupButton("developers"),
        "the group opened earlier in this visit",
      ).toHaveAttribute("aria-expanded", "true");
      await expect(appShell.graphqlLink).toBeVisible();
    });

    await test.step("a reload is a new visit: only the page's own group is open", async () => {
      await page.reload();
      for (const id of GROUPS) {
        await expect(appShell.groupButton(id), id).toHaveAttribute(
          "aria-expanded",
          id === "money" ? "true" : "false",
        );
      }
      await expect(appShell.graphqlLink).toBeHidden();
      const saved = await page.evaluate(() => Object.keys(window.localStorage));
      fact("browser storage keys", saved);
      expect(saved, "the menu keeps nothing in the browser").not.toContain(
        "pb.nav.open",
      );
    });
  });

  // The page's own group can be shut while you are on it; a new visit opens
  // it again.
  test("the page's own group can be shut, and opens again on the next visit", async ({
    page,
  }) => {
    expected(
      "on /app/bank, Money shut by its heading hides Transfer; after a reload Money is open again",
    );
    const appShell = new AppShell(page);
    const bankPage = new BankPage(page);
    await bankPage.goto();
    const money = appShell.groupButton("money");
    await expect(money).toHaveAttribute("aria-expanded", "true");
    await money.click();
    await expect(money).toHaveAttribute("aria-expanded", "false");
    await expect(appShell.transferLink).toBeHidden();

    await page.reload();
    await expect(money).toHaveAttribute("aria-expanded", "true");
    await expect(appShell.transferLink).toBeVisible();
  });
});

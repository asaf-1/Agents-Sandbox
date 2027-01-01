// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// A sidebar link, with its group opened first if it is shut.
import { navLink } from "../../../../framework/helpers/nav";
// The page objects of the screens used here, shared with the other tests.
import { AboutPage } from "../../../../framework/pom/home/AboutPage";
import { AppShell } from "../../../../framework/pom/shell/AppShell";
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { ErrorScreen } from "../../../../framework/pom/home/ErrorScreen";
import { HomePage } from "../../../../framework/pom/home/HomePage";
import { NotFoundPage } from "../../../../framework/pom/home/NotFoundPage";
import { PracticePage } from "../../../../framework/pom/practice/PracticePage";

// Page not found and the error screen (web/src/pages/NotFoundPage.tsx and
// web/src/components/ErrorBoundary.tsx): an address the app has no page for
// shows where you are and three ways back, and a page that breaks shows what
// happened while the menu stays.
//
// Safe in the fully parallel suite: nothing here signs in or changes data,
// and the blocked page file is blocked only in the test's own browser.

// The About page's code, as the build names it (AboutPage-<hash>.js). Blocking
// it is a real way a page breaks: its code never arrives.
const ABOUT_CODE = "**/app/assets/AboutPage-*.js";

test.describe("Page not found and the error screen (/app)", () => {
  // An unknown address: the heading, the address as typed, and the frame.
  test("an unknown address shows Page not found, with the address and the menu", async ({
    page,
  }) => {
    const missing = "/app/no-such-page?from=old-link";
    expected(
      `${missing}: heading 'Page not found', the address shown as typed, the sidebar still there`,
    );
    const appShell = new AppShell(page);
    const notFoundPage = new NotFoundPage(page);
    fact("address", missing);

    await page.goto(missing);
    await expect(notFoundPage.root).toBeVisible();
    await expect(appShell.heading).toHaveText("Page not found");
    await expect(notFoundPage.path).toHaveText(missing);
    await expect(appShell.nav).toBeVisible();
  });

  // A deep address under a real section is unknown too, and a real page never
  // shows Page not found.
  test("a deep unknown address is not found, and a real page is", async ({
    page,
  }) => {
    expected(
      "/app/bank/nope/extra shows Page not found with that address; /app/about shows About, not Page not found",
    );
    const aboutPage = new AboutPage(page);
    const notFoundPage = new NotFoundPage(page);

    await page.goto("/app/bank/nope/extra");
    await expect(notFoundPage.path).toHaveText("/app/bank/nope/extra");

    await aboutPage.goto();
    await expect(aboutPage.appAbout).toBeVisible();
    await expect(notFoundPage.root).toHaveCount(0);
  });

  // Each of the three links opens its page.
  test("each way back opens its page", async ({ page }) => {
    expected(
      "Home opens /app, Bank opens /app/bank, Practice guide opens /app/practice",
    );
    const notFoundPage = new NotFoundPage(page);
    // Each way back on Page not found, and the page it opens.
    const waysBack = [
      {
        name: "Home",
        link: notFoundPage.homeLink,
        url: /\/app$/,
        opens: new HomePage(page).appHome,
      },
      {
        name: "Bank",
        link: notFoundPage.bankLink,
        url: /\/app\/bank$/,
        opens: new BankPage(page).root,
      },
      {
        name: "Practice guide",
        link: notFoundPage.practiceLink,
        url: /\/app\/practice$/,
        opens: new PracticePage(page).root,
      },
    ];
    fact(
      "links",
      waysBack.map(({ name }) => name),
    );

    for (const { name, link, url, opens } of waysBack) {
      await page.goto("/app/no-such-page");
      await link.click();
      await expect(page, name).toHaveURL(url);
      await expect(opens, name).toBeVisible();
      await expect(notFoundPage.root).toHaveCount(0);
    }
  });

  // A page whose code never arrives: the error screen, inside the frame, and
  // the error still reported as a page error.
  test("a page whose code fails to load shows the error screen, and Back to home works", async ({
    page,
  }) => {
    expected(
      "About's code blocked: the error screen with a message, the sidebar still there, a page error reported; Back to home opens Home and the screen is gone",
    );
    const appShell = new AppShell(page);
    const errorScreen = new ErrorScreen(page);
    const homePage = new HomePage(page);
    // Every error the page reports as uncaught.
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.route(ABOUT_CODE, (route) => route.abort());

    // Home loads; About is opened inside the app, so only its code is asked for.
    await page.goto("/app");
    await expect(homePage.appHome).toBeVisible();
    await (await navLink(page, "nav-link-about")).click();

    await expect(errorScreen.error).toBeVisible();
    await expect(appShell.heading).toHaveText(
      "Something went wrong on this page",
    );
    await expect(errorScreen.message).not.toBeEmpty();
    await expect(appShell.nav).toBeVisible();
    await expect.poll(() => pageErrors.length).toBeGreaterThan(0);
    fact("message", await errorScreen.message.innerText());
    fact("page errors", pageErrors.length);

    // Back to home clears the screen.
    await errorScreen.homeLink.click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(homePage.appHome).toBeVisible();
    await expect(errorScreen.error).toHaveCount(0);
  });

  // Reload fetches the page again: once the code arrives, the page opens.
  test("Reload the page loads it again once its code arrives", async ({
    page,
  }) => {
    expected(
      "About's code blocked on /app/about: the error screen; unblocked and Reload pressed: About opens and the screen is gone",
    );
    const aboutPage = new AboutPage(page);
    const errorScreen = new ErrorScreen(page);
    await page.route(ABOUT_CODE, (route) => route.abort());

    await aboutPage.goto();
    await expect(errorScreen.error).toBeVisible();

    await page.unroute(ABOUT_CODE);
    await errorScreen.reloadButton.click();
    await expect(aboutPage.appAbout).toBeVisible();
    await expect(errorScreen.error).toHaveCount(0);
  });
});

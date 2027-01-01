// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The page objects of the screens used here, shared with the other tests.
import { AboutPage } from "../../../framework/pom/home/AboutPage";
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { HomePage } from "../../../framework/pom/home/HomePage";

// Phase 0 smoke coverage for the new Vite + React surface served at /app.
// Proves the toolchain end to end: the built SPA renders, client-side routing
// works, and the server SPA fallback serves index.html for deep /app routes.
test.describe("React SPA shell (/app)", () => {
  // The home page renders, and the About link moves to /app/about in the browser.
  test("renders the React home surface and navigates client-side", async ({
    page,
  }) => {
    expected(
      "app-root visible with its heading 'Agents-Sandbox'; About link goes to /app/about",
    );
    const aboutPage = new AboutPage(page);
    const appShell = new AppShell(page);
    const homePage = new HomePage(page);
    await page.goto("/app");

    // The app and its heading are there.
    await expect(appShell.root).toBeVisible();
    await expect(appShell.heading).toHaveText("Agents-Sandbox");

    // Click About: the URL and the page change without a reload.
    await homePage.aboutLink.click();
    await expect(page).toHaveURL(/\/app\/about$/);
    await expect(aboutPage.appAbout).toBeVisible();
  });

  // Opening /app/about directly still works: the server sends the app's page.
  test("serves the SPA index on a deep client route (server fallback)", async ({
    page,
  }) => {
    expected("app-about visible, heading 'About Sandbox Bank'");
    const aboutPage = new AboutPage(page);
    const appShell = new AppShell(page);
    await aboutPage.goto();

    await expect(aboutPage.appAbout).toBeVisible();
    // Renamed from "About this surface" at Asaf's word (2026-11-16).
    await expect(appShell.heading).toHaveText("About Sandbox Bank");
  });
});

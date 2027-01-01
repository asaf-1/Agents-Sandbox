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
import { AboutPage } from "../../../framework/pom/home/AboutPage";
import { AppShell } from "../../../framework/pom/shell/AppShell";

// The smoke test of the About screen (/app/about): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-about-sanity.spec.ts.

test("the About screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a visitor: the heading 'About Sandbox Bank', the menu, and 6 parts of the screen visible; no error in the page, the console or the network",
  );
  const aboutPage = new AboutPage(page);
  const appShell = new AppShell(page);

  // From here on, every error the browser sees is a problem;
  // a visitor's "who am I" answers 401, and that is right.
  const watched = watchBrowser(page, baseURL!, [
    { method: "GET", path: "/api/bank/me", status: 401 },
  ]);

  await test.step("open the screen: its heading and the menu", async () => {
    await aboutPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "About Sandbox Bank",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(aboutPage.author, "who made it").toBeVisible();
    await expect(aboutPage.authorName, "the author's name").toBeVisible();
    await expect(aboutPage.contact, "the contacts").toBeVisible();
    await expect(aboutPage.highlights, "what the site has").toBeVisible();
    await expect(
      aboutPage.practiceLink,
      "the link to the Practice guide",
    ).toBeVisible();
    await expect(aboutPage.navHomeLink, "the link home").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});

// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer } from "../../../framework/helpers/bank";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { DeveloperPage } from "../../../framework/pom/developers/DeveloperPage";

// The smoke test of the Developer screen (/app/developer): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-developer-sanity.spec.ts.

test("the Developer screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'API keys', the menu, and 6 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const developerPage = new DeveloperPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Developer Screen");

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await developerPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "API keys",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(developerPage.form, "the form").toBeVisible();
    await expect(developerPage.nameInput, "the key's name").toBeVisible();
    await expect(developerPage.scopeSelect, "what it may do").toBeVisible();
    await expect(developerPage.rateLimit, "the limit").toBeVisible();
    await expect(developerPage.createButton, "Make key").toBeVisible();
    await expect(developerPage.empty, "no keys yet").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});

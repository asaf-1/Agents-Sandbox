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
import { ProfilePage } from "../../../framework/pom/you/ProfilePage";

// The smoke test of the Profile screen (/app/profile): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-profile-sanity.spec.ts.

test("the Profile screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'Profile', the menu, and 5 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const profilePage = new ProfilePage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Profile Screen");

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await profilePage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Profile",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(profilePage.name, "the name").toBeVisible();
    await expect(profilePage.email, "the email").toBeVisible();
    await expect(profilePage.role, "the role").toBeVisible();
    await expect(profilePage.memberSince, "since when").toBeVisible();
    await expect(profilePage.editLink, "Edit profile").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});

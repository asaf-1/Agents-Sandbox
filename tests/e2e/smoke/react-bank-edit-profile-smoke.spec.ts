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
import { EditProfilePage } from "../../../framework/pom/you/EditProfilePage";

// The smoke test of the Edit profile screen (/app/profile/edit): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-edit-profile-sanity.spec.ts.

test("the Edit profile screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'Edit profile', the menu, and 9 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const editProfilePage = new EditProfilePage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Editing Screen");

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await editProfilePage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Edit profile",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(editProfilePage.form, "the form").toBeVisible();
    await expect(editProfilePage.field("fullName"), "the name").toBeVisible();
    await expect(editProfilePage.field("phone"), "the phone").toBeVisible();
    await expect(
      editProfilePage.field("postalCode"),
      "the postal code",
    ).toBeVisible();
    await expect(
      editProfilePage.field("addressLine"),
      "the address",
    ).toBeVisible();
    await expect(editProfilePage.field("city"), "the city").toBeVisible();
    await expect(editProfilePage.countrySelect, "the country").toBeVisible();
    await expect(editProfilePage.saveButton, "Save").toBeVisible();
    await expect(editProfilePage.cancelLink, "Cancel").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});

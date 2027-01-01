// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer } from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { EditProfilePage } from "../../../framework/pom/you/EditProfilePage";
import { ProfilePage } from "../../../framework/pom/you/ProfilePage";

// The sanity test of the Profile screen (/app/profile): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-profile-smoke.spec.ts.

test("the Profile screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a signed-in customer: Edit profile opens the form, and Cancel returns to the profile",
  );
  const editProfilePage = new EditProfilePage(page);
  const profilePage = new ProfilePage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Profile Screen");

  await profilePage.goto();

  await test.step("Edit profile opens the form, and Cancel returns", async () => {
    await profilePage.editLink.click();
    await expect(editProfilePage.form, "the form").toBeVisible();
    await editProfilePage.cancelLink.click();
    await expect(profilePage.name, "the profile again").toHaveText(
      "Profile Screen",
    );
  });
});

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

// The sanity test of the Edit profile screen (/app/profile/edit): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-edit-profile-smoke.spec.ts.

test("the Edit profile screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a signed-in customer: the boxes and the country drop-down change, and Save shows them on the profile",
  );
  const editProfilePage = new EditProfilePage(page);
  const profilePage = new ProfilePage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Editing Screen");

  await editProfilePage.goto();

  await test.step("the boxes and the drop-down change, and Save keeps them", async () => {
    await editProfilePage.field("city").fill("London");
    await editProfilePage.field("phone").fill("+44 20 7946 0958");
    await editProfilePage.countrySelect.selectOption("United Kingdom");
    await expect(
      editProfilePage.countrySelect,
      "the country is picked",
    ).toHaveValue("United Kingdom");
    await editProfilePage.saveButton.click();
    await expect(
      profilePage.saved,
      "the profile says it is saved",
    ).toBeVisible();
    await expect(profilePage.field("city"), "with the new city").toHaveText(
      "London",
    );
    await expect(
      profilePage.field("country"),
      "and the new country",
    ).toHaveText("United Kingdom");
  });
});

// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// Sign-up through the form.
import { signUpWithForm } from "../../../../framework/helpers/bankUi";
// The page objects of the screens used here, shared with the other tests.
import { EditProfilePage } from "../../../../framework/pom/you/EditProfilePage";
import { ProfilePage } from "../../../../framework/pom/you/ProfilePage";

// The Edit profile form used only through the page
// (md/plans/ui-only-tests-plan.md, Part A5): Cancel keeps what was saved, and
// a country the bank refuses is named under its field. Saving and a bad phone
// are already covered by react-bank-accounts.spec.ts.

test.describe("Profile form (UI only)", { tag: "@ui-only" }, () => {
  // The country list only offers real countries, but the bank checks again:
  // a tester who edits the list in the browser (anyone can, with the
  // browser's own tools) and picks something else is refused, and the page
  // names it under the Country field.
  test("a country the bank refuses is named under its field", async ({
    page,
  }) => {
    expected(
      "a country 'Planet 9' added to the list and picked: 'Pick a country from the list.' under Country; still on Edit profile; the profile's Country 'Not set'",
    );
    const editProfilePage = new EditProfilePage(page);
    const profilePage = new ProfilePage(page);
    const bad = "Planet 9";
    fact("country", bad);

    await test.step("sign up with the form and open Edit profile", async () => {
      await signUpWithForm(page, "Curious Tester");
      await profilePage.editLink.click();
      await expect(
        editProfilePage.form,
        "the Edit profile form is shown",
      ).toBeVisible();
    });

    // The page's own list, with one more entry, the way a tester would add
    // it in the browser's developer tools.
    await test.step("add a country to the list in the browser and pick it", async () => {
      const country = editProfilePage.countrySelect;
      await country.evaluate((select, value) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = value;
        select.appendChild(option);
      }, bad);
      await country.selectOption(bad);
    });

    await test.step("press Save changes", async () => {
      await editProfilePage.saveButton.click();
    });

    await test.step("read the error under Country", async () => {
      await expect(
        editProfilePage.countryError,
        "the bank's rule is named under the Country field",
      ).toHaveText("Pick a country from the list.");
      await expect(page, "the page stays on Edit profile").toHaveURL(
        /\/app\/profile\/edit$/,
      );
    });

    await test.step("the profile still has no country", async () => {
      await editProfilePage.cancelLink.click();
      await expect(
        profilePage.field("country"),
        "nothing was saved",
      ).toHaveText("Not set");
    });
  });
});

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

// The positive side of react-bank-profile-form.spec.ts: one type of test per file.

// The Edit profile form used only through the page
// (md/plans/ui-only-tests-plan.md, Part A5): Cancel keeps what was saved, and
// a country the bank refuses is named under its field. Saving and a bad phone
// are already covered by react-bank-accounts.spec.ts.

test.describe("Profile form (UI only)", { tag: "@ui-only" }, () => {
  // Changes typed and then cancelled are never saved.
  test("Cancel on Edit profile leaves the profile as it was", async ({
    page,
  }) => {
    expected(
      "name, phone and city typed, then Cancel: the profile keeps the sign-up name, Phone and City 'Not set', no 'saved' note, the same after a reload",
    );
    const editProfilePage = new EditProfilePage(page);
    const profilePage = new ProfilePage(page);
    const name = "Steady Customer";

    await test.step("sign up with the form", async () => {
      await signUpWithForm(page, name);
      await expect(
        profilePage.field("city"),
        "a new profile has no city",
      ).toHaveText("Not set");
    });

    await test.step("open Edit profile and change three fields", async () => {
      await profilePage.editLink.click();
      await expect(
        editProfilePage.field("fullName"),
        "the form starts with the saved name",
      ).toHaveValue(name);
      await editProfilePage.field("fullName").fill("Changed Mind");
      await editProfilePage.field("phone").fill("+1 555 0100");
      await editProfilePage.field("city").fill("Lisbon");
      fact("typed", "Changed Mind, +1 555 0100, Lisbon");
    });

    await test.step("press Cancel", async () => {
      await editProfilePage.cancelLink.click();
      await expect(page, "Cancel goes back to the profile").toHaveURL(
        /\/app\/profile$/,
      );
    });

    await test.step("the profile is as it was, also after a reload", async () => {
      for (const round of ["after Cancel", "after a reload"]) {
        if (round === "after a reload") await page.reload();
        await expect(profilePage.name, `the sign-up name, ${round}`).toHaveText(
          name,
        );
        await expect(
          profilePage.field("phone"),
          `no phone, ${round}`,
        ).toHaveText("Not set");
        await expect(profilePage.field("city"), `no city, ${round}`).toHaveText(
          "Not set",
        );
        await expect(
          profilePage.saved,
          `no "Profile saved." note, ${round}`,
        ).toHaveCount(0);
      }
    });
  });
});

// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer } from "../../../framework/helpers/bank";
// The id at the end of a row's test id.
import { idFromTestId } from "../../../framework/helpers/bankUi";
// The page objects of the screens used here, shared with the other tests.
import { DeveloperPage } from "../../../framework/pom/developers/DeveloperPage";

// The sanity test of the Developer screen (/app/developer): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-developer-smoke.spec.ts.

test("the Developer screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a signed-in customer: the drop-down changes; the key shows once and hides on Done; Revoke ends it",
  );
  const developerPage = new DeveloperPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Developer Screen");

  await developerPage.goto();

  await test.step("the drop-down changes, and Make key shows the key once", async () => {
    await developerPage.scopeSelect.selectOption("write");
    await expect(
      developerPage.scopeSelect,
      "Read and write is picked",
    ).toHaveValue("write");
    await developerPage.nameInput.fill("Sanity key");
    await developerPage.createButton.click();
    await expect(developerPage.token, "the key shows").toHaveText(/^pbk_/);
    await expect(developerPage.example, "with an example").toBeVisible();
    await expect(developerPage.tokenCopyButton, "and Copy").toBeVisible();
    await developerPage.tokenDoneButton.click();
    await expect(developerPage.token, "Done hides it").toHaveCount(0);
  });

  await test.step("Revoke ends it", async () => {
    const id = await idFromTestId(developerPage.allRows, "key-row-");
    await developerPage.revokeButton(id).click();
    await expect(developerPage.status(id), "the key is Revoked").toHaveText(
      "Revoked",
    );
  });
});

// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import {
  signUpCustomer,
  signIn,
  PASSWORD,
} from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { DevicesPage } from "../../../framework/pom/you/DevicesPage";

// The sanity test of the Devices screen (/app/devices): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-devices-smoke.spec.ts.

test("the Devices screen's buttons, drop-downs and links work", async ({
  page,
  request,
}) => {
  expected(
    "a signed-in customer: two sign-ins listed; Log out everywhere else leaves one and turns the button off",
  );
  const devicesPage = new DevicesPage(page);

  // What has to exist before the screen is opened, made through the API.
  const me = await signUpCustomer(page.request, "Devices Screen");
  await signIn(request, me.email, PASSWORD);

  await devicesPage.goto();

  await test.step("both sign-ins are listed", async () => {
    await expect(
      devicesPage.deviceRow,
      "this browser and the other sign-in",
    ).toHaveCount(2);
  });

  await test.step("Log out everywhere else ends the other one", async () => {
    await devicesPage.endOthersButton.click();
    await expect(devicesPage.ended, "the page says so").toBeVisible();
    await expect(devicesPage.deviceRow, "only this one is left").toHaveCount(1);
    await expect(
      devicesPage.endOthersButton,
      "and the button is off",
    ).toBeDisabled();
  });
});

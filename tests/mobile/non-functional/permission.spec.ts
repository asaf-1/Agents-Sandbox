// Android's notification permission (Part 5 of md/plans/mobile-app-plan.md):
// Profile's Alerts switch asks Android; allowed, alerts are on; denied, they
// stay off and the app says what Android answered. Each test starts on a
// cleared app (framework/mobile/wdio.conf.ts), so Android asks afresh.

// The run key; scrolling and Android's question; signing in; the customer;
// the result block; the screens.
import { uniqueRunKey } from "../../../framework/helpers/testData";
import { permissionDialog, scrollTo } from "../../../framework/mobile/android";
import { signInOnPhone } from "../../../framework/mobile/app";
import { signUpCustomer } from "../../../framework/mobile/bankApi";
import { expected, step } from "../../../framework/mobile/resultBlock";
import { ProfilePage } from "../../../framework/mobile/pom/you/ProfilePage";
import { Tabs } from "../../../framework/mobile/pom/shell/Tabs";

// The screens, found by their testIDs.
const profile = new ProfilePage();
const tabs = new Tabs();

// A signed-in customer on Profile, pressing Alerts: Android asks.
async function askForAlerts(label: string) {
  const customer = await step("sign up a customer of this test's own", () =>
    signUpCustomer(),
  );
  await signInOnPhone(customer, uniqueRunKey(label));
  await step("open Profile and switch Alerts on; Android asks", async () => {
    await tabs.openMore("profile");
    await profile.page.waitForDisplayed();
    await (await scrollTo(profile.alerts)).click();
    await expect(permissionDialog.allow).toBeDisplayed({
      message: "Android asks whether the app may send notifications",
    });
  });
}

describe("Android's notification permission in the app", () => {
  it("allowing notifications turns Alerts on", async () => {
    expected("Allow on Android's question leaves the Alerts switch on");
    await askForAlerts("mobile-permission-allow");
    await step("press Allow; Alerts is on", async () => {
      await permissionDialog.allow.click();
      await expect(profile.alerts).toHaveAttribute("checked", "true", {
        message: "Alerts is on after Allow",
      });
      await expect(profile.answer).toHaveText("Alerts are on for this phone.", {
        message: "the app says alerts are on",
      });
    });
  });

  it("denying notifications keeps Alerts off and says what Android answered", async () => {
    expected(
      "Don't allow on Android's question leaves the Alerts switch off, with the app saying Android said no",
    );
    await askForAlerts("mobile-permission-deny");
    await step("press Don't allow; Alerts stays off", async () => {
      await permissionDialog.deny.click();
      await expect(profile.alerts).toHaveAttribute("checked", "false", {
        message: "Alerts stays off after Don't allow",
      });
      await expect(profile.answer).toHaveText(
        expect.stringContaining("Android said no"),
        { message: "the app says what Android answered" },
      );
    });
  });
});

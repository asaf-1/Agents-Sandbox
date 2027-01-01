// The first phone test (Part 2 of md/plans/mobile-app-plan.md): a customer of
// this test's own signs in on the Android app by typing, Home greets them and
// shows their accounts, and Profile shows who they are. It proves every piece
// end to end: the app, the emulator, Appium, the run's own bank (through adb
// reverse), the run key arriving by the app's link, and the session cookie
// kept between calls. Signing out from Profile is here too; a wrong password is in
// sign-in-negative.spec.ts.

// The run key; scrolling; opening the app and signing in; the customer; the
// result block; the screens.
import { uniqueRunKey } from "../../../../framework/helpers/testData";
import { scrollTo } from "../../../../framework/mobile/android";
import {
  openWithRunKey,
  signInOnPhone,
} from "../../../../framework/mobile/app";
import { signUpCustomer } from "../../../../framework/mobile/bankApi";
import { expected, fact, step } from "../../../../framework/mobile/resultBlock";
import { HomePage } from "../../../../framework/mobile/pom/home/HomePage";
import { LoginPage } from "../../../../framework/mobile/pom/auth/LoginPage";
import { ProfilePage } from "../../../../framework/mobile/pom/you/ProfilePage";
import { Tabs } from "../../../../framework/mobile/pom/shell/Tabs";

// The screens, found by their testIDs.
const login = new LoginPage();
const home = new HomePage();
const profile = new ProfilePage();
const tabs = new Tabs();

describe("Signing in on the phone app", () => {
  it("a new customer signs in by typing; Home greets them and Profile shows who they are", async () => {
    expected(
      "the app signs in a customer this test made, Home greets them by first name with their accounts, and Profile shows their name and email",
    );

    // The test's own customer, made by API, and its own run key.
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const runKey = uniqueRunKey("mobile-sign-in");

    // The app gets the run key through its link and shows it.
    await step("open the app with the test's run key", async () => {
      await openWithRunKey(runKey);
      await expect(login.runKey).toHaveText(`Test run: ${runKey}`, {
        message: "the app shows the run key that came in the test's link",
      });
    });

    // Sign in the way a person does: type, then press the button.
    await step("type the email and the password, then press Sign in", () =>
      login.signIn(customer.email, customer.password),
    );

    // Home loads the customer's accounts with the session cookie the sign-in
    // left on the phone, so the total proves the cookie was kept.
    const firstName = customer.fullName.split(" ")[0];
    await step(
      "Home greets the customer and shows their accounts",
      async () => {
        await expect(home.greeting).toHaveText(`Hi, ${firstName}`, {
          message: "Home greets the customer by first name",
        });
        await expect(home.total).toBeDisplayed({
          message: "Home shows the total of the customer's accounts",
        });
      },
    );
    fact("total", await home.total.getText());

    // Profile (in the More tab) names the customer and shows their email.
    await step("Profile shows the customer's name and email", async () => {
      await tabs.openMore("profile");
      await expect(profile.name).toHaveText(customer.fullName, {
        message: "Profile shows the customer's full name",
      });
      await expect(profile.email).toHaveText(customer.email, {
        message: "Profile shows the customer's own email",
      });
    });
  });

  it("signing out from Profile goes back to Sign in, and Back does not return", async () => {
    expected(
      "Sign out on Profile shows Sign in without the customer's email, and Android's Back from there does not reopen Home",
    );

    // A customer of the test's own, signed in.
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    await signInOnPhone(customer, uniqueRunKey("mobile-sign-out"));

    // Profile's Sign out, at the bottom of the screen.
    await step("open Profile and press Sign out", async () => {
      await tabs.openMore("profile");
      await profile.page.waitForDisplayed();
      await (await scrollTo(profile.signOut)).click();
    });

    // Sign in, without the customer's email, and Back does not bring the
    // signed-in screens back.
    await step("Sign in shows, without the customer's email", async () => {
      await expect(login.page).toBeDisplayed({
        message: "signing out shows Sign in",
      });
      await expect(login.email).not.toHaveText(customer.email, {
        message: "the email box does not keep the signed-out customer's email",
      });
    });
    await step("Android's Back does not reopen Home", async () => {
      await driver.back();
      await expect(home.page).not.toBeExisting({
        message: "Back after signing out never shows Home",
      });
    });
  });
});

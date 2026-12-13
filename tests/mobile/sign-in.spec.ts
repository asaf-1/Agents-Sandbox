// The first phone test (Part 1 of md/plans/mobile-app-plan.md): a customer of
// this test's own signs in on the Android app by typing, Home greets them and
// shows their accounts, and Profile shows who they are. It proves every piece
// end to end: the app, the emulator, Appium, the run's own bank (through adb
// reverse), the run key arriving by the app's link, and the session cookie
// kept between calls.

// The test's own customer and run key, opening the app, the result block, and
// the screens.
import { uniqueRunKey } from "../../framework/helpers/testData";
import { openWithRunKey } from "../../framework/mobile/app";
import { signUpCustomer } from "../../framework/mobile/bankApi";
import { expected, fact, step } from "../../framework/mobile/resultBlock";
import { HomeScreen } from "../../framework/mobile/screens/HomeScreen";
import { LoginScreen } from "../../framework/mobile/screens/LoginScreen";
import { ProfileScreen } from "../../framework/mobile/screens/ProfileScreen";
import { Tabs } from "../../framework/mobile/screens/Tabs";

// The screens, found by their testIDs.
const login = new LoginScreen();
const home = new HomeScreen();
const profile = new ProfileScreen();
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
});

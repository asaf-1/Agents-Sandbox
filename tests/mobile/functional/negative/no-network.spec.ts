// The bank out of reach (Part 5 of md/plans/mobile-app-plan.md): the app
// says so plainly, and works again once the bank can be reached.
//
// How the phone is cut off: the app reaches this run's bank only through
// `adb reverse` (framework/mobile/adb.ts), so turning the emulator's Wi-Fi or
// data off would change nothing. The test closes the app first (that ends
// every connection it had open), removes the forward, and opens the app: its
// first call gets no answer. Then the forward goes back, always, even when
// the test fails.

// The run key; adb's forward; closing and opening the app; the app; the
// customer; the result block; the screens.
import { uniqueRunKey } from "../../../../framework/helpers/testData";
import {
  bankPort,
  cutBank,
  forwardBank,
} from "../../../../framework/mobile/adb";
import { bringAppBack, closeApp } from "../../../../framework/mobile/android";
import { signInOnPhone } from "../../../../framework/mobile/app";
import { signUpCustomer } from "../../../../framework/mobile/bankApi";
import { expected, step } from "../../../../framework/mobile/resultBlock";
import { HomePage } from "../../../../framework/mobile/pom/home/HomePage";
import { LoginPage } from "../../../../framework/mobile/pom/auth/LoginPage";

// The screens, found by their testIDs.
const home = new HomePage();
const login = new LoginPage();

describe("The app when the bank is out of reach", () => {
  it("says it can't reach the bank, then works again once it can", async () => {
    expected(
      "with no way to the bank the app opens on Sign in with 'Can't reach the bank'; with the way back, signing in reaches Home",
    );
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    await signInOnPhone(customer, uniqueRunKey("mobile-no-network"));

    try {
      // Cut off: the app closed, the forward removed, the app opened.
      await step("close the app and cut the phone off the bank", async () => {
        await closeApp();
        cutBank();
      });
      await step("open the app; it says it can't reach the bank", async () => {
        await bringAppBack();
        await expect(login.problem).toHaveText(
          "Can't reach the bank. Check that it is running.",
          { message: "the app says plainly that the bank can't be reached" },
        );
      });
    } finally {
      // The way back, whatever happened above.
      forwardBank(bankPort());
    }

    // Back in reach: signing in works and Home loads.
    await step("with the bank in reach, signing in reaches Home", async () => {
      await login.signIn(customer.email, customer.password);
      await expect(home.total).toBeDisplayed({
        message: "Home loads the accounts once the bank is back",
      });
    });
  });
});

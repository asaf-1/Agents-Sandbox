// The app leaving and coming back (Part 5 of md/plans/mobile-app-plan.md):
// sent to the background with Home, it comes back on the same screen, still
// signed in; closed completely and opened again, the session survives too,
// because the bank's cookie lasts hours (Max-Age) and the phone saves it.

// The run key; the Home button, closing and bringing the app back; signing
// in; the customer; the result block; the screens.
import { uniqueRunKey } from "../../../framework/helpers/testData";
import {
  appInFront,
  bringAppBack,
  closeApp,
  pressHome,
} from "../../../framework/mobile/android";
import { signInOnPhone } from "../../../framework/mobile/app";
import { signUpCustomer } from "../../../framework/mobile/bankApi";
import { expected, step } from "../../../framework/mobile/resultBlock";
import { CardsPage } from "../../../framework/mobile/pom/money/CardsPage";
import { HomePage } from "../../../framework/mobile/pom/home/HomePage";
import { Tabs } from "../../../framework/mobile/pom/shell/Tabs";

// The screens, found by their testIDs.
const cards = new CardsPage();
const home = new HomePage();
const tabs = new Tabs();

describe("The app leaving and coming back", () => {
  it("sent to the background with Home, it comes back on the same screen, signed in", async () => {
    expected(
      "on Cards, Android's Home button hides the app; opened again, it shows Cards, still signed in",
    );
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    await signInOnPhone(customer, uniqueRunKey("mobile-background"));
    await tabs.cards.click();
    await expect(cards.page).toBeDisplayed({ message: "Cards is open" });

    await step("press Android's Home button; the app is hidden", async () => {
      await pressHome();
      await driver.waitUntil(async () => !(await appInFront()), {
        timeoutMsg: "the app stayed in front after Home",
      });
    });
    await step("open the app again; Cards is still there", async () => {
      await bringAppBack();
      await expect(cards.page).toBeDisplayed({
        message: "the app comes back on Cards",
      });
    });
  });

  it("closed completely and opened again, the customer is still signed in", async () => {
    expected(
      "after the app is closed and opened again, Home greets the same customer without a new sign-in",
    );
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    await signInOnPhone(customer, uniqueRunKey("mobile-reopen"));

    await step("close the app completely", async () => {
      await closeApp();
      await driver.waitUntil(async () => !(await appInFront()), {
        timeoutMsg: "the app never closed",
      });
    });
    await step("open it again; Home greets the same customer", async () => {
      await bringAppBack();
      await expect(home.greeting).toHaveText(
        `Hi, ${customer.fullName.split(" ")[0]}`,
        { message: "the session survives closing the app" },
      );
    });
  });
});

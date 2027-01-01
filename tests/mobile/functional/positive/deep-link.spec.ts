// Links that open a screen (Part 5 of md/plans/mobile-app-plan.md):
// sandboxbank://open?…&screen=cards opens Cards at once when signed in; when
// signed out, it asks for the sign-in first and opens Cards right after.

// The run key; the app's link and signing in; the customer; the result block;
// the screens.
import { uniqueRunKey } from "../../../../framework/helpers/testData";
import {
  openWithRunKey,
  signInOnPhone,
} from "../../../../framework/mobile/app";
import { signUpCustomer } from "../../../../framework/mobile/bankApi";
import { expected, step } from "../../../../framework/mobile/resultBlock";
import { CardsPage } from "../../../../framework/mobile/pom/money/CardsPage";
import { HomePage } from "../../../../framework/mobile/pom/home/HomePage";
import { LoginPage } from "../../../../framework/mobile/pom/auth/LoginPage";

// The screens, found by their testIDs.
const cards = new CardsPage();
const home = new HomePage();
const login = new LoginPage();

describe("Links that open a screen in the app", () => {
  it("signed in, a link to Cards opens Cards at once", async () => {
    expected("a link naming Cards, sent while on Home, opens Cards");
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const runKey = uniqueRunKey("mobile-link-signed-in");
    await signInOnPhone(customer, runKey);

    await step("send the link to Cards; Cards opens", async () => {
      await openWithRunKey(runKey, "cards");
      await expect(cards.page).toBeDisplayed({
        message: "the link opens Cards",
      });
    });
  });

  it("signed out, a link to Cards asks for the sign-in first, then opens Cards", async () => {
    expected(
      "a link naming Cards, opened signed out, shows Sign in; after signing in the app opens Cards, not Home",
    );
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );

    await step(
      "open the app with the link to Cards; Sign in shows",
      async () => {
        await openWithRunKey(uniqueRunKey("mobile-link-signed-out"), "cards");
        await expect(login.page).toBeDisplayed({
          message: "signed out, the link shows Sign in first",
        });
      },
    );
    await step("sign in; Cards opens", async () => {
      await login.signIn(customer.email, customer.password);
      await expect(cards.page).toBeDisplayed({
        message: "after the sign-in, the link's screen opens",
      });
      await expect(home.page).not.toBeDisplayed({
        message: "Home is not what shows",
      });
    });
  });
});

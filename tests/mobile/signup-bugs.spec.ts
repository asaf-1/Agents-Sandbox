// The five planted bugs about signing up and existing users, as a person meets
// them in the bank's phone app (Asaf, 2026-12-20: "dont forget the test cases for
// this sign up signout features including the planted bugs"). They live in the
// bank, so the app and the website share them; the bank's API and the website are
// in tests/e2e/app/bank-signup-bugs.spec.ts, with each bug off as well. Without any
// bug, the same steps in the app are in new-user.spec.ts and sign-in.spec.ts.

// A unique email, the test password and run key; the app; scrolling, closing
// and opening; the bank's calls; the result block; the screens.
import {
  PASSWORD,
  uniqueEmail,
  uniqueRunKey,
} from "../../framework/helpers/testData";
import { openWithRunKey, signInOnPhone } from "../../framework/mobile/app";
import {
  bringAppBack,
  closeApp,
  scrollTo,
} from "../../framework/mobile/android";
import {
  armBugs,
  signInAnswer,
  signUpCustomer,
} from "../../framework/mobile/bankApi";
import { expected, fact, step } from "../../framework/mobile/resultBlock";
import { HomeScreen } from "../../framework/mobile/screens/HomeScreen";
import { LoginScreen } from "../../framework/mobile/screens/LoginScreen";
import { ProfileScreen } from "../../framework/mobile/screens/ProfileScreen";
import { SignUpScreen } from "../../framework/mobile/screens/SignUpScreen";
import { Tabs } from "../../framework/mobile/screens/Tabs";

// The screens, found by their testIDs.
const login = new LoginScreen();
const signUp = new SignUpScreen();
const home = new HomeScreen();
const tabs = new Tabs();
const profile = new ProfileScreen();

// Arms one bug for a run key of the test's own.
function arm(flag: string): Promise<string> {
  return step(`arm ${flag} for this test's run key`, async () => {
    const runKey = uniqueRunKey(`mobile-${flag}`);
    await armBugs(runKey, [flag]);
    return runKey;
  });
}

// Opens the app with the run key, on Create an account.
async function openCreateAccount(runKey: string): Promise<void> {
  await openWithRunKey(runKey);
  await login.signUpLink.click();
  await expect(signUp.page).toBeDisplayed({
    message: "Create an account is open",
  });
}

// Signs out from Profile, at the bottom of its screen.
function signOut(): Promise<void> {
  return step("sign out from Profile", async () => {
    await tabs.openMore("profile");
    await profile.page.waitForDisplayed();
    await (await scrollTo("profile-signout")).click();
    await expect(login.page).toBeDisplayed({
      message: "signing out shows Sign in",
    });
  });
}

// Home greets this person.
const isIn = (name: string, message: string) =>
  expect(home.greeting).toHaveText(`Hi, ${name}`, { message });

describe("Planted bugs in signing up, in the bank's phone app", () => {
  it("bankSignupPasswordCut: the new customer gets in once, and never again with the same password", async () => {
    expected(
      "Create an account opens Home; after signing out the same password shows the bank's 'wrong' message; its first 8 characters open Home",
    );
    const runKey = await arm("bankSignupPasswordCut");
    const email = uniqueEmail("mobile-cut");
    fact("email", email);
    await openCreateAccount(runKey);
    await step("create the account", async () => {
      await signUp.signUp("Phone Planted", email, PASSWORD);
      await isIn("Phone", "signed in at once: nothing looks wrong");
    });
    await signOut();
    await step("sign in with what was typed: refused", async () => {
      await login.signIn(email, PASSWORD);
      const bank = await signInAnswer(email, PASSWORD);
      await expect(login.error).toHaveText(bank.message, {
        message: "the password typed at sign-up is refused",
      });
    });
    await step("its first 8 characters open the account", async () => {
      await login.signIn(email, PASSWORD.slice(0, 8));
      await isIn("Phone", "only the cut password works");
    });
  });

  it("bankSignupTermsIgnored: an account is made with the terms switched off", async () => {
    expected(
      "with 'I accept the terms' left off, Create account opens Home; without the bug the bank refuses the same (new-user.spec.ts)",
    );
    const runKey = await arm("bankSignupTermsIgnored");
    await openCreateAccount(runKey);
    await step("fill the form, leave the terms off, and send it", async () => {
      await signUp.name.setValue("Phone Planted");
      await signUp.email.setValue(uniqueEmail("mobile-terms"));
      await signUp.password.setValue(PASSWORD);
      await (await scrollTo("signup-submit")).click();
      await isIn("Phone", "the bank made the account without the terms");
    });
  });

  it("bankLoginLockEarly: one wrong password, and the right one is refused too", async () => {
    expected(
      "after one wrong password Sign in says 'Too many failed log-ins', and again for the right password; Home never opens",
    );
    const runKey = await arm("bankLoginLockEarly");
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    await openWithRunKey(runKey);
    for (const password of [`${PASSWORD}-wrong`, PASSWORD]) {
      const right = password === PASSWORD;
      await step(`${right ? "the right" : "a wrong"} password`, async () => {
        await login.signIn(customer.email, password);
        await expect(login.error).toHaveText(/Too many failed log-ins/, {
          message: "the bank's own words: locked out",
        });
        await expect(home.page).not.toBeExisting({
          message: "Home does not open",
        });
      });
    }
  });

  it("bankLogoutKeepsSession: after signing out and in, Devices still lists the old session", async () => {
    expected(
      "an account made in the app, signed out and in again: Devices lists two sessions, the ended one among them",
    );
    const runKey = await arm("bankLogoutKeepsSession");
    const email = uniqueEmail("mobile-logout");
    await openCreateAccount(runKey);
    await step("create the account", async () => {
      await signUp.signUp("Phone Planted", email, PASSWORD);
      await isIn("Phone", "signed in");
    });
    await signOut();
    await step("sign in again and open Devices", async () => {
      await login.signIn(email, PASSWORD);
      await isIn("Phone", "signed in again");
      await tabs.more.click();
      await (await scrollTo("more-devices")).click();
      await $("id=devices-end-others").waitForDisplayed();
      await expect(
        $$(
          'android=new UiSelector().resourceIdMatches("session-[0-9a-f]{8}-.*")',
        ),
      ).toBeElementsArrayOfSize(2, {
        message: "the session signed out of is still on the list",
      });
    });
  });

  it("bankProfilePhoneLost: Edit profile says saved, and the phone is gone when the app is opened again", async () => {
    expected(
      "the phone and the city are saved and the app says so; opened again, Edit profile has the city and no phone",
    );
    const runKey = await arm("bankProfilePhoneLost");
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const phone = $("id=profile-phone");
    const city = $("id=profile-city");
    const openEditProfile = async () => {
      await tabs.more.click();
      await (await scrollTo("more-edit-profile")).click();
      await phone.waitForDisplayed();
    };
    await signInOnPhone(customer, runKey);
    await step("save a phone and a city", async () => {
      await openEditProfile();
      await phone.setValue("0501234567");
      await city.setValue("Haifa");
      await (await scrollTo("profile-save")).click();
      await expect($("id=profile-saved")).toBeDisplayed({
        message: "the app says it is saved",
      });
    });
    await step("close the app, open it, and look again", async () => {
      await closeApp();
      await bringAppBack();
      await home.page.waitForDisplayed();
      await openEditProfile();
      await expect(city).toHaveText("Haifa", { message: "the city is kept" });
      await expect(phone).not.toHaveText("0501234567", {
        message: "the phone is gone",
      });
    });
  });
});

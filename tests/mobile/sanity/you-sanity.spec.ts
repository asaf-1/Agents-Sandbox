// Sanity for the customer's own screens in the bank's phone app: More, Profile,
// Support, a question, Edit profile, Settings and Devices.
//
// Every button, switch, choice and link is pressed, and each does what it says. A
// refusal is never here: those are in tests/mobile/functional/negative.

// The run key; leaving the app, the keyboard, Android's question and scrolling;
// signing in; the bank's side; looking at a screen; the result block; the shared
// steps; the screens.
import { uniqueRunKey } from "../../../framework/helpers/testData";
import {
  androidSettingsShown,
  bringAppBack,
  hideKeyboardIfShown,
  permissionDialog,
  pullDown,
  scrollTo,
} from "../../../framework/mobile/android";
import { signInOnPhone } from "../../../framework/mobile/app";
import {
  openTicket,
  sessionsOf,
  signInCustomer,
  signUpCustomer,
  staffSolve,
  ticketsOf,
} from "../../../framework/mobile/bankApi";
import {
  backTo,
  choose,
  isOpen,
  type AnyPage,
} from "../../../framework/mobile/look";
import { expected, fact, step } from "../../../framework/mobile/resultBlock";
import { openFromMore, signedIn } from "../../../framework/mobile/steps";
import { DevicesPage } from "../../../framework/mobile/pom/you/DevicesPage";
import { EditProfilePage } from "../../../framework/mobile/pom/you/EditProfilePage";
import { LoginPage } from "../../../framework/mobile/pom/auth/LoginPage";
import { MorePage } from "../../../framework/mobile/pom/shell/MorePage";
import { ProfilePage } from "../../../framework/mobile/pom/you/ProfilePage";
import { SettingsPage } from "../../../framework/mobile/pom/you/SettingsPage";
import { SupportPage } from "../../../framework/mobile/pom/you/SupportPage";
import { Tabs } from "../../../framework/mobile/pom/shell/Tabs";
import { TicketPage } from "../../../framework/mobile/pom/you/TicketPage";
import { CartPage } from "../../../framework/mobile/pom/shop/CartPage";
import { InsightsPage } from "../../../framework/mobile/pom/money/InsightsPage";
import { LoansPage } from "../../../framework/mobile/pom/money/LoansPage";
import { MarketsPage } from "../../../framework/mobile/pom/exchange/MarketsPage";
import { OrdersPage } from "../../../framework/mobile/pom/shop/OrdersPage";
import { PortfolioPage } from "../../../framework/mobile/pom/exchange/PortfolioPage";
import { ProductsPage } from "../../../framework/mobile/pom/shop/ProductsPage";
import { ProgressPage } from "../../../framework/mobile/pom/practice/ProgressPage";
import { WalletPage } from "../../../framework/mobile/pom/exchange/WalletPage";

// The screens, found by their testIDs.
const login = new LoginPage();
const more = new MorePage();
const profile = new ProfilePage();
const support = new SupportPage();
const ticket = new TicketPage();
const editProfile = new EditProfilePage();
const settings = new SettingsPage();
const devices = new DevicesPage();
const tabs = new Tabs();

// Each line of the More tab, from its top to its bottom, and the screen it opens.
const MORE_SCREENS: [string, AnyPage][] = [
  ["profile", profile],
  ["loans", new LoansPage()],
  ["insights", new InsightsPage()],
  ["markets", new MarketsPage()],
  ["portfolio", new PortfolioPage()],
  ["wallet", new WalletPage()],
  ["products", new ProductsPage()],
  ["cart", new CartPage()],
  ["orders", new OrdersPage()],
  ["support", support],
  ["edit-profile", editProfile],
  ["settings", settings],
  ["devices", devices],
  ["progress", new ProgressPage()],
];

describe("Sanity: the customer's own screens in the phone app", () => {
  it("More: every line opens its screen", async () => {
    expected(
      "each of the 14 lines opens its own screen, and the screen's own Back returns to More",
    );
    await signedIn("mobile-sanity-more");
    await tabs.more.click();
    await isOpen("More", more);
    for (const [line, screen] of MORE_SCREENS) {
      await step(`${line} opens, and Back returns`, async () => {
        await (await scrollTo(more.line(line))).click();
        await isOpen(line, screen);
        await backTo("More", more);
      });
    }
    fact("screens", MORE_SCREENS.length);
  });

  it("Profile: Alerts on, the way to switch them off, and Sign out", async () => {
    expected(
      "Alerts asks Android, and Allow turns it on; pressed again, Android's own settings open and the app says where to switch it off; Sign out shows Sign in",
    );
    await signedIn("mobile-sanity-profile");
    await openFromMore("profile");
    await isOpen("Profile", profile);
    await step("switch Alerts on", async () => {
      await profile.alerts.click();
      await permissionDialog.allow.click();
      await expect(profile.alerts).toHaveAttribute("checked", "true", {
        message: "Alerts is on after Allow",
      });
    });
    await step("press it again; Android's settings open", async () => {
      await profile.alerts.click();
      await androidSettingsShown();
      await bringAppBack();
      await expect(profile.answer).toHaveText(
        "Turn alerts off in Android's settings, under Notifications.",
        { message: "the app says where to switch alerts off" },
      );
    });
    await step("Sign out shows Sign in", async () => {
      await (await scrollTo(profile.signOut)).click();
      await isOpen("Sign in", login);
    });
  });

  it("Support: send a question, and open it again from the list", async () => {
    expected(
      "Send to support opens the new question; Back shows it on the list, and its line opens it",
    );
    const customer = await signedIn("mobile-sanity-support");
    await openFromMore("support");
    await isOpen("Support", support);
    await step("send a question; it opens", async () => {
      await (
        await scrollTo(support.subject)
      ).setValue("A question about my card");
      await support.body.setValue("My card was charged twice. Please check.");
      await hideKeyboardIfShown();
      await (await scrollTo(support.submit)).click();
      await isOpen("the question", ticket);
    });
    const [asked] = await ticketsOf(customer);
    await step("it is on the list, and its line opens it", async () => {
      await backTo("Support", support);
      await (await scrollTo(support.row(asked.id), "up")).click();
      await isOpen("the question", ticket);
    });
  });

  it("A question: Send reply, and what shows once staff solved it", async () => {
    expected(
      "Send reply adds the message to the question; once staff marked it solved, pulling down says so, and the reply box goes",
    );
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const asked = await openTicket(customer, "Where is my card?");
    await signInOnPhone(customer, uniqueRunKey("mobile-sanity-ticket"));
    await openFromMore("support");
    await isOpen("Support", support);
    await support.row(asked.id).click();
    await isOpen("the question", ticket);
    await step("send a reply", async () => {
      await ticket.reply.setValue("It is still missing.");
      await hideKeyboardIfShown();
      await (await scrollTo(ticket.send)).click();
      await expect(ticket.allMessages).toBeElementsArrayOfSize(2, {
        message: "the reply is under the question",
      });
    });
    await step("staff mark it solved; pull the screen down", async () => {
      await staffSolve(asked.id);
      await pullDown(ticket.page);
      await expect(ticket.solved).toBeDisplayed({
        message: "the app says it is solved",
      });
      await expect(ticket.reply).not.toBeExisting({
        message: "a solved question takes no reply",
      });
    });
  });

  it("Edit profile: the country list, and Save", async () => {
    expected(
      "Country opens its list, Israel closes it and is the chosen one when it opens again; Save says Saved.",
    );
    await signedIn("mobile-sanity-edit-profile");
    await openFromMore("edit-profile");
    await isOpen("Edit profile", editProfile);
    const israel = () => editProfile.countryChoice("Israel");
    await step("choose Israel from the list", async () => {
      await (await scrollTo(editProfile.country)).click();
      await (await scrollTo(israel())).click();
      await israel().waitForExist({
        reverse: true,
        timeoutMsg: "the list stayed open after a country was chosen",
      });
      await (await scrollTo(editProfile.country, "up")).click();
      await expect(await scrollTo(israel())).toHaveAttribute(
        "selected",
        "true",
        { message: "the list remembers Israel" },
      );
      await israel().click();
    });
    await step("type a city and save", async () => {
      await (await scrollTo(editProfile.city, "up")).setValue("Haifa");
      await hideKeyboardIfShown();
      await (await scrollTo(editProfile.save)).click();
      await expect(editProfile.saved).toHaveText("Saved.", {
        message: "the app says it is saved",
      });
    });
  });

  it("Settings: the currency, the number style, both switches, and Save", async () => {
    expected(
      "Euro and the German style each change the example; both email switches flip; Save says so with an amount in the new style",
    );
    await signedIn("mobile-sanity-settings");
    await openFromMore("settings");
    await isOpen("Settings", settings);
    await step("Euro, in the German style", async () => {
      await choose("Euro", settings.currency("EUR"));
      await expect(await scrollTo(settings.example)).toHaveText(
        expect.stringContaining("€1,234.50"),
        { message: "the example is in euros" },
      );
      await (await scrollTo(settings.locale("de-DE"), "up")).click();
      await expect(await scrollTo(settings.example)).toHaveText(
        expect.stringContaining("1.234,50"),
        { message: "the example is in the German style" },
      );
    });
    for (const [name, toggle] of [
      ["Alerts by email", () => settings.emailAlerts],
      ["Monthly statements by email", () => settings.statements],
    ] as const) {
      await step(`${name} flips`, async () => {
        const box = await scrollTo(toggle());
        const before = await box.getAttribute("checked");
        await box.click();
        await expect(toggle()).toHaveAttribute(
          "checked",
          before === "true" ? "false" : "true",
          { message: `${name} is the other way` },
        );
      });
    }
    await step("Save", async () => {
      await (await scrollTo(settings.save)).click();
      await expect(settings.saved).toHaveText(
        expect.stringContaining("1.234,50"),
        { message: "the app says it is saved, in the new style" },
      );
    });
  });

  it("Devices: sign one place out, then everywhere else", async () => {
    expected(
      "three places: Sign out on one leaves two; Sign out everywhere else leaves this phone, says 1 other place, and greys itself out",
    );
    const customer = await signedIn("mobile-sanity-devices");
    const laptop = await step("sign in from another place", () =>
      signInCustomer(customer.email, customer.password),
    );
    const there = (await sessionsOf(laptop)).find((s) => s.current)!;
    await openFromMore("devices");
    await isOpen("Devices", devices);
    await expect(devices.allSessions).toBeElementsArrayOfSize(3, {
      message: "the sign-up, this phone and the other place",
    });
    await step("sign the other place out", async () => {
      await (await scrollTo(devices.end(there.id))).click();
      await devices.session(there.id).waitForExist({
        reverse: true,
        timeoutMsg: "the place stayed after Sign out",
      });
    });
    await step("sign out everywhere else", async () => {
      await (await scrollTo(devices.endOthers)).click();
      await expect(devices.ended).toHaveText("Signed out 1 other place.", {
        message: "the app says how many places it signed out",
      });
      await expect(devices.allSessions).toBeElementsArrayOfSize(1, {
        message: "only this phone is left",
      });
      await expect(devices.endOthers).toBeDisabled({
        message: "with no other place, the button is greyed out",
      });
    });
  });
});

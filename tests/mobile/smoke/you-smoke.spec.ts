// Smoke for the customer's own screens in the bank's phone app: More, Profile,
// Support, a question, Edit profile, Settings and Devices each open with every part
// in its place.
//
// Nothing is pressed but what opens the next screen: what the buttons do is in
// tests/mobile/sanity/you-sanity.spec.ts.

// The run key; signing in; the bank's side; looking at a whole screen; the result
// block; the way to a screen; the screens.
import { uniqueRunKey } from "../../../framework/helpers/testData";
import { scrollTo, type Part } from "../../../framework/mobile/android";
import { signInOnPhone } from "../../../framework/mobile/app";
import {
  openTicket,
  sessionsOf,
  signUpCustomer,
} from "../../../framework/mobile/bankApi";
import { backTo, seeWhole } from "../../../framework/mobile/look";
import { expected, fact, step } from "../../../framework/mobile/resultBlock";
import { openFromMore } from "../../../framework/mobile/steps";
import { DevicesPage } from "../../../framework/mobile/pom/you/DevicesPage";
import { EditProfilePage } from "../../../framework/mobile/pom/you/EditProfilePage";
import { MorePage } from "../../../framework/mobile/pom/shell/MorePage";
import { ProfilePage } from "../../../framework/mobile/pom/you/ProfilePage";
import { SettingsPage } from "../../../framework/mobile/pom/you/SettingsPage";
import { SupportPage } from "../../../framework/mobile/pom/you/SupportPage";
import { Tabs } from "../../../framework/mobile/pom/shell/Tabs";
import { TicketPage } from "../../../framework/mobile/pom/you/TicketPage";

// The screens, found by their testIDs.
const more = new MorePage();
const profile = new ProfilePage();
const support = new SupportPage();
const ticket = new TicketPage();
const editProfile = new EditProfilePage();
const settings = new SettingsPage();
const devices = new DevicesPage();
const tabs = new Tabs();

// Every line of the More tab, from its top to its bottom.
const MORE_LINES = [
  "profile",
  "loans",
  "insights",
  "markets",
  "portfolio",
  "wallet",
  "products",
  "cart",
  "orders",
  "support",
  "edit-profile",
  "settings",
  "devices",
  "progress",
];

describe("Smoke: the customer's own screens in the phone app", () => {
  it("More, Profile, Support, a question, Edit profile, Settings and Devices show every part", async () => {
    expected(
      "More: its 14 lines; Profile: who it is, Alerts, Sign out; Support: the question and the form; the question: where it stands, the reply box and Send reply; Edit profile, Settings and Devices: every box, choice, switch and button; no problem on any",
    );
    // A customer with one question to support.
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const asked = await openTicket(customer, "Where is my card?");

    await signInOnPhone(customer, uniqueRunKey("mobile-smoke-you"));
    await tabs.more.click();
    await seeWhole(
      "More",
      more,
      null,
      MORE_LINES.map((line): [string, Part] => [line, more.line(line)]),
    );

    await openFromMore("profile", "up");
    await seeWhole("Profile", profile, null, [
      ["the name", profile.name],
      ["the email", profile.email],
      ["the Alerts switch", profile.alerts],
      ["Sign out", profile.signOut],
    ]);
    await backTo("More", more);

    await openFromMore("support");
    await seeWhole("Support", support, support.problem, [
      ["the question", support.row(asked.id)],
      ["the subject box", support.subject],
      ["the message box", support.body],
      ["Send to support", support.submit],
    ]);
    await (await scrollTo(support.row(asked.id), "up")).click();
    await seeWhole("The question", ticket, ticket.problem, [
      ["where it stands", ticket.status],
      ["the reply box", ticket.reply],
      ["Send reply", ticket.send],
    ]);
    await backTo("Support", support);
    await backTo("More", more);

    await openFromMore("edit-profile");
    await seeWhole("Edit profile", editProfile, editProfile.problem, [
      ["the name box", editProfile.fullName],
      ["the phone box", editProfile.phone],
      ["the address box", editProfile.address],
      ["the city box", editProfile.city],
      ["the postal code box", editProfile.postalCode],
      ["Country", editProfile.country],
      ["Save", editProfile.save],
    ]);
    await backTo("More", more);

    await openFromMore("settings");
    await seeWhole("Settings", settings, settings.problem, [
      ...["USD", "EUR", "GBP", "ILS"].map((currency): [string, Part] => [
        currency,
        settings.currency(currency),
      ]),
      ...["en-US", "en-GB", "de-DE"].map((locale): [string, Part] => [
        locale,
        settings.locale(locale),
      ]),
      ["the example", settings.example],
      ["Alerts by email", settings.emailAlerts],
      ["Monthly statements by email", settings.statements],
      ["Save", settings.save],
    ]);
    await backTo("More", more);

    // Two places: the computer's sign-up, and this phone.
    const places = await sessionsOf(customer);
    fact("places signed in", places.length);
    await openFromMore("devices");
    await seeWhole("Devices", devices, devices.problem, [
      ...places.flatMap(({ id }, i): [string, Part][] => [
        [`place ${i + 1}`, devices.session(id)],
        [`place ${i + 1}'s Sign out`, devices.end(id)],
      ]),
      ["Sign out everywhere else", devices.endOthers],
    ]);
  });
});

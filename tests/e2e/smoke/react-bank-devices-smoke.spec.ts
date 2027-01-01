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
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { DevicesPage } from "../../../framework/pom/you/DevicesPage";

// The smoke test of the Devices screen (/app/devices): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-devices-sanity.spec.ts.

test("the Devices screen renders with every part in its place", async ({
  page,
  baseURL,
  request,
}) => {
  expected(
    "a signed-in customer: the heading 'Devices', the menu, and 4 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const devicesPage = new DevicesPage(page);

  // What has to exist before the screen is opened, made through the API.
  const me = await signUpCustomer(page.request, "Devices Screen");
  await signIn(request, me.email, PASSWORD);

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await devicesPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Devices",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(devicesPage.count, "how many devices").toBeVisible();
    await expect(devicesPage.list, "the devices").toBeVisible();
    await expect(devicesPage.deviceCurrent, "this one is marked").toBeVisible();
    await expect(
      devicesPage.endOthersButton,
      "Log out everywhere else",
    ).toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});

// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// A sidebar link, with its group opened first if it is shut.
import { navLink } from "../../../../framework/helpers/nav";
import { DevicesPage } from "../../../../framework/pom/you/DevicesPage";
import { SignInPrompt } from "../../../../framework/pom/shell/SignInPrompt";

// The refusals of react-bank-devices.spec.ts: one type of test per file.
// The security pack in the browser: the Devices page, and a walk through every
// page under the Content Security Policy to prove nothing is refused.
//
// Safe in the fully parallel suite: each test signs up its own customer, and a
// second browser context stands in for "another device".

test.describe("Devices page (/app/devices)", () => {
  // Signed out, the page asks to sign in; the sidebar links to it.
  test("asks a visitor to log in, and the sidebar links here", async ({
    page,
  }) => {
    expected(
      "the sign-in prompt on /app/devices; the sidebar link opens /app/devices",
    );
    const devicesPage = new DevicesPage(page);
    const signInPrompt = new SignInPrompt(page);
    await devicesPage.goto();
    await expect(signInPrompt.prompt).toBeVisible();
    await page.goto("/app");
    await (await navLink(page, "nav-link-devices")).click();
    await expect(page).toHaveURL(/\/app\/devices$/);
    await expect(devicesPage.root).toBeVisible();
  });
});

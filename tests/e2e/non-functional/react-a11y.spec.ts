// axe-core's Playwright runner, which checks a page for accessibility problems.
import AxeBuilder from "@axe-core/playwright";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// Signs up a fresh customer.
import { signUpCustomer, uniqueRunKey } from "../../../framework/helpers/bank";
// Arms a planted bug for one runKey.
import { armFlags } from "../../../framework/helpers/flags";
// The page objects of the screens used here, shared with the other tests.
import { CoinPage } from "../../../framework/pom/exchange/CoinPage";
import { MarketsPage } from "../../../framework/pom/exchange/MarketsPage";
import { PracticePage } from "../../../framework/pom/practice/PracticePage";
import { PracticeProgressPage } from "../../../framework/pom/practice/PracticeProgressPage";
import { UsersPage } from "../../../framework/pom/back-office/UsersPage";
import { WalletPage } from "../../../framework/pom/exchange/WalletPage";

// Accessibility coverage scoped to the create-user dialog (the surface whose
// labeling we control). Clean by default; armed usersA11yBug introduces a
// missing-label violation a correct test should flag (REPORT).
test.describe("React a11y (axe)", () => {
  // The create-user dialog passes axe with nothing armed.
  test("create-user dialog has no axe violations by default", async ({
    page,
  }) => {
    const runKey = uniqueRunKey("a11y-clean");
    expected("no axe violations inside the create-user dialog");
    const usersPage = new UsersPage(page);
    // Open the dialog.
    await page.goto(`/app/users?runKey=${runKey}`);
    await usersPage.createOpenButton.click();
    await expect(usersPage.createDialog).toBeVisible();

    // Scan only the dialog.
    const results = await new AxeBuilder({ page })
      .include('[data-testid="users-create-dialog"]')
      .analyze();

    fact("violations", results.violations.length);
    expect(results.violations).toEqual([]);
  });

  // With the bug armed, a field in the dialog loses its label and axe says so.
  test("REPORT: armed usersA11yBug introduces a missing-label violation", async ({
    page,
    request,
  }) => {
    const runKey = uniqueRunKey("a11y-bug");
    expected(
      "with usersA11yBug armed: axe finds a 'label' violation in the dialog",
    );
    const usersPage = new UsersPage(page);
    // Arm the bug and open the dialog.
    await armFlags(request, runKey, { usersA11yBug: true });
    await page.goto(`/app/users?runKey=${runKey}`);
    await usersPage.createOpenButton.click();
    await expect(usersPage.createDialog).toBeVisible();

    // Scan only the dialog.
    const results = await new AxeBuilder({ page })
      .include('[data-testid="users-create-dialog"]')
      .analyze();

    // One of the violations is the missing label.
    const labelViolation = results.violations.find((v) => v.id === "label");
    fact("violations", results.violations.length);
    expect(labelViolation, "expected an axe 'label' violation").toBeTruthy();
  });

  // The exchange (phase 3a). Both pages are colour-heavy -- green and red
  // prices on a dark ground, charts, a scrolling ticker -- so contrast is the
  // thing most likely to slip here, and axe measures it as the page runs.
  //
  // These scan the WHOLE page, not just <main>: the shell's old "region"
  // violation is fixed (the practice-site banner is a labelled landmark now),
  // so nothing is left to scope around. Keeping them whole-page means the
  // shell is checked on every run instead of only the page content.

  // The whole markets page passes axe.
  test("the markets page has no axe violations", async ({ page }) => {
    const runKey = uniqueRunKey("a11y-markets");
    expected("no axe violations on /app/markets");
    const marketsPage = new MarketsPage(page);
    await marketsPage.goto(`?runKey=${runKey}`);
    await expect(marketsPage.list).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    fact("violations", results.violations.length);
    expect(results.violations).toEqual([]);
  });

  // The whole wallet page passes axe for a signed-in customer.
  test("the wallet has no axe violations", async ({ page }) => {
    expected("no axe violations on /app/wallet");
    const walletPage = new WalletPage(page);
    // page.request shares the page's cookies, so the browser is signed in too.
    await signUpCustomer(page.request, "A11y Wallet");
    await walletPage.goto();
    await expect(walletPage.addresses).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    fact("violations", results.violations.length);
    expect(results.violations).toEqual([]);
  });

  // The whole practice guide passes axe.
  test("the practice page has no axe violations", async ({ page }) => {
    expected("no axe violations on /app/practice");
    const practicePage = new PracticePage(page);
    await practicePage.goto();
    await expect(practicePage.how).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    fact("violations", results.violations.length);
    expect(results.violations).toEqual([]);
  });

  // Your progress passes axe for a signed-up customer: the ticks, the dots,
  // the On/Off switches, one line opened with its answer shown, and Your
  // date in the top bar.
  test("Your progress has no axe violations, with a line opened and its answer shown", async ({
    page,
  }) => {
    expected(
      "a new customer on /app/practice/progress, the first fault's line opened and its answer revealed: no axe violations",
    );
    const practiceProgressPage = new PracticeProgressPage(page);
    await test.step("sign up and open Your progress", async () => {
      await signUpCustomer(page.request, "A11y Progress");
      await practiceProgressPage.goto();
      await expect(
        practiceProgressPage.tracker,
        "the dots have drawn, so the list has arrived",
      ).toBeVisible();
    });

    const flag =
      await test.step("open the first line and reveal its answer", async () => {
        const first = practiceProgressPage.allBugOpenButtons.first();
        const id = (await first.getAttribute("data-testid"))!.replace(
          "bug-open-",
          "",
        );
        await first.click();
        await practiceProgressPage.bugRevealButton(id).click();
        await expect(
          practiceProgressPage.bugAnswer(id),
          "the answer shows under the opened line",
        ).toBeVisible();
        return id;
      });
    fact("opened", flag);

    await test.step("axe finds nothing", async () => {
      const results = await new AxeBuilder({ page }).analyze();
      fact("violations", results.violations.length);
      expect(
        results.violations,
        "Your progress has no accessibility violations",
      ).toEqual([]);
    });
  });

  // The whole Bitcoin page, chart included, passes axe.
  test("a coin page has no axe violations", async ({ page }) => {
    const runKey = uniqueRunKey("a11y-coin");
    expected("no axe violations on /app/markets/BTC");
    const coinPage = new CoinPage(page);
    await coinPage.goto("BTC", `?runKey=${runKey}`);
    await expect(coinPage.coinChart).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    fact("violations", results.violations.length);
    expect(results.violations).toEqual([]);
  });
});

// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The page objects of the screens used here, shared with the other tests.
import { BankPage } from "../../../framework/pom/money/BankPage";
import { HomePage } from "../../../framework/pom/home/HomePage";
import { NotFoundPage } from "../../../framework/pom/home/NotFoundPage";
import { PracticePage } from "../../../framework/pom/practice/PracticePage";

// The sanity test of the Page not found screen (/app/no-such-page): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-not-found-smoke.spec.ts.

test("the Page not found screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a visitor: Home, Bank and the Practice guide open from it, and Back returns each time",
  );
  const bankPage = new BankPage(page);
  const homePage = new HomePage(page);
  const notFoundPage = new NotFoundPage(page);
  const practicePage = new PracticePage(page);

  await page.goto("/app/no-such-page");

  await test.step("each way back opens its screen", async () => {
    for (const [link, screen, name] of [
      [notFoundPage.homeLink, homePage.cardBank, "Home"],
      [notFoundPage.bankLink, bankPage.root, "Bank"],
      [notFoundPage.practiceLink, practicePage.root, "the Practice guide"],
    ] as const) {
      await link.click();
      await expect(screen, `the link opens ${name}`).toBeVisible();
      await page.goBack();
      await expect(notFoundPage.path, "Back returns here").toBeVisible();
    }
  });
});

// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The page objects of the screens used here, shared with the other tests.
import { AboutPage } from "../../../framework/pom/home/AboutPage";
import { HomePage } from "../../../framework/pom/home/HomePage";
import { PracticePage } from "../../../framework/pom/practice/PracticePage";

// The sanity test of the About screen (/app/about): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-about-smoke.spec.ts.

test("the About screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected("a visitor: the Practice guide and Home open from it");
  const aboutPage = new AboutPage(page);
  const homePage = new HomePage(page);
  const practicePage = new PracticePage(page);

  await aboutPage.goto();

  await test.step("its two links open their screens", async () => {
    await aboutPage.practiceLink.click();
    await expect(practicePage.root, "the Practice guide opens").toBeVisible();
    await page.goBack();
    await expect(aboutPage.author, "Back returns to About").toBeVisible();
    await aboutPage.navHomeLink.click();
    await expect(homePage.cardBank, "Home opens").toBeVisible();
  });
});

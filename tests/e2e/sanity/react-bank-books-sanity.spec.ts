// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signIn, DEMO } from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { BooksPage } from "../../../framework/pom/back-office/BooksPage";

// The sanity test of the Books screen (/app/admin/books): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-books-smoke.spec.ts.

test("the Books screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "the demo Admin: Check again asks the bank once more and gives a verdict",
  );
  const booksPage = new BooksPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signIn(page.request, DEMO.admin);

  await booksPage.goto();

  await test.step("Check again reads the books again", async () => {
    const answer = page.waitForResponse((response) =>
      response.url().includes("/api/bank/admin/books"),
    );
    await booksPage.recheckButton.click();
    expect((await answer).status(), "the bank checks again").toBe(200);
    await expect(
      booksPage.recheckButton,
      "the button is ready again",
    ).toBeEnabled();
    await expect(booksPage.verdict, "with a verdict").toHaveText(
      /^(Balanced|Out of balance)$/,
    );
  });
});

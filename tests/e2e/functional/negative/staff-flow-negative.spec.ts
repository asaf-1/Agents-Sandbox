// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// Sign-up, sign-in and log-out through the page, and a customer found on Bank
// users.
import {
  findOnBankUsers,
  logOutWithMenu,
  signInStaffWithForm,
  signInWithForm,
  signUpWithForm,
} from "../../../../framework/helpers/bankUi";
// Playwright's locator type, for the list of refused screens.
import type { Locator } from "@playwright/test";
// The page objects of the screens used here, shared with the other tests.
import { AdminUsersPage } from "../../../../framework/pom/back-office/AdminUsersPage";
import { AuditLogPage } from "../../../../framework/pom/back-office/AuditLogPage";
import { BooksPage } from "../../../../framework/pom/back-office/BooksPage";
import { LoanRequestsPage } from "../../../../framework/pom/back-office/LoanRequestsPage";
import { StaffShopOrdersPage } from "../../../../framework/pom/back-office/StaffShopOrdersPage";
import { SupportInboxPage } from "../../../../framework/pom/back-office/SupportInboxPage";

// The unhappy side of react-bank-staff-flow.spec.ts, used only through the
// page: a customer is kept out of every staff screen, and Support can look at
// a customer but not lock them. Screens: Bank users, Loan requests, Support
// inbox, Shop orders, Audit log, Books, Log in.

test.describe("Staff screens, refused (UI only)", { tag: "@ui-only" }, () => {
  // The address typed by hand, by someone who is only a customer.
  test("a customer who opens a staff screen by its address is kept out of every one", async ({
    page,
  }) => {
    expected(
      "all 6 staff screens say 'You don't have access to this page.' to a signed-in customer",
    );

    await test.step("sign up with the form", async () => {
      await signUpWithForm(page, "Curious Customer");
    });

    // Every staff screen, and the card it shows someone who may not see it.
    const staffScreens: [string, Locator][] = [
      ["/app/admin/users", new AdminUsersPage(page).forbidden],
      ["/app/admin/loans", new LoanRequestsPage(page).forbidden],
      ["/app/admin/support", new SupportInboxPage(page).forbidden],
      ["/app/admin/shop-orders", new StaffShopOrdersPage(page).forbidden],
      ["/app/admin/audit", new AuditLogPage(page).forbidden],
      ["/app/admin/books", new BooksPage(page).forbidden],
    ];
    for (const [address, card] of staffScreens) {
      await test.step(`open ${address}`, async () => {
        await page.goto(address);
        await expect(card, "the page says there is no access").toContainText(
          "You don't have access to this page.",
        );
      });
    }
  });

  // The Admin's own flow, tried by Support.
  test("Support finds a customer but can't lock them, and the customer still gets in", async ({
    page,
    browser,
    baseURL,
  }) => {
    // Two browsers, a sign-up and two sign-ins: three times the usual limit,
    // like the other two-sided flows, so a slower GitHub runner doesn't cut it
    // off.
    test.slow();
    expected(
      "Bank users is read-only for Support; the customer's menu says 'Only an Admin can change roles or lock accounts.' with no Lock and no Change role; the customer stays Active and signs in",
    );

    let email = "";
    await test.step("the customer signs up, then logs out from the menu", async () => {
      email = await signUpWithForm(page, "Safe Customer");
      await logOutWithMenu(page);
    });

    await test.step("Support opens the customer's menu: nothing to change", async () => {
      const supportContext = await browser.newContext({ baseURL });
      const support = await supportContext.newPage();
      const supportAdminUsersPage = new AdminUsersPage(support);
      await signInStaffWithForm(support);
      const userId = await findOnBankUsers(support, email);
      await expect(
        supportAdminUsersPage.readonlyNote,
        "the list says it is read-only",
      ).toBeVisible();
      await supportAdminUsersPage.actionsButton(userId).click();
      await expect(
        supportAdminUsersPage.menuNote(userId),
        "the menu says who may change it",
      ).toHaveText("Only an Admin can change roles or lock accounts.");
      await expect(
        supportAdminUsersPage.toggleMenuItem(userId),
        "there is no Lock",
      ).toHaveCount(0);
      await expect(
        supportAdminUsersPage.changeRoleMenuItem(userId),
        "and no Change role",
      ).toHaveCount(0);
      await expect(
        supportAdminUsersPage.status(userId),
        "the customer stays Active",
      ).toHaveText("Active");
      await supportContext.close();
    });

    await test.step("the customer signs in with the form", async () => {
      await signInWithForm(page, email);
    });
  });
});

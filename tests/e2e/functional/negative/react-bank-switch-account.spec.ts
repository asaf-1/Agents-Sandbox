// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// Fresh customers, their accounts, and the shared test password.
import {
  PASSWORD,
  moneyAccounts,
  signUpCustomer,
} from "../../../../framework/helpers/bank";
// A sidebar link, with its group opened first if it is shut.
import { navLink } from "../../../../framework/helpers/nav";
// The page objects of the screens used here, shared with the other tests.
import { AccountMenu } from "../../../../framework/pom/shell/AccountMenu";
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { LoginPage } from "../../../../framework/pom/auth/LoginPage";

// No flash of the last person's data (md/plans/feedback-fixes-plan.md, Part 3).
// The bank's pages keep their answers in one shared cache, and the keys carry
// no user. Before the fix, signing out and in only marked those answers stale,
// so the next person to open the Bank page saw the last person's accounts
// until their own arrived. The fix (web/src/useBankSession.ts) cancels what is
// on its way and empties the bank's cache when the account changes.
// Everything after the first page load moves inside the app, never with
// page.goto: a fresh load empties the cache by itself and would hide the bug.
//
// B's accounts are held back until the test lets them through, so the page
// sits in the moment a flash would show for as long as the test looks, by
// the test's own hand and not a timer; and a watcher inside the page records
// any moment A's card is drawn (the iron rule against flaky tests,
// 2026-12-13).

test("after switching accounts, the next person never sees the last person's accounts", async ({
  page,
  playwright,
  baseURL,
}) => {
  expected(
    "A logs out, B logs in with B's accounts held back until the test lets them through: A's account card never appears, B's does",
  );
  const accountMenu = new AccountMenu(page);
  const bankPage = new BankPage(page);
  const loginPage = new LoginPage(page);

  // Two customers, each signed up on a request context of their own, so the
  // page itself starts signed out.
  const { a, b } =
    await test.step("sign up two customers, A and B", async () => {
      const people = [];
      for (const name of ["Switch Customer A", "Switch Customer B"]) {
        const api = await playwright.request.newContext({ baseURL });
        const { email } = await signUpCustomer(api, name);
        const [first] = (await moneyAccounts(api)).accounts;
        await api.dispose();
        people.push({ email, accountId: first.id as string });
      }
      const [a, b] = people;
      fact("A's account", a.accountId);
      fact("B's account", b.accountId);
      return { a, b };
    });

  // Log in on the Log in page (the only page.goto), and fill the form.
  const logIn = async (email: string) => {
    await loginPage.emailInput.fill(email);
    await loginPage.passwordInput.fill(PASSWORD);
    await loginPage.submitButton.click();
    await expect(
      accountMenu.triggerButton,
      "the account menu shows someone signed in",
    ).not.toContainText("Guest");
  };

  await test.step("log in as A and open the Bank page", async () => {
    await loginPage.goto();
    await logIn(a.email);
    await (await navLink(page, "nav-link-bank")).click();
    await expect(
      bankPage.accountCard(a.accountId),
      "A sees their own account",
    ).toBeVisible();
  });

  await test.step("log out from the account menu", async () => {
    await accountMenu.triggerButton.click();
    await accountMenu.logoutMenuItem.click();
    await expect(
      accountMenu.triggerButton,
      "the account menu says Guest after logging out",
    ).toContainText("Guest");
  });

  // From here on the accounts list is held back, like a slow connection,
  // until the test lets it through. `held` resolves once the first request
  // for it is waiting.
  let release!: () => void;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  let markHeld!: () => void;
  const held = new Promise<void>((resolve) => {
    markHeld = resolve;
  });
  await test.step("hold back the accounts list until the test lets it through", async () => {
    await page.route(/\/api\/bank\/accounts(\?|$)/, async (route) => {
      markHeld();
      await released;
      await route.continue();
    });
  });

  await test.step("log in as B from the account menu", async () => {
    await accountMenu.triggerButton.click();
    await accountMenu.loginLink.click();
    await logIn(b.email);
  });

  await test.step("open the Bank page as B, and watch for A's account", async () => {
    // A watcher inside the page notes any moment A's card is drawn, from now
    // on, so a flash can't be missed however short.
    await page.evaluate((cardId) => {
      const flag = window as unknown as { sawA: boolean };
      flag.sawA = false;
      const check = () => {
        if (document.querySelector(`[data-testid="${cardId}"]`))
          flag.sawA = true;
      };
      new MutationObserver(check).observe(document.body, {
        childList: true,
        subtree: true,
      });
      check();
    }, `bank-account-card-${a.accountId}`);
    await (await navLink(page, "nav-link-bank")).click();

    // While B's accounts are held: the Bank page is open, and A's card is not
    // on it (the moment the old bug showed it).
    await held;
    await expect(bankPage.root, "the Bank page is open").toBeVisible();
    await expect(
      bankPage.accountCard(a.accountId),
      "A's account is not on B's Bank page while B's accounts are on their way",
    ).toHaveCount(0);

    // B's accounts arrive, and B's card shows.
    release();
    await expect(
      bankPage.accountCard(b.accountId),
      "B sees their own account once it arrives",
    ).toBeVisible();
    const flashed = await page.evaluate(
      () => (window as unknown as { sawA: boolean }).sawA,
    );
    fact("A's account shown to B", flashed);
    expect(flashed, "A's account never appeared on B's Bank page").toBe(false);
  });
});

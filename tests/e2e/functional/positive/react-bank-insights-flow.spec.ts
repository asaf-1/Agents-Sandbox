// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The demo customer and password, and money the way the pages print it
// (plain values; none of them calls anything).
import { DEMO, DEMO_PASSWORD, usd } from "../../../../framework/helpers/bank";
// Sign-up through the form, and the accounts as the Bank page shows them.
import {
  accountsOnPage,
  signUpWithForm,
} from "../../../../framework/helpers/bankUi";
// The Insights page.
import { InsightsPage } from "../../../../framework/pom/money/InsightsPage";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../../framework/pom/shell/AppShell";
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { LoginPage } from "../../../../framework/pom/auth/LoginPage";
import { MoneyDialogs } from "../../../../framework/pom/money/MoneyDialogs";
import { SignInPrompt } from "../../../../framework/pom/shell/SignInPrompt";
import { TransferPage } from "../../../../framework/pom/money/TransferPage";

// Insights used only through the page (md/plans/insights-service-plan.md,
// Part 3): signed out to Log in and back, a new customer's empty month and
// its links, and money moved with the forms (Add funds, Transfer to your own
// Savings) read back on Insights from both accounts' side. Screens: Insights,
// Log in, Sign up, Bank, Transfer, Bill pay, and the sidebar.
//
// On the suite's own bank, which runs with the Insights service beside it
// (playwright.config.ts, since Part 4.1). The service working slow, down or
// broken is in react-bank-insights.spec.ts, which needs a bank of its own.

test.describe("Insights (UI only)", { tag: "@ui-only" }, () => {
  // Signed out: the way in, and back.
  test("signed out, the page asks you to log in, and Log in brings you back to Insights", async ({
    page,
  }) => {
    expected(
      "signed out on /app/insights: 'Log in to see your Insights'; Log in opens /app/login?next=%2Finsights; the demo customer logs in and lands back on Insights with her accounts in the dropdown",
    );
    const loginPage = new LoginPage(page);
    const signInPromptScreen = new SignInPrompt(page);
    const insights = new InsightsPage(page);
    await test.step("signed out: the prompt", async () => {
      await insights.goto();
      await expect(
        insights.signInPrompt,
        "the page asks to log in",
      ).toContainText("Log in to see your Insights");
      await expect(
        insights.account,
        "no dropdown without a customer",
      ).toHaveCount(0);
    });
    await test.step("Log in, then back to Insights", async () => {
      await signInPromptScreen.loginLink.click();
      await expect(page, "Log in remembers where to come back to").toHaveURL(
        /\/app\/login\?next=%2Finsights$/,
      );
      await loginPage.emailInput.fill(DEMO.customer);
      await loginPage.passwordInput.fill(DEMO_PASSWORD);
      await loginPage.submitButton.click();
      await expect(page, "back on Insights").toHaveURL(/\/app\/insights$/);
      await insights.waitForNumbers("all");
      await expect(
        insights.accountOptions,
        "all accounts, and her two",
      ).toHaveCount(3);
    });
  });

  // A new customer's empty month, and where to start.
  test("a new customer's month is empty, with links to where to spend", async ({
    page,
  }) => {
    expected(
      "a customer signed up with the form opens Insights from the sidebar's Money group: $0.00 spent, 'Nothing spent yet this month', 'Nobody paid yet', nothing in or out; its Bill pay link opens Bill pay",
    );
    const appShell = new AppShell(page);
    const insights = new InsightsPage(page);
    await signUpWithForm(page, "Insights Empty");
    await test.step("the sidebar: Money, then Insights", async () => {
      await appShell.groupButton("money").click();
      await appShell.insightsLink.click();
      await expect(page, "Insights opens").toHaveURL(/\/app\/insights$/);
      await expect(
        appShell.groupButton("money"),
        "its group stays open",
      ).toHaveAttribute("aria-expanded", "true");
      await insights.waitForNumbers("all");
    });
    await test.step("nothing yet, said plainly", async () => {
      await expect(insights.total, "nothing spent").toHaveText(usd(0));
      await expect(insights.empty, "the page says so").toContainText(
        "Nothing spent yet this month.",
      );
      await expect(insights.payeesEmpty, "no payees").toHaveText(
        "Nobody paid yet this month.",
      );
      await expect(insights.net, "nothing in or out").toHaveText(
        "Nothing came in or went out yet this month.",
      );
    });
    await test.step("a link to where to spend", async () => {
      await insights.emptyLink("Bill pay").click();
      await expect(page, "Bill pay opens").toHaveURL(/\/app\/bank\/bills$/);
    });
  });

  // Money moved with the forms, read back from both accounts' side.
  test("money moved with the forms shows on Insights, and a move to your own Savings is left out", async ({
    page,
  }) => {
    expected(
      "Add funds $420.00 to Checking, then Transfer $250.00 to own Savings, both with the forms: All accounts shows money in $420.00 and Transfers $0.00 with '1 move … left out'; Checking alone: Transfers $250.00; Savings alone: money in $250.00",
    );
    const appShell = new AppShell(page);
    const bankPage = new BankPage(page);
    const moneyDialogs = new MoneyDialogs(page);
    const transferPage = new TransferPage(page);
    const funds = 42_000;
    const move = 25_000;
    const insights = new InsightsPage(page);
    await signUpWithForm(page, "Insights Flow");
    await bankPage.goto();
    const [checking, savings] = await accountsOnPage(page);
    fact("checking", checking.id);
    fact("savings", savings.id);

    await test.step("Add funds to Checking", async () => {
      await moneyDialogs.accountAddFundsButton(checking.id).click();
      await moneyDialogs.addFundsAmountInput.fill("420.00");
      await moneyDialogs.addFundsSubmitButton.click();
      await expect(
        moneyDialogs.addFundsDialog,
        "the funds are added and the dialog closes",
      ).toBeHidden();
    });

    await test.step("Transfer to your own Savings", async () => {
      await transferPage.goto(`?from=${checking.id}`);
      await transferPage.toOwnButton.click();
      await transferPage.toAccountSelect.selectOption(savings.id);
      await transferPage.amountInput.fill("250.00");
      await transferPage.reviewButton.click();
      await transferPage.confirmButton.click();
      await expect(transferPage.receipt, "the transfer is made").toBeVisible();
    });

    await test.step("Insights from the sidebar: All accounts", async () => {
      await appShell.insightsLink.click();
      await insights.waitForNumbers("all");
      await expect(insights.moneyIn, "the funds came in").toHaveText(
        usd(funds),
      );
      // Nothing else was spent: the "nothing spent yet" line, not bars.
      await expect(insights.total, "the move is not spending").toHaveText(
        usd(0),
      );
      await expect(
        insights.foot,
        "and the page says it was left out",
      ).toContainText("1 move between your own accounts left out");
    });

    await test.step("Checking alone: the move left it", async () => {
      await insights.pickAccount(checking.id);
      await expect(insights.typeAmount("transfers"), "Transfers").toHaveText(
        usd(move),
      );
      await expect(insights.moneyIn, "the funds came into Checking").toHaveText(
        usd(funds),
      );
    });

    await test.step("Savings alone: the move arrived", async () => {
      await insights.pickAccount(savings.id);
      await expect(insights.moneyIn, "money in").toHaveText(usd(move));
      await expect(insights.total, "nothing left Savings").toHaveText(usd(0));
    });
  });
});

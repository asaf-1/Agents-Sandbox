// Home on the phone (Part 5 of md/plans/mobile-app-plan.md): it shows each
// account's balance and the total exactly as the bank reports them, and
// pulling it down shows money the bank took while the screen was open.

// The run key; pulling a screen; signing in; the test's own customer and the
// bank's numbers; the result block; Home.
import { uniqueRunKey } from "../../../../framework/helpers/testData";
import { pullDown } from "../../../../framework/mobile/android";
import { signInOnPhone } from "../../../../framework/mobile/app";
import {
  accountsOf,
  deposit,
  signUpCustomer,
  usd,
} from "../../../../framework/mobile/bankApi";
import { expected, fact, step } from "../../../../framework/mobile/resultBlock";
import { HomePage } from "../../../../framework/mobile/pom/home/HomePage";

// Home, found by its testIDs.
const home = new HomePage();

describe("Home on the phone app", () => {
  it("shows each account's balance and the total as the bank reports them", async () => {
    expected(
      "every account's balance and the total on Home match the bank's own numbers for this customer",
    );

    // The customer, and what the bank says they have.
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const bank = await accountsOf(customer);
    fact("total", usd(bank.totalCents));
    await signInOnPhone(customer, uniqueRunKey("mobile-home-balances"));

    // Each account, then the total.
    await step("each balance on Home is the bank's", async () => {
      for (const account of bank.accounts) {
        await expect(home.balance(account.id)).toHaveText(
          usd(account.balanceCents),
          { message: `${account.name} shows the bank's balance` },
        );
      }
    });
    await step("the total on Home is the bank's", async () => {
      await expect(home.total).toHaveText(usd(bank.totalCents), {
        message: "the total is the bank's total",
      });
    });
  });

  it("pulling Home down shows a deposit the bank took while it was open", async () => {
    expected(
      "Home keeps the old balance until it is pulled down, then shows the balance after a deposit made by API",
    );

    // The customer signed in, Home showing Checking's balance.
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const [checking] = (await accountsOf(customer)).accounts;
    await signInOnPhone(customer, uniqueRunKey("mobile-home-refresh"));
    await expect(home.balance(checking.id)).toHaveText(
      usd(checking.balanceCents),
      { message: "Home shows Checking's balance before the deposit" },
    );

    // Money paid in behind the app's back.
    const amountCents = 1234;
    await step("pay money into Checking by API", () =>
      deposit(customer, checking.id, amountCents),
    );
    const after = (await accountsOf(customer)).accounts[0].balanceCents;
    fact("balance after", usd(after));

    // Pulled down, Home asks the bank again and shows the new balance.
    await step("pull Home down; the new balance shows", async () => {
      await pullDown(home.page);
      await expect(home.balance(checking.id)).toHaveText(usd(after), {
        message: "after the pull, Home shows the balance with the deposit",
      });
    });
  });
});

// Sending money on the phone (Part 5 of md/plans/mobile-app-plan.md): a
// transfer to the customer's own Savings, with its receipt and both new
// balances. More than the balance is in transfer-negative.spec.ts, and the
// keyboard on this form in transfer-keyboard.spec.ts.

// The customer and the bank's numbers; the result block; the way to the form;
// the screens.
import {
  accountsOf,
  deposit,
  signUpCustomer,
  usd,
} from "../../../../framework/mobile/bankApi";
import { expected, fact, step } from "../../../../framework/mobile/resultBlock";
import { openTransferForm } from "../../../../framework/mobile/steps";
import { HomePage } from "../../../../framework/mobile/pom/home/HomePage";
import { Tabs } from "../../../../framework/mobile/pom/shell/Tabs";
import { TransferPage } from "../../../../framework/mobile/pom/money/TransferPage";

// The screens, found by their testIDs.
const home = new HomePage();
const tabs = new Tabs();
const transfer = new TransferPage();

describe("Sending money on the phone app", () => {
  it("a transfer to the customer's own Savings shows a receipt and both new balances", async () => {
    expected(
      "$25.00 from Checking to Savings: the receipt shows the amount and Checking's new balance, Home and the bank show both new balances",
    );

    // The customer, with $50.00 more in Checking than they started with.
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const start = (await accountsOf(customer)).accounts;
    await deposit(customer, start[0].id, 5000);
    const [checking, savings] = (await accountsOf(customer)).accounts;
    fact("checking", `${checking.number} ${usd(checking.balanceCents)}`);
    fact("savings", `${savings.number} ${usd(savings.balanceCents)}`);
    const amountCents = 2500;

    // The form, the check and Send.
    await openTransferForm(customer, "mobile-transfer");
    await step("type Savings' number and $25, review, then send", async () => {
      await transfer.fill(savings.number, "25");
      await transfer.review.click();
      await expect(transfer.summary).toBeDisplayed({
        message: "Review shows the check before sending",
      });
      await transfer.confirm.click();
    });

    // The receipt: the amount and Checking's balance after.
    await step(
      "the receipt shows $25.00 and Checking's new balance",
      async () => {
        await expect(transfer.receiptAmount).toHaveText(usd(amountCents), {
          message: "the receipt shows the amount sent",
        });
        await expect(transfer.receiptBalance).toHaveText(
          usd(checking.balanceCents - amountCents),
          { message: "the receipt shows Checking's balance after it" },
        );
      },
    );

    // Home, then the bank, show both new balances.
    await step("Home shows both new balances", async () => {
      await transfer.done.click();
      await tabs.home.click();
      await expect(home.balance(checking.id)).toHaveText(
        usd(checking.balanceCents - amountCents),
        { message: "Checking is $25.00 lower on Home" },
      );
      await expect(home.balance(savings.id)).toHaveText(
        usd(savings.balanceCents + amountCents),
        { message: "Savings is $25.00 higher on Home" },
      );
    });
    await step("the bank agrees", async () => {
      const [c, s] = (await accountsOf(customer)).accounts;
      expect(c.balanceCents).toBe(checking.balanceCents - amountCents);
      expect(s.balanceCents).toBe(savings.balanceCents + amountCents);
    });
  });
});

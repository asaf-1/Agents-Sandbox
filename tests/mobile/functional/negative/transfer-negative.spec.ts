// Sending more than the account holds, on the phone: refused on the form, before
// anything is sent. The transfer that works is in transfer.spec.ts.

// The customer and the bank's numbers; the result block; the way to the form;
// the screen.
import {
  accountsOf,
  signUpCustomer,
  usd,
} from "../../../../framework/mobile/bankApi";
import { expected, fact, step } from "../../../../framework/mobile/resultBlock";
import { openTransferForm } from "../../../../framework/mobile/steps";
import { TransferPage } from "../../../../framework/mobile/pom/money/TransferPage";

// The screens, found by their testIDs.
const transfer = new TransferPage();

describe("Sending money on the phone app, refused", () => {
  it("an amount above the balance is refused on the form and nothing moves", async () => {
    expected(
      "one cent more than Checking holds: the form names the balance, Review never opens, and the bank's balances stay the same",
    );

    // The customer and one cent more than Checking has.
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const [checking, savings] = (await accountsOf(customer)).accounts;
    const tooMuch = ((checking.balanceCents + 1) / 100).toFixed(2);
    fact("typed", tooMuch);

    // The form says no, with the balance and the account's name.
    await openTransferForm(customer, "mobile-transfer-too-much");
    await step("type more than Checking holds and press Review", async () => {
      await transfer.fill(savings.number, tooMuch);
      await transfer.review.click();
    });
    await step("the form names the balance and stays open", async () => {
      await expect(transfer.problem).toHaveText(
        `That is more than ${usd(checking.balanceCents)}, the money in ${checking.name}.`,
        { message: "the form says how much is in Checking" },
      );
      await expect(transfer.summary).not.toBeExisting({
        message: "Review never opens",
      });
    });

    // Nothing moved at the bank.
    await step("the bank's balances are the same", async () => {
      const [c, s] = (await accountsOf(customer)).accounts;
      expect(c.balanceCents).toBe(checking.balanceCents);
      expect(s.balanceCents).toBe(savings.balanceCents);
    });
  });
});

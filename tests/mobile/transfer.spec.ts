// Sending money on the phone (Part 5 of md/plans/mobile-app-plan.md): a
// transfer to the customer's own Savings, with its receipt and both new
// balances; an amount above the balance, refused before anything is sent;
// and the keyboard: Next moves on, Done closes it, Back hides it first.

// The run key; Android's keyboard; signing in; the customer and the bank's
// numbers; the result block; the screens.
import { uniqueRunKey } from "../../framework/helpers/testData";
import {
  keyboardShown,
  pressKeyboardAction,
} from "../../framework/mobile/android";
import { signInOnPhone } from "../../framework/mobile/app";
import {
  accountsOf,
  deposit,
  signUpCustomer,
  usd,
  type Customer,
} from "../../framework/mobile/bankApi";
import { expected, fact, step } from "../../framework/mobile/resultBlock";
import { HomeScreen } from "../../framework/mobile/screens/HomeScreen";
import { Tabs } from "../../framework/mobile/screens/Tabs";
import { TransferScreen } from "../../framework/mobile/screens/TransferScreen";

// The screens, found by their testIDs.
const home = new HomeScreen();
const tabs = new Tabs();
const transfer = new TransferScreen();

// The customer signed in on the phone, on the transfer form.
async function openTransferForm(customer: Customer, label: string) {
  await signInOnPhone(customer, uniqueRunKey(label));
  await step("open Pay, then Send money", async () => {
    await tabs.pay.click();
    await $("id=pay-transfer").click();
    await expect(transfer.to).toBeDisplayed({
      message: "the transfer form is open",
    });
  });
}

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

  it("the keyboard: Next moves to the next box, Done closes it, and Back hides it first", async () => {
    expected(
      "Next moves from the number to the amount to the memo with the keyboard open; Done closes it; Back with it open hides it and keeps the form",
    );

    // The form, the cursor in the first box.
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const [, savings] = (await accountsOf(customer)).accounts;
    await openTransferForm(customer, "mobile-transfer-keyboard");
    await step("type the account number; the keyboard is open", async () => {
      await transfer.to.click();
      await transfer.to.setValue(savings.number);
      await driver.waitUntil(keyboardShown, {
        timeoutMsg: "tapping the account number box never opened the keyboard",
      });
    });

    // Next, Next: the cursor moves on, the keyboard stays.
    await step("Next moves to Amount", async () => {
      await pressKeyboardAction("next");
      await expect(transfer.amount).toHaveAttribute("focused", "true", {
        message: "Next puts the cursor in Amount",
      });
    });
    await step("type an amount; Next moves to Memo", async () => {
      await transfer.amount.addValue("5");
      await pressKeyboardAction("next");
      await expect(transfer.memo).toHaveAttribute("focused", "true", {
        message: "Next puts the cursor in Memo",
      });
      // The keyboard stays open between boxes.
      expect(await keyboardShown()).toBe(true);
    });

    // Done on the last box closes the keyboard.
    await step("Done closes the keyboard", async () => {
      await pressKeyboardAction("done");
      await driver.waitUntil(async () => !(await keyboardShown()), {
        timeoutMsg: "Done never closed the keyboard",
      });
    });

    // Back with the keyboard open hides it, and the form stays.
    await step("Back hides the keyboard first and keeps the form", async () => {
      await transfer.amount.click();
      await driver.waitUntil(keyboardShown, {
        timeoutMsg: "tapping Amount never opened the keyboard",
      });
      await driver.back();
      await driver.waitUntil(async () => !(await keyboardShown()), {
        timeoutMsg: "Back never hid the keyboard",
      });
      await expect(transfer.to).toHaveText(savings.number, {
        message: "the form is still open with what was typed",
      });
    });
  });
});

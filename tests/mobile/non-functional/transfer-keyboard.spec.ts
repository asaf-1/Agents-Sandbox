// The keyboard on the phone's transfer form: Next moves on, Done closes it, and
// Back hides it first. The transfer itself is in transfer.spec.ts.

// Android's keyboard; the customer; the result block; the way to the form; the
// screen.
import {
  keyboardShown,
  pressKeyboardAction,
} from "../../../framework/mobile/android";
import { accountsOf, signUpCustomer } from "../../../framework/mobile/bankApi";
import { expected, step } from "../../../framework/mobile/resultBlock";
import { openTransferForm } from "../../../framework/mobile/steps";
import { TransferPage } from "../../../framework/mobile/pom/money/TransferPage";

// The screens, found by their testIDs.
const transfer = new TransferPage();

describe("The keyboard on the transfer form", () => {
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

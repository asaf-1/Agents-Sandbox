// Turning the phone (Part 5 of md/plans/mobile-app-plan.md): what was typed
// in the transfer form stays when the phone turns sideways and back.

// The run key; the keyboard and scrolling; signing in; the customer; the
// result block; the screens.
import { uniqueRunKey } from "../../../framework/helpers/testData";
import {
  hideKeyboardIfShown,
  scrollTo,
} from "../../../framework/mobile/android";
import { signInOnPhone } from "../../../framework/mobile/app";
import { accountsOf, signUpCustomer } from "../../../framework/mobile/bankApi";
import { expected, step } from "../../../framework/mobile/resultBlock";
import { PayHomePage } from "../../../framework/mobile/pom/money/PayHomePage";
import { Tabs } from "../../../framework/mobile/pom/shell/Tabs";
import { TransferPage } from "../../../framework/mobile/pom/money/TransferPage";

// The screens, found by their testIDs.
const tabs = new Tabs();
const pay = new PayHomePage();
const transfer = new TransferPage();

// The three boxes hold what was typed. Sideways the form is taller than the
// screen, so each box is scrolled to first: up to the first, then down.
async function formKeeps(number: string, amount: string, memo: string) {
  await expect(await scrollTo(transfer.to, "up")).toHaveText(number, {
    message: "the account number is still there",
  });
  await expect(await scrollTo(transfer.amount)).toHaveText(amount, {
    message: "the amount is still there",
  });
  await expect(await scrollTo(transfer.memo)).toHaveText(memo, {
    message: "the memo is still there",
  });
}

describe("Turning the phone in the app", () => {
  it("the transfer form keeps what was typed when the phone turns sideways and back", async () => {
    expected(
      "the account number, amount and memo typed in portrait are all still there sideways and after turning back",
    );

    // The form, filled in.
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const [, savings] = (await accountsOf(customer)).accounts;
    await signInOnPhone(customer, uniqueRunKey("mobile-rotation"));
    const memo = "Rent share";
    await step("open Send money and type in all three boxes", async () => {
      await tabs.pay.click();
      await pay.transfer.click();
      await transfer.fill(savings.number, "12.50");
      await transfer.memo.setValue(memo);
      await hideKeyboardIfShown();
    });

    // Sideways, then upright again; the phone is always put back upright.
    try {
      await step("turn the phone sideways; the form keeps it all", async () => {
        await driver.setOrientation("LANDSCAPE");
        await formKeeps(savings.number, "12.50", memo);
      });
    } finally {
      await driver.setOrientation("PORTRAIT");
    }
    await step("turn it back upright; the form still keeps it all", () =>
      formKeeps(savings.number, "12.50", memo),
    );
  });
});

// Scrolling a long history on the phone (Part 5 of
// md/plans/mobile-app-plan.md): the test pays 30 deposits into its own
// customer's Checking, then finds the first of them on the account's screen.
// It is 30th from the top, past the first page of 20, so the test scrolls,
// presses Show older, and scrolls again.

// The run key; scrolling; signing in; the customer, the deposits and the
// bank's history; the result block; the screens.
import { uniqueRunKey } from "../../../../framework/helpers/testData";
import { scrollTo } from "../../../../framework/mobile/android";
import { signInOnPhone } from "../../../../framework/mobile/app";
import {
  accountsOf,
  deposit,
  historyOf,
  signUpCustomer,
  usd,
} from "../../../../framework/mobile/bankApi";
import { expected, fact, step } from "../../../../framework/mobile/resultBlock";
import { AccountPage } from "../../../../framework/mobile/pom/money/AccountPage";
import { HomePage } from "../../../../framework/mobile/pom/home/HomePage";

// The screens, found by their testIDs.
const home = new HomePage();
const account = new AccountPage();

describe("Scrolling an account's history on the phone app", () => {
  it("finds the first of 30 deposits by scrolling and pressing Show older", async () => {
    expected(
      "the first of the test's 30 deposits is not on the first page; after Show older it is found by scrolling, with its own amount",
    );

    // The customer, and 30 deposits of $1.01 to $1.30 into Checking.
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const [checking] = (await accountsOf(customer)).accounts;
    await step("pay 30 deposits into Checking by API", async () => {
      for (let i = 1; i <= 30; i += 1) {
        await deposit(customer, checking.id, 100 + i);
      }
    });

    // The bank's history: the first deposit's line, and how many lines.
    const history = await historyOf(customer, checking.id);
    const first = history.find(
      (line) => line.kind === "deposit" && line.amountCents === 101,
    );
    if (!first) throw new Error("the bank has no $1.01 deposit");
    const position = history.indexOf(first) + 1;
    fact("first deposit", `${first.id}, line ${position} of ${history.length}`);

    // The account's screen, first page only.
    await signInOnPhone(customer, uniqueRunKey("mobile-history-scroll"));
    await step("open Checking from Home", async () => {
      await home.account(checking.id).click();
      await expect(account.page).toBeDisplayed({
        message: "Checking's screen opens",
      });
    });

    // The count under the 20 lines, then Show older right below it.
    await step("scroll down: 20 lines shown, then Show older", async () => {
      await expect(await scrollTo(account.count)).toHaveText(
        `20 of ${history.length} shown`,
        { message: "the first page shows 20 lines" },
      );
      await (await scrollTo(account.showOlder)).click();
      // The last page is in when its button goes (it is the last one here).
      await account.showOlder.waitForExist({
        reverse: true,
        timeoutMsg: "the next page never came in",
      });
      await expect(await scrollTo(account.count)).toHaveText(
        `${Math.min(40, history.length)} of ${history.length} shown`,
        { message: "Show older adds the next page" },
      );
    });
    await step("scroll to the first deposit; it shows $1.01", async () => {
      // It is above the count, where the scrolling stopped.
      const amount = await scrollTo(account.amount(first.id), "up");
      await expect(amount).toHaveText(expect.stringContaining(usd(101)), {
        message: "the first deposit's line shows its own amount",
      });
    });
  });
});

// Sanity for the Pay tab of the bank's phone app: its menu, Send money, Pay a bill,
// Schedule a payment, Money requests and Pay a request.
//
// Every button, switch, choice and link is pressed, and each does what it says. A
// refusal is never here: those are in tests/mobile/functional/negative.

// The run key; Android's question, the keyboard and scrolling; signing in; the
// bank's side; looking at a screen; the result block; the screens.
import { uniqueRunKey } from "../../../framework/helpers/testData";
import {
  alertDialog,
  hideKeyboardIfShown,
  scrollTo,
} from "../../../framework/mobile/android";
import { signInOnPhone } from "../../../framework/mobile/app";
import {
  accountsOf,
  addPayee,
  askForMoney,
  payeesOf,
  requestsOf,
  scheduledOf,
  signUpCustomer,
  usd,
} from "../../../framework/mobile/bankApi";
import { backTo, choose, isOpen } from "../../../framework/mobile/look";
import { expected, fact, step } from "../../../framework/mobile/resultBlock";
import { openTransferForm, signedIn } from "../../../framework/mobile/steps";
import { AccountPage } from "../../../framework/mobile/pom/money/AccountPage";
import { BillPayPage } from "../../../framework/mobile/pom/money/BillPayPage";
import { PayHomePage } from "../../../framework/mobile/pom/money/PayHomePage";
import { PayRequestPage } from "../../../framework/mobile/pom/money/PayRequestPage";
import { RequestsPage } from "../../../framework/mobile/pom/money/RequestsPage";
import { SchedulePage } from "../../../framework/mobile/pom/money/SchedulePage";
import { Tabs } from "../../../framework/mobile/pom/shell/Tabs";
import { TransferPage } from "../../../framework/mobile/pom/money/TransferPage";

// The screens, found by their testIDs.
const account = new AccountPage();
const pay = new PayHomePage();
const transfer = new TransferPage();
const bills = new BillPayPage();
const schedule = new SchedulePage();
const requests = new RequestsPage();
const payRequest = new PayRequestPage();
const tabs = new Tabs();

describe("Sanity: Pay in the phone app", () => {
  it("Pay: each line opens its screen", async () => {
    expected(
      "Send money, Pay a bill and Money requests each open from their line, and Back returns to Pay",
    );
    await signedIn("mobile-sanity-pay");
    await tabs.pay.click();
    await step("Send money", async () => {
      await pay.transfer.click();
      await isOpen("Send money", transfer);
      await backTo("Pay", pay);
    });
    await step("Pay a bill", async () => {
      await pay.bills.click();
      await isOpen("Pay a bill", bills);
      await backTo("Pay", pay);
    });
    await step("Money requests", async () => {
      await pay.requests.click();
      await isOpen("Money requests", requests);
      await backTo("Pay", pay);
    });
  });

  it("Send money: the account, Review and back, Send, and Done", async () => {
    expected(
      "Savings can be chosen; Review shows the amount and the number, Back keeps the form; Send shows the receipt; Done returns to the form",
    );
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const [checking, savings] = (await accountsOf(customer)).accounts;
    await openTransferForm(customer, "mobile-sanity-transfer");
    await step("choose Savings and fill the form", async () => {
      await choose("Savings", transfer.from(savings.id));
      await transfer.fill(checking.number, "10");
      await transfer.memo.setValue("Sanity");
      await hideKeyboardIfShown();
    });
    await step(
      "Review shows what will be sent; Back keeps the form",
      async () => {
        await (await scrollTo(transfer.review)).click();
        await expect(transfer.summaryAmount).toHaveText(usd(1000), {
          message: "the check shows the amount",
        });
        await expect(transfer.summaryTo).toHaveText(checking.number, {
          message: "the check shows who gets it",
        });
        await transfer.back.click();
        await expect(transfer.amount).toHaveText("10", {
          message: "the form keeps what was typed",
        });
      },
    );
    await step(
      "Send shows the receipt, and Done returns to the form",
      async () => {
        await (await scrollTo(transfer.review)).click();
        await transfer.confirm.click();
        await expect(transfer.receiptAmount).toHaveText(usd(1000), {
          message: "the receipt shows the amount",
        });
        await transfer.done.click();
        await isOpen("Send money", transfer);
      },
    );
  });

  it("Pay a bill: a new payee, Review and back, Pay, Done, and Delete", async () => {
    expected(
      "Add payee adds a line; Savings and the new payee can be chosen; Review and Back keep the form; Pay shows the receipt; Done returns; Delete asks first: Keep keeps the payee, Delete takes it off",
    );
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const [, savings] = (await accountsOf(customer)).accounts;
    const old = await addPayee(customer, "City Water");
    await signInOnPhone(customer, uniqueRunKey("mobile-sanity-bills"));
    await tabs.pay.click();
    await pay.bills.click();
    await isOpen("Pay a bill", bills);

    // The new payee, then back up to the form.
    await step("add a payee", async () => {
      await (await scrollTo(bills.payeeName)).setValue("City Power");
      await hideKeyboardIfShown();
      await (await scrollTo(bills.payeeReference)).setValue("POWER-77");
      await hideKeyboardIfShown();
      await (await scrollTo(bills.addPayee)).click();
      await driver.waitUntil(
        async () => (await payeesOf(customer)).length === 2,
        { timeoutMsg: "the bank never had the new payee" },
      );
    });
    const added = (await payeesOf(customer)).find((p) => p.id !== old.id)!;
    await expect(bills.payeeRow(added.id)).toBeDisplayed({
      message: "the new payee has a line of its own",
    });
    await step(
      "choose Savings and the new payee, and fill the form",
      async () => {
        await (await scrollTo(bills.from(savings.id), "up")).click();
        await expect(bills.from(savings.id)).toHaveAttribute(
          "selected",
          "true",
          {
            message: "Savings is chosen",
          },
        );
        await choose("the new payee", bills.payee(added.id));
        await (await scrollTo(bills.amount)).setValue("12.34");
        await bills.memo.setValue("Sanity");
        await hideKeyboardIfShown();
      },
    );
    await step("Review shows the amount; Back keeps the form", async () => {
      await (await scrollTo(bills.review)).click();
      await expect(bills.summaryAmount).toHaveText(usd(1234), {
        message: "the check shows the amount",
      });
      await bills.back.click();
      await expect(bills.amount).toHaveText("12.34", {
        message: "the form keeps what was typed",
      });
    });
    await step("Pay shows the receipt, and Done returns", async () => {
      await (await scrollTo(bills.review)).click();
      await bills.confirm.click();
      await expect(bills.receiptAmount).toHaveText(usd(1234), {
        message: "the receipt shows the amount",
      });
      await bills.done.click();
      await isOpen("Pay a bill", bills);
    });
    await step("Delete asks first: Keep keeps the payee", async () => {
      await (await scrollTo(bills.deletePayee(added.id))).click();
      await alertDialog.no.click();
      await expect(bills.payeeRow(added.id)).toBeDisplayed({
        message: "the payee is still there",
      });
    });
    await step("Delete takes the payee off", async () => {
      await bills.deletePayee(added.id).click();
      await alertDialog.yes.click();
      await bills.payeeRow(added.id).waitForExist({
        reverse: true,
        timeoutMsg: "the payee stayed after Delete",
      });
      expect((await payeesOf(customer)).map((p) => p.id)).toEqual([old.id]);
    });
  });

  it("Schedule a payment: the choices, Schedule it, and Cancel", async () => {
    expected(
      "Savings, the second payee and Weekly can be chosen; Schedule it returns to Pay a bill with the payment on its list; Cancel ends it at the bank",
    );
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const [, savings] = (await accountsOf(customer)).accounts;
    await addPayee(customer, "City Water");
    const second = await addPayee(customer, "City Power");
    await signInOnPhone(customer, uniqueRunKey("mobile-sanity-schedule"));
    await tabs.pay.click();
    await pay.bills.click();
    await isOpen("Pay a bill", bills);
    await (await scrollTo(bills.schedule)).click();
    await isOpen("Schedule a payment", schedule);

    await step("fill the form and schedule it", async () => {
      await choose("Savings", schedule.from(savings.id));
      await choose("the second payee", schedule.payee(second.id));
      await (await scrollTo(schedule.amount)).setValue("5");
      await hideKeyboardIfShown();
      await choose("Weekly", schedule.repeat("weekly"));
      await (await scrollTo(schedule.submit)).click();
      await isOpen("Pay a bill", bills);
    });
    const [planned] = await scheduledOf(customer);
    fact("scheduled", planned);
    expect(planned.repeat).toBe("weekly");
    await step("Cancel ends it", async () => {
      await expect(bills.scheduledRow(planned.id)).toBeDisplayed({
        message: "the payment is on the list",
      });
      await bills.cancelScheduled(planned.id).click();
      await bills.cancelScheduled(planned.id).waitForExist({
        reverse: true,
        timeoutMsg: "Cancel stayed on a payment that was cancelled",
      });
      expect((await scheduledOf(customer))[0].status).not.toBe("active");
    });
  });

  it("Money requests: Decline, Ask, and Cancel", async () => {
    expected(
      "Decline answers the request that came; Ask sends one into Savings and says so; Cancel takes it back",
    );
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const other = await step("sign up somebody to ask", () =>
      signUpCustomer("Sanity Asker"),
    );
    const [checking, savings] = (await accountsOf(customer)).accounts;
    const [theirs] = (await accountsOf(other)).accounts;
    const came = await askForMoney(other, checking.number, 700);
    await signInOnPhone(customer, uniqueRunKey("mobile-sanity-requests"));
    await tabs.pay.click();
    await pay.requests.click();
    await isOpen("Money requests", requests);

    await step("Decline the request that came", async () => {
      await requests.decline(came.id).click();
      await requests.decline(came.id).waitForExist({
        reverse: true,
        timeoutMsg: "Decline stayed on a request that was declined",
      });
      expect((await requestsOf(customer)).incoming[0].status).toBe("declined");
    });
    await step("ask the other customer for $15.00, into Savings", async () => {
      await choose("Savings", requests.into(savings.id));
      await (await scrollTo(requests.from)).setValue(theirs.number);
      await requests.amount.setValue("15");
      await requests.memo.setValue("Sanity");
      await hideKeyboardIfShown();
      await (await scrollTo(requests.submit)).click();
      await expect(requests.sent).toHaveText(
        `Asked ${theirs.number} for ${usd(1500)}.`,
        { message: "the app says who was asked, and for how much" },
      );
    });
    const [sent] = (await requestsOf(customer)).outgoing;
    await step("Cancel takes it back", async () => {
      await (await scrollTo(requests.cancel(sent.id), "up")).click();
      await requests.cancel(sent.id).waitForExist({
        reverse: true,
        timeoutMsg: "Cancel stayed on a request that was cancelled",
      });
      expect((await requestsOf(customer)).outgoing[0].status).toBe("cancelled");
    });
  });

  it("Pay a request: Cancel, the account, Pay, and Done", async () => {
    expected(
      "Cancel returns and leaves it waiting; Savings can be chosen; Pay shows the amount; Done returns, and the request is paid",
    );
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const [checking, savings] = (await accountsOf(customer)).accounts;
    const came = await step("another customer asks them for $8.00", async () =>
      askForMoney(await signUpCustomer("Sanity Asker"), checking.number, 800),
    );
    await signInOnPhone(customer, uniqueRunKey("mobile-sanity-pay-request"));
    await tabs.pay.click();
    await pay.requests.click();
    await isOpen("Money requests", requests);
    await step("Cancel leaves it waiting", async () => {
      await requests.pay(came.id).click();
      await isOpen("Pay a request", payRequest);
      await payRequest.cancel.click();
      await expect(requests.pay(came.id)).toBeDisplayed({
        message: "the request still waits",
      });
    });
    await step("pay it from Savings", async () => {
      await requests.pay(came.id).click();
      await isOpen("Pay a request", payRequest);
      await choose("Savings", payRequest.from(savings.id));
      await payRequest.confirm.click();
      await expect(payRequest.paidAmount).toHaveText(usd(800), {
        message: "the app shows what was paid",
      });
    });
    await step("Done returns, and the request is paid", async () => {
      await payRequest.done.click();
      await requests.pay(came.id).waitForExist({
        reverse: true,
        timeoutMsg: "Pay stayed on a request that was paid",
      });
      expect((await requestsOf(customer)).incoming[0].status).toBe("paid");
    });
  });
});

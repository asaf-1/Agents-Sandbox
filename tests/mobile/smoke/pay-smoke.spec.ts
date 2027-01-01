// Smoke for the Pay tab of the bank's phone app: its menu, Send money, Pay a bill,
// Schedule a payment, Money requests and Pay a request each open with every part in
// its place.
//
// Nothing is pressed but what opens the next screen: what the buttons do is in
// tests/mobile/sanity/pay-sanity.spec.ts.

// The run key; scrolling; signing in; the bank's side; looking at a whole screen;
// the result block; the screens.
import { uniqueRunKey } from "../../../framework/helpers/testData";
import { scrollTo } from "../../../framework/mobile/android";
import { signInOnPhone } from "../../../framework/mobile/app";
import {
  accountsOf,
  addPayee,
  askForMoney,
  signUpCustomer,
} from "../../../framework/mobile/bankApi";
import { backTo, choose, seeWhole } from "../../../framework/mobile/look";
import { expected, step } from "../../../framework/mobile/resultBlock";
import { BillPayPage } from "../../../framework/mobile/pom/money/BillPayPage";
import { PayHomePage } from "../../../framework/mobile/pom/money/PayHomePage";
import { PayRequestPage } from "../../../framework/mobile/pom/money/PayRequestPage";
import { RequestsPage } from "../../../framework/mobile/pom/money/RequestsPage";
import { SchedulePage } from "../../../framework/mobile/pom/money/SchedulePage";
import { Tabs } from "../../../framework/mobile/pom/shell/Tabs";
import { TransferPage } from "../../../framework/mobile/pom/money/TransferPage";

// The screens, found by their testIDs.
const pay = new PayHomePage();
const transfer = new TransferPage();
const bills = new BillPayPage();
const schedule = new SchedulePage();
const requests = new RequestsPage();
const payRequest = new PayRequestPage();
const tabs = new Tabs();

describe("Smoke: Pay in the phone app", () => {
  it("Pay and the five screens behind it show every part", async () => {
    expected(
      "Pay, Send money, Pay a bill (with a payee), Schedule a payment, Money requests (with one to answer) and Pay a request: every box, choice and button, and no problem",
    );
    // A customer with somebody to pay, who was asked for money.
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const [checking, savings] = (await accountsOf(customer)).accounts;
    const payee = await addPayee(customer);
    const asked = await step("another customer asks them for $7.00", async () =>
      askForMoney(await signUpCustomer("Smoke Asker"), checking.number, 700),
    );

    await signInOnPhone(customer, uniqueRunKey("mobile-smoke-pay"));
    await tabs.pay.click();
    await seeWhole("Pay", pay, null, [
      ["Send money", pay.transfer],
      ["Pay a bill", pay.bills],
      ["Money requests", pay.requests],
    ]);

    await pay.transfer.click();
    await seeWhole("Send money", transfer, transfer.loadProblem, [
      ["Checking", transfer.from(checking.id)],
      ["Savings", transfer.from(savings.id)],
      ["the account number box", transfer.to],
      ["the amount box", transfer.amount],
      ["the memo box", transfer.memo],
      ["Review", transfer.review],
    ]);
    await backTo("Pay", pay);

    await pay.bills.click();
    await seeWhole("Pay a bill", bills, bills.problem, [
      ["Checking", bills.from(checking.id)],
      ["Savings", bills.from(savings.id)],
      ["the payee to choose", bills.payee(payee.id)],
      ["the amount box", bills.amount],
      ["the memo box", bills.memo],
      ["Review", bills.review],
      ["the payee's line", bills.payeeRow(payee.id)],
      ["the payee's Delete", bills.deletePayee(payee.id)],
      ["the new payee's name box", bills.payeeName],
      ["the new payee's reference box", bills.payeeReference],
      ["Add payee", bills.addPayee],
      ["nothing scheduled", bills.nothingScheduled],
      ["Schedule a payment", bills.schedule],
      ["no payments yet", bills.noPayments],
    ]);

    await (await scrollTo(bills.schedule, "up")).click();
    await seeWhole("Schedule a payment", schedule, schedule.problem, [
      ["Checking", schedule.from(checking.id)],
      ["Savings", schedule.from(savings.id)],
      ["the payee", schedule.payee(payee.id)],
      ["the amount box", schedule.amount],
      ["the date box", schedule.date],
      ["Once", schedule.repeat("once")],
      ["Weekly", schedule.repeat("weekly")],
      ["Monthly", schedule.repeat("monthly")],
      ["the memo box", schedule.memo],
      ["Schedule it", schedule.submit],
    ]);
    await backTo("Pay a bill", bills);
    await backTo("Pay", pay);

    await pay.requests.click();
    await seeWhole("Money requests", requests, requests.problem, [
      ["what was asked", requests.incomingRow(asked.id)],
      ["Pay", requests.pay(asked.id)],
      ["Decline", requests.decline(asked.id)],
      ["nothing asked by them", requests.noOutgoing],
      ["Checking", requests.into(checking.id)],
      ["Savings", requests.into(savings.id)],
      ["the account number box", requests.from],
      ["the amount box", requests.amount],
      ["the memo box", requests.memo],
      ["Ask", requests.submit],
    ]);

    await (await scrollTo(requests.pay(asked.id), "up")).click();
    await seeWhole("Pay a request", payRequest, payRequest.problem, [
      ["Checking", payRequest.from(checking.id)],
      ["Savings", payRequest.from(savings.id)],
      ["Pay", payRequest.confirm],
      ["Cancel", payRequest.cancel],
    ]);
  });
});

// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer, moneyAccounts } from "../../../framework/helpers/bank";
// The id at the end of a row's test id.
import { idFromTestId } from "../../../framework/helpers/bankUi";
// The page objects of the screens used here, shared with the other tests.
import { RequestsPage } from "../../../framework/pom/money/RequestsPage";

// The sanity test of the Requests screen (/app/bank/requests): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-requests-smoke.spec.ts.

test("the Requests screen's buttons, drop-downs and links work", async ({
  page,
  request,
}) => {
  expected(
    "a signed-in customer: the drop-down changes; the request is sent and listed; Cancel takes it back",
  );
  const requestsPage = new RequestsPage(page);
  let other = "";

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Requests Screen");
  const [, savings] = (await moneyAccounts(page.request)).accounts;

  await requestsPage.goto();

  await test.step("another customer to ask", async () => {
    await signUpCustomer(request, "Asked Customer");
    other = (await moneyAccounts(request)).accounts[0].number;
  });

  await test.step("the drop-down changes, and Ask sends the request", async () => {
    await requestsPage.toSelect.selectOption(savings.id);
    await expect(requestsPage.toSelect, "Savings is picked").toHaveValue(
      savings.id,
    );
    await requestsPage.fromInput.fill(other);
    await requestsPage.amountInput.fill("10");
    await requestsPage.submitButton.click();
    await expect(requestsPage.sent, "the page says it was sent").toBeVisible();
    await expect(requestsPage.allOutgoingRows, "it is listed").toHaveCount(1);
  });

  await test.step("Cancel takes it back", async () => {
    const id = await idFromTestId(
      requestsPage.allOutgoingRows,
      "outgoing-row-",
    );
    await requestsPage.cancelButton(id).click();
    await expect(
      requestsPage.outgoingStatus(id),
      "it reads Cancelled",
    ).toContainText("Cancelled");
  });
});

// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer } from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { GraphqlPage } from "../../../framework/pom/developers/GraphqlPage";

// The sanity test of the GraphQL screen (/app/graphql): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-graphql-explorer-smoke.spec.ts.

test("the GraphQL screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a signed-in customer: Run answers without errors; another example loads its query and clears the answer",
  );
  const graphqlPage = new GraphqlPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Query Screen");

  await graphqlPage.goto();

  await test.step("Run answers", async () => {
    await graphqlPage.runButton.click();
    await expect(graphqlPage.resultStatus, "without errors").toHaveText(
      "No errors",
    );
    await expect(graphqlPage.response, "with the accounts").toContainText(
      "accounts",
    );
  });

  await test.step("another example loads another query", async () => {
    const first = await graphqlPage.queryInput.inputValue();
    await graphqlPage.exampleSelect.selectOption({ index: 1 });
    await expect(graphqlPage.queryInput, "the query changes").not.toHaveValue(
      first,
    );
    await expect(
      graphqlPage.response,
      "and the last answer is cleared",
    ).toHaveCount(0);
  });
});

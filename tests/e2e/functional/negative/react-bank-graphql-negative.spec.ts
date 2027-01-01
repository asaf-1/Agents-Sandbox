// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: accounts and sign up.
import { signUpCustomer } from "../../../../framework/helpers/bank";
import { GraphqlPage } from "../../../../framework/pom/developers/GraphqlPage";

// The refusals of react-bank-graphql.spec.ts: one type of test per file.

// The GraphQL explorer at /app/graphql (phase 2d): write a query, run it, read
// the answer, and browse the schema the server reports.

test.describe("Sandbox Bank GraphQL explorer", () => {
  // Variables that aren't JSON are caught on the page, and nothing is sent.
  test("variables that aren't JSON are caught before anything is sent", async ({
    page,
  }) => {
    expected(
      "'The variables aren't valid JSON.'; no answer shown; 0 queries sent (apart from the schema lookup)",
    );
    const graphqlPage = new GraphqlPage(page);
    await signUpCustomer(page.request, "Broken Variables Customer");
    await graphqlPage.goto();

    // The schema panel introspects on its own; only a real query counts here.
    await expect(graphqlPage.schema).toBeVisible();
    let sent = 0;
    await page.route("**/api/bank/graphql**", async (route) => {
      const body = route.request().postDataJSON() as { query?: string };
      if (!body?.query?.includes("__schema")) {
        sent += 1;
      }
      await route.continue();
    });
    // Broken variables, then Run.
    await graphqlPage.variablesInput.fill("{ not json");
    await graphqlPage.runButton.click();

    await expect(graphqlPage.variablesError).toHaveText(
      "The variables aren't valid JSON.",
    );
    await expect(graphqlPage.response).toHaveCount(0);
    fact("sent", sent);
    expect(sent).toBe(0);
  });

  // An error from the server is shown on the page.
  test("an error from the server is shown, not hidden", async ({ page }) => {
    expected("'1 error' and NOT_SIGNED_IN in the answer");
    const graphqlPage = new GraphqlPage(page);
    await graphqlPage.goto();
    // Nobody is signed in, so the query is refused.
    await graphqlPage.runButton.click();

    await expect(graphqlPage.resultStatus).toHaveText("1 error");
    await expect(graphqlPage.response).toContainText("NOT_SIGNED_IN");
  });
});

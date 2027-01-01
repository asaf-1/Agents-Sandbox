// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: accounts and sign up.
import {
  moneyAccounts,
  signUpCustomer,
} from "../../../../framework/helpers/bank";
// A sidebar link, with its group opened first if it is shut.
import { navLink } from "../../../../framework/helpers/nav";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../../framework/pom/shell/AppShell";
import { GraphqlPage } from "../../../../framework/pom/developers/GraphqlPage";
// The bank's API, every call in one place.
import { BankApi } from "../../../../framework/api/BankApi";

// The GraphQL explorer at /app/graphql (phase 2d): write a query, run it, read
// the answer, and browse the schema the server reports.

test.describe("Sandbox Bank GraphQL explorer", () => {
  // The explorer opens with an accounts query, and running it shows the
  // customer's account with no errors.
  test("runs the first example and shows the answer", async ({ page }) => {
    expected(
      "heading GraphQL; the query mentions accounts; Run shows 'No errors' and the Checking number",
    );
    const appShell = new AppShell(page);
    const graphqlPage = new GraphqlPage(page);
    // A new customer on the explorer.
    await signUpCustomer(page.request, "Explorer Customer");
    const [checking] = (await moneyAccounts(page.request)).accounts;
    fact("checking", checking.number);

    await graphqlPage.goto();
    await expect(appShell.heading).toHaveText("GraphQL");
    await expect(graphqlPage.queryInput).toContainText("accounts");

    // Run it.
    await graphqlPage.runButton.click();
    await expect(graphqlPage.response).toBeVisible();
    await expect(graphqlPage.resultStatus).toHaveText("No errors");
    await expect(graphqlPage.response).toContainText(checking.number);
  });

  // Choosing an example fills in its query and its variables.
  test("picking an example loads its query and variables", async ({ page }) => {
    expected(
      "the history example loads 'query History($id: ID!)' with a placeholder id; the loan example loads loanQuote with no variables",
    );
    const graphqlPage = new GraphqlPage(page);
    await signUpCustomer(page.request, "Picking Customer");
    await graphqlPage.goto();

    // The history example.
    await graphqlPage.exampleSelect.selectOption(
      "One account with its history",
    );
    await expect(graphqlPage.queryInput).toContainText(
      "query History($id: ID!)",
    );
    await expect(graphqlPage.variablesInput).toHaveValue(
      /paste-an-account-id-here/,
    );

    // The loan quote example.
    await graphqlPage.exampleSelect.selectOption("A loan quote");
    await expect(graphqlPage.queryInput).toContainText("loanQuote");
    await expect(graphqlPage.variablesInput).toHaveValue("");
  });

  // The history example runs with the customer's own account id as its variable.
  test("a query with variables runs against the signed-in customer", async ({
    page,
  }) => {
    expected("'No errors' and the Checking number in the answer");
    const graphqlPage = new GraphqlPage(page);
    // A new customer picks the history example and pastes in their account id.
    await signUpCustomer(page.request, "Variable Customer");
    const [checking] = (await moneyAccounts(page.request)).accounts;
    fact("checking", checking.id);

    await graphqlPage.goto();
    await graphqlPage.exampleSelect.selectOption(
      "One account with its history",
    );
    await graphqlPage.variablesInput.fill(`{ "id": "${checking.id}" }`);
    await graphqlPage.runButton.click();

    await expect(graphqlPage.resultStatus).toHaveText("No errors");
    await expect(graphqlPage.response).toContainText(checking.number);
  });

  // The cards example and the paged history example both run.
  test("the newer examples run: cards with their charges, and history a page at a time", async ({
    page,
  }) => {
    expected(
      "the cards example shows the card's last4 with no errors; the paged history example runs with no errors and an endCursor",
    );
    const bankApi = new BankApi(page.request);
    const graphqlPage = new GraphqlPage(page);
    // A new customer with a card.
    await signUpCustomer(page.request, "Newer Examples Customer");
    const [checking] = (await moneyAccounts(page.request)).accounts;
    const made = await bankApi.cards.createCard({
      data: { accountId: checking.id },
    });
    const { card } = await made.json();
    fact("cardId", card.id);

    // Cards and their charges.
    await graphqlPage.goto();
    await graphqlPage.exampleSelect.selectOption("Cards and their charges");
    await graphqlPage.runButton.click();
    await expect(graphqlPage.resultStatus).toHaveText("No errors");
    await expect(graphqlPage.response).toContainText(card.last4);

    // History, five rows at a time, from the start.
    await graphqlPage.exampleSelect.selectOption("History, a page at a time");
    await expect(graphqlPage.queryInput).toContainText(
      "history(first: 5, after: $after)",
    );
    await graphqlPage.variablesInput.fill(
      `{ "id": "${checking.id}", "after": null }`,
    );
    await graphqlPage.runButton.click();
    await expect(graphqlPage.resultStatus).toHaveText("No errors");
    await expect(graphqlPage.response).toContainText("endCursor");
  });

  // The schema panel shows the server's real types and fields.
  test("the schema panel lists the real Query and Mutation fields", async ({
    page,
  }) => {
    expected(
      "Query has accounts and loanQuote; Mutation has transfer; MoneyAccount has balanceCents: Cents!",
    );
    const graphqlPage = new GraphqlPage(page);
    await graphqlPage.goto();
    const schema = graphqlPage.schema;
    await expect(schema).toBeVisible();

    const query = graphqlPage.type("Query");
    await expect(query).toContainText("accounts: [MoneyAccount!]!");
    await expect(query).toContainText("loanQuote(amountCents: Cents!");
    await expect(graphqlPage.type("Mutation")).toContainText("transfer(");
    await expect(graphqlPage.type("MoneyAccount")).toContainText(
      "balanceCents: Cents!",
    );
  });

  // The sidebar links to the REST docs and to the explorer, which links to the docs too.
  test("the Developers group links to the explorer and the REST docs", async ({
    page,
  }) => {
    expected(
      "the API docs link goes to /api/docs; the GraphQL link opens /app/graphql, whose docs link goes to /api/docs",
    );
    const appShell = new AppShell(page);
    const graphqlPage = new GraphqlPage(page);
    await page.goto("/app");
    await expect(appShell.apiDocsLink).toHaveAttribute("href", "/api/docs");

    await (await navLink(page, "nav-link-graphql")).click();
    await expect(page).toHaveURL(/\/app\/graphql$/);
    await expect(graphqlPage.root).toBeVisible();
    await expect(graphqlPage.docsLink).toHaveAttribute("href", "/api/docs");
  });
});

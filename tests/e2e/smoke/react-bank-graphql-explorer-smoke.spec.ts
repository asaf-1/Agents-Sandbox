// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer } from "../../../framework/helpers/bank";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { GraphqlPage } from "../../../framework/pom/developers/GraphqlPage";

// The smoke test of the GraphQL screen (/app/graphql): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-graphql-explorer-sanity.spec.ts.

test("the GraphQL screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'GraphQL', the menu, and 9 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const graphqlPage = new GraphqlPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Query Screen");

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await graphqlPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "GraphQL",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(graphqlPage.note, "who it runs as").toBeVisible();
    await expect(graphqlPage.docsLink, "the API docs").toBeVisible();
    await expect(graphqlPage.form, "the form").toBeVisible();
    await expect(graphqlPage.exampleSelect, "the examples").toBeVisible();
    await expect(graphqlPage.queryInput, "the query").toBeVisible();
    await expect(graphqlPage.variablesInput, "the variables").toBeVisible();
    await expect(graphqlPage.runButton, "Run query").toBeVisible();
    await expect(graphqlPage.schema, "the schema").toBeVisible();
    await expect(
      graphqlPage.type("Query"),
      "the schema's Query type",
    ).toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});

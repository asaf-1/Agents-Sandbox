// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// Sign-up through the form.
import { signUpWithForm } from "../../../../framework/helpers/bankUi";
// The page objects of the screens used here, shared with the other tests.
import { DeveloperPage } from "../../../../framework/pom/developers/DeveloperPage";
import { GraphqlPage } from "../../../../framework/pom/developers/GraphqlPage";

// The unhappy side of react-bank-developer-flow.spec.ts, used only through the
// page: the GraphQL explorer names what is wrong with a query, and a key with
// no real name is never made. Screens: GraphQL, Developer.

test.describe(
  "Developer screens, refused (UI only)",
  { tag: "@ui-only" },
  () => {
    // A query that can't be read, a field nobody has, variables that aren't JSON.
    test("the explorer names a broken query, an unknown field, and variables that aren't JSON", async ({
      page,
    }) => {
      expected(
        "an unclosed query: '1 error' with 'Syntax Error'; an unknown field: '1 error' naming it; bad variables: 'The variables aren't valid JSON.'",
      );
      const graphqlPage = new GraphqlPage(page);

      await test.step("sign up with the form and open the explorer", async () => {
        await signUpWithForm(page, "Typing Developer");
        await graphqlPage.goto();
      });

      // The query typed, and what the answer must name.
      const refused: [string, string][] = [
        ["{ accounts { id ", "Syntax Error"],
        ["{ noSuchField }", "noSuchField"],
      ];
      for (const [query, named] of refused) {
        await test.step(`run ${query.trim()}`, async () => {
          await graphqlPage.queryInput.fill(query);
          await graphqlPage.runButton.click();
          await expect(
            graphqlPage.response,
            `the answer names ${named}`,
          ).toContainText(named);
          await expect(
            graphqlPage.resultStatus,
            "and counts one error",
          ).toHaveText("1 error");
        });
      }

      await test.step("run with variables that aren't JSON", async () => {
        await graphqlPage.variablesInput.fill("{ not json");
        await graphqlPage.runButton.click();
        await expect(
          graphqlPage.variablesError,
          "the page says so under the box",
        ).toHaveText("The variables aren't valid JSON.");
      });
    });

    // No name, and a name of one letter.
    test("an API key without a real name is never made", async ({ page }) => {
      expected(
        "an empty name and a one-letter name both say 'Name the key in 2 to 60 characters.'; no token is shown and the list stays empty",
      );
      const developerPage = new DeveloperPage(page);

      await test.step("sign up with the form and open Developer", async () => {
        await signUpWithForm(page, "Nameless Key Maker");
        await developerPage.goto();
      });

      for (const name of ["", "A"]) {
        await test.step(`try to make a key named "${name}"`, async () => {
          await developerPage.nameInput.fill(name);
          await developerPage.createButton.click();
          await expect(
            developerPage.error,
            "the form asks for a longer name",
          ).toHaveText("Name the key in 2 to 60 characters.");
          await expect(developerPage.token, "no token is shown").toHaveCount(0);
        });
      }

      await test.step("after a reload there are still no keys", async () => {
        await page.reload();
        await expect(developerPage.empty, "the list is empty").toBeVisible();
      });
    });
  },
);

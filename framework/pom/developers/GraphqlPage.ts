// The GraphQL explorer (/app/graphql).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class GraphqlPage {
  readonly page: Page;

  // More of it.
  readonly schemaLoading: Locator;
  readonly schemaError: Locator;
  readonly schema: Locator;

  // The screen.
  readonly root: Locator;

  // More of it.
  readonly docsLink: Locator;

  // Who the query runs as.
  readonly note: Locator;

  // The form.
  readonly form: Locator;

  // Start from an example.
  readonly exampleSelect: Locator;

  // The query.
  readonly queryInput: Locator;

  // The variables, with any problem in them.
  readonly variablesInput: Locator;
  readonly variablesError: Locator;
  readonly runButton: Locator;

  // The call itself failed.
  readonly runError: Locator;

  // The answer, with how many errors it holds.
  readonly resultStatus: Locator;

  // The box scrolls, so it takes focus.
  readonly response: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.schemaLoading = page.getByTestId("graphql-schema-loading");
    this.schemaError = page.getByTestId("graphql-schema-error");
    this.schema = page.getByTestId("graphql-schema");
    this.root = page.getByTestId("graphql-page");
    this.docsLink = page.getByTestId("graphql-docs-link");
    this.note = page.getByTestId("graphql-note");
    this.form = page.getByTestId("graphql-form");
    this.exampleSelect = page.getByTestId("graphql-example");
    this.queryInput = page.getByTestId("graphql-query");
    this.variablesInput = page.getByTestId("graphql-variables");
    this.variablesError = page.getByTestId("graphql-variables-error");
    this.runButton = page.getByTestId("graphql-run");
    this.runError = page.getByTestId("graphql-run-error");
    this.resultStatus = page.getByTestId("graphql-result-status");
    this.response = page.getByTestId("graphql-response");
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/graphql${query}`);
  }

  // One part, by its id.
  type(name: string): Locator {
    return this.page.getByTestId(`graphql-type-${name}`);
  }
}

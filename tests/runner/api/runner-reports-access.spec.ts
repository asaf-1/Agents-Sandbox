// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The runner's API.
import { RunnerApi } from "../../../framework/runner/RunnerApi";
// A signed-out start.
import { SIGNED_OUT } from "../../../framework/helpers/runner";

// Reports and their downloads name the project's tests and its people, so only
// somebody who is signed in may read them.

test.describe("Who may read the reports", () => {
  // Signed out, the reports API and its download are refused; signed in, they work.
  test("is refused without signing in", async ({ request, browser }) => {
    expected(
      "signed out: /api/reports 401, the CSV download 401; signed in: 200",
    );
    // A context with no cookies at all.
    const context = await browser.newContext({
      storageState: SIGNED_OUT,
    });
    const visitor = new RunnerApi(context.request);
    const anonymous = await visitor.getReport();
    expect(anonymous.status()).toBe(401);
    const download = await visitor.downloadReport({ query: "?format=csv" });
    expect(download.status()).toBe(401);
    await context.close();

    // The signed-in `request` fixture.
    expect((await new RunnerApi(request).getReport()).status()).toBe(200);
  });
});

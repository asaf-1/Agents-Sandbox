// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test as base,
} from "../../../framework/fixtures/resultBlock";
// A signed-out start.
import { SIGNED_OUT } from "../../../framework/helpers/runner";
// A runner of the test's own, and its owner.
import {
  ownRunner,
  signInOwner,
  type OwnRunner,
} from "../../../framework/runner/ownRunner";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { RunnerShell } from "../../../framework/runner/pom/shell/RunnerShell";
import { TriagePage } from "../../../framework/runner/pom/TriagePage";

// The smoke test of the runner's Triage screen (#/triage): it renders, every part
// is in its place, and nothing goes wrong on the way. Nothing is pressed here; that
// is runner-triage-sanity.spec.ts.

// The test has a runner of its own: this screen reads only the 20 latest runs,
// so runs that other tests start would push the starter ones out.
const test = base.extend<OwnRunner>(ownRunner);
test.use({ storageState: SIGNED_OUT });
test.beforeEach(async ({ page }) => signInOwner(page.request));

test("the Triage screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "an administrator: the heading, the tabs, two downloads, four filters, the kinds of failure, and the three lists filled in; no error in the page, the console or the network",
  );
  const shell = new RunnerShell(page);
  const triagePage = new TriagePage(page);

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the tabs", async () => {
    await triagePage.goto();
    await expect(triagePage.heading, "the heading names it").toHaveText(
      "Triage",
    );
    await expect(shell.tabs, "the tabs are there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(
      triagePage.failingTests.first(),
      "the tests that fail most",
    ).toBeVisible({ timeout: 20_000 });
    await expect(triagePage.failingCount, "how many").toHaveText(
      /^\d+ tests?$/,
    );
    await expect(
      triagePage.flakyTests.first(),
      "the flaky tests",
    ).toBeVisible();
    await expect(triagePage.flakyCount, "how many").toHaveText(/^\d+ tests?$/);
    await expect(
      triagePage.groups.first(),
      "the same error, grouped",
    ).toBeVisible();
    await expect(triagePage.groupsCount, "how many").toHaveText(
      /^\d+ groups?$/,
    );
    await expect(triagePage.kinds, "the kinds of failure").not.toHaveCount(0);
    await expect(triagePage.htmlLink, "the HTML report").toBeVisible();
    await expect(triagePage.csvLink, "the spreadsheet").toBeVisible();
    await expect(
      triagePage.periodSelect,
      "the period's drop-down",
    ).toBeVisible();
    await expect(triagePage.flowSelect, "the flow's").toBeVisible();
    await expect(triagePage.startedBySelect, "who started it").toBeVisible();
    await expect(triagePage.outcomeSelect, "the outcome's").toBeVisible();
    await expect(triagePage.refreshButton, "Refresh").toBeEnabled();
    await expect(triagePage.error, "no problem shown").toBeEmpty();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});

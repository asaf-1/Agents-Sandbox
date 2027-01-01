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
// The steps these tests share with others.
import { pressRefresh } from "../../../framework/runner/steps";
// The page objects of the screens used here, shared with the other tests.
import { TriagePage } from "../../../framework/runner/pom/TriagePage";

// The sanity test of the runner's Triage (#/triage): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is runner-triage-smoke.spec.ts.

// A runner of the test's own, so nothing pressed here is seen by another test.
const test = base.extend<OwnRunner>(ownRunner);
test.use({ storageState: SIGNED_OUT });

test("Triage's downloads, Refresh, drop-downs and lists work", async ({
  page,
}) => {
  expected(
    "the owner: both downloads give a file; Refresh asks again; a failing test opens with its error and the problems it looks like, a flaky one with its error; each of the four drop-downs goes into the download's address",
  );
  const triagePage = new TriagePage(page);

  await signInOwner(page.request);
  await triagePage.goto();
  await expect(
    triagePage.failingTests.first(),
    "the failing tests are listed",
  ).toBeVisible({ timeout: 20_000 });

  await test.step("both downloads give a file", async () => {
    for (const [link, name] of [
      [triagePage.htmlLink, /\.html$/],
      [triagePage.csvLink, /\.csv$/],
    ] as const) {
      const [file] = await Promise.all([
        page.waitForEvent("download"),
        link.click(),
      ]);
      expect(file.suggestedFilename(), "the file's name").toMatch(name);
    }
  });

  await test.step("Refresh asks the runner again", async () => {
    await pressRefresh(page, triagePage.refreshButton, "/api/reports");
  });

  await test.step("a failing and a flaky test open", async () => {
    for (const one of [
      triagePage.failingTests.first(),
      triagePage.flakyTests.first(),
    ]) {
      await triagePage.openerOf(one).click();
      await expect(triagePage.messageOf(one), "its error").toBeVisible();
    }
    await expect(
      triagePage.similarTo(triagePage.failingTests.first()),
      "the problems it looks like",
    ).toBeVisible();
  });

  await test.step("each drop-down goes into the download too", async () => {
    for (const [select, choice, part] of [
      [triagePage.periodSelect, "7d", "window=7d"],
      [triagePage.flowSelect, "group-regression", "flow=group-regression"],
      [triagePage.startedBySelect, "maya", "actor=maya"],
      [triagePage.outcomeSelect, "failed", "outcome=failed"],
    ] as const) {
      await select.selectOption(choice);
      await expect(triagePage.csvLink, `picked: ${choice}`).toHaveAttribute(
        "href",
        new RegExp(part),
      );
      await expect(select, "and it stays picked").toHaveValue(choice);
    }
  });
});

// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test as base,
} from "../../../framework/fixtures/resultBlock";
// The catalog, and a signed-out start.
import {
  SIGNED_OUT,
  countByKind,
  flowById,
} from "../../../framework/helpers/runner";
// A runner of the test's own, and its owner.
import {
  ownRunner,
  signInOwner,
  type OwnRunner,
} from "../../../framework/runner/ownRunner";
// The steps these tests share with others.
import { expectOutcome, pressRefresh } from "../../../framework/runner/steps";
// The page objects of the screens used here, shared with the other tests.
import { RunQuestion } from "../../../framework/runner/pom/shell/RunQuestion";
import { RunPage } from "../../../framework/runner/pom/RunPage";
import { RunViewPage } from "../../../framework/runner/pom/RunViewPage";

// The sanity test of the runner's Run screen (#/run): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is runner-run-smoke.spec.ts.

// A runner of the test's own, so nothing pressed here is seen by another test.
const test = base.extend<OwnRunner>(ownRunner);
test.use({ storageState: SIGNED_OUT });

test("the Run screen's levels, drop-downs, search, options and Run work", async ({
  page,
}) => {
  expected(
    "the owner: Refresh asks again; each level lists its own flows; both drop-downs and the search narrow the list, and Clear filters brings it back; every option shows in the one-line summary, and Reset puts it back; Run asks first, then starts and passes",
  );
  const question = new RunQuestion(page);
  const runPage = new RunPage(page);
  const runViewPage = new RunViewPage(page);

  await signInOwner(page.request);
  await runPage.goto();
  await expect(runPage.rows.first(), "the list is there").toBeVisible();

  await test.step("Refresh asks the runner again", async () => {
    await pressRefresh(page, runPage.refreshButton, "/api/flows");
  });

  await test.step("each level lists its own flows", async () => {
    for (const [level, words] of [
      ["suite", "checks"],
      ["group", "suites"],
      ["spec", "pages"],
    ] as const) {
      await runPage.levelButton(level).click();
      await expect(
        runPage.levelButton(level),
        `${words} is pressed`,
      ).toHaveAttribute("aria-pressed", "true");
      await expect(runPage.count, `all the ${words}`).toHaveText(
        `${countByKind(level)} ${words}`,
      );
    }
  });

  await test.step("the drop-downs and the search narrow the list", async () => {
    const all = `of ${countByKind("spec")} pages`;
    await runPage.typeSelect.selectOption("topic:backoffice");
    await expect(runPage.count, "only back-office pages").toContainText(all);
    await runPage.headingSelect.selectOption("bank-screens");
    await expect(runPage.headings, "one heading is left").toHaveCount(1);
    await runPage.search.fill("zzz");
    await expect(runPage.nothingMatches, "it says so").toBeVisible();
    await runPage.clearFiltersButton.click();
    await expect(runPage.count, "every page is back").toHaveText(
      `${countByKind("spec")} pages`,
    );
  });

  await test.step("the options show in one line, and Reset puts them back", async () => {
    await runPage.optionsToggle.click();
    await runPage.browser.selectOption("firefox");
    await runPage.shards.selectOption("2");
    await runPage.retries.selectOption("1");
    await runPage.workers.selectOption("4");
    await expect(
      runPage.optionsSummary,
      "the browser, the machines, the retries",
    ).toHaveText(/^Firefox · .+ · 2 shards · 1 retry$/);
    await runPage.targetUrl.fill("https://example.com");
    await runPage.reason.fill("five!");
    await expect(runPage.reasonCount, "five letters").toHaveText("5");
    await expect(runPage.optionsSummary, "the address").toContainText(
      "https://example.com",
    );

    await runPage.resetButton.click();
    await expect(runPage.optionsSummary, "as it was").toHaveText(
      /^Chromium · .+ · auto shards$/,
    );
    await expect(runPage.workers, "two workers again").toHaveValue("2");
    await expect(runPage.targetUrl, "no address").toHaveValue("");
    await expect(runPage.reasonCount, "no reason").toHaveText("0");
  });

  await test.step("Run asks first; Not now starts nothing, Start run does", async () => {
    await runPage.levelButton("group").click();
    await runPage.runButton("group-smoke").click();
    await expect(question.title, "the question names the suite").toHaveText(
      `Run ${flowById("group-smoke").label}?`,
    );
    await question.notNowButton.click();
    await expect(question.root, "Not now closes it").toBeHidden();

    await runPage.runButton("group-smoke").click();
    await question.reason.fill("sanity: run");
    await question.startButton.click();
    await expect(
      runViewPage.facts,
      "the run's page, with the reason",
    ).toContainText("sanity: run");
    await expectOutcome(page, "Passed");
  });
});

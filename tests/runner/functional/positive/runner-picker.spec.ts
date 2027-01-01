// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The catalog, how many flows of a kind it has, one flow of the catalog and
// the suites.
import {
  catalog,
  countByKind,
  flowById,
  groups,
} from "../../../../framework/helpers/runner";
// The steps these tests share with others.
import { openRunTab } from "../../../../framework/runner/steps";
// The page objects of the screens used here, shared with the other tests.
import { RunPage } from "../../../../framework/runner/pom/RunPage";

// Picking what to run: three levels, plain names, a sentence per flow, how it
// went last time, and a search that says where else to look.

test.describe("The picker", () => {
  // The picker's three levels show the same counts as the committed catalog.
  test("offers three levels with the catalog's own counts", async ({
    page,
  }) => {
    expected(
      "the group, spec and suite counts equal the catalog's; 'N suites'; the group level pressed",
    );
    const runPage = new RunPage(page);

    await openRunTab(page);

    // Each level's count, from the catalog.
    await expect(runPage.levelCount("group")).toHaveText(
      String(countByKind("group")),
    );
    await expect(runPage.levelCount("spec")).toHaveText(
      String(countByKind("spec")),
    );
    await expect(runPage.levelCount("suite")).toHaveText(
      String(countByKind("suite")),
    );
    await expect(runPage.count).toHaveText(`${countByKind("group")} suites`);
    // Groups are shown first.
    await expect(runPage.levelButton("group")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  // Every group card shows its plain name, its sentence and a time; two show
  // how they went last time.
  test("names every suite in plain words, with what it checks", async ({
    page,
  }) => {
    expected(
      "each group card shows its label, description and a time in minutes; functional shows its test count and Passed; API shows Cancelled",
    );
    const runPage = new RunPage(page);

    await openRunTab(page);

    // Each group's card.
    for (const group of groups()) {
      await expect(runPage.nameOf(group.id)).toHaveText(group.label);
      await expect(runPage.summaryOf(group.id)).toHaveText(group.description);
      await expect(runPage.timeOf(group.id)).toContainText("minute");
    }

    // The seeded history: a suite nothing in this suite touches.
    await expect(runPage.testsOf("group-functional")).toHaveText(
      `${flowById("group-functional").testCount} tests`,
    );
    await expect(runPage.lastRunOf("group-functional")).toContainText("Passed");

    // And one whose last run was cancelled.
    await expect(runPage.lastRunOf("group-api")).toContainText("Cancelled");
  });

  // The Python suites (2026-12-01): in the Functional section, each right
  // after its TypeScript twin, marked with the Python icon, with its count.
  test("shows the Python suites under Functional, after API and End-to-End, with the Python icon", async ({
    page,
  }) => {
    expected(
      "the Functional section lists API then Python API, and End-to-End then Python End-to-End; each Python row has the Python icon and the catalog's test count",
    );
    const runPage = new RunPage(page);

    await openRunTab(page);
    // The Functional section of the suites list (the quick-runs strip above
    // it has its own copy).
    const functional = runPage.suitesUnder("functional");

    // The order of the suites in the section.
    const ids = await runPage.idsOf(functional);
    fact("functional suites", ids);
    await test.step("each Python suite sits right after its twin", () => {
      expect(
        ids.indexOf("group-python-api"),
        "Python API comes right after API",
      ).toBe(ids.indexOf("group-api") + 1);
      expect(
        ids.indexOf("group-python-e2e"),
        "Python End-to-End comes right after End-to-End",
      ).toBe(ids.indexOf("group-e2e") + 1);
    });

    // Each Python row: the icon and the count.
    for (const id of ["group-python-api", "group-python-e2e"]) {
      await test.step(`${id} shows the Python icon and its count`, async () => {
        await expect(
          runPage.pythonIconOf(id),
          `${id} is marked with the Python icon`,
        ).toHaveCount(1);
        await expect(
          runPage.testsOf(id),
          `${id} shows the catalog's count`,
        ).toHaveText(`${flowById(id).testCount} tests`);
      });
    }
  });

  // The page level groups specs by area, each with the sentence from its spec.
  test("groups the pages by area, each with a sentence from its spec", async ({
    page,
  }) => {
    expected(
      "'N pages'; the first section is Bank screens; the Cards card shows its catalog summary",
    );
    const runPage = new RunPage(page);

    await openRunTab(page);
    await runPage.levelButton("spec").click();

    // The count and the first area.
    await expect(runPage.count).toHaveText(`${countByKind("spec")} pages`);
    const sections = runPage.headings;
    await expect(sections.first()).toHaveAttribute("data-area", "bank-screens");
    await expect(sections.first()).toContainText("Bank screens");

    // The Cards page's card.
    await expect(runPage.nameOf("spec-app-react-bank-cards")).toHaveText(
      "Cards",
    );
    await expect(runPage.summaryOf("spec-app-react-bank-cards")).toHaveText(
      flowById("spec-app-react-bank-cards").summary as string,
    );
  });

  // The check level names a describe block by its title and says which page it is in.
  test("names a single check by its block, and the page it lives in", async ({
    page,
  }) => {
    expected(
      "the cards spec's describe block is listed by its title, 'In Cards'",
    );
    const runPage = new RunPage(page);

    // The cards spec's describe block, from the catalog.
    const block = catalog().flows.find(
      (flow) =>
        flow.kind === "suite" &&
        flow.path === "tests/e2e/functional/positive/react-bank-cards.spec.ts",
    );
    if (!block) throw new Error("the cards spec has no describe block");
    fact("block", block.id);

    await openRunTab(page);
    await runPage.levelButton("suite").click();

    await expect(runPage.nameOf(block.id)).toHaveText(block.title as string);
    await expect(runPage.summaryOf(block.id)).toContainText("In Cards");
  });

  // Searching narrows the level and, when a level has nothing, says which
  // other level does; Escape clears it.
  test("search narrows a level and points at the others", async ({ page }) => {
    expected(
      "'cards': 0 groups and a pointer to pages; the pages level lists only card rows; Escape restores 'N pages'",
    );
    const runPage = new RunPage(page);

    await openRunTab(page);
    await runPage.search.fill("cards");

    // No suite is about cards, so the level says where to look instead.
    await expect(runPage.levelCount("group")).toHaveText("0");
    await expect(runPage.nothingMatches).toContainText("pages");

    // How many pages matched.
    const pages = Number(await runPage.levelCount("spec").textContent());
    fact("pages", pages);
    expect(pages).toBeGreaterThan(0);

    // On the pages level, every row is about cards.
    await runPage.levelButton("spec").click();
    await expect(runPage.rows).toHaveCount(pages);
    for (const row of await runPage.rows.all()) {
      const text = ((await row.textContent()) || "").toLowerCase();
      const id = (await row.getAttribute("data-flow-id")) || "";
      expect(`${text} ${id}`).toContain("card");
    }

    // Escape clears the search.
    await runPage.search.press("Escape");
    await expect(runPage.count).toHaveText(`${countByKind("spec")} pages`);
  });

  // The options start folded with a one-line summary; changing the browser
  // updates it, and Reset puts it back.
  test("keeps the options folded and sums them up in one line", async ({
    page,
  }) => {
    expected(
      "folded, summary 'Chromium' and 'Pipeline build'; environment pipeline with a hint; Firefox shows in the summary; Reset back to Chromium",
    );
    const runPage = new RunPage(page);

    await openRunTab(page);

    // Folded, with a summary.
    const card = runPage.options;
    await expect(card).not.toHaveAttribute("open", "");
    await expect(runPage.optionsSummary).toContainText("Chromium");
    await expect(runPage.optionsSummary).toContainText("Pipeline build");

    // Unfolded: the environment and its hint.
    await runPage.optionsToggle.click();
    await expect(runPage.environment).toHaveValue("pipeline");
    await expect(runPage.environmentHint).not.toBeEmpty();

    // Firefox, then Reset.
    await runPage.browser.selectOption("firefox");
    await expect(runPage.optionsSummary).toContainText("Firefox");

    await runPage.resetButton.click();
    await expect(runPage.optionsSummary).toContainText("Chromium");
  });
});

// The two dropdowns (2026-12-03, Asaf: "i need filter so i can choose 'back
// office' or 'e2e'", then "another filed that related to the first one sub
// field like 'bank screen' 'bank api'"). The first picks a type or a part of
// the bank, the second one heading of the list, and it offers only the
// headings left after the first. Every count is checked against the catalog
// or the list itself, never a number typed in here.
test.describe("The picker's two dropdowns", () => {
  // UI-only comes from the tests' own @ui-only tag, which discovery copies
  // into the catalog: picking it lists exactly those pages.
  test("on Pages, UI-only lists exactly the pages whose tests are all tagged @ui-only", async ({
    page,
  }) => {
    expected(
      "the first dropdown offers 'UI-only (N)' with N the catalog's ui-only pages; picking it lists exactly them; the counter says 'N of <all> pages'",
    );
    const runPage = new RunPage(page);

    // The pages the catalog tags ui-only.
    const uiOnly = catalog()
      .flows.filter(
        (flow) => flow.kind === "spec" && (flow.tags || []).includes("ui-only"),
      )
      .map((flow) => flow.id)
      .sort();
    fact("ui-only pages in the catalog", uiOnly.length);
    expect(uiOnly.length, "the catalog has UI-only pages").toBeGreaterThan(0);

    await openRunTab(page);
    await runPage.levelButton("spec").click();

    await test.step("the choice shows the catalog's count", async () => {
      await expect(
        runPage.typeChoice("type:ui-only"),
        "UI-only is offered with its count",
      ).toHaveText(`UI-only (${uiOnly.length})`);
    });

    await test.step("picking it lists exactly those pages", async () => {
      await runPage.typeSelect.selectOption("type:ui-only");
      await expect(
        runPage.count,
        "the counter says how many of all the pages",
      ).toHaveText(`${uiOnly.length} of ${countByKind("spec")} pages`);
      expect(
        (await runPage.idsOf()).sort(),
        "the rows are the UI-only pages",
      ).toEqual(uiOnly);
    });
  });

  // The second dropdown follows the first: after Back office, it offers the
  // headings that hold back-office pages, each with its count, and picking
  // one leaves only that heading.
  test("the second dropdown offers only the headings left after the first, and narrows to one", async ({
    page,
  }) => {
    expected(
      "after Back office, the second dropdown lists exactly the headings the list shows, with their counts; Bank screens leaves only that heading's rows",
    );
    const runPage = new RunPage(page);

    await openRunTab(page);
    await runPage.levelButton("spec").click();
    await runPage.typeSelect.selectOption("topic:backoffice");

    // The headings the list shows, with how many rows each has.
    const shown = await runPage.headingsShown();
    fact("headings after Back office", shown);
    expect(shown.length, "Back office has pages").toBeGreaterThan(0);

    await test.step("the second dropdown offers exactly those headings", async () => {
      const offered = await runPage.headingsOffered();
      expect(offered, "one choice per heading, with its count").toEqual(shown);
    });

    await test.step("Bank screens leaves only that heading", async () => {
      const bankScreens = shown.find((entry) =>
        entry.startsWith("bank-screens "),
      );
      expect(bankScreens, "Back office has Bank screens pages").toBeTruthy();
      const count = Number((bankScreens as string).split(" ")[1]);

      await runPage.headingSelect.selectOption("bank-screens");
      await expect(runPage.headings, "one heading is left").toHaveCount(1);
      await expect(runPage.headings, "and it is Bank screens").toHaveAttribute(
        "data-area",
        "bank-screens",
      );
      await expect(
        runPage.count,
        "the counter says how many of all the pages",
      ).toHaveText(`${count} of ${countByKind("spec")} pages`);
    });
  });

  // Suites have no parts of the bank (a suite runs them all): the first
  // dropdown offers types only, and Python lists the Python suites.
  test("on Suites, the first dropdown offers types only, and Python lists the Python suites", async ({
    page,
  }) => {
    expected(
      "no 'Part of the bank' group on Suites; Python lists exactly the catalog's pytest suites; the second dropdown offers the suites' own headings",
    );
    const runPage = new RunPage(page);

    const python = catalog()
      .flows.filter((flow) => flow.kind === "group" && flow.runner === "pytest")
      .map((flow) => flow.id)
      .sort();
    fact("python suites", python);

    await openRunTab(page);

    await test.step("types only, no parts of the bank", async () => {
      await expect(
        runPage.typeChoiceGroup("Type"),
        "the Type group is there",
      ).toHaveCount(1);
      await expect(
        runPage.typeChoiceGroup("Part of the bank"),
        "no Part of the bank group on Suites",
      ).toHaveCount(0);
      await expect(
        runPage.headingChoice("functional"),
        "the second dropdown has the suites' own headings",
      ).toHaveCount(1);
    });

    await test.step("Python lists the Python suites", async () => {
      await runPage.typeSelect.selectOption("type:python");
      expect(
        (await runPage.idsOf()).sort(),
        "the rows are the pytest suites",
      ).toEqual(python);
      await expect(
        runPage.count,
        "the counter says how many of all the suites",
      ).toHaveText(`${python.length} of ${countByKind("group")} suites`);
    });
  });

  // A choice stays between Pages and Single checks, which share their
  // headings, and goes back to All on Suites, where it does not exist.
  test("a part of the bank stays from Pages to Single checks and goes back to All on Suites", async ({
    page,
  }) => {
    expected(
      "Cards stays chosen on Single checks with 'N of <all> checks'; on Suites both dropdowns are back to All and the counter says '<all> suites'",
    );
    const runPage = new RunPage(page);

    await openRunTab(page);
    await runPage.levelButton("spec").click();
    await runPage.typeSelect.selectOption("topic:cards");

    await test.step("Single checks keep Cards", async () => {
      await runPage.levelButton("suite").click();
      await expect(runPage.typeSelect, "Cards is still chosen").toHaveValue(
        "topic:cards",
      );
      const shown = await runPage.rows.count();
      fact("card checks", shown);
      expect(shown, "there are card checks").toBeGreaterThan(0);
      await expect(
        runPage.count,
        "the counter says how many of all the checks",
      ).toHaveText(`${shown} of ${countByKind("suite")} checks`);
    });

    await test.step("Suites go back to All", async () => {
      await runPage.levelButton("group").click();
      await expect(
        runPage.typeSelect,
        "the first dropdown is back to All",
      ).toHaveValue("");
      await expect(
        runPage.headingSelect,
        "the second dropdown is back to All",
      ).toHaveValue("");
      await expect(runPage.count, "every suite shows").toHaveText(
        `${countByKind("group")} suites`,
      );
    });
  });

  // A search on top of a choice can leave nothing: the list says so, the
  // choice stays (showing 0), and Clear filters brings the whole level back.
  test("a search that leaves nothing says so, and Clear filters brings every page back", async ({
    page,
  }) => {
    expected(
      "Infra plus 'cards': 'No pages match “cards” with the filters chosen.', Infra shows (0); Clear filters: '<all> pages', both dropdowns and the search empty",
    );
    const runPage = new RunPage(page);

    await openRunTab(page);
    await runPage.levelButton("spec").click();
    await runPage.typeSelect.selectOption("type:infra");
    await runPage.search.fill("cards");

    await test.step("the list says nothing is left", async () => {
      await expect(
        runPage.nothingMatches,
        "the empty line names the search and the filters",
      ).toContainText("No pages match “cards” with the filters chosen.");
      await expect(
        runPage.typeChoice("type:infra"),
        "the choice stays, showing 0",
      ).toHaveText("Infra (0)");
    });

    await test.step("Clear filters brings every page back", async () => {
      await runPage.clearFiltersButton.click();
      await expect(runPage.count, "every page shows").toHaveText(
        `${countByKind("spec")} pages`,
      );
      await expect(
        runPage.typeSelect,
        "the first dropdown is back to All",
      ).toHaveValue("");
      await expect(
        runPage.headingSelect,
        "the second dropdown is back to All",
      ).toHaveValue("");
      await expect(runPage.search, "the search is empty").toHaveValue("");
    });
  });
});

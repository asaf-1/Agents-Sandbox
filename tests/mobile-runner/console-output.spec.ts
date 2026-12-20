// A run's console output in the test runner's phone app (Part 3 of
// md/plans/runner-app-plan.md): long text, scrolled by hand to its last line,
// jumped through with End, and searched.

// Scrolling; the app on a runner of the test's own; the result block; the
// screens.
import { scrollTo, settled } from "../../framework/mobile/android";
import {
  openRunner,
  pressLine,
  signInToRunner,
} from "../../framework/mobile/runnerApp";
import { expected, fact, step } from "../../framework/mobile/resultBlock";
import {
  LogScreen,
  RunViewScreen,
} from "../../framework/mobile/runnerScreens/RunScreens";
import { RunnerTabs } from "../../framework/mobile/runnerScreens/RunnerTabs";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const log = new LogScreen();
const view = new RunViewScreen();

// Opens a past run from History, then its console output.
async function openOutput(runNumber: number): Promise<void> {
  await step(
    `open run #${runNumber} from History, then its output`,
    async () => {
      await tabs.open("history");
      await pressLine(`run-${runNumber}`);
      await view.resultsDrawn();
      await pressLine("log-open");
      await expect(log.job).toBeDisplayed({
        message: "the console output opens with a job chosen",
      });
    },
  );
}

// The line of the output on the screen that has these words.
const lineWith = (words: string) =>
  $(`android=new UiSelector().textContains(${JSON.stringify(words)})`);

// The last line of what a job printed.
const lastLineOf = (text: string) => text.trimEnd().split("\n").pop()!;

describe("A run's console output in the Test Runner app", () => {
  it("opens on the tests' job and scrolls by hand to its very last line", async () => {
    expected(
      "on a run that passed the tests' own job is shown first, and scrolling down reaches the last line the runner has for it",
    );
    const runner = await openRunner();
    const user = await runner.api.signUp("phone-user");
    const past = await runner.api.pastRun(user, "group-sanity", "passed");
    const jobs = await runner.api.logs(user, past.id);
    const tests = jobs.find((job) => !["Plan", "Report"].includes(job.name))!;
    fact("job", tests.name);
    fact("last line", lastLineOf(tests.text));

    await signInToRunner(user);
    await openOutput(past.runNumber);
    await expect(log.job).toHaveText(tests.name, {
      message: "the tests' job opens first, not Plan or Report",
    });
    await expect(log.lastLine).not.toBeExisting({
      message: "the output starts at its top",
    });
    await step("scroll by hand to the last line", async () => {
      await expect(await scrollTo("log-last-line")).toHaveText(
        lastLineOf(tests.text),
        { trim: false, message: "the last line is the runner's last line" },
      );
    });
  });

  it("opens on the job that failed; End jumps to its last line and a search finds every match", async () => {
    expected(
      "on a failed run the failing job is shown first; End shows its last line; searching 'failed' says 1 of as many as the runner's text has, goes to the first, and the arrow to the second",
    );
    const runner = await openRunner();
    const user = await runner.api.signUp("phone-user");
    const past = await runner.api.pastRun(user, "group-regression", "failed");
    const jobs = await runner.api.logs(user, past.id);
    const broken = jobs.find((job) => job.conclusion === "failure")!;
    const word = "failed";
    const matches = broken.text.toLowerCase().split(word).length - 1;
    // The first two lines that have the word, far apart in the output.
    const [first, second] = broken.text
      .split("\n")
      .filter((line) => line.toLowerCase().includes(word))
      .map((line) => line.trim());
    fact("job", broken.name);
    fact("lines", broken.text.split("\n").length);
    fact(`"${word}"`, `${matches} times: "${first}", "${second}"`);

    await signInToRunner(user);
    await openOutput(past.runNumber);
    await expect(log.job).toHaveText(broken.name, {
      message: "the failing job opens first",
    });
    await step("press End; the last line shows", async () => {
      await log.end.click();
      await expect(log.lastLine).toHaveText(lastLineOf(broken.text), {
        trim: false,
        message: "End goes to the last line of the output",
      });
      await settled("log-last-line");
    });
    await step(`search "${word}"; it goes to the first match`, async () => {
      await log.search.setValue(word);
      await expect(log.found).toHaveText(`1/${matches}`, {
        message: "the search counts every match in the output",
      });
      await expect(log.lastLine).not.toBeExisting({
        message: "the output moves up from its end to the first match",
      });
      await expect(lineWith(first)).toBeDisplayed({
        message: "the first match is on the screen",
      });
    });
    await step("press the arrow; it goes to the second match", async () => {
      await log.next.click();
      await expect(log.found).toHaveText(`2/${matches}`, {
        message: "the arrow counts on to the next match",
      });
      await expect(lineWith(second)).toBeDisplayed({
        message: "the second match is on the screen",
      });
      await expect(lineWith(first)).not.toBeExisting({
        message: "the output moved away from the first match",
      });
    });
  });
});

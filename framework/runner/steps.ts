// The steps more than one of the test runner's own tests take on its pages:
// open a screen and wait for it, start a run, wait for its verdict.

// Playwright's expect, and the types of a request context, a browser, its
// context and a page.
import {
  expect,
  type APIRequestContext,
  type Browser,
  type BrowserContext,
  type Page,
} from "@playwright/test";
// Adds a line to the running test's [RESULT] block.
import { fact } from "../fixtures/resultBlock";
// The kind of session a signed-out browser has.
import type { SIGNED_OUT } from "../helpers/runner";
// The runner's API.
import { RunnerApi } from "./RunnerApi";
// The page objects of the screens used here.
import { RunnerShell } from "./pom/shell/RunnerShell";
import { RunQuestion } from "./pom/shell/RunQuestion";
import { ReportsPage } from "./pom/ReportsPage";
import { RunPage } from "./pom/RunPage";
import { RunViewPage } from "./pom/RunViewPage";
import { SignInPage } from "./pom/SignInPage";

// Opens the runner's main screen.
export async function openRunner(page: Page): Promise<void> {
  const shell = new RunnerShell(page);
  await shell.goto();
  await expect(shell.screen).toBeVisible();
}

// Opens the Run tab and waits for its list of flows.
export async function openRunTab(page: Page): Promise<void> {
  await openRunner(page);
  await new RunnerShell(page).tab("run").click();
  await expect(new RunPage(page).rows.first()).toBeVisible();
}

// Opens the Reports or the Triage tab.
export async function openReportTab(
  page: Page,
  tab: "reports" | "triage",
): Promise<void> {
  await openRunner(page);
  const shell = new RunnerShell(page);
  await shell.tab(tab).click();
  await expect(shell.panel(tab)).toBeVisible();
}

// Waits up to 20 seconds for the report's run count to be filled in.
export async function reportReady(page: Page): Promise<void> {
  await expect(new ReportsPage(page).runs).not.toHaveText("—", {
    timeout: 20_000,
  });
}

// Presses Run on a suite, answers the question, and lands on the run page.
export async function startRun(
  page: Page,
  flowId: string,
  reason: string,
): Promise<void> {
  const question = new RunQuestion(page);
  fact("run", `${flowId}: ${reason}`);
  await openRunTab(page);
  await new RunPage(page).runButton(flowId).click();
  await expect(question.root).toBeVisible();
  await question.reason.fill(reason);
  await question.startButton.click();
  await expect(new RunViewPage(page).root).toBeVisible();
}

// The run id in the address bar of a run's page.
export function runIdIn(page: Page): string {
  const match = /#\/runs\/(\d+)$/.exec(page.url());
  expect(match, `the address names the run: ${page.url()}`).not.toBeNull();
  return (match as RegExpExecArray)[1];
}

// Waits up to 20 seconds for the run page to show an outcome.
export async function expectOutcome(
  page: Page,
  text: RegExp | string,
): Promise<void> {
  await expect(new RunViewPage(page).outcome).toHaveText(text, {
    timeout: 20_000,
  });
}

// Presses a screen's Refresh and waits for the answer it asks the runner for,
// at this address of the API.
export async function pressRefresh(
  page: Page,
  button: ReturnType<Page["locator"]>,
  address: string,
): Promise<void> {
  const [answer] = await Promise.all([
    page.waitForResponse((one) => new URL(one.url()).pathname === address),
    button.click(),
  ]);
  expect(answer.status(), `Refresh asks for ${address}`).toBe(200);
  await expect(button, "Refresh is ready again").toBeEnabled();
}

// A second browser with its own session (signed out, or the plain user), at
// the runner's address.
export async function otherBrowser(
  browser: Browser,
  baseURL: string | undefined,
  storageState: string | typeof SIGNED_OUT,
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL, storageState });
  return { context, page: await context.newPage() };
}

// Fills Create account, as a person does, and sends it.
export async function createAccount(
  page: Page,
  form: { username: string; password: string; invite: string },
): Promise<void> {
  const signInPage = new SignInPage(page);
  await signInPage.fillAccount(form);
  await signInPage.createButton.click();
}

// Opens the Sign in tab, fills it and sends it.
export async function signInAs(
  page: Page,
  username: string,
  password: string,
): Promise<void> {
  const signInPage = new SignInPage(page);
  await signInPage.signInTab.click();
  await signInPage.signIn(username, password);
}

// The page shows this person signed in.
export async function expectSignedIn(
  page: Page,
  username: string,
  why: string,
): Promise<void> {
  await expect(new RunnerShell(page).username, why).toHaveText(username);
}

// One run as the runner lists it.
type ListedRun = { id: number; displayTitle: string; outcome: string };

// The id of the newest run of a flow that ended this way ("passed",
// "failed"...), from the runs the runner lists.
export async function findRun(
  request: APIRequestContext,
  flowId: string,
  outcome: string,
): Promise<string> {
  const answer = await new RunnerApi(request).listRuns({ query: "?limit=50" });
  expect(answer.status(), "the runs are listed").toBe(200);
  const { runs } = (await answer.json()) as { runs: ListedRun[] };
  const found = runs.find(
    (run) =>
      run.displayTitle.startsWith(`${flowId} `) && run.outcome === outcome,
  );
  expect(found, `a run of ${flowId} that ${outcome}`).toBeTruthy();
  return String((found as ListedRun).id);
}

// Starts a run through the API and gives back its id, for a test about what can
// be done with a run that is going.
export async function startRunByApi(
  request: APIRequestContext,
  flowId: string,
  reason: string,
): Promise<string> {
  const answer = await new RunnerApi(request).startRun(flowId, reason);
  expect(answer.status(), "the run is started").toBe(202);
  const { run } = (await answer.json()) as { run: ListedRun | null };
  expect(run, "the start found its run").not.toBeNull();
  const id = String((run as ListedRun).id);
  fact("run", `${id}, ${flowId}: ${reason}`);
  return id;
}

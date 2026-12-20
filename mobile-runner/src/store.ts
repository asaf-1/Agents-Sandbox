// What the app knows right now, in one place every screen reads: who is signed
// in, the list of things to run, the runs, the reports, the choices made. The
// screens draw from it with useRunner(); the functions below change it.
//
// While a run is going the app asks the runner again every 5 seconds, as the
// runner's page does, and stops asking when nothing runs or the app is in the
// background.

// React's way to follow something outside it, and the app going to the
// background.
import { useSyncExternalStore } from "react";
import { AppState } from "react-native";
// The runner's calls.
import * as api from "./api";
import { RunnerError } from "./api";
import { flowIdOf, isActive, OUTCOMES, titleOf } from "./runs";
import type { IconName } from "./icons";
import type { Tone } from "./theme";
import { labelOf } from "./catalog";
import { readSaved, writeSaved } from "./saved";

// --- What is known -----------------------------------------------------------------

export type ThemeChoice = "system" | "light" | "dark";

// The run options, as the form holds them ("" is the pipeline's own choice).
export type Options = {
  environment: string;
  targetUrl: string;
  browser: string;
  shards: string;
  retries: string;
  workers: string;
};
export const FIRST_OPTIONS: Options = {
  environment: "",
  targetUrl: "",
  browser: "chromium",
  shards: "",
  retries: "0",
  workers: "2",
};

// The filters Reports and Triage share.
export type ReportFilters = {
  window: string;
  flow: string;
  actor: string;
  outcome: string;
};

// A short message that comes and goes at the bottom.
export type Toast = { id: number; text: string; icon: IconName; tone: Tone };

export type State = {
  // The two versions once the runner refuses this app as too old; null while it
  // serves it. App.tsx then shows "Update required" and nothing else.
  tooOld: api.AppTooOld | null;
  // undefined while the app asks, null when nobody is signed in.
  session: api.Session | null | undefined;
  // Whether a new account can be made, and how (known before signing in).
  signup: Pick<api.Session, "signupMode" | "signupAvailable" | "signupNote">;
  // Why the sign-in screen is showing, when there is something to say.
  problem: string;
  flows: api.Flow[];
  environments: api.Environment[];
  firstEnvironment: string;
  runs: api.Run[] | null;
  dashboard: api.Dashboard | null;
  report: api.Report | null;
  reportFilters: ReportFilters;
  users: api.Users | null;
  details: Record<number, api.RunDetail>;
  results: Record<number, api.Results>;
  logs: Record<number, api.JobLog[]>;
  // Why something on the open run could not be read.
  runProblem: Record<number, string>;
  theme: ThemeChoice;
  options: Options;
  // The suite or page the "Run this?" sheet is open for.
  asking: api.Flow | null;
  toast: Toast | null;
};

const saved = readSaved();
let state: State = {
  tooOld: null,
  session: undefined,
  signup: { signupMode: "off", signupAvailable: false, signupNote: "" },
  problem: "",
  flows: [],
  environments: [],
  firstEnvironment: "",
  runs: null,
  dashboard: null,
  report: null,
  reportFilters: { window: "14d", flow: "", actor: "", outcome: "" },
  users: null,
  details: {},
  results: {},
  logs: {},
  runProblem: {},
  theme: saved.theme ?? "system",
  options: { ...FIRST_OPTIONS, ...saved.options },
  asking: null,
  toast: null,
};

// Everyone drawing from it, told on every change.
const listeners = new Set<() => void>();
function set(change: Partial<State>): void {
  state = { ...state, ...change };
  listeners.forEach((listener) => listener());
}
export function getState(): State {
  return state;
}

// A screen's piece of it. The screen draws again only when that piece changes.
export function useRunner<T>(pick: (state: State) => T): T {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => pick(state),
  );
}

// --- Messages ------------------------------------------------------------------------

// Shows a message for four seconds.
let toastId = 0;
export function say(text: string, icon: IconName = "check", tone: Tone = "ok") {
  const toast = { id: ++toastId, text, icon, tone };
  set({ toast });
  setTimeout(() => {
    if (state.toast?.id === toast.id) set({ toast: null });
  }, 4000);
}

// The runner refused this app as too old, whatever was asked: "Update required"
// shows, and an open "Run this?" goes with the rest.
api.onAppTooOld((tooOld) => set({ tooOld, asking: null }));
const isTooOld = (error: unknown) =>
  error instanceof RunnerError && error.status === 426;

// What Sign in says when a session ended by itself.
const SESSION_ENDED = "Your session has ended. Sign in again.";

// A call that failed. A session that ended goes back to the sign-in screen;
// "Update required" already says why; anything else is said in the runner's own
// words.
export function wentWrong(error: unknown): void {
  if (isTooOld(error)) return;
  if (error instanceof RunnerError && error.status === 401) {
    if (state.session) signedOut(SESSION_ENDED);
    return;
  }
  say(error instanceof Error ? error.message : String(error), "alert", "bad");
}

// --- Signing in and out -----------------------------------------------------------------

// Forgets everything that belonged to the person who was signed in.
function signedOut(problem = ""): void {
  set({
    session: null,
    problem,
    runs: null,
    dashboard: null,
    report: null,
    reportFilters: { window: "14d", flow: "", actor: "", outcome: "" },
    users: null,
    details: {},
    results: {},
    logs: {},
    runProblem: {},
    asking: null,
  });
}

// Asks who is signed in: on start, after signing in, and for Check again.
export async function loadSession(): Promise<void> {
  try {
    const session = await api.getSession();
    const { signupMode, signupAvailable, signupNote } = session;
    set({ tooOld: null, signup: { signupMode, signupAvailable, signupNote } });
    if (session.authenticated) {
      set({ session, problem: "" });
      await loadAll();
    } else {
      // Somebody was signed in before Update required, and no longer is.
      signedOut(state.session ? SESSION_ENDED : "");
    }
  } catch (error) {
    if (isTooOld(error)) return;
    set({ tooOld: null });
    signedOut(error instanceof Error ? error.message : String(error));
  }
}

// "Check again" on Update required: the same question as on start. Served again,
// the app goes on; still too old, the screen stays; no answer at all, Sign in
// says so.
export const checkAgain = loadSession;

// Signs out. The app forgets the person even when the runner can't be told.
export async function signOut(): Promise<void> {
  try {
    await api.signOut();
  } catch {
    // The session ends by itself on the runner.
  }
  signedOut();
}

// --- Loading ----------------------------------------------------------------------------

export async function loadFlows(): Promise<void> {
  const { flows, environments } = await api.getFlows();
  // An environment chosen before and gone since falls back to the first one.
  const known = environments.entries.some(
    (one) => one.name === state.options.environment,
  );
  set({
    flows,
    environments: environments.entries,
    firstEnvironment: environments.default,
    options: known
      ? state.options
      : { ...state.options, environment: environments.default },
  });
}
export async function loadDashboard(): Promise<void> {
  set({ dashboard: await api.getDashboard() });
}
export async function loadRuns(): Promise<void> {
  const { runs } = await api.getRuns();
  noticeFinished(runs);
  set({ runs });
  keepAsking();
}
export async function loadUsers(): Promise<void> {
  set({ users: await api.getUsers() });
}

// Reports and Triage. Only the newest question's answer is kept, so a slow
// answer to an older filter never replaces it.
let reportTicket = 0;
export async function loadReport(
  change: Partial<ReportFilters> = {},
): Promise<void> {
  const ticket = ++reportTicket;
  const reportFilters = { ...state.reportFilters, ...change };
  set({ reportFilters });
  const report = await api.getReport(reportFilters);
  if (ticket === reportTicket) set({ report });
}

// Everything the tabs need, after signing in.
async function loadAll(): Promise<void> {
  await Promise.all([loadFlows(), loadRuns(), loadDashboard()]).catch(
    wentWrong,
  );
}

// One run: how it stands and, once it is over, its results.
export async function loadRun(id: number): Promise<void> {
  try {
    const detail = await api.getRun(id);
    noticeFinished([detail.run]);
    set({
      details: { ...state.details, [id]: detail },
      // The same run in the list, kept in step.
      runs:
        state.runs?.map((run) => (run.id === id ? detail.run : run)) ?? null,
      runProblem: { ...state.runProblem, [id]: "" },
    });
    if (!isActive(detail.run) && !state.results[id]) {
      const results = await api.getResults(id);
      set({ results: { ...state.results, [id]: results } });
    }
    keepAsking();
  } catch (error) {
    if (error instanceof RunnerError && error.status === 401)
      return wentWrong(error);
    set({
      runProblem: {
        ...state.runProblem,
        [id]: error instanceof Error ? error.message : String(error),
      },
    });
  }
}
export async function loadLogs(id: number): Promise<void> {
  const { jobs } = await api.getLogs(id);
  set({ logs: { ...state.logs, [id]: jobs } });
}

// A run from what is already here: its own page's copy is the freshest.
export function findRun(from: State, id: number): api.Run | undefined {
  return from.details[id]?.run ?? from.runs?.find((run) => run.id === id);
}

// --- While a run is going ---------------------------------------------------------------

// The run whose page is open, and whether its output is.
let watching: { id: number; logs: boolean } | null = null;
export function watch(id: number, logs: boolean): () => void {
  const mine = { id, logs };
  watching = mine;
  return () => {
    if (watching === mine) watching = null;
  };
}

// Asks again in 5 seconds while something runs; one question at a time. Only
// the list and the run whose screen is open count: a run left while it was going
// keeps its old copy in `details`, which would keep the app asking for ever.
const ASK_EVERY_MS = 5000;
let timer: ReturnType<typeof setTimeout> | null = null;
function keepAsking(): void {
  const seen = watching ? findRun(state, watching.id) : undefined;
  const going = state.runs?.some(isActive) || (!!seen && isActive(seen));
  if (timer || !going || !state.session || state.tooOld) return;
  if (AppState.currentState !== "active") return;
  timer = setTimeout(async () => {
    timer = null;
    const open = watching;
    const run = open ? findRun(state, open.id) : undefined;
    try {
      if (open && run && isActive(run)) {
        await loadRun(open.id);
        if (open.logs) await loadLogs(open.id);
      }
      await loadRuns();
    } catch (error) {
      wentWrong(error);
      // No answer once is not the end: ask again while the person is signed in.
      keepAsking();
    }
  }, ASK_EVERY_MS);
}

// Back from the background: ask at once, and carry on.
AppState.addEventListener("change", (next) => {
  if (next === "active" && state.session && !state.tooOld)
    void loadRuns().catch(wentWrong);
});

// The runs started from this phone, to say when each one is over.
const started = new Set<number>();
function noticeFinished(runs: api.Run[]): void {
  for (const run of runs) {
    if (!started.has(run.id) || isActive(run)) continue;
    started.delete(run.id);
    const outcome = OUTCOMES[run.outcome];
    say(
      `${nameOf(state.flows, run)}: ${outcome.label.toLowerCase()}`,
      outcome.icon,
      outcome.tone,
    );
    void loadDashboard().catch(wentWrong);
  }
}

// What a run is called: the suite or page it ran, else its title.
export function nameOf(flows: api.Flow[], run: api.Run): string {
  const id = flowIdOf(run);
  const flow = id ? flows.find((one) => one.id === id) : undefined;
  return flow ? labelOf(flow) : titleOf(run);
}

// --- Starting and stopping ----------------------------------------------------------------

// Opens and closes the "Run this?" sheet.
export function ask(flow: api.Flow | null): void {
  set({ asking: flow });
}

// Starts a run with the options chosen, and gives back its number (null when
// GitHub has not made it yet: it shows in History a moment later). A refusal is
// thrown, for the sheet to show.
export async function start(
  flow: api.Flow,
  reason: string,
): Promise<number | null> {
  const { options } = state;
  if (options.targetUrl && !/^https?:\/\/[^\s/]+/i.test(options.targetUrl)) {
    throw new Error(
      "The target URL in Run options must be a full address, for example https://staging.example.com.",
    );
  }
  const { run } = await api.startRun(flow.id, {
    environment: options.environment || undefined,
    targetUrl: options.targetUrl,
    browser: options.browser,
    shards: options.shards ? Number(options.shards) : undefined,
    retries: Number(options.retries),
    workers: Number(options.workers),
    reason: reason.trim(),
  });
  if (!run) {
    say(`Started ${labelOf(flow)}. It shows in History in a moment.`);
    return null;
  }
  started.add(run.id);
  set({ runs: [run, ...(state.runs ?? []).filter((r) => r.id !== run.id)] });
  say(`Started ${labelOf(flow)}`, "play");
  keepAsking();
  return run.id;
}

// Stops a run. No "it is over" message for one stopped by hand.
export async function cancel(id: number): Promise<void> {
  await api.cancelRun(id);
  started.delete(id);
  say("Cancel requested", "stop", "warn");
  await loadRun(id);
  await loadRuns();
}

// --- The user's choices --------------------------------------------------------------------

// Kept on the phone for the next visit.
function keep(): void {
  writeSaved({ theme: state.theme, options: state.options });
}
export function setTheme(theme: ThemeChoice): void {
  set({ theme });
  keep();
}
export function setOptions(change: Partial<Options>): void {
  set({ options: { ...state.options, ...change } });
  keep();
}
export function resetOptions(): void {
  setOptions({ ...FIRST_OPTIONS, environment: state.firstEnvironment });
}

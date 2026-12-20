// The app's calls to the test runner: the same /api/* addresses the runner's
// own page calls (test-runner/public/app.js), answered by
// test-runner/server.js. Signing in sets the runner's session cookie
// (tr_session); the phone keeps it between calls, the way a browser does.

// This app's version, sent with every call (the runner refuses one too old).
import { APP_VERSION, APP_VERSION_HEADER } from "./version";

// Where the runner is: its own port (DEFAULT_PORT in test-runner/src/config.js).
// On the emulator, the phone's 127.0.0.1:4300 is forwarded to the computer's
// runner by `adb reverse`, so the app is built once with one address and every
// test run still gets a runner of its own.
export const RUNNER_URL = "http://127.0.0.1:4300";

// --- What the runner sends ---------------------------------------------------

// Who is signed in, and whether new accounts can be made. `username` is null
// when nobody is.
export interface Session {
  authenticated: boolean;
  username: string | null;
  role: "admin" | "user" | null;
  signupMode: "invite" | "open" | "off";
  signupAvailable: boolean;
  signupNote: string;
  sessionHours: number;
}

// One thing that can be run: a suite (kind "group"), a page (one spec file,
// "spec") or a single check (one block of tests inside a page, "suite").
export interface Flow {
  id: string;
  kind: "group" | "spec" | "suite";
  name: string;
  label?: string;
  title?: string;
  summary?: string;
  description?: string;
  category?: string | null;
  area?: string;
  runner: string;
  path: string | null;
  testCount: number | null;
  seconds?: number | null;
  maxShards?: number;
  tags?: string[];
  warning?: string | null;
}

// Where a run can be pointed, from config/environments.json.
export interface Environment {
  name: string;
  label?: string;
  description?: string;
  baseURL: string | null;
}

// The list of things to run, and the environments.
export interface Flows {
  flows: Flow[];
  environments: { default: string; entries: Environment[] };
}

// How a run stands, in the runner's words.
export type Outcome =
  "passed" | "failed" | "infra" | "cancelled" | "running" | "queued";

// One run of the pipeline.
export interface Run {
  id: number;
  runNumber: number;
  status: string;
  conclusion: string | null;
  outcome: Outcome;
  outcomeNote: string;
  displayTitle: string;
  headBranch: string;
  createdAt: string;
  updatedAt: string;
  htmlUrl: string;
}

// One machine's work in a run: Plan, a share of the tests, or Report.
export interface Job {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  startedAt: string | null;
  completedAt: string | null;
}

// One file a run left on GitHub.
export interface Artifact {
  id: number;
  name: string;
  sizeInBytes: number;
  expired: boolean;
}

// A run with its jobs and its files.
export interface RunDetail {
  run: Run;
  jobs: Job[];
  artifacts: Artifact[];
}

// One job's output. `note` says why there is none, or that it was cut.
export interface JobLog extends Job {
  text: string | null;
  truncated: boolean;
  note: string | null;
}

// A test that failed, or passed only on a retry.
export interface TestFailure {
  title: string;
  file: string;
  line: number;
  message: string;
}

// What a finished run's tests said. `available` is false when there is no
// results file to read, and `reason` says why.
export interface Results {
  available: boolean;
  reason?: string;
  passed: number;
  failed: number;
  flaky: number;
  skipped: number;
  durationMs: number | null;
  failures: TestFailure[];
  flakyTests: TestFailure[];
  failuresOmitted: number;
}

// Where runs are sent. `stub` is true on a runner that only pretends.
export interface Dispatch {
  configured: boolean;
  stub: boolean;
  repo: string;
  ref: string;
  workflowFile: string;
  reasons: string[];
}

// The Dashboard's numbers.
export interface Dashboard {
  stats: {
    total: number;
    passed: number;
    failed: number;
    infra: number;
    cancelled: number;
    active: number;
    successRate: number | null;
    rated: number;
    recent: Run[];
  };
  flows: { total: number; byKind: Record<string, number> };
  dispatch: Dispatch;
}

// One run as Reports sees it.
export interface ReportPoint {
  runId: number;
  runNumber: number;
  at: string;
  flowId: string;
  outcome: Outcome;
  seconds: number | null;
  passed: number;
  failed: number;
  flaky: number;
  skipped: number;
  passRate: number | null;
}

// One kind of failure: what it means, and where to look.
export interface FailureKind {
  id: string;
  label: string;
  meaning: string;
  fix: string;
  count: number;
}

// Everything Reports and Triage show for a period.
export interface Report {
  options: { flows: string[]; actors: string[] };
  summary: {
    runs: number;
    outcomes: Record<"passed" | "failed" | "infra" | "cancelled", number>;
    rated: number;
    passRate: number | null;
    tests: Record<"passed" | "failed" | "flaky" | "skipped", number>;
    testPassRate: number | null;
    averageSeconds: number | null;
  };
  series: ReportPoint[];
  failuresByFlow: { flowId: string; count: number }[];
  categories: FailureKind[];
  mostFailing: {
    title: string;
    file: string;
    line: number;
    runsFailed: number;
    lastAt: string;
    category: string;
    categoryLabel: string;
    message: string;
    similar: { id: string; kind: string; title: string; meaning: string }[];
  }[];
  flaky: {
    title: string;
    file: string;
    line: number;
    runsFlaky: number;
    lastAt: string;
    message: string;
  }[];
  groups: {
    signature: string;
    sample: string;
    categoryLabel: string;
    count: number;
    tests: number;
    example: { title: string };
  }[];
}

// One account on the runner. `envDefined` is set by whoever runs the server,
// so the app can't change it.
export interface RunnerUser {
  username: string;
  role: "admin" | "user";
  createdAt: string;
  online: boolean;
  envDefined: boolean;
}

// The accounts, and how new ones are made.
export interface Users {
  users: RunnerUser[];
  signupMode: string;
  inviteCodeSet: boolean;
}

// What a run is started with. Anything left out is the pipeline's own choice.
export interface RunOptions {
  environment?: string;
  targetUrl: string;
  browser: string;
  shards?: number;
  retries: number;
  workers: number;
  reason: string;
}

// --- Sending -----------------------------------------------------------------

// A refusal from the runner: its status and its own words. Status 0 is no
// answer at all.
export class RunnerError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// The two versions when the runner refuses this app as too old (426
// APP_TOO_OLD, test-runner/src/app-version.js): this app's, and the oldest it
// serves. store.ts hears of it here and shows "Update required".
export interface AppTooOld {
  appVersion: string;
  oldestAppVersion: string;
}
let tellTooOld: (versions: AppTooOld) => void = () => {};
export function onAppTooOld(listener: (versions: AppTooOld) => void): void {
  tellTooOld = listener;
}

// One call, with this app's version in X-App-Version. The runner's refusals are
// plain sentences in `message`, shown as they are.
export async function request<T>(
  path: string,
  method: "GET" | "POST" | "PATCH" | "DELETE" = "GET",
  body?: unknown,
): Promise<T> {
  // Send it; the phone keeps and sends the cookie itself.
  let response: Response;
  try {
    response = await fetch(`${RUNNER_URL}${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        [APP_VERSION_HEADER]: APP_VERSION,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "include",
    });
  } catch {
    throw new RunnerError(
      0,
      "Can't reach the test runner. Check your connection and try again.",
    );
  }

  // Read the answer. Something that is not the runner's JSON (a proxy's page)
  // is treated like an empty one, so the status still gets its own message.
  const text = await response.text();
  let parsed:
    ({ message?: string; code?: string } & Partial<AppTooOld>) | null = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }
  // This app is older than the runner serves.
  if (response.status === 426 && parsed?.code === "APP_TOO_OLD") {
    tellTooOld({
      appVersion: parsed.appVersion ?? APP_VERSION,
      oldestAppVersion: parsed.oldestAppVersion ?? "",
    });
  }
  if (!response.ok) {
    throw new RunnerError(
      response.status,
      parsed?.message || `The test runner answered ${response.status}.`,
    );
  }
  return parsed as T;
}

// --- Signing in and out --------------------------------------------------------

// Who is signed in now.
export const getSession = () => request<Session>("/api/session");

// Sign in, create an account, sign out. The runner answers with the session
// cookie.
export const signIn = (username: string, password: string) =>
  request("/api/login", "POST", { username, password });
export const signUp = (
  username: string,
  password: string,
  inviteCode: string,
) => request("/api/signup", "POST", { username, password, inviteCode });
export const signOut = () => request("/api/logout", "POST");

// --- Things to run, and runs -----------------------------------------------------

// The catalogue, the newest runs, the Dashboard's numbers.
export const getFlows = () => request<Flows>("/api/flows");
export const getRuns = () => request<{ runs: Run[] }>("/api/runs?limit=50");
export const getDashboard = () => request<Dashboard>("/api/dashboard");

// Start a run; the answer is the new run.
export const startRun = (flowId: string, options: RunOptions) =>
  request<{ run: Run | null; options?: { attributedReason?: string } }>(
    "/api/runs",
    "POST",
    { flowId, ...options },
  );

// One run: how it stands, its output, its results, and stopping it.
export const getRun = (id: number) => request<RunDetail>(`/api/runs/${id}`);
export const getLogs = (id: number) =>
  request<{ jobs: JobLog[] }>(`/api/runs/${id}/logs`);
export const getResults = (id: number) =>
  request<Results>(`/api/runs/${id}/results`);
export const cancelRun = (id: number) =>
  request(`/api/runs/${id}/cancel`, "POST");

// --- Reports, and the accounts ---------------------------------------------------

// Reports and Triage, for the filters chosen (an empty one is left out).
export const getReport = (filters: Record<string, string>) => {
  const query = Object.entries(filters)
    .filter(([, value]) => value)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join("&");
  return request<Report>(`/api/reports?${query}`);
};

// The accounts, for an administrator only.
export const getUsers = () => request<Users>("/api/users");
export const setRole = (username: string, role: "admin" | "user") =>
  request(`/api/users/${encodeURIComponent(username)}`, "PATCH", { role });
export const setPassword = (username: string, password: string) =>
  request(`/api/users/${encodeURIComponent(username)}/password`, "POST", {
    password,
  });
export const deleteUser = (username: string) =>
  request(`/api/users/${encodeURIComponent(username)}`, "DELETE");

// The phone tests' own calls to a test's runner, made from the computer (not the
// phone), to set a test up and to check what the app did. Every call goes into
// the test's [RESULT] block.

// The result block.
import { fact, recordCall } from "./resultBlock";

// The password every account of a test gets (the runner asks for 10 to 200
// characters).
export const RUNNER_PASSWORD = "phone-test-pass-1";

// An account on a test's runner, with its session cookie.
export type RunnerAccount = {
  username: string;
  password: string;
  role: "admin" | "user";
  cookie: string;
};

// A run as the runner lists it (the parts the tests read).
export type RunnerRun = {
  id: number;
  runNumber: number;
  outcome: string;
  displayTitle: string;
};

// One call to the runner: its status, its answer, and the session it set.
async function call<T>(
  baseURL: string,
  method: "GET" | "POST",
  route: string,
  options: { body?: unknown; cookie?: string; from?: string } = {},
) {
  const url = `${baseURL}${route}`;
  const response = await fetch(url, {
    method,
    headers: {
      "content-type": "application/json",
      ...(options.cookie ? { cookie: options.cookie } : {}),
      // The address the call comes from, for a runner that trusts its proxy.
      ...(options.from ? { "x-forwarded-for": options.from } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  recordCall(method, url, String(response.status));
  const text = await response.text();
  const cookie = response.headers
    .getSetCookie()
    .map((line) => line.split(";")[0])
    .find((pair) => pair.startsWith("tr_session="));
  return {
    status: response.status,
    body: (text ? JSON.parse(text) : null) as T & { message?: string },
    cookie,
  };
}

// The calls a test makes on its own runner.
export class RunnerApi {
  constructor(readonly baseURL: string) {}

  // Makes an account. The first one on a fresh runner is its administrator.
  async signUp(
    username: string,
    { inviteCode, from }: { inviteCode?: string; from?: string } = {},
  ): Promise<RunnerAccount> {
    const answer = await call<{ role: "admin" | "user" }>(
      this.baseURL,
      "POST",
      "/api/signup",
      { body: { username, password: RUNNER_PASSWORD, inviteCode }, from },
    );
    if (answer.status !== 201 || !answer.cookie) {
      throw new Error(
        `the runner did not make ${username}: ${answer.status} ${answer.body?.message}`,
      );
    }
    fact("account", `${username} (${answer.body.role})`);
    return {
      username,
      password: RUNNER_PASSWORD,
      role: answer.body.role,
      cookie: answer.cookie,
    };
  }

  // Ends the computer's own session of an account (making it signed it in), so
  // only the phone's counts.
  async signOut(account: RunnerAccount): Promise<void> {
    await call(this.baseURL, "POST", "/api/logout", { cookie: account.cookie });
  }

  // Whether the runner has anybody signed in under this name, as its
  // administrator sees it in Users.
  async isSignedIn(admin: RunnerAccount, username: string): Promise<boolean> {
    const { users } = await this.read<{
      users: { username: string; online: boolean }[];
    }>(admin, "/api/users");
    const online = !!users.find((one) => one.username === username)?.online;
    fact("on the runner", `${username} is ${online ? "" : "not "}signed in`);
    return online;
  }

  // What the runner answers to a sign-in or a sign-up: its status and words.
  // `from` is another address, on a runner that trusts its proxy, so the question
  // does not use up the phone's own tries (8 sign-ups, then one every 20 seconds).
  async answerTo(
    route: "/api/login" | "/api/signup",
    body: Record<string, string>,
    from?: string,
  ): Promise<{ status: number; message: string }> {
    const answer = await call(this.baseURL, "POST", route, { body, from });
    return { status: answer.status, message: answer.body?.message ?? "" };
  }

  // What the runner answers to a GET, as this account; it must be a 200.
  async read<T>(account: RunnerAccount, route: string): Promise<T> {
    const answer = await call<T>(this.baseURL, "GET", route, {
      cookie: account.cookie,
    });
    if (answer.status !== 200) {
      throw new Error(`GET ${route} answered ${answer.status}, not 200`);
    }
    return answer.body;
  }

  // The status alone, for a page an account may not open.
  async statusOf(account: RunnerAccount, route: string): Promise<number> {
    const answer = await call(this.baseURL, "GET", route, {
      cookie: account.cookie,
    });
    return answer.status;
  }

  // Every run on the runner, newest first.
  async runs(account: RunnerAccount): Promise<RunnerRun[]> {
    const { runs } = await this.read<{ runs: RunnerRun[] }>(
      account,
      "/api/runs?limit=50",
    );
    return runs;
  }

  // Starts a run of a suite from the computer, so the app knows nothing of it
  // until it asks the runner.
  async startRun(account: RunnerAccount, flowId: string): Promise<void> {
    const answer = await call(this.baseURL, "POST", "/api/runs", {
      body: { flowId },
      cookie: account.cookie,
    });
    if (answer.status !== 202) {
      throw new Error(
        `the runner did not start ${flowId}: ${answer.status} ${answer.body?.message}`,
      );
    }
    fact("started", `${flowId}, from the computer`);
  }

  // The newest run of a suite or page that ended this way. A fresh runner comes
  // with two weeks of pretend runs, so a test can read one without starting it.
  async pastRun(
    account: RunnerAccount,
    flowId: string,
    outcome: string,
  ): Promise<RunnerRun> {
    const found = (await this.runs(account)).find(
      (run) =>
        run.displayTitle.startsWith(`${flowId} `) && run.outcome === outcome,
    );
    if (!found) throw new Error(`no ${outcome} run of ${flowId} in the list`);
    fact("run", `#${found.runNumber}, ${flowId}, ${outcome}`);
    return found;
  }

  // Each job of a run with everything it printed.
  async logs(
    account: RunnerAccount,
    id: number,
  ): Promise<{ id: number; name: string; conclusion: string; text: string }[]> {
    const { jobs } = await this.read<{
      jobs: { id: number; name: string; conclusion: string; text: string }[];
    }>(account, `/api/runs/${id}/logs`);
    return jobs;
  }
}

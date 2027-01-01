// The one door to the test runner's API (test-runner/server.js):
// new RunnerApi(request).startRun("group-smoke", reason). One per caller: an
// administrator's request context, a plain user's, a visitor's. A call gives
// back the runner's answer as it is, refusals too, so a test decides what it
// expects.

// Playwright's type for an answer.
import type { APIResponse } from "@playwright/test";
// How a call is sent.
import { ApiClient, type CallOptions } from "../api/ApiClient";

// What signs a person in.
export type Account = { username: string; password: string };

export class RunnerApi extends ApiClient {
  // The runner is up, and the oldest phone app it serves.
  getHealth(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/health", options);
  }

  // Who is signed in, and how an account is made.
  getSession(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/session", options);
  }

  // Signs in.
  logIn(account: Account, options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/login", { ...options, data: account });
  }

  // Makes an account, signed in at once; the live runner asks for an invite
  // code.
  signUp(
    account: Account & { inviteCode?: string },
    options?: CallOptions,
  ): Promise<APIResponse> {
    return this.send("post", "/api/signup", { ...options, data: account });
  }

  // Signs out.
  logOut(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/logout", options);
  }

  // The latest runs, with a query such as "?limit=50".
  listRuns(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/runs", options);
  }

  // Starts a run.
  startRun(
    flowId: string,
    reason: string,
    options?: CallOptions,
  ): Promise<APIResponse> {
    return this.send("post", "/api/runs", {
      ...options,
      data: { flowId, reason },
    });
  }

  // What the Dashboard shows.
  getDashboard(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/dashboard", options);
  }

  // What Reports and Triage show, with a query such as "?window=14d".
  getReport(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/reports", options);
  }

  // The same as a file, with a query such as "?format=csv".
  downloadReport(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/reports/download", options);
  }

  // The accounts, for an administrator.
  listUsers(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/users", options);
  }

  // Makes somebody an administrator, or a plain user again.
  setRole(
    username: string,
    role: "admin" | "user",
    options?: CallOptions,
  ): Promise<APIResponse> {
    return this.send("patch", `/api/users/${username}`, {
      ...options,
      data: { role },
    });
  }

  // Gives somebody a new password.
  resetPassword(
    username: string,
    password: string,
    options?: CallOptions,
  ): Promise<APIResponse> {
    return this.send("post", `/api/users/${username}/password`, {
      ...options,
      data: { password },
    });
  }

  // Deletes an account.
  deleteUser(username: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("delete", `/api/users/${username}`, options);
  }

  // Any address by hand: the website's own files, and one that isn't there.
  getAddress(path: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("get", path, options);
  }
}

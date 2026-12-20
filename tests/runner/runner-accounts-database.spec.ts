// Files, the system's temporary folder, and paths.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
// Playwright's types, and its test tools with the [RESULT] block printed after
// every test.
import type { APIRequestContext } from "@playwright/test";
import {
  expect,
  expected,
  fact,
  test as base,
} from "../../framework/fixtures/resultBlock";
// A Postgres of the test's own, and runners that start and stop on it.
import { PgliteServer } from "../../framework/helpers/pgliteServer";
import { startRunnerServer } from "../../framework/mobile/runnerServer";
// The runner's own way to hash a password, for the account in TR_USERS.
import { hashPassword } from "../../test-runner/src/auth.js";

// Accounts and sessions kept in a database (Part 6 of md/plans/runner-app-plan.md):
// the live runner's host has no disk, so an account made there must be in Neon
// to exist tomorrow. Every test here has a database of its own (a real Postgres
// inside the test, never Neon) and its own runners, and the restart is a real
// one: the process ends, and another one starts with nothing but the database.

// The invite code, the account the operator declares, and everybody's password.
const INVITE = "an-invite-code-for-tests-only-0001";
const PASSWORD = "database-test-pass-1";
const OWNER = "the-owner";

// A person's browser: their own cookies, on one runner.
type Person = APIRequestContext;

// What each test gets: its database, and a way to start runners on it and to
// open a browser on one. All of it is stopped after the test.
type Runner = Awaited<ReturnType<typeof startRunnerServer>>;
const test = base.extend<{
  database: PgliteServer;
  start: (settings?: Record<string, string>) => Promise<Runner>;
  visit: (runner: Runner, from?: Person) => Promise<Person>;
}>({
  // Playwright wants the first argument written out, even when it is empty.
  // eslint-disable-next-line no-empty-pattern
  database: async ({}, use) => {
    const database = await PgliteServer.start();
    await use(database);
    await database.stop();
  },
  start: async ({ database }, use) => {
    const started: Runner[] = [];
    const owner = `${OWNER}:admin:${await hashPassword(PASSWORD)}`;
    await use(async (settings = {}) => {
      const runner = await startRunnerServer({
        TR_DATABASE_URL: database.url,
        TR_SIGNUP_MODE: "invite",
        TR_INVITE_CODE: INVITE,
        TR_USERS: owner,
        ...settings,
      });
      started.push(runner);
      return runner;
    });
    for (const runner of started) await runner.stop();
  },
  visit: async ({ playwright }, use) => {
    const opened: Person[] = [];
    await use(async (runner, from) => {
      // The same person on another runner keeps their cookies.
      const person = await playwright.request.newContext({
        baseURL: runner.baseURL,
        storageState: from ? await from.storageState() : undefined,
      });
      opened.push(person);
      return person;
    });
    for (const person of opened) await person.dispose();
  },
});

// Signing up, signing in, and who the runner says somebody is.
const signUp = (person: Person, username: string, inviteCode = INVITE) =>
  person.post("/api/signup", {
    data: { username, password: PASSWORD, inviteCode },
  });
const signIn = (person: Person, username: string, password = PASSWORD) =>
  person.post("/api/login", { data: { username, password } });
async function whoIs(person: Person): Promise<string | null> {
  const { username } = await (await person.get("/api/session")).json();
  return username;
}

test.describe("Accounts kept in a database", () => {
  // The whole reason for the database: a host with no disk forgets everything
  // else at every restart.
  test("an invited person's account and session are still there after a restart", async ({
    database,
    start,
    visit,
  }) => {
    expected(
      "sign-up with the invite code: 201, a plain user; after the runner restarts the same browser is still signed in, and a new one signs in with the password; the database holds neither the password nor the cookie",
    );
    const first = await start();
    const dana = await visit(first);
    const made = await signUp(dana, "dana");
    expect(made.status(), "the sign-up is accepted").toBe(201);
    expect((await made.json()).role, "never an administrator").toBe("user");

    // What is kept: a hash of each, so a copy of the database signs nobody in.
    const [account] = await database.rows<{ hash: string }>(
      "SELECT hash FROM runner_users WHERE username = 'dana'",
    );
    const [session] = await database.rows<{ id_hash: string }>(
      "SELECT id_hash FROM runner_sessions WHERE username = 'dana'",
    );
    const cookie = (await dana.storageState()).cookies.find(
      (one) => one.name === "tr_session",
    )?.value;
    fact(
      "kept",
      `${account.hash.slice(0, 16)}…, session ${session.id_hash.slice(0, 8)}…`,
    );
    expect(account.hash, "a scrypt hash").toMatch(/^scrypt\$/);
    expect(account.hash, "not the password").not.toContain(PASSWORD);
    expect(cookie, "the browser has its cookie").toBeTruthy();
    expect(session.id_hash, "not the cookie").not.toBe(cookie);

    // The restart: a new process that has only the database.
    await first.stop();
    const second = await start();
    expect(
      await whoIs(await visit(second, dana)),
      "the same browser is still signed in",
    ).toBe("dana");
    const other = await visit(second);
    expect(
      (await signIn(other, "dana")).status(),
      "and the password works on another one",
    ).toBe(200);
  });

  // The same through the website, the way a person does it.
  test("on the website: create an account with the invite code, and stay signed in when the runner restarts", async ({
    page,
    start,
  }) => {
    expected(
      "Create account with a name, a password and the invite code opens the Dashboard as dana; the runner restarts; after a reload she is still on the Dashboard, signed in as dana",
    );
    const first = await start();
    await page.goto(first.baseURL);
    await test.step("create the account", async () => {
      await page.getByTestId("auth-tab-signup").click();
      await page.getByTestId("signup-username").fill("dana");
      await page.getByTestId("signup-password").fill(PASSWORD);
      await page.getByTestId("signup-invite").fill(INVITE);
      await page.getByTestId("signup-submit").click();
      await expect(
        page.getByTestId("session-username"),
        "the new account is signed in",
      ).toHaveText("dana");
    });
    await test.step("the runner restarts at the same address", async () => {
      await first.stop();
      await start({ TR_PORT: new URL(first.baseURL).port });
      await page.reload();
      await expect(
        page.getByTestId("session-username"),
        "she did not have to sign in again",
      ).toHaveText("dana");
      await expect(page.getByTestId("runner-screen")).toBeVisible();
    });
  });

  // His decision (2026-12-20): only invited people, for now.
  test("without the invite code nobody gets an account, and nothing is saved", async ({
    database,
    start,
    visit,
  }) => {
    expected(
      "a wrong code and no code: 403, and no row in the database; with the code: 201 and one row",
    );
    const runner = await start();
    const stranger = await visit(runner);
    for (const code of ["not-the-invite-code-at-all-0001", ""]) {
      expect(
        (await signUp(stranger, "stranger", code)).status(),
        `refused with the code "${code}"`,
      ).toBe(403);
    }
    const count = async () =>
      (
        await database.rows<{ n: number }>(
          "SELECT count(*)::int AS n FROM runner_users",
        )
      )[0].n;
    expect(await count(), "nothing was saved").toBe(0);

    expect((await signUp(stranger, "stranger")).status(), "invited").toBe(201);
    expect(await count(), "one account").toBe(1);
  });

  // Two sign-ups can pass the first check together; the database has the last
  // word.
  test("two people asking for one name at the same moment: one gets it", async ({
    database,
    start,
    visit,
  }) => {
    expected(
      "two sign-ups at once as 'Same.Name' and 'same.name': one 201 and one 409 'already taken'; one account in the database",
    );
    const runner = await start();
    const answers = await Promise.all(
      ["Same.Name", "same.name"].map(async (name) =>
        signUp(await visit(runner), name),
      ),
    );
    const statuses = answers.map((answer) => answer.status()).sort();
    fact("answers", statuses);
    expect(statuses, "one gets the name").toEqual([201, 409]);
    const refused = answers.find((answer) => answer.status() === 409);
    expect((await refused?.json()).message, "the other is told why").toContain(
      "already taken",
    );
    const rows = await database.rows("SELECT username FROM runner_users");
    expect(rows, "one account is saved").toHaveLength(1);
  });

  // Users, for an administrator: each change reaches the database, ends the
  // person's sessions there too, and is still so after a restart.
  test("an administrator's changes are saved, and end the person's sessions", async ({
    database,
    start,
    visit,
  }) => {
    expected(
      "dana made an administrator, her password reset, and lee deleted: each signs them out, their sessions are gone from the database, and after a restart dana is an administrator with the new password and lee can't sign in",
    );
    const first = await start();
    const owner = await visit(first);
    expect((await signIn(owner, OWNER)).status(), "the owner").toBe(200);
    const dana = await visit(first);
    const lee = await visit(first);
    await signUp(dana, "dana");
    await signUp(lee, "lee");
    const sessionsOf = async (name: string) =>
      (
        await database.rows(
          "SELECT 1 FROM runner_sessions WHERE username = $1",
          [name],
        )
      ).length;

    await test.step("dana becomes an administrator", async () => {
      const changed = await owner.patch("/api/users/dana", {
        data: { role: "admin" },
      });
      expect(changed.status(), "the role is changed").toBe(200);
      expect(await whoIs(dana), "she has to sign in again").toBeNull();
      expect(await sessionsOf("dana"), "also in the database").toBe(0);
    });
    await test.step("dana's password is reset", async () => {
      await signIn(dana, "dana");
      const reset = await owner.post("/api/users/dana/password", {
        data: { password: `${PASSWORD}-new` },
      });
      expect(reset.status(), "the password is changed").toBe(200);
      expect(await sessionsOf("dana"), "her session is gone").toBe(0);
    });
    await test.step("lee's account is deleted", async () => {
      const gone = await owner.delete("/api/users/lee");
      expect(gone.status(), "the account is deleted").toBe(200);
      expect(await whoIs(lee), "he is signed out").toBeNull();
      expect(await sessionsOf("lee"), "also in the database").toBe(0);
    });

    await first.stop();
    const second = await start();
    await test.step("all of it after a restart", async () => {
      const danaAgain = await visit(second);
      expect(
        (await signIn(danaAgain, "dana")).status(),
        "the old password is refused",
      ).toBe(401);
      const signedIn = await signIn(danaAgain, "dana", `${PASSWORD}-new`);
      expect(signedIn.status(), "the new one works").toBe(200);
      expect((await signedIn.json()).role, "an administrator").toBe("admin");
      expect(
        (await signIn(await visit(second), "lee")).status(),
        "lee's account is gone",
      ).toBe(401);
      expect(
        await whoIs(await visit(second, owner)),
        "the owner's own session was kept",
      ).toBe(OWNER);
    });
  });

  // Both check first that an administrator is left, and writing takes a moment.
  test("two administrators demoting each other at the same moment: one stays", async ({
    start,
    visit,
  }) => {
    expected(
      "with no account in TR_USERS and two administrators, each demotes the other at once: one 200, one refused; exactly one administrator is left",
    );
    const runner = await start({ TR_USERS: "" });
    // The first account on a runner with none is its administrator.
    const [one, two] = [await visit(runner), await visit(runner)];
    await signUp(one, "admin-one");
    await signUp(two, "admin-two");
    await one.patch("/api/users/admin-two", { data: { role: "admin" } });
    await signIn(two, "admin-two");

    const demote = { data: { role: "user" } };
    const answers = await Promise.all([
      one.patch("/api/users/admin-two", demote),
      two.patch("/api/users/admin-one", demote),
    ]);
    const statuses = answers.map((answer) => answer.status());
    fact("answers", statuses);
    expect(
      statuses.filter((status) => status === 200),
      "one demotion goes through",
    ).toHaveLength(1);

    const left = statuses[0] === 200 ? one : two;
    const { users } = await (await left.get("/api/users")).json();
    expect(
      users.filter((user: { role: string }) => user.role === "admin"),
      "one administrator is left",
    ).toHaveLength(1);
  });

  // A deploy: for a few seconds the old and the new runner both answer.
  test("a runner that takes over knows the people who signed up on the old one a moment ago", async ({
    start,
    visit,
  }) => {
    expected(
      "two runners on one database, both started; dana signs up on the first: the second knows her cookie, and her password",
    );
    const old = await start();
    const next = await start();
    // The new one has read the database, before dana exists.
    expect(await whoIs(await visit(next)), "nobody yet").toBeNull();

    const dana = await visit(old);
    await signUp(dana, "dana");
    const there = await visit(next, dana);
    await expect
      .poll(() => whoIs(there), { message: "her cookie is known" })
      .toBe("dana");
    expect(
      (await signIn(await visit(next), "dana")).status(),
      "her password too",
    ).toBe(200);
  });

  // Signing out has to last.
  test("signing out is still so after a restart", async ({ start, visit }) => {
    expected(
      "dana signs out; after a restart the cookie she had opens nothing",
    );
    const first = await start();
    const dana = await visit(first);
    await signUp(dana, "dana");
    // Her cookie, as somebody who had copied it would hold it.
    const copied = await visit(first, dana);
    expect(await whoIs(copied), "the copy works while she is in").toBe("dana");
    await dana.post("/api/logout");
    expect(await whoIs(copied), "not after she signs out").toBeNull();

    await first.stop();
    const second = await start();
    expect(
      await whoIs(await visit(second, copied)),
      "and not after a restart",
    ).toBeNull();
  });

  // An outage of Neon must not be an outage of the runner.
  test("with the database away, signed-in people carry on and sign-up says so; all is well once it is back", async ({
    database,
    start,
    visit,
  }) => {
    expected(
      "database away: dana still sees the runs, a new person gets 503 in plain words and Sign in says so too, the health check is fine; a runner started meanwhile lets the owner in and tells dana to try again; once it is back she signs in there",
    );
    const runner = await start();
    const dana = await visit(runner);
    await signUp(dana, "dana");
    await database.close();

    await test.step("on the runner that was already up", async () => {
      expect(
        (await dana.get("/api/runs")).status(),
        "dana notices nothing",
      ).toBe(200);
      const refused = await signUp(await visit(runner), "newcomer");
      expect(refused.status(), "nobody can sign up").toBe(503);
      fact("said", (await refused.json()).message);
      expect((await refused.json()).message, "and is told so").toContain(
        "could not save the new account",
      );
    });

    const late = await start();
    await test.step("on a runner started meanwhile", async () => {
      expect(
        (await (await visit(late)).get("/api/health")).status(),
        "it is up",
      ).toBe(200);
      const owner = await visit(late);
      expect(
        (await signIn(owner, OWNER)).status(),
        "the owner signs in: that account needs no database",
      ).toBe(200);
      const session = await (await owner.get("/api/session")).json();
      fact("owner is told", session.configDetails);
      expect(
        session.configDetails.join(" "),
        "and is told what is wrong",
      ).toContain("accounts database can't be read");
      expect(session.signupAvailable, "sign-up is shown as off").toBe(false);
      const told = await signIn(await visit(late), "dana");
      expect(told.status(), "dana is not told her password is wrong").toBe(503);
    });

    await database.open();
    await test.step("the database is back", async () => {
      const again = await visit(late);
      await expect
        .poll(async () => (await signIn(again, "dana")).status(), {
          message: "dana signs in, with no restart",
          intervals: [1_000],
          timeout: 20_000,
        })
        .toBe(200);
    });
  });

  // The same with nobody in TR_USERS: no account is known at all.
  test("a runner with no account in TR_USERS, started with the database away, tells people to try again", async ({
    database,
    start,
    visit,
  }) => {
    expected(
      "with no TR_USERS and the database away: signing in and signing up answer 503 in plain words, never 'unexpected error'; nobody becomes an administrator by signing up first; once the database is back, sign-up works",
    );
    await database.close();
    const runner = await start({ TR_USERS: "" });
    const person = await visit(runner);
    for (const [what, answer] of [
      ["signing in", await signIn(person, "somebody")],
      ["signing up", await signUp(person, "somebody")],
    ] as const) {
      const { message } = await answer.json();
      fact(what, `${answer.status()} ${message}`);
      expect(answer.status(), `${what}: not now`).toBe(503);
      expect(message, `${what}: in plain words`).toContain(
        "can't reach its accounts right now",
      );
    }
    await database.open();
    await expect
      .poll(async () => (await signUp(person, "somebody")).status(), {
        message: "sign-up works once the database is back",
        intervals: [1_000],
        timeout: 20_000,
      })
      .toBe(201);
  });

  // A session's end moves forward while it is used, and the database hears of
  // it, or the next restart would sign out somebody who was busy all along.
  test("a session that is used moves its end in the database too", async ({
    database,
    start,
    visit,
  }) => {
    expected(
      "with sessions of 18 seconds, dana's end in the database moves forward while she uses the runner",
    );
    const runner = await start({ TR_SESSION_HOURS: "0.005" });
    const dana = await visit(runner);
    await signUp(dana, "dana");
    const end = async () =>
      (
        await database.rows<{ expires_at: Date }>(
          "SELECT expires_at FROM runner_sessions WHERE username = 'dana'",
        )
      )[0].expires_at.getTime();
    const first = await end();
    await expect
      .poll(
        async () => {
          expect(await whoIs(dana), "she is signed in").toBe("dana");
          return (await end()) > first;
        },
        { message: "the database has a later end", timeout: 15_000 },
      )
      .toBe(true);
  });

  // The address holds a password.
  test("a wrong address stops nobody who has an account in TR_USERS, and its password is never shown", async ({
    start,
    visit,
  }) => {
    expected(
      "with TR_DATABASE_URL set to something that is not Postgres: the runner starts, the owner signs in and is told which setting is wrong, sign-up is refused with 503, and the password in the address is in no answer and not in the log",
    );
    const secret = "never-show-this-password";
    const runner = await start({
      TR_DATABASE_URL: `mysql://someone:${secret}@127.0.0.1:1/runner`,
    });
    const owner = await visit(runner);
    expect((await signIn(owner, OWNER)).status(), "the owner").toBe(200);
    const session = await (await owner.get("/api/session")).text();
    expect(session, "told which setting").toContain("TR_DATABASE_URL");
    expect(session, "without the password").not.toContain(secret);

    const refused = await signUp(await visit(runner), "newcomer");
    expect(refused.status(), "nobody can sign up").toBe(503);
    expect(await refused.text(), "without the password").not.toContain(secret);
    expect(runner.output(), "the log says it too").toContain("TR_DATABASE_URL");
    expect(runner.output(), "without the password").not.toContain(secret);
  });

  // `node server.js` with nothing installed is a promise the runner makes
  // (test-runner/README.md). Only the database needs a package.
  test("without a database the runner still needs no package", async () => {
    expected(
      "a copy of test-runner/ outside the repository, with no node_modules: it loads with no database set; asked for a database it says the package is missing, and does not stop",
    );
    const copy = fs.mkdtempSync(path.join(os.tmpdir(), "runner-alone-"));
    try {
      for (const name of ["server.js", "package.json", "src", "public"]) {
        fs.cpSync(path.join("test-runner", name), path.join(copy, name), {
          recursive: true,
        });
      }
      const { spawnSync } = await import("node:child_process");
      const ask = (script: string, url: string) =>
        spawnSync(process.execPath, ["-e", script], {
          cwd: copy,
          encoding: "utf8",
          env: {
            PATH: process.env.PATH,
            SystemRoot: process.env.SystemRoot,
            TR_DATABASE_URL: url,
          },
        });

      const plain = ask(
        "require('./server.js'); const s = require('./src/store.js'); console.log('accounts', s.countUsers())",
        "",
      );
      expect(plain.stdout, plain.stderr).toContain("accounts 0");

      const asked = ask(
        "const d = require('./src/database.js'); d.ready().then(() => console.log('loaded', d.isLoaded(), d.lastProblem()))",
        "postgres://nobody@127.0.0.1:1/none",
      );
      fact("with a database", asked.stdout.trim());
      expect(asked.stdout, asked.stderr).toContain("loaded false");
      expect(asked.stdout, "says what is missing").toContain("'pg'");
    } finally {
      fs.rmSync(copy, { recursive: true, force: true });
    }
  });
});

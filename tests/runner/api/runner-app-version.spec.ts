// Playwright's types, and its test tools with the [RESULT] block printed after
// every test.
import type { APIRequestContext } from "@playwright/test";
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// An older and a newer version, and the app's header.
import {
  appHeader,
  newerThan,
  olderThan,
} from "../../../framework/helpers/appVersions";
// The administrator.
import { ADMIN } from "../../../framework/helpers/runner";
// The runner's API.
import { RunnerApi } from "../../../framework/runner/RunnerApi";
// The runner's settings, and the oldest version written in its code.
import { config } from "../../../test-runner/src/config.js";
import { DEFAULT_OLDEST } from "../../../test-runner/src/app-version.js";

// The test runner's phone app and the runner are two versions (Part 5 of
// md/plans/runner-app-plan.md). The app sends X-App-Version on every call; the
// runner refuses one older than it serves with 426 APP_TOO_OLD, and answers
// callers that send no header (its own website, curl) as usual. These tests
// only read.

// The oldest app version the runner serves, read from the runner itself.
async function oldestVersion(request: APIRequestContext): Promise<string> {
  const response = await new RunnerApi(request).getHealth();
  expect(response.status(), "the runner's health check answers").toBe(200);
  const { oldestAppVersion } = await response.json();
  expect(oldestAppVersion, "three whole numbers with dots").toMatch(
    /^\d+\.\d+\.\d+$/,
  );
  fact("runner's oldest app version", oldestAppVersion);
  return oldestAppVersion;
}

test.describe("Runner app versions (X-App-Version)", () => {
  // The website and curl send no header, and an app at the oldest version or
  // newer is served: nothing changes for any of them.
  test("no header, the oldest version and a newer one are all answered as usual", async ({
    request,
  }) => {
    expected(
      "signed in, GET /api/session answers 200 with the same person: with no X-App-Version, with the oldest version, and with a newer one",
    );
    const oldest = await oldestVersion(request);

    // Each caller in turn, on the same session.
    for (const [who, headers] of [
      ["no header (the website)", {}],
      [`the oldest version (${oldest})`, appHeader(oldest)],
      [`a newer version (${newerThan(oldest)})`, appHeader(newerThan(oldest))],
    ] as const) {
      await test.step(who, async () => {
        const session = await new RunnerApi(request).getSession({ headers });
        expect(session.status(), `${who}: answered as usual`).toBe(200);
        expect((await session.json()).username, `${who}: the same person`).toBe(
          ADMIN.username,
        );
      });
    }
  });

  // An older app is refused before anything else, signing in included, with
  // both versions so it can show them; the person's session is untouched.
  test("an older app gets 426 APP_TOO_OLD with both versions, and the session still works", async ({
    request,
  }) => {
    expected(
      "with an older X-App-Version, GET /api/runs, POST /api/login and an address that does not exist all answer 426 APP_TOO_OLD with the sent and the oldest version; then GET /api/runs with no header: 200",
    );
    const api = new RunnerApi(request);
    const oldest = await oldestVersion(request);
    const old = olderThan(oldest);
    const headers = appHeader(old);
    fact("sent", old);

    // Refused whatever it asks, with what the app needs to show.
    for (const [what, response] of [
      ["the runs", await api.listRuns({ headers })],
      [
        "a sign-in",
        await api.logIn(
          { username: "nobody", password: "not-a-password" },
          { headers },
        ),
      ],
      ["no such address", await api.getAddress("/api/no-such", { headers })],
    ] as const) {
      expect(response.status(), `${what}: refused as too old`).toBe(426);
      const body = await response.json();
      expect(body.code, `${what}: the reason`).toBe("APP_TOO_OLD");
      expect(body.appVersion, `${what}: the version sent`).toBe(old);
      expect(body.oldestAppVersion, `${what}: the oldest served`).toBe(oldest);
      expect(body.message, `${what}: a sentence for the person`).toContain(
        "Update to the latest version",
      );
    }

    // The refusal changed nothing: the same session reads the runs.
    const runs = await api.listRuns();
    expect(runs.status(), "the session still works").toBe(200);
  });

  // The host's health check never depends on who asks, and the website's own
  // files are not the app's business.
  test("the health check and the website still answer an older app", async ({
    request,
  }) => {
    expected(
      "with an older X-App-Version: GET /api/health 200 with oldestAppVersion, and the page and its script 200",
    );
    const api = new RunnerApi(request);
    const oldest = await oldestVersion(request);
    const headers = appHeader(olderThan(oldest));

    const health = await api.getHealth({ headers });
    expect(health.status(), "the health check answers an old app").toBe(200);
    expect(
      (await health.json()).oldestAppVersion,
      "and names the oldest version",
    ).toBe(oldest);
    for (const address of ["/", "/app.js"]) {
      const file = await api.getAddress(address, { headers });
      expect(file.status(), `${address} is served`).toBe(200);
    }
  });

  // A header that is not a version is a mistake to name, never a guess.
  test("a header that is not like 1.2.3 gets 400, naming X-App-Version", async ({
    request,
  }) => {
    expected(
      "GET /api/session with X-App-Version '1.0' and 'latest': 400, the message names X-App-Version",
    );
    for (const sent of ["1.0", "latest"]) {
      await test.step(`X-App-Version: ${sent}`, async () => {
        const response = await new RunnerApi(request).getSession({
          headers: appHeader(sent),
        });
        expect(response.status(), `'${sent}' is not a version`).toBe(400);
        expect(
          (await response.json()).message,
          "the header is named",
        ).toContain("X-App-Version");
      });
    }
  });

  // The setting only the phone tests use. A wrong one must not stop the runner
  // or lock every phone out: the version in the code is used, and it is said.
  test("a wrong TR_OLDEST_APP_VERSION falls back to the version in the code, and is reported", () => {
    expected(
      "'2.3.4' is used as it is; 'latest' gives the version in app-version.js and a problem that names the variable, without its value",
    );
    const before = process.env.TR_OLDEST_APP_VERSION;
    try {
      process.env.TR_OLDEST_APP_VERSION = "2.3.4";
      expect(config().oldestAppVersion, "a right one is used").toBe("2.3.4");

      process.env.TR_OLDEST_APP_VERSION = "latest";
      const wrong = config();
      expect(wrong.oldestAppVersion, "a wrong one is not").toBe(DEFAULT_OLDEST);
      const said = wrong.errors.filter((line: string) =>
        line.startsWith("TR_OLDEST_APP_VERSION"),
      );
      fact("reported", said);
      expect(said, "said once").toHaveLength(1);
      expect(said[0], "without the value typed").not.toContain("latest");
    } finally {
      if (before === undefined) delete process.env.TR_OLDEST_APP_VERSION;
      else process.env.TR_OLDEST_APP_VERSION = before;
    }
  });
});

// Reads the blueprint from disk.
import { readFileSync } from "node:fs";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";

// The guard on render.yaml, the blueprint of the three free services on Render
// (md/plans/insights-service-plan.md, 8.1): the test runner, the website and
// the Insights service. Render reads the file from main on every deploy, and
// Claude has no Render key, so a slip here (a lost DATABASE_URL, a secret
// written into the file) would only show on the live site. Offline: the file
// is read as text by its indentation (the project has no YAML parser, and adds
// none for this).

const BLUEPRINT = readFileSync("render.yaml", "utf8");

// One service: its settings ("plan: free") and its environment variables,
// each with its value or "sync: false" (typed into Render's dashboard).
type Service = {
  name: string;
  settings: Record<string, string>;
  env: Record<string, { value?: string; sync?: string }>;
};

// The services, in the file's order: each starts at "  - type: web".
const SERVICES: Service[] = BLUEPRINT.split(/^ {2}- type: web\r?$/m)
  .slice(1)
  .map((block) => {
    const lines = block
      .split(/\r?\n/)
      .filter((line) => line.trim() && !line.trim().startsWith("#"));
    const settings: Record<string, string> = {};
    const env: Service["env"] = {};
    let key: string | null = null;
    for (const line of lines) {
      // A service setting: four spaces, "name: value".
      const setting = /^ {4}([A-Za-z]+): (.+)$/.exec(line);
      if (setting) settings[setting[1]] = setting[2].trim();
      // A variable: "- key: NAME", then its value or sync on the next lines.
      const variable = /^ {6}- key: (\S+)$/.exec(line);
      if (variable) {
        key = variable[1];
        env[key] = {};
        continue;
      }
      const field = /^ {8}(value|sync): (.+)$/.exec(line);
      if (field && key) env[key][field[1] as "value" | "sync"] = field[2];
    }
    return { name: settings.name, settings, env };
  });

// One service by name; the test fails if it is missing.
function service(name: string): Service {
  const found = SERVICES.find((s) => s.name === name);
  expect(found, `render.yaml has ${name}`).toBeTruthy();
  return found!;
}

test.describe("The Render blueprint (guard)", () => {
  // Three free services, deployed from main.
  test("three free services in frankfurt, each deployed from main on every commit", () => {
    expected(
      "agents-playground-test-runner, agents-playground-app and agents-sandbox-insights; each runtime docker, plan free, region frankfurt, branch main, autoDeployTrigger commit, and a health check",
    );
    fact(
      "services",
      SERVICES.map((s) => s.name),
    );
    expect(
      SERVICES.map((s) => s.name),
      "the three services",
    ).toEqual([
      "agents-playground-test-runner",
      "agents-playground-app",
      "agents-sandbox-insights",
    ]);
    for (const s of SERVICES) {
      expect(s.settings, `${s.name}'s settings`).toMatchObject({
        runtime: "docker",
        plan: "free",
        region: "frankfurt",
        branch: "main",
        autoDeployTrigger: "commit",
      });
      expect(
        s.settings.healthCheckPath,
        `${s.name} has a health check`,
      ).toMatch(/^\//);
    }
  });

  // The website's database, and no secret ever written in the file.
  test("the website keeps its DATABASE_URL, and every secret is typed into Render, never written here", () => {
    expected(
      "agents-playground-app has DATABASE_URL, INSIGHTS_URL and INSIGHTS_SECRET as sync: false; every variable is either a value or sync: false, never both; each token, secret, password, user list, invite code or URL of another service has no value in the file",
    );
    const app = service("agents-playground-app");
    for (const name of ["DATABASE_URL", "INSIGHTS_URL", "INSIGHTS_SECRET"]) {
      expect(app.env[name], `the website keeps ${name}`).toEqual({
        sync: "false",
      });
    }
    const secretLooking =
      /TOKEN|SECRET|PASSWORD|_USERS$|INVITE|DATABASE_URL|INSIGHTS_URL/;
    const typedIn: string[] = [];
    for (const s of SERVICES) {
      for (const [name, entry] of Object.entries(s.env)) {
        expect(
          "value" in entry && "sync" in entry,
          `${s.name} ${name}: a value or sync: false, not both`,
        ).toBe(false);
        if (secretLooking.test(name)) {
          expect(entry, `${s.name} ${name} is typed into Render`).toEqual({
            sync: "false",
          });
          typedIn.push(`${s.name} ${name}`);
        }
      }
    }
    fact("typed into Render", typedIn);
  });

  // The test runner's accounts: the host has no disk, so without a database an
  // account is gone after the next restart (Asaf, 2026-12-20).
  test("the test runner keeps its accounts in a database, and only invited people can sign up", () => {
    expected(
      "agents-playground-test-runner has TR_DATABASE_URL, TR_INVITE_CODE and TR_USERS as sync: false, and TR_SIGNUP_MODE invite",
    );
    const runner = service("agents-playground-test-runner");
    for (const name of ["TR_DATABASE_URL", "TR_INVITE_CODE", "TR_USERS"]) {
      expect(runner.env[name], `the runner keeps ${name}`).toEqual({
        sync: "false",
      });
    }
    expect(runner.env.TR_SIGNUP_MODE, "by invitation only").toEqual({
      value: "invite",
    });
  });

  // The Insights service: its own folder, its own port setting, and the same
  // secret as the website's.
  test("the Insights service is built from its own folder, checked at /health/live, and listens where Render looks", () => {
    expected(
      "agents-sandbox-insights: dockerfilePath ./services/insights/Dockerfile, dockerContext ./services/insights, healthCheckPath /health/live, PORT 10000, HOST 0.0.0.0, INSIGHTS_SECRET sync: false; the website runs node server.js with no port, PORT 10000",
    );
    const insights = service("agents-sandbox-insights");
    expect(insights.settings, "its own folder and check").toMatchObject({
      dockerfilePath: "./services/insights/Dockerfile",
      dockerContext: "./services/insights",
      healthCheckPath: "/health/live",
    });
    expect(insights.env, "Render's port, every interface, the secret").toEqual({
      PORT: { value: "10000" },
      HOST: { value: "0.0.0.0" },
      INSIGHTS_SECRET: { sync: "false" },
    });
    const app = service("agents-playground-app");
    // server.js reads its first argument before PORT, so a port on the
    // command line would hide Render's.
    expect(
      app.settings.dockerCommand,
      "the website starts with no port argument",
    ).toBe("node server.js");
    expect(app.env.PORT, "on Render's port").toEqual({ value: "10000" });
  });

  // The website counts Insights by itself there: the service falls asleep, and
  // visitors met "Insights isn't available right now" (Asaf, 2026-12-27). Both
  // halves are needed: the setting, and the counting file in the image.
  test("the website counts Insights by itself on Render, and its image carries the file that counts", () => {
    expected(
      "agents-playground-app has INSIGHTS_BUILT_IN true; the root .dockerignore leaves services out except services/insights/insights.js, the file bank/insights.js loads",
    );
    expect(
      service("agents-playground-app").env.INSIGHTS_BUILT_IN,
      "the setting is on",
    ).toEqual({ value: '"true"' });
    const ignore = readFileSync(".dockerignore", "utf8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"));
    const kept = "!services/insights/insights.js";
    fact(
      "services in .dockerignore",
      ignore.filter((line) => line.includes("services")),
    );
    expect(ignore, "the services stay out of the image").toContain("services");
    // The last matching line decides, so the exception has to come after.
    expect(
      ignore.indexOf(kept),
      "and the counting file is let in, after that line",
    ).toBeGreaterThan(ignore.indexOf("services"));
    expect(
      readFileSync("bank/insights.js", "utf8"),
      "the file the bank loads",
    ).toContain('require("../services/insights/insights")');
  });
});

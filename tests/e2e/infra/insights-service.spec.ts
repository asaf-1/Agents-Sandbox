// Node's file and path tools, the machine's network addresses, and a socket.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import net from "node:net";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// The Insights service on a port of its own.
import { startInsightsServer } from "../../../framework/helpers/insightsServer";
// The service's counting and its planted faults, the bank's side of them, and
// the practice catalogue.
import {
  FAULTS,
  InvalidInputError,
  insights,
} from "../../../services/insights/insights.js";
import { SERVICE_FAULTS } from "../../../bank/insights.js";
import { BUGS } from "../../../bank/practice.js";

// The guard on the Insights service (services/insights,
// md/plans/insights-service-plan.md, 8.1): it stays a small program with no
// npm packages, it listens only on 127.0.0.1 unless a deploy says otherwise,
// and its planted faults are the three the bank sends. Its security settings
// and network rules in Kubernetes are guarded in
// terraform/tests/guards.tftest.hcl, and the secret by
// tests/backend/api/api-insights-service.spec.ts.

// The repository root, and the service's folder.
const ROOT = path.resolve(__dirname, "..", "..", "..");
const SERVICE = path.join(ROOT, "services", "insights");

// Whether a socket can connect to an address and port, within a second.
function connects(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port });
    const done = (ok: boolean) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(1_000, () => done(false));
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
  });
}

test.describe("The Insights service (guard)", () => {
  // Only Node's own modules: nothing to install, nothing to update, and an
  // image with no npm step.
  test("it uses no npm packages: no package.json, only Node's own modules, and an image with no npm", () => {
    expected(
      "services/insights has no package.json, lock file or node_modules; every require is node:… or the service's own file; the Dockerfile copies the two files by name, never runs npm, and runs as the node user",
    );
    const files = fs.readdirSync(SERVICE);
    fact("files", files);
    for (const name of ["package.json", "package-lock.json", "node_modules"]) {
      expect(files, `no ${name}`).not.toContain(name);
    }
    const required = files
      .filter((name) => name.endsWith(".js"))
      .flatMap((name) =>
        [
          ...fs
            .readFileSync(path.join(SERVICE, name), "utf8")
            .matchAll(/require\(\s*["']([^"']+)["']\s*\)/g),
        ].map((match) => match[1]),
      );
    fact("requires", required);
    for (const module of required) {
      expect(module, `${module} is Node's own or the service's`).toMatch(
        /^(node:[a-z_/]+|\.\/[a-z-]+)$/,
      );
    }
    const dockerfile = fs.readFileSync(
      path.join(SERVICE, "Dockerfile"),
      "utf8",
    );
    const steps = dockerfile
      .split(/\r?\n/)
      .filter((line) => line.trim() && !line.trim().startsWith("#"));
    expect(steps.join("\n"), "no npm in the image").not.toMatch(/\bnpm\b/);
    expect(steps, "only the two files are copied").toContain(
      "COPY insights.js server.js ./",
    );
    expect(steps, "never as root").toContain("USER node");
  });

  // 127.0.0.1 unless HOST says otherwise, like the bank (server.js).
  test("with no HOST set it listens on 127.0.0.1 only", async () => {
    expected(
      "started without HOST: it says it listens on 127.0.0.1, answers there, and refuses this machine's other addresses",
    );
    const service = await startInsightsServer({ defaultHost: true });
    try {
      fact("printed", service.output().trim());
      expect(service.output(), "it says where it listens").toContain(
        `listening on http://127.0.0.1:${service.port}`,
      );
      expect(
        await connects("127.0.0.1", service.port),
        "it answers on 127.0.0.1",
      ).toBe(true);
      // The machine's other IPv4 addresses, if it has any (a runner does).
      const others = Object.values(os.networkInterfaces())
        .flat()
        .filter(
          (address) =>
            address && address.family === "IPv4" && !address.internal,
        )
        .map((address) => address!.address);
      fact("other addresses", others);
      for (const address of others) {
        expect(
          await connects(address, service.port),
          `nothing answers on ${address}`,
        ).toBe(false);
      }
    } finally {
      await service.stop();
    }
  });

  // The bank sends the faults armed for its caller; the service takes only
  // its own, and each is a planted bug of the catalogue.
  test("the bank and the service agree on the service's planted faults, and the service takes no others", () => {
    expected(
      "the bank's SERVICE_FAULTS equal the service's FAULTS; each is a REPORT bug in bank/practice.js and off by default in server.js; another bug's name, a repeat or a non-list is refused with an error on faults",
    );
    const service = [...FAULTS].sort();
    fact("faults", service);
    expect([...SERVICE_FAULTS].sort(), "the bank sends the same three").toEqual(
      service,
    );
    const serverJs = fs.readFileSync(path.join(ROOT, "server.js"), "utf8");
    for (const flag of service) {
      const bug = BUGS.find((row: { flag: string }) => row.flag === flag);
      expect(bug, `${flag} is in the practice catalogue`).toBeTruthy();
      expect(bug.verdict, `${flag} is a fault to report`).toBe("REPORT");
      expect(serverJs, `${flag} is off for every visitor`).toContain(
        `  ${flag}: false,`,
      );
    }
    const month = new Date().toISOString().slice(0, 7);
    // A planted bug that lives elsewhere, read from the catalogue rather than
    // written here, so the test runner's knowledge base never ties this guard
    // to that bug (scripts/test-runner/build-knowledge.js).
    const elsewhere = BUGS.find(
      (row: { flag: string }) => !FAULTS.has(row.flag),
    ).flag;
    for (const [what, faults] of [
      ["another bug's name", [elsewhere]],
      ["the same name twice", [service[0], service[0]]],
      ["a name, not a list", service[0]],
    ] as const) {
      let refused: unknown = null;
      try {
        insights({ month, transactions: [], faults });
      } catch (error) {
        refused = error;
      }
      expect(refused, `${what} is refused`).toBeInstanceOf(InvalidInputError);
      expect(
        Object.keys((refused as { errors: object }).errors),
        `${what}: the error names faults`,
      ).toEqual(["faults"]);
    }
  });
});

// Reads openapi.json from disk, so answers can be checked against the contract.
import { readFileSync } from "node:fs";
// Ajv checks a JSON value against a JSON Schema.
import Ajv2020 from "ajv/dist/2020";
// Playwright's types, and its test tools with the [RESULT] block printed after
// every test.
import type { APIRequestContext } from "@playwright/test";
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// Signs up a customer of the test's own.
import { signUpCustomer } from "../../../framework/helpers/bank";

// The phone app and the bank are two versions (Part 10 of
// md/plans/mobile-app-plan.md). The app sends X-App-Version on every call;
// the bank serves apps from its oldestAppVersion (GET /api/bank/status) up,
// refuses an older one with 426 APP_TOO_OLD, and answers callers that send no
// header (the website, curl) as usual. These tests only read, on customers of
// their own, so no two tests share data.

// Load the OpenAPI document once and teach Ajv its schemas.
const openApiSpec = JSON.parse(readFileSync("bank/openapi.json", "utf8"));
const ajv = new Ajv2020({
  strict: false,
  allErrors: true,
  validateSchema: false,
});
ajv.addSchema(openApiSpec, "openapi.json");

// Checks one answer against a named schema in openapi.json, and prints Ajv's
// errors when it does not match.
function expectSchema(schemaName: string, body: unknown) {
  const validate = ajv.compile({
    $ref: `openapi.json#/components/schemas/${schemaName}`,
  });
  expect(validate(body), JSON.stringify(validate.errors, null, 2)).toBe(true);
}

// The oldest app version the bank serves, read from the bank itself (never
// written into the test).
async function oldestVersion(request: APIRequestContext): Promise<string> {
  const response = await request.get("/api/bank/status");
  expect(response.status(), "the bank's status answers").toBe(200);
  const { oldestAppVersion } = await response.json();
  fact("bank's oldest app version", oldestAppVersion);
  return oldestAppVersion;
}

// A version just older than this one (1.0.0 → 0.999.999, 2.3.0 → 2.2.999),
// and one newer (its major plus one).
function olderThan(version: string): string {
  const parts = version.split(".").map(Number);
  const last = parts.map((n) => n > 0).lastIndexOf(true);
  if (last === -1) throw new Error(`nothing is older than ${version}`);
  return parts
    .map((n, i) => (i < last ? n : i === last ? n - 1 : 999))
    .join(".");
}
function newerThan(version: string): string {
  return `${Number(version.split(".")[0]) + 1}.0.0`;
}

// The app's header, with a version.
const app = (version: string) => ({ "X-App-Version": version });

test.describe("Bank app versions (X-App-Version)", () => {
  // The bank says which app versions it serves, in the shape the contract
  // gives, so the app and the runbook can read it.
  test("status names the oldest app version the bank serves", async ({
    request,
  }) => {
    expected(
      "GET /api/bank/status: 200, matches BankStatusResponse, oldestAppVersion like 1.2.3",
    );
    const response = await request.get("/api/bank/status");
    expect(response.status()).toBe(200);
    const body = await response.json();
    expectSchema("BankStatusResponse", body);
    fact("oldestAppVersion", body.oldestAppVersion);
    expect(body.oldestAppVersion, "three whole numbers with dots").toMatch(
      /^\d+\.\d+\.\d+$/,
    );
  });

  // The website and curl send no header, and an app at the oldest version or
  // newer is served: nothing changes for any of them.
  test("no header, the oldest version and a newer one are all answered as usual", async ({
    request,
  }) => {
    expected(
      "signed in, GET /api/bank/me answers 200 with the same customer: with no X-App-Version, with the oldest version, and with a newer one",
    );
    const customer = await signUpCustomer(request, "Version Customer");
    const oldest = await oldestVersion(request);

    // Each caller in turn, on the same customer's session.
    for (const [who, headers] of [
      ["no header (the website)", {}],
      [`the oldest version (${oldest})`, app(oldest)],
      [`a newer version (${newerThan(oldest)})`, app(newerThan(oldest))],
    ] as const) {
      await test.step(who, async () => {
        const me = await request.get("/api/bank/me", { headers });
        expect(me.status(), `${who}: answered as usual`).toBe(200);
        expect((await me.json()).user.id, `${who}: the same customer`).toBe(
          customer.id,
        );
      });
    }
  });

  // An app older than the bank serves is refused before any route, with both
  // versions so it can show them; the customer's session is untouched.
  test("an older app gets 426 APP_TOO_OLD with both versions, and its session still works", async ({
    request,
  }) => {
    expected(
      "signed in, GET /api/bank/accounts with an older X-App-Version: 426, code APP_TOO_OLD, the sent and the oldest version, matches BankAppTooOld; the same call with no header: 200",
    );
    await signUpCustomer(request, "Old App Customer");
    const oldest = await oldestVersion(request);
    const old = olderThan(oldest);
    fact("sent", old);

    // Refused, with what the app needs to show "Update required".
    const refused = await request.get("/api/bank/accounts", {
      headers: app(old),
    });
    expect(refused.status(), "an app older than the bank serves").toBe(426);
    const body = await refused.json();
    expectSchema("BankAppTooOld", body);
    expect(body.code).toBe("APP_TOO_OLD");
    expect(body.appVersion, "the version the app sent").toBe(old);
    expect(body.oldestAppVersion, "the oldest the bank serves").toBe(oldest);
    fact("message", body.message);

    // The refusal changed nothing: the same session reads the accounts.
    const accounts = await request.get("/api/bank/accounts");
    expect(accounts.status(), "the session still works").toBe(200);
  });

  // An old app must still be able to ask the bank which version it needs,
  // and the hosts' health checks never depend on who asks.
  test("status and the health checks still answer an older app", async ({
    request,
  }) => {
    expected(
      "with an older X-App-Version: GET /api/bank/status 200 with oldestAppVersion, /api/bank/health/live 200, /api/bank/health/ready 200",
    );
    const oldest = await oldestVersion(request);
    const headers = app(olderThan(oldest));

    const status = await request.get("/api/bank/status", { headers });
    expect(status.status(), "status answers an old app").toBe(200);
    expect((await status.json()).oldestAppVersion).toBe(oldest);
    for (const path of ["/api/bank/health/live", "/api/bank/health/ready"]) {
      const health = await request.get(path, { headers });
      expect(health.status(), `${path} answers an old app`).toBe(200);
    }
  });

  // A header that is not a version is a mistake to name, never a guess.
  test("a header that is not like 1.2.3 gets 400, naming X-App-Version", async ({
    request,
  }) => {
    expected(
      "GET /api/bank/me with X-App-Version '1.0' and 'latest': 400 VALIDATION_FAILED, errors name X-App-Version",
    );
    for (const sent of ["1.0", "latest"]) {
      await test.step(`X-App-Version: ${sent}`, async () => {
        const response = await request.get("/api/bank/me", {
          headers: app(sent),
        });
        expect(response.status(), `'${sent}' is not a version`).toBe(400);
        const body = await response.json();
        expectSchema("BankError", body);
        expect(body.code).toBe("VALIDATION_FAILED");
        expect(Object.keys(body.errors), "the header is named").toEqual([
          "X-App-Version",
        ]);
      });
    }
  });
});

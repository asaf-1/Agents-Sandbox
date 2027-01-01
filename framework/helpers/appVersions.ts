// Versions like 1.2.3, for the tests of the two phone apps: the bank and the
// test runner each refuse an app older than they serve
// (tests/backend/api/api-bank-app-version.spec.ts, tests/runner/api/runner-app-version.spec.ts).
// The oldest version is always read from the server, never written in a test.

// A version just older than this one (1.0.0 → 0.999.999, 2.3.0 → 2.2.999).
export function olderThan(version: string): string {
  const parts = version.split(".").map(Number);
  const last = parts.map((n) => n > 0).lastIndexOf(true);
  if (last === -1) throw new Error(`nothing is older than ${version}`);
  return parts
    .map((n, i) => (i < last ? n : i === last ? n - 1 : 999))
    .join(".");
}

// A newer one: its first number plus one.
export function newerThan(version: string): string {
  return `${Number(version.split(".")[0]) + 1}.0.0`;
}

// The header an app sends its version in.
export const appHeader = (version: string) => ({ "X-App-Version": version });

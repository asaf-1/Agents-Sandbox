// The test data helpers every kind of test shares: a unique email, a unique
// run key, and the password every new test customer gets. Nothing here
// imports Playwright, so the phone tests (WebdriverIO, tests/mobile/) use the
// very same ones as the website's tests. framework/helpers/bank.ts re-exports
// them, so its imports stay as they were.

// The password every new test customer gets.
export const PASSWORD = "practice123";

// Counts the emails made by this worker, so two in the same millisecond differ.
let counter = 0;

// A new email nobody has used: the prefix, the time, the worker's process id,
// the counter and a random tail.
export function uniqueEmail(prefix: string): string {
  counter += 1;
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${process.pid}-${counter}-${random}@example.test`;
}

// A unique runKey for arming planted bugs in one test only.
export function uniqueRunKey(prefix: string): string {
  return `${prefix}-${Date.now()}-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
}

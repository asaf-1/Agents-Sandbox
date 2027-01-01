// The test data helpers every kind of test shares: a unique email, a unique
// run key, and the password every new test customer gets. Nothing here
// imports Playwright, so the phone tests (WebdriverIO, tests/mobile/) use the
// very same ones as the website's tests. framework/helpers/bank.ts re-exports
// them, so its imports stay as they were.

// The password every new test customer gets.
export const PASSWORD = "practice123";

// Counts the emails and run keys made by this worker, so two in the same
// millisecond differ.
let counter = 0;

// A new email nobody has used: the prefix, the time, the worker's process id,
// the counter and a random tail.
export function uniqueEmail(prefix: string): string {
  counter += 1;
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${process.pid}-${counter}-${random}@example.test`;
}

// A unique name for one test only: the runKey that arms its planted bugs, or the
// Idempotency-Key of its payment. It starts with the flow under test, like
// transfer-mycomeen-pfc-1: the flow, the time and the worker's process id (both
// in base 36, so they stay short), and the counter. Two workers never share a
// process id, and one worker never repeats a count.
export function uniqueRunKey(flow: string): string {
  counter += 1;
  return `${flow}-${Date.now().toString(36)}-${process.pid.toString(36)}-${counter}`;
}

// A memo or a name no other test writes, so a test finds only its own rows.
export function memoFor(what: string): string {
  return `${what} ${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

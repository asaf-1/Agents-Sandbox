// The [RESULT] block for the phone tests (WebdriverIO), laid out like the
// Playwright one (framework/fixtures/resultBlock.ts): the test, its status,
// what it expected, each API call it made and the status that came back, and
// the values it checked. framework/mobile/wdio.conf.ts starts a record
// before each test and prints the block after it, passed or failed.

// Where a test's file is, relative to the repository.
import path from "node:path";

// One API call, ready to print.
type Call = { method: string; path: string; http: string };

// What the running test has recorded so far.
type TestRecord = {
  expected: string;
  calls: Call[];
  facts: string[];
  steps: string[];
};

// One test runs at a time in a worker, so one record is enough. It is null
// between tests, so nothing recorded outside a test lands in the next one.
let current: TestRecord | null = null;

// The repository root, for short file paths.
const ROOT = path.resolve(__dirname, "..", "..");

// A new, empty record for the test that is starting.
export function startRecord(): void {
  current = { expected: "", calls: [], facts: [], steps: [] };
}

// The test says what it checks, in a few words. It is printed as "expected".
export function expected(text: string): void {
  if (current) current.expected = text;
}

// The test adds a value it used or checked, like an email or a run key.
export function fact(label: string, value: unknown): void {
  if (current) current.facts.push(row(label, text(value)));
}

// One API call the test's helpers made, and the status that came back.
export function recordCall(method: string, url: string, http: string): void {
  if (current) current.calls.push({ method, path: pathOf(url), http });
}

// A named step of the test: printed as it starts, so a failure shows which
// step it was in, and kept for the block.
export async function step<T>(name: string, run: () => Promise<T>): Promise<T> {
  if (current) current.steps.push(name);
  console.log(`  step: ${name}`);
  return run();
}

// Checks a plain value (a number, a word the server answered), with what it means
// when it is wrong. WebdriverIO's own expect() takes a message only for things
// on the screen.
export function expectSame<T>(actual: T, wanted: T, message: string): void {
  if (Object.is(actual, wanted)) return;
  throw new Error(`${message} (got ${text(actual)}, not ${text(wanted)})`);
}

// What WebdriverIO's afterTest hook knows about the test that just ended.
export type EndedTest = {
  title: string;
  file?: string;
  passed: boolean;
  error?: { message?: string };
};

// The whole block as one string, then the record is cleared.
export function finishRecord(test: EndedTest): string {
  const rec = current ?? { expected: "", calls: [], facts: [], steps: [] };
  current = null;
  const lines = [row("test", test.title)];
  if (test.file) lines.push(row("spec", shortPath(test.file)));
  lines.push(row("status", test.passed ? "PASSED" : "FAILED"));
  lines.push(row("expected", rec.expected));
  // A failed test gets the first line of its error and the step it was in.
  if (!test.passed) {
    const message = (test.error?.message ?? "").replace(
      /\u001b\[[0-9;]*m/g,
      "",
    );
    lines.push(
      row(
        "error",
        shorten(message.split("\n").find((l) => l.trim()) ?? "", 160),
      ),
    );
    if (rec.steps.length)
      lines.push(row("in step", rec.steps[rec.steps.length - 1]));
  }
  lines.push(...callLines(rec.calls));
  lines.push(...rec.facts);
  // A 42-character line on top with [RESULT] in the middle, and a plain one at
  // the bottom, like the Playwright block.
  const top = `${"=".repeat(16)} [RESULT] ${"=".repeat(16)}`;
  const bottom = "=".repeat(42);
  return ["", top, ...lines.map((line) => `  ${line}`), bottom, ""].join("\n");
}

// The calls: one reads as "request" and "http", several as a numbered list.
function callLines(calls: Call[]): string[] {
  if (calls.length === 0) return [row("request", "-")];
  if (calls.length === 1) {
    return [
      row("request", `${calls[0].method} ${calls[0].path}`),
      row("http", calls[0].http),
    ];
  }
  const shown = calls
    .slice(0, 50)
    .map(
      (c, i) =>
        `  ${String(i + 1).padStart(2)}. ${c.method} ${c.path} -> ${c.http}`,
    );
  const more = calls.length > 50 ? [`  + ${calls.length - 50} more`] : [];
  return [row("calls", calls.length), ...shown, ...more];
}

// The path and query of an address, with any secret-looking value hidden.
function pathOf(url: string): string {
  const parsed = new URL(url);
  for (const name of [...parsed.searchParams.keys()]) {
    if (/token|key|secret|password/i.test(name) && name !== "runKey") {
      parsed.searchParams.set(name, "***");
    }
  }
  return `${parsed.pathname}${parsed.search}`;
}

// A test file's path from the repository root, with forward slashes.
function shortPath(file: string): string {
  return path.relative(ROOT, file).replace(/\\/g, "/");
}

// A value as one short line: "-" for nothing, JSON for an object.
function text(value: unknown): string {
  if (value === undefined || value === null || value === "") return "-";
  if (typeof value === "string")
    return shorten(value.replace(/\s*\n\s*/g, " "), 160);
  if (typeof value === "object") return shorten(JSON.stringify(value), 160);
  return String(value);
}

// "label     : value", with the labels lined up.
function row(label: string, value: unknown): string {
  return `${label.padEnd(10)}: ${value}`.trimEnd();
}

// Cuts a long value and adds "...".
function shorten(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max)}...` : value;
}

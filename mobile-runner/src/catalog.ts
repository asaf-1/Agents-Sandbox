// The list of things to run: what each one is called, which category it sits
// under, which dropdown choice it fits, and about how long it takes. The same
// rules and words as the runner's page (test-runner/public/app.js), which the
// lists below are copied from.

// The runner's types, the icons and colours, and a run's words.
import type { Flow, Run } from "./api";
import type { IconName } from "./icons";
import type { Tone } from "./theme";
import { capital, count, flowIdOf, isActive, secondsOf } from "./runs";

// --- The three levels ------------------------------------------------------------

export type Level = Flow["kind"];
export const LEVELS: {
  kind: Level;
  label: string;
  one: string;
  many: string;
}[] = [
  { kind: "group", label: "Suites", one: "suite", many: "suites" },
  { kind: "spec", label: "Pages", one: "page", many: "pages" },
  { kind: "suite", label: "Single checks", one: "check", many: "checks" },
];

// --- Categories ------------------------------------------------------------------

// The categories the suites sit under, in this order; a suite with another
// category joins Other.
type Category = { key: string; label: string; icon: IconName };
const SUITE_CATEGORIES: Category[] = [
  { key: "functional", label: "Functional", icon: "check" },
  { key: "non-functional", label: "Non-Functional", icon: "shield" },
  { key: "performance", label: "Performance (k6)", icon: "gauge" },
  { key: "agents", label: "AI Agents", icon: "cpu" },
  { key: "mobile", label: "Mobile", icon: "phone" },
  { key: "other", label: "Other", icon: "layers" },
];

// The categories pages and single checks sit under: the first one whose test
// matches the name. Other matches everything left.
type Area = Category & { tone: Tone; test: RegExp };
const AREAS: Area[] = [
  {
    key: "bank-screens",
    label: "Bank screens",
    icon: "bank",
    tone: "plain",
    test: /^app:react-bank/,
  },
  {
    key: "bank-api",
    label: "Bank API",
    icon: "server",
    tone: "cyan",
    test: /^app:api-bank/,
  },
  {
    key: "faults",
    label: "Planted faults",
    icon: "bug",
    tone: "warn",
    test: /^app:bank-.*-?bugs|^app:(api|react)-practice/,
  },
  {
    key: "react",
    label: "React app",
    icon: "layout",
    tone: "info",
    test: /^app:/,
  },
  {
    key: "classic",
    label: "Classic site",
    icon: "globe",
    tone: "infra",
    test: /^(smoke|sanity|functional|contract|nonfunctional|generated|e2e):/,
  },
  {
    key: "agents",
    label: "Agent scenarios",
    icon: "cpu",
    tone: "ok",
    test: /^scenarios:/,
  },
  {
    key: "visual",
    label: "Visual snapshots",
    icon: "image",
    tone: "infra",
    test: /^visual:/,
  },
  { key: "other", label: "Other", icon: "file", tone: "plain", test: /^/ },
];

// Each suite's own icon and colour.
const SUITE_ICONS: Record<string, { icon: IconName; tone: Tone }> = {
  "group-smoke": { icon: "play", tone: "ok" },
  "group-sanity": { icon: "flask", tone: "cyan" },
  "group-regression": { icon: "refresh", tone: "info" },
  "group-functional": { icon: "check", tone: "ok" },
  "group-api": { icon: "server", tone: "cyan" },
  "group-python-api": { icon: "python", tone: "cyan" },
  "group-e2e": { icon: "layout", tone: "plain" },
  "group-python-e2e": { icon: "python", tone: "plain" },
  "group-seeded-defects": { icon: "bug", tone: "warn" },
  "group-visual": { icon: "image", tone: "infra" },
  "group-unit": { icon: "box", tone: "ok" },
  "group-nonfunctional": { icon: "shield", tone: "info" },
  "group-infra": { icon: "grid", tone: "infra" },
  "group-perf-baseline": { icon: "gauge", tone: "info" },
  "group-perf-load": { icon: "users", tone: "info" },
  "group-perf-stress": { icon: "gauge", tone: "warn" },
  "group-perf-spike": { icon: "split", tone: "warn" },
  "group-perf-soak": { icon: "clock", tone: "info" },
  "group-perf-breakpoint": { icon: "alert", tone: "warn" },
  "group-agents": { icon: "cpu", tone: "warn" },
  "group-mobile": { icon: "phone", tone: "info" },
  "group-mobile-smoke": { icon: "play", tone: "ok" },
  "group-mobile-sanity": { icon: "flask", tone: "cyan" },
  "group-mobile-python": { icon: "python", tone: "info" },
};

// The categories of a level, and the one a flow sits under.
export function categoriesOf(level: Level): Category[] {
  return level === "group" ? SUITE_CATEGORIES : AREAS;
}
function areaOf(flow: Flow): Area {
  return (
    AREAS.find((area) => area.test.test(flow.name)) ?? AREAS[AREAS.length - 1]
  );
}
export function categoryOf(flow: Flow): string {
  if (flow.kind !== "group") return areaOf(flow).key;
  return SUITE_CATEGORIES.some((known) => known.key === flow.category)
    ? String(flow.category)
    : "other";
}

// A flow's icon: a suite's own, a page's category, a target for a single check.
export function iconOf(flow: Flow): { icon: IconName; tone: Tone } {
  if (flow.kind === "group")
    return SUITE_ICONS[flow.id] ?? { icon: "layers", tone: "plain" };
  const area = areaOf(flow);
  return {
    icon: flow.kind === "suite" ? "target" : area.icon,
    tone: area.tone,
  };
}

// --- Names -----------------------------------------------------------------------

// Words that are written their own way.
const WORDS: Record<string, string> = {
  api: "API",
  graphql: "GraphQL",
  a11y: "accessibility",
  rbac: "RBAC",
  csv: "CSV",
  ui: "UI",
  openapi: "OpenAPI",
  tanstack: "TanStack",
  cta: "call to action",
  rhf: "React Hook Form",
  zod: "Zod",
  react: "React",
  e2e: "end to end",
  nonfunctional: "non-functional",
  idor: "IDOR",
  csp: "CSP",
};

// "react-bank-shop" becomes "React bank shop".
function humanize(text: string): string {
  return capital(
    text
      .split(/[-_+\s]+/)
      .filter(Boolean)
      .map((word) => WORDS[word.toLowerCase()] ?? word.toLowerCase())
      .join(" "),
  );
}

// A flow in plain words: its own label, or a single check's title, or the
// page's name without the prefixes its category already says.
export function labelOf(flow: Flow): string {
  if (flow.label) return flow.label;
  if (flow.kind === "suite") {
    if (flow.title) return flow.title;
    const mark = flow.name.indexOf(" > ");
    if (mark !== -1) return humanize(flow.name.slice(mark + 3));
  }
  const rest = flow.name
    .slice(flow.name.indexOf(":") + 1)
    .replace(/^react-bank-/, "")
    .replace(/^api-bank-?/, "")
    .replace(/^bank-/, "");
  return humanize(rest || "core");
}

// What it checks, in a sentence.
export function summaryOf(flow: Flow): string {
  return capital(flow.summary || flow.description || "");
}

// The page a single check is in.
export function pageOf(flow: Flow, flows: Flow[]): Flow | undefined {
  if (flow.kind !== "suite" || !flow.path) return undefined;
  return flows.find(
    (other) => other.kind === "spec" && other.path === flow.path,
  );
}

// "5 tests", or what it is when nobody can count them before it runs.
export function testsOf(flow: Flow): string {
  if (flow.testCount !== null && flow.testCount !== undefined)
    return count(flow.testCount, "test", "tests");
  if (flow.runner === "vitest") return "Unit tests";
  return flow.runner === "k6" ? "Load test" : "Count unknown";
}

// --- Finding ---------------------------------------------------------------------

// The dropdown's choices. A type fits by the test's kind; a part of the bank
// fits by the page's name, for pages and single checks only.
type Pick = {
  key: string;
  label: string;
  page?: RegExp;
  suites?: string[];
  runner?: string;
  tag?: string;
};
const TYPES: Pick[] = [
  {
    key: "e2e",
    label: "E2E screens",
    page: /^app:react-|^(smoke|sanity):|^e2e:/,
    suites: ["group-e2e", "group-python-e2e"],
  },
  { key: "ui-only", label: "UI-only", tag: "ui-only" },
  {
    key: "api",
    label: "API",
    page: /^app:api-|^contract:/,
    suites: ["group-api", "group-python-api"],
  },
  {
    key: "faults",
    label: "Planted faults",
    page: /^app:bank-.*-?bugs|^app:(api|react)-practice/,
    suites: ["group-seeded-defects"],
  },
  { key: "python", label: "Python", runner: "pytest" },
  {
    key: "visual",
    label: "Visual",
    page: /^visual:/,
    runner: "playwright-visual",
  },
  {
    key: "a11y",
    label: "Accessibility",
    page: /a11y|^nonfunctional:/,
    suites: ["group-nonfunctional"],
  },
  {
    key: "smoke",
    label: "Smoke & sanity",
    page: /^(canary|smoke|sanity):|-(smoke|sanity)( |$)/,
    suites: ["group-smoke", "group-sanity"],
  },
  { key: "infra", label: "Infra", page: /^infra:/, suites: ["group-infra"] },
  {
    key: "agents",
    label: "AI agents",
    page: /^scenarios:/,
    suites: ["group-agents"],
  },
  { key: "k6", label: "Load (k6)", runner: "k6" },
  { key: "unit", label: "Unit", runner: "vitest" },
  {
    key: "mobile",
    label: "Mobile",
    suites: [
      "group-mobile",
      "group-mobile-smoke",
      "group-mobile-sanity",
      "group-mobile-python",
    ],
  },
];
const PARTS: Pick[] = [
  {
    key: "backoffice",
    label: "Back office",
    page: /backoffice|back-office|staff|react-users|rbac/,
  },
  {
    key: "accounts",
    label: "Accounts & transfers",
    page: /account|money|transfer|payee|connected/,
  },
  { key: "cards", label: "Cards", page: /card/ },
  { key: "bills", label: "Bills & loans", page: /bill|loan|schedul/ },
  { key: "rules", label: "Rules", page: /rules/ },
  { key: "shop", label: "Shop & orders", page: /shop|order|product/ },
  { key: "markets", label: "Markets & coins", page: /market|trading|wallet/ },
  {
    key: "developer",
    label: "Developer & API keys",
    page: /(^|-)keys?(-|$)|developer|graphql|openapi|schema|client-limits|governance/,
  },
  {
    key: "security",
    label: "Sign-in & security",
    page: /sign-?in|signup|security|session|devices|auth|lost-answer/,
  },
  {
    key: "support",
    label: "Support & messages",
    page: /support|request|notification/,
  },
  {
    key: "profile",
    label: "Profile & settings",
    page: /profile|settings|locale|your-date/,
  },
  { key: "practice", label: "Practice guide", page: /practice/ },
  {
    key: "home",
    label: "Home & menus",
    page: /home|nav-groups|shell|not-found|react-flows/,
  },
];

// A page's name, for a page or for a single check inside it.
function pageName(flow: Flow): string {
  return flow.name.split(" > ")[0];
}
function fitsType(flow: Flow, type: Pick): boolean {
  if (type.tag) return (flow.tags ?? []).includes(type.tag);
  if (type.runner && flow.runner === type.runner) return true;
  if (flow.kind === "group") return (type.suites ?? []).includes(flow.id);
  return !!type.page && type.page.test(pageName(flow));
}
function fitsPart(flow: Flow, part: Pick): boolean {
  const name = pageName(flow);
  return (
    flow.kind !== "group" &&
    !!part.page?.test(name.slice(name.indexOf(":") + 1))
  );
}

// Whether a flow fits the dropdown's choice ("type:api", "part:cards", or ""
// for all).
export function fits(flow: Flow, pick: string): boolean {
  if (!pick) return true;
  const [line, key] = pick.split(":");
  const choice = (line === "type" ? TYPES : PARTS).find(
    (one) => one.key === key,
  );
  if (!choice) return true;
  return line === "type" ? fitsType(flow, choice) : fitsPart(flow, choice);
}

// Whether every word typed is somewhere in the flow's names, page or tags.
export function matches(flow: Flow, typed: string): boolean {
  const words = typed.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const all = [
    flow.id,
    flow.name,
    labelOf(flow),
    flow.summary,
    flow.title,
    flow.description,
    flow.area,
    areaOf(flow).label,
    flow.runner,
    ...(flow.tags ?? []),
  ]
    .join(" ")
    .toLowerCase();
  return words.every((word) => all.includes(word));
}

// The dropdown's list for a level: each choice with how many it would show,
// empty ones left out.
export type Option = { value: string; label: string; note?: string };
export function pickOptions(
  level: Level,
  flows: Flow[],
): { heading?: string; options: Option[] }[] {
  const many = LEVELS.find((one) => one.kind === level)!.many;
  const choices = (line: "type" | "part", list: Pick[]) =>
    list
      .map((one) => {
        const value = `${line}:${one.key}`;
        const found = flows.filter((flow) => fits(flow, value)).length;
        return { value, label: one.label, note: String(found), found };
      })
      .filter((one) => one.found > 0);
  const groups: { heading?: string; options: Option[] }[] = [
    {
      options: [
        { value: "", label: `All ${many}`, note: String(flows.length) },
      ],
    },
    {
      heading: level === "group" ? undefined : "Type",
      options: choices("type", TYPES),
    },
  ];
  if (level !== "group")
    groups.push({
      heading: "Part of the bank",
      options: choices("part", PARTS),
    });
  return groups.filter((group) => group.options.length);
}

// --- How long it takes ---------------------------------------------------------------

// What the estimate adds up, in seconds: starting a machine, one test, merging
// the reports, and the Android emulator's own slower numbers.
const SETUP = 75;
const PER_TEST = 4;
const MERGE = 45;
const PHONE_SETUP = 660;
const PER_PHONE_TEST = 24;

// Tests that drive an Android phone, not a browser.
export function isPhoneFlow(flow: Flow): boolean {
  return flow.runner === "appium" || flow.runner === "appium-python";
}

// The newest run of a flow.
export function lastRunOf(flow: Flow, runs: Run[]): Run | undefined {
  return runs.find((run) => flowIdOf(run) === flow.id);
}

// About how long a run takes: as long as last time when it finished then,
// otherwise worked out from the number of tests and machines.
export function estimate(
  flow: Flow,
  runs: Run[],
  shards?: number,
): { seconds: number; lastTime: boolean } {
  const last = lastRunOf(flow, runs);
  if (
    last &&
    !isActive(last) &&
    (last.outcome === "passed" || last.outcome === "failed")
  )
    return { seconds: secondsOf(last), lastTime: true };
  const tests = flow.testCount ?? 0;
  if (flow.runner === "vitest") return { seconds: SETUP, lastTime: false };
  if (flow.runner === "k6")
    return { seconds: SETUP + (flow.seconds ?? 0), lastTime: false };
  if (isPhoneFlow(flow))
    return { seconds: PHONE_SETUP + tests * PER_PHONE_TEST, lastTime: false };
  const machines = shards ?? machinesFor(flow);
  return {
    seconds:
      SETUP +
      Math.ceil((tests * PER_TEST) / machines) +
      (machines > 1 ? MERGE : 0),
    lastTime: false,
  };
}

// How many machines share the tests: the number asked for, up to what the flow
// allows and never more than 8.
export function machinesFor(flow: Flow, asked?: number): number {
  const most = Math.max(1, Math.min(flow.maxShards ?? 1, 8));
  return asked ? Math.min(asked, most) : most;
}

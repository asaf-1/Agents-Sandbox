// What a run is called, how it stands, and how long it took, in the same words
// as the runner's page (test-runner/public/app.js).

// The runner's types, and the icons and colours an outcome wears.
import type { Job, Outcome, Run } from "./api";
import type { IconName } from "./icons";
import type { Tone } from "./theme";

// Each outcome's words, icon and colour.
export const OUTCOMES: Record<
  Outcome,
  { label: string; icon: IconName; tone: Tone }
> = {
  passed: { label: "Passed", icon: "check", tone: "ok" },
  failed: { label: "Failed", icon: "x", tone: "bad" },
  infra: { label: "Pipeline problem", icon: "alert", tone: "infra" },
  cancelled: { label: "Cancelled", icon: "x", tone: "warn" },
  running: { label: "Running", icon: "clock", tone: "info" },
  queued: { label: "Queued", icon: "clock", tone: "info" },
};

// --- Words for numbers and times -----------------------------------------------

// "1 run", "5 runs".
export function count(value: number, one: string, many: string): string {
  return `${value.toLocaleString("en-US")} ${value === 1 ? one : many}`;
}

// "45s", "1m 05s", "2h 10m".
export function clock(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  const pad = (value: number) => String(value).padStart(2, "0");
  if (whole < 60) return `${whole}s`;
  if (whole < 3600) return `${Math.floor(whole / 60)}m ${pad(whole % 60)}s`;
  return `${Math.floor(whole / 3600)}h ${pad(Math.floor((whole % 3600) / 60))}m`;
}

// "under a minute", "about 6 minutes".
export function roughly(seconds: number): string {
  if (seconds < 50) return "under a minute";
  if (seconds < 100) return "about a minute";
  return `about ${Math.round(seconds / 60)} minutes`;
}

// "12s ago", "5m ago", "2h ago", then the date.
export function ago(when: string): string {
  const at = Date.parse(when);
  if (!Number.isFinite(at)) return "";
  const seconds = Math.round((Date.now() - at) / 1000);
  if (seconds < 0) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}h ago`;
  return new Date(at).toLocaleDateString();
}

// "45%", or a dash when there is nothing to divide.
export function percent(value: number | null): string {
  return value === null || !Number.isFinite(value) ? "—" : `${value}%`;
}

// "18 KB", "1.2 MB".
export function size(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// The first letter as a capital.
export function capital(text: string): string {
  return text ? text[0].toUpperCase() + text.slice(1) : "";
}

// --- A run -----------------------------------------------------------------------

// Still going: queued or running.
export function isActive(run: Run): boolean {
  return run.status !== "completed";
}

// The parts of a run's title. The pipeline writes it as
// "<flow id> · #<code> · requested by <name>"; a run started on GitHub itself
// may have any title.
const REQUESTED_BY = " · requested by ";
export function flowIdOf(run: Run): string {
  const head = run.displayTitle.split(" · ")[0].trim();
  return /^[a-z0-9][a-z0-9-]*$/.test(head) ? head : "";
}
export function requesterOf(run: Run): string {
  const at = run.displayTitle.indexOf(REQUESTED_BY);
  return at > 0 ? run.displayTitle.slice(at + REQUESTED_BY.length).trim() : "";
}
export function titleOf(run: Run): string {
  return run.displayTitle.split(REQUESTED_BY)[0].trim() || "Test run";
}

// How long it took, or has been going for, in seconds.
export function secondsOf(run: Run): number {
  const end = isActive(run) ? Date.now() : Date.parse(run.updatedAt);
  return Math.max(0, (end - Date.parse(run.createdAt)) / 1000);
}

// --- A run's three stages ----------------------------------------------------------

export type Stage = "plan" | "tests" | "report";

// Which stage a job belongs to, by its name ("Plan", "Report", or a share of
// the tests like "regression (1/8)").
export function stageOf(job: Job): Stage {
  const base = job.name.toLowerCase().split("/").pop()?.trim();
  return base === "plan" ? "plan" : base === "report" ? "report" : "tests";
}

// How a stage stands: its colour, its words, since when (while it runs) and how
// long it took (when done). `state` picks the mark beside its name.
export type StageState = {
  state: "waiting" | "running" | "passed" | "failed" | "stopped" | "skipped";
  text: string;
  since?: string;
  took?: string;
};

export function stageState(stage: Stage, all: Job[], run: Run): StageState {
  const jobs = all.filter((job) => stageOf(job) === stage);
  // The words for a stage: Plan's, the tests', Report's.
  const say = (plan: string, tests: string, report: string) =>
    stage === "plan" ? plan : stage === "tests" ? tests : report;

  // No job yet: it waits its turn, or the run ended without it.
  if (!jobs.length) {
    if (run.outcome === "cancelled")
      return { state: "skipped", text: "Cancelled before it started" };
    if (!isActive(run)) return { state: "skipped", text: "Did not run" };
    return {
      state: "waiting",
      text: say("Waiting for a machine", "After Plan", "After the tests"),
    };
  }

  // Sort its jobs by how they ended.
  const done = jobs.filter((job) => job.status === "completed");
  const ended = (...how: string[]) =>
    done.filter((job) => how.includes(job.conclusion ?? ""));
  const failed = ended("failure", "timed_out", "startup_failure");
  const starts = jobs.map((job) => job.startedAt ?? "").filter(Boolean);
  const ends = jobs.map((job) => job.completedAt ?? "").filter(Boolean);
  const since = starts.sort()[0];
  const until = ends.sort()[ends.length - 1];
  const took =
    done.length === jobs.length && since && until
      ? clock((Date.parse(until) - Date.parse(since)) / 1000)
      : undefined;
  const many = jobs.length > 1;
  const machines = count(jobs.length, "machine", "machines");

  // Going now, with how many machines are done.
  if (
    jobs.some((job) => job.status === "in_progress") ||
    (done.length && done.length < jobs.length)
  ) {
    return {
      state: "running",
      since,
      text: say(
        "Working out what to run",
        many ? `${done.length} of ${machines} done` : "Running the tests",
        "Merging the reports",
      ),
    };
  }
  if (!done.length) return { state: "waiting", text: "Waiting for a machine" };

  // Over: skipped, cancelled, failed or good.
  if (ended("skipped").length === jobs.length)
    return { state: "skipped", text: "Skipped" };
  if (ended("cancelled").length)
    return { state: "stopped", text: "Cancelled", took };
  if (failed.length) {
    return {
      state: "failed",
      took,
      text: say(
        "Broke before the tests",
        many ? `${failed.length} of ${machines} failed` : "Tests failed",
        "Reporting failed",
      ),
    };
  }
  return {
    state: "passed",
    took,
    text: say(
      "Done",
      many ? `All ${machines} passed` : "Tests passed",
      "Report ready",
    ),
  };
}

// A job's colour in the log's job list.
export function jobTone(job: Job): Tone {
  if (job.status !== "completed") return "info";
  if (job.conclusion === "success") return "ok";
  if (job.conclusion === "skipped") return "infra";
  return "bad";
}

// The job whose output opens first: the one that failed; on a good run, the
// tests (Report's own output says little).
export function firstJob<T extends Job>(jobs: T[]): T | undefined {
  return (
    jobs.find((job) => jobTone(job) === "bad") ??
    jobs.find((job) => stageOf(job) === "tests") ??
    jobs[jobs.length - 1]
  );
}

// What one of a run's files is, by its name.
export function artifactWords(name: string): string {
  if (name.startsWith("remote-test-report-"))
    return "The HTML report, for people";
  if (name === "remote-test-results") return "The results file this app reads";
  if (name.startsWith("remote-test-blob-"))
    return "One machine's share of the report";
  if (name.startsWith("remote-test-artifacts-"))
    return "Traces and screenshots from one machine";
  if (name.startsWith("remote-test-plan-")) return "What Plan decided to run";
  return "";
}

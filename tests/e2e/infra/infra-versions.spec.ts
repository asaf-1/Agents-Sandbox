// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// The infra updater's own functions: version rules, file edits and alignment.
import {
  caretAllows,
  compareVersions,
  findDrift,
  getEnv,
  handMaintainedDrift,
  k6Change,
  pickNewest,
  pypiReleasesFrom,
  pythonPlaywrightLine,
  pythonRequirements,
  pythonVersion,
  readPins,
  replaceVersion,
  satisfiesPessimistic,
  setEnv,
  setNodeVersion,
  shaFromChecksums,
} from "../../../scripts/infra-versions.js";
// The k6 version the load tests' run script pins.
import { K6_VERSION } from "../../../scripts/k6/run.js";
// Reads a Dockerfile's text.
import { readFileSync } from "node:fs";
// The repository's own file list (git's, safe in CI's container as root).
import { gitFiles } from "../../../scripts/k8s-jobs.js";

// The logic of scripts/infra-versions.js, which keeps the pinned infra tools
// current and in line with each other. Everything here is offline: the
// script's network half (reading each tool's official source) runs in
// `npm run infra:report` and `npm run infra:update`, never in this suite.

// A fixed "now" so the 7-day rule gives the same answer on every run.
const DAY = 86_400_000;
const NOW = Date.parse("2026-11-06T12:00:00Z");
const daysAgo = (n: number) => new Date(NOW - n * DAY).toISOString();

test.describe("Infra versions: the rules", () => {
  // Versions compare as numbers (1.10 is above 1.9), and a release beats its release candidate.
  test("versions sort by number, and a release sorts above its pre-release", () => {
    expected(
      "1.10.0 > 1.9.9; v0.65.0 > 0.64.0; 1.17.0 > 1.17.0-rc2; 2.0.0 = 2.0.0",
    );
    expect(compareVersions("1.10.0", "1.9.9")).toBeGreaterThan(0);
    expect(compareVersions("v0.65.0", "0.64.0")).toBeGreaterThan(0);
    expect(compareVersions("1.17.0", "1.17.0-rc2")).toBeGreaterThan(0);
    expect(compareVersions("2.0.0", "2.0.0")).toBe(0);
  });

  // The newest pick skips releases younger than 7 days and every pre-release.
  test("a release counts only once it is 7 days old, and never as a pre-release", () => {
    expected(
      "newest is 1.17.1; newest 1.16.x is 1.16.7; with a 20-day wait, none",
    );
    // A 2-day-old release, a pre-release, and two settled releases.
    const releases = [
      { version: "1.17.2", date: daysAgo(2) }, // too new
      { version: "1.18.0-rc1", date: daysAgo(30) }, // a pre-release
      { version: "1.17.1", date: daysAgo(9) },
      { version: "1.16.7", date: daysAgo(15) },
    ];
    fact("releases", releases.length);
    expect(pickNewest(releases, { now: NOW })?.version).toBe("1.17.1");
    // Only 1.16.x allowed.
    expect(
      pickNewest(releases, {
        now: NOW,
        allow: (v: string) => v.startsWith("1.16."),
      })?.version,
    ).toBe("1.16.7");
    // A 20-day wait leaves nothing old enough.
    expect(pickNewest(releases, { now: NOW, days: 20 })).toBeNull();
  });

  // ^1.2.3 allows anything up to (not including) 2.0.0; ^0.5.8 only within 0.5.x.
  test("a caret range moves within its major, or within its minor for 0.x", () => {
    expected(
      "^1.2.3 allows 1.9.0, not 2.0.0, not itself, not lower, not a beta; ^0.5.8 allows 0.5.13, not 0.6.0",
    );
    expect(caretAllows("1.2.3", "1.9.0")).toBe(true);
    expect(caretAllows("1.2.3", "2.0.0")).toBe(false);
    expect(caretAllows("1.2.3", "1.2.3")).toBe(false);
    expect(caretAllows("1.2.3", "1.1.0")).toBe(false);
    expect(caretAllows("0.5.8", "0.5.13")).toBe(true);
    expect(caretAllows("0.5.8", "0.6.0")).toBe(false);
    expect(caretAllows("1.2.3", "1.3.0-beta.1")).toBe(false);
  });

  // ~> 1.16 means 1.16 or newer within 1.x; ~> 0.13.0 means 0.13.x only.
  test("Terraform's ~> reads the way Terraform reads it", () => {
    expected(
      "~> 1.16 takes 1.17.1, not 1.15.9 or 2.0.0; ~> 0.13.0 takes 0.13.4, not 0.14.0",
    );
    expect(satisfiesPessimistic("1.17.1", "~> 1.16")).toBe(true);
    expect(satisfiesPessimistic("1.15.9", "~> 1.16")).toBe(false);
    expect(satisfiesPessimistic("2.0.0", "~> 1.16")).toBe(false);
    expect(satisfiesPessimistic("0.13.4", "~> 0.13.0")).toBe(true);
    expect(satisfiesPessimistic("0.14.0", "~> 0.13.0")).toBe(false);
  });
});

test.describe("Infra versions: the file edits", () => {
  // A small workflow with Windows line endings, to edit.
  const workflow = [
    "env:",
    "      # SHA256 of trivy_0.74.0_Linux-64bit.tar.gz.",
    "      TRIVY_VERSION: 0.74.0",
    "      TRIVY_SHA256: aaaa",
    "      OTHER: 10.74.0",
    "steps:",
    "      - uses: actions/setup-node@v4",
    "        with:",
    "          node-version: 24",
    "      - run: echo node-version: 240",
    "",
  ].join("\r\n");

  // An env value can be read and changed without touching the line endings.
  test("an env value is read and replaced in place, line endings kept", () => {
    expected(
      "TRIVY_SHA256 reads aaaa, then bbbb; same number of lines; a missing name throws",
    );
    expect(getEnv(workflow, "TRIVY_SHA256")).toBe("aaaa");
    const out = setEnv(workflow, "TRIVY_SHA256", "bbbb");
    expect(getEnv(out, "TRIVY_SHA256")).toBe("bbbb");
    expect(out.split("\r\n")).toHaveLength(workflow.split("\r\n").length);
    expect(() => setEnv(workflow, "MISSING", "x")).toThrow(/MISSING/);
  });

  // A version changes in its value and in the comment that names it, but not
  // where it is part of a longer number.
  test("a version is replaced in its value and its comment, never inside a longer number", () => {
    expected("the comment and TRIVY_VERSION read 0.76.1; OTHER stays 10.74.0");
    const out = replaceVersion(workflow, "0.74.0", "0.76.1");
    expect(out).toContain("trivy_0.76.1_Linux-64bit.tar.gz");
    expect(getEnv(out, "TRIVY_VERSION")).toBe("0.76.1");
    expect(getEnv(out, "OTHER")).toBe("10.74.0");
  });

  // Only a real `node-version:` line is changed, not text that merely contains it.
  test("only a whole node-version line changes", () => {
    expected("node-version: 26, and 'echo node-version: 240' untouched");
    const out = setNodeVersion(workflow, 24, 26);
    expect(out).toContain("node-version: 26");
    expect(out).toContain("echo node-version: 240");
  });

  // The right file's checksum is picked from a list; a missing file throws.
  test("the SHA256 for the right file is read from a checksums list", () => {
    expected("tflint_linux_amd64.zip -> 2222; nope.zip throws");
    const list = [
      "1111  tflint_darwin_amd64.zip",
      "2222  tflint_linux_amd64.zip",
      "3333  tflint_linux_arm64.zip",
    ].join("\n");
    expect(shaFromChecksums(list, "tflint_linux_amd64.zip")).toBe("2222");
    expect(() => shaFromChecksums(list, "nope.zip")).toThrow(/nope\.zip/);
  });
});

// Alignment: every pinned copy of a version in line with the others.
test.describe("Infra versions: alignment", () => {
  // A made-up set of pins that all agree, to change one thing at a time.
  const aligned = () => ({
    playwright: {
      range: { test: "^1.65.0", pw: "^1.65.0" },
      lock: { test: "1.65.0", pw: "1.65.0", core: "1.65.0" },
      image: { tag: "1.65.0", flavor: "noble", digest: "sha256:abc" },
    },
    node: [
      { file: ".github/workflows/a.yml", major: 24, kind: "workflow" },
      {
        file: ".github/workflows/pr-validation.yml",
        major: 24,
        kind: "workflow",
      },
      { file: "Dockerfile", major: 24, kind: "docker" },
    ],
    terraform: {
      copies: [
        { file: "a.yml", version: "1.16.2" },
        { file: "b.yml", version: "1.16.2" },
      ],
      required: [{ file: "terraform/versions.tf", constraint: "~> 1.16" }],
    },
    kind: { version: "v0.33.0", sha: "x", provider: "0.13.0" },
    tflint: { version: "v0.64.0", sha: "x" },
    trivy: { version: "0.74.0", sha: "x" },
    zap: { version: "2.17.0", image: "ghcr.io/zaproxy/zaproxy@sha256:x" },
    k6: { version: "2.4.0", workflowVersion: "2.4.0", sha: "x" },
    npm: [],
    actions: [],
    ingress: null,
  });

  // Pins that agree find no drift.
  test("aligned pins pass", () => {
    expected("no drift");
    expect(findDrift(aligned())).toEqual([]);
  });

  // Two Terraform copies that disagree are reported.
  test("two Terraform copies that disagree are caught", () => {
    expected("drift naming 'TF_VERSION differs'");
    const pins = aligned();
    pins.terraform.copies[1].version = "1.17.1";
    expect(findDrift(pins).join("\n")).toMatch(/TF_VERSION differs/);
  });

  // A Playwright image older than the package is reported.
  test("a Playwright image that does not match the package is caught", () => {
    expected("drift naming 'Dockerfile.e2e runs v1.64.0'");
    const pins = aligned();
    pins.playwright.image.tag = "1.64.0";
    expect(findDrift(pins).join("\n")).toMatch(
      /Dockerfile\.e2e runs v1\.64\.0/,
    );
  });

  // Mixed Node versions are drift, except that the hand-kept PR workflow only
  // gets a warning.
  test("mixed Node versions are caught, but the hand-kept PR file only warns", () => {
    expected(
      "Dockerfile on 26 alone: drift 'Node: not one version'; everything but pr-validation.yml on 26: no drift, a warning 'pr-validation.yml runs Node 24, the rest Node 26'",
    );
    // The Dockerfile alone on 26.
    const mixed = aligned();
    mixed.node[2].major = 26;
    expect(findDrift(mixed).join("\n")).toMatch(/Node: not one version/);

    // Everything on 26 except the hand-kept PR workflow.
    const handOnly = aligned();
    handOnly.node[0].major = 26;
    handOnly.node[2].major = 26;
    expect(findDrift(handOnly)).toEqual([]);
    expect(handMaintainedDrift(handOnly).join("\n")).toMatch(
      /pr-validation\.yml runs Node 24, the rest Node 26/,
    );
  });

  // The guard on every PR: a change that moves one copy of a version and not
  // the others (as Dependabot's PR #82 did with kind) fails here.
  test("this repository's own pins agree with each other", () => {
    expected("no drift in this repository's real pins");
    expect(findDrift(readPins())).toEqual([]);
  });

  // A Dockerfile the updater doesn't read is left behind by the next Node
  // bump, with no drift reported (services/insights/Dockerfile was nearly
  // that, 2026-12-07). Every Dockerfile in the repository that starts FROM a
  // Node image has to be one of its Node copies.
  test("every Dockerfile built on a Node image is one the updater reads and bumps", () => {
    expected(
      "each Dockerfile git lists (tracked or new) whose FROM is node:<major>-…: in readPins().node as a docker copy",
    );
    const onNode = gitFiles()
      .filter((file: string) => /(^|\/)Dockerfile$/.test(file))
      .filter((file: string) =>
        /^FROM node:\d+-/m.test(readFileSync(file, "utf8")),
      );
    fact("Dockerfiles on Node", onNode);
    expect(
      onNode.length,
      "the bank's own image is one of them",
    ).toBeGreaterThan(0);
    const read = readPins()
      .node.filter((copy: { kind: string }) => copy.kind === "docker")
      .map((copy: { file: string }) => copy.file);
    for (const file of onNode) {
      expect(
        read,
        `${file} is read and bumped by scripts/infra-versions.js`,
      ).toContain(file);
    }
  });
});

test.describe("Infra versions: k6", () => {
  // The updater reads k6's pin where the load tests use it.
  test("the k6 pin is read from the load tests' run script", () => {
    expected(
      "readPins().k6.version is K6_VERSION from scripts/k6/run.js, a plain x.y.z",
    );
    const pinned = readPins().k6.version;
    fact("k6 pin", pinned);
    expect(pinned, "the updater reads the run script's own pin").toBe(
      K6_VERSION,
    );
    expect(pinned, "the pin is a plain version").toMatch(/^\d+\.\d+\.\d+$/);
  });

  // The newest k6 past the wait is picked (grafana/k6 publishes 1.x and 2.x
  // side by side), and the move edits every copy together.
  test("a newer k6 past its 7-day wait moves the run script's pin and the runner workflow's version and SHA256 together", async () => {
    expected(
      "2.5.0 (2 days old) skipped, 2.4.1 (8 days) picked over 1.8.3; the move rewrites the pin line, the workflow's K6_VERSION and K6_SHA256; the same version plans nothing",
    );
    const releases = [
      { version: "2.5.0", date: daysAgo(2) },
      { version: "2.4.1", date: daysAgo(8) },
      { version: "1.8.3", date: daysAgo(10) },
    ];
    const pick =
      await test.step("pick the newest release past the wait", () => {
        const pick = pickNewest(releases, { now: NOW });
        fact("picked", pick?.version);
        expect(pick?.version, "the newest past the wait, any line").toBe(
          "2.4.1",
        );
        return pick!.version;
      });
    await test.step("plan the move from 2.4.0", () => {
      const sha = "b".repeat(64);
      const planned = k6Change("2.4.0", pick, sha);
      fact("planned", planned && `${planned.from} -> ${planned.to}`);
      expect(
        planned?.edits.map((edit) => edit.file),
        "the run script and the runner workflow are edited",
      ).toEqual([
        "scripts/k6/run.js",
        ".github/workflows/remote-test-runner.yml",
      ]);
      expect(
        planned?.edits[0].apply('const K6_VERSION = "2.4.0";\n'),
        "only the pin's own line changes",
      ).toBe('const K6_VERSION = "2.4.1";\n');
      expect(
        planned?.edits[1].apply(
          `          K6_VERSION: 2.4.0\n          K6_SHA256: ${"a".repeat(64)}\n`,
        ),
        "the workflow's version and checksum move together",
      ).toBe(`          K6_VERSION: 2.4.1\n          K6_SHA256: ${sha}\n`);
    });
    await test.step("the same version plans nothing", () => {
      expect(
        k6Change("2.4.1", "2.4.1", "x"),
        "nothing newer, no move",
      ).toBeNull();
    });
  });
});

test.describe("Infra versions: ArgoCD (report only)", () => {
  // The weekly report and npm run infra:report compare this version with
  // ArgoCD's own releases, so it has to be the one the cluster really runs.
  test("the ArgoCD version is read from its notes and is the one the manifest runs", () => {
    expected(
      "readPins().argocd is the version in argocd/VERSION.md, and argocd/install.yaml runs that image",
    );
    const argocd = readPins().argocd;
    fact("ArgoCD version", argocd);
    expect(argocd, "argocd/VERSION.md names a plain x.y.z").toMatch(
      /^\d+\.\d+\.\d+$/,
    );
    expect(
      readFileSync("argocd/install.yaml", "utf8"),
      "the vendored manifest runs that version",
    ).toContain(`image: quay.io/argoproj/argocd:v${argocd}\n`);
  });
});

test.describe("Infra versions: k3s (report only)", () => {
  // The weekly bot reports a newer k3s, the second local cluster, and leaves the
  // move to a person: nothing on GitHub starts that cluster.
  test("the k3s pin is read from the second cluster's file, with its digest, and stays on the first cluster's Kubernetes line", () => {
    expected(
      "readPins().k3s is the version and digest in k3d/staging.yaml; its Kubernetes line is one ArgoCD is tested on (argocd/VERSION.md)",
    );
    const k3s = readPins().k3s;
    fact("k3s", k3s);
    expect(k3s?.version, "a plain x.y.z").toMatch(/^\d+\.\d+\.\d+$/);
    expect(k3s?.digest, "one exact image").toMatch(/^sha256:[0-9a-f]{64}$/);

    // "ArgoCD 3.6 is tested by its makers on Kubernetes 1.34 to 1.37".
    const [, from, to] =
      readFileSync("argocd/VERSION.md", "utf8").match(
        /Kubernetes 1\.(\d+) to 1\.(\d+)/,
      ) ?? [];
    fact("ArgoCD is tested on", `1.${from} to 1.${to}`);
    const minor = Number(k3s?.version.split(".")[1]);
    expect(minor, "not older than ArgoCD is tested on").toBeGreaterThanOrEqual(
      Number(from),
    );
    expect(minor, "not newer than ArgoCD is tested on").toBeLessThanOrEqual(
      Number(to),
    );
  });
});

test.describe("Infra versions: Jaeger and the Python packages (report only)", () => {
  // The updater reads Jaeger's pin where tracing starts it, with its digest.
  test("the Jaeger pin is read from docker-compose.yml with its image digest", () => {
    expected(
      "readPins().jaeger is the version and sha256 digest of jaegertracing/jaeger in docker-compose.yml",
    );
    const jaeger = readPins().jaeger;
    fact("Jaeger pin", jaeger);
    expect(jaeger, "docker-compose.yml pins Jaeger").not.toBeNull();
    expect(jaeger.version, "the version is a plain x.y.z").toMatch(
      /^\d+\.\d+\.\d+$/,
    );
    expect(jaeger.digest, "the digest is a full sha256").toMatch(
      /^sha256:[0-9a-f]{64}$/,
    );
    expect(
      readFileSync("docker-compose.yml", "utf8"),
      "the pin read is the image line in docker-compose.yml",
    ).toContain(`jaegertracing/jaeger:${jaeger.version}@${jaeger.digest}`);
  });

  // Every package in the requirements file is read, so none is left unchecked.
  test("every Python package in config/python-requirements.txt is read with its exact version", async () => {
    expected(
      "a sample with a continuation line, a marker and a comment reads as 2 packages; the real file reads one entry per name==version line",
    );
    await test.step("a sample file reads name and version only", () => {
      const sample = [
        "# a comment",
        "pytest==9.2.0 \\",
        "    --hash=sha256:" + "a".repeat(64),
        'colorama==0.4.6 ; sys_platform == "win32" \\',
        "    --hash=sha256:" + "b".repeat(64),
        "",
      ].join("\n");
      expect(
        pythonRequirements(sample),
        "the marker, the hashes and the comment are left out",
      ).toEqual([
        { name: "pytest", version: "9.2.0" },
        { name: "colorama", version: "0.4.6" },
      ]);
    });
    await test.step("the real file: one entry per pinned package", () => {
      const text = readFileSync("config/python-requirements.txt", "utf8");
      const pinnedLines = text
        .split(/\r?\n/)
        .filter((line) => /^[A-Za-z0-9_.-]+==/.test(line));
      const read = readPins().python;
      fact(
        "Python packages read",
        read.map((p: { name: string; version: string }) => p.name),
      );
      expect(read.length, "every name==version line is read").toBe(
        pinnedLines.length,
      );
      expect(read.length, "the file pins at least one package").toBeGreaterThan(
        0,
      );
    });
  });

  // PyPI's answer: only plain releases with a file still up count.
  test("a Python release counts only as a plain version with a file still up, and only once 7 days old", () => {
    expected(
      "26.4 reads as 26.4.0; 1.0rc1, 2.0.dev0 and 1.0.post1 read as null; a yanked and an empty release are left out; the pick is 1.66.0, not the 2-day-old 1.67.0",
    );
    expect(pythonVersion("26.4"), "two parts read as x.y.0").toBe("26.4.0");
    expect(pythonVersion("2026.11.20"), "a date-style version is kept").toBe(
      "2026.11.20",
    );
    for (const pre of ["1.0rc1", "2.0.dev0", "1.0.post1", "3.0.0a1"]) {
      expect(pythonVersion(pre), `${pre} never counts`).toBeNull();
    }
    const file = (date: string, yanked = false) => ({
      upload_time_iso_8601: date,
      yanked,
    });
    const releases = pypiReleasesFrom({
      releases: {
        "1.65.3": [file(daysAgo(20))],
        "1.66.0": [file(daysAgo(9)), file(daysAgo(10))],
        "1.67.0": [file(daysAgo(2))], // too new
        "1.68.0rc1": [file(daysAgo(30))], // a pre-release
        "1.66.1": [file(daysAgo(15), true)], // yanked
        "1.66.2": [], // no files
      },
    });
    fact(
      "releases kept",
      releases.map((r: { raw: string }) => r.raw),
    );
    expect(
      releases.map((r: { raw: string }) => r.raw).sort(),
      "only plain releases with a file still up",
    ).toEqual(["1.65.3", "1.66.0", "1.67.0"]);
    expect(
      releases.find((r: { raw: string }) => r.raw === "1.66.0")?.date,
      "a release's date is its first file's",
    ).toBe(daysAgo(10));
    expect(
      pickNewest(releases, { now: NOW })?.raw,
      "the newest past the 7-day wait",
    ).toBe("1.66.0");
  });

  // Playwright for Python stays on the Node package's line; a gap is said.
  test("Playwright for Python on another line than the Node package is listed for a person", () => {
    expected(
      "1.65.3 beside Node 1.65.2: nothing; 1.65.3 beside Node 1.66.0 (this run's move): one line naming both",
    );
    const pins = (python: string, node: string) => ({
      python: [{ name: "playwright", version: python }],
      playwright: { lock: { test: node } },
    });
    expect(
      pythonPlaywrightLine(pins("1.65.3", "1.65.2"), []),
      "the same 1.65 line: nothing to say",
    ).toBeNull();
    const line = pythonPlaywrightLine(pins("1.65.3", "1.65.2"), [
      { tool: "Playwright", to: "1.66.0" },
    ]);
    fact("line", line);
    expect(line, "Node moving to 1.66 leaves Python behind").toContain(
      "Playwright for Python 1.65.3",
    );
    expect(line, "it names Node's new version").toContain("1.66.0");
  });
});

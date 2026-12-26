// Reading the workflow and its script.
import { readFileSync, readdirSync } from "node:fs";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";

// The guard on publish-bank-images.yml (2026-12-26), which puts the bank's image
// and the Insights service's in GitHub's image store, named by their commit. It
// must stay out of the way of every pull request and merge, use only the rights
// it needs, and never move a version's name. No Docker and no network.
const WORKFLOW = ".github/workflows/publish-bank-images.yml";
const SCRIPT = "scripts/ci/publish-bank-images.sh";

// A file without its comment lines, which may name what the code must not do.
const code = (file: string) =>
  readFileSync(file, "utf8")
    .split(/\r?\n/)
    .filter((line) => !/^\s*#/.test(line))
    .join("\n");

test.describe("The bank's images in GitHub's store (guard)", () => {
  // Asked by name before it was built: it must not touch the gates.
  test("it runs after a merge to main or by hand, never on a pull request, and nothing waits for it", () => {
    expected(
      "the triggers are a push to main and workflow_dispatch; the job runs on main only; no other workflow names it",
    );
    const workflow = code(WORKFLOW);
    const triggers = workflow.match(/^on:\n((?: {2}.*\n)+)/m)?.[1].trim();
    fact("triggers", triggers ?? "none");
    expect(triggers, "after a merge, or by hand").toBe(
      "push:\n    branches: [main]\n  workflow_dispatch:",
    );
    expect(workflow, "a version is something that was merged").toContain(
      "if: github.ref == 'refs/heads/main'",
    );

    const folder = ".github/workflows";
    const naming = readdirSync(folder)
      .filter((file) => `${folder}/${file}` !== WORKFLOW)
      .filter((file) =>
        /publish-bank-images|Publish Bank Images/.test(
          readFileSync(`${folder}/${file}`, "utf8"),
        ),
      );
    fact("other workflows that name it", naming.join(", ") || "none");
    expect(naming, "no gate and no canary depends on it").toEqual([]);
  });

  // It can put images in the store and read the code: nothing more.
  test("it has only the rights and secrets it needs", () => {
    expected(
      "contents: read and packages: write; the run's own token and the read-only Docker Hub log-in; no token kept by the checkout",
    );
    const workflow = code(WORKFLOW);
    const permissions = workflow
      .match(/^permissions:\n((?: {2}.*\n)+)/m)?.[1]
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    fact("permissions", permissions);
    expect(permissions, "read the code, write packages").toEqual([
      "contents: read",
      "packages: write",
    ]);
    const secrets = [
      ...new Set([...workflow.matchAll(/secrets\.(\w+)/g)].map((m) => m[1])),
    ].sort();
    fact("secrets", secrets);
    expect(secrets, "no other secret").toEqual([
      "DOCKERHUB_TOKEN",
      "DOCKERHUB_USERNAME",
      "GITHUB_TOKEN",
    ]);
    expect(workflow, "the checkout keeps no token").toContain(
      "persist-credentials: false",
    );
  });

  // Going back only works while an old name still means the old version.
  test("a version is named by its full commit and is never published twice", () => {
    expected(
      "both images are <prefix>/<name>:<40-character commit>, nothing is called latest, one that is there is kept, and anything but a full commit id is refused",
    );
    const script = code(SCRIPT);
    expect(script, "named by the commit").toContain(
      'image="$IMAGE_PREFIX/$1:$REVISION"',
    );
    expect(script + code(WORKFLOW), "no name that moves").not.toMatch(
      /:latest\b/,
    );
    expect(
      script.indexOf("imagetools inspect"),
      "it looks before it builds",
    ).toBeGreaterThan(-1);
    expect(
      script.indexOf("imagetools inspect"),
      "it looks before it builds",
    ).toBeLessThan(script.indexOf("docker build "));
    expect(script, "both images").toMatch(
      /^publish sandbox-bank \. [\s\S]*^publish sandbox-insights services\/insights$/m,
    );

    // The refusal of anything but a full commit id comes before any Docker
    // command. Read, not run: "bash" on Windows is a different program from one
    // terminal to the next.
    const refusal = script.indexOf('"$REVISION" =~ ^[0-9a-f]{40}$');
    expect(refusal, "a short id is refused").toBeGreaterThan(-1);
    expect(refusal, "before anything is built").toBeLessThan(
      script.indexOf("publish() {"),
    );
  });
});

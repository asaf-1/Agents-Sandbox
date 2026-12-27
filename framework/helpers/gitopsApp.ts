// Runs kubectl.
import { spawnSync } from "node:child_process";
// A name nobody else has.
import { uniqueRunKey } from "./testData";
// Which cluster is up, and how kubectl is told about it.
import {
  NAMESPACE as BANK_NAMESPACE,
  STAGING_CONTEXT,
  currentCluster,
} from "../../scripts/k8s-k9s.js";
import { NAMESPACE as ARGOCD, clusterArgs } from "../../scripts/k8s-argocd.js";
// The second cluster's address, as ArgoCD knows it.
import { SERVER as STAGING } from "../../scripts/k8s-staging.js";

// A small app of a test's own, deployed by the real ArgoCD in the local cluster
// (npm run k8s:gitops:test).
//
// ArgoCD deploys the bank from GitHub's main, which a test must not change. So
// each test gets a namespace with a small Git server in it and an ArgoCD
// Application that follows that Git, under the very sync policy and the very project
// rules the bank has. The test can then commit, break and delete as it likes: no
// other test sees it, and the bank is never touched.
//
// The app can also go to the second cluster (npm run k8s:staging:up). Its Git server
// stays in the first one, beside ArgoCD.
//
// Nothing is downloaded: the Git server runs on ArgoCD's own image, which has git in
// it, and the app on the Insights service's, which is on the node of both clusters.

// A Kubernetes object, as it is written in Git.
type Manifest = Record<string, unknown>;

// How long one wait may last. Each ends at the event itself; this is only the
// moment it gives up.
const DEADLINE = "--timeout=120s";
// The bank's own Application (gitops/application.yaml).
const BANK = "sandbox-bank";
// The Git server's pod, and the folder in its repository that ArgoCD deploys.
const GIT = "git";
const FOLDER = "app";

// The words for a test that finds no cluster to work on.
const START_IT =
  "These tests need the local cluster with ArgoCD in it. Start it first: npm run k8s:tf:up";

// The two clusters a test's app can go to.
export type Cluster = "development" | "staging";

// Runs kubectl on a cluster, the first one unless told otherwise, and returns what it
// printed. A failure throws, with kubectl's own words.
export function kubectl(
  args: string[],
  input?: string,
  where: Cluster = "development",
): string {
  const cluster =
    where === "staging" ? { context: STAGING_CONTEXT } : currentCluster();
  if (!cluster) throw new Error(START_IT);
  const result = spawnSync("kubectl", [...clusterArgs(cluster), ...args], {
    encoding: "utf8",
    input,
  });
  if (result.error || result.status !== 0) {
    throw new Error(
      `kubectl ${args.join(" ")}\n${result.error?.message ?? result.stderr.trim()}`,
    );
  }
  return result.stdout.trim();
}

// The sync policy the bank runs under in this cluster: what the tests prove is
// what the bank has. No ArgoCD, or no bank in it, stops the test with what to do.
export function bankSyncPolicy(): {
  automated?: { prune?: boolean; selfHeal?: boolean };
} {
  try {
    return JSON.parse(
      kubectl(["get", "application", BANK, "-n", ARGOCD, "-o", "json"]),
    ).spec.syncPolicy;
  } catch (error) {
    throw new Error(`${START_IT}\n${(error as Error).message}`);
  }
}

// The bank's project in this cluster: which repositories, places and kinds of objects
// ArgoCD accepts (gitops/project.yaml).
function bankProject() {
  const bank = JSON.parse(
    kubectl(["get", "application", BANK, "-n", ARGOCD, "-o", "json"]),
  );
  return JSON.parse(
    kubectl([
      "get",
      "appproject",
      bank.spec.project,
      "-n",
      ARGOCD,
      "-o",
      "json",
    ]),
  ).spec;
}

// Whether the second cluster is there and ArgoCD deploys to it.
export function stagingIsUp(): boolean {
  try {
    kubectl(["get", "application", `${BANK}-staging`, "-n", ARGOCD]);
    kubectl(["get", "--raw", "/readyz"], undefined, "staging");
    return true;
  } catch {
    return false;
  }
}

// The image a Deployment runs, so it is on that cluster's node already.
function imageOf(deployment: string, namespace: string, where?: Cluster) {
  return kubectl(
    [
      "get",
      "deployment",
      deployment,
      "-n",
      namespace,
      "-o",
      "jsonpath={.spec.template.spec.containers[0].image}",
    ],
    undefined,
    where,
  );
}

export class GitopsApp {
  // One name for its namespace, its project and its Application.
  readonly name = uniqueRunKey("gitops");
  // The image of a version that works.
  readonly goodImage: string;

  // The cluster the app goes to.
  constructor(readonly cluster: Cluster = "development") {
    this.goodImage = imageOf("sandbox-insights", BANK_NAMESPACE, cluster);
  }

  // The app's Deployment, in the version given: an image that is on the node
  // starts, any other one never does (it is not downloaded either).
  deployment(image = this.goodImage): Manifest {
    return {
      apiVersion: "apps/v1",
      kind: "Deployment",
      metadata: { name: "web", labels: { tier: "from-git" } },
      spec: {
        replicas: 1,
        // A version that does not start is called failed after this long.
        progressDeadlineSeconds: 20,
        selector: { matchLabels: { app: "web" } },
        template: {
          metadata: { labels: { app: "web" } },
          spec: {
            terminationGracePeriodSeconds: 0,
            automountServiceAccountToken: false,
            containers: [
              {
                name: "web",
                image,
                imagePullPolicy: "Never",
                // It only has to stay up.
                command: ["tail", "-f", "/dev/null"],
              },
            ],
          },
        },
      },
    };
  }

  // A ConfigMap: the smallest thing Git can hold.
  configMap(name: string): Manifest {
    return {
      apiVersion: "v1",
      kind: "ConfigMap",
      metadata: { name },
      data: { from: "git" },
    };
  }

  // Makes the namespace and the Git server, commits the files, and hands them to
  // ArgoCD. Returns the first commit, once it runs.
  start(files: Record<string, Manifest>): string {
    const syncPolicy = bankSyncPolicy();
    kubectl(["create", "namespace", this.name]);
    if (this.cluster === "staging") {
      kubectl(["create", "namespace", this.name], undefined, "staging");
    }
    const pod: Manifest = {
      apiVersion: "v1",
      kind: "Pod",
      metadata: { name: GIT },
      spec: {
        terminationGracePeriodSeconds: 0,
        automountServiceAccountToken: false,
        containers: [
          {
            name: GIT,
            image: imageOf("argocd-repo-server", ARGOCD),
            imagePullPolicy: "Never",
            command: [
              "sh",
              "-c",
              "git init --quiet --bare --initial-branch main /tmp/app.git && exec git daemon --export-all --reuseaddr --base-path=/tmp",
            ],
            // Who the commits are from.
            env: ["AUTHOR", "COMMITTER"].flatMap((who) => [
              { name: `GIT_${who}_NAME`, value: "gitops test" },
              { name: `GIT_${who}_EMAIL`, value: "gitops@example.test" },
            ]),
            // Ready when it answers as Git, not when its process started.
            readinessProbe: {
              exec: {
                command: ["git", "ls-remote", "git://127.0.0.1/app.git"],
              },
              periodSeconds: 1,
            },
          },
        ],
      },
    };
    const inFirst = ["-n", this.name];
    kubectl(["create", ...inFirst, "-f", "-"], JSON.stringify(pod));
    kubectl([
      ...["wait", `pod/${GIT}`, ...inFirst],
      ...["--for=condition=Ready", DEADLINE],
    ]);
    // ArgoCD goes to the pod's own address. A Service in front of it opens a moment
    // after the pod is ready, and ArgoCD, refused once, asks again minutes later
    // (three tests failed on it, 2026-12-27).
    const address = kubectl([
      ...["get", `pod/${GIT}`, ...inFirst],
      ...["-o", "jsonpath={.status.podIP}"],
    ]);
    const repoURL = `git://${address}/app.git`;
    const destination = {
      server:
        this.cluster === "staging" ? STAGING : "https://kubernetes.default.svc",
      namespace: this.name,
    };

    // The bank's rules, for this app's own Git and namespace.
    kubectl(
      ["create", "-f", "-"],
      JSON.stringify({
        apiVersion: "argoproj.io/v1alpha1",
        kind: "AppProject",
        metadata: { name: this.name, namespace: ARGOCD },
        spec: {
          ...bankProject(),
          sourceRepos: [repoURL],
          destinations: [destination],
        },
      }),
    );

    const commit = this.commit("the first version", files);
    kubectl(
      ["create", "-f", "-"],
      JSON.stringify({
        apiVersion: "argoproj.io/v1alpha1",
        kind: "Application",
        metadata: { name: this.name, namespace: ARGOCD },
        spec: {
          project: this.name,
          source: { repoURL, targetRevision: "main", path: FOLDER },
          destination,
          syncPolicy,
        },
      }),
    );
    this.waitUntilRuns(commit);
    return commit;
  }

  // Commits to the app's Git: a file's new content, or null to delete it. Returns
  // the commit's id.
  commit(message: string, files: Record<string, Manifest | null>): string {
    const changes = Object.entries(files).map(([file, manifest]) => {
      if (manifest === null) return `rm ${FOLDER}/${file}.json`;
      const content = Buffer.from(JSON.stringify(manifest)).toString("base64");
      return `echo ${content} | base64 -d > ${FOLDER}/${file}.json`;
    });
    return this.inGit([
      "set -eu",
      // The working copy, made by the first commit.
      "[ -d /tmp/work ] || git init --quiet --initial-branch main /tmp/work",
      "cd /tmp/work",
      `mkdir -p ${FOLDER}`,
      ...changes,
      "git add --all",
      `git commit --quiet --message '${message}'`,
      "git push --quiet /tmp/app.git main",
      "git rev-parse HEAD",
    ]);
  }

  // Tells ArgoCD to look at Git now. By itself it looks every two minutes.
  lookAtGit(): void {
    kubectl([
      "annotate",
      "application",
      this.name,
      "-n",
      ARGOCD,
      "argocd.argoproj.io/refresh=normal",
      "--overwrite",
    ]);
  }

  // Until ArgoCD has compared the cluster with this commit, found it the same,
  // and everything in it works. In this order: after the first wait, the other two
  // speak of this commit and not of the one before it.
  waitUntilRuns(commit: string): void {
    this.waitForArgo("status.sync.revision", commit);
    this.waitForArgo("status.sync.status", "Synced");
    this.waitForArgo("status.health.status", "Healthy");
  }

  // Until ArgoCD's own record of the app says so. A wait that runs out says what
  // ArgoCD said instead.
  waitForArgo(field: string, value: string): void {
    try {
      kubectl([
        "wait",
        `application/${this.name}`,
        "-n",
        ARGOCD,
        `--for=jsonpath={.${field}}=${value}`,
        DEADLINE,
      ]);
    } catch (error) {
      throw new Error(
        `${(error as Error).message}\nArgoCD says: ${JSON.stringify(this.argo().status)}`,
      );
    }
  }

  // Until something in the app's namespace is as said (kubectl wait's --for).
  waitFor(what: string, condition: string): void {
    this.onApp(["wait", what, `--for=${condition}`, DEADLINE]);
  }

  // What a person could do in the cluster, going around Git: change an object of
  // the app, delete one, or make a new one.
  changeByHand(what: string, patch: Manifest): void {
    this.onApp([
      "patch",
      what,
      "--type=merge",
      `--patch=${JSON.stringify(patch)}`,
    ]);
  }
  deleteByHand(what: string): void {
    // Not waiting for "gone": ArgoCD may have made the new one by then.
    this.onApp(["delete", what, "--wait=false"]);
  }
  makeByHand(manifest: Manifest): void {
    this.onApp(["create", "-f", "-"], JSON.stringify(manifest));
  }

  // One object of the app, as the cluster has it now.
  get(what: string) {
    return JSON.parse(this.onApp(["get", what, "-o", "json"]));
  }

  // The Application, as ArgoCD has it now.
  argo() {
    return JSON.parse(
      kubectl(["get", "application", this.name, "-n", ARGOCD, "-o", "json"]),
    );
  }

  // Changes the app's Application, as its screen would.
  changeArgo(patch: Manifest): void {
    kubectl([
      "patch",
      "application",
      this.name,
      "-n",
      ARGOCD,
      "--type=merge",
      `--patch=${JSON.stringify(patch)}`,
    ]);
  }

  // Runs one of ArgoCD's own commands on the app, inside ArgoCD: no sign-in, and
  // no program needed on this PC.
  argocd(...args: string[]): string {
    return kubectl([
      "exec",
      "statefulset/argocd-application-controller",
      "-n",
      ARGOCD,
      "--",
      "argocd",
      ...args,
      "--core",
    ]);
  }

  // Everything of the test, gone, however it ended. The Application first, or it
  // would put back what is being deleted.
  remove(): void {
    for (const kind of ["application", "appproject"]) {
      kubectl(["delete", kind, this.name, "-n", ARGOCD, "--ignore-not-found"]);
    }
    for (const where of new Set<Cluster>(["development", this.cluster])) {
      kubectl(
        ["delete", "namespace", this.name, "--ignore-not-found"],
        undefined,
        where,
      );
    }
  }

  // kubectl on the app's own namespace, in the cluster it went to.
  private onApp(args: string[], input?: string): string {
    return kubectl([...args, "-n", this.name], input, this.cluster);
  }

  // Runs a script in the Git server's pod and returns what it printed.
  private inGit(lines: string[]): string {
    return kubectl(
      ["exec", "-i", GIT, "-n", this.name, "--", "sh", "-s"],
      `${lines.join("\n")}\n`,
    );
  }
}

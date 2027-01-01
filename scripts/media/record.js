// Records the README's pictures and GIFs: `npm run media:record`.
//
// Playwright walks each story and takes one screenshot per step; then
// make-gifs.py (Python 3 with Pillow) puts a caption on every frame, joins the
// frames into a GIF, and keeps one 1600px PNG per story for slides. Nothing is
// drawn by hand, so the pictures can be made again from a clean clone and stay
// current with the screens.
//
// It starts its own servers and talks to nothing else:
//   - the site (server.js) on 127.0.0.1:4180, with its database in memory. Any
//     DATABASE_URL in the environment is removed for this process, so a
//     recording can never write to Neon;
//   - the test runner on 127.0.0.1:4181 with GitHub replaced by its stub, so
//     the runs in the pictures are pretend and no pipeline is started.
// The tracing story also needs Jaeger on 127.0.0.1:16686, started beforehand
// with `npm run trace:up`; the site then runs with tracing on. Its last frame
// runs one test through `npm run test:traced`, which needs port 4173 free.
// The load-tests story runs a real `npm run k6:stress`, which needs k6 on the
// PC and port 4174 free, and starts its own fresh bank there (in memory).
// The mobile-app story drives the real phone app on the Android emulator with
// Appium (it needs the app built by `npm run test:mobile`, starts the emulator
// with no window when none runs, and points the app at the site on 4180).
// The k8s-jobs story (Windows only) runs a real `npm run k8s:test:jobs` on the
// local kind cluster, which must be up (`npm run k8s:tf:up`), and photographs
// a real k9s window in Windows Terminal while it runs.
//
// The argocd story deletes the bank from that same cluster, and ArgoCD brings it
// back by itself; it needs the cluster up too.
//
// The argocd-clusters story (Windows only) does the same in the second cluster, with a
// real k9s window for each cluster side by side; it needs both up
// (`npm run k8s:tf:up`, then `npm run k8s:staging:up`).
//
// Frames go to .artifacts/media/<story>/ (gitignored); the finished files go
// to docs/assets/.
//
//   npm run media:record              every story
//   npm run media:record -- runner    one story by name
//   npm run media:record -- --frames  frames only, skip the GIFs

// Files, paths, and starting programs.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn, spawnSync } = require("node:child_process");
// Waits for a server's ready line.
const { waitForReadyLine } = require("../ready-line");

// The repo's root folder.
const ROOT = path.resolve(__dirname, "..", "..");
// Where the frames go, and where the finished files go.
const FRAMES = path.join(ROOT, ".artifacts", "media");
const ASSETS = path.join(ROOT, "docs", "assets");
// The ports the site and the runner use here, and their addresses.
const SITE_PORT = 4180;
const RUNNER_PORT = 4181;
const SITE = `http://127.0.0.1:${SITE_PORT}`;
const RUNNER = `http://127.0.0.1:${RUNNER_PORT}`;
// The browser window's size.
const VIEWPORT = { width: 1600, height: 1000 };
// The password every recorded bank account signs up with.
const PASSWORD = "practice123";

// Wait the given number of milliseconds.
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Start a server with Node and wait for its health check: the bank's ready
// check for the site, the runner's own /api/health for the runner. Returns
// the process and a promise that it is up.
function startServer(label, args, cwd, env, url, healthPath) {
  // Start it, keeping its output for the error message.
  const child = spawn(process.execPath, args, {
    cwd,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  child.stdout.on("data", (chunk) => (log += chunk));
  child.stderr.on("data", (chunk) => (log += chunk));

  // Wait for the line it prints once it listens, the one with its own address
  // (the bank: "running at http://…", the runner: "test runner UI on
  // http://…"), up to 30 seconds; a server that quits ends the wait at once.
  // Then its health check must answer once. No polling and no pause (the
  // iron rule against flaky tests, 2026-12-13).
  const ownAddress = new RegExp(url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const ready = (async () => {
    try {
      await waitForReadyLine(child, ownAddress, 30_000, label);
      const response = await fetch(`${url}${healthPath}`);
      if (!response.ok) throw new Error(`health answered ${response.status}`);
    } catch (error) {
      throw new Error(
        `${label} did not start: ${error.message}\n${log.slice(-2000)}`,
      );
    }
  })();

  // The process, and the promise that it is up.
  return { child, ready };
}

// A page at rest for a screenshot: fonts loaded, every animation that ends has
// ended, then two frames drawn.
async function settled(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.effect?.getComputedTiming().endTime !== Infinity,
        )
        .map((animation) => animation.finished.catch(() => undefined)),
    );
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
  });
}

// One story: a name, the server it needs, and its steps. Each step does
// something, then the frame is taken with its caption. `key` marks the frame
// kept as the story's 1600px PNG.
class Story {
  // Its name, its page, its frames folder (emptied first), and its frames.
  constructor(name, page) {
    this.name = name;
    this.page = page;
    this.dir = path.join(FRAMES, name);
    this.frames = [];
    fs.rmSync(this.dir, { recursive: true, force: true });
    fs.mkdirSync(this.dir, { recursive: true });
  }

  // Wait, take the screenshot, and note the frame with its caption.
  async frame(caption, options = {}) {
    // Let fonts and transitions settle, by the page's own events: fonts
    // loaded, every animation that ends has ended (endless ones, like the
    // home picture's coins, are left running), then two drawn frames. No
    // fixed pause (the iron rule against flaky tests, 2026-12-13).
    await settled(this.page);
    const file = `${String(this.frames.length + 1).padStart(2, "0")}.png`;
    await this.page.screenshot({ path: path.join(this.dir, file) });
    this.frames.push({
      file,
      caption,
      key: options.key || null,
      hold: options.hold || 1,
    });
    console.log(`  [${this.name}] ${file} ${caption}`);
  }

  // Write frames.json for make-gifs.py.
  save() {
    fs.writeFileSync(
      path.join(this.dir, "frames.json"),
      `${JSON.stringify({ story: this.name, frames: this.frames }, null, 2)}\n`,
    );
  }
}

// ---------------------------------------------------------------------------
// Site helpers
// ---------------------------------------------------------------------------

async function signUp(page, name) {
  // Sign up a fresh bank account through the API; returns its email.
  const email = `media-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.test`;
  const response = await page.request.post(`${SITE}/api/bank/register`, {
    data: { fullName: name, email, password: PASSWORD, acceptTerms: true },
  });
  // Anything but 201 Created is an error.
  if (response.status() !== 201) {
    throw new Error(
      `sign-up failed: ${response.status()} ${await response.text()}`,
    );
  }
  return email;
}

// ---------------------------------------------------------------------------
// Stories
// ---------------------------------------------------------------------------

async function bankTour(page) {
  // The bank tour: home, markets, a coin, the accounts, and the transfer page.
  const story = new Story("bank-tour", page);

  // The home page.
  await page.goto(`${SITE}/app`);
  await page.getByTestId("app-home").waitFor();
  await story.frame(
    "Sandbox Bank: a banking and crypto-exchange application with seeded defects",
    {
      key: "bank-home",
    },
  );

  // The markets.
  await page.goto(`${SITE}/app/markets`);
  await page.getByTestId("market-list").waitFor();
  await story.frame("Simulated live market data, generated per user");

  // One coin's page.
  await page.goto(`${SITE}/app/markets/BTC`);
  await page.getByTestId("coin-price").waitFor();
  await story.frame("Asset detail page with price history", {
    key: "bank-coin",
  });

  // Sign up, and show the accounts.
  await signUp(page, "Maya Media");
  await page.goto(`${SITE}/app/bank`);
  await page.getByTestId("bank-total").waitFor();
  await story.frame("Customer accounts persisted in PostgreSQL", {
    key: "bank-accounts",
  });

  // The transfer page.
  await page.goto(`${SITE}/app/bank/transfer`);
  await page.getByTestId("transfer-amount").waitFor();
  await story.frame(
    "Transfers, bill payments and loans, also available through REST and GraphQL",
  );

  // Write the story's frames.json.
  story.save();
}

// Practice mode: the faults list, the switch, one fault caught, and its answer.
async function practiceMode(page) {
  const story = new Story("practice-mode", page);

  // Sign up, and open Your progress, the checklist of faults.
  await signUp(page, "Practice Media");
  await page.goto(`${SITE}/app/practice/progress`);
  await page.getByTestId("practice-tracker").waitFor();
  await story.frame("Seeded defects, tracked by difficulty level");

  // Turn the faults on.
  await page.getByTestId("practice-switch").click();
  await page.waitForLoadState("load");
  await page.locator('[data-testid="practice-state"].is-on').waitFor();
  await story.frame("Defects are activated for the current session only");

  // The rounding fault shows on about every second amount, so the amount is
  // found first, through the same quote the page asks for: with practice on,
  // a faulty quote's schedule ends with money still owing.
  const terms = [12, 24, 36, 60];
  let picked = null;

  // Try amounts and terms until a quote's schedule ends with money owing.
  for (let i = 0; i < 40 && !picked; i += 1) {
    const amountCents = 1_234_567 + i * 100_003;
    const termMonths = terms[i % terms.length];
    const quote = await (
      await page.request.get(
        SITE +
          "/api/bank/loans/quote?amountCents=" +
          amountCents +
          "&termMonths=" +
          termMonths,
      )
    ).json();
    const rows = Array.isArray(quote.schedule) ? quote.schedule : [];
    const left = rows.length ? rows[rows.length - 1].balanceCents : 0;
    if (left > 0) picked = { amountCents, termMonths };
  }
  if (!picked) throw new Error("no loan amount showed the rounding fault");

  // Ask for that loan on the page.
  await page.goto(`${SITE}/app/bank/loans`);
  await page.getByTestId("loan-form").waitFor();
  await page
    .getByTestId("loan-amount")
    .fill((picked.amountCents / 100).toFixed(2));
  await page.getByTestId("loan-term").selectOption(String(picked.termMonths));
  await page.getByTestId("loan-quote").waitFor();
  await story.frame("A loan quote, requested as a customer");

  // Open the schedule, and outline its last row.
  await page.getByTestId("quote-toggle-schedule").click();
  const last = page.locator(
    `[data-testid="quote-schedule-balance-${picked.termMonths}"]`,
  );
  await last.scrollIntoViewIfNeeded();
  await last.evaluate((node) => {
    node.closest("tr").style.outline = "2px solid #fb7185";
  });
  await story.frame(
    "Defect reproduced: the repayment schedule leaves an outstanding balance",
    {
      key: "practice-caught",
      hold: 2,
    },
  );

  // Open the fault's line on Your progress, and reveal the answer.
  await page.goto(`${SITE}/app/practice/progress`);
  await page.getByTestId("bug-open-bankLoanRounding").scrollIntoViewIfNeeded();
  await page.getByTestId("bug-open-bankLoanRounding").click();
  await page.getByTestId("bug-reveal-bankLoanRounding").click();
  await page.getByTestId("bug-answer-bankLoanRounding").waitFor();
  await story.frame(
    "Expected result and verdict: product defect or test maintenance",
    { hold: 2 },
  );

  // Off again, so the next story starts clean.
  await page.getByTestId("practice-switch").click();
  await page.waitForLoadState("load");

  // Write the story's frames.json.
  story.save();
}

// Cards: get one, then pay a shop with it.
async function cards(page) {
  // The story.
  const story = new Story("bank-cards", page);

  // Sign up, and open the cards page.
  await signUp(page, "Cards Media");
  await page.goto(`${SITE}/app/bank/cards`);
  await page.getByTestId("cards-issue").waitFor();
  await story.frame("Virtual debit cards, one per account");

  // Get a card, and read its id.
  await page.locator('[data-testid^="card-get-"]').first().click();
  const card = page.locator('[data-testid^="card-"][data-status]').first();
  await card.waitFor();
  const id = (await card.getAttribute("data-testid")).replace("card-", "");
  await story.frame("Card issued with a limit based on the account balance");

  // Open its details and type an amount.
  await page.getByTestId(`card-details-${id}`).click();
  await page.getByTestId(`spend-form-${id}`).waitFor();
  await page.getByTestId(`spend-amount-${id}`).fill("24.50");
  await story.frame("Card payment at a merchant");

  // Pay, and show the result.
  await page.getByTestId(`spend-submit-${id}`).click();
  await page.getByTestId(`spend-result-${id}`).waitFor();
  await page.getByTestId(`spend-result-${id}`).scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 260);
  await story.frame("Payment approved and posted to the transaction history", {
    key: "bank-cards",
    hold: 2,
  });

  // Write the story's frames.json.
  story.save();
}

// Developer keys: make one, see it once, then see it kept short.
async function developerKeys(page) {
  // The story.
  const story = new Story("developer-keys", page);

  // Sign up, and name a key.
  await signUp(page, "Keys Media");
  await page.goto(`${SITE}/app/developer`);
  await page.getByTestId("key-form").waitFor();
  await page.getByTestId("key-name").fill("Postman on my laptop");
  await story.frame("API keys with a name and a scope");

  // Make it.
  await page.getByTestId("key-create").click();
  await page.getByTestId("key-fresh").waitFor();
  await story.frame("The key is displayed once, with a cURL example", {
    key: "developer-keys",
    hold: 2,
  });

  // Close it: only its first characters stay in the list.
  await page.getByTestId("key-token-done").click();
  await page.getByTestId("keys-list").waitFor();
  await story.frame("Stored keys are identified by prefix and can be revoked");

  // Write the story's frames.json.
  story.save();
}

// The test runner: sign in, the dashboard, the picker, a run, a failure, and
// the history.
async function runner(page) {
  // The story.
  const story = new Story("runner", page);

  // The stub's own label is hidden in the pictures; the README says they were
  // recorded with the stub.
  await page
    .addStyleTag({ content: ".stub-flag { display: none !important; }" })
    .catch(() => {});
  page.on("load", () => {
    page
      .addStyleTag({ content: ".stub-flag { display: none !important; }" })
      .catch(() => {});
  });

  // The sign-in screen, filled in.
  await page.goto(RUNNER);
  await page.getByTestId("auth-screen").waitFor();
  await page.addStyleTag({
    content: ".stub-flag { display: none !important; }",
  });
  await page.getByTestId("signin-username").fill("maya");
  await page.getByTestId("signin-password").fill("maya-runner-pass-1");
  await story.frame(
    "Authentication without a GitHub account or repository access",
  );

  // Sign in: the dashboard.
  await page.getByTestId("signin-submit").click();
  await page.getByTestId("quick-row").first().waitFor();
  await page.getByTestId("tile-total").filter({ hasNotText: "—" }).waitFor();
  await story.frame("Dashboard: test suites with their latest results", {
    key: "test-runner-dashboard",
  });

  // The Run tab.
  await page.getByTestId("tab-run").click();
  await page.getByTestId("flow-row").first().waitFor();
  await story.frame("Selection by suite, page or individual check", {
    key: "runner-picker",
  });

  // Search the single checks.
  await page.getByTestId("picker-level-spec").click();
  await page.getByTestId("flow-filter").fill("cards");
  await story.frame("Search across suites, pages and checks");

  // Pick a suite, and fill in the reason.
  await page.getByTestId("flow-filter").fill("");
  await page.getByTestId("picker-level-group").click();
  await page
    .locator('[data-testid="flow-run"][data-flow-id="group-sanity"]')
    .click();
  await page.getByTestId("run-confirm").waitFor();
  await page.getByTestId("run-confirm-reason").fill("before the release");
  await story.frame("Confirmation: scope, target and estimated duration", {
    key: "runner-confirm",
  });

  // Start it, and show it running.
  await page.getByTestId("run-confirm-start").click();
  await page.getByTestId("panel-run-view").waitFor();
  await page.getByTestId("rail-step").first().waitFor();
  await page
    .locator('[data-testid="rail-step"][data-stage="tests"][data-state="run"]')
    .waitFor({ timeout: 20_000 });
  await story.frame("Live execution status: plan, tests and report");

  // Wait for the failure.
  await page
    .getByTestId("run-view-failure")
    .first()
    .waitFor({ timeout: 30_000 });
  await story.frame("Failed tests with their assertion messages", {
    key: "runner-run-page",
    hold: 2,
  });

  // Back to the history.
  await page.getByTestId("run-view-back").click();
  await page.getByTestId("history-row").first().waitFor();
  await story.frame("Execution history by user and outcome", {
    hold: 2,
  });

  // Write the story's frames.json.
  story.save();
}

// The Reports and Triage tabs over the stub's two weeks of seeded runs.
async function runnerReports(page) {
  // The story, and a way to hide the stub's label on every page.
  const story = new Story("runner-reports", page);
  const hideStub = () =>
    page
      .addStyleTag({ content: ".stub-flag { display: none !important; }" })
      .catch(() => {});

  // Hide it on each page load, and open the runner.
  page.on("load", hideStub);
  await page.goto(RUNNER);
  await hideStub();

  // Sign in.
  await page.getByTestId("auth-screen").waitFor();
  await page.getByTestId("signin-username").fill("maya");
  await page.getByTestId("signin-password").fill("maya-runner-pass-1");
  await page.getByTestId("signin-submit").click();
  await page.getByTestId("runner-screen").waitFor();

  // The Reports tab.
  await page.getByTestId("tab-reports").click();
  await page.getByTestId("report-runs").filter({ hasNotText: "—" }).waitFor();
  await story.frame("Reports: pass rate and trends over 14 days", {
    key: "runner-reports",
  });

  // The pass-rate chart.
  await page.getByTestId("chart-pass-rate").scrollIntoViewIfNeeded();
  await story.frame("Pass rate and volume per execution");

  // Back to the top, filtered to one flow.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByTestId("reports-flow").selectOption("group-regression");
  await page.getByTestId("report-runs").filter({ hasNotText: "—" }).waitFor();
  await story.frame("Filters by flow, user, period and outcome");

  // The Triage tab, for every flow.
  await page.getByTestId("tab-triage").click();
  await page
    .getByTestId("reports-flow")
    .selectOption("")
    .catch(() => {});
  await page.getByTestId("triage-flow").selectOption("");
  await page.getByTestId("triage-test").first().waitFor();
  await story.frame("Triage: recurring failures, flaky tests and root causes");

  // Open the first failure.
  const first = page.getByTestId("triage-test").first();
  await first.locator("summary").click();
  await first.getByTestId("triage-similar").waitFor();
  await story.frame("Failure classification with similar known issues", {
    key: "runner-triage",
    hold: 2,
  });

  // The failures grouped by error.
  await page.getByTestId("triage-groups").scrollIntoViewIfNeeded();
  await story.frame("Grouped errors, with HTML and CSV export", {
    hold: 2,
  });

  // Write the story's frames.json.
  story.save();
}

// ---------------------------------------------------------------------------
// Tracing helpers
// ---------------------------------------------------------------------------

// Jaeger on this PC (`npm run trace:up`): the viewer, and its API.
const JAEGER = "http://127.0.0.1:16686";

// Whether Jaeger is up: its list of services answers.
async function jaegerIsUp() {
  try {
    return (await fetch(`${JAEGER}/api/v3/services`)).ok;
  } catch {
    return false;
  }
}

// The id of the trace whose request span carries this bank request id. Spans
// reach Jaeger in batches, so it asks every half second for up to 15 seconds.
async function traceFor(operation, requestId) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    // The traces for that route in the last ten minutes.
    const now = Date.now();
    const query = new URLSearchParams({
      "query.service_name": "sandbox-bank",
      "query.operation_name": operation,
      "query.start_time_min": new Date(now - 600_000).toISOString(),
      "query.start_time_max": new Date(now + 60_000).toISOString(),
    });
    const answer = await fetch(`${JAEGER}/api/v3/traces?${query}`);
    if (answer.ok) {
      // Every span in the answer, and the one with this request id.
      const body = await answer.json();
      const spans = (body.result?.resourceSpans ?? []).flatMap((resource) =>
        (resource.scopeSpans ?? []).flatMap((scope) => scope.spans ?? []),
      );
      const found = spans.find((span) =>
        (span.attributes ?? []).some(
          (a) =>
            a.key === "bank.request_id" && a.value?.stringValue === requestId,
        ),
      );
      if (found) return found.traceId;
    }
    await sleep(500);
  }
  throw new Error(`no trace for ${operation} with request id ${requestId}`);
}

// A bank customer for the API only: a separate cookie jar, signed up and
// signed in. Returns the request context.
async function apiCustomer(name) {
  const { request } = require("playwright");
  const api = await request.newContext({ baseURL: SITE });
  const email = `media-${name.toLowerCase()}-${Date.now()}@example.test`;
  const signUp = await api.post("/api/bank/register", {
    data: {
      fullName: `${name} Media`,
      email,
      password: PASSWORD,
      acceptTerms: true,
    },
  });
  const signIn = await api.post("/api/bank/login", {
    data: { email, password: PASSWORD },
  });
  // Anything but 201 and 200 is an error.
  if (signUp.status() !== 201 || signIn.status() !== 200) {
    throw new Error(
      `${name} could not sign up and in: ${signUp.status()}, ${signIn.status()}`,
    );
  }
  return { api, signInId: signIn.headers()["x-request-id"] };
}

// One trace in Jaeger, with its UPDATE bank_payees span and that span's
// attributes opened, so the query text shows.
async function openPayeeQuery(page, traceId) {
  await page.goto(`${JAEGER}/trace/${traceId}`);
  await page.getByRole("switch", { name: /UPDATE bank_payees/ }).click();
  await page.getByRole("switch", { name: /^Attributes:/ }).click();
}

async function tracing(page) {
  // Tracing: the trace list, one request's queries, and a planted bug that
  // the trace explains. The site was started with tracing on (see main).
  const story = new Story("tracing", page);

  // Alice saves a payee; Bob, a second customer, will try to delete it.
  const alice = await apiCustomer("Alice");
  const bob = await apiCustomer("Bob");
  const saved = await alice.api.post("/api/bank/payees", {
    data: { name: "Alice Landlord", reference: "ACC-12345" },
  });
  const payeeId = (await saved.json()).payee.id;

  // Practice mode off: the bank refuses (404, no such payee for Bob).
  const refused = await bob.api.delete(`/api/bank/payees/${payeeId}`, {
    data: {},
  });
  // Practice mode on, for Bob's session only, then the same delete (200).
  await bob.api.post("/api/practice", { data: { on: true } });
  const allowed = await bob.api.delete(`/api/bank/payees/${payeeId}`, {
    data: {},
  });
  if (refused.status() !== 404 || allowed.status() !== 200) {
    throw new Error(
      `the payee delete answered ${refused.status()} then ${allowed.status()}, not 404 then 200`,
    );
  }

  // The three traces: Bob's sign-in, and the two deletes.
  const signInTrace = await traceFor("POST /api/bank/login", bob.signInId);
  const refusedTrace = await traceFor(
    "DELETE /api/bank/payees/:id",
    refused.headers()["x-request-id"],
  );
  const allowedTrace = await traceFor(
    "DELETE /api/bank/payees/:id",
    allowed.headers()["x-request-id"],
  );

  // The trace list.
  await page.goto(`${JAEGER}/search?service=sandbox-bank&lookback=5m&limit=20`);
  await page.getByRole("heading", { name: /\d+ traces?/ }).waitFor();
  await story.frame("Distributed tracing: every request is recorded in Jaeger");

  // One request and its queries.
  await page.goto(`${JAEGER}/trace/${signInTrace}`);
  await page
    .getByRole("switch", { name: /SELECT bank_users/ })
    .first()
    .waitFor();
  await story.frame("Login request with its database queries as child spans");

  // The delete with practice mode off: the query checks the owner.
  await openPayeeQuery(page, refusedTrace);
  await story.frame(
    "Authorized behavior: the query verifies ownership and returns 404",
    { hold: 2 },
  );

  // The same delete with practice mode on: the owner check is gone.
  await openPayeeQuery(page, allowedTrace);
  await story.frame(
    "Seeded defect: the ownership check is missing, and the request returns 200",
    { hold: 2, key: "tracing-payee-trace" },
  );

  // The same bug from its own test: `npm run test:traced` runs the planted
  // payee test, whose steps and the bank's spans share one trace. It starts
  // the suite's own site on 4173, without DATABASE_URL so it can never touch
  // Neon, and prints the link to the test's trace in its [RESULT] block.
  const env = { ...process.env, FORCE_COLOR: "0" };
  delete env.DATABASE_URL;
  const run = spawnSync(
    process.execPath,
    [
      path.join(ROOT, "scripts", "tracing", "test-traced.js"),
      "tests/e2e/functional/negative/bank-money-bugs.spec.ts",
      "-g",
      "bankPayeeIdor",
    ],
    { cwd: ROOT, env, encoding: "utf8" },
  );
  const testTrace = /\/trace\/([0-9a-f]{32})/.exec(run.stdout ?? "")?.[1];
  if (run.status !== 0 || !testTrace) {
    throw new Error(
      `the traced test run failed:\n${`${run.stdout}${run.stderr}`.slice(-2000)}`,
    );
  }
  await page.goto(`${JAEGER}/trace/${testTrace}`);
  await page
    .getByRole("switch", { name: /POST \/api\/bank\/register/ })
    .first()
    .waitFor();
  await story.frame("Test steps and application spans on a single timeline", {
    hold: 2,
  });

  // Close the two customers' cookie jars, and write the story's frames.json.
  await alice.api.dispose();
  await bob.api.dispose();
  story.save();
}

// A text made safe to put inside HTML.
function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// A terminal window holding real output, for the load-tests story. A line of
// null is a gap where lines were left out; a line starting "$ " is the
// command typed.
function terminalHtml(title, lines) {
  // Each line coloured by what it is: the command, a pass, the [RESULT]
  // frame, a gap, or plain output.
  const rows = lines.map((line) => {
    if (line === null) return `<div class="gap">…</div>`;
    let kind = "";
    if (line.startsWith("$ ")) kind = "prompt";
    else if (
      /✓|PASSED|^\s+PASS\s|: adds up|: balanced|none below zero/.test(line)
    )
      kind = "pass";
    else if (/\[RESULT\]|^=+$/.test(line)) kind = "frame";
    return `<div class="${kind}">${escapeHtml(line) || "&nbsp;"}</div>`;
  });
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    html, body { margin: 0; height: 100%; background: #0b0e14; }
    body { display: flex; padding: 28px; box-sizing: border-box; }
    .window { flex: 1; border: 1px solid #232a35; border-radius: 12px;
      background: #11151c; overflow: hidden; display: flex; flex-direction: column; }
    .bar { display: flex; align-items: center; gap: 8px; padding: 12px 16px;
      border-bottom: 1px solid #232a35; color: #8b949e;
      font: 15px "Segoe UI", system-ui, sans-serif; }
    .dot { width: 12px; height: 12px; border-radius: 50%; background: #30363d; }
    .bar span { margin-left: 10px; }
    pre { margin: 0; padding: 20px 28px; color: #c9d1d9; white-space: pre;
      font: 20px/1.4 "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace; }
    .prompt { color: #7ee787; }
    .pass { color: #56d364; }
    .frame { color: #79c0ff; }
    .gap { color: #6e7681; }
  </style></head><body><div class="window">
    <div class="bar"><i class="dot"></i><i class="dot"></i><i class="dot"></i><span>${escapeHtml(title)}</span></div>
    <pre>${rows.join("")}</pre>
  </div></body></html>`;
}

// Load tests: the six k6 stages in the test runner, then a real stress run on
// this PC. The run is real: `npm run k6:stress` starts its own fresh bank on
// 127.0.0.1:4174 (PGlite in memory, never Neon), and the terminal frames show
// its own output, cut but never written by hand.
async function loadTests(page) {
  // The story.
  const story = new Story("load-tests", page);

  // The stub's own label is hidden, as in the runner story.
  const hideStub = () =>
    page
      .addStyleTag({ content: ".stub-flag { display: none !important; }" })
      .catch(() => {});
  page.on("load", hideStub);

  // Sign in, open the Run tab at the suites, and show the Performance (k6)
  // heading with its six load tests.
  await page.goto(RUNNER);
  await page.getByTestId("auth-screen").waitFor();
  await hideStub();
  await page.getByTestId("signin-username").fill("maya");
  await page.getByTestId("signin-password").fill("maya-runner-pass-1");
  await page.getByTestId("signin-submit").click();
  await page.getByTestId("quick-row").first().waitFor();
  await page.getByTestId("tab-run").click();
  await page.getByTestId("picker-level-group").click();
  const performance = page
    .getByTestId("flow-list")
    .locator('[data-testid="suite-section"][data-category="performance"]');
  await performance.waitFor();
  await performance.evaluate((section) =>
    section.scrollIntoView({ block: "center" }),
  );
  await story.frame("Performance suites in the test runner: six k6 profiles");

  // Pick the Load test: one question first.
  await page
    .locator('[data-testid="flow-run"][data-flow-id="group-perf-load"]')
    .click();
  await page.getByTestId("run-confirm").waitFor();
  await page.getByTestId("run-confirm-reason").fill("before the release");
  await story.frame("Executed on a GitHub runner against an isolated instance");
  await page.getByTestId("run-confirm-cancel").click();

  // The real run on this PC. Its database is in memory: DATABASE_URL is
  // removed here, and run.js removes it again.
  const env = { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1" };
  delete env.DATABASE_URL;
  console.log("  [load-tests] running npm run k6:stress (about a minute)");
  const run = spawnSync("npm run k6:stress", {
    cwd: ROOT,
    env,
    encoding: "utf8",
    shell: true,
  });
  // The whole output is kept beside the frames, to check them against.
  fs.writeFileSync(path.join(story.dir, "k6-output.txt"), run.stdout ?? "");
  if (run.status !== 0) {
    throw new Error(
      `npm run k6:stress failed (${run.status}):\n${`${run.stdout}${run.stderr}`.slice(-2000)}`,
    );
  }
  const out = run.stdout.replace(/\r/g, "").split("\n");

  // Where each part of the output starts: k6's scenarios, the first progress
  // block past half way, the last progress block, and the [RESULT] block.
  // The first line matching from a place on, and the last one before a place.
  const find = (test, from = 0) => {
    const at = out.findIndex((line, index) => index >= from && test(line));
    if (at < 0) throw new Error(`the k6 output has no line matching ${test}`);
    return at;
  };
  const lastBefore = (test, before) => {
    for (let index = before - 1; index >= 0; index -= 1) {
      if (test(out[index])) return index;
    }
    throw new Error(`the k6 output has no line matching ${test}`);
  };
  const progressStart = (line) => line.startsWith("running (");
  const blank = (line) => line.trim() === "";
  const banner = find((line) => line.includes("Grafana"));
  const scenarios = find((line) => line.includes("scenarios:"));
  const scenarioEnd = find(blank, scenarios);
  // A scenario's progress line ("checkouts [ 51% ] 6 VUs ..."), not setup's.
  const half = find((line) => {
    const percent = /\[\s*(\d+)% \] .*VUs/.exec(line);
    return Boolean(percent) && Number(percent[1]) >= 50;
  }, scenarioEnd);
  const halfBlock = lastBefore(progressStart, half);
  const result = find((line) => line.includes("[RESULT]"));
  const resultEnd = find((line) => /^=+$/.test(line), result + 1);
  const lastBlock = lastBefore(progressStart, result);
  const blockEnd = (start) => find(blank, start);

  // Frame: the command, the fresh bank, k6 and its scenarios.
  const command = "$ npm run k6:stress";
  const head = out.slice(0, banner).filter((line) => !blank(line));
  await page.goto("about:blank");
  await page.setContent(
    terminalHtml("npm run k6:stress", [
      command,
      ...head,
      "",
      ...out.slice(banner, scenarioEnd),
    ]),
  );
  await story.frame("Local execution: npm run k6:stress");

  // Frame: the run past half way.
  await page.setContent(
    terminalHtml("npm run k6:stress", [
      command,
      ...head,
      null,
      ...out.slice(scenarios, scenarioEnd),
      null,
      ...out.slice(halfBlock, blockEnd(halfBlock)),
    ]),
  );
  await story.frame(
    "Concurrent virtual users: purchases, logins and transfers",
  );

  // Frame: the end and the [RESULT] block.
  await page.setContent(
    terminalHtml("npm run k6:stress", [
      command,
      null,
      ...out.slice(lastBlock, blockEnd(lastBlock)),
      "",
      ...out.slice(result, resultEnd + 1),
    ]),
  );
  await story.frame(
    "Result: latency against thresholds, errors by code and data integrity",
    { hold: 3, key: "load-tests-result" },
  );

  // Write the story's frames.json.
  story.save();
}

// ---------------------------------------------------------------------------
// Tests inside the cluster (k8s-jobs)
// ---------------------------------------------------------------------------

// The k9s window's title, the tool that photographs it and types into it, and
// kubectl's place: the kind cluster, the website's namespace.
const K9S_TITLE = "k9s-record";
const WINDOW_TOOL = path.join(__dirname, "terminal-window.ps1");
const KUBE = ["--context", "kind-agents-playground", "-n", "agents-playground"];

// Runs terminal-window.ps1 on a k9s window, by its title.
function windowTool(args, title = K9S_TITLE) {
  return spawnSync(
    "powershell",
    [
      "-NoProfile",
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      WINDOW_TOOL,
      "-Title",
      title,
      ...args,
    ],
    { encoding: "utf8" },
  );
}

// The phase of each test pod in the website's namespace (Running, Succeeded…).
function testPodPhases() {
  const out = spawnSync(
    "kubectl",
    [
      ...KUBE,
      "get",
      "pods",
      "-l",
      "app=website-tests",
      "-o",
      "jsonpath={range .items[*]}{.status.phase}{'\\n'}{end}",
    ],
    { encoding: "utf8" },
  );
  return String(out.stdout || "")
    .split(/\r?\n/)
    .filter(Boolean);
}

// Waits until a check is true, looking every two seconds.
async function waitUntil(check, seconds, what) {
  for (let waited = 0; waited < seconds; waited += 2) {
    if (check()) return;
    await sleep(2000);
  }
  throw new Error(`gave up waiting for ${what} after ${seconds} s`);
}

// A photo of the real window, on the same dark page as terminalHtml, so the
// frame has the size of every other story's.
function windowHtml(base64) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    html, body { margin: 0; height: 100%; background: #0b0e14; }
    body { display: flex; align-items: center; justify-content: center;
      padding: 28px; box-sizing: border-box; }
    img { max-width: 100%; max-height: 100%; border-radius: 10px;
      box-shadow: 0 0 0 1px #232a35; }
  </style></head><body><img src="data:image/png;base64,${base64}"></body></html>`;
}

// Tests inside the cluster: a real `npm run k8s:test:jobs`, watched in a real
// k9s window. Windows only: it opens Windows Terminal (wt.exe) running
// `npm run k8s:k9s`, photographs the window with terminal-window.ps1 (its own
// pixels) and types k9s's keys into it, so the window comes to the front while
// it records. Needs Docker, the cluster up (npm run k8s:tf:up) and k9s, and
// about six minutes. Nothing is drawn: the last frame is the run's own summary.
async function k8sJobs(page) {
  // Windows, and the cluster up.
  if (process.platform !== "win32") {
    throw new Error("the k8s-jobs story records a Windows Terminal window");
  }
  const ready = spawnSync(
    "kubectl",
    [
      ...KUBE,
      "wait",
      "--for=condition=available",
      "deployment/agents-playground",
      "--timeout=60s",
    ],
    { encoding: "utf8" },
  );
  if (ready.status !== 0) {
    throw new Error(
      "the k8s-jobs story needs the cluster: start Docker Desktop, then npm run k8s:tf:up",
    );
  }

  // The story, and the last run's Jobs out, so the first frame shows the
  // website alone.
  const story = new Story("k8s-jobs", page);
  spawnSync("kubectl", [
    ...KUBE,
    "delete",
    "jobs",
    "-l",
    "app=website-tests",
    "--ignore-not-found",
    "--wait=true",
  ]);
  await waitUntil(
    () => testPodPhases().length === 0,
    90,
    "the last run's pods to go",
  );

  // The k9s window, a fixed size, with a title of its own.
  spawn(
    "wt.exe",
    [
      "-w",
      "new",
      "--size",
      "150,34",
      "new-tab",
      "--title",
      K9S_TITLE,
      "--suppressApplicationTitle",
      "-d",
      ROOT,
      "powershell",
      "-NoExit",
      "-Command",
      "npm.cmd run k8s:k9s",
    ],
    { detached: true, stdio: "ignore" },
  ).unref();
  await waitUntil(
    () => windowTool(["-Action", "exists"]).status === 0,
    30,
    "the k9s window",
  );
  await sleep(6000);

  // A frame: the window photographed, then put on the page.
  const shot = async (caption, options) => {
    const file = path.join(
      story.dir,
      `window-${String(story.frames.length + 1).padStart(2, "0")}.png`,
    );
    const taken = windowTool(["-Action", "capture", "-Out", file]);
    if (taken.status !== 0) {
      throw new Error(`could not photograph the k9s window: ${taken.stderr}`);
    }
    await page.setContent(windowHtml(fs.readFileSync(file).toString("base64")));
    await story.frame(caption, options);
  };
  // Keys into k9s, then a moment for it to redraw. terminal-window.ps1 types
  // only once the k9s window is really in front; when Windows won't bring it
  // there (someone is using the PC), the story stops rather than show a frame
  // that isn't what its caption says.
  const keys = async (text, wait) => {
    const typed = windowTool(["-Action", "keys", "-Keys", text]);
    if (typed.status !== 0) {
      throw new Error(
        `the k9s window would not come to the front for "${text}"; nothing was typed. Leave the PC alone while it records, then run it again.`,
      );
    }
    await sleep(wait);
  };

  try {
    await shot("k9s: live view of the local cluster");

    // The real run, its output kept.
    let output = "";
    const run = spawn(
      process.execPath,
      [path.join(ROOT, "scripts", "k8s-jobs.js")],
      {
        cwd: ROOT,
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    run.stdout.on("data", (chunk) => (output += chunk));
    run.stderr.on("data", (chunk) => (output += chunk));
    const finished = new Promise((resolve) => run.on("exit", resolve));
    console.log(
      "  [k8s-jobs] running npm run k8s:test:jobs (about six minutes)",
    );

    // Three parts running.
    await waitUntil(
      () => testPodPhases().filter((phase) => phase === "Running").length >= 3,
      300,
      "three test pods running",
    );
    await sleep(8000);
    await shot("Test suite executed in-cluster as Kubernetes Jobs");

    // Two parts done, the next ones started.
    await waitUntil(
      () =>
        testPodPhases().filter((phase) => phase === "Succeeded").length >= 2,
      300,
      "two parts finished",
    );
    await sleep(4000);
    await shot("Jobs scheduled with a parallelism of three");

    // The longest part's log, live: filter to it, then `l`.
    await keys("/bank-screens{ENTER}", 1500);
    await keys("l", 7000);
    await shot("Live log of a test Job");

    // Back to the pods, the filter off, once a third part has passed.
    await keys("{ESC}", 1000);
    await keys("{ESC}", 1000);
    await waitUntil(
      () =>
        testPodPhases().filter((phase) => phase === "Succeeded").length >= 3,
      300,
      "three parts finished",
    );
    await sleep(3000);
    await shot("Completed Jobs are replaced by the next in the queue");

    // The run's end, and its own summary.
    const code = await finished;
    fs.writeFileSync(path.join(story.dir, "k8s-jobs-output.txt"), output);
    if (code !== 0) {
      throw new Error(
        `npm run k8s:test:jobs failed (${code}):\n${output.slice(-2000)}`,
      );
    }
    const lines = output.replace(/\r/g, "").split("\n");
    const start = lines.findIndex((line) =>
      line.startsWith("The website's tests in the cluster:"),
    );
    const end = lines.findIndex(
      (line, index) => index > start && line.startsWith("Build "),
    );
    if (start < 0 || end < 0) {
      throw new Error("the run's output has no summary");
    }
    const passes = lines
      .slice(start, end)
      .filter((line) => /^\s+PASS\s/.test(line));
    const passed = passes.reduce(
      (sum, line) => sum + Number((/(\d+) passed/.exec(line) || [0, 0])[1]),
      0,
    );
    const took = (/all ([\dm s]+)\./.exec(lines[end]) || [, "?"])[1].trim();
    // The summary, its timing line cut after the total (the rest names the
    // cache and runs off the frame).
    await page.setContent(
      terminalHtml("npm run k8s:test:jobs", [
        "$ npm run k8s:test:jobs",
        null,
        ...lines.slice(start, end),
        lines[end].replace(/ The Jobs stay.*$/, ""),
      ]),
    );
    await story.frame(
      `All ${passes.length} Jobs passed: ${passed} tests in ${took}`,
      { hold: 3, key: "k8s-jobs-result" },
    );
  } finally {
    // The window closes, as its X button closes it, and k9s with it: nothing
    // is typed, so nothing can land in another window.
    windowTool(["-Action", "close"]);
  }

  // Write the story's frames.json.
  story.save();
}

// ---------------------------------------------------------------------------
// The phone app (Part 7 of md/plans/mobile-app-plan.md)
// ---------------------------------------------------------------------------

// The app, as scripts/mobile/test.js builds it (npm run test:mobile), and its
// Android id (mobile/app.json).
const MOBILE = path.join(ROOT, "mobile");
const APK = path.join(
  MOBILE,
  "android",
  "app",
  "build",
  "outputs",
  "apk",
  "release",
  "app-release.apk",
);
const APP_ID = "com.agentssandbox.sandboxbank";
// The emulator scripts/mobile/test.js uses; MOBILE_AVD picks another.
const AVD = process.env.MOBILE_AVD || "Medium_Phone_API_37.0";

// The Android tools and Java, where Part 1 of the plan installed them (the
// same places scripts/mobile/test.js looks).
function androidTools() {
  const isWindows = process.platform === "win32";
  const sdk =
    [
      process.env.ANDROID_HOME,
      process.env.ANDROID_SDK_ROOT,
      process.env.LOCALAPPDATA
        ? path.join(process.env.LOCALAPPDATA, "Android", "Sdk")
        : "",
    ].find((dir) => dir && fs.existsSync(dir)) || "";
  const microsoft = "C:\\Program Files\\Microsoft";
  const jdk =
    process.env.JAVA_HOME ||
    (isWindows && fs.existsSync(microsoft)
      ? fs
          .readdirSync(microsoft)
          .filter((name) => name.startsWith("jdk-17"))
          .sort()
          .map((name) => path.join(microsoft, name))
          .pop() || ""
      : "");
  const exe = (name) => (isWindows ? `${name}.exe` : name);
  return {
    adb: path.join(sdk, "platform-tools", exe("adb")),
    emulator: path.join(sdk, "emulator", exe("emulator")),
    env: {
      ...process.env,
      ANDROID_HOME: sdk,
      ANDROID_SDK_ROOT: sdk,
      JAVA_HOME: jdk,
      APPIUM_HOME: path.join(MOBILE, ".appium"),
    },
  };
}

// The phone app on the Android emulator: the same bank, on a phone. It needs
// the app built (npm run test:mobile builds it); it starts the emulator with
// no window when none is running (and stops it after), and Appium; the app
// reaches this recorder's own bank through adb reverse (the phone's
// 127.0.0.1:4173 to 4180). Each frame is a real screenshot of the phone, on
// the same dark page as the k8s story's window. Every wait is for the real
// thing: the emulator's boot line, Appium's ready line, each screen's element
// (Appium waits for the screen to be still before it finds one).
async function mobileApp(page) {
  const tools = androidTools();
  if (!fs.existsSync(APK)) {
    throw new Error(
      "the mobile-app story needs the app built: npm run test:mobile builds it",
    );
  }
  const adb = (...args) =>
    spawnSync(tools.adb, args, {
      encoding: "utf8",
      env: tools.env,
    }).stdout.trim();
  const emulators = () =>
    adb("devices")
      .split("\n")
      .map((line) => line.trim().split(/\s+/))
      .filter(
        ([serial, state]) =>
          serial.startsWith("emulator-") && state === "device",
      )
      .map(([serial]) => serial);

  // The customer, their accounts and a card, made through the bank's API.
  const story = new Story("mobile-app", page);
  const email = await signUp(page, "Maya Phone");
  const accounts = await (
    await page.request.get(`${SITE}/api/bank/accounts`)
  ).json();
  const [checking, savings] = accounts.accounts;
  const issued = await page.request.post(`${SITE}/api/bank/cards`, {
    data: { accountId: checking.id },
  });
  if (issued.status() !== 201) throw new Error("the card was not issued");
  const card = (await issued.json()).card;

  // The emulator: the one running, or one started here.
  let emulator = null;
  let serial = emulators()[0];
  let appium = null;
  let driver = null;
  try {
    if (!serial) {
      console.log(`  [mobile-app] starting the emulator ${AVD} (no window)`);
      emulator = spawn(
        tools.emulator,
        ["-avd", AVD, "-no-snapshot-save", "-no-boot-anim", "-no-window"],
        { stdio: ["ignore", "pipe", "pipe"], env: tools.env },
      );
      await waitForReadyLine(
        emulator,
        /Boot completed/,
        240_000,
        "the emulator",
      );
      adb("wait-for-device");
      serial = emulators()[0];
    }

    // Appium, then the phone pointed at this recorder's bank.
    appium = spawn(
      process.execPath,
      [
        path.join(MOBILE, "node_modules", "appium", "index.js"),
        "--address",
        "127.0.0.1",
        "--port",
        "4723",
      ],
      { stdio: ["ignore", "pipe", "pipe"], env: tools.env, cwd: MOBILE },
    );
    await waitForReadyLine(appium, /listener started on/, 60_000, "Appium");
    adb("-s", serial, "reverse", "tcp:4173", `tcp:${SITE_PORT}`);

    // The app, freshly installed and signed out.
    const { remote } = require(
      path.join(MOBILE, "node_modules", "webdriverio"),
    );
    driver = await remote({
      hostname: "127.0.0.1",
      port: 4723,
      path: "/",
      logLevel: "warn",
      capabilities: {
        platformName: "Android",
        "appium:automationName": "UiAutomator2",
        "appium:udid": serial,
        "appium:app": APK,
        "appium:enforceAppInstall": true,
        "appium:disableIdLocatorAutocompletion": true,
        "appium:newCommandTimeout": 120,
      },
    });
    const byId = (id) => driver.$(`id=${id}`);
    const shown = async (id) => {
      const element = await byId(id);
      await element.waitForDisplayed({ timeout: 30_000 });
      return element;
    };
    // A frame: the keyboard put away, then the phone's own screenshot.
    const shot = async (caption, options) => {
      if (await driver.isKeyboardShown()) await driver.hideKeyboard();
      const png = await driver.takeScreenshot();
      await page.setContent(windowHtml(png));
      await story.frame(caption, options);
    };

    // Sign in by typing.
    await (await shown("login-email")).setValue(email);
    await (await shown("login-password")).setValue(PASSWORD);
    await shot("Sandbox Bank for Android, tested with Appium");
    await (await shown("login-submit")).click();
    await shown("home-greeting");
    await shown(`account-balance-${checking.id}`);
    await shot("Account overview, synchronized with the backend", {
      key: "mobile-home",
    });

    // Send money to Savings: the form, then the receipt.
    await (await shown("tab-pay")).click();
    await (await shown("pay-transfer")).click();
    await (await shown("transfer-to-number")).setValue(savings.number);
    await (await shown("transfer-amount")).setValue("25");
    await shot("Transfer between the customer's accounts");
    await (await shown("transfer-review")).click();
    await (await shown("transfer-confirm")).click();
    await shown("receipt-from-balance");
    await shot("Transfer confirmation with the updated balance", { hold: 2 });

    // Freeze the card with its switch.
    await (await shown("transfer-done")).click();
    await (await shown("tab-cards")).click();
    const freeze = await shown(`card-freeze-${card.id}`);
    await freeze.click();
    await driver.waitUntil(
      async () => (await freeze.getAttribute("checked")) === "true",
      {
        timeout: 30_000,
        timeoutMsg: "the card's switch never showed frozen",
      },
    );
    await shot("Card management: freezing a card");

    // Practice mode, on the phone too.
    await (await shown("tab-practice")).click();
    await shown("practice-count");
    await shot("Seeded defects, available in the mobile app", {
      hold: 2,
    });
    story.save();
  } finally {
    if (driver) await driver.deleteSession();
    if (serial) adb("-s", serial, "reverse", "--remove", "tcp:4173");
    if (appium) appium.kill();
    if (emulator && serial) adb("-s", serial, "emu", "kill");
    // adb leaves a helper running after its first use; stop it.
    adb("kill-server");
  }
}

// ---------------------------------------------------------------------------
// GitOps (argocd)
// ---------------------------------------------------------------------------

// kubectl on the kind cluster; its answer, or an error with kubectl's words.
function kubectl(...args) {
  const result = spawnSync(
    "kubectl",
    ["--context", "kind-agents-playground", ...args],
    { encoding: "utf8" },
  );
  if (result.error || result.status !== 0) {
    throw new Error(
      `kubectl ${args[0]} failed: ${result.error ? result.error.message : result.stderr.trim()}\nThe argocd story needs the cluster: start Docker Desktop, then npm run k8s:tf:up`,
    );
  }
  return result.stdout.trim();
}

// Waits until ArgoCD itself gives this answer about the bank.
function argoSays(field, value) {
  kubectl(
    "wait",
    "application/sandbox-bank",
    "-n",
    "argocd",
    `--for=jsonpath={.status.${field}.status}=${value}`,
    "--timeout=120s",
  );
}

// ArgoCD's own log of what it did with the bank, oldest first. An event's name ends
// with the moment it was made, finer than the seconds in its time.
function argoEvents() {
  const made = (event) => BigInt(`0x${event.metadata.name.split(".").pop()}`);
  return JSON.parse(
    kubectl(
      "get",
      "events",
      "-n",
      "argocd",
      "--field-selector=involvedObject.name=sandbox-bank",
      "-o",
      "json",
    ),
  ).items.sort((a, b) => (made(a) < made(b) ? -1 : 1));
}

// The events since the ones given, once ArgoCD has logged that the bank is healthy
// again. Each round is a real question to the cluster, with a deadline.
function argoRepaired(before) {
  const known = new Set(before.map((event) => event.metadata.name));
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    const events = argoEvents().filter((e) => !known.has(e.metadata.name));
    if (events.some((e) => / -> Healthy$/.test(e.message))) return events;
  }
  throw new Error("ArgoCD did not bring the bank back in two minutes");
}

// GitOps: the bank runs from Git, someone deletes it from the cluster, and ArgoCD
// puts it back with nobody pressing anything. Real from end to end, on the local
// kind cluster, which ends as it began.
async function argocd(page) {
  // The address and user, as npm run k8s:argocd gives them. The password goes
  // from the cluster into the sign-in form: never printed, never in a frame.
  const { FIRST_PASSWORD_SECRET, NAMESPACE, URL } = require("../k8s-argocd");
  argoSays("sync", "Synced");
  argoSays("health", "Healthy");
  const password = Buffer.from(
    kubectl(
      "get",
      "secret",
      FIRST_PASSWORD_SECRET,
      "-n",
      NAMESPACE,
      "-o",
      "jsonpath={.data.password}",
    ),
    "base64",
  ).toString("utf8");
  const story = new Story("argocd", page);

  await page.goto(URL);
  await page.locator('input[name="username"]').fill("admin");
  await page.locator('input[name="password"]').fill(password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(/\/applications/);

  // ArgoCD fills its screens in a moment later; a frame waits until nothing on
  // the page says "Loading..." any more.
  const loaded = () =>
    page.waitForFunction(() => !/Loading/.test(document.body.innerText));

  // The bank's tile.
  await page.getByText("sandbox-bank").first().waitFor();
  await loaded();
  await story.frame("Argo CD keeps the cluster in sync with Git");

  // Everything the bank is made of.
  await page.goto(`${URL}/applications/argocd/sandbox-bank`);
  const status = page.locator(".application-status-panel");
  await status.getByText("Synced", { exact: true }).waitFor();
  await page.getByText("sandbox-insights").first().waitFor();
  await loaded();
  await story.frame("Synced: the live state matches the desired state in Git", {
    hold: 2,
  });

  // Someone deletes the bank by hand.
  const remove = [
    "delete",
    "deployment",
    "agents-playground",
    "-n",
    "agents-playground",
  ];
  const before = argoEvents();
  const answer = kubectl(...remove);
  const events = argoRepaired(before);
  // An empty page first: ArgoCD's own would go on drawing behind the terminal.
  await page.goto("about:blank");
  const typed = [`$ kubectl ${remove.join(" ")}`, answer];
  await page.setContent(terminalHtml("Terminal", typed));
  await story.frame(
    "A manual change: the Deployment is deleted from the cluster",
  );

  // What ArgoCD did about it, in its own words.
  await page.setContent(
    terminalHtml("Terminal", [
      ...typed,
      "",
      "$ kubectl get events -n argocd --field-selector=involvedObject.name=sandbox-bank",
      ...events.map(
        (event) =>
          `${event.lastTimestamp.slice(11, 19)}  ${event.message.replace(/\b([0-9a-f]{7})[0-9a-f]{33}\b/, "$1").replace(/ \(Caused by.*\)$/, "")}`,
      ),
    ]),
  );
  await story.frame(
    "Self-healing: Argo CD detects the drift and synchronizes automatically",
    { hold: 3, key: "argocd-self-healing" },
  );

  // Back as it was, seconds old.
  argoSays("sync", "Synced");
  argoSays("health", "Healthy");
  await page.goto(`${URL}/applications/argocd/sandbox-bank`);
  await status.getByText("Synced", { exact: true }).waitFor();
  await status.getByText("Healthy", { exact: true }).waitFor();
  await page.getByText("sandbox-insights").first().waitFor();
  await loaded();
  await story.frame("Restored without intervention: Synced and Healthy", {
    hold: 2,
  });
  story.save();
}

// The two clusters of the argocd-clusters story, left to right: the title over the
// window, the npm script that opens k9s on it, and kubectl's name for it.
const CLUSTER_WINDOWS = [
  {
    title: "Development (kind)",
    window: "k9s-development",
    script: "k8s:k9s",
    context: "kind-agents-playground",
  },
  {
    title: "Staging (k3s)",
    window: "k9s-staging",
    script: "k8s:staging:k9s",
    context: "k3d-sandbox-staging",
  },
];

// Photos of two real windows, side by side, each under its cluster's name.
function windowsHtml(pictures) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    html, body { margin: 0; height: 100%; background: #0b0e14; }
    body { display: flex; align-items: center; gap: 24px; padding: 28px;
      box-sizing: border-box; }
    figure { flex: 1; margin: 0; min-width: 0; }
    figcaption { color: #c9d1d9; padding: 0 0 14px 4px;
      font: 600 26px "Segoe UI", system-ui, sans-serif; }
    img { width: 100%; border-radius: 10px; box-shadow: 0 0 0 1px #232a35; }
  </style></head><body>${pictures
    .map(
      ({ title, base64 }) =>
        `<figure><figcaption>${escapeHtml(title)}</figcaption><img src="data:image/png;base64,${base64}"></figure>`,
    )
    .join("")}</body></html>`;
}

// The two k9s windows: open() starts them and waits until they show their pods,
// close() ends them as their X button does, and k9s with them.
function clusterWindows() {
  // k9s settings of the recording's own, so that two windows fit: four columns, no
  // logo. The PC's own k9s settings are not touched.
  const settings = fs.mkdtempSync(path.join(os.tmpdir(), "k9s-record-"));
  fs.writeFileSync(
    path.join(settings, "config.yaml"),
    "k9s:\n  refreshRate: 2\n  skipLatestRevCheck: true\n  ui:\n    logoless: true\n    splashless: true\n",
  );
  fs.writeFileSync(
    path.join(settings, "views.yaml"),
    "views:\n  v1/pods:\n    sortColumn: NAME:asc\n    columns: [NAME, READY, STATUS, AGE]\n",
  );

  const open = async () => {
    for (const { window, script } of CLUSTER_WINDOWS) {
      spawn(
        "wt.exe",
        [
          ...["-w", "new", "--size", "62,22", "new-tab", "--title", window],
          ...["--suppressApplicationTitle", "-d", ROOT],
          // Through cmd, because a new window does not get this program's variables.
          ...[
            "cmd",
            "/c",
            `set K9S_CONFIG_DIR=${settings}&&npm.cmd run ${script}`,
          ],
        ],
        { detached: true, stdio: "ignore" },
      ).unref();
      await waitUntil(
        () => windowTool(["-Action", "exists"], window).status === 0,
        30,
        `the ${window} window`,
      );
    }
    await sleep(8000);
  };
  const close = () => {
    for (const { window } of CLUSTER_WINDOWS) {
      windowTool(["-Action", "close"], window);
    }
    fs.rmSync(settings, { recursive: true, force: true });
  };
  return { open, close };
}

// Of many photos of a k9s window, the first of those with the most red in the list of
// pods: k9s paints a pod red while it is not ready. Null when none has any.
async function reddest(page, files) {
  let best = null;
  for (const file of files) {
    const red = await page.evaluate(
      async (source) => {
        const image = new Image();
        image.src = source;
        await image.decode();
        const canvas = new OffscreenCanvas(image.width, image.height);
        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0);
        // The list is the lower part; the header has a red "n/a" of its own.
        const top = Math.round(image.height * 0.42);
        const { data } = context.getImageData(
          0,
          top,
          image.width,
          image.height - top,
        );
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] > 200 && data[i + 1] < 100 && data[i + 2] < 60)
            count += 1;
        }
        return count;
      },
      `data:image/png;base64,${fs.readFileSync(file).toString("base64")}`,
    );
    if (red > (best?.red ?? 0)) best = { file, red };
  }
  return best?.file ?? null;
}

// One ArgoCD, two clusters: the bank is deleted in staging and comes back, and
// development does not notice. Real from end to end. When ArgoCD reads a rehearsal's
// Git server and not GitHub, the last frame promotes staging too: main changes only by
// a merge, so a recording never does it there.
async function argocdClusters(page) {
  if (process.platform !== "win32") {
    throw new Error(
      "the argocd-clusters story records Windows Terminal windows",
    );
  }
  const { FIRST_PASSWORD_SECRET, NAMESPACE, URL } = require("../k8s-argocd");
  const [, staging] = CLUSTER_WINDOWS;
  const app = ["application/sandbox-bank-staging", "-n", NAMESPACE];
  const inStaging = (...args) => {
    const result = spawnSync(
      "kubectl",
      ["--context", staging.context, "-n", "agents-playground", ...args],
      { encoding: "utf8" },
    );
    if (result.status !== 0) {
      throw new Error(`staging: ${result.stderr.trim()}`);
    }
    return result.stdout.trim();
  };
  const synced = () => {
    for (const [field, value] of [
      ["sync", "Synced"],
      ["health", "Healthy"],
    ]) {
      kubectl(
        ...["wait", ...app, "--timeout=180s"],
        `--for=jsonpath={.status.${field}.status}=${value}`,
      );
    }
  };
  synced();
  const story = new Story("argocd-clusters", page);

  // ArgoCD's own list of the clusters it deploys to. The password goes from the
  // cluster into the form: never printed, never in a frame.
  const password = Buffer.from(
    kubectl(
      ...["get", "secret", FIRST_PASSWORD_SECRET, "-n", NAMESPACE],
      ...["-o", "jsonpath={.data.password}"],
    ),
    "base64",
  ).toString("utf8");
  await page.goto(URL);
  await page.locator('input[name="username"]').fill("admin");
  await page.locator('input[name="password"]').fill(password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(/\/applications/);
  await page.goto(`${URL}/settings/clusters`);
  await page.getByText("k3d-sandbox-staging-server-0").first().waitFor();
  await page.waitForFunction(() => !/Loading/.test(document.body.innerText));
  await story.frame("One Argo CD instance deploys to two clusters", {
    hold: 2,
  });
  await page.goto("about:blank");

  const windows = clusterWindows();
  // Where a row of photos goes.
  const row = fs.mkdtempSync(path.join(os.tmpdir(), "k9s-row-"));

  // Both windows photographed, then put on the page. Staging can bring a photo taken
  // earlier.
  const shot = async (caption, options, stagingPhoto) => {
    const pictures = CLUSTER_WINDOWS.map(({ title, window }) => {
      const file = path.join(
        story.dir,
        `${window}-${String(story.frames.length + 1).padStart(2, "0")}.png`,
      );
      if (stagingPhoto && window === staging.window) {
        fs.copyFileSync(stagingPhoto, file);
      } else {
        const taken = windowTool(["-Action", "capture", "-Out", file], window);
        if (taken.status !== 0) {
          throw new Error(`could not photograph ${window}: ${taken.stderr}`);
        }
      }
      return { title, base64: fs.readFileSync(file).toString("base64") };
    });
    await page.setContent(windowsHtml(pictures));
    await story.frame(caption, options);
  };

  try {
    await windows.open();
    await shot(
      "Development and staging: two Kubernetes distributions, one source",
      {
        hold: 2,
      },
    );

    // Someone deletes the bank in staging.
    const old = inStaging(
      ...["get", "pods", "-l", "app=agents-playground", "-o", "name"],
    );
    const remove = ["delete", "deployment", "agents-playground"];
    // Photos in a row, from just before it: the new bank is red in k9s for the few
    // seconds until it is ready.
    const camera = spawn(
      "powershell",
      [
        ...["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", WINDOW_TOOL],
        ...["-Title", staging.window, "-Action", "burst", "-Seconds", "12"],
        ...["-Out", row],
      ],
      { stdio: "ignore" },
    );
    const photographed = new Promise((resolve) => camera.on("exit", resolve));
    await new Promise((resolve) => {
      const watch = fs.watch(row, () => {
        watch.close();
        resolve();
      });
    });
    const answer = inStaging(...remove);
    inStaging(
      "wait",
      "deployment/agents-playground",
      "--for=create",
      "--timeout=60s",
    );
    await page.setContent(
      terminalHtml("Terminal", [
        `$ kubectl --context ${staging.context} ${remove.join(" ")} -n agents-playground`,
        answer,
      ]),
    );
    await story.frame("A manual change: the Deployment is deleted in staging");
    await photographed;
    const red = await reddest(
      page,
      fs
        .readdirSync(row)
        .sort()
        .map((file) => path.join(row, file)),
    );
    if (!red)
      throw new Error("no photo shows the new bank before it was ready");
    await shot(
      "Drift corrected: the Deployment is recreated and not ready yet",
      { hold: 2 },
      red,
    );
    inStaging(
      ...["wait", "deployment/agents-playground", "--timeout=120s"],
      "--for=condition=Available",
    );
    inStaging("wait", old, "--for=delete", "--timeout=60s");
    synced();
    await sleep(3000);
    await shot(
      "Self-healing across clusters: staging is restored, development is unaffected",
      { hold: 3, key: "argocd-clusters" },
    );

    // The promotion, only in a rehearsal's Git.
    const repo = kubectl(
      "get",
      ...app,
      "-o",
      "jsonpath={.spec.source.repoURL}",
    );
    if (repo.startsWith("git://")) {
      const {
        STAGING_FILE,
        VERSION_FILE,
        versionIn,
      } = require("../bank-version");
      const line = (file) =>
        versionIn(fs.readFileSync(path.join(ROOT, file), "utf8"));
      const commit = kubectl(
        ...["exec", "git", "-n", "rehearsal", "--", "sh", "-c"],
        `cd /tmp/work && sed -i s/${line(STAGING_FILE)}/${line(VERSION_FILE)}/ ${STAGING_FILE} && git commit -qam promote && git push -q /tmp/repo.git main && git rev-parse HEAD`,
      );
      const before = inStaging(
        ...["get", "pods", "-l", "app=agents-playground", "-o", "name"],
      );
      kubectl(
        ...["annotate", ...app, "--overwrite"],
        "argocd.argoproj.io/refresh=normal",
      );
      kubectl(
        ...["wait", ...app, "--timeout=120s"],
        `--for=jsonpath={.status.sync.revision}=${commit}`,
      );
      synced();
      inStaging("wait", before, "--for=delete", "--timeout=60s");
      await sleep(3000);
      await shot(
        "Promotion: one line in Git moves staging to the same version",
        {
          hold: 3,
        },
      );
    }
  } finally {
    windows.close();
    fs.rmSync(row, { recursive: true, force: true });
  }
  story.save();
}

// Every story, the server it needs, and what records it.
const STORIES = {
  runner: { server: "runner", run: runner },
  "runner-reports": { server: "runner", run: runnerReports },
  // Needs k6 on the PC and port 4174 free; runs a real stress test (a minute).
  "load-tests": { server: "runner", run: loadTests },
  "bank-tour": { server: "site", run: bankTour },
  "practice-mode": { server: "site", run: practiceMode },
  "bank-cards": { server: "site", run: cards },
  "developer-keys": { server: "site", run: developerKeys },
  // Needs the phone app built (npm run test:mobile) and the Android tools;
  // starts the emulator (no window) when none is running.
  "mobile-app": { server: "site", run: mobileApp },
  // Needs Jaeger up (`npm run trace:up`); the site then starts with tracing on.
  tracing: { server: "site", run: tracing },
  // Windows only: needs Docker, the cluster up (npm run k8s:tf:up) and k9s;
  // runs a real npm run k8s:test:jobs (about six minutes) in a k9s window.
  "k8s-jobs": { server: null, run: k8sJobs },
  // Needs Docker and the cluster up (npm run k8s:tf:up). Its GIF goes on the
  // Kubernetes page, not in the README's (make-gifs.py, COMBINED_ORDER).
  argocd: { server: null, run: argocd },
  // Windows only: needs both clusters up (npm run k8s:tf:up, npm run k8s:staging:up)
  // and k9s. Its GIF goes on the Kubernetes page too.
  "argocd-clusters": { server: null, run: argocdClusters },
};

// ---------------------------------------------------------------------------

function findPython() {
  // The first Python that has Pillow, as [program, ...its first arguments];
  // null when none does. Last, `py -3`: with the repo's .venv active (the
  // Python suite's, which VS Code switches on in its terminals), python and
  // py both mean that venv, which has no Pillow; a version given to py skips
  // the venv and asks for the PC's own Python, where Pillow is.
  const candidates = [["python3"], ["python"], ["py"], ["py", "-3"]];
  for (const [program, ...first] of candidates) {
    // Try importing Pillow with it.
    const probe = spawnSync(
      program,
      [...first, "-c", "import PIL; print(PIL.__version__)"],
      {
        encoding: "utf8",
      },
    );
    if (probe.status === 0) return [program, ...first];
  }
  return null;
}

// Record each story asked for, then turn the frames into GIFs and PNGs.
async function main() {
  // --frames, and the story names asked for (all of them by default).
  const args = process.argv.slice(2);
  const framesOnly = args.includes("--frames");
  const wanted = args.filter((arg) => !arg.startsWith("--"));
  const names = wanted.length ? wanted : Object.keys(STORIES);

  // Every name must be a story.
  for (const name of names) {
    if (!STORIES[name]) {
      throw new Error(
        `Unknown story "${name}". Stories: ${Object.keys(STORIES).join(", ")}`,
      );
    }
  }

  // Python with Pillow is needed unless --frames.
  const python = framesOnly ? null : findPython();
  if (!framesOnly && !python) {
    throw new Error(
      "make-gifs.py needs Python 3 with Pillow: pip install pillow",
    );
  }

  // Which servers the stories need.
  const needSite = names.some((name) => STORIES[name].server === "site");
  const needRunner = names.some((name) => STORIES[name].server === "runner");
  const servers = [];

  // The site needs its front end built: build it when it is missing.
  if (
    needSite &&
    !fs.existsSync(path.join(ROOT, "public", "app", "index.html"))
  ) {
    // Run npm run build.
    console.log("[media] building /app first");
    const build = spawnSync(
      process.platform === "win32" ? "npm.cmd" : "npm",
      ["run", "build"],
      {
        cwd: ROOT,
        stdio: "inherit",
        shell: process.platform === "win32",
      },
    );
    if (build.status !== 0) throw new Error("npm run build failed");
  }

  // The tracing story needs Jaeger: say how to start it, rather than record
  // empty frames.
  const needJaeger = names.includes("tracing");
  if (needJaeger && !(await jaegerIsUp())) {
    throw new Error(
      `the tracing story needs Jaeger on ${JAEGER}: start Docker Desktop, then npm run trace:up`,
    );
  }

  // The site: in memory (DATABASE_URL removed), with a short sign-in hold.
  if (needSite) {
    // Its settings. With the tracing story, tracing is on too, sending to
    // Jaeger every 200 ms.
    const env = { ...process.env, BANK_LOGIN_HOLD_SECONDS: "4" };
    delete env.DATABASE_URL;
    if (needJaeger) {
      env.OTEL_EXPORTER_OTLP_ENDPOINT = "http://127.0.0.1:4318";
      env.OTEL_SERVICE_NAME = "sandbox-bank";
      env.OTEL_BSP_SCHEDULE_DELAY = "200";
    }
    servers.push(
      startServer(
        "the site",
        ["server.js", String(SITE_PORT)],
        ROOT,
        env,
        SITE,
        "/api/bank/health/ready",
      ),
    );
  }

  // The runner: GitHub replaced by its stub, a fresh users file, and one
  // account.
  if (needRunner) {
    // A fresh users file.
    const usersFile = path.join(FRAMES, "runner-users.json");
    fs.mkdirSync(FRAMES, { recursive: true });
    fs.rmSync(usersFile, { force: true });
    const env = {
      ...process.env,
      TR_GITHUB_STUB: "1",
      TR_STUB_STEP_MS: "2500",
      // The run the README shows failing, so it can show what a failure
      // looks like without a marker in its reason.
      TR_STUB_FAIL: "group-sanity",
      TR_GITHUB_TOKEN: "",
      TR_REPO: "asaf-1/Agents-Sandbox",
      TR_PORT: String(RUNNER_PORT),
      TR_HOST: "127.0.0.1",
      TR_SIGNUP_MODE: "open",
      TR_USERS_FILE: usersFile,
    };
    const started = startServer(
      "the runner",
      ["server.js"],
      path.join(ROOT, "test-runner"),
      env,
      RUNNER,
      "/api/health",
    );
    servers.push(started);
    await started.ready;
    const signup = await fetch(`${RUNNER}/api/signup`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        username: "maya",
        password: "maya-runner-pass-1",
      }),
    });
    if (signup.status !== 201)
      throw new Error(`runner sign-up failed: ${signup.status}`);
  }

  // Playwright's Chromium.
  const { chromium } = require("playwright");
  let browser;

  // The browser and the servers are stopped at the end, even after an error.
  try {
    // Wait for the servers, then open the browser (Chrome on Windows).
    await Promise.all(servers.map((server) => server.ready));
    browser = await chromium.launch({
      channel: process.platform === "win32" ? "chrome" : undefined,
    });

    // Record each story in a fresh dark window.
    for (const name of names) {
      // Say which one.
      console.log(`[media] ${name}`);
      const context = await browser.newContext({
        viewport: VIEWPORT,
        colorScheme: "dark",
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      await STORIES[name].run(page);
      await context.close();
    }
  } finally {
    if (browser) await browser.close();
    for (const server of servers) server.child.kill();
  }

  // --frames: stop here.
  if (framesOnly) return;

  // Turn the frames into the GIFs and PNGs.
  const [program, ...first] = python;
  const made = spawnSync(
    program,
    [...first, path.join(__dirname, "make-gifs.py"), FRAMES, ASSETS, ...names],
    { cwd: ROOT, stdio: "inherit" },
  );
  if (made.status !== 0) throw new Error("make-gifs.py failed");
}

// Run it when called as a script; an error prints its message and fails.
if (require.main === module) {
  main().catch((error) => {
    console.error(`[media] ${error.message}`);
    process.exit(1);
  });
}

// For adding one frame to a story that is already recorded.
module.exports = {
  CLUSTER_WINDOWS,
  WINDOW_TOOL,
  clusterWindows,
  reddest,
  settled,
  windowTool,
  windowsHtml,
};

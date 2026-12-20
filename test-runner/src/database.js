// The runner's own database: where accounts and sessions are kept when
// TR_DATABASE_URL is set.
//
// It exists for a host with no disk. On Render's free plan every restart
// replaces the filesystem, so accounts kept in a file are gone by the next
// morning. With a Postgres address in TR_DATABASE_URL (Neon, on the live
// runner) they are kept there instead. Without one nothing here runs: store.js
// keeps its file, sessions stay in memory, and the runner needs no package.
//
// --- A copy in memory ------------------------------------------------------
//
// This runner is one process serving a handful of people, so everything in the
// database is also kept in memory, and every question ("who is signed in?", "is
// this name taken?") is answered from there. The database is asked when the
// runner starts, when somebody it does not know turns up, and on every change.
// Three things follow, and all of them are the point:
//
//   * a page that asks every few seconds does not keep a free database awake;
//   * people who are signed in do not notice when the database is away;
//   * a change is written to the database first and to memory after, so memory
//     never says something the database does not.
//
// "Somebody it does not know" matters on a deploy: for a few seconds the old
// and the new runner both answer, and a person who signed up on the old one is
// new to the other. refresh() reads everything again for them.
//
// Loads and changes go through one queue (exclusive), so a load never puts back
// what a change has just removed.

// This app's settings. `pg`, the Postgres client, is loaded only when needed.
const { config } = require("./config.js");

// What the runner keeps. The names carry the runner's own prefix, so a
// database shared with something else by mistake still keeps them apart. A
// session is found by a hash of its id, so a copy of this table signs nobody in.
const TABLES = `
  CREATE TABLE IF NOT EXISTS runner_users (
    username text PRIMARY KEY,
    hash text NOT NULL,
    role text NOT NULL CHECK (role IN ('admin', 'user')),
    created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE UNIQUE INDEX IF NOT EXISTS runner_users_any_case
    ON runner_users (lower(username));
  CREATE TABLE IF NOT EXISTS runner_sessions (
    id_hash text PRIMARY KEY,
    username text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL
  );
`;

// How long a connection and one statement may take. A sleeping Neon database
// wakes in about a second, so ten is already a long way past healthy.
const TIMEOUT_MS = 10_000;

// How soon a load that failed is tried again, and how soon after a load another
// one may be asked for by somebody this runner does not know.
const RETRY_MS = 5_000;
const REFRESH_MS = 1_000;

// The connections, and the address they belong to.
let pool = null;
let poolUrl = "";

// Who reads what on a load (store.js its accounts, sessions.js its sessions).
const readers = [];

// Whether memory holds the database's content, why it does not, when a load
// last started, and the load going on now.
let loaded = false;
let problem = "";
let lastLoadAt = 0;
let loading = null;

// The queue every load and change waits in.
let queue = Promise.resolve();

// Whether accounts are kept in a database at all.
function enabled() {
  return Boolean(config().databaseUrl);
}

// Whether what it holds is known here. False only until the first load works.
function isLoaded() {
  return loaded;
}

// Why the last load failed, or "". For an administrator and the log: it may name
// the database's host, never the address or its password.
function lastProblem() {
  return problem;
}

// An error's own words, without anything that looks like a Postgres address.
function reasonOf(error) {
  const text = error.code
    ? `${error.code}: ${error.message}`
    : String(error.message);

  return text.replace(/postgres(ql)?:\/\/\S+/gi, "(the address)");
}

// Two connections are plenty for one process that keeps a copy in memory.
function connections() {
  const url = config().databaseUrl;

  if (pool && poolUrl === url) return pool;

  // Loaded here, not at the top: a runner that keeps its accounts in a file
  // runs without any package installed.
  const { Pool } = require("pg");

  pool = new Pool({
    connectionString: url,
    max: 2,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: TIMEOUT_MS,
    query_timeout: TIMEOUT_MS,
  });
  poolUrl = url;

  // Neon closes idle connections when it goes to sleep. Without a listener that
  // would stop the whole process.
  pool.on("error", (error) => {
    console.warn(`[database] idle connection closed: ${reasonOf(error)}`);
  });

  return pool;
}

// One statement.
function query(text, params) {
  return connections().query(text, params);
}

// Does one thing at a time: the work starts when everything before it is over,
// whether that worked or not.
function exclusive(work) {
  const turn = queue.then(work, work);

  queue = turn.catch(() => {});

  return turn;
}

// store.js and sessions.js say here how their part is read into memory.
function onLoad(read) {
  readers.push(read);
}

// Reads everything. Two callers at once share one load.
function load() {
  if (loading) return loading;

  lastLoadAt = Date.now();
  loading = exclusive(async () => {
    try {
      // The tables are made the first time, and left alone after that.
      if (!loaded) await query(TABLES);
      for (const read of readers) await read(query);

      if (!loaded) console.log("[database] accounts and sessions are loaded");
      loaded = true;
      problem = "";
    } catch (error) {
      problem = reasonOf(error);
      console.warn(`[database] cannot be read: ${problem}`);
    } finally {
      loading = null;
    }
  });

  return loading;
}

// Whether the last load started at least this long ago.
function lastLoadIsOlderThan(ms) {
  return Date.now() - lastLoadAt >= ms;
}

// Before anything is answered: the first load is waited for, because a runner
// that has just started knows nobody. If it failed, it is tried again behind the
// requests, which go on without it: an account from TR_USERS still signs in.
async function ready() {
  if (loaded) return;
  if (lastLoadAt === 0 || (loading && !problem)) return load();
  if (lastLoadIsOlderThan(RETRY_MS)) void load();
}

// Somebody turned up whom this runner does not know: read everything again, at
// most once a second, so a stranger's made-up cookies cost next to nothing.
async function refresh() {
  if (loading || lastLoadIsOlderThan(REFRESH_MS)) await load();
}

// What store.js, sessions.js, auth.js and server.js use.
module.exports = {
  enabled,
  isLoaded,
  lastProblem,
  query,
  exclusive,
  onLoad,
  ready,
  refresh,
};

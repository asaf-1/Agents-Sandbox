// Who is signed in: the sessions, kept in memory and, when the runner has a
// database (database.js), there too, so a restart signs nobody out.
//
// A session is known here by a hash of its id, never the id itself: the id is
// in the person's cookie and nowhere else, so neither this memory nor a copy of
// the database can be used to sign in as anybody.

// Node's crypto, and the database.
const crypto = require("node:crypto");
const database = require("./database.js");

// A session moves its end forward each time it is used. The database hears of it
// at most this often: somebody watching a run asks every few seconds, and losing
// ten minutes out of twelve hours is nothing.
const SAVE_EVERY_MS = 10 * 60 * 1000;

// The sessions, by the hash of their id: { username, role, createdAt,
// expiresAt, savedUntil, saveAgainAt }. `savedUntil` is the end the database
// knows (0: it has not heard of the session), and `saveAgainAt` when it is next
// told.
const sessions = new Map();

// Sessions ended here that the database could not be told about; told on the
// next load, before anything is read back.
const toEnd = new Set();

// The name a session goes by.
function hashOf(id) {
  return crypto.createHash("sha256").update(id).digest("base64url");
}

// On a load: the ended ones first, then every session that is still good. One
// already known here stays as it is: its end here is the same or later.
database.onLoad(async (query) => {
  if (toEnd.size > 0) {
    const ended = [...toEnd];

    await query("DELETE FROM runner_sessions WHERE id_hash = ANY($1)", [ended]);
    for (const hash of ended) toEnd.delete(hash);
  }

  await query("DELETE FROM runner_sessions WHERE expires_at <= now()");

  const { rows } = await query(
    "SELECT id_hash, username, created_at, expires_at FROM runner_sessions",
  );
  const saved = new Map(rows.map((row) => [row.id_hash, row]));

  // Not in the database any more: ended there. Unless the end it knew has passed:
  // then it only missed that the session went on (it was away for long), and is
  // told again the next time the session is used.
  const now = Date.now();

  for (const [hash, session] of sessions) {
    if (saved.has(hash)) continue;
    if (session.savedUntil > now) sessions.delete(hash);
    else session.saveAgainAt = 0;
  }

  for (const [hash, row] of saved) {
    if (sessions.has(hash)) continue;

    sessions.set(hash, {
      username: row.username,
      // The role is read from the account on every request (auth.js).
      role: "user",
      createdAt: row.created_at.getTime(),
      expiresAt: row.expires_at.getTime(),
      savedUntil: row.expires_at.getTime(),
      saveAgainAt: 0,
    });
  }
});

// Saves a session, or its later end. A database that is away does not stop
// anybody from working: the session is good here until the next restart.
function save(hash, session) {
  // Often enough for a short session too: well before the end the database has.
  const left = session.expiresAt - Date.now();

  session.saveAgainAt = Date.now() + Math.min(SAVE_EVERY_MS, left / 10);

  return database
    .exclusive(async () => {
      // Ended while this waited for its turn.
      if (!sessions.has(hash)) return;

      const until = session.expiresAt;

      await database.query(
        `INSERT INTO runner_sessions (id_hash, username, created_at, expires_at)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (id_hash) DO UPDATE SET expires_at = EXCLUDED.expires_at`,
        [hash, session.username, new Date(session.createdAt), new Date(until)],
      );
      session.savedUntil = until;
    })
    .catch((error) => {
      console.warn(`[sessions] could not save a session: ${error.message}`);
    });
}

// A new session for an account: a random 32-byte id for its cookie. Saved before
// it is handed out, so a restart a moment later still knows it.
async function create(user, lengthMs) {
  const id = crypto.randomBytes(32).toString("base64url");
  const hash = hashOf(id);
  const now = Date.now();
  const session = {
    username: user.username,
    role: user.role,
    createdAt: now,
    expiresAt: now + lengthMs,
    savedUntil: 0,
    saveAgainAt: 0,
  };

  sessions.set(hash, session);
  if (database.enabled()) await save(hash, session);

  return id;
}

// The session behind a cookie's id, or null when there is none or it is over.
function find(id) {
  const hash = hashOf(id);
  const session = sessions.get(hash);

  if (!session) return null;

  if (session.expiresAt <= Date.now()) {
    sessions.delete(hash);
    return null;
  }

  return session;
}

// It was used: its end moves forward, and the database hears of it now and then.
function renew(id, lengthMs) {
  const hash = hashOf(id);
  const session = sessions.get(hash);

  if (!session) return;

  session.expiresAt = Date.now() + lengthMs;

  if (database.enabled() && Date.now() >= session.saveAgainAt)
    void save(hash, session);
}

// Ends one session: here at once, then in the database. If that can't be told
// now, it is told on the next load.
async function end(id) {
  const hash = hashOf(id);

  sessions.delete(hash);

  if (!database.enabled()) return;

  toEnd.add(hash);

  await database
    .exclusive(async () => {
      await database.query("DELETE FROM runner_sessions WHERE id_hash = $1", [
        hash,
      ]);
      toEnd.delete(hash);
    })
    .catch((error) => {
      console.warn(`[sessions] could not end a session: ${error.message}`);
    });
}

// Ends every session of an account, in any case of its name, and says how many
// there were. Only here: the database drops them in the same statement that
// changes the account (store.js), so neither can happen without the other.
function endAllOf(username) {
  const name = username.toLowerCase();
  let ended = 0;

  for (const [hash, session] of sessions) {
    if (session.username.toLowerCase() !== name) continue;

    sessions.delete(hash);
    ended += 1;
  }

  return ended;
}

// Forgets the ones that are over.
function prune(now) {
  for (const [hash, session] of sessions) {
    if (session.expiresAt <= now) sessions.delete(hash);
  }
}

// The names somebody is signed in under, in lower case.
function liveNames() {
  return new Set(
    [...sessions.values()].map((session) => session.username.toLowerCase()),
  );
}

// What auth.js uses.
module.exports = { create, find, renew, end, endAllOf, prune, liveNames };

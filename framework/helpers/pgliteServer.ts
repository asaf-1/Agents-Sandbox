// A real Postgres for one test, at an address of its own, the way Neon has one:
// PGlite (Postgres inside Node, what the bank's tests use) behind a small local
// server that speaks Postgres's own language. A program under test connects with
// its real client, `pg`, over a real connection, and the test can do what it
// can't do to Neon: look at the tables, take the database away, bring it back.
//
// Nothing here leaves this computer, and nothing is shared: each test starts its
// own and it is gone with the test.

// Node's plain connections, and an address's type.
import { createServer, type Server, type Socket } from "node:net";
import type { AddressInfo } from "node:net";
// Postgres inside Node.
import { PGlite } from "@electric-sql/pglite";

// The messages that end a question: a plain query ("Q") and Sync ("S"). "X" is
// goodbye.
const QUERY = "Q".charCodeAt(0);
const SYNC = "S".charCodeAt(0);
const GOODBYE = "X".charCodeAt(0);

export class PgliteServer {
  private server: Server | null = null;
  private port = 0;
  private readonly sockets = new Set<Socket>();
  // Questions are answered one at a time: PGlite is one conversation, whoever
  // asks.
  private turn: Promise<unknown> = Promise.resolve();

  private constructor(private readonly db: PGlite) {}

  // Starts an empty database and opens it for connections.
  static async start(): Promise<PgliteServer> {
    const started = new PgliteServer(await PGlite.create());
    await started.open();
    return started;
  }

  // The address for a program's settings.
  get url(): string {
    return `postgres://postgres@127.0.0.1:${this.port}/postgres?sslmode=disable`;
  }

  // Asks the database from the test, past the program.
  async rows<T>(sql: string, params: unknown[] = []): Promise<T[]> {
    return this.inTurn(async () => (await this.db.query<T>(sql, params)).rows);
  }

  // Opens it: at a port the system picks the first time, the same one after
  // close().
  async open(): Promise<void> {
    const server = createServer((socket) => this.talk(socket));
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(this.port, "127.0.0.1", () => resolve());
    });
    this.server = server;
    this.port = (server.address() as AddressInfo).port;
  }

  // Takes it away, as an outage does: every connection drops and no new one is
  // taken. What is in it stays.
  async close(): Promise<void> {
    const server = this.server;
    if (!server) return;
    this.server = null;
    const closed = new Promise<void>((resolve) =>
      server.close(() => resolve()),
    );
    for (const socket of this.sockets) socket.destroy();
    await closed;
  }

  // The end of the test: closed, and gone.
  async stop(): Promise<void> {
    await this.close();
    await this.inTurn(() => this.db.close());
  }

  // One thing at a time.
  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const mine = this.turn.then(work, work);
    this.turn = mine.catch(() => {});
    return mine;
  }

  // One connection. What arrives is kept until it ends a question, then asked
  // in one go, so two connections never mix their halves.
  private talk(socket: Socket): void {
    this.sockets.add(socket);
    socket.on("close", () => this.sockets.delete(socket));
    socket.on("error", () => socket.destroy());

    let greeted = false;
    let waiting = Buffer.alloc(0);
    socket.on("data", (data) => {
      waiting = Buffer.concat([waiting, Buffer.from(data)]);
      const ready = completeQuestion(waiting, greeted);
      if (!ready) return;
      const question = waiting.subarray(0, ready.length);
      waiting = waiting.subarray(ready.length);
      greeted = true;
      if (ready.goodbye) {
        socket.end();
        return;
      }
      void this.inTurn(async () => {
        const answer = await this.db.execProtocolRaw(new Uint8Array(question));
        if (!socket.destroyed) socket.write(answer);
      }).catch(() => socket.destroy());
    });
  }
}

// How much of these bytes is one or more whole messages that end a question, or
// null when more has to arrive. The first message has no letter before its
// length; every other one has.
function completeQuestion(
  bytes: Buffer,
  greeted: boolean,
): { length: number; goodbye: boolean } | null {
  if (!greeted) {
    const whole = bytes.length >= 4 && bytes.length >= bytes.readInt32BE(0);
    return whole ? { length: bytes.readInt32BE(0), goodbye: false } : null;
  }
  let at = 0;
  let ended = 0;
  while (bytes.length >= at + 5) {
    const letter = bytes[at];
    const next = at + 1 + bytes.readInt32BE(at + 1);
    if (bytes.length < next) break;
    if (letter === GOODBYE) return { length: next, goodbye: true };
    at = next;
    if (letter === QUERY || letter === SYNC) ended = at;
  }
  return ended ? { length: ended, goodbye: false } : null;
}

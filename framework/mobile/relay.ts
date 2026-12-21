// What can stand between the phone and the server its app calls (a test's own
// runner, or the run's bank): it passes every call of the app on and its answer
// back, and does two things a test can't do from outside:
//
// - it remembers each call, so a test can say "this scroll asked for nothing, this
//   pull asked once", and the calls show in the [RESULT] block;
// - it can be cut, to see the app with no connection. Removing `adb reverse`
//   is not enough: a connection the app already has open stays alive;
// - it can hold the app's calls and let them go later, like a server that was
//   asleep and wakes up (the live runner on its free plan).

// Node's web server and client, and an address's type.
import http from "node:http";
import type { AddressInfo } from "node:net";
// Adds a call to the running test's [RESULT] block.
import { recordCall } from "./resultBlock";

export class Relay {
  // Every call the app made so far ("GET /api/runs?limit=50"), oldest first.
  private readonly calls: string[] = [];
  private server: http.Server | null = null;
  private port = 0;
  // While held, the calls that wait, each with what sends it on.
  private waiting: (() => void)[] | null = null;

  constructor(private readonly serverURL: string) {}

  // Starts passing calls on, at a port the system picks the first time and the
  // same one after a cut. Gives back the port.
  async open(): Promise<number> {
    const server = http.createServer((request, response) =>
      this.pass(request, response),
    );
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(this.port, "127.0.0.1", () => resolve());
    });
    this.server = server;
    this.port = (server.address() as AddressInfo).port;
    return this.port;
  }

  // Cuts the line: nothing new is taken, and every open connection is dropped.
  async cut(): Promise<void> {
    const server = this.server;
    if (!server) return;
    this.server = null;
    const closed = new Promise<void>((resolve) =>
      server.close(() => resolve()),
    );
    server.closeAllConnections();
    await closed;
  }

  // Holds every call from now on, unanswered, until release().
  hold(): void {
    this.waiting ??= [];
  }

  // Sends every held call on, and stops holding.
  release(): void {
    const waiting = this.waiting ?? [];
    this.waiting = null;
    for (const send of waiting) send();
  }

  // How many times the app has called this address, with any query.
  count(method: string, path: string): number {
    return this.calls.filter((call) => {
      const [how, where] = call.split(" ");
      return how === method && where.split("?")[0] === path;
    }).length;
  }

  // One call: remembered as it arrives, sent to the server, and the server's
  // answer sent back as it is. A server that can't be reached drops the line,
  // the way a lost connection looks to the app.
  private pass(request: http.IncomingMessage, response: http.ServerResponse) {
    const method = request.method ?? "GET";
    const url = `${this.serverURL}${request.url}`;
    this.calls.push(`${method} ${request.url}`);
    if (this.waiting) {
      this.waiting.push(() => this.send(request, response, method, url));
      return;
    }
    this.send(request, response, method, url);
  }

  // Sends a call on to the server, and its answer back.
  private send(
    request: http.IncomingMessage,
    response: http.ServerResponse,
    method: string,
    url: string,
  ) {
    const onward = http.request(
      url,
      { method, headers: request.headers },
      (answer) => {
        recordCall(`app ${method}`, url, String(answer.statusCode));
        response.writeHead(answer.statusCode ?? 502, answer.headers);
        answer.pipe(response);
      },
    );
    onward.on("error", () => response.destroy());
    request.pipe(onward);
  }
}

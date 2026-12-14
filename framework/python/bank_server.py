"""A Sandbox Bank server of the Python suite's own (md/plans/ui-only-tests-plan.md, B3).

The same idea as framework/helpers/bankServer.ts: server.js on a port the
system hands out (never 4173, which the Playwright suite frees before it runs,
and never a fixed port that Node's fetch might refuse), on PGlite in memory
(DATABASE_URL is removed, so Neon is never touched), waited for until
it prints its ready line (then /api/bank/status must answer), and stopped at
the end.

The Insights service (services/insights) starts first, on a port of its own
with a new random secret, and the bank is pointed at it, so Insights answers
with real numbers (md/plans/insights-service-plan.md, 4.1).
"""

# Paths, the environment, random secrets, sockets, child processes, patterns,
# a reader thread, and plain HTTP.
import os
import re
import secrets
import socket
import subprocess
import threading
import urllib.request
from pathlib import Path
from typing import IO

# The repository root, two folders up from framework/python.
ROOT = Path(__file__).resolve().parents[2]
# The Insights service's folder.
SERVICE_DIR = ROOT / "services" / "insights"
# The servers' own output, replaced on every run.
LOG = ROOT / ".artifacts" / "python" / "bank-server.log"
SERVICE_LOG = ROOT / ".artifacts" / "python" / "insights-service.log"
# How long the bank may take to start (PGlite, the migrations, the demo data).
START_TIMEOUT_S = 60
# The service has no database, so it is quick.
SERVICE_START_TIMEOUT_S = 15
# The line each prints once it is ready: the bank after its database is ready
# and its port is open (server.js), the service once it listens
# (services/insights/server.js).
BANK_READY = re.compile(r"running at http://")
SERVICE_READY = re.compile(r"insights: listening on http://")


# A port the system says is free right now.
def free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


# The end of what a server printed, for an error message.
def _tail(log: IO[str], path: Path) -> str:
    log.flush()
    return path.read_text(encoding="utf-8")[-800:]


# Starts a server whose output is read line by line on a thread of its own:
# each line goes to its log (so the pipe never fills and never stalls it), and
# the thread says the moment the ready line arrives, or that the output ended
# because the server stopped. The wait wakes on that, never on a clock (the
# iron rule against flaky tests, 2026-12-13); the timeout is the upper bound
# only. Then the server's address must answer 200 once.
def _start_and_wait(
    command: list[str],
    cwd: Path,
    env: dict[str, str],
    ready: re.Pattern[str],
    url: str,
    timeout_s: int,
    what: str,
    log: IO[str],
    path: Path,
) -> subprocess.Popen:
    process = subprocess.Popen(
        command,
        cwd=cwd,
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    woke = threading.Event()
    seen = {"ready": False}

    def pump() -> None:
        for line in process.stdout:
            try:
                log.write(line)
                log.flush()
            except ValueError:
                break  # The log was closed: the run is over.
            if not seen["ready"] and ready.search(line):
                seen["ready"] = True
                woke.set()
        woke.set()  # The output ended: the server stopped.

    reader = threading.Thread(target=pump, name=f"{what} output", daemon=True)
    reader.start()
    # Kept with the process, so _stop can let it finish before closing the
    # pipe it reads.
    process.output_reader = reader
    if not woke.wait(timeout_s):
        _stop(process)
        raise RuntimeError(f"{what} did not start in {timeout_s} s:\n{_tail(log, path)}")
    if not seen["ready"]:
        raise RuntimeError(f"{what} exited while starting:\n{_tail(log, path)}")
    with urllib.request.urlopen(url, timeout=5) as answer:
        if answer.status != 200:
            _stop(process)
            raise RuntimeError(f"{what} answered {answer.status} once ready:\n{_tail(log, path)}")
    return process


# Stops a server and waits for it to be gone, then closes its output pipe once
# the reader thread has read to the end (it ends with the output, an event, not
# a clock; the timeout is an upper bound only). An open pipe left to the
# garbage collector raises a ResourceWarning, which pytest's
# `filterwarnings = error` fails the run on, whenever the collection happens to
# fall inside a test (found 2026-12-14, on the phone's Python run).
def _stop(process: subprocess.Popen) -> None:
    if process.poll() is None:
        process.terminate()
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()
    reader = getattr(process, "output_reader", None)
    if reader is not None:
        reader.join(timeout=10)
    if process.stdout is not None and not reader_alive(reader):
        process.stdout.close()


# Whether a reader thread is still reading (it would fail on a closed pipe).
def reader_alive(reader) -> bool:
    return reader is not None and reader.is_alive()


class BankServer:
    """One running bank and its Insights service: the bank's address, and how to stop both."""

    # Starts the service, then server.js pointed at it, and waits until both answer.
    def __init__(self) -> None:
        LOG.parent.mkdir(parents=True, exist_ok=True)
        # Their output goes to files, copied line by line as it comes, so a
        # full pipe can never stall them.
        self._service_log = SERVICE_LOG.open("w", encoding="utf-8")
        self._log = LOG.open("w", encoding="utf-8")
        self._service = None
        self._process = None
        try:
            self._start_service()
            self._start_bank()
        except BaseException:
            self.stop()
            raise

    # The service on its own free port, with a secret made for this run only.
    def _start_service(self) -> None:
        port = free_port()
        self.insights_url = f"http://127.0.0.1:{port}"
        self._secret = secrets.token_hex(24)
        env = dict(os.environ, HOST="127.0.0.1", INSIGHTS_SECRET=self._secret)
        self._service = _start_and_wait(
            ["node", "server.js", str(port)],
            SERVICE_DIR,
            env,
            SERVICE_READY,
            f"{self.insights_url}/health/live",
            SERVICE_START_TIMEOUT_S,
            "the insights service",
            self._service_log,
            SERVICE_LOG,
        )

    # The bank: this process's settings, minus the database and tracing, on
    # 127.0.0.1, pointed at the service.
    def _start_bank(self) -> None:
        self.port = free_port()
        self.base_url = f"http://127.0.0.1:{self.port}"
        env = dict(
            os.environ,
            HOST="127.0.0.1",
            INSIGHTS_URL=self.insights_url,
            INSIGHTS_SECRET=self._secret,
        )
        env.pop("DATABASE_URL", None)
        env.pop("OTEL_EXPORTER_OTLP_ENDPOINT", None)
        self._process = _start_and_wait(
            ["node", "server.js", str(self.port)],
            ROOT,
            env,
            BANK_READY,
            f"{self.base_url}/api/bank/status",
            START_TIMEOUT_S,
            "the bank server",
            self._log,
            LOG,
        )

    # Stops the bank, then the service, and closes their logs.
    def stop(self) -> None:
        for process in (self._process, self._service):
            if process is not None:
                _stop(process)
        for log in (self._log, self._service_log):
            if not log.closed:
                log.close()

"""A Sandbox Bank server of the Python suite's own (md/plans/ui-only-tests-plan.md, B3).

The same idea as framework/helpers/bankServer.ts: server.js on a port the
system hands out (never 4173, which the Playwright suite frees before it runs,
and never a fixed port that Node's fetch might refuse), on PGlite in memory
(DATABASE_URL is removed, so Neon is never touched), waited for until
/api/bank/status answers, and stopped at the end.

The Insights service (services/insights) starts first, on a port of its own
with a new random secret, and the bank is pointed at it, so Insights answers
with real numbers (md/plans/insights-service-plan.md, 4.1).
"""

# Paths, the environment, random secrets, sockets, child processes, time, and
# plain HTTP.
import os
import secrets
import socket
import subprocess
import time
import urllib.error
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


# A port the system says is free right now.
def free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


# The end of what a server printed, for an error message.
def _tail(log: IO[str], path: Path) -> str:
    log.flush()
    return path.read_text(encoding="utf-8")[-800:]


# Asks a server's address until it answers 200, or gives up with its log.
def _wait_until_ready(
    process: subprocess.Popen,
    url: str,
    timeout_s: int,
    what: str,
    log: IO[str],
    path: Path,
) -> None:
    deadline = time.monotonic() + timeout_s
    while time.monotonic() < deadline:
        if process.poll() is not None:
            raise RuntimeError(f"{what} exited while starting:\n{_tail(log, path)}")
        try:
            with urllib.request.urlopen(url, timeout=2) as answer:
                if answer.status == 200:
                    return
        except (urllib.error.URLError, ConnectionError, TimeoutError):
            pass  # Not listening yet.
        time.sleep(0.25)
    raise RuntimeError(f"{what} did not start in {timeout_s} s:\n{_tail(log, path)}")


# Stops a server and waits for it to be gone.
def _stop(process: subprocess.Popen) -> None:
    if process.poll() is None:
        process.terminate()
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


class BankServer:
    """One running bank and its Insights service: the bank's address, and how to stop both."""

    # Starts the service, then server.js pointed at it, and waits until both answer.
    def __init__(self) -> None:
        LOG.parent.mkdir(parents=True, exist_ok=True)
        # Their output goes to files, so a full pipe can never stall them.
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
        self._service = subprocess.Popen(
            ["node", "server.js", str(port)],
            cwd=SERVICE_DIR,
            env=env,
            stdout=self._service_log,
            stderr=subprocess.STDOUT,
        )
        _wait_until_ready(
            self._service,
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
        self._process = subprocess.Popen(
            ["node", "server.js", str(self.port)],
            cwd=ROOT,
            env=env,
            stdout=self._log,
            stderr=subprocess.STDOUT,
        )
        _wait_until_ready(
            self._process,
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

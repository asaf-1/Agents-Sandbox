"""Sandbox Bank's Python SDK (md/plans/insights-service-plan.md, 6.2).

A small client for the bank's API, written by hand with httpx: one method per
call the Python API tests make, named for what it does, taking plain values
and returning the JSON the bank answered. It needs no browser, so it works the
way a customer's own Python program would.

    from bank_sdk import BankApiError, BankClient

    with BankClient("http://127.0.0.1:4173") as bank:
        bank.login("maya@sandboxbank.test", "demo1234")
        print(bank.insights()["insights"]["spentCents"])

The paths and bodies are the ones bank/openapi.json documents. Each call
expects the status the API documents for it; any other answer raises
BankApiError, which carries the status, the bank's code and its message.
"""

# The client and its error, as the package's two names.
from bank_sdk.client import BankApiError, BankClient

__all__ = ["BankApiError", "BankClient"]

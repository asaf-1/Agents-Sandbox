"""The bank's API client: BankClient and BankApiError (see __init__.py).

One httpx.Client per BankClient, so each one is one visitor: it keeps its own
pb_session cookie (bank/auth.js) after a sign-up or a sign-in, and every call
after that is made as that person. Close it when done (or use `with`).
"""

# JSON errors, quoting a value for a path, typed values, and httpx (Encode's
# HTTP client, BSD licence; pinned in config/python-requirements.txt).
from json import JSONDecodeError
from typing import Any, Callable, Optional
from urllib.parse import quote

import httpx

# Told about every call once it is over: the method, the address, and the
# status that came back (or "no answer"). The tests pass the [RESULT] block's
# recorder; nothing in the SDK depends on it.
OnCall = Callable[[str, str, str], None]

# The most rows one history page may hold (bank/routes.js, pageSize 1 to 100).
HISTORY_PAGE_SIZE = 100


class BankApiError(Exception):
    """The bank answered, but not with the status the API documents for the call."""

    # The call, the status, and what the bank said: its stable code (for
    # example ACCOUNT_NOT_FOUND), its sentence and the fields it named.
    def __init__(self, method: str, path: str, status: int, body: Any) -> None:
        self.method = method
        self.path = path
        self.status = status
        self.body = body if isinstance(body, dict) else {}
        self.code: Optional[str] = self.body.get("code")
        self.errors: dict = self.body.get("errors") or {}
        said = " ".join(
            part for part in (self.code, self.body.get("message")) if isinstance(part, str)
        )
        super().__init__(f"{method} {path} answered {status}: {said or 'no message'}")


# A value as one part of a path: an id can never add a "/" or a "?".
def _part(value: str) -> str:
    return quote(str(value), safe="")


# The answer's JSON, or None when it has none.
def _json_of(response: httpx.Response) -> Any:
    try:
        return response.json()
    except (JSONDecodeError, UnicodeDecodeError):
        return None


class BankClient:
    """One visitor of the bank: its address, its own cookies, and a method per call."""

    # The bank's address. The address is called directly, never through a
    # proxy named in the environment, and a call that takes longer than
    # timeout_s fails.
    def __init__(
        self,
        base_url: str,
        *,
        timeout_s: float = 10.0,
        on_call: Optional[OnCall] = None,
    ) -> None:
        self._http = httpx.Client(base_url=base_url, timeout=timeout_s, trust_env=False)
        self._on_call = on_call

    # `with BankClient(...) as bank:` closes it at the end of the block.
    def __enter__(self) -> "BankClient":
        return self

    def __exit__(self, *_: object) -> None:
        self.close()

    # Closes the connection and forgets the cookies.
    def close(self) -> None:
        self._http.close()

    # Every call goes through here: send it, tell on_call, and return the JSON
    # if the status is the one expected; otherwise raise BankApiError. (A
    # deposit, transfer, bill or checkout also documents 200, for a replayed
    # Idempotency-Key; this SDK never sends one, so it expects 201.)
    def _call(
        self,
        method: str,
        path: str,
        expect: int,
        *,
        json: Any = None,
        params: Optional[dict] = None,
    ) -> Any:
        try:
            response = self._http.request(method, path, json=json, params=params)
        except httpx.HTTPError:
            self._tell(method, path, "no answer")
            raise
        self._tell(method, str(response.url), str(response.status_code))
        body = _json_of(response)
        if response.status_code != expect:
            raise BankApiError(method, path, response.status_code, body)
        return body

    # Tells on_call about one call, if anyone is listening.
    def _tell(self, method: str, url: str, status: str) -> None:
        if self._on_call:
            self._on_call(method, url, status)

    # --- Signing up, in and out ----------------------------------------------

    # Opens an account (Checking and Savings) and signs this client in as it.
    def register(self, full_name: str, email: str, password: str) -> dict:
        return self._call(
            "POST",
            "/api/bank/register",
            201,
            json={
                "fullName": full_name,
                "email": email,
                "password": password,
                "acceptTerms": True,
            },
        )

    # Signs this client in as an existing person.
    def login(self, email: str, password: str) -> dict:
        return self._call("POST", "/api/bank/login", 200, json={"email": email, "password": password})

    # Signs this client out. The bank reads only JSON bodies, so an empty one
    # is sent.
    def logout(self) -> dict:
        return self._call("POST", "/api/bank/logout", 200, json={})

    # --- Money ---------------------------------------------------------------

    # The signed-in customer's accounts and their total.
    def accounts(self) -> dict:
        return self._call("GET", "/api/bank/accounts", 200)

    # Puts money into one of the customer's accounts.
    def deposit(self, account_id: str, amount_cents: int) -> dict:
        return self._call(
            "POST",
            f"/api/bank/accounts/{_part(account_id)}/deposits",
            201,
            json={"amountCents": amount_cents},
        )

    # Sends money from one of the customer's accounts to any account number,
    # their own other account included.
    def transfer(
        self,
        from_account_id: str,
        to_account_number: str,
        amount_cents: int,
        memo: Optional[str] = None,
    ) -> dict:
        body = {
            "fromAccountId": from_account_id,
            "toAccountNumber": to_account_number,
            "amountCents": amount_cents,
        }
        if memo is not None:
            body["memo"] = memo
        return self._call("POST", "/api/bank/transfers", 201, json=body)

    # Every row of one account's history, the newest first, read a page at a
    # time until the last page.
    def history(self, account_id: str) -> list:
        rows: list = []
        page = 1
        while True:
            answer = self._call(
                "GET",
                f"/api/bank/accounts/{_part(account_id)}/transactions",
                200,
                params={"page": page, "pageSize": HISTORY_PAGE_SIZE},
            )
            rows.extend(answer["transactions"])
            if page >= answer["totalPages"]:
                return rows
            page += 1

    # --- Bills ---------------------------------------------------------------

    # Saves someone to pay bills to, and returns them (with their id).
    def add_payee(self, name: str, reference: str) -> dict:
        answer = self._call(
            "POST",
            "/api/bank/payees",
            201,
            json={"name": name, "reference": reference},
        )
        return answer["payee"]

    # Pays a saved payee from one of the customer's accounts.
    def pay_bill(self, from_account_id: str, payee_id: str, amount_cents: int) -> dict:
        return self._call(
            "POST",
            "/api/bank/bill-payments",
            201,
            json={
                "fromAccountId": from_account_id,
                "payeeId": payee_id,
                "amountCents": amount_cents,
            },
        )

    # --- The gear shop ---------------------------------------------------------

    # Puts a product in the customer's cart.
    def add_to_cart(self, product_id: str, quantity: int = 1) -> dict:
        return self._call(
            "POST",
            "/api/bank/shop/cart",
            201,
            json={"productId": product_id, "quantity": quantity},
        )

    # The customer's cart, with its total after any loyalty discount.
    def cart(self) -> dict:
        return self._call("GET", "/api/bank/shop/cart", 200)

    # Pays for the cart from one account. The bank refuses if the total is no
    # longer the one the customer saw.
    def checkout(self, account_id: str, expected_total_cents: int) -> dict:
        return self._call(
            "POST",
            "/api/bank/shop/checkout",
            201,
            json={"accountId": account_id, "expectedTotalCents": expected_total_cents},
        )

    # As staff: refunds a shop order in full, back to the account it was paid
    # from.
    def refund_order(self, order_id: str) -> dict:
        return self._call(
            "POST",
            f"/api/bank/admin/shop/orders/{_part(order_id)}/refund",
            200,
            json={},
        )

    # --- Insights --------------------------------------------------------------

    # This month's statistics: for all the customer's accounts ("all"), or for
    # one by its id. When the Insights service can't answer, the bank still
    # answers 200, with available false and the reason.
    def insights(self, account: str = "all") -> dict:
        return self._call("GET", "/api/bank/insights", 200, params={"account": account})

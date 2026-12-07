"""Insights through the bank's Python SDK (md/plans/insights-service-plan.md, 6.3).

Every call goes through framework/python/bank_sdk (httpx), with no browser.
Three rules:

- every Insights figure equals this month's history added up here, by the
  rules the page states: Bills, Shop less its refunds, Transfers out to
  others; money in without the opening balance; a move between your own
  accounts left out;
- that move is spending only when one account is shown on its own;
- another customer's account is refused, and so is a visitor who signed out.

The suite's bank runs with the Insights service beside it
(framework/python/bank_server.py). Planted faults stay off: they arm only for
a runKey, and these tests send none.
"""

# This month in UTC, typed values, and pytest's check for an error.
from datetime import datetime, timezone
from typing import Callable

import pytest

# A fresh email and the test password, the SDK, named steps, and the [RESULT]
# block.
from bank_api import PASSWORD, unique_email
from bank_sdk import BankApiError, BankClient
from result_block import expected, fact
from steps import step

# The demo Admin the bank seeds. Only signed in as, to refund an order.
DEMO_ADMIN = "alex@sandboxbank.test"
DEMO_PASSWORD = "demo1234"

# Two products a new bank has in stock (bank/shop.js, starterCatalogue).
KEPT_PRODUCT = "sku-028"
REFUNDED_PRODUCT = "sku-029"

# The history kinds behind each spending type, and the kinds that are money
# in. Written out here again, not imported from services/insights, so the test
# checks the service instead of repeating it.
SPENDING_KINDS = {
    "bills": ("bill_payment",),
    "shop": ("shop_purchase", "shop_refund"),
    "cards": ("card_purchase",),
    "coins": ("crypto_buy",),
    "transfers": ("transfer_out",),
}
MONEY_IN_KINDS = ("deposit", "transfer_in", "loan_disbursement", "crypto_sell")


# This month in UTC, as the bank names it: "2026-12".
def this_month() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m")


# Signs a new customer up on their own client; returns Checking and Savings.
def new_customer(client: BankClient, name: str) -> tuple:
    email = unique_email("py-sdk")
    client.register(name, email, PASSWORD)
    fact("customer", f"{name}: {email}")
    checking, savings = client.accounts()["accounts"]
    return checking, savings


# Buys one product from an account at the cart's own total; returns the order.
def buy(client: BankClient, account_id: str, product_id: str) -> dict:
    client.add_to_cart(product_id)
    total = client.cart()["totalCents"]
    order = client.checkout(account_id, total)["order"]
    fact("order", f"{order['number']}: {order['totalCents']} cents")
    return order


# The statistics in an Insights answer, once it is clear the service answered.
def stats_of(answer: dict) -> dict:
    assert answer["available"] is True, (
        f"the Insights service answered: {answer.get('reason')} {answer.get('message')}"
    )
    return answer["insights"]


# One spending type's figure for this month.
def this_month_of(stats: dict, type_name: str) -> int:
    return next(t["thisMonthCents"] for t in stats["types"] if t["type"] == type_name)


# This month's history added up by hand: spending per type, money in, refunds,
# and how many moves between the customer's own accounts were left out.
def added_up(rows: list, month: str) -> dict:
    # A move between two of the customer's accounts has both its rows here:
    # the transfer_out and the transfer_in, with the same transferId.
    sides: dict = {}
    for row in rows:
        if row["transferId"] and row["kind"] in ("transfer_out", "transfer_in"):
            sides.setdefault(row["transferId"], set()).add(row["kind"])
    own = {tid for tid, kinds in sides.items() if kinds == {"transfer_out", "transfer_in"}}

    # Only this month's rows count, and never those moves.
    counted = [
        row for row in rows if row["createdAt"].startswith(month) and row["transferId"] not in own
    ]

    # A payment is stored as minus, and a refund as plus, so spending is minus
    # the sum.
    types = {
        type_name: -sum(row["amountCents"] for row in counted if row["kind"] in kinds)
        for type_name, kinds in SPENDING_KINDS.items()
    }
    return {
        "types": types,
        "spent": sum(types.values()),
        "money_in": sum(row["amountCents"] for row in counted if row["kind"] in MONEY_IN_KINDS),
        "refunds": sum(row["amountCents"] for row in counted if row["kind"] == "shop_refund"),
        "own_moves": len(own),
    }


# Insights counts the same history the customer can read, by the page's rules.
def test_every_insights_figure_equals_this_months_history_added_up_by_hand(
    new_client: Callable[[], BankClient],
):
    expected(
        "a bill, a transfer to someone else, a move to own Savings, a deposit, two shop orders with one "
        "refunded by an Admin: the history holds each of them, and every Insights figure for all accounts "
        "equals that history added up by hand"
    )
    bill, to_someone, own_move, deposit = 12_050, 7_500, 30_000, 42_000
    me, them, admin = new_client(), new_client(), new_client()

    with step("two new customers, and the demo Admin signed in"):
        checking, savings = new_customer(me, "Python SDK Spender")
        someone, _ = new_customer(them, "Python SDK Payee")
        admin.login(DEMO_ADMIN, DEMO_PASSWORD)

    with step("move money: to own Savings, to someone else, a bill and a deposit"):
        me.transfer(checking["id"], savings["number"], own_move)
        me.transfer(checking["id"], someone["number"], to_someone)
        payee = me.add_payee("City Power", "ACC-100234")
        me.pay_bill(checking["id"], payee["id"], bill)
        me.deposit(checking["id"], deposit)

    with step("two shop orders from Checking, the second refunded by the Admin"):
        kept = buy(me, checking["id"], KEPT_PRODUCT)
        refunded = buy(me, checking["id"], REFUNDED_PRODUCT)
        admin.refund_order(refunded["id"])

    with step("add up both accounts' history for this month"):
        month = this_month()
        by_hand = added_up(me.history(checking["id"]) + me.history(savings["id"]), month)
        fact("by hand", by_hand)
        # The history holds what was done, so no figure below is zero against
        # zero.
        assert by_hand["types"]["bills"] == bill, "the bill is in the history"
        assert by_hand["types"]["transfers"] == to_someone, "only the transfer to someone else is spending"
        assert by_hand["types"]["shop"] == kept["totalCents"], "the shop is the order that was kept"
        assert by_hand["money_in"] == deposit, "money in is the deposit, not the opening balance"
        assert by_hand["refunds"] == refunded["totalCents"], "the refund is in the history"
        assert by_hand["own_moves"] == 1, "one move between the customer's own accounts"

    with step("ask Insights for all accounts"):
        answer = me.insights()
        stats = stats_of(answer)
        per_type = {t["type"]: t["thisMonthCents"] for t in stats["types"]}
        fact("insights", per_type)
        assert answer["month"] == month, "this month, in UTC"
        assert answer["account"] == "all", "all accounts"

    with step("every figure equals the history added up"):
        assert per_type == by_hand["types"], "each spending type equals its rows"
        assert stats["spentCents"] == by_hand["spent"], "spent is the types together"
        assert stats["moneyInCents"] == by_hand["money_in"], "money in equals its rows"
        assert stats["refundsCents"] == by_hand["refunds"], "refunds equal the refund rows"
        assert stats["ownTransfersLeftOut"] == by_hand["own_moves"], "the move to Savings was left out"


# A move between your own accounts isn't spending, unless one account is shown.
def test_a_move_between_your_own_accounts_is_spending_only_when_one_account_is_shown(
    new_client: Callable[[], BankClient],
):
    expected(
        "a move Checking to Savings: all accounts leave it out (Transfers 0, money in 0, one move left out); "
        "Checking alone: Transfers is the move; Savings alone: money in is the move"
    )
    own_move = 25_000
    me = new_client()

    with step("a new customer moves money to their own Savings"):
        checking, savings = new_customer(me, "Python SDK Saver")
        me.transfer(checking["id"], savings["number"], own_move)
        fact("move", f"{own_move} cents, Checking to Savings")

    with step("all accounts: the move is left out"):
        stats = stats_of(me.insights())
        assert this_month_of(stats, "transfers") == 0, "not spending"
        assert stats["moneyInCents"] == 0, "not money in"
        assert stats["ownTransfersLeftOut"] == 1, "and the page can say it was left out"

    with step("Checking alone: it left as a transfer"):
        answer = me.insights(checking["id"])
        stats = stats_of(answer)
        assert answer["account"] == checking["id"], "the account asked for"
        assert this_month_of(stats, "transfers") == own_move, "it left Checking"
        assert stats["moneyInCents"] == 0, "nothing came into Checking"

    with step("Savings alone: it came in"):
        stats = stats_of(me.insights(savings["id"]))
        assert this_month_of(stats, "transfers") == 0, "nothing left Savings"
        assert stats["moneyInCents"] == own_move, "it came into Savings"


# Each person sees only their own numbers.
def test_another_customers_account_answers_404_and_a_signed_out_visitor_401(
    new_client: Callable[[], BankClient],
):
    expected(
        "Insights for another customer's account id: 404 ACCOUNT_NOT_FOUND, with no statistics; "
        "the same client after signing out: 401 NOT_SIGNED_IN"
    )
    me, them = new_client(), new_client()

    with step("two customers sign up, each on their own client"):
        new_customer(me, "Python SDK Snoop")
        theirs, _ = new_customer(them, "Python SDK Owner")
        fact("their account", theirs["id"])

    with step("ask for Insights on their account"):
        with pytest.raises(BankApiError) as refused:
            me.insights(theirs["id"])
        fact("refused", str(refused.value))
        assert refused.value.status == 404, "someone else's account is not found"
        assert refused.value.code == "ACCOUNT_NOT_FOUND", "the answer says there is no such account"
        assert "insights" not in refused.value.body, "no statistics in a refusal"

    with step("sign out, then ask for your own"):
        me.logout()
        with pytest.raises(BankApiError) as refused:
            me.insights()
        assert refused.value.status == 401, "signed out, Insights is refused"
        assert refused.value.code == "NOT_SIGNED_IN", "the answer says to sign in first"

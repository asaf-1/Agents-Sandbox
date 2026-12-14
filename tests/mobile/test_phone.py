"""A few phone tests in Python (md/plans/mobile-app-plan.md, Part 6).

The same app, emulator and Appium as the TypeScript phone tests; only the
language changes: Appium's Python client with pytest. Each test makes its own
customer with the bank's Python SDK (no two tests share data, the iron rule)
and prints the [RESULT] block. Run with `npm run test:mobile:py`.
"""

# The test password and unique emails; the [RESULT] block and named steps;
# the phone's helpers.
from bank_api import PASSWORD, unique_email
from mobile_fixtures import unique_run_key, usd
from result_block import expected, fact
from steps import step


# A customer of the test's own, signed up with the bank's SDK; the client
# stays signed in as them, for the bank's side of the checks.
def new_customer(new_client, full_name: str):
    client = new_client()
    email = unique_email("py-mobile")
    client.register(full_name, email, PASSWORD)
    fact("customer", email)
    return client, email


def test_a_customer_signs_in_on_the_phone_and_home_shows_the_banks_total(phone, new_client):
    expected("typing the email and password signs in; Home greets the customer and shows the bank's total")
    client, email = new_customer(new_client, "Python Phone")
    total = client.accounts()["totalCents"]

    with step("open the app with the test's run key"):
        phone.open_with_run_key(unique_run_key("sign-in"))
    with step("sign in by typing; Home greets the customer"):
        phone.sign_in(email, PASSWORD, "Python")
    with step("Home shows the bank's total"):
        phone.says("bank-total", usd(total))


def test_a_transfer_to_own_savings_on_the_phone_moves_the_money_at_the_bank(phone, new_client):
    expected("$25.00 from Checking to Savings on the phone: the receipt shows it, and the bank's balances moved by $25.00")
    client, email = new_customer(new_client, "Python Sender")
    checking = client.accounts()["accounts"][0]
    client.deposit(checking["id"], 5000)
    checking, savings = client.accounts()["accounts"]
    fact("checking", f"{checking['number']} {usd(checking['balanceCents'])}")

    with step("sign in on the phone"):
        phone.open_with_run_key(unique_run_key("transfer"))
        phone.sign_in(email, PASSWORD, "Python")
    with step("Pay, Send money: Savings' number and $25, Review, Send"):
        phone.tap("tab-pay")
        phone.tap("pay-transfer")
        phone.type("transfer-to-number", savings["number"])
        phone.type("transfer-amount", "25")
        phone.tap("transfer-review")
        phone.tap("transfer-confirm")
    with step("the receipt shows $25.00 and Checking's new balance"):
        phone.says("receipt-amount", usd(2500))
        phone.says("receipt-from-balance", usd(checking["balanceCents"] - 2500))
    with step("the bank moved $25.00"):
        after_checking, after_savings = client.accounts()["accounts"]
        assert after_checking["balanceCents"] == checking["balanceCents"] - 2500
        assert after_savings["balanceCents"] == savings["balanceCents"] + 2500


def test_back_returns_from_each_pay_screen_and_then_goes_home(phone, new_client):
    expected("each of Pay's 3 screens opens and Back shows Pay again; Back on Pay shows Home")
    client, email = new_customer(new_client, "Python Walker")

    with step("sign in on the phone and open Pay"):
        phone.open_with_run_key(unique_run_key("back"))
        phone.sign_in(email, PASSWORD, "Python")
        phone.tap("tab-pay")
    for line, screen in [
        ("pay-transfer", "transfer-page"),
        ("pay-bills", "bills-page"),
        ("pay-requests", "requests-page"),
    ]:
        with step(f"{line} opens {screen}; Back shows Pay"):
            phone.tap(line)
            phone.shown(screen)
            phone.back()
            phone.shown("pay-page")
    with step("Back on Pay shows Home"):
        phone.back()
        phone.shown("home-page")
